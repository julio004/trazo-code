// Builds the static text table (src/table.js) from a small mixed corpus.
// Run once per major version of the standard: the table is frozen afterwards.
import { writeFileSync } from 'node:fs';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i));
const CONTROL = ['<END>', '<CASE>', '<NUM>', '<ID>', '<BYTES>'];
const TOKENS = [
  'https://', 'http://', 'www.', '.com', '.org', '.net', '.io', '.es', '.mx', '.ar', '.co', '.app', '.dev', '.html',
  '.pdf', '/?', 'wa.me/', 'wifi:t:wpa;s:', ';p:', ';;', 'tel:+', 'mailto:', 'geo:', 'maps.app.goo.gl/', 'youtu.be/',
  'instagram.com/', 'github.com/', 'gmail.com', 'id=', 'th', 'he', 'in', 'er', 'an', 're', 'on', 'st', 'en', 'es', 'de',
  'ar', 'os', 'as', 'or', 'al', 'la', 'el', 'qu', 'ra', 'ci', 'co', 'te', 'do', 'to', 'ta', 'nt', 'ción', 'que', 'the',
  'ing', ' de ', ' la ', ' el ', ' en ', ' y ', ', ', '. ', 'a ', 'e ', 'o ', 's ', 'n ', 'r ',
];
export const SYMBOLS = [...CONTROL, '\n', ...range(32, 126), ...'áéíóúüñÑ¿¡', ...TOKENS];

const corpus = `
https://www.ejemplo.com/producto/1234 https://maps.app.goo.gl/x7Kd92LmQ https://wa.me/5215512345678 https://instagram.com/mi.tienda
https://es.wikipedia.org/wiki/Estandar https://github.com/usuario/proyecto https://youtu.be/dQw4w9WgXcQ https://bit.ly/3xYz9Ab
https://www.restaurante-lapaloma.mx/menu https://tienda.example.net/p?id=88213&ref=qr https://docs.example.org/guide/start.html
http://example.com/index.html https://my-company.io/careers https://app.example.dev/login?token=a81f https://t.me/canal_noticias
https://www.gob.mx/tramites https://event.example.co/tickets/2026 https://menu.example.app/mesa/12 www.panaderia.es www.taller.com.ar
wifi:t:wpa;s:casa_garcia;p:perro.azul.42;; wifi:t:wpa;s:cafe central;p:bienvenidos2026;; tel:+34911223344 mailto:hola@ejemplo.com
geo:19.4326,-99.1332 geo:40.4168,-3.7038 contacto@gmail.com ventas.norte@gmail.com info@taller-mecanico.com
Reunión el lunes a las 10 en la sala de juntas. Traer el informe de ventas y los contratos firmados.
La puerta está abierta de nueve a seis. Si no hay nadie, llama al timbre y espera un momento, por favor.
Caja 14: tornillos, tuercas y arandelas. Revisar antes de guardar. No abrir cerca del fuego.
El camino más corto no siempre es el mejor. ¿Quién dejó las llaves en la mesa? ¡Feliz cumpleaños, abuela!
Los niños salieron temprano de la escuela porque la maestra estaba enferma. Mañana habrá clase normal.
Gracias por tu compra. Puedes cambiar el producto en los próximos treinta días con este código.
Para encender la máquina, gire la perilla hacia la derecha y presione el botón verde durante tres segundos.
Informe de inspección: la instalación eléctrica cumple con la normativa. Próxima revisión en octubre.
Meet me at the station at noon, near the north entrance. Bring the tickets and something to read.
This box contains fragile parts for the second machine. Handle with care and keep away from water.
Thank you for visiting the garden. Please close the gate and do not feed the animals.
The store is open from nine to five on weekdays. Call before coming if you need help with a large order.
Instructions: mix the powder with warm water, stir well, and let it rest for ten minutes before using.
Lote 20261 Serie AB-4471 Peso 12.5 kg SKU: MX-00981 Mesa 7 Piso 3 Aula 204 Ref. 7781/B
Pedido número 5521 para María López, calle Hidalgo 45, colonia Centro. Paciente: Juan Pérez, cama 12.
`;

const text = corpus.replace(/\n/g, ' \n').trim();
let len = SYMBOLS.map(() => 9);
const single = new Map(SYMBOLS.map((s, i) => [s, i]).slice(CONTROL.length));

function huffman(freq) {
  let nodes = freq.map((f, i) => ({ f, s: [i] }));
  const out = freq.map(() => 0);
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.f - b.f);
    const [a, b] = nodes;
    for (const i of [...a.s, ...b.s]) out[i]++;
    nodes = [{ f: a.f + b.f, s: [...a.s, ...b.s] }, ...nodes.slice(2)];
  }
  return out;
}

for (let round = 0; round < 12; round++) {
  const best = new Float64Array(text.length + 1).fill(1e9), from = [];
  best[0] = 0;
  for (let i = 0; i < text.length; i++) {
    for (let n = 1; n <= 16; n++) {
      const id = single.get(text.slice(i, i + n));
      if (id === undefined || i + n > text.length) continue;
      if (best[i] + len[id] < best[i + n]) { best[i + n] = best[i] + len[id]; from[i + n] = [i, id]; }
    }
  }
  const freq = SYMBOLS.map((s) => (/^[A-Z]$/.test(s) ? 0.9 : s.length > 1 ? 1.2 : 1.6));
  for (let i = text.length; i > 0; i = from[i][0]) freq[from[i][1]] += 1;
  // Controls and digits do not appear in the corpus at their real rate.
  freq[0] += 60; freq[1] += 25; freq[2] += 25; freq[3] += 30; freq[4] += 10;
  len = huffman(freq);
}
// Sites added after the first codes were made. They share the last code of the table, which belonged to "the":
// eight codes of 3 more bits each. Every other code stays the same, so earlier codes still read, except those
// that used "the", which was only worth it inside words such as "other".
const SITES = ['facebook.com/', 'youtube.com/', 'tiktok.com/', 'linkedin.com/', 'open.spotify.com/', 'x.com/', 't.me/'];
const last = len.lastIndexOf(Math.max(...len));
if (SYMBOLS[last] !== 'the') throw new Error(`the last code is ${SYMBOLS[last]}`);
len[last] += 3;
for (const site of SITES) { SYMBOLS.push(site); len.push(len[last]); }

console.log('symbols', SYMBOLS.length, 'max length', Math.max(...len), 'kraft', len.reduce((a, l) => a + 2 ** -l, 0));
writeFileSync(new URL('../src/table.js', import.meta.url), `// Generated by tools/build-table.js. Frozen: changing it breaks every printed code.
// Symbols 0..4 are controls: END, CASE, NUM, ID, BYTES. Code lengths feed a canonical Huffman code.
export const SYMBOLS = ${JSON.stringify(SYMBOLS)};
export const LENGTHS = '${len.map((l) => l.toString(36)).join('')}';
`);
