// Tattoos: ink that widens and fades, on a forearm. Which size still reads?
//   node bench/tattoo.js [--seed 1] [--trials 16] [--calm] [--out file.json]   or   --figure file.png
// Lines are drawn at their real width in mm; `spread` mm are added to it, the edge softens and the ink fades.
// There is no published measurement of spread in mm, so it is swept instead of assumed.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { encode, read, strokes } from '../src/trazo.js';
import { paper, rgba, rng, shoot, wobble } from './sim.js';

const SIZES = process.argv.includes('--calm') ? [40, 50, 60, 80] : [20, 30, 40, 50, 60, 80], SPREADS = [0.3, 1, 1.5, 2], TEXTS = { hola: 'hola', enlace: 'https://trazo.org/a7' };
const KINDS = ['trazoM', 'trazoH', 'qrM', 'qrH'];
// --calm: arm held still and a very precise tattooist, the best case for QR.
const CALM = process.argv.includes('--calm') ? { hand: 0.1, wave: 0 } : {};
const HAND = 0.2; // mm, a tattooist following a stencil
const ARM = 40; // mm, radius of a forearm

function design(kind, text, mm, spread, r, hand) {
  const level = kind.at(-1), drift = wobble(r, mm, hand * 2), j = () => hand * r.gauss();
  if (kind.startsWith('trazo')) {
    const s = encode(text, { level }), u = mm / s.width, line = Math.min(1.2, Math.max(0.4, 0.2 * u));
    const d = strokes(s).map((q) => {
      const [dx, dy] = drift(q.x1 * u, q.y1 * u);
      return `M${q.x1 * u + dx + j()} ${q.y1 * u + dy + j()}L${q.x2 * u + dx + j()} ${q.y2 * u + dy + j()}`;
    }).join('');
    return `<path d="${d}" fill="none" stroke="#000" stroke-linecap="round" stroke-width="${line + spread}"/>`;
  }
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: level }).modules, u = mm / size;
  // Corners move together, so neighbouring modules stay joined as in one filled shape.
  const at = Array.from({ length: (size + 1) ** 2 }, (_, i) => {
    const x = (i % (size + 1)) * u, y = Math.floor(i / (size + 1)) * u, [dx, dy] = drift(x, y);
    return `${x + dx + j()} ${y + dy + j()}`;
  });
  let d = '';
  for (let i = 0; i < data.length; i++) if (data[i]) {
    const c = Math.floor(i / size) * (size + 1) + (i % size);
    d += `M${at[c]}L${at[c + 1]}L${at[c + size + 2]}L${at[c + size + 1]}Z`;
  }
  return `<path d="${d}" fill="#000" stroke="#000" stroke-linejoin="round" stroke-width="${spread}"/>`;
}

function blur(g, n, sigma) {
  const k = Math.ceil(3 * sigma), w = Array.from({ length: 2 * k + 1 }, (_, i) => Math.exp(-((i - k) ** 2) / (2 * sigma * sigma))), sum = w.reduce((a, b) => a + b);
  for (const step of [1, n]) {
    const out = new Float32Array(g.length);
    const last = g.length - 1;
    for (let i = 0; i <= last; i++) {
      let v = 0;
      for (let t = -k, at = i - k * step; t <= k; t++, at += step) v += w[t + k] * (at < 0 || at > last ? 255 : g[at]);
      out[i] = v / sum;
    }
    g = out;
  }
  return g;
}

