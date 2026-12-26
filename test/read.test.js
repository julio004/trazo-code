import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read, encodeBits, textToBits, decodeCells, ANGLES } from '../src/trazo.js';
import { printTrazo, shoot, rng } from '../bench/sim.js';

const text = 'https://example.org';
const page = printTrazo(text, 'H');
const photo = (o, seed = 3) => read(shoot(page, rng(seed), { turn: 25, ...o }));

test('reads bent, tilted, stained and blurred photographs', () => {
  for (const o of [{}, { tilt: 55 }, { bend: 60 }, { crumple: 0.6 }, { wave: 0.6 }, { stain: 0.12 }, { blur: 2.5 }]) {
    assert.equal(photo(o)?.text, text, JSON.stringify(o));
  }
});

test('reads mirrored images and says so', () => {
  const img = shoot(page, rng(4), {});
  const flipped = { ...img, data: img.data.map((_, i) => img.data[i - 2 * (i % img.width) + img.width - 1]) };
  const hit = read(flipped);
  assert.equal(hit?.text, text);
  assert.equal(hit.mirrored, true);
  assert.equal(photo({}).mirrored, false);
});

test('reads light strokes on a dark background', () => {
  const img = shoot(page, rng(5), {});
  assert.equal(read({ ...img, data: img.data.map((v) => 255 - v) })?.text, text);
});

test('returns null when there is nothing to read, and respects the time limit', () => {
  assert.equal(read({ data: new Uint8Array(90000).fill(255), width: 300, height: 300 }), null);
  const r = rng(6), noise = { data: Uint8Array.from({ length: 250000 }, () => r() * 255), width: 500, height: 500 };
  const t = performance.now();
  assert.equal(read(noise, { maxTime: 200 }), null);
  assert.ok(performance.now() - t < 1500);
});

test('published vectors match the implementation', () => {
  for (const v of JSON.parse(readFileSync(new URL('../docs/vectores.json', import.meta.url), 'utf8'))) {
    assert.equal(textToBits(v.text).join(''), v.message);
    const s = encodeBits([...v.message].map(Number), v.width, v.height, v.level);
    assert.equal([...s.cells].join(''), v.cells);
    const z = Float32Array.from({ length: 2 * s.cells.length }, (_, i) => {
      const a = (2 * ANGLES[+v.cells[i >> 1]] * Math.PI) / 180;
      return i & 1 ? Math.sin(a) : Math.cos(a);
    });
    assert.equal(decodeCells(z, v.width, v.height).text, v.text);
  }
});
