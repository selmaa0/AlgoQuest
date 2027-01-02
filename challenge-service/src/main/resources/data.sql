INSERT INTO challenge (title, description, examples, exercise_constraints, theme, difficulty, points)
SELECT 'Factorielle', 'Calculer n! de façon récursive', 'n = 5, résultat = 120', '0 <= n <= 12', 'RECURSIVITE', 'FACILE', 10
WHERE NOT EXISTS (SELECT 1 FROM challenge WHERE title = 'Factorielle');

INSERT INTO challenge (title, description, examples, exercise_constraints, theme, difficulty, points)
SELECT 'Parcours en profondeur', 'Retourner le parcours DFS du graphe non orienté depuis start. Visiter les voisins par identifiant croissant. solve(input) reçoit une chaîne JSON contenant start et edges, puis retourne la liste des sommets visités.', '{"start":1,"edges":[[1,2],[2,3]]} donne [1,2,3]', 'Le graphe est connexe et contient au plus 100 sommets.', 'GRAPHES', 'MOYEN', 30
WHERE NOT EXISTS (SELECT 1 FROM challenge WHERE title = 'Parcours en profondeur');

INSERT INTO challenge (title, description, examples, exercise_constraints, theme, difficulty, points)
SELECT 'Hauteur d''un arbre', 'Retourner le nombre de niveaux de l''arbre binaire. solve(input) reçoit un tableau JSON en chaîne, en ordre de niveau. Les enfants sont indiqués de gauche à droite pour chaque nœud non nul. null représente un enfant absent.', '[1] donne 1 ; [1,null,2,3] donne 3', 'Le nombre de nœuds est compris entre 1 et 1000.', 'ARBRES', 'FACILE', 15
WHERE NOT EXISTS (SELECT 1 FROM challenge WHERE title = 'Hauteur d''un arbre');
