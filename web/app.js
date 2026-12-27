import { encode, encodeBits, seal, unseal, toSVG, strokes } from './trazo/trazo.js';

// One address only: saved codes belong to it, and the camera and passwords need https.
if (/^(www\.)?trazocode\.com$/.test(location.hostname) && location.origin !== 'https://trazocode.com') {
  location.replace('https://trazocode.com' + location.pathname + location.search + location.hash);
}

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const INK = '#1b2ba6';

// ---------------------------------------------------------------- sections

const VIEWS = ['leer', 'crear', 'guardados'];
let view = 'leer';
function show(v) {
  view = v;
  for (const k of VIEWS) {
    $(`v-${k}`).hidden = k !== v;
    if (k === v) $(`t-${k}`).setAttribute('aria-current', 'page'); else $(`t-${k}`).removeAttribute('aria-current');
  }
  if (v !== 'leer') stopCamera();
  if (v === 'guardados') drawList();
  scrollTo(0, 0);
}
const fromHash = () => { const v = location.hash.slice(1); show(VIEWS.includes(v) ? v : 'leer'); };
for (const v of VIEWS) $(`t-${v}`).onclick = () => { history.replaceState(null, '', `#${v}`); show(v); };
addEventListener('hashchange', fromHash);

// ---------------------------------------------------------------- understanding a code's text

