// A code as a pen would draw it on squared paper: one stroke per square, slightly uneven. Used at build time and in the page.
import { strokes } from './trazo/trazo.js';
import { rng } from './camera.js';

export function handDrawn(symbol, label) {
  const { width: W, height: H } = symbol, r = rng(11), f = (v) => v.toFixed(2), j = () => 0.028 * r.gauss();
  const n = Math.max(W, H), x0 = -2 - (n - W) / 2, y0 = -2 - (n - H) / 2, side = n + 4;
  let grid = '';
  // The squares go on past the picture, so the sheet can be any shape.
  for (let i = Math.ceil(x0 - side); i <= x0 + 2 * side; i++) grid += `M${i} ${y0 - side}v${3 * side}`;
  for (let i = Math.ceil(y0 - side); i <= y0 + 2 * side; i++) grid += `M${x0 - side} ${i}h${3 * side}`;
  const lines = strokes(symbol).map((s) => {
    const a = [s.x1 + j(), s.y1 + j()], b = [s.x2 + j(), s.y2 + j()], m = [(a[0] + b[0]) / 2 + 1.6 * j(), (a[1] + b[1]) / 2 + 1.6 * j()];
    return `<path pathLength="1" stroke-width="${f(0.17 * r.range(0.9, 1.2))}" d="M${a.map(f)}Q${m.map(f)} ${b.map(f)}"/>`;
  }).join('');
  return `<svg viewBox="${x0} ${y0} ${side} ${side}" role="img" aria-label="${label}"><path d="${grid}" stroke="#cfd8ff" stroke-width=".025" fill="none"/>`
    + `<g class="ink" fill="none" stroke="#1b2ba6" stroke-linecap="round">${lines}</g>`
    + `<text x="${W / 2}" y="${f(H + 1.12)}" text-anchor="middle" font-size="${f(n * 0.085)}" fill="#1b2ba6">trazocode.com</text></svg>`;
}
