// Trazo against QR, same printed area and same photographs.
//   node bench/run.js [--seed 1] [--trials 30] [--only wave,hand] [--trazo-only] [--out file.json]
// A QR trial counts as read if ANY of its levels (M, H) is read by ANY of the readers
// (ZXing-C++, jsQR, OpenCV). Trazo gets one level (H) and its own reader.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCENARIOS = {
  size: { name: 'Tamaño en la foto (px por lado)', x: [110, 80, 65, 55, 45], shot: (v) => ({ px: v }) },
  tilt: { name: 'Inclinación (grados)', x: [30, 45, 60, 68, 75], shot: (v) => ({ tilt: v }) },
  bend: { name: 'Curvado en cilindro (grados a cada lado)', x: [30, 50, 65, 75, 82], shot: (v) => ({ bend: v }) },
  crumple: { name: 'Papel arrugado (severidad)', x: [0.3, 0.6, 0.9, 1.2, 1.5], shot: (v) => ({ crumple: v }) },
  wave: { name: 'Tela ondulada (severidad)', x: [0.4, 0.7, 1, 1.3, 1.6], shot: (v) => ({ wave: v }) },
  stain: { name: 'Mancha (% del área)', x: [5, 10, 15, 20, 30], shot: (v) => ({ stain: v / 100 }) },
  blur: { name: 'Desenfoque (sigma, px)', x: [1.5, 2.5, 3.5, 4.5, 5.5], shot: (v) => ({ blur: v }) },
  hand: { name: 'Dibujado a mano (error de la mano, mm)', x: [0.3, 0.5, 0.7, 0.9, 1.1], shot: () => ({ px: 300, tilt: 15 }), hand: (v) => ({ err: v }) },
  smallBend: { name: 'Pequeño y curvado 50 grados (px por lado)', x: [160, 110, 80, 65, 55], shot: (v) => ({ px: v, bend: 50 }) },
  smallCrumple: { name: 'Pequeño y arrugado 0,6 (px por lado)', x: [160, 110, 80, 65, 55], shot: (v) => ({ px: v, crumple: 0.6 }) },
  smallWave: { name: 'Pequeño y ondulado 0,7 (px por lado)', x: [160, 110, 80, 65, 55], shot: (v) => ({ px: v, wave: 0.7 }) },
  smallStain: { name: 'Pequeño y manchado 10 % (px por lado)', x: [160, 110, 80, 65, 55], shot: (v) => ({ px: v, stain: 0.1 }) },
  smallHand: { name: 'A mano con error de 0,4 mm (mm por lado)', x: [60, 50, 40, 30, 20], shot: () => ({ px: 300, tilt: 15 }), hand: (v) => ({ mm: v, err: 0.4, pen: 0.5 }) },
  mixed: { name: 'Todo junto (severidad)', x: [0.4, 0.7, 1, 1.3, 1.6], shot: (v) => ({ px: 200, tilt: 35 * v, crumple: 0.4 * v, wave: 0.4 * v, stain: 0.05 * v, blur: 0.6 + 0.6 * v, noise: 4 + 4 * v }) },
};
const TEXTS = ['https://trazo.org/a7', 'https://menu.casalola.mx/mesa/9', 'Lote 4471-B rev. 3'];

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const seed = +arg('--seed', 1), trials = +arg('--trials', 30), trazoOnly = process.argv.includes('--trazo-only');

