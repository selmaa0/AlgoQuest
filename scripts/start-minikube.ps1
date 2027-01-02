param(
    [string]$Profile = "algoquest-isolated",
    [switch]$NoForward,
    [switch]$Refresh,
    [switch]$EnableRunner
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
    & minikube -p $Profile status *> $null
    if ($LASTEXITCODE -ne 0) {
        Invoke-CheckedCommand minikube @("-p", $Profile, "start", "--driver=docker", "--cni=calico", "--preload=false")
    }
    Invoke-CheckedCommand minikube @("-p", $Profile, "addons", "enable", "traefik")

    $images = @(
        @{ Tag = "algoquest-user:local"; Context = "./user-service" },
        @{ Tag = "algoquest-challenge:admin-rest-v1"; Context = "./challenge-service" },
        @{ Tag = "algoquest-frontend:react-v7"; Context = "./frontend" },
        @{ Tag = "algoquest-runner:local"; Context = "./submission-runner" },
        @{ Tag = "algoquest-submission:local"; Context = "./submission-service" },
        @{ Tag = "algoquest-progress:local"; Context = "./progress-service" }
    )
    foreach ($image in $images) {
        Invoke-CheckedCommand docker @("build", "-t", $image.Tag, $image.Context)
        Invoke-CheckedCommand minikube @("-p", $Profile, "image", "load", $image.Tag)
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
    Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "apply", "-f", "k8s/deployment.yaml", "-f", "k8s/service.yaml", "-f", "k8s/frontend.yaml", "-f", "k8s/submission-service.yaml", "-f", "k8s/progress-service.yaml")
    Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "apply", "-f", "k8s/ingress.yml", "-f", "k8s/ingress-local.yml")
    if ($Refresh) {
        foreach ($deployment in @("user-service", "algoquest-deployment", "frontend", "submission-service", "progress-service", "progress-worker")) {
            Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "rollout", "restart", "deployment/$deployment")
        }
    }
    foreach ($deployment in @("user-service", "algoquest-deployment", "frontend", "submission-service", "progress-service", "progress-worker")) {
        Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "rollout", "status", "deployment/$deployment", "--timeout=180s")
    }
    if ($EnableRunner) {
        & (Join-Path $PSScriptRoot "enable-submission-runner.ps1") -Profile $Profile
    }
    if (-not $NoForward) {
        Write-Host "Ouvrir http://localhost:8088/ . Ctrl+C arrête la redirection."
        Invoke-CheckedCommand minikube @("-p", $Profile, "kubectl", "--", "-n", "kube-system", "port-forward", "service/traefik", "8088:80", "--address", "127.0.0.1")
    }
} finally {
    Pop-Location
}
