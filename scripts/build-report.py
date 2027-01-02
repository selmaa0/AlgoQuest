"""Generate the French project report from the local demonstration screenshots.

Requires reportlab. Run from the repository root.
"""
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "pdf" / "rapport-algoquest.pdf"
SHOTS = ROOT / "docs" / "screenshots"
for name, filename in [("Body", "segoeui.ttf"), ("Bold", "segoeuib.ttf")]:
    pdfmetrics.registerFont(TTFont(name, str(Path("C:/Windows/Fonts") / filename)))

OUT.parent.mkdir(parents=True, exist_ok=True)
c = canvas.Canvas(str(OUT), pagesize=A4)
c.setTitle("AlgoQuest - Rapport de projet")
c.setAuthor("Projet AlgoQuest")
W, H = A4
ink, muted, green = "#173531", "#49635e", "#176b5b"


def color(value):
    return colors.HexColor(value)


def page(number, title, subtitle):
    c.setFillColor(color(green))
    c.rect(0, H - 12, W, 12, fill=1, stroke=0)
    c.setFont("Bold", 10)
    c.drawString(44, H - 42, "ALGOQUEST  /  RAPPORT DE PROJET")
    c.setFillColor(color(ink))
    c.setFont("Bold", 25)
    c.drawString(44, H - 80, title)
    c.setFont("Body", 11)
    c.setFillColor(color(muted))
    c.drawString(44, H - 103, subtitle)
    c.setStrokeColor(color("#d7e4df"))
    c.line(44, 38, W - 44, 38)
    c.setFont("Body", 9)
    c.drawString(44, 23, "Projet AlgoQuest  |  Démonstration locale")
    c.drawRightString(W - 44, 23, str(number))


def heading(y, text):
    c.setFillColor(color(green))
    c.setFont("Bold", 14)
    c.drawString(44, y, text)
    return y - 22


def paragraph(y, text):
    c.setFillColor(color(ink))
    c.setFont("Body", 11)
    for line in simpleSplit(text, "Body", 11, W - 88):
        c.drawString(44, y, line)
        y -= 16
    return y - 10


def figure(y, filename, caption):
    c.setFont("Bold", 11)
    c.setFillColor(color(green))
    c.drawString(44, y, caption)
    width = 420
    height = width * 1000 / 1440
    c.drawImage(str(SHOTS / filename), (W - width) / 2, y - 12 - height, width, height)
    return y - height - 38


page(1, "Présentation", "Plateforme de pratique algorithmique")
y = H - 145
y = heading(y, "Objectif")
y = paragraph(y, "AlgoQuest propose un catalogue d’exercices, un éditeur Python et JavaScript et une correction automatique. Les joueurs suivent leurs points, leurs badges et leur classement.")
y = heading(y, "Architecture des services")
for text in [
    "User Service - comptes, profils, rôles et jetons JWT. Les données sont conservées dans PostgreSQL.",
    "Challenge Service - catalogue et administration des exercices. Une base PostgreSQL dédiée conserve les challenges.",
    "Submission Service - vérification des solutions dans des jobs Kubernetes isolés, indices et historique dans Redis.",
    "Progress Service - consommation des événements de réussite, attribution unique des XP et calcul des niveaux, badges et séries.",
    "Leaderboard Service - classement général, hebdomadaire et mensuel à partir des événements de progression.",
    "Frontend React - catalogue, éditeur CodeMirror, espace apprentissage avec animations 3D et tableaux de progression.",
]:
    y = paragraph(y, text)
y = heading(y, "Communication")
y = paragraph(y, "Les appels synchrones utilisent REST. Une soumission acceptée produit un événement Redis Streams. Le worker de progression déduplique les réussites et émet un événement consommé par le classement.")
c.showPage()

page(2, "Interface de pratique", "Captures de la version déployée sur Minikube")
y = figure(H - 135, "01-accueil.png", "01  |  Accueil et catalogue")
figure(y, "02-editeur.png", "02  |  Éditeur et énoncé")
c.showPage()

page(3, "Suivi des joueurs", "Captures avec un compte de démonstration local")
y = figure(H - 135, "03-progression.png", "03  |  Progression et historique")
figure(y, "04-classement.png", "04  |  Classement")
c.showPage()

page(4, "Déploiement et vérification", "Environnement de démonstration Kubernetes")
y = H - 145
y = heading(y, "Infrastructure")
y = paragraph(y, "Les images Docker sont publiées sur Docker Hub sous salmamahidat, tag mlsd-2027-v1. Minikube héberge les déploiements, services, volumes PostgreSQL et Redis. Istio fournit Gateway, VirtualService et le proxy mTLS entre workloads du mesh.")
y = heading(y, "Sécurité")
y = paragraph(y, "Les jobs de correction sont exécutés dans un namespace restreint, avec limites de ressources et refus réseau. Un rôle Kubernetes limite les opérations du service de soumission. Les NetworkPolicies limitent les accès aux bases. Les connexions aux bases restent en TCP privé hors mesh.")
y = heading(y, "Vérifications effectuées")
y = paragraph(y, "Les tests de bout en bout via la passerelle Istio ont validé les soumissions Python et JavaScript, une réponse incorrecte, la pénalité d’indice, l’absence de double attribution, la progression, l’historique et le classement.")
y = heading(y, "Reproduire la démonstration")
y = paragraph(y, "Depuis la racine du dépôt, lancer scripts/start-minikube.ps1 -EnableRunner -EnableMesh dans PowerShell avec Docker Desktop et Minikube disponibles. Ouvrir localhost:8088 et conserver la redirection active. Les instructions détaillées figurent dans le README.")
y = heading(y, "Périmètre")
y = paragraph(y, "Les trois exercices fournis disposent de tests serveur. Les nouveaux exercices demandent une configuration de tests. Le déploiement est local et destiné à une démonstration contrôlée. Les captures individuelles Google Labs sont à joindre séparément par chaque membre du binôme.")
c.showPage()
c.save()
print(OUT)
