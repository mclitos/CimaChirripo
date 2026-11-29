const trails = new Map([['forest', ['Bosque', 1]], ['wall', ['Pared', 3]]]);

export function showFirstStep(trail) {
  const [position, cost] = trails.get(trail);
  return { position, remaining: 8 - cost, steps: 1 };
}
