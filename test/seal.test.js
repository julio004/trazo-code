import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decodeCells, bitsToText, seal, unseal, read, ANGLES, LEVELS } from '../src/trazo.js';
import { shoot, rng } from '../bench/sim.js';
import { toSVG } from '../src/render.js';
import { Resvg } from '@resvg/resvg-js';

const ideal = ({ cells }) => Float32Array.from({ length: cells.length * 2 }, (_, i) => {
  const a = (2 * ANGLES[cells[i >> 1]] * Math.PI) / 180;
  return Math.round(i & 1 ? Math.sin(a) : Math.cos(a));
});

test('a protected text opens only with its password, at every level', async () => {
  await Promise.all(Object.keys(LEVELS).flatMap((level) => ['', 'hola', 'WIFI:T:WPA;S:Ñandú;P:日本 🚀;;'].map(async (text) => {
    const s = await seal(text, 'contraseña', { level });
    const hit = decodeCells(ideal(s), s.width, s.height);
    assert.equal(hit.text, null);
    assert.equal(hit.sealed, s.sealed);
    assert.equal(await unseal(hit.sealed, 'contraseña'.normalize('NFD')), text);
    assert.equal(await unseal(hit.sealed, 'Contraseña'), null);
  })));
});

test('two symbols of the same text and password share nothing', async () => {
  const [a, b] = await Promise.all([seal('hola', 'x'), seal('hola', 'x')]);
  assert.notEqual(a.sealed.slice(4, 68), b.sealed.slice(4, 68));
  assert.notEqual(a.sealed.slice(68), b.sealed.slice(68));
});

test('any altered bit is rejected', async () => {
  const { sealed } = await seal('hola', 'x');
  const flip = (i) => sealed.slice(0, i) + (1 - sealed[i]) + sealed.slice(i + 1);
  const end = 4 + 8 * ((sealed.length - 4) >> 3);
  for (const i of [4, 67, 68, 90, end - 1]) assert.equal(await unseal(flip(i), 'x'), null);
});

test('unprotected text is never taken for a protected one', async () => {
  const s = encode('hola'), hit = decodeCells(ideal(s), s.width, s.height);
  assert.equal(hit.sealed, undefined);
  assert.equal(bitsToText([1, 0, 0, 0]), null);
  await assert.rejects(unseal('0101', 'x'), TypeError);
  await assert.rejects(seal('hola', ''), TypeError);
});

test('reads and opens a protected symbol from a bent photograph', async () => {
  const s = await seal('https://example.org', 'clave', { level: 'M' }), n = s.width + 1.04;
  const inner = toSVG(s, { paper: 'none' }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><rect width="900" height="900" fill="#fff"/><svg x="200" y="200" width="500" height="500" viewBox="-.52 -.52 ${n} ${n}">${inner}</svg></svg>`;
  const px = new Resvg(svg).render().pixels;
  const src = Float32Array.from({ length: 810000 }, (_, i) => px[4 * i]);
  const hit = read(shoot(src, rng(3), { px: 320, turn: 100, bend: 50 }));
  assert.equal(await unseal(hit.sealed, 'clave'), 'https://example.org');
});