const escapeWifi = (s) => s.replace(/[\\;,:"]/g, '\\$&');
function parseWifi(text) {
  const out = {};
  for (const [, k, v] of text.slice(5).matchAll(/([A-Z]+):((?:\\.|[^;\\])*);/gi)) out[k.toUpperCase()] = v.replace(/\\(.)/g, '$1');
  return out.S ? out : null;
}
/** What a text is and what can be done with it. Only known schemes ever become links. */
function understand(text) {
  if (/^wifi:/i.test(text)) { const w = parseWifi(text); if (w) return { kind: 'Red WiFi', title: w.S, wifi: w }; }
  let url = null;
  try { url = new URL(text); } catch { /* plain text */ }
  if (url && /^https?:$/.test(url.protocol)) return { kind: 'Enlace', title: text, url: url.href, host: url.hostname, secure: url.protocol === 'https:' };
  if (url?.protocol === 'tel:') return { kind: 'Teléfono', title: text.slice(4), url: url.href, action: 'Llamar' };
  if (url?.protocol === 'mailto:') return { kind: 'Correo', title: text.slice(7), url: url.href, action: 'Escribir correo' };
  if (url?.protocol === 'geo:') return { kind: 'Ubicación', title: text.slice(4), url: url.href, action: 'Abrir mapa' };
  return { kind: 'Texto', title: text };
}

async function copy(text, button) {
  const before = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copiado'; } catch { button.textContent = 'No se pudo copiar'; }
  setTimeout(() => { button.textContent = before; }, 1600);
}

/** Drawing of a protected code, rebuilt from what was read or saved. */
const redraw = ({ sealed, width, height, level }) => ({ ...encodeBits(Array.from(sealed, Number), width, height, level), sealed });
const keyOf = (x) => x.sealed ?? x.text;
const forStorage = (x) => (x.sealed ? { sealed: x.sealed, width: x.width, height: x.height, level: x.level } : { text: x.text });

// Protected codes: ask for the password. Neither it nor the opened text is ever stored.
let locked = null;
function askPassword(hit) {
  locked = hit;
  $('uForm').reset(); $('uPass').type = 'password'; $('uStatus').textContent = ''; $('uOpen').disabled = false;
  if (!$('unlock').open) $('unlock').showModal();
  $('uPass').focus();
}
$('uShow').onchange = () => { $('uPass').type = $('uShow').checked ? 'text' : 'password'; };
$('uClose').onclick = () => $('unlock').close();
$('unlock').addEventListener('close', () => { locked = null; $('uPass').value = ''; });
$('uCode').onclick = () => { const hit = locked; $('unlock').close(); showSealed(hit); };
$('uForm').onsubmit = async (e) => {
  e.preventDefault();
  const hit = locked;
  if (!$('uPass').value) { $('uStatus').textContent = 'Escribe la contraseña.'; return; }
  $('uOpen').disabled = true; $('uStatus').textContent = 'Abriendo…';
  let text = null, failed = false;
  try { text = await unseal(hit.sealed, $('uPass').value); } catch { failed = true; }
  if (locked !== hit) return; // closed meanwhile
  $('uOpen').disabled = false;
  if (text === null) {
    $('uStatus').textContent = failed ? 'Este navegador no puede abrirlo. Actualízalo e inténtalo de nuevo.' : 'La contraseña no es correcta.';
    $('uPass').select();
    return;
  }
  $('unlock').close();
  present({ ...hit, text, opened: true });
};

/** Bottom sheet for something read or saved. Nothing opens by itself: the person taps. */
function present(hit) {
  const { text, format, size, opened } = hit;
  if (hit.sealed && !opened) { askPassword(hit); return; }
  const u = understand(text);
  $('rKind').textContent = `${u.kind}. Código ${format}${size ? ` de ${size}` : ''}${opened ? ', abierto con contraseña' : ''}`;
  $('rText').textContent = u.title;
  $('rFields').replaceChildren(...(u.wifi ? [el('dt', { textContent: 'Contraseña' }), el('dd', { textContent: u.wifi.P || 'Red abierta' })] : []));
  $('rWarn').textContent = u.host ? `Este enlace va a ${u.host}.${u.secure ? '' : ' No es una conexión segura.'} Ábrelo solo si confías en el sitio.` : '';
  const actions = [];
  if (u.url) {
    const a = el('a', { className: 'btn main', href: u.url, textContent: u.action ?? 'Abrir enlace', rel: 'noopener noreferrer' });
    if (u.host) a.target = '_blank';
    actions.push(a);
  }
  if (u.wifi?.P) { const b = el('button', { className: 'btn main', textContent: 'Copiar contraseña' }); b.onclick = () => copy(u.wifi.P, b); actions.push(b); }
  const c = el('button', { className: 'btn', textContent: 'Copiar todo' });
  c.onclick = () => copy(text, c);
  const t = el('button', { className: 'btn', textContent: format === 'QR' ? 'Convertir en Trazo' : 'Ver el código' });
  t.onclick = () => { $('result').close(); if (opened) showSealed(hit); else edit(text); };
  $('rActions').replaceChildren(...actions, c, t);
  if (!$('result').open) $('result').showModal();
}
$('rClose').onclick = () => $('result').close();
for (const id of ['result', 'ask', 'unlock']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).close(); });

// ---------------------------------------------------------------- saved codes (this device only)

const KEY = 'trazo.guardados.v1', LIMIT = 500;
function saved() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY)) ?? [];
    return Array.isArray(all) ? all.filter((x) => typeof x?.text === 'string' || typeof x?.sealed === 'string') : [];
  } catch { return []; }
}
function store(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, LIMIT))); return true; } catch { return false; }
}
function remember(item) {
  return store([{ ...item, at: Date.now() }, ...saved().filter((x) => keyOf(x) !== keyOf(item))]);
}
const day = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function drawList() {
  const all = saved();
  $('empty').hidden = all.length > 0;
  $('wipe').hidden = !all.length;
  $('list').replaceChildren(...all.map((item) => {
    const u = item.sealed ? { kind: `Protegido, ${item.width} × ${item.height}`, title: 'Código con contraseña' } : understand(item.text), art = el('span'), open = el('button', { className: 'open' });
    try { art.innerHTML = toSVG(item.sealed ? redraw(item) : encode(item.text, { level: 'L' }), { ink: INK, frame: false }); } catch { /* too long to draw as Trazo */ }
    open.append(art, el('span', {}, el('b', { textContent: u.title }), el('span', { className: 'note', textContent: `${u.kind}, ${item.made ? 'creado' : 'leído'} ${day.format(item.at || 0)}` })));
    open.onclick = () => present({ ...item, format: item.format === 'QR' ? 'QR' : 'Trazo' });
    const del = el('button', { className: 'del', innerHTML: X, ariaLabel: `Borrar ${u.title}` });
    del.onclick = () => { store(saved().filter((x) => keyOf(x) !== keyOf(item))); drawList(); };
    return el('li', {}, open, del);
  }));
}
$('wipe').onclick = () => $('ask').showModal();
$('askNo').onclick = () => $('ask').close();
$('askYes').onclick = () => { store([]); $('ask').close(); drawList(); };

