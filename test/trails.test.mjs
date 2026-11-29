import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trailChoices } from '../src/trails.mjs';

test('offers three start trails and shows the map costs', () => {
  assert.deepEqual(trailChoices({ status: 'Active', position: 'base', energy: 8 }).map(trail => [trail.to, trail.energy]), [
    ['wall-foot', 3], ['ridge-entry', 1], ['forest-entry', 1],
  ]);
});

test('shows only outgoing trails from the confirmed position', () => {
  assert.deepEqual(trailChoices({ status: 'Active', position: 'ridge_entry', energy: 7 }).map(trail => trail.to), ['saddle']);
  assert.deepEqual(trailChoices({ status: 'Won', position: 'summit', energy: 0 }), []);
});
