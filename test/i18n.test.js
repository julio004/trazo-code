import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ES, t } from '../web/i18n.js';
import { ES as LAB } from '../lab-es.js';

const web = (f) => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');

const SAME = ['Trazo Code', 'https://example.org', 'Trazo', 'app.js']; // same in both languages
/** Every text of a page: in its HTML, and between quotes inside t(…), so that t(a ? 'x' : 'y') counts too. */
function texts(html, js) {
  const page = html.slice(html.indexOf('<title>')).replace(/<(style|script)[\s\S]*?<\/\1>/g, ''), used = new Set();
  for (const [, s] of page.matchAll(/>([^<]+)</g)) if (s.trim()) used.add(s.trim());
  for (const [, , s] of page.matchAll(/(aria-label|placeholder|name="description" content)="([^"]+)"/g)) used.add(s);
  for (const [, call] of js.matchAll(/\bt\(((?:'[^']*'|[^()'])*)/g)) for (const [, s] of call.matchAll(/'([^']*)'/g)) used.add(s);
  for (const s of SAME) used.delete(s);
  return used;
}
const PAGES = [['app', 'app/index.html', 'app.js', ES], ['lab', '../index.html', '../app.js', LAB]];

for (const [name, html, js, dict] of PAGES) {
  test(`${name}: every text has a Spanish version, and none is left over`, () => {
    const used = texts(web(html), web(js));
    assert.deepEqual([...used].filter((s) => !(s in dict)), [], 'without translation');
    assert.deepEqual(Object.keys(dict).filter((s) => !used.has(s)), [], 'not used');
  });

  test(`${name}: translations keep the same values, and no Spanish is left outside the dictionary`, () => {
    const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
    for (const [en, es] of Object.entries(dict)) assert.equal(holes(en), holes(es), en);
    for (const f of [html, js]) assert.deepEqual(web(f).split('\n').filter((l) => /[áéíóúñ¿¡]/i.test(l) && !l.includes('Cambiar a español')), [], f);
  });
}

test('values are written as they are', () => assert.equal(t('Row {0} of {1}', '$&', 2), 'Row $& of 2'));

test('pages are in English unless the browser itself is in Spanish', () => {
  const start = readFileSync(new URL('../site/start.js', import.meta.url), 'utf8'), i18n = web('i18n.js');
  const choose = new Function('localStorage', 'navigator', `const KEY = 'trazo.idioma'; ${/function choose\(\) \{[\s\S]*?\n\}/.exec(i18n)[0]} return choose();`);
  const home = (stored, navigator, search = '') => {
    let to = null;
    const location = { hostname: 'trazocode.com', origin: 'https://trazocode.com', pathname: '/', hash: '', search, replace: (u) => { to = u; } };
    new Function('location', 'localStorage', 'navigator', 'matchMedia', start)(location, stored, navigator, () => ({ matches: false }));
    return to === null ? 'en' : 'es';
  };
  const box = (v) => ({ getItem: () => v });
  for (const [stored, languages, want] of [
    [null, ['en-US'], 'en'], [null, ['es-MX', 'en'], 'es'], [null, ['es'], 'es'],
    [null, ['en-US', 'es-MX'], 'en'], [null, ['fr-FR', 'es', 'en'], 'en'], [null, ['pt-BR'], 'en'],
    ['es', ['en-US'], 'es'], ['en', ['es-MX'], 'en'], // chosen by hand
  ]) {
    const navigator = { languages, language: languages[0] };
    assert.equal(choose(box(stored), navigator), want, `app: ${stored} ${languages}`);
    assert.equal(home(box(stored), navigator), want, `home: ${stored} ${languages}`);
  }
  assert.equal(home(box(null), { languages: ['es'], language: 'es' }, '?en'), 'en');
});

test('both manifests describe the same app', () => {
  const [en, es] = ['manifest.webmanifest', 'manifest.es.webmanifest'].map((f) => JSON.parse(web(f)));
  for (const m of [en, es]) { delete m.lang; delete m.description; for (const s of m.shortcuts) delete s.name; }
  assert.deepEqual(en, es);
});