// ---------------------------------------------------------------- reading

const reader = new Worker(new URL('./reader.js', import.meta.url), { type: 'module' });
const pending = new Map();
let seq = 0;
reader.onmessage = ({ data }) => { pending.get(data.id)?.(data.hits); pending.delete(data.id); };
reader.onerror = () => { // could not start or crashed: release whoever is waiting
  for (const done of pending.values()) done([]);
  pending.clear();
  $('status').textContent = 'El lector no pudo arrancar. Cierra la app y vuelve a abrirla.';
};
function analyse(image, maxTime, formats = ['QR', 'Trazo']) {
  return new Promise((done) => {
    pending.set(++seq, done);
    reader.postMessage({ id: seq, data: image.data, width: image.width, height: image.height, maxTime, formats }, [image.data.buffer]);
  });
}

const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true });
/** Copy a region of a picture or video, reduced to at most `max` pixels on its long side. */
function grab(source, x, y, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}

function outline(hit, w, h) {
  const c = $('over'), g = c.getContext('2d');
  c.width = w; c.height = h;
  if (!hit?.corners || hit.corners.length < 4) return;
  g.lineWidth = Math.max(4, w / 90); g.strokeStyle = '#ffe14d'; g.lineJoin = 'round';
  g.beginPath();
  for (const p of hit.corners) g.lineTo(p.x, p.y);
  g.closePath(); g.stroke();
}

let stream = null, session = 0, resume = false;
function stopCamera() {
  session++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  const v = $('video');
  v.srcObject = null; v.hidden = true;
  $('idle').hidden = false; $('stop').hidden = $('torch').hidden = true;
  $('torch').setAttribute('aria-pressed', false);
  outline(null, 1, 1);
}
async function startCamera() {
  stopCamera();
  const me = session, v = $('video');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (me !== session) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    v.srcObject = s;
    await v.play();
  } catch (e) {
    if (me !== session) return;
    stopCamera();
    $('status').textContent = e?.name === 'NotAllowedError' ? 'La cámara está bloqueada. Permítela en los ajustes del navegador, o elige una imagen.'
      : e?.name === 'NotFoundError' ? 'Este dispositivo no tiene cámara. Elige una imagen.' : 'No se pudo abrir la cámara. Cierra otras apps que la usen, o elige una imagen.';
    return;
  }
  v.hidden = false; $('idle').hidden = true; $('stop').hidden = false;
  $('torch').hidden = !stream.getVideoTracks()[0].getCapabilities?.().torch;
  $('status').textContent = 'Encuadra el código. Acércate hasta que los trazos se vean separados.';
  watch(me);
}
async function watch(me) {
  const v = $('video');
  let last = null, turn = 0, missed = 0;
  while (me === session) {
    if (!v.videoWidth || $('result').open || $('unlock').open) { await wait(120); continue; }
    // Only what the viewfinder shows: a centred square.
    const side = Math.min(v.videoWidth, v.videoHeight);
    const img = grab(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 900);
    const size = img.width;
    const [hit] = await analyse(img, 220, [turn++ % 3 ? 'Trazo' : 'QR']);
    if (me !== session) return;
    if (!hit) { if (++missed > 4) { last = null; outline(null, 1, 1); } await wait(20); continue; }
    missed = 0;
    outline(hit, size, size);
    if (keyOf(hit) !== last) { last = keyOf(hit); if (hit.format === 'QR') turn = 0; continue; } // confirm with a second frame
    last = null;
    navigator.vibrate?.(60);
    remember({ ...forStorage(hit), format: hit.format });
    present(hit);
  }
}
$('camera').onclick = startCamera;
$('stop').onclick = () => { stopCamera(); $('status').textContent = 'Cámara cerrada.'; };
$('torch').onclick = async () => {
  const on = $('torch').getAttribute('aria-pressed') !== 'true';
  try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('torch').setAttribute('aria-pressed', on); } catch { $('torch').hidden = true; }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { resume = !!stream; stopCamera(); } else if (resume && view === 'leer') { resume = false; startCamera(); }
});

