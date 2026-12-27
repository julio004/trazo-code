// Writes docs/vectores.json and fills annex A of the specification, in both languages.
import { readFileSync, writeFileSync } from 'node:fs';
import { encode, encodeBits, seal, textToBits } from '../src/trazo.js';
import { SYMBOLS, LENGTHS } from '../src/table.js';

const doc = (f) => new URL(`../docs/${f}`, import.meta.url);
const cases = [
  ['', {}], ['hola', { level: 'H' }], ['https://example.org', { level: 'M' }], ['https://example.org', { level: 'X' }],
  ['https://bit.ly/x7Kd92LmQ', { level: 'H' }], ['tel:+5215512345678', { level: 'L' }], ['caja 14 tornillos', { level: 'M', height: 4 }],
  ['WIFI:T:WPA;S:Casa García;P:perro42;;', { level: 'M' }], ['¿Qué tal? ¡Muy bien, MAMÁ!', { level: 'H' }], ['日本語 🚀', { level: 'M' }],
  ['Reunión el lunes a las 10 en la sala de juntas. Traer el informe de ventas y los contratos firmados.', { level: 'H' }],
  ['Una frase larga para llenar la malla. '.repeat(8), { level: 'M' }],
];
const entry = (text, s) => ({ text, level: s.level, width: s.width, height: s.height, message: textToBits(text).join(''), cells: [...s.cells].join('') });
const vectors = cases.map(([text, o]) => {
  const s = encode(text, o);
  return entry(text, s);
});
// Sizes chosen to reach every branch of section 5: repeated bits, no bits removed, both removal rules.
for (const [text, W, H, level] of [['hola', 12, 12, 'H'], ['hola', 12, 12, 'X'], ['hola', 8, 8, 'M'], ['tel:+34600123456', 12, 12, 'H'],
  ['Caja 7', 23, 23, 'M'], ['Caja 7', 24, 24, 'X'], ['id Ab3_x-9Zk 12345678', 16, 16, 'L'], ['', 40, 40, 'X'], ['EN MAYÚSCULAS Y ñ', 20, 8, 'M'],
  ['https://www.youtube.com/@canal', 11, 11, 'M']]) {
  vectors.push(entry(text, encodeBits(textToBits(text), W, H, level)));
}
writeFileSync(doc('vectores.json'), JSON.stringify(vectors, null, 1) + '\n');

// Fixed salts make these repeatable. Real symbols must use a random one.
const locked = [];
for (const [text, password, o, first] of [['hola', 'correcto caballo pila grapa', { level: 'M' }, 0], ['https://example.org/ñandú', 'contraseña 🔑', { level: 'H' }, 16], ['caja 14', 'clave de prueba', { level: 'L', height: 6 }, 32]]) {
  const salt = Uint8Array.from({ length: 8 }, (_, i) => first + i), s = await seal(text, password, o, salt);
  locked.push({ text, password, level: s.level, width: s.width, height: s.height, message: s.sealed, cells: [...s.cells].join('') });
}
writeFileSync(doc('vectores-clave.json'), JSON.stringify(locked, null, 1) + '\n');

const rows = SYMBOLS.map((s, i) => `${i} ${parseInt(LENGTHS[i], 36)} ${i < 5 ? s.slice(1, -1) : JSON.stringify(s)}`);
for (const [file, title, intro] of [
  ['ESPECIFICACION.md', '## Anexo A. Tabla de texto', 'Una línea por símbolo: índice, longitud de su código en bits, y texto que emite entre comillas con escapes de JSON. Los cinco primeros son de control.'],
  ['SPECIFICATION.md', '## Annex A. Text table', 'One line per symbol: index, length of its code in bits, and the text it emits, in quotes with JSON escapes. The first five are control symbols.'],
]) {
  const spec = readFileSync(doc(file), 'utf8'), at = spec.indexOf(title);
  if (at < 0) throw new Error(`${file} has no annex A`);
  writeFileSync(doc(file), `${spec.slice(0, at)}${title}

${intro}

\`\`\`text
${rows.join('\n')}
\`\`\`
`);
}
console.log(vectors.length, 'vectors;', rows.length, 'symbols;', vectors.map((v) => `${v.width}x${v.height}${v.level}`).join(' '));
