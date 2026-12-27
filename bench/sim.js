// Synthetic camera. The same paper, deformation, light and sensor are applied to every code type.
import { Resvg } from '@resvg/resvg-js';
import QRCode from 'qrcode';
import { encode, toSVG, strokes } from '../src/trazo.js';

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f());
  f.range = (lo, hi) => lo + (hi - lo) * f();
  return f;
}

const SRC = 900, SIDE = 500, OFF = (SRC - SIDE) / 2; // paper raster and printed code side, in pixels

/** Paper with one code of side SIDE in the middle and some text around, outside any quiet zone. */
export function paper(body, viewBox, printed = true) {
  const line = 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor';
  const text = !printed ? '' : [40, 70, 850, 880].map((y) => `<text x="30" y="${y}" font-family="Arial" font-size="22">${line}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SRC}" height="${SRC}"><rect width="100%" height="100%" fill="#fff"/>${text}`
    + `<svg x="${OFF}" y="${OFF}" width="${SIDE}" height="${SIDE}" viewBox="${viewBox}">${body}</svg></svg>`;
  const img = new Resvg(svg, { font: { loadSystemFonts: false, fontFiles: ['C:/Windows/Fonts/arial.ttf'] } }).render();
  const px = img.pixels, g = new Float32Array(SRC * SRC);
  for (let i = 0; i < g.length; i++) g[i] = px[4 * i];
  return g;
}

/** Printed Trazo. The frame counts as part of the code side, so strokes get less room. */
export function printTrazo(text, level) {
  const sym = encode(text, { level });
  const g = 0.45 + 0.07, n = sym.width + 2 * g;
  const inner = toSVG(sym, { paper: 'none' }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return paper(inner, `${-g} ${-g} ${n} ${n}`);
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

/**
 * Photograph the paper. px = code side in camera pixels when flat and frontal.
 * tilt, turn (degrees), bend (cylinder half-angle over the code, degrees), crumple (0..1),
 * wave (0..1), blur (sigma px), motion (px), noise (gray levels), shade (0..1), stain (area fraction).
 */
export function shoot(src, r, o = {}) {
  const { px = 220, tilt = 0, turn = 0, bend = 0, crumple = 0, wave = 0, blur = 0.6, motion = 0, noise = 4, shade = 0.3, stain = 0 } = o;
  const out = Math.round(px * 1.7), c = out / 2, k = SIDE / px;
  const t = (tilt * Math.PI) / 180, ct = Math.cos(t), st = Math.sin(t), axis = r.range(0, 6.28), ca = Math.cos(axis), sa = Math.sin(axis);
  const ro = (turn * Math.PI) / 180, cr = Math.cos(ro), sr = Math.sin(ro);
  const dist = 3 * SIDE; // camera distance
  const B = (bend * Math.PI) / 180, R = B ? SIDE / 2 / B : 0, ba = r.range(0, 3.14), cb = Math.cos(ba), sb = Math.sin(ba);
  const folds = Array.from({ length: 7 }, () => {
    const a = r.range(0, 6.28), q = r.range(0, 6.28);
    return [Math.cos(a), Math.sin(a), r.range(-0.45, 0.45) * SIDE, crumple * r.range(0.15, 0.6), Math.cos(q), Math.sin(q), r.range(-1, 1)];
  });
  const waves = Array.from({ length: 3 }, () => [r.range(0.6, 1.8) * 6.28 / SIDE, r.range(0, 6.28), r.range(0, 6.28), wave * SIDE * 0.06 * r.range(0.5, 1), r.range(0, 6.28)]);
  const la = r.range(0, 6.28), lx = Math.cos(la) / SIDE, ly = Math.sin(la) / SIDE;
  // One round stain that covers `stain` of the code area, centred somewhere on the code.
  const sr2 = (stain * SIDE * SIDE) / Math.PI, sR = Math.sqrt(sr2);
  const sx = r.range(-1, 1) * Math.max(0, SIDE / 2 - sR), sy = r.range(-1, 1) * Math.max(0, SIDE / 2 - sR), dark = r() < 0.5 ? 25 : 235;

  const SS = 2, big = out * SS, hi = new Float32Array(big * big);
  for (let j = 0; j < big; j++) for (let i = 0; i < big; i++) {
    let x = ((i + 0.5) / SS - c) * k, y = ((j + 0.5) / SS - c) * k;
    [x, y] = [cr * x + sr * y, -sr * x + cr * y];
    let light = 1;
    if (tilt) { // plane rotated about an axis in the image
      let u = ca * x + sa * y, v = -sa * x + ca * y;
      const s = dist / (dist * ct - v * st);
      if (s <= 0 || s > 8) { hi[j * big + i] = 200; continue; }
      v *= s; u = (u * (dist + v * st)) / dist;
      x = ca * u - sa * v; y = sa * u + ca * v;
    }
    if (B) {
      let u = cb * x + sb * y; const v = -sb * x + cb * y;
      if (Math.abs(u) >= R * 0.999) { hi[j * big + i] = 170; continue; }
      const p = Math.asin(u / R); light *= 0.45 + 0.55 * Math.cos(p); u = R * p;
      x = cb * u - sb * v; y = sb * u + cb * v;
    }
    if (crumple) {
      let ax = 0, ay = 0;
      for (const [nx, ny, d, g, qx, qy, h] of folds) {
        const e = Math.abs(nx * x + ny * y - d) - SIDE * 0.2, side = nx * x + ny * y > d ? 1 : -1;
        ax += g * 0.35 * e * qx; ay += g * 0.35 * e * qy; light *= 1 + 0.35 * crumple * side * h;
      }
      x += ax; y += ay;
    }
    if (wave) {
      let ax = 0, ay = 0;
      for (const [f, a, p, m, q] of waves) { const s = Math.sin(f * (Math.cos(a) * x + Math.sin(a) * y) + p); ax += m * s * Math.cos(q); ay += m * s * Math.sin(q); light *= 1 + 0.12 * wave * s; }
      x += ax; y += ay;
    }
    let v;
    const a = x + SRC / 2 - 0.5, b = y + SRC / 2 - 0.5;
    if (a < 0 || b < 0 || a >= SRC - 1 || b >= SRC - 1) v = 200;
    else {
      const a0 = a | 0, b0 = b | 0, p = a - a0, q = b - b0, z = b0 * SRC + a0;
      v = (src[z] * (1 - p) + src[z + 1] * p) * (1 - q) + (src[z + SRC] * (1 - p) + src[z + SRC + 1] * p) * q;
    }
    if (stain && (x - sx) ** 2 + (y - sy) ** 2 < sr2) v = dark;
    hi[j * big + i] = (25 + 0.8 * v) * Math.max(0.15, Math.min(1.25, light)) * (1 + shade * (lx * x + ly * y));
  }
  // Downsample, optics, motion, sensor.
  let img = new Float32Array(out * out);
  for (let j = 0; j < out; j++) for (let i = 0; i < out; i++) {
    const z = j * SS * big + i * SS;
    img[j * out + i] = (hi[z] + hi[z + 1] + hi[z + big] + hi[z + big + 1]) / 4;
  }
  if (blur > 0) {
    const n = Math.ceil(blur * 3), w = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-((i - n) ** 2) / (2 * blur * blur)));
    const sum = w.reduce((p, q) => p + q);
    for (const [dx, dy] of [[1, 0], [0, 1]]) img = convolve(img, out, w.map((v, i) => [(i - n) * dx, (i - n) * dy, v / sum]));
  }
  if (motion > 0) {
    const a = r.range(0, 6.28), n = Math.max(3, Math.ceil(motion * 2));
    img = convolve(img, out, Array.from({ length: n }, (_, i) => { const s = (i / (n - 1) - 0.5) * motion; return [Math.round(s * Math.cos(a)), Math.round(s * Math.sin(a)), 1 / n]; }));
  }
  const data = new Uint8ClampedArray(out * out);
  for (let i = 0; i < data.length; i++) data[i] = img[i] + noise * r.gauss();
  return { data, width: out, height: out };
}
function convolve(img, n, taps) {
  const res = new Float32Array(img.length);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0;
    for (const [dx, dy, w] of taps) s += w * img[Math.min(n - 1, Math.max(0, y + dy)) * n + Math.min(n - 1, Math.max(0, x + dx))];
    res[y * n + x] = s;
  }
  return res;
}
export const rgba = ({ data, width, height }) => {
  const d = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i++) { d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = data[i]; d[4 * i + 3] = 255; }
  return { data: d, width, height };
};
