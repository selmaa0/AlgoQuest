# Progress Service

Le service conserve les challenges réussis et les points de chaque joueur. Submission Service publie un événement `challenge_completed` dans le stream Redis `algoquest:events` après validation côté serveur.

## Fonctionnement

Le worker lit le stream avec le groupe `progress-service`. Il conserve une seule réussite par paire joueur/challenge, même si plusieurs événements sont reçus. Une écriture et son acquittement sont effectués atomiquement par Redis. Les messages en attente depuis au moins 30 secondes peuvent être repris par un worker. Les événements invalides sont acquittés et leur identifiant source est enregistré dans `algoquest:events:invalid`.

Les données sont stockées dans Redis sous `algoquest:progress:{userId}`. Redis utilise un volume persistant et le journal AOF dans les configurations fournies. Les points correspondent à la première réussite enregistrée.

## API

`GET /api/progress/me` exige `Authorization: Bearer <accessToken>`. Le service vérifie le jeton auprès de User Service et renvoie uniquement la progression du joueur authentifié.

```json
{
  "userId": 7,
  "completedCount": 1,
  "totalPoints": 10,
  "challenges": [
    { "challengeId": 3, "points": 10, "completedAt": "2027-01-02T12:00:00+00:00" }
  ]
}
```

`GET /health` vérifie la connexion à Redis. `REDIS_URL`, `USER_SERVICE_URL`, `EVENT_STREAM` et `PROGRESS_GROUP` sont configurables. Le producteur et le worker doivent utiliser le même stream.

## Démarrage et tests

Depuis la racine du projet, lancer `docker compose up --build -d`, puis ouvrir http://localhost:8088/ et se connecter. La page Progression affiche les réussites enregistrées. La validation serveur reste désactivée par défaut pour des raisons d’isolation du runner, détaillées dans [Submission Service](../submission-service/README.md).

Les manifests Kubernetes sont dans [k8s/progress-service.yaml](../k8s/progress-service.yaml). Le script Minikube du projet construit l’image et applique les manifests.

```powershell
python -m pip install -r progress-service/requirements-dev.txt
python -m pytest progress-service/tests -q
```