/** Read pictures from the gallery, the clipboard, a drop or another app. */
async function readFiles(files) {
  files = [...files].filter((f) => f.type.startsWith('image/') || !f.type);
  if (!files.length) return;
  history.replaceState(null, '', '#leer');
  show('leer'); stopCamera();
  const found = [];
  let broken = 0;
  for (const [i, file] of files.entries()) {
    $('status').textContent = files.length > 1 ? `Leyendo imagen ${i + 1} de ${files.length}…` : 'Leyendo…';
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { broken++; continue; }
    const hits = await analyse(grab(bmp, 0, 0, bmp.width, bmp.height, 1600), 4000);
    bmp.close();
    found.push(...hits);
  }
  for (const h of [...found].reverse()) remember({ ...forStorage(h), format: h.format });
  if (!found.length) {
    $('status').textContent = broken === files.length ? 'No se pudo abrir. Prueba con una imagen JPG o PNG.'
      : 'No encontré ningún código. Prueba con una foto más cercana, enfocada y sin reflejos.';
  } else if (found.length === 1) {
    $('status').textContent = found[0].sealed ? 'Código con contraseña leído.' : 'Código leído y guardado.';
    present(found[0]);
  } else {
    $('status').textContent = `${found.length} códigos leídos.`;
    $('t-guardados').click();
  }
}
$('images').onchange = (e) => { readFiles(e.target.files); e.target.value = ''; };
addEventListener('paste', (e) => { if (e.clipboardData?.files.length) { e.preventDefault(); readFiles(e.clipboardData.files); } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer?.files.length) readFiles(e.dataTransfer.files); });

// ---------------------------------------------------------------- creating

