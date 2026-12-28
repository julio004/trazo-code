// Printed and hand-drawn codes on paper, for the synthetic camera in camera.js.
import { Resvg } from '@resvg/resvg-js';
import QRCode from 'qrcode';
import { encode, toSVG, strokes } from '../src/trazo.js';
import { FRAME_GAP, FRAME_WIDTH, STROKE_WIDTH } from '../src/render.js';
import { SRC, paperSVG, rgba, rng, shoot } from './camera.js';

export { rng, shoot, rgba };

/** The same paper as pixels. */
export const paper = (body, viewBox, printed = true) => raster(paperSVG(body, viewBox, printed));
function raster(svg) {
  const img = new Resvg(svg, { font: { loadSystemFonts: false, fontFiles: ['C:/Windows/Fonts/arial.ttf'] } }).render();
  const px = img.pixels, g = new Float32Array(SRC * SRC);
  for (let i = 0; i < g.length; i++) g[i] = px[4 * i];
  return g;
}

/** Printed Trazo. The frame counts as part of the code side, so strokes get less room. */
export function printTrazo(text, level) {
  const sym = encode(text, { level });
  const g = FRAME_GAP + FRAME_WIDTH / 2, n = sym.width + 2 * g;
  const inner = toSVG(sym, { paper: 'none' }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return paper(inner, `${-g} ${-g} ${n} ${n}`);
}

/**
 * Cloth covered with the same Trazo again and again, without gaps or frames. It fills the whole picture.
 * copies = how many fit across it, r = where the first one is cut. options.height as in encode().
 */
export function weaveTrazo(text, level, r, { copies = 2.5, height } = {}) {
  const sym = encode(text, { level, height }), { width: W, height: H } = sym;
  const n = Math.ceil(W * copies), a = Math.floor(r() * W), b = Math.floor(r() * H);
  const cells = Uint8Array.from({ length: n * n }, (_, i) => sym.cells[((Math.floor(i / n) + b) % H) * W + (((i % n) + a) % W)]);
  return weave({ width: n, cells });
}
/** A square grid of strokes, from edge to edge of the picture. */
export function weave(grid) {
  const d = strokes(grid).map((s) => `M${s.x1} ${s.y1}L${s.x2} ${s.y2}`).join(''), n = grid.width;
  return raster(`<svg xmlns="http://www.w3.org/2000/svg" width="${SRC}" height="${SRC}" viewBox="0 0 ${n} ${n}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" stroke="#000" stroke-width="${STROKE_WIDTH}" stroke-linecap="round"/></svg>`);
}

/** Printed QR. The side is measured without its quiet zone, which is left blank around it. */
export function printQR(text, level) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: level }).modules;
  let d = '';
  for (let i = 0; i < data.length; i++) if (data[i]) d += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
  return paper(`<path d="${d}" fill="#000" shape-rendering="crispEdges"/>`, `0 0 ${size} ${size}`);
}

/**
 * Hand-drawn versions on a square of `mm` millimetres with a pen of `pen` mm.
 * err = standard deviation of every hand movement in mm (same hand for both codes).
 */
export function drawTrazo(text, level, r, { mm = 60, pen = 0.7, err = 0.5 } = {}) {
  const sym = encode(text, { level }), n = sym.width, u = mm / n;
  const drift = wobble(r, mm, err * 1.5);
  let d = '';
  for (const s of strokes(sym)) {
    if (r() < 0.005) continue; // forgotten stroke
    const [dx, dy] = drift((s.x1 + s.x2) / 2 * u, (s.y1 + s.y2) / 2 * u);
    const p = (x, y) => [x * u + dx + err * r.gauss(), y * u + dy + err * r.gauss()];
    const a = p(s.x1, s.y1), b = p(s.x2, s.y2);
    const m = [(a[0] + b[0]) / 2 + err * 0.6 * r.gauss(), (a[1] + b[1]) / 2 + err * 0.6 * r.gauss()];
    d += `<path stroke-width="${(pen * r.range(0.8, 1.4)).toFixed(2)}" d="M${a}Q${m} ${b}"/>`;
  }
  return paper(`<g fill="none" stroke="#111" stroke-linecap="round">${d}</g>`, `0 0 ${mm} ${mm}`);
}
export function drawQR(text, level, r, { mm = 60, pen = 0.7, err = 0.5 } = {}) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: level }).modules, u = mm / size;
  const drift = wobble(r, mm, err * 1.5);
  let d = '';
  for (let i = 0; i < data.length; i++) {
    if (!data[i] || r() < 0.005) continue;
    const x = (i % size) * u, y = Math.floor(i / size) * u;
    const [dx, dy] = drift(x, y);
    const q = [[0, 0], [u, 0], [u, u], [0, u]].map(([a, b]) => [x + a + dx + err * r.gauss() * 0.5, y + b + dy + err * r.gauss() * 0.5]);
    d += `M${q[0]}L${q[1]}L${q[2]}L${q[3]}Z`;
  }
  return paper(`<path d="${d}" fill="#111" stroke="#111" stroke-width="${pen * 0.3}" stroke-linejoin="round"/>`, `0 0 ${mm} ${mm}`);
}
/** Slow drift of the hand across the page. */
export function wobble(r, mm, amp) {
  const w = Array.from({ length: 4 }, () => [r.range(-1, 1), r.range(-1, 1), r.range(0, 6.28), amp * r.gauss() / 1.4, amp * r.gauss() / 1.4]);
  return (x, y) => {
    let a = 0, b = 0;
    for (const [kx, ky, p, ax, ay] of w) { const s = Math.sin((6.28 * (kx * x + ky * y)) / mm + p); a += ax * s; b += ay * s; }
    return [a, b];
  };
}
