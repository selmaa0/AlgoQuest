"""Build the Windows deployment ZIP without application source or secrets."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / "AlgoQuest-Kubernetes-Istio.zip"
SCRIPTS = ("start-minikube.ps1", "enable-mesh.ps1",
           "enable-submission-runner.ps1", "install-istioctl.ps1")
LAUNCH = """param([string]$Profile = "algoquest-isolated", [switch]$NoForward)
$ErrorActionPreference = "Stop"
& (Join-Path $PSScriptRoot "scripts/start-minikube.ps1") -Profile $Profile -FromDockerHub -EnableRunner -EnableMesh -Refresh -NoForward:$NoForward
"""
GUIDE = """ALGOQUEST - Déploiement Kubernetes et Istio (Windows 64 bits)

Prérequis
- Docker Desktop démarré, en mode conteneurs Linux.
- Minikube installé et accessible dans PowerShell.
- Environ 5 Go de RAM disponibles pour Minikube.
- Internet pour télécharger les images Docker Hub et les outils Minikube/Istio.

1. Extraire intégralement ce ZIP dans un dossier.
2. Ouvrir PowerShell dans ce dossier.
3. Exécuter :

   .\\Start-AlgoQuest.ps1

Le premier démarrage peut prendre plusieurs minutes. Quand la redirection
est active, ouvrir http://localhost:8088/ . Garder PowerShell ouvert.

Le script télécharge les images salmamahidat/algoquest-* sur Docker Hub,
crée un profil Minikube, déploie les services et installe Istio. Il vérifie
l'isolation réseau avant d'activer la correction serveur. Le script télécharge
istioctl depuis les publications officielles Istio sur GitHub, avec contrôle
SHA256. Aucun clonage du dépôt AlgoQuest ni compilation n'est nécessaire.

Arrêter la redirection avec Ctrl+C. Pour arrêter le cluster sans effacer les
données :

   minikube -p algoquest-isolated stop

Pour redémarrer, relancer .\\Start-AlgoQuest.ps1.
Pour voir les pods dans un second terminal :

   minikube -p algoquest-isolated kubectl -- get pods

Le déploiement est destiné à une démonstration locale. Les bases restent en
réseau privé, avec des règles NetworkPolicy. Istio protège les échanges entre
services intégrés au mesh. Les exercices fournis sont corrigés en Python et
JavaScript. Le premier démarrage crée des volumes persistants dans Minikube.
"""

with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as archive:
    archive.writestr("Start-AlgoQuest.ps1", LAUNCH)
    archive.writestr("LISEZ-MOI.txt", GUIDE.encode("utf-8-sig"))
    for path in sorted((ROOT / "k8s").rglob("*")):
        if path.is_file() and path.suffix in (".yaml", ".yml"):
            archive.write(path, path.relative_to(ROOT).as_posix())
    for name in SCRIPTS:
        archive.write(ROOT / "scripts" / name, "scripts/" + name)
print(OUTPUT)
