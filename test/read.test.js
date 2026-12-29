import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read, encodeBits, textToBits, decodeCells, ANGLES } from '../src/trazo.js';
import { printTrazo, weave, weaveTrazo, shoot, rng } from '../bench/sim.js';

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

const cloth = (o, seed = 3, how) => { const r = rng(seed); return shoot(weaveTrazo(text, 'H', r, how), r, { px: 500, ...o }); };

test('reads a code repeated without gaps, wherever the picture cuts it', () => {
  for (const [i, o] of [{}, { turn: 45 }, { turn: 100 }, { turn: 200, tilt: 30 }, { wave: 0.5 }, { stain: 0.1 }].entries()) {
    for (const copies of [1.7, 3.5]) assert.equal(read(cloth(o, 10 + i, { copies }))?.text, text, JSON.stringify([o, copies]));
  }
});

test('reads repeated strips, light repeats and mirrored repeats', () => {
  const strip = read(cloth({ turn: 95 }, 3, { height: 6 }));
  assert.equal(strip?.text, text);
  assert.equal(strip.height, 6);
  const img = cloth({ turn: 10 });
  assert.equal(read({ ...img, data: img.data.map((v) => 255 - v) })?.text, text);
  const hit = read({ ...img, data: img.data.map((_, i) => img.data[i - 2 * (i % img.width) + img.width - 1]) });
  assert.equal(hit?.text, text);
  assert.equal(hit.mirrored, true);
});

test('outlines one whole copy inside the picture, from its first stroke', () => {
  for (const turn of [0, 90, 200]) {
    const cut = rng(5), [a, b] = [Math.floor(cut() * 12), Math.floor(cut() * 12)]; // as in weaveTrazo
    const img = cloth({ turn }, 5, { copies: 3 }), hit = read(img), t = (turn * Math.PI) / 180;
    assert.equal(hit.width, 12);
    // Back from the picture to cells of the cloth: 36 cells, 25 pixels each.
    const at = hit.corners.map(({ x, y }) => {
      assert.ok(x > 0 && y > 0 && x < img.width && y < img.height);
      const u = x - img.width / 2, v = y - img.height / 2;
      return [(Math.cos(t) * u + Math.sin(t) * v) / 25 + 18 + a, (-Math.sin(t) * u + Math.cos(t) * v) / 25 + 18 + b];
    });
    assert.equal(at.length, 4);
    for (const c of at) for (const v of c) assert.ok(Math.abs(v / 12 - Math.round(v / 12)) < 0.03, `${turn}: ${at}`);
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(Math.hypot(at[i][0] - at[(i + 1) % 4][0], at[i][1] - at[(i + 1) % 4][1]) - 12) < 0.4);
  }
});

test('a repeated pattern that is not a code gives nothing', () => {
  for (let seed = 0; seed < 4; seed++) {
    const r = rng(seed), n = 9 + seed, tile = Uint8Array.from({ length: n * n }, () => r() * 4);
    const cells = Uint8Array.from({ length: 900 }, (_, i) => tile[(Math.floor(i / 30) % n) * n + ((i % 30) % n)]);
    assert.equal(read(shoot(weave({ width: 30, cells }), r, { px: 500 })), null);
  }
});

test('light strokes are found as soon as dark ones, so that live video has time for them', () => {
  for (const img of [shoot(page, rng(5), {}), shoot(page, rng(6), { px: 90 }), cloth({ turn: 20 }), cloth({ wave: 0.5 }, 8)]) {
    const dark = {}, light = {};
    assert.equal(read(img, { stats: dark })?.text, text);
    assert.equal(read({ ...img, data: img.data.map((v) => 255 - v) }, { stats: light })?.text, text);
    assert.equal(dark.passes, 1);
    assert.equal(light.passes, 1);
  }
});

test('a surface of the other colour around the code costs one more pass at most', () => {
  for (const invert of [false, true]) {
    const img = shoot(page, rng(7), { px: 200 }), n = 700, at = (n - img.width) >> 1, data = new Uint8ClampedArray(n * n);
    const r = rng(1);
    for (let i = 0; i < data.length; i++) { // the paper lies on a dark, uneven table
      const x = (i % n) - at, y = Math.floor(i / n) - at;
      const v = x >= 0 && y >= 0 && x < img.width && y < img.height ? img.data[y * img.width + x] : 50 + 20 * Math.sin(i % n / 9) + 4 * r.gauss();
      data[i] = invert ? 255 - v : v;
    }
    const stats = {};
    assert.equal(read({ data, width: n, height: n }, { stats })?.text, text);
    assert.ok(stats.passes <= 2, `${stats.passes} passes`);
  }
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
