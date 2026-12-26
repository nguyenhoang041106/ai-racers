// A small line chart: one value for each generation. The empty drawing stands
// in page.html, this fills it in.
const WIDTH = 228, HEIGHT = 56, EDGE = 5; // as in the viewBox there
const MOST_POINTS = 200;

/** At most `most` of the points, evenly spread, always with the first and the last. */
export function thin(points, most) {
  if (points.length <= most) return points;
  return Array.from({ length: most }, (_, i) => points[Math.round((i * (points.length - 1)) / (most - 1))]);
}

/**
 * @param figure the element from page.html
 * @param tell turns a value into words, such as "312 m"
 * @param range turns the points into [value at the bottom, value at the top]
 */
export function createChart(figure, { tell, range }) {
  const svg = figure.querySelector('svg'), line = svg.querySelector('path');
  const dot = svg.querySelector('circle'), note = figure.querySelector('output');
  let points = [], x = () => 0, y = () => 0;

  function point(p) {
    dot.setAttribute('cx', x(p));
    dot.setAttribute('cy', y(p));
    note.textContent = `Generation ${p.generation}: ${tell(p.value)}`;
  }
  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect(), at = ((e.clientX - box.left) / box.width) * WIDTH;
    point(points.reduce((a, b) => (Math.abs(x(b) - at) < Math.abs(x(a) - at) ? b : a)));
  });
  svg.addEventListener('pointerleave', () => point(points.at(-1)));

  /** Shows these points ({ generation, value }); with fewer than two there is nothing to see yet. */
  return function show(all) {
    figure.hidden = all.length < 2;
    if (figure.hidden) return;
    points = thin(all, MOST_POINTS);
    const from = points[0].generation, to = points.at(-1).generation, [low, high] = range(points);
    x = (p) => EDGE + ((WIDTH - 2 * EDGE) * (p.generation - from)) / (to - from);
    y = (p) => HEIGHT - EDGE - ((HEIGHT - 2 * EDGE) * (p.value - low)) / (high - low || 1);
    line.setAttribute('d', points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join(''));
    svg.setAttribute('aria-label', `Best car of each generation: ${tell(points[0].value)} in generation ${from}, ${tell(points.at(-1).value)} in generation ${to}`);
    if (!svg.matches(':hover')) point(points.at(-1));
  };
}