let symbol = null, content = '', sealing = 0;
// Address written under every code, so whoever finds one knows where to read it. It gets printed: never let it lapse.
const READER = 'trazocode.com';
$('readerUrl').textContent = $('gUrl').textContent = READER;
const sheet = (o) => toSVG(symbol, { ...o, label: $('where').checked ? READER : '' });
const NAMES = { L: 'ligera', M: 'media', H: 'alta', X: 'extrema' };
const kindNow = () => document.querySelector('input[name=kind]:checked').value;
function compose() {
  const k = kindNow();
  if (k === 'wifi') {
    const s = $('ssid').value, p = $('pass').value;
    return s && `WIFI:T:${p ? 'WPA' : 'nopass'};S:${escapeWifi(s)};${p ? `P:${escapeWifi(p)};` : ''};`;
  }
  if (k === 'tel') { const n = $('tel').value.replace(/[^\d+]/g, ''); return n && `tel:${n}`; }
  return $('text').value.trim();
}
const FULL = 'No cabe. Acorta el texto, baja la resistencia o elige la forma cuadrada.';
function hint() {
  const n = [...$('secret').value].length;
  $('secretHint').textContent = `${n && n < 12 ? 'Es corta y se podría adivinar: usa 12 caracteres o más. ' : ''}Envíala por otro medio. Si se pierde, el código no se puede abrir.`;
}
function make() {
  clearTimeout(sealing);
  $('lockBox').hidden = !$('lock').checked;
  hint();
  for (const d of document.querySelectorAll('[data-kind]')) d.hidden = d.dataset.kind !== kindNow();
  content = compose();
  symbol = null;
  if (!content) $('info').textContent = 'Escribe algo para crear el código.';
  else if ($('lock').checked) {
    if (!$('secret').value) $('info').textContent = 'Escribe una contraseña o toca Sugerir.';
    else { $('info').textContent = 'Cifrando…'; const mine = sealing = setTimeout(() => protect(() => mine === sealing), 350); }
  } else {
    try {
      symbol = encode(content, { level: $('level').value, height: +$('shape').value || undefined });
      describe();
    } catch { $('info').textContent = FULL; }
  }
  draw();
}
function describe() {
  $('info').textContent = `${symbol.width} × ${symbol.height}: ${symbol.width * symbol.height} trazos, resistencia ${NAMES[symbol.level]}${symbol.sealed ? ', con contraseña' : ''}.`;
}
/** Encrypt what is on the form. current() turns false when the form changes meanwhile. */
async function protect(current) {
  let made = null, message = FULL;
  try { made = await seal(content, $('secret').value, { level: $('level').value, height: +$('shape').value || undefined }); } catch (e) {
    if (!(e instanceof RangeError)) message = 'Este navegador no puede cifrar. Actualízalo e inténtalo de nuevo.';
  }
  if (!current()) return;
  symbol = made;
  if (made) describe(); else $('info').textContent = message;
  draw();
}
function draw() {
  $('art').innerHTML = symbol ? sheet({ ink: INK }) : '';
  for (const b of $('makeActions').children) b.disabled = !symbol;
}
for (const id of ['text', 'ssid', 'pass', 'tel', 'level', 'shape', 'lock', 'secret']) $(id).addEventListener('input', make);
$('kinds').addEventListener('change', make);
$('where').onchange = draw;

