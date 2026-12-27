import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ES, t } from '../web/i18n.js';

const web = (f) => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');

test('every text of the app has a Spanish version, and none is left over', () => {
  const html = web('app/index.html'), used = new Set();
  const page = html.slice(html.indexOf('<title>'));
  for (const [, s] of page.matchAll(/>([^<]+)</g)) if (s.trim()) used.add(s.trim());
  for (const [, , s] of page.matchAll(/(aria-label|placeholder|name="description" content)="([^"]+)"/g)) used.add(s);
  for (const s of ['Trazo Code', 'https://example.org']) used.delete(s); // same in both
  // Every quoted text inside t(…), so that t(a ? 'x' : 'y') counts too.
  for (const [, call] of web('app.js').matchAll(/\bt\(((?:'[^']*'|[^()'])*)/g)) for (const [, s] of call.matchAll(/'([^']*)'/g)) used.add(s);
  assert.deepEqual([...used].filter((s) => !(s in ES)), [], 'without translation');
  assert.deepEqual(Object.keys(ES).filter((s) => !used.has(s)), [], 'not used');
});

test('translations keep the same values', () => {
  const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
  for (const [en, es] of Object.entries(ES)) assert.equal(holes(en), holes(es), en);
  assert.equal(t('Row {0} of {1}', '$&', 2), 'Row $& of 2');
});

test('no Spanish is left outside the dictionary', () => {
  for (const f of ['app/index.html', 'app.js']) {
    const lines = web(f).split('\n').filter((l) => /[áéíóúñ¿¡]/i.test(l) && !l.includes('Cambiar a español'));
    assert.deepEqual(lines, [], f);
  }
});

test('both manifests describe the same app', () => {
  const [en, es] = ['manifest.webmanifest', 'manifest.es.webmanifest'].map((f) => JSON.parse(web(f)));
  for (const m of [en, es]) { delete m.lang; delete m.description; for (const s of m.shortcuts) delete s.name; }
  assert.deepEqual(en, es);
});
