import { encode, toSVG, strokes, read } from './src/trazo.js';
import { BENCH } from './bench-data.js';

const $ = (id) => document.getElementById(id);
const INK = '#1b2ba6';

// ---------------------------------------------------------------- reader in a worker, with fallback

let worker = null, seq = 0;
const waiting = new Map();
try {
  worker = new Worker(new URL('./src/worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { waiting.get(data.id)?.done(data.hit); waiting.delete(data.id); };
  worker.onerror = () => { // no worker here: read on this thread instead
    worker = null;
    for (const { image, maxTime, done } of waiting.values()) done(read(image, { maxTime }));
    waiting.clear();
  };
} catch { worker = null; }

function decode(image, maxTime = 1200) {
  if (!worker) return Promise.resolve(read(image, { maxTime }));
  return new Promise((done) => {
    const id = ++seq;
    waiting.set(id, { image, maxTime, done });
    worker.postMessage({ id, data: image.data, width: image.width, height: image.height, maxTime });
  });
}

/** Show decoded text. It comes from an unknown source: text only, and links need a deliberate tap. */
function showText(box, text, note) {
  const b = document.createElement('b');
  b.textContent = text;
  box.replaceChildren(note, b);
  if (/^https?:\/\/[^\s]+$/i.test(text)) {
    let url;
    try { url = new URL(text); } catch { return; }
    const a = document.createElement('a');
    a.href = url.href; a.rel = 'noopener noreferrer'; a.target = '_blank';
    a.textContent = `Abrir ${url.hostname}`;
    box.append(a);
  }
}

// ---------------------------------------------------------------- tabs

const VIEWS = ['crear', 'escanear', 'dibujar'];
function show(view) {
  for (const v of VIEWS) {
    $(`v-${v}`).hidden = v !== view;
    $(`t-${v}`).setAttribute('aria-selected', v === view);
  }
  if (view !== 'escanear') stopCamera();
  if (view === 'dibujar') openPad();
}
for (const v of VIEWS) $(`t-${v}`).onclick = () => { history.replaceState(null, '', `#${v}`); show(v); };
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS.includes(v)) show(v); });

// ---------------------------------------------------------------- create

let symbol = encode('https://example.org', { level: 'H' });
const NAMES = { L: 'ligera', M: 'media', H: 'alta', X: 'extrema' };
function create() {
  const info = $('info');
  try {
    symbol = encode($('text').value, { level: $('level').value, height: +$('shape').value || undefined });
    $('art').innerHTML = toSVG(symbol, { ink: INK });
    const n = symbol.width * symbol.height;
    info.textContent = `${symbol.width} × ${symbol.height}: ${n} trazos, resistencia ${NAMES[symbol.level]}. `
      + (n <= 200 ? `A mano, unos ${Math.max(2, Math.round((n * 2) / 60))} minutos.` : 'Mejor impreso: son muchos trazos para dibujarlos.');
  } catch {
    info.textContent = 'No cabe. Acorta el texto, baja la resistencia o usa la forma cuadrada.';
  }
  lab();
}
for (const id of ['text', 'level', 'shape']) $(id).addEventListener('input', create);
$('toDraw').onclick = () => $('t-dibujar').click();
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(toSVG(symbol, { size: 800 })); $('copy').textContent = 'Copiado'; } catch { $('copy').textContent = 'No se pudo copiar'; }
  setTimeout(() => { $('copy').textContent = 'Copiar SVG'; }, 1800);
};

