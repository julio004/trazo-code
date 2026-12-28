// False reads. Images that contain stroke lattices or clutter but no valid symbol must return null.
//   node bench/false.js seed count
import { read, encode, toSVG, strokes } from '../src/trazo.js';
import { shoot, rng } from './sim.js';
import { Resvg } from '@resvg/resvg-js';
const [seed, count] = process.argv.slice(2).map(Number);
const r = rng(seed), out = { images: 0, wrong: 0, decodes: 0 };
for (let t = 0; t < count; t++) {
  let body = '';
  const kind = t % 4;
  if (kind === 0) { // perfect lattice of random strokes: the worst case for a finderless code
    const n = 6 + Math.floor(r() * 14);
    const s = { width: n, height: n, cells: Uint8Array.from({ length: n * n }, () => r() * 4) };
    for (const q of strokes(s)) body += `M${q.x1} ${q.y1}L${q.x2} ${q.y2}`;
    body = `<svg x="200" y="200" width="500" height="500" viewBox="0 0 ${n} ${n}"><path d="${body}" stroke="#000" stroke-width=".2" stroke-linecap="round"/></svg>`;
  } else if (kind === 1) { // page of text
    for (let y = 30; y < 900; y += 26) body += `<text x="10" y="${y}" font-family="Arial" font-size="${20 + (t % 9)}">${Array.from({ length: 16 }, () => Math.floor(r() * 1e9).toString(36)).join(' ').replace(/[0-9]/g, 'l')}</text>`;
  } else if (kind === 2) { // random strokes that repeat, like cloth covered with one code
    const n = 6 + Math.floor(r() * 14), side = Math.ceil(n * (1.5 + 2 * r())), tile = Array.from({ length: n * n }, () => r() * 4);
    const s = { width: side, height: side, cells: Uint8Array.from({ length: side * side }, (_, i) => tile[(Math.floor(i / side) % n) * n + ((i % side) % n)]) };
    for (const q of strokes(s)) body += `M${q.x1} ${q.y1}L${q.x2} ${q.y2}`;
    body = `<svg width="900" height="900" viewBox="0 0 ${side} ${side}"><path d="${body}" stroke="#000" stroke-width=".32" stroke-linecap="round"/></svg>`;
  } else { // hatching, dashes and tiles
    const g = 20 + r() * 30;
    for (let y = g; y < 900; y += g) for (let x = g; x < 900; x += g) body += r() < 0.5 ? `<path d="M${x} ${y}l${g * 0.6} 0" stroke="#000" stroke-width="4"/>` : `<path d="M${x} ${y}l${g * 0.4} ${-g * 0.4}" stroke="#000" stroke-width="4"/>`;
  }
  const img = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><rect width="900" height="900" fill="#fff"/>${body}</svg>`, { font: { loadSystemFonts: false, fontFiles: ['C:/Windows/Fonts/arial.ttf'] } }).render();
  const px = img.pixels; // the getter copies the whole image
  const src = Float32Array.from({ length: 810000 }, (_, i) => px[4 * i]);
  const st = {};
  const hit = read(shoot(src, r, { px: kind === 2 ? 500 : 260, turn: r() * 360, tilt: r() * 40, wave: r() * 0.4 }), { stats: st, maxTime: 500 });
  out.images++; out.decodes += st.decodes;
  if (hit) { out.wrong++; console.error(kind, hit); }
}
console.log(JSON.stringify(out));