$('suggest').onclick = () => { // 16 of 32 unambiguous characters: 80 random bits
  const r = crypto.getRandomValues(new Uint8Array(16));
  $('secret').value = Array.from(r, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('').replace(/.{4}(?=.)/g, '$&-');
  make();
};
/** Show a protected code again to share, download or copy it. Changing the form starts a new one. */
function showSealed(hit) {
  $('text').value = ''; $('secret').value = ''; $('lock').checked = false;
  document.querySelector('input[name=kind][value=text]').checked = true;
  $('t-crear').click();
  make();
  symbol = redraw(hit);
  describe(); draw();
}

/** Open the editor on an existing text. */
function edit(text) {
  $('lock').checked = false; $('secret').value = '';
  const w = /^wifi:/i.test(text) && parseWifi(text), tel = /^tel:(.+)/i.exec(text);
  const k = w && (!w.T || /^(wpa|nopass)$/i.test(w.T)) && !w.H ? 'wifi' : tel ? 'tel' : 'text';
  document.querySelector(`input[name=kind][value=${k}]`).checked = true;
  if (k === 'wifi') { $('ssid').value = w.S; $('pass').value = w.P ?? ''; } else if (k === 'tel') $('tel').value = tel[1]; else $('text').value = text;
  $('t-crear').click();
  make();
}

async function picture() {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(sheet({ size: 1200 }));
  await img.decode();
  const c = el('canvas', { width: img.naturalWidth, height: img.naturalHeight });
  c.getContext('2d').drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
function download(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('png').onclick = async () => download(await picture(), 'trazo-code.png');
$('svg').onclick = () => download(new Blob([sheet({ size: 1200 })], { type: 'image/svg+xml' }), 'trazo-code.svg');
$('share').onclick = async () => {
  const file = new File([await picture()], 'trazo-code.png', { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return download(file, 'trazo-code.png');
  try { await navigator.share({ files: [file] }); } catch (e) { if (e?.name !== 'AbortError') download(file, 'trazo-code.png'); }
};
$('keep').onclick = () => {
  const ok = remember({ ...forStorage(symbol.sealed ? symbol : { text: content }), format: 'Trazo', made: true });
  $('keep').textContent = ok ? 'Guardado' : 'No se pudo guardar';
  setTimeout(() => { $('keep').textContent = 'Guardar'; }, 1600);
};

// ---------------------------------------------------------------- copying by hand, row by row

let row = 0;
function lines(list) { return list.map((s) => `M${s.x1.toFixed(2)} ${s.y1.toFixed(2)}L${s.x2.toFixed(2)} ${s.y2.toFixed(2)}`).join(''); }
function grid(w, h) {
  let d = '';
  for (let i = 0; i <= w; i++) d += `M${i} 0V${h}`;
  for (let j = 0; j <= h; j++) d += `M0 ${j}H${w}`;
  return `<path d="${d}" stroke="#c9d3ff" stroke-width=".03" fill="none"/>`;
}
function drawGuide() {
  const { width: W, height: H } = symbol, all = strokes(symbol), now = all.slice(row * W, (row + 1) * W);
  const path = (d, color) => `<path d="${d}" stroke="${color}" stroke-width=".2" stroke-linecap="round" fill="none"/>`;
  $('gTitle').textContent = `Fila ${row + 1} de ${H}`;
  $('gRow').innerHTML = `<svg viewBox="-.1 ${row - 0.1} ${W + 0.2} 1.2">${grid(W, H)}${path(lines(now), INK)}</svg>`;
  $('gAll').innerHTML = `<svg viewBox="-.1 -.1 ${W + 0.2} ${H + 0.2}"><rect y="${row}" width="${W}" height="1" fill="#ffe14d"/>${grid(W, H)}`
    + `${path(lines(all.slice(0, row * W)), '#1b2ba6')}${path(lines(now), INK)}${path(lines(all.slice((row + 1) * W)), '#a9b6f2')}</svg>`;
  $('gPrev').disabled = row === 0;
  $('gNext').textContent = row === H - 1 ? 'Terminar' : 'Fila siguiente';
}
$('byHand').onclick = () => { row = 0; drawGuide(); $('guide').showModal(); };
$('gPrev').onclick = () => { row--; drawGuide(); };
$('gNext').onclick = () => { if (row < symbol.height - 1) { row++; drawGuide(); } else $('guide').close(); };
$('gClose').onclick = () => $('guide').close();

// ---------------------------------------------------------------- installing, updating, receiving pictures

let prompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = async () => { $('install').hidden = true; await prompt?.prompt(); prompt = null; };

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = () => { if (reg.waiting && navigator.serviceWorker.controller) $('update').hidden = false; };
    offer();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
    $('update').onclick = () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      reg.waiting?.postMessage('activate');
    };
  }).catch(() => { /* the app still works online */ });
}
async function received() { // pictures shared from another app, left by the service worker
  if (!new URLSearchParams(location.search).has('compartido')) return;
  history.replaceState(null, '', './#leer');
  const box = await caches.open('compartido'), keys = await box.keys();
  const files = await Promise.all(keys.map(async (k) => (await box.match(k)).blob()));
  await Promise.all(keys.map((k) => box.delete(k)));
  readFiles(files);
}

$('idleArt').innerHTML = `<path d="${lines(strokes(encode('hola', { level: 'L' })).filter((s) => s.x1 < 5 && s.x2 < 5 && s.y1 < 5 && s.y2 < 5))}" stroke-width=".22"/>`;
make();
fromHash();
received().catch(() => { $('status').textContent = 'No se pudo recibir la imagen compartida. Elígela desde aquí.'; });