async function png() {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(toSVG(symbol, { size: 1200 }));
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  c.getContext('2d').drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
(async () => {
  const hosted = window.claude?.use;
  const downloads = hosted ? await window.claude.use('downloads') : null;
  if (hosted && !downloads) return;
  $('save').hidden = false;
  $('save').onclick = async () => {
    const data = await png();
    if (downloads) { try { await downloads.save({ filename: 'trazo-code.png', data }); } catch { /* the viewer declined */ } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: 'trazo-code.png' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
})();

// ---------------------------------------------------------------- scan

let stream = null, last = null;
const grab = document.createElement('canvas');
function frame(source, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  grab.width = Math.round(w * k); grab.height = Math.round(h * k);
  const g = grab.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, grab.width, grab.height);
  return g.getImageData(0, 0, grab.width, grab.height);
}
function outline(hit, w, h) {
  const c = $('over');
  c.width = w; c.height = h;
  if (!hit || hit.corners.length < 4) return;
  const g = c.getContext('2d');
  g.lineWidth = Math.max(3, w / 110); g.strokeStyle = '#ffe14d'; g.lineJoin = 'round';
  g.beginPath();
  for (const p of hit.corners) g.lineTo(p.x, p.y);
  g.closePath(); g.stroke();
}
function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null; last = null;
  $('cam').textContent = 'Abrir cámara';
}
async function loop() {
  const v = $('video');
  while (stream) {
    if (v.videoWidth) {
      const img = frame(v, v.videoWidth, v.videoHeight, 900);
      const hit = await decode(img, 220);
      if (!stream) break;
      outline(hit, img.width, img.height);
      // Two equal readings in a row before trusting a live image.
      if (hit && (hit.sealed ?? hit.text) === last) {
        showText($('scan'), hit.text ?? 'Código con contraseña. Ábrelo con la app Trazo Code.', `Leído: ${hit.width} × ${hit.height}`);
        navigator.vibrate?.(60);
        await new Promise((r) => setTimeout(r, 900));
      }
      if (hit) last = hit.sealed ?? hit.text;
    }
    await new Promise((r) => setTimeout(r, 30));
  }
}
$('cam').onclick = async () => {
  if (stream) return stopCamera();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } });
    const v = $('video');
    v.srcObject = stream; v.hidden = false; $('still').hidden = true;
    await v.play();
    $('cam').textContent = 'Cerrar cámara';
    $('scan').textContent = 'Buscando…';
    loop();
  } catch {
    stopCamera();
    $('scan').textContent = 'La cámara no está disponible aquí. Usa una foto, o abre esta página en el navegador del teléfono.';
  }
};
async function readPhoto(file) {
  stopCamera();
  $('video').hidden = true;
  $('scan').textContent = 'Leyendo…';
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { $('scan').textContent = 'No pude abrir esa imagen. Prueba con JPG o PNG.'; return; }
  const img = frame(bmp, bmp.width, bmp.height, 1600);
  const c = $('still');
  c.hidden = false; c.width = img.width; c.height = img.height;
  c.getContext('2d').putImageData(img, 0, 0);
  const hit = await decode(img, 4000);
  outline(hit, img.width, img.height);
  if (hit) showText($('scan'), hit.text ?? 'Código con contraseña. Ábrelo con la app Trazo Code.', `Leído: ${hit.width} × ${hit.height}`);
  else $('scan').textContent = 'No encontré ningún código Trazo. Acércate más, evita reflejos y deja ver todo el código.';
}
$('photo').onchange = (e) => { if (e.target.files[0]) readPhoto(e.target.files[0]); e.target.value = ''; };
{ // sample image until there is a camera or photo
  const c = $('still'), g = c.getContext('2d');
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 460, 460);
  g.translate(230, 230); g.rotate(-0.22); g.translate(-150, -150); g.scale(300 / symbol.width, 300 / symbol.width);
  inkStrokes(g, strokes(symbol), 0.2, '#26304f');
  outline({ corners: [[-0.6, -0.6], [1, -0.6], [1, 1], [-0.6, 1]].map(([a, b]) => { // around the sample
    const x = (a < 0 ? -162 : 162), y = (b < 0 ? -162 : 162);
    return { x: 230 + x * Math.cos(-0.22) - y * Math.sin(-0.22), y: 230 + x * Math.sin(-0.22) + y * Math.cos(-0.22) };
  }) }, 460, 460);
}

function inkStrokes(g, list, width, color) {
  g.lineCap = 'round'; g.lineWidth = width; g.strokeStyle = color;
  g.beginPath();
  for (const s of list) { g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); }
  g.stroke();
}

// ---------------------------------------------------------------- draw

