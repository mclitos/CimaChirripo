import map from '../maps/route-01.json' with { type: 'json' };
import { positionName } from './trails.mjs';

const points = {
  base: [86, 350], 'wall-foot': [178, 324], ledge: [178, 251], 'upper-wall': [267, 251],
  'ridge-entry': [178, 286], saddle: [267, 183], 'rock-field': [354, 183], lookout: [354, 152],
  'upper-ridge': [388, 173], 'forest-entry': [128, 350], creek: [267, 324], 'oak-grove': [354, 324],
  boardwalk: [430, 324], clearing: [476, 286], meadow: [520, 286], 'upper-forest': [474, 250], summit: [326, 102],
};
const create = (doc, name) => doc.createElementNS('http://www.w3.org/2000/svg', name);

export function renderTrailMap(container, run) {
  const doc = container.ownerDocument;
  const active = run?.status === 'Active' ? run.position.replaceAll('_', '-') : null;
  const outgoing = Object.values(map.trails).flat().filter(edge => edge.from === active);
  const next = new Set(outgoing.map(edge => edge.to));
  const visibleLabels = active ? new Set([active, ...next]) : new Set(['base', 'summit', ...(run?.position ? [run.position.replaceAll('_', '-')] : [])]);
  const svg = create(doc, 'svg');
  svg.setAttribute('viewBox', '0 0 600 370'); svg.setAttribute('class', 'map-points');
  svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'Ubicaciones y senderos de la ruta');
  for (const [route, edges] of Object.entries(map.trails)) {
    const group = create(doc, 'g'); group.setAttribute('class', `map-route route-${route}`); group.setAttribute('aria-label', `Ruta ${route}`);
    for (const edge of edges) {
      const line = create(doc, 'line');
      line.setAttribute('x1', points[edge.from][0]); line.setAttribute('y1', points[edge.from][1]);
      line.setAttribute('x2', points[edge.to][0]); line.setAttribute('y2', points[edge.to][1]);
      line.setAttribute('class', `map-edge${edge.from === active ? ' is-available' : ''}`); group.append(line);
    }
    svg.append(group);
  }
  for (const [id, [x, y]] of Object.entries(points)) {
    const group = create(doc, 'g'); group.setAttribute('data-point', id);
    group.setAttribute('class', `map-point${id === active ? ' is-current' : ''}${next.has(id) ? ' is-next' : ''}`);
    const title = create(doc, 'title'); title.textContent = `${positionName(id)}${id === active ? ' — Estás acá' : ''}${next.has(id) ? ' — próximo destino' : ''}`;
    const rect = create(doc, 'rect'); rect.setAttribute('x', x - 7); rect.setAttribute('y', y - 7); rect.setAttribute('width', 14); rect.setAttribute('height', 14);
    group.append(title, rect);
    if (visibleLabels.has(id)) {
      const label = create(doc, 'text');
      const isBase = id === map.start;
      label.setAttribute('x', isBase ? x - 11 : x + 11);
      label.setAttribute('y', isBase ? y + 4 : y - 10);
      if (isBase) label.setAttribute('text-anchor', 'end');
      label.textContent = positionName(id);
      group.append(label);
    }
    svg.append(group);
  }
  container.replaceChildren(svg);
}
