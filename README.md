# AlgoQuest

## Progression des joueurs

Progress Service consomme les réussites publiées par Submission Service via Redis Streams. La page **Progression** affiche les challenges réussis et les points du joueur connecté. Les événements répétés ne donnent pas de points supplémentaires.

Voir [Progress Service](progress-service/README.md) pour l’API, les tests et les limites du déploiement. La validation serveur reste désactivée par défaut tant que l’isolation du runner n’est pas vérifiée.

## Démarrage avec Docker Compose

Installer Git et Docker Desktop, puis démarrer Docker Desktop en mode conteneurs Linux. Depuis PowerShell

```powershell
git clone --branch feature/progress-service https://github.com/selmaa0/AlgoQuest.git
Set-Location AlgoQuest
docker compose up --build -d
```

Ouvrir http://localhost:8088/ . Docker Compose démarre l’interface, la passerelle, les services, PostgreSQL et Redis. Le premier build peut prendre plusieurs minutes.

```powershell
docker compose ps
docker compose logs -f
docker compose down
```

Les volumes des comptes et de Redis sont conservés par `down`. La base H2 des challenges est temporaire et peut être réinitialisée au redémarrage du service. Le port peut être modifié dans un fichier `.env` à partir de `.env.example`.

**Soumissions** — Les tests locaux Python et JavaScript fonctionnent dans l’éditeur. La validation serveur est désactivée en mode Compose. Elle utilise actuellement des jobs Kubernetes, avec isolation réseau vérifiée et Redis. Voir [la procédure de soumission](submission-service/README.md). Le mode Compose utilise des secrets de développement et doit rester local.

Plateforme web d’apprentissage et de pratique des algorithmes. Le frontend React communique avec User Service et Challenge Service via Traefik. PostgreSQL conserve les comptes. La branche de validation ajoute Submission Service et des jobs de correction Python et JavaScript.

## Déploiement Kubernetes sur Windows

Installer Git, Docker Desktop, Minikube et PowerShell. Démarrer Docker Desktop en mode conteneurs Linux. Une connexion Internet est nécessaire pour télécharger les images et dépendances au premier build.

```powershell
git clone --branch feature/progress-service https://github.com/selmaa0/AlgoQuest.git
Set-Location AlgoQuest
.\scripts\start-minikube.ps1 -EnableRunner
```

Le script démarre le profil Minikube `algoquest-isolated` avec Calico, construit les images, crée un Secret local si nécessaire et applique les manifests Kubernetes. Avec `-EnableRunner`, il vérifie le blocage réseau avant d’activer les soumissions. Il lance ensuite la redirection vers Traefik. Ouvrir http://localhost:8088/ . Garder le terminal ouvert pour conserver la redirection. Si Docker Compose utilise déjà ce port, arrêter Compose ou lancer manuellement une redirection sur un autre port.

Le premier démarrage peut prendre plusieurs minutes. Si le port 8088 est occupé, arrêter l’ancienne redirection avant de relancer. Le script accepte `-NoForward` pour démarrer sans redirection et `-Profile nom-du-profil` pour choisir un autre profil. Une nouvelle exécution conserve le Secret existant. Les comptes PostgreSQL restent associés au volume du cluster.

Pour reconstruire et redémarrer les déploiements existants, utiliser `-Refresh`. Le Challenge Service utilise actuellement H2 avec `create-drop` et ses données peuvent être perdues lors du redémarrage. Vérifier les données avant de demander ce redémarrage.

## Vérifications

```powershell
minikube -p algoquest-isolated kubectl -- get pods,services,ingress
minikube -p algoquest-isolated kubectl -- get pods -n kube-system
```

Après inscription, la connexion et le catalogue sont disponibles depuis l’interface. Les tests de l’éditeur s’exécutent localement dans le navigateur.

## Soumissions côté serveur

Le déploiement installe Submission Service avec le runner désactivé. L’option `-EnableRunner` vérifie le blocage réseau avec deux pods de test avant l’activation. Pour un cluster déjà déployé, lancer `.\scripts\enable-submission-runner.ps1 -Profile algoquest-isolated`. Une nouvelle application du manifest Submission Service rétablit la valeur désactivée.

Redis doit être disponible à l’adresse `REDIS_URL` du déploiement. Le contrat des événements et les limites sont décrits dans [submission-service/README.md](submission-service/README.md). Progress Service et Redis sont inclus dans les manifests fournis. Ne pas activer les jobs de code soumis sur un cluster sans isolation vérifiée.

## Tests de développement

```powershell
Set-Location frontend
npm ci
npm test
npm run build
```

Les services Java utilisent Java 17 et Gradle Wrapper. Les tests Python de Submission Service nécessitent Python, Node.js et les dépendances de `submission-service/requirements-dev.txt`. Les instructions propres à chaque composant se trouvent dans son README.