/** Photograph of a healed tattoo of side mm. */
export function tattoo(kind, text, mm, spread, seed, { hand = HAND, wave = 0.3, arm = ARM, tilt = 15 } = {}) {
  const r = rng(seed), scale = 500 / mm; // raster pixels per mm
  let ink = paper(design(kind, text, mm, spread, r, hand), `0 0 ${mm} ${mm}`, false);
  const n = Math.sqrt(ink.length);
  ink = blur(ink, n, (0.12 + 0.2 * spread) * scale);
  const fade = 0.85 - 0.2 * Math.min(2, spread); // share of the skin's light the ink takes away
  const q = rng(seed + 1), spots = Array.from({ length: 6 }, () => [q.range(-1, 1) * 0.02, q.range(-1, 1) * 0.02, q.range(0, 6.28)]);
  let hairs = '';
  for (let i = 0; i < 40; i++) { const x = q.range(-0.4, 1.4) * mm, y = q.range(-0.4, 1.4) * mm; hairs += `M${x} ${y}q${q.range(2, 6)} ${q.range(-2, 2)} ${q.range(5, 14)} ${q.range(-4, 4)}`; }
  const hair = paper(`<svg x="${-mm}" y="${-mm}" width="${3 * mm}" height="${3 * mm}" viewBox="${-mm} ${-mm} ${3 * mm} ${3 * mm}" overflow="visible"><path d="${hairs}" fill="none" stroke="#777" stroke-width=".12"/></svg>`, `0 0 ${mm} ${mm}`, false);
  const skin = ink.map((v, i) => {
    const x = i % n, y = Math.floor(i / n);
    let m = 0;
    for (const [a, b, p] of spots) m += Math.sin(a * x + b * y + p);
    const patchy = 1 - 0.12 * Math.max(0, Math.sin(0.03 * x + spots[0][2]) * Math.sin(0.027 * y + spots[1][2])); // uneven ink
    return (195 + 3 * m) * (1 - fade * patchy * (1 - v / 255)) * (0.4 + 0.6 * hair[i] / 255);
  });
  const c = rng(seed + 2);
  return shoot(skin, c, { px: Math.min(330, 6 * mm), turn: c.range(0, 360), tilt, bend: Math.min(75, (mm / 2 / arm) * 57.3), wave, blur: 0.9, noise: 5 });
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const seed = +arg('--seed', 1), trials = +arg('--trials', 16);
const run = (cmd, args) => new Promise((ok) => {
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  p.stdout.on('data', (c) => { text += c; });
  p.on('close', (code) => ok({ text, code }));
});

async function job(name, mm, spread, tmp) {
  const { default: jsQR } = await import('jsqr'), { readBarcodes } = await import('zxing-wasm/reader');
  const text = TEXTS[name], hits = Object.fromEntries(KINDS.map((k) => [k, new Set()])), images = [], meta = [];
  let wrong = 0;
  for (let t = 0; t < trials; t++) for (const kind of KINDS) {
    const img = tattoo(kind, text, mm, spread, seed * 1e6 + mm * 1e4 + spread * 1e3 + t * 10, CALM);
    if (kind.startsWith('trazo')) {
      const hit = read(img);
      if (hit?.text === text) hits[kind].add(t); else if (hit) wrong++;
      continue;
    }
    const q = rgba(img), z = await readBarcodes(q, { tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, formats: ['QRCode'], maxNumberOfSymbols: 1 });
    if (z[0]?.text === text || jsQR(q.data, q.width, q.height)?.data === text) { hits[kind].add(t); continue; }
    images.push(Buffer.from(img.data)); meta.push({ t: t * 4 + KINDS.indexOf(kind), w: img.width, h: img.height, text });
  }
  const base = join(tmp, `${name}-${mm}-${spread}`);
  writeFileSync(`${base}.bin`, Buffer.concat(images)); writeFileSync(`${base}.json`, JSON.stringify(meta));
  for (let start = 0; start < meta.length;) { // OpenCV may crash on an image: skip it and go on
    const { text: out, code } = await run('python', [fileURLToPath(new URL('./opencv_qr.py', import.meta.url)), base, String(start)]);
    const rows = out.split('\n').map((l) => l.trim().split(' ').map(Number)).filter((x) => x.length === 3);
    for (const [, id, ok] of rows) if (ok) hits[KINDS[id % 4]].add(id >> 2);
    if (!code) break;
    start = (rows.length ? rows.at(-1)[0] : start - 1) + 2;
  }
  const out = { name, mm, spread, wrong };
  for (const k of KINDS) out[k] = Math.round((100 * hits[k].size) / trials);
  console.log(JSON.stringify(out));
}

if (!process.argv[1]?.endsWith('tattoo.js')) { /* imported */ } else if (arg('--job')) await job(...arg('--job').split(',').map((v, i) => (i ? +v : v)), arg('--tmp'));
else if (arg('--figure')) {
  const { PNG } = await import('pngjs');
  const rows = [['trazoM', 'hola', 50], ['trazoM', 'enlace', 60], ['qrH', 'enlace', 60]], W = 561;
  const png = new PNG({ width: W * SPREADS.length, height: W * rows.length });
  png.data.fill(255);
  rows.forEach(([kind, name, mm], y) => SPREADS.forEach((s, x) => {
    const img = tattoo(kind, TEXTS[name], mm, s, 5, CALM), o = (W - img.width) >> 1;
    for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) png.data.fill(img.data[j * img.width + i], 4 * ((y * W + j + o) * png.width + x * W + i + o), 4 * ((y * W + j + o) * png.width + x * W + i + o) + 3);
  }));
  writeFileSync(arg('--figure'), PNG.sync.write(png, { colorType: 0 }));
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'trazo-')), jobs = [], results = [];
  for (const name of Object.keys(TEXTS)) for (const mm of SIZES) for (const s of SPREADS) jobs.push(`${name},${mm},${s}`);
  await Promise.all(Array.from({ length: Math.max(1, Math.min(14, availableParallelism() - 4)) }, async () => {
    while (jobs.length) {
      const j = jobs.pop(), { text, code } = await run(process.execPath, [fileURLToPath(import.meta.url), '--job', j, '--tmp', tmp, '--seed', seed, '--trials', trials, ...(CALM.hand ? ['--calm'] : [])]);
      if (code) throw new Error(`${j} failed`);
      results.push(JSON.parse(text));
    }
  }));
  rmSync(tmp, { recursive: true });
  for (const name of Object.keys(TEXTS)) for (const k of KINDS) {
    console.log(`${name} ${k}   spread ${SPREADS.join(' / ')} mm`);
    for (const mm of SIZES) console.log(`  ${mm} mm  ${SPREADS.map((s) => String(results.find((q) => q.name === name && q.mm === mm && q.spread === s)[k]).padStart(4)).join('')}`);
  }
  console.log('wrong reads', results.reduce((a, q) => a + q.wrong, 0));
  if (arg('--out')) writeFileSync(arg('--out'), JSON.stringify({ seed, trials, calm: !!CALM.hand, results }) + '\n');
}
