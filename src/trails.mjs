import map from '../maps/route-01.json' with { type: 'json' };

const names = {
  base: 'Campamento base', summit: 'Cima del Chirripó', 'wall-foot': 'Pared', ledge: 'Cornisa',
  'upper-wall': 'Pared alta', 'ridge-entry': 'Cresta', saddle: 'Collado', 'rock-field': 'Pedregal',
  lookout: 'Mirador', 'upper-ridge': 'Cresta alta', 'forest-entry': 'Bosque', creek: 'Quebrada',
  'oak-grove': 'Robledal', boardwalk: 'Pasarela', clearing: 'Claro', meadow: 'Sabana',
  'upper-forest': 'Bosque alto',
};

export const budget = map.budget;
export const positionName = position => names[position.replaceAll('_', '-')] ?? position;
export function trailChoices(run) {
  if (run?.status !== 'Active') return [];
  const position = run.position.replaceAll('_', '-');
  return Object.values(map.trails).flat().filter(edge => edge.from === position);
}
