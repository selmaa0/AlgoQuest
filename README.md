# AlgoQuest

Plateforme de pratique algorithmique avec éditeur Python et JavaScript, correction automatique, indices, XP et classement.

## Architecture

| Composant | Responsabilité | Stockage |
|---|---|---|
| User Service | Inscription, connexion JWT, rôles et profils | PostgreSQL, `user_db` |
| Challenge Service | Catalogue, thèmes, difficultés et administration des exercices | PostgreSQL, `challenge_db` |
| Submission Service | Authentification, correction isolée, indices et historique | Redis |
| Progress Service | XP, niveaux, badges, séries et réussites | Redis |
| Leaderboard Service | Classements général, hebdomadaire et mensuel | Redis |
| Frontend | Interface React, éditeur CodeMirror et apprentissage 3D | Navigateur |

Les services communiquent par REST. Après une correction acceptée, Submission Service publie un événement dans Redis Streams. Le worker de progression déduplique les réussites par joueur et challenge, attribue les points et publie un événement de progression. Le worker de classement met à jour les scores. Un indice débloqué avant la première réussite retire jusqu’à 3 XP.

## Démarrage avec Docker Compose

Installer Git et Docker Desktop en mode conteneurs Linux.

```powershell
git clone https://github.com/selmaa0/AlgoQuest.git
Set-Location AlgoQuest
docker compose up --build -d
```

Ouvrir http://localhost:8088/ . La passerelle Nginx route les requêtes vers les services. Le mode Compose permet de consulter l’interface et d’exécuter les essais locaux dans le navigateur. La correction serveur est désactivée dans ce mode. Utiliser Minikube pour les soumissions isolées.

```powershell
docker compose ps
docker compose logs -f
docker compose down
```

Les volumes restent présents après `down`. Les valeurs par défaut de Compose sont réservées au développement local.

## Démarrage avec les images Docker Hub

Depuis la racine du dépôt, avec Docker Desktop en mode conteneurs Linux.

```powershell
docker compose -f compose.yaml -f compose.hub.yaml pull
docker compose -f compose.yaml -f compose.hub.yaml up -d --no-build
docker compose -f compose.yaml -f compose.hub.yaml ps
```

Ouvrir http://localhost:8088/ . Les images applicatives sont téléchargées depuis Docker Hub. PostgreSQL, Redis et Nginx utilisent leurs images officielles. Aucun build local n’est nécessaire. La correction serveur reste désactivée en Compose. Pour utiliser Kubernetes et Istio, suivre la section suivante.

```powershell
docker compose -f compose.yaml -f compose.hub.yaml down
```

## Kubernetes et service mesh

Installer Docker Desktop et Minikube. Prévoir idéalement 5 Go de mémoire pour le nœud avec Istio. Démarrer Docker Desktop puis lancer depuis la racine du dépôt.

```powershell
.\scripts\start-minikube.ps1 -EnableRunner -EnableMesh
```

Pour utiliser les images applicatives publiées sur Docker Hub au lieu de les construire, lancer

```powershell
.\scripts\start-minikube.ps1 -FromDockerHub -EnableRunner -EnableMesh -Refresh
```

Le script télécharge les sept images, les charge dans Minikube et redémarre les déploiements avec `-Refresh`. Istio, Minikube et les images d’infrastructure nécessitent toujours un accès Internet au premier démarrage.

Le script construit et charge les images, crée les secrets locaux si nécessaire et déploie les ressources Kubernetes. Calico applique les NetworkPolicies. Le script vérifie l’isolation du runner avant d’activer les soumissions. L’option `-EnableMesh` installe Istio, injecte les sidecars applicatifs et configure Gateway, VirtualService et mTLS strict. Ouvrir http://localhost:8088/ et conserver le terminal ouvert pour maintenir la redirection.

Sans mesh, le script utilise Traefik avec des Ingress Kubernetes. Avec le mesh, il redirige vers la passerelle Istio. Les bases PostgreSQL et Redis restent hors mesh et sont accessibles en TCP privé aux seuls services autorisés par les NetworkPolicies. Le chiffrement mTLS couvre les échanges entre workloads intégrés au mesh. Le chiffrement des connexions aux bases et des accès externes reste à configurer pour une production.

```powershell
minikube -p algoquest-isolated kubectl -- get pods,services
minikube -p algoquest-isolated kubectl -- get gateway,virtualservice,peerauthentication,networkpolicy
minikube -p algoquest-isolated kubectl -- -n algoquest-runners get role,rolebinding,networkpolicy
```

`-NoForward` déploie sans redirection. `-Refresh` redémarre les déploiements après reconstruction. Si le port 8088 est occupé, arrêter la redirection existante ou choisir un autre port avec `kubectl port-forward`. Le profil peut être changé avec `-Profile`.

## Utilisation

1. Créer un compte et se connecter.
2. Ouvrir un challenge, choisir Python ou JavaScript et définir `solve(input)`.
3. Exécuter un essai local, puis soumettre au serveur sur Minikube.
4. Consulter le verdict, la progression, les soumissions et le classement.
5. Explorer les animations dans Apprentissage. Les comptes administrateurs peuvent gérer les challenges.

Pour créer un administrateur local, définir `ADMIN_EMAIL` et `ADMIN_PASSWORD` dans le fichier `.env` pour Compose. Sur Kubernetes, créer le Secret `user-admin` avec les clés `email` et `password`, puis redémarrer User Service. Utiliser des identifiants locaux robustes.

Les corrections sont configurées pour Factorielle, Parcours en profondeur et Hauteur d’un arbre. Les challenges créés par un administrateur nécessitent un jeu de tests dans `submission-service/suites.json` pour être corrigés. Voir [Submission Service](submission-service/README.md).

## Images publiées

Les sept images de la version de démonstration sont disponibles sur [Docker Hub](https://hub.docker.com/u/salmamahidat), avec le tag `mlsd-2027-v1`. Elles portent les noms `algoquest-user`, `algoquest-challenge`, `algoquest-submission`, `algoquest-runner`, `algoquest-progress`, `algoquest-leaderboard` et `algoquest-frontend`. Le script de démarrage construit les images locales pour utiliser exactement le code du dépôt.

## Tests

```powershell
Set-Location frontend
npm ci
npm test
npm run build
Set-Location ..
python -m pip install -r submission-service/requirements-dev.txt
python -m pip install -r progress-service/requirements-dev.txt
python -m pip install -r leaderboard-service/requirements-dev.txt
python -m pytest submission-service/tests progress-service/tests leaderboard-service/tests -q
```

Pour les tests de bout en bout, garder la passerelle redirigée et adapter le port si nécessaire.

```powershell
$env:ALGOQUEST_CLUSTER_URL="http://localhost:8088"
python -m pytest submission-service/tests/test_cluster.py -q
```

Les jobs de code soumis utilisent un namespace dédié, un compte sans jeton, des limites de ressources et une politique réseau de refus. Cette configuration vise une démonstration locale contrôlée. Une exposition publique demanderait un environnement d’exécution renforcé, une limitation des requêtes et une revue de sécurité.

## Remise

Le [mini-rapport](output/pdf/rapport-algoquest.pdf) présente l’architecture et les écrans. Les captures individuelles d’activité Google Labs doivent être ajoutées par chaque membre du binôme à son envoi au professeur.
