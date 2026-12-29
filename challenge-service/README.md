# Challenge Service

Le service expose les challenges via `/api/challenges`.

Les champs facultatifs `examples` et `constraints` contiennent les exemples et les contraintes de l’exercice. Chaque champ accepte jusqu’à 2 000 caractères.

Exemple de corps JSON pour `POST /api/challenges` ou `PUT /api/challenges/{id}`

```json
{
  "title": "Factorielle",
  "description": "Calculer n! de façon récursive",
  "examples": "n = 5, résultat = 120",
  "constraints": "0 <= n <= 12",
  "theme": "RECURSIVITE",
  "difficulty": "FACILE",
  "points": 10
}
```

Pour lancer les tests sous Windows avec Java 17, exécuter `gradlew.bat test` depuis ce dossier.
