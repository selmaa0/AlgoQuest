# Validation des soumissions

Le service reçoit `POST /api/submissions` avec un jeton Bearer, un `challengeId`, un `language` (`javascript` ou `python`) et le `code`. Le code doit définir `solve(input)`. L’entrée est une chaîne et le résultat doit être sérialisable en JSON.

Le service vérifie le jeton auprès de User Service, récupère le challenge et compare les résultats d’un job Kubernetes aux valeurs attendues. Les valeurs attendues restent dans le service. Les entrées sont transmises au job. Les verdicts sont `Accepted`, `WrongAnswer`, `TimeLimitExceeded` et `ExecutionError`.

Les jeux de `suites.json` couvrent **Factorielle**, **Parcours en profondeur** et **Hauteur d'un arbre**. Les autres challenges renvoient HTTP 422 jusqu’à l’ajout de leurs tests. La correspondance actuelle repose sur le titre du challenge. Une version durable devra utiliser un identifiant stable et une gestion versionnée des tests.

Pour DFS, `solve(input)` reçoit un JSON sous forme de chaîne avec `start` et `edges`. Les arêtes sont non orientées. Les voisins sont visités par identifiant croissant. La fonction renvoie la liste des sommets visités.

Pour la hauteur, l’entrée est un tableau JSON sous forme de chaîne, en ordre de niveau. Les enfants sont lus de gauche à droite pour chaque nœud non nul. La hauteur correspond au nombre de niveaux non vides.

## Événement de réussite

Après un verdict accepté, le service publie dans le stream Redis `algoquest:events` les champs suivants

| Champ | Valeur |
|---|---|
| eventId | UUID de l’événement |
| type | challenge_completed |
| userId | Identifiant du joueur authentifié |
| challengeId | Identifiant du challenge |
| points | Points du challenge |
| occurredAt | Date UTC ISO 8601 |

`REDIS_URL` et `EVENT_STREAM` sont configurables. Si Redis est indisponible, la réponse est HTTP 503. Le consommateur doit dédupliquer les réussites par paire `userId` / `challengeId` pour éviter de compter plusieurs fois les points lors de nouvelles soumissions. Les soumissions ne sont pas encore archivées.

## Tests

Installer les dépendances de `requirements-dev.txt`, puis exécuter `python -m pytest submission-service/tests -q` depuis la racine. Le test du moteur nécessite Python et Node.js.

## Déploiement local

Construire les images `algoquest-runner:local` et `algoquest-submission:local`, les charger dans Minikube, puis appliquer `k8s/submission-service.yaml`. Redis doit être disponible à l’adresse configurée. Appliquer également les deux manifests Ingress.

Le runner est désactivé par défaut. Avant d’activer `RUNNER_ENABLED=true`, vérifier que le CNI applique réellement la politique de refus réseau du namespace `algoquest-runners`. Les jobs utilisent un compte sans jeton, un système de fichiers en lecture seule et des limites CPU, mémoire et durée. Ces mesures conviennent à une démonstration locale contrôlée. Un service public nécessite une isolation renforcée, une limitation des requêtes et une revue de sécurité.