async function job(key, xi, tmp) {
  const S = await import('./sim.js');
  const { read } = await import('../src/trazo.js');
  const { default: jsQR } = await import('jsqr');
  const { readBarcodes } = await import('zxing-wasm/reader');
  const sc = SCENARIOS[key], v = sc.x[xi], cache = new Map();
  const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const res = { trazo: 0, zxing: 0, jsqr: 0, opencv: 0, qr: 0, wrong: 0, ms: [], failed: [] };
  const images = [], meta = [];
  for (let t = 0; t < trials; t++) {
    const s = seed * 1e6 + xi * 1e4 + t * 10 + key.length * 1e5, text = TEXTS[t % TEXTS.length];
    const shot = { ...sc.shot(v), turn: S.rng(s + 5).range(0, 360) };
    const take = (src) => S.shoot(src, S.rng(s + 1), shot);
    const a = take(sc.hand ? S.drawTrazo(text, 'H', S.rng(s + 2), sc.hand(v)) : memo('T' + text, () => S.printTrazo(text, 'H')));
    const t0 = performance.now();
    const hit = read(a);
    res.ms.push(performance.now() - t0);
    if (hit?.text === text) res.trazo++; else { res.failed.push(t); if (hit) res.wrong++; }
    if (trazoOnly) continue;
    const ok = { zxing: false, jsqr: false };
    for (const level of ['M', 'H']) {
      const q = S.rgba(take(sc.hand ? S.drawQR(text, level, S.rng(s + 2), sc.hand(v)) : memo('Q' + level + text, () => S.printQR(text, level))));
      const z = await readBarcodes(q, { tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, formats: ['QRCode'], maxNumberOfSymbols: 1 });
      ok.zxing ||= z[0]?.text === text;
      ok.jsqr ||= jsQR(q.data, q.width, q.height)?.data === text;
      const gray = Buffer.alloc(q.width * q.height);
      for (let i = 0; i < gray.length; i++) gray[i] = q.data[4 * i];
      images.push(gray); meta.push({ t, w: q.width, h: q.height, text });
    }
    res.zxing += ok.zxing; res.jsqr += ok.jsqr;
    res[`q${t}`] = ok.zxing || ok.jsqr;
  }
  if (!trazoOnly) {
    const base = join(tmp, `${key}-${xi}`);
    writeFileSync(base + '.bin', Buffer.concat(images));
    writeFileSync(base + '.json', JSON.stringify(meta));
    const hits = new Set();
    res.crashes = 0;
    for (let start = 0; start < meta.length;) {
      const { text: lines, code } = await run('python', [fileURLToPath(new URL('./opencv_qr.py', import.meta.url)), base, String(start)]);
      const rows = lines.split('\n').map((l) => l.trim().split(' ').map(Number)).filter((r) => r.length === 3);
      for (const [, t, ok] of rows) if (ok) hits.add(t);
      if (!code) break;
      res.crashes++; // the image being read crashed OpenCV: skip it
      start = (rows.length ? rows.at(-1)[0] : start - 1) + 2;
    }
    res.opencv = hits.size;
    for (let t = 0; t < trials; t++) { if (res[`q${t}`] || hits.has(t)) res.qr++; delete res[`q${t}`]; }
  }
  res.ms.sort((p, q) => p - q);
  res.ms = Math.round(res.ms[res.ms.length >> 1]);
  return res;
}

function run(cmd, args) {
  return new Promise((ok) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    p.stdout.on('data', (d) => { s += d; });
    p.on('close', (code) => ok({ text: s, code }));
  });
}

if (process.argv.includes('--job')) {
  const [key, xi, tmp] = arg('--job').split('|');
  console.log(JSON.stringify(await job(key, +xi, tmp)));
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'trazo-bench-'));
  const only = arg('--only')?.split(',');
  const todo = Object.keys(SCENARIOS).filter((k) => !only || only.includes(k)).flatMap((k) => SCENARIOS[k].x.map((_, i) => [k, i]));
  const table = {};
  await Promise.all(Array.from({ length: Math.max(1, Math.min(+arg('--jobs', 14), availableParallelism() - 4)) }, async () => {
    for (let j; (j = todo.shift());) {
      const [k, i] = j;
      const out = await run(process.execPath, [fileURLToPath(import.meta.url), '--job', `${k}|${i}|${tmp}`, '--seed', seed, '--trials', trials, ...(trazoOnly ? ['--trazo-only'] : [])].map(String));
      if (out.code) throw new Error(`${k} ${i} failed`);
      (table[k] ??= [])[i] = JSON.parse(out.text.trim().split('\n').pop());
    }
  }));
  rmSync(tmp, { recursive: true });
  const pc = (n) => String(Math.round((100 * n) / trials)).padStart(4);
  for (const k of Object.keys(SCENARIOS)) if (table[k]) {
    console.log(`\n${SCENARIOS[k].name}: ${SCENARIOS[k].x.join(' / ')}`);
    for (const c of trazoOnly ? ['trazo'] : ['trazo', 'qr', 'zxing', 'opencv', 'jsqr']) console.log(`  ${c.padEnd(7)}${table[k].map((r) => pc(r[c])).join(' ')} %`);
    console.log(`  ms     ${table[k].map((r) => String(r.ms).padStart(4)).join(' ')}   wrong ${table[k].reduce((a, r) => a + r.wrong, 0)}  opencv crashes ${table[k].reduce((a, r) => a + (r.crashes ?? 0), 0)}`);
  }
  if (arg('--out')) writeFileSync(arg('--out'), JSON.stringify({ seed, trials, scenarios: Object.fromEntries(Object.keys(table).map((k) => [k, { name: SCENARIOS[k].name, x: SCENARIOS[k].x, results: table[k] }])) }, null, 1));
}
