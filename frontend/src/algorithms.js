export const graph = {
  nodes: [
    { id: 'A', x: 0, z: -2.5 }, { id: 'B', x: -2.5, z: -0.7 },
    { id: 'C', x: 2.5, z: -0.7 }, { id: 'D', x: -3.5, z: 2 },
    { id: 'E', x: 0, z: 2 }, { id: 'F', x: 3.5, z: 2 },
  ],
  edges: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'E'], ['C', 'F']],
}

export function bubbleFrames(values = [5, 2, 4, 1, 3]) {
  const bars = values.map((value, id) => ({ value, id }))
  const frames = []
  const capture = (message, active = [], sorted = []) => frames.push({
    message, bars: bars.map(bar => ({ ...bar })), active: [...active], sorted: [...sorted],
  })
  const sorted = []
  capture('Voici le tableau de départ.')
  for (let end = bars.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) {
      const pair = [bars[i].id, bars[i + 1].id]
      capture(`On compare ${bars[i].value} et ${bars[i + 1].value}.`, pair, sorted)
      if (bars[i].value > bars[i + 1].value) {
        ;[bars[i], bars[i + 1]] = [bars[i + 1], bars[i]]
        capture('Les deux valeurs échangent leur place.', pair, sorted)
      }
    }
    sorted.push(bars[end].id)
    capture('La plus grande valeur restante est à sa place.', [], sorted)
  }
  if (bars.length) sorted.push(bars[0].id)
  capture('Le tableau est trié.', [], sorted)
  return frames
}

export function bfsFrames() {
  const queue = ['A']
  const discovered = new Set(queue)
  const visited = []
  const frames = []
  const capture = (message, active = '') => frames.push({
    message, active, queue: [...queue], visited: [...visited], discovered: [...discovered],
  })
  capture('On ajoute A à la file de départ.')
  while (queue.length) {
    const current = queue.shift()
    visited.push(current)
    capture(`On visite ${current} en tête de file.`, current)
    const neighbors = graph.edges.flatMap(([a, b]) => a === current ? [b] : b === current ? [a] : []).sort()
    for (const next of neighbors) {
      if (!discovered.has(next)) {
        discovered.add(next)
        queue.push(next)
        capture(`On ajoute le voisin ${next} à la file.`, current)
      }
    }
  }
  capture('La file est vide. Le parcours est terminé.')
  return frames
}

export const lessons = [
  {
    id: 'bubble', title: 'Tri à bulles', category: 'Tri', complexity: 'O(n²)',
    description: 'Comparez les valeurs voisines et observez leurs échanges.',
    theory: 'Le tri à bulles parcourt le tableau et compare chaque paire voisine. Si la gauche est plus grande, les deux valeurs échangent leur place. Après chaque passage, la plus grande valeur restante est placée à droite.',
    example: 'Avec [5, 2, 4], on échange 5 et 2, puis 5 et 4. Le premier passage donne [2, 4, 5].',
    cost: 'Pour n valeurs, le nombre de comparaisons peut atteindre n(n − 1) / 2. Le coût est quadratique.',
    pseudo: 'pour fin de n − 1 à 1\n  pour i de 0 à fin − 1\n    si tableau[i] > tableau[i + 1]\n      échanger les deux valeurs',
  },
  {
    id: 'bfs', title: 'Parcours en largeur', category: 'Graphes', complexity: 'O(V + E)',
    description: 'Explorez un graphe niveau par niveau à l’aide d’une file.',
    theory: 'Le parcours en largeur utilise une file FIFO. On retire le premier sommet, puis on ajoute ses voisins encore inconnus. Chaque sommet est ajouté une seule fois.',
    example: 'Depuis A, on découvre B et C avant D, E et F. La file conserve cet ordre de découverte.',
    cost: 'Chaque sommet et chaque arête sont examinés un nombre constant de fois. V désigne les sommets et E les arêtes.',
    pseudo: 'file ← [départ]\nmarquer départ comme découvert\ntant que file non vide\n  sommet ← retirer en tête\n  pour chaque voisin inconnu\n    marquer et ajouter à la file',
  },
]
