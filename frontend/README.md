# Interface AlgoQuest

L’éditeur CodeMirror prend en charge JavaScript et Python, avec coloration, numéros de ligne, indentation et fermeture automatique des délimiteurs. Python s’exécute localement avec Pyodide, dont les fichiers WebAssembly sont copiés au build. La première exécution charge le runtime. Les résultats restent des tests locaux sans verdict serveur.

L’espace Apprentissage propose des leçons 3D avec Three.js pour le tri à bulles et le parcours en largeur. Les étapes peuvent être jouées, parcourues manuellement ou sélectionnées sur la barre de progression. La scène WebGL permet de changer d’angle et de zoomer.

Interface React et Vite pour consulter les challenges, créer un compte, se connecter et modifier son profil. Les administrateurs peuvent aussi créer, modifier et supprimer des challenges.

La page de résolution propose un éditeur JavaScript et un test local. Définir une fonction `solve(input)` qui reçoit l’entrée sous forme de texte. Le navigateur exécute le code dans un Web Worker avec une limite de deux secondes. Les résultats ne sont ni enregistrés ni validés par le serveur. Ce mécanisme ne constitue pas un environnement sécurisé pour exécuter du code soumis par des tiers.

## Développement local

Depuis `frontend`, avec Node.js 20.19 ou supérieur et les deux services démarrés sur les ports 8081 et 8080

```powershell
rtk npm ci
rtk npm run dev
```

Ouvrir l’adresse affichée par Vite, généralement http://localhost:5173. Le proxy Vite transmet les appels API aux services. Pour changer leurs adresses, créer un fichier `.env.local` dans `frontend` avec les variables `USER_API_URL` et `CHALLENGE_API_URL`.

```powershell
rtk npm test
rtk npm run build
```

Le jeton de connexion est conservé dans le stockage de session du navigateur. Les autorisations sont contrôlées par les services backend.

## Déploiement Minikube

Depuis la racine du dépôt, après avoir démarré le profil `algoquest-dev` et déployé les services backend

```powershell
rtk docker build -t algoquest-frontend:react-v4 ./frontend
rtk minikube -p algoquest-dev image load algoquest-frontend:react-v4
rtk minikube -p algoquest-dev kubectl -- apply -f k8s/frontend.yaml
rtk minikube -p algoquest-dev kubectl -- apply -f k8s/ingress.yml
rtk minikube -p algoquest-dev kubectl -- get pods,services,ingress
```

Traefik dirige `/api/auth` et `/api/users` vers User Service, `/api/challenges` vers Challenge Service et `/` vers l’interface. Pour accéder à `http://algoquest.local`, associer ce nom à l’adresse accessible du cluster dans le fichier hosts de Windows. Selon le pilote Minikube, un tunnel ou une redirection de port peut être nécessaire.
