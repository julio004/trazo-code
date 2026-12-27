import { encode, toSVG } from './trazo/trazo.js';
import { FRAME_GAP, FRAME_WIDTH } from './trazo/render.js';
import { SRC, paperSVG } from './camera.js';
import { handDrawn } from './hand.js';

const $ = (id) => document.getElementById(id);

// Remember the language chosen by hand, for this site and for the app.
for (const a of document.querySelectorAll('a[data-lang]')) a.addEventListener('click', () => { try { localStorage.setItem('trazo.idioma', a.dataset.lang); } catch { /* storage is blocked */ } });

// ---- the sheet: what you write becomes strokes
const ink = document.querySelectorAll('.ink path');
ink.forEach((p, i) => p.style.setProperty('--i', i));
$('word')?.addEventListener('input', () => {
  const symbol = encode($('word').value.trim() || 'hola', { level: 'M' });
  $('sheet').className = 'still';
  $('sheet').innerHTML = handDrawn(symbol, 'Trazo Code');
  $('count').textContent = $('count').dataset.t.replace('{n}', symbol.width * symbol.height);
});

// ---- the live test
const TEXT = 'https://trazocode.com';
const RANGE = { bend: 80, wave: 1, crumple: 1, stain: 0.25 };
function worker(file) {
  const w = new Worker(new URL(file, import.meta.url), { type: 'module' }), waiting = new Map();
  let n = 0;
  w.onmessage = ({ data }) => { waiting.get(data.id)?.ok(data); waiting.delete(data.id); };
  w.onerror = () => { for (const { fail } of waiting.values()) fail(new Error(file)); waiting.clear(); };
  return { post: (m) => w.postMessage(m), ask: (m, move = []) => new Promise((ok, fail) => { waiting.set(++n, { ok, fail }); w.postMessage({ ...m, id: n }, move); }) };
}
async function raster(body, viewBox) {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(paperSVG(body, viewBox));
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: SRC, height: SRC }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, SRC, SRC);
  const { data } = g.getImageData(0, 0, SRC, SRC), gray = new Float32Array(SRC * SRC);
  for (let i = 0; i < gray.length; i++) gray[i] = data[4 * i];
  return gray;
}
async function lab() {
  const camera = worker('./photo.js'), reader = worker('./reader.js'), qr = $('pQ').dataset, words = $('knobs').dataset;
  const symbol = encode(TEXT, { level: 'H' }), pad = FRAME_GAP + FRAME_WIDTH / 2, side = symbol.width + 2 * pad;
  camera.post({ name: 'T', paper: await raster(toSVG(symbol, { paper: 'none' }).replace(/^<svg[^>]*>|<\/svg>$/g, ''), `${-pad} ${-pad} ${side} ${side}`) });
  camera.post({ name: 'Q', paper: await raster(`<path d="${qr.d}" shape-rendering="crispEdges"/>`, `0 0 ${qr.n} ${qr.n}`) });
  let seed = 4, busy = false, stale = false;
  async function shot(name, format) {
    const kind = document.querySelector('input[name=kind]:checked').value;
    const options = { px: 290, turn: 6, noise: 3, [kind]: (RANGE[kind] * $('amount').value) / 100 };
    const p = await camera.ask({ name, seed, options }), image = new ImageData(p.data, p.width, p.height);
    const { hits } = await reader.ask({ data: p.data.slice(), width: p.width, height: p.height, maxTime: 1500, formats: [format] });
    return () => {
      $(`p${name}`).getContext('2d').putImageData(image, 0, 0);
      const ok = hits[0]?.text === TEXT, s = $(`s${name}`);
      s.textContent = ok ? `${words.yes}: trazocode.com` : words.no;
      s.classList.toggle('ok', ok);
    };
  }
  async function take() {
    if (busy) { stale = true; return; }
    busy = true;
    try {
      do { stale = false; for (const show of await Promise.all([shot('T', 'Trazo'), shot('Q', 'QR')])) show(); } while (stale);
    } catch { failed(); } finally { busy = false; }
  }
  $('knobs').addEventListener('input', take);
  $('again').onclick = () => { seed = 1 + Math.floor(Math.random() * 1e6); take(); };
  take();
}
const failed = () => { $('sT').textContent = $('knobs').dataset.fail; };
if ($('knobs')) { // start when it is about to be seen
  const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); lab().catch(failed); } }, { rootMargin: '400px' });
  seen.observe($('knobs'));
}
