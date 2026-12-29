# User Service

Microservice Spring Boot chargé des comptes, de l’authentification JWT et des profils. Il utilise H2 en mémoire en local et PostgreSQL avec les manifests Kubernetes.

## API

| Méthode | Route | Accès |
|---|---|---|
| POST | `/api/auth/register` | Public, crée un Player |
| POST | `/api/auth/login` | Public, retourne un jeton Bearer valable une heure |
| GET | `/api/users/me` | Utilisateur connecté |
| PUT | `/api/users/me` | Utilisateur connecté, modifie le pseudo et l’avatar |
| GET | `/api/users?page=0&size=20` | Admin, liste paginée des comptes |
| PATCH | `/api/users/{id}/role` | Admin, avec un corps `{"role":"ADMIN"}` ou `{"role":"PLAYER"}` |
| GET | `/actuator/health` | Public |

Exemple d’inscription

```json
{"email":"player@example.com","username":"player_one","password":"password123"}
```

La connexion attend `email` et `password`. Pour les routes protégées, envoyer `Authorization: Bearer <accessToken>`. Les mots de passe sont hachés avec BCrypt. Le rôle à l’inscription est toujours `PLAYER`.

## Exécution locale

Depuis `user-service`, avec Java 17

```powershell
rtk proxy .\gradlew.bat test
rtk proxy .\gradlew.bat bootRun
```

Le service écoute sur `http://localhost:8081`. Par défaut, H2 est en mémoire et la clé JWT est générée au démarrage. Les comptes et les jetons de cette session ne sont pas conservés après redémarrage. Pour conserver la même clé entre démarrages, définir `JWT_SECRET` avec au moins 32 octets encodés en Base64. Définir `APP_REQUIRE_JWT_SECRET=true` pour rendre cette configuration obligatoire.

Pour créer le premier administrateur, définir `ADMIN_EMAIL`, `ADMIN_PASSWORD` et éventuellement `ADMIN_USERNAME` avant le démarrage. Un compte existant n’est jamais promu automatiquement. Les identifiants de bootstrap ne sont pas inclus dans le dépôt.

## Docker

```powershell
rtk docker build -t algoquest-user:local .
rtk docker run --rm -p 8081:8081 algoquest-user:local
```

Le conteneur utilise H2 en mémoire par défaut. Pour une base persistante, configurer `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` et `SPRING_DATASOURCE_PASSWORD` avec PostgreSQL.

## Kubernetes et Traefik

Depuis la racine du dépôt, avec un cluster Minikube démarré et son contexte sélectionné, construire et charger l’image locale

```powershell
rtk docker build -t algoquest-user:local ./user-service
rtk minikube -p algoquest-dev image load algoquest-user:local
```

Créer le Secret `user-service-secrets` dans le même namespace avec `jwt-secret` et `db-password`. La valeur de `jwt-secret` doit être une chaîne Base64 représentant au moins 32 octets aléatoires. Conserver ces valeurs hors du dépôt.

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$jwtBytes = New-Object byte[] 32
$dbBytes = New-Object byte[] 32
$rng.GetBytes($jwtBytes)
$rng.GetBytes($dbBytes)
$jwt = [Convert]::ToBase64String($jwtBytes)
$dbPassword = [Convert]::ToBase64String($dbBytes)
rtk kubectl create secret generic user-service-secrets --from-literal="jwt-secret=$jwt" --from-literal="db-password=$dbPassword"
rtk kubectl apply -f ./k8s/user-service
rtk kubectl apply -f ./k8s/ingress.yml
rtk kubectl get pods,services
```

Le StatefulSet PostgreSQL utilise un volume persistant. L’Ingress requiert un contrôleur Traefik configuré avec la classe `traefik`. Pour tester directement le service sans Ingress, utiliser `rtk kubectl port-forward service/user-service 8081:8081`.

Pour reproduire le test des deux API via Traefik sur le profil `algoquest-dev`, exécuter ces commandes à la racine du dépôt.

```powershell
rtk docker build -t algoquest-challenge:admin-rest-v1 ./challenge-service
rtk minikube -p algoquest-dev image load algoquest-challenge:admin-rest-v1
rtk minikube -p algoquest-dev addons enable traefik
rtk kubectl --context=algoquest-dev apply -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/ingress.yml
rtk kubectl --context=algoquest-dev -n kube-system port-forward service/traefik 8083:80
```

Dans Postman, utiliser `http://127.0.0.1:8083` et l’en-tête `Host: algoquest.local` pour toutes les requêtes. `GET /api/challenges` renvoie les exercices. `POST /api/auth/login` délivre un jeton à un joueur inscrit, puis `GET /api/users/me` renvoie son profil avec ce jeton Bearer.

Le compte de service ne reçoit aucun accès à l’API Kubernetes. Le Role et le RoleBinding donnent un accès en lecture aux ressources du namespace au groupe `algoquest-observers`, à configurer dans le système d’identité du cluster.

Le Secret facultatif `user-admin` peut contenir les clés `email` et `password` pour le bootstrap de l’administrateur. Retirer ce Secret après le premier démarrage si son usage n’est plus nécessaire.

Pour créer un exercice avec `POST /api/challenges`, fournir un jeton Bearer. Challenge Service le transmet à `GET /api/users/me` de User Service et vérifie le rôle actuel du compte. La création renvoie 201 pour un admin, 403 pour un joueur, 401 pour un jeton absent ou invalide et 503 si la vérification est indisponible. La consultation reste publique.
