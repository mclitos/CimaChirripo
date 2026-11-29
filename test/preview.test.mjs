import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showFirstStep } from '../src/preview.mjs';

for (const [trail, position, remaining] of [['forest', 'Bosque', 7], ['wall', 'Pared', 5]]) {
  test(`shows the first step by ${trail}`, () => {
    assert.deepEqual(showFirstStep(trail), { position, remaining, steps: 1 });
  });
}