const pad = $('pad');
let ink = [], padFor = null, line = null, timer = 0, playing = 0;
const cellSize = () => 860 / (symbol.width + 1);
function openPad() {
  const key = `${symbol.width}x${symbol.height}:${symbol.cells.join('')}`;
  if (key !== padFor) { padFor = key; ink = []; playing++; }
  pad.height = Math.round((symbol.height + 1) * cellSize());
  pad.style.aspectRatio = `${pad.width}/${pad.height}`;
  paint(); check();
}
function paint(clean = false) {
  const g = pad.getContext('2d'), u = cellSize();
  g.fillStyle = '#fff'; g.fillRect(0, 0, pad.width, pad.height);
  if (!clean) {
    g.strokeStyle = '#d3dbff'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= symbol.width; i++) { g.moveTo((i + 0.5) * u, u / 2); g.lineTo((i + 0.5) * u, (symbol.height + 0.5) * u); }
    for (let j = 0; j <= symbol.height; j++) { g.moveTo(u / 2, (j + 0.5) * u); g.lineTo((symbol.width + 0.5) * u, (j + 0.5) * u); }
    g.stroke();
    if ($('ghost').checked) {
      g.save(); g.translate(u / 2, u / 2); g.scale(u, u); inkStrokes(g, strokes(symbol), 0.2, '#aebaf5'); g.restore();
    }
  }
  g.strokeStyle = '#17206b'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(6, u * 0.15);
  for (const s of ink) {
    g.beginPath();
    s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (s.length === 1) g.lineTo(s[0][0] + 0.1, s[0][1]);
    g.stroke();
  }
}
function check() {
  clearTimeout(timer);
  const total = symbol.width * symbol.height, box = $('drawn');
  if (!ink.length) { box.textContent = `Faltan ${total} trazos. Empieza por la esquina que quieras.`; return; }
  timer = setTimeout(async () => {
    paint(true);
    const img = pad.getContext('2d').getImageData(0, 0, pad.width, pad.height);
    paint();
    const n = ink.length, hit = n >= 20 ? await decode(img, 700) : null;
    if (n !== ink.length) return;
    if (hit) showText(box, hit.text ?? 'Código con contraseña. Ábrelo con la app Trazo Code.', `Leído con ${n} de ${total} trazos.`);
    else box.textContent = `${n} de ${total} trazos. Todavía no se lee, sigue.`;
  }, 350);
}
const spot = (e) => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * pad.width, ((e.clientY - r.top) / r.height) * pad.height]; };
pad.onpointerdown = (e) => { playing++; pad.setPointerCapture(e.pointerId); line = [spot(e)]; ink.push(line); paint(); };
pad.onpointermove = (e) => { if (line) { line.push(spot(e)); paint(); } };
pad.onpointerup = pad.onpointercancel = () => { if (line) { line = null; check(); } };
$('undo').onclick = () => { playing++; ink.pop(); paint(); check(); };
$('clear').onclick = () => { playing++; ink = []; paint(); check(); };
$('ghost').onchange = () => paint();
$('auto').onclick = async () => {
  const me = ++playing, u = cellSize(), shake = () => (Math.random() + Math.random() + Math.random() - 1.5) * u * 0.14;
  ink = [];
  const list = strokes(symbol), step = Math.max(1, Math.ceil(list.length / 110));
  for (const [i, s] of list.entries()) {
    const p = (x, y) => [(x + 0.5) * u + shake(), (y + 0.5) * u + shake()];
    ink.push([p(s.x1, s.y1), p((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2), p(s.x2, s.y2)]);
    if (i % step === 0) {
      paint();
      await new Promise((r) => setTimeout(r, 16));
      if (me !== playing) return;
      if (i && i % (step * 14) === 0) check();
    }
  }
  paint(); check();
};

// ---------------------------------------------------------------- deformation lab

const S = 600, OUT = 360, SIDE = 400;
const sheet = Object.assign(document.createElement('canvas'), { width: S, height: S });
function flat(draw) {
  const g = sheet.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  g.translate((S - SIDE) / 2, (S - SIDE) / 2);
  draw(g);
  const d = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S);
  for (let i = 0; i < out.length; i++) out[i] = d[4 * i];
  return out;
}
function bend(src, { wave, tilt, stain, blur }) {
  const img = new ImageData(OUT, OUT), k = S / OUT, t = tilt * 1.15, ct = Math.cos(t), st = Math.sin(t), D = 1700;
  const R = SIDE * Math.sqrt((stain * 0.42) / Math.PI), n = 2, tmp = new Float32Array(OUT * OUT);
  for (let j = 0; j < OUT; j++) for (let i = 0; i < OUT; i++) {
    let sum = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      let x = (i + (a + 0.5) / n - OUT / 2) * k, y = (j + (b + 0.5) / n - OUT / 2) * k;
      const s = D / (D * ct - x * st); x *= s; y *= s * ct + (1 - ct) * 0.5;
      const q = Math.sin(x * 0.017 + y * 0.009 + 1), p = Math.sin(y * 0.019 - x * 0.006);
      x += wave * 34 * p; y += wave * 34 * q;
      const u = Math.round(x + S / 2), v = Math.round(y + S / 2);
      let c = u < 0 || v < 0 || u >= S || v >= S ? 255 : src[v * S + u];
      if ((x - 40) ** 2 + (y + 30) ** 2 < R * R) c = 70;
      sum += c * (1 - 0.13 * wave * (1 + p * q));
    }
    tmp[j * OUT + i] = sum / (n * n);
  }
  const r = Math.round(blur * 6);
  for (const d of [1, OUT]) for (let pass = 0; pass < (r ? 2 : 0); pass++) { // box blur twice each way
    const from = tmp.slice();
    for (let i = 0; i < tmp.length; i++) { let q = 0; for (let e = -r; e <= r; e++) q += from[Math.min(tmp.length - 1, Math.max(0, i + e * d))]; tmp[i] = q / (2 * r + 1); }
  }
  for (let i = 0; i < tmp.length; i++) { img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = tmp[i]; img.data[4 * i + 3] = 255; }
  return img;
}
let labBusy = false, labAgain = false;
async function lab() {
  if (labBusy) { labAgain = true; return; }
  labBusy = true;
  const o = Object.fromEntries(['wave', 'tilt', 'stain', 'blur'].map((k) => [k, $(k).value / 100]));
  const text = $('text').value || ' ';
  const verdict = (el, ok) => { el.textContent = ok ? 'Se lee' : 'No se lee'; el.className = ok ? '' : 'no'; };
  try {
    const sym = encode(text, { level: 'H' });
    const a = bend(flat((g) => { g.scale(SIDE / sym.width, SIDE / sym.width); inkStrokes(g, strokes(sym), 0.2, '#000'); }), o);
    $('labT').getContext('2d').putImageData(a, 0, 0);
    if (window.qrcode && window.jsQR) {
      window.qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)];
      const q = window.qrcode(0, 'H');
      q.addData(text); q.make();
      const m = q.getModuleCount(), w = SIDE / m;
      const b = bend(flat((g) => { g.fillStyle = '#000'; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (q.isDark(y, x)) g.fillRect(x * w, y * w, w + 0.4, w + 0.4); }), o);
      $('labQ').getContext('2d').putImageData(b, 0, 0);
      verdict($('readQ'), window.jsQR(b.data, OUT, OUT)?.data === text);
    } else $('readQ').textContent = 'No se pudo cargar el lector QR';
    verdict($('readT'), (await decode(a, 900))?.text === text.normalize('NFC'));
  } catch { $('readT').textContent = 'El texto no cabe con resistencia alta'; }
  labBusy = false;
  if (labAgain) { labAgain = false; lab(); }
}
for (const id of ['wave', 'tilt', 'stain', 'blur']) $(id).addEventListener('input', lab);

// ---------------------------------------------------------------- results and format

$('finding').textContent = BENCH.finding;
$('method').textContent = BENCH.method;
$('bars').innerHTML = BENCH.rows.map(([name, t, q]) => `<div><h3>${name}</h3>`
  + `<div class="bar t"><span>Trazo</span><span><i style="width:${t}%"></i></span><span>${t} %</span></div>`
  + `<div class="bar"><span>QR</span><span><i style="width:${q}%"></i></span><span>${q} %</span></div></div>`).join('');
$('keys').innerHTML = [['00', 0], ['01', 45], ['11', 90], ['10', 135]].map(([bits, a]) => {
  const x = 30 * Math.cos((a * Math.PI) / 180), y = 30 * Math.sin((a * Math.PI) / 180);
  return `<div><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="2" y="2" width="96" height="96" rx="10" fill="#fff"/><path d="M${50 - x} ${50 + y}L${50 + x} ${50 - y}" stroke="${INK}" stroke-width="16" stroke-linecap="round"/></svg><b>${bits}</b></div>`;
}).join('');

create();
show(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'crear');
