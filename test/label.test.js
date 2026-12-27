import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, read, toSVG } from '../src/trazo.js';
import { paper, rng, shoot } from '../bench/sim.js';

const text = 'https://example.org', label = 'trazo-reader.example.org';

/** A sheet with the code and its label, at the same scale whether or not the label is there. */
function page(symbol, options) {
  const [x, y, w, h] = toSVG(symbol, { label }).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), side = Math.max(w, h);
  return paper(toSVG(symbol, { paper: 'none', ...options }).replace(/^<svg[^>]*>|<\/svg>$/g, ''), `${x - (side - w) / 2} ${y - (side - h) / 2} ${side} ${side}`);
}

test('a label under the code does not stop it from being read', () => {
  for (const options of [{ level: 'H' }, { level: 'M' }, { level: 'M', height: 4 }]) {
    const sheet = page(encode(text, options), { label });
    for (const o of [{}, { tilt: 45 }, { bend: 50 }, { blur: 2 }]) {
      assert.equal(read(shoot(sheet, rng(3), { turn: 25, ...o }))?.text, text, JSON.stringify({ ...options, ...o }));
    }
  }
});

test('the label is optional, escaped and kept inside the picture', () => {
  const s = encode('hola', { level: 'M' });
  assert.equal(toSVG(s), toSVG(s, { label: '' }));
  assert.ok(!toSVG(s).includes('<text'));
  assert.ok(toSVG(s, { label: '<a href="x">&' }).includes('>&#60;a href=&#34;x&#34;&#62;&#38;</text>'));
  const long = 'x'.repeat(60), font = +toSVG(s, { label: long }).match(/font-size="([^"]+)"/)[1];
  assert.ok(font * 0.6 * long.length <= s.width + 2.04);
});
