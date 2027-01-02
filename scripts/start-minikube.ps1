param(
    [string]$Profile = "algoquest-isolated",
    [switch]$NoForward,
    [switch]$Refresh,
    [switch]$EnableRunner,
    [switch]$EnableMesh,
    [switch]$FromDockerHub
)

$ErrorActionPreference = "Stop"

function Invoke-CheckedCommand {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable a échoué (code $LASTEXITCODE)." }
}

$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    foreach ($tool in @("docker", "minikube")) {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
            throw "$tool doit être installé et accessible dans le PATH."
        }
    }
    Invoke-CheckedCommand docker @("info", "--format", "{{.ServerVersion}}")
    $running = $false
    try {
        & minikube -p $Profile status *> $null
        $running = $LASTEXITCODE -eq 0
    } catch { $running = $false }
    if (-not $running) {
        Invoke-CheckedCommand minikube @("-p", $Profile, "start", "--driver=docker", "--cni=calico", "--memory=5120", "--preload=false")
    }
    Invoke-CheckedCommand minikube @("-p", $Profile, "addons", "enable", "traefik")

    $images = @(
        @{ Tag = "algoquest-user:local"; Context = "./user-service"; Hub = "algoquest-user" },
        @{ Tag = "algoquest-challenge:pg-v1"; Context = "./challenge-service"; Hub = "algoquest-challenge" },
        @{ Tag = "algoquest-frontend:react-v9"; Context = "./frontend"; Hub = "algoquest-frontend" },
        @{ Tag = "algoquest-runner:local"; Context = "./submission-runner"; Hub = "algoquest-runner" },
        @{ Tag = "algoquest-submission:local"; Context = "./submission-service"; Hub = "algoquest-submission" },
        @{ Tag = "algoquest-progress:local"; Context = "./progress-service"; Hub = "algoquest-progress" },
        @{ Tag = "algoquest-leaderboard:local"; Context = "./leaderboard-service"; Hub = "algoquest-leaderboard" }
    )
    foreach ($image in $images) {
        if ($FromDockerHub) {
            $published = "salmamahidat/$($image.Hub):mlsd-2027-v1"
            Invoke-CheckedCommand docker @("pull", $published)
            Invoke-CheckedCommand docker @("tag", $published, $image.Tag)
        } else {
            Invoke-CheckedCommand docker @("build", "-t", $image.Tag, $image.Context)
        }
        Invoke-CheckedCommand minikube @("-p", $Profile, "image", "load", $image.Tag, "--overwrite=true")
    }

    $existingSecret = & minikube -p $Profile kubectl -- get secret user-service-secrets --ignore-not-found -o name
    if ($LASTEXITCODE -ne 0) { throw "Impossible de vérifier le Secret Kubernetes." }
    if (-not $existingSecret) {
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try {
            $jwtBytes = New-Object byte[] 32
            $dbBytes = New-Object byte[] 32
            $rng.GetBytes($jwtBytes)
            $rng.GetBytes($dbBytes)
            $jwt = [Convert]::ToBase64String($jwtBytes)
            $dbPassword = [Convert]::ToBase64String($dbBytes)
            Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "create", "secret", "generic", "user-service-secrets", "--from-literal=jwt-secret=$jwt", "--from-literal=db-password=$dbPassword")
        } finally {
            $rng.Dispose()
            $jwt = $null
            $dbPassword = $null
        }
    }

    Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "apply", "-f", "k8s/user-service")
    Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "apply", "-f", "k8s/challenge-db.yaml", "-f", "k8s/deployment.yaml", "-f", "k8s/service.yaml", "-f", "k8s/frontend.yaml", "-f", "k8s/submission-service.yaml", "-f", "k8s/progress-service.yaml", "-f", "k8s/leaderboard.yaml")
    Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "apply", "-f", "k8s/ingress.yml", "-f", "k8s/ingress-local.yml", "-f", "k8s/data-network-policies.yaml")
    if ($Refresh) {
        foreach ($deployment in @("user-service", "algoquest-deployment", "frontend", "submission-service", "progress-service", "progress-worker", "leaderboard-service", "leaderboard-worker")) {
            Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "rollout", "restart", "deployment/$deployment")
        }
    }
    foreach ($deployment in @("user-service", "algoquest-deployment", "frontend", "submission-service", "progress-service", "progress-worker", "leaderboard-service", "leaderboard-worker")) {
        Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "rollout", "status", "deployment/$deployment", "--timeout=180s")
    }
    if ($EnableRunner) {
        & (Join-Path $PSScriptRoot "enable-submission-runner.ps1") -Profile $Profile
    }
    if ($EnableMesh) {
        & (Join-Path $PSScriptRoot "install-istioctl.ps1")
        & (Join-Path $PSScriptRoot "enable-mesh.ps1") -Profile $Profile
    }
    if (-not $NoForward) {
        Write-Host "Ouvrir http://localhost:8088/ . Ctrl+C arrête la redirection."
        $mesh = & minikube -p $Profile kubectl -- get peerauthentication algoquest-strict --ignore-not-found -o name 2>$null
        if ($LASTEXITCODE -eq 0 -and $mesh) {
            Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "-n", "istio-system", "port-forward", "service/istio-ingressgateway", "8088:80", "--address", "127.0.0.1")
        } else {
            Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "-n", "kube-system", "port-forward", "service/traefik", "8088:80", "--address", "127.0.0.1")
        }
    }
} finally {
    Pop-Location
}
