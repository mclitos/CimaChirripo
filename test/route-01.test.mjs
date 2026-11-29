import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const mapUrl = new URL('../maps/route-01.json', import.meta.url);

for (const { trail, steps, cost, blockedAt } of [
  { trail: 'wall', steps: 4, cost: 9, blockedAt: 'energy' },
  { trail: 'ridge', steps: 6, cost: 8, blockedAt: null },
  { trail: 'forest', steps: 8, cost: 6, blockedAt: 'steps' },
]) {
  test(`route 01: ${trail} ${blockedAt ? `runs out of ${blockedAt}` : 'reaches the summit'}`, () => {
    const map = JSON.parse(readFileSync(mapUrl, 'utf8'));
    assert.deepEqual(map.budget, { moves: 7, energy: 8 });
    const edges = map.trails[trail];
    assert.equal(edges.length, steps);
    assert.equal(edges.reduce((total, edge) => total + edge.energy, 0), cost);

    let position = map.start;
    let available = map.budget.energy;
    let moves = map.budget.moves;
    let blocked = null;
    for (const edge of edges) {
      assert.equal(edge.from, position);
      if (!moves || available < edge.energy) {
        blocked = !moves ? 'steps' : 'energy';
        break;
      }
      available -= edge.energy;
      moves--;
      position = edge.to;
    }
    assert.equal(edges.at(-1).to, map.finish);
    assert.equal(blocked, blockedAt);
    assert.equal(position === map.finish, blockedAt === null);
  });
}
