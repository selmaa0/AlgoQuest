param(
    [string]$Profile = "algoquest-isolated"
)

$ErrorActionPreference = "Stop"

function Invoke-ClusterCommand {
    param([string[]]$Arguments)
    $output = & minikube -p $Profile kubectl -- @Arguments
    if ($LASTEXITCODE -ne 0) { throw "kubectl a échoué ($LASTEXITCODE)." }
    return $output
}

# Verify actual enforcement against a reachable ClusterIP before enabling execution.
$service = (Invoke-ClusterCommand @("get", "service", "challenge-db", "-o", "json") | ConvertFrom-Json)
$address = $service.spec.clusterIP
if (-not $address -or $address -eq "None") { throw "Adresse du service utilisateur indisponible." }
$port = $service.spec.ports[0].port
$probeName = "isolation-probe-" + [Guid]::NewGuid().ToString("N").Substring(0, 10)
$createdNamespaces = @()
$probeResults = @{}
$probeCode = "import socket; s=socket.socket(); s.settimeout(4); print('reachable' if s.connect_ex(('$address', $port)) == 0 else 'blocked')"

try {
    foreach ($namespace in @("default", "algoquest-runners")) {
        $manifest = @"
apiVersion: v1
kind: Pod
metadata:
  name: $probeName
  namespace: $namespace
  labels:
    app: algoquest
spec:
  automountServiceAccountToken: false
  restartPolicy: Never
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    runAsGroup: 10001
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: probe
      image: algoquest-runner:local
      imagePullPolicy: IfNotPresent
      command: ["python", "-c"]
      args: ["$probeCode"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
"@
        $manifest | & minikube -p $Profile kubectl -- apply -f -
        if ($LASTEXITCODE -ne 0) { throw "Création du pod de vérification impossible." }
        $createdNamespaces += $namespace
        $deadline = (Get-Date).AddSeconds(120)
        do {
            Start-Sleep -Seconds 2
            $pod = Invoke-ClusterCommand @("-n", $namespace, "get", "pod", $probeName, "-o", "json") | ConvertFrom-Json
            if ($pod.status.phase -eq "Failed") { throw "Le pod de vérification a échoué." }
        } while ($pod.status.phase -ne "Succeeded" -and (Get-Date) -lt $deadline)
        if ($pod.status.phase -ne "Succeeded") { throw "Délai de vérification dépassé." }
        $probeResults[$namespace] = (Invoke-ClusterCommand @("-n", $namespace, "logs", $probeName)).Trim()
    }
    if ($probeResults["default"] -ne "reachable" -or $probeResults["algoquest-runners"] -ne "blocked") {
        throw "Isolation réseau non confirmée. Le runner reste désactivé."
    }
} finally {
    foreach ($namespace in $createdNamespaces) {
        & minikube -p $Profile kubectl -- -n $namespace delete pod $probeName --ignore-not-found --wait=false | Out-Null
    }
}

Invoke-ClusterCommand @("set", "env", "deployment/submission-service", "RUNNER_ENABLED=true")
Invoke-ClusterCommand @("rollout", "status", "deployment/submission-service", "--timeout=180s")
Write-Host "Validation serveur activée après vérification de l’isolation réseau."
