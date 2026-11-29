import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderTrailMap } from '../src/trail-map.mjs';

class Node {
  constructor(name) { this.name = name; this.children = []; this.attributes = {}; this.classList = { add: value => this.classes.add(value) }; this.classes = new Set(); }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  get namespaceURI() { return 'http://www.w3.org/2000/svg'; }
  querySelectorAll(name) { return this.children.flatMap(child => [child, ...child.querySelectorAll(name)]).filter(child => child.name === name); }
}
function fixture(run) {
  const doc = { createElementNS: (_ns, name) => new Node(name) };
  const container = new Node('container'); container.ownerDocument = doc;
  renderTrailMap(container, run);
  return container.children[0];
}

test('renders unique route nodes and actual grouped route edges', () => {
  const svg = fixture(null);
  assert.equal(svg.querySelectorAll('rect').length, 17);
  assert.equal(svg.querySelectorAll('line').length, 18);
  assert.deepEqual(svg.querySelectorAll('g').filter(g => g.attributes['data-point']).map(g => g.attributes['data-point']), [...new Set(svg.querySelectorAll('g').filter(g => g.attributes['data-point']).map(g => g.attributes['data-point']))]);
  assert.equal(svg.querySelectorAll('title').find(t => t.textContent.includes('Collado')) !== undefined, true);
  assert.equal(svg.querySelectorAll('title').find(t => t.textContent.includes('Pedregal')) !== undefined, true);
});

test('keeps the high markers on the mountain stepped outline', () => {
  const groups = fixture(null).querySelectorAll('g');
  for (const [id, x, y] of [['summit', 326, 102], ['upper-ridge', 388, 173], ['upper-forest', 474, 250]]) {
    const marker = groups.find(g => g.attributes['data-point'] === id).querySelectorAll('rect')[0];
    assert.deepEqual([Number(marker.attributes.x) + 7, Number(marker.attributes.y) + 7], [x, y], id);
  }
});

test('separates the first Bosque and Pared segments below the ridge', () => {
  const svg = fixture({ status: 'Active', position: 'base' });
  const firstSegment = route => svg.querySelectorAll('g')
    .find(group => group.attributes.class === `map-route route-${route}`).querySelectorAll('line')[0].attributes;
  const [forest, wall, ridge] = ['forest', 'wall', 'ridge'].map(firstSegment);
  assert.deepEqual([forest.y1, wall.y1, ridge.y1], ['350', '350', '350']);
  assert.ok(Number(forest.y2) > Number(wall.y2));
  assert.ok(Number(wall.y2) > Number(ridge.y2));
});

test('places only the Base label to the left of its marker', () => {
  const labels = Object.fromEntries(fixture({ status: 'Active', position: 'base' }).querySelectorAll('g')
    .filter(g => g.querySelectorAll('text').length)
    .map(g => [g.attributes['data-point'], g.querySelectorAll('text')[0].attributes]));
  assert.equal(labels.base['text-anchor'], 'end');
  assert.ok(Number(labels.base.x) < 79);
  for (const id of ['wall-foot', 'forest-entry', 'ridge-entry']) assert.equal(labels[id]['text-anchor'], undefined);
});

test('labels the start Base even when no run is loaded', () => {
  const base = fixture(null).querySelectorAll('g').find(g => g.attributes['data-point'] === 'base');
  assert.equal(base.querySelectorAll('text')[0].textContent, 'Base');
  assert.equal(base.querySelectorAll('title')[0].textContent, 'Base');
});

test('shows only current and next labels while active and marks confirmed location blue', () => {
  const svg = fixture({ status: 'Active', position: 'ridge_entry' });
  const groups = svg.querySelectorAll('g');
  assert.equal(groups.find(g => g.attributes['data-point'] === 'ridge-entry').attributes.class.includes('is-current'), true);
  assert.deepEqual(groups.filter(g => g.attributes['data-point'] && g.querySelectorAll('text').length).map(g => g.attributes['data-point']).sort(), ['ridge-entry', 'saddle']);
  assert.equal(groups.find(g => g.attributes['data-point'] === 'ridge-entry').attributes.class.includes('is-current'), true);
  assert.equal(groups.find(g => g.attributes['data-point'] === 'saddle').querySelectorAll('title')[0].textContent.includes('Collado'), true);
});
