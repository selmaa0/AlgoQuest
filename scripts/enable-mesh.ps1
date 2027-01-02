param([string]$Profile = "algoquest-isolated", [string]$Istioctl = "", [switch]$SkipInstall)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not $Istioctl) {
    $Istioctl = Join-Path $root ".tools/istioctl-1.32.2/istioctl.exe"
}
if (-not $SkipInstall -and -not (Test-Path -LiteralPath $Istioctl)) {
    throw "Exécuter scripts/install-istioctl.ps1 ou fournir le chemin de istioctl."
}
function Invoke-Cluster {
    param([string[]]$Arguments)
    & minikube -p $Profile kubectl -- @Arguments
    if ($LASTEXITCODE -ne 0) { throw "kubectl a échoué ($LASTEXITCODE)." }
}
if (-not $SkipInstall) {
    & $Istioctl install --context $Profile --set profile=default -y
    if ($LASTEXITCODE -ne 0) { throw "Installation Istio échouée." }
}

# The deployment templates contain the opt-in sidecar label. Apply them after
# installation so new pods receive the proxy.
Push-Location $root
try {
    Invoke-Cluster @("apply", "-f", "k8s/user-service/deployment.yaml", "-f", "k8s/deployment.yaml",
        "-f", "k8s/frontend.yaml", "-f", "k8s/progress-service.yaml", "-f", "k8s/leaderboard.yaml")
    # Do not reapply the submission manifest here: that resets RUNNER_ENABLED.
    Invoke-Cluster @("patch", "deployment", "submission-service", "--type=merge", "--patch-file",
        "k8s/mesh/submission-injection-patch.yaml")
    # Templates may have been applied before the Istio webhook existed.
    # Recreate only workloads whose running pods did not receive a proxy.
    $workloads = @{
        "user-service" = "user-service"; "algoquest-deployment" = "algoquest"
        "frontend" = "frontend"; "submission-service" = "submission-service"
        "progress-service" = "progress-service"; "progress-worker" = "progress-worker"
        "leaderboard-service" = "leaderboard-service"; "leaderboard-worker" = "leaderboard-worker"
    }
    foreach ($entry in $workloads.GetEnumerator()) {
        $json = & minikube -p $Profile kubectl -- get pods -l "app=$($entry.Value)" -o json
        if ($LASTEXITCODE -ne 0) { throw "Lecture des pods impossible." }
        $existing = ($json | ConvertFrom-Json).items
        if ($existing | Where-Object {
            "istio-proxy" -notin @($_.spec.containers.name) -and
            "istio-proxy" -notin @($_.spec.initContainers.name)
        }) {
            Invoke-Cluster @("rollout", "restart", "deployment/$($entry.Key)")
        }
    }
    foreach ($name in @("user-service", "algoquest-deployment", "frontend", "submission-service",
                         "progress-service", "progress-worker", "leaderboard-service", "leaderboard-worker")) {
        Invoke-Cluster @("rollout", "status", "deployment/$name", "--timeout=300s")
    }
    $containers = & minikube -p $Profile kubectl -- get pods -l "sidecar.istio.io/inject=true" -o json
    if ($LASTEXITCODE -ne 0) { throw "Vérification des sidecars impossible." }
    $pods = ($containers | ConvertFrom-Json).items
    if (-not $pods -or ($pods | Where-Object {
        "istio-proxy" -notin @($_.spec.containers.name) -and
        "istio-proxy" -notin @($_.spec.initContainers.name)
    })) {
        throw "Un sidecar Istio manque. Politique STRICT non appliquée."
    }
    Invoke-Cluster @("apply", "-f", "k8s/mesh/gateway.yaml", "-f", "k8s/mesh/mtls.yaml")
    Write-Host "Mesh prêt. Redirection : minikube -p $Profile kubectl -- -n istio-system port-forward service/istio-ingressgateway 8090:80"
} finally { Pop-Location }
