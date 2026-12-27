/** A hand-drawn loop: a wobbly circle, as a mouse would report it. `waves` are [how many, how deep, turned by]. */
export function loop(waves = [], { x = 100, y = 62, rx = 75, ry = 42, points = 240, shake = 0 } = {}) {
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * 2 * Math.PI;
    const r = waves.reduce((sum, [n, deep, turned = 0]) => sum + deep * Math.cos(n * a + turned), 1);
    const j = shake * Math.sin(i * 12.9898) * Math.cos(i * 4.1414);
    return { x: x + rx * r * Math.cos(a) + j, y: y + ry * r * Math.sin(a) - j };
  });
}
