import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decodeCells, textToBits, bitsToText, ANGLES, LEVELS } from '../src/codec.js';

const ideal = ({ cells }) => Float32Array.from({ length: cells.length * 2 }, (_, i) => {
  const a = (2 * ANGLES[cells[i >> 1]] * Math.PI) / 180;
  return Math.round(i & 1 ? Math.sin(a) : Math.cos(a));
});
const samples = ['', 'A', 'hola', 'https://example.org', 'WIFI:T:WPA;S:Casa García;P:perro42;;', 'tel:+5215512345678',
  'Ñandú ¿qué? ¡Sí!', '日本語 🚀', 'a\nb\tc', 'MAYÚSCULAS y minúsculas', '0000000000000000000000000', 'https://bit.ly/x7Kd92LmQ', 'https://www.facebook.com/a', 'HTTPS://X.COM/A', 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'the other weather', 'Una frase larga para llenar la malla. '.repeat(8)];

test('text round-trips through bits', () => {
  for (const s of samples) assert.equal(bitsToText(textToBits(s)), s);
});

test('text round-trips through cells at every level and as strips', () => {
  for (const s of samples) for (const level of Object.keys(LEVELS)) {
    if (s.length > 100 && (level === 'X' || level === 'H')) continue; // beyond the 40x40 limit
    const sym = encode(s, { level });
    assert.equal(decodeCells(ideal(sym), sym.width, sym.height)?.text, s);
  }
  const strip = encode('caja 14', { height: 4 });
  assert.equal(strip.height, 4);
  assert.equal(decodeCells(ideal(strip), strip.width, 4)?.text, 'caja 14');
});

test('survives a quarter of the strokes missing at level H', () => {
  const sym = encode('https://example.org', { level: 'H' });
  const z = ideal(sym);
  for (let i = 0; i < sym.cells.length; i += 4) z[2 * i] = z[2 * i + 1] = 0;
  assert.equal(decodeCells(z, sym.width, sym.height)?.text, 'https://example.org');
});

test('in a hurry, a clean codeword is read and a shifted one is dropped, at every level', () => {
  for (const level of Object.keys(LEVELS)) for (const text of ['hola', 'https://example.org']) {
    const sym = encode(text, { level }), z = ideal(sym), n = 2 * sym.width;
    assert.equal(decodeCells(z, sym.width, sym.height, 1, undefined, true)?.text, text);
    const shifted = Float32Array.from(z, (_, i) => z[(i + n) % z.length]); // one row up
    assert.equal(decodeCells(shifted, sym.width, sym.height, 1, undefined, true), null);
  }
});

test('rejects oversized text and unknown levels', () => {
  assert.throws(() => encode('é'.repeat(4000)), RangeError);
  assert.throws(() => encode('a', { level: 'Z' }), RangeError);
});
