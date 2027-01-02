param(
    [Parameter(Mandatory = $true)][string]$Namespace,
    [string]$Tag = "mlsd-2027-v1"
)

$ErrorActionPreference = "Stop"
$images = @(
    @{ Source = "algoquest-user:local"; Name = "algoquest-user" },
    @{ Source = "algoquest-challenge:pg-v1"; Name = "algoquest-challenge" },
    @{ Source = "algoquest-submission:local"; Name = "algoquest-submission" },
    @{ Source = "algoquest-runner:local"; Name = "algoquest-runner" },
    @{ Source = "algoquest-progress:local"; Name = "algoquest-progress" },
    @{ Source = "algoquest-leaderboard:local"; Name = "algoquest-leaderboard" },
    @{ Source = "algoquest-frontend:react-v9"; Name = "algoquest-frontend" }
)
foreach ($image in $images) {
    $target = "$Namespace/$($image.Name):$Tag"
    & docker image inspect $image.Source --format "{{.Id}}" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Image locale absente : $($image.Source)" }
    & docker tag $image.Source $target
    if ($LASTEXITCODE -ne 0) { throw "Tag impossible : $target" }
    $published = $false
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        & docker push $target
        if ($LASTEXITCODE -eq 0) { $published = $true; break }
        Start-Sleep -Seconds (5 * $attempt)
    }
    if (-not $published) { throw "Publication impossible : $target" }
}
