import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { encode, read } from '../src/trazo.js';
import { FAQ, RESULTS } from '../site/content.js';

const root = new URL('../', import.meta.url), out = new URL('.build-test/', root), SITE = 'https://trazocode.com/';
execFileSync(process.execPath, ['tools/build-web.js', '.build-test'], { cwd: fileURLToPath(root) });
after(() => rmSync(out, { recursive: true, force: true }));
const text = (f) => readFileSync(new URL(f, out), 'utf8');
const PAGES = ['', 'es/', 'specification/', 'es/especificacion/', 'comparison/', 'es/comparacion/'];
const file = (path) => new URL(path.endsWith('/') || !path ? `${path}index.html` : path, out);

test('every page is complete and every local link leads somewhere', () => {
  for (const p of PAGES) {
    const html = text(`${p}index.html`);
    assert.doesNotMatch(html, /\[\[|\|\||\{\{|undefined|NaN/, p);
    assert.equal(html.match(/<h1/g).length, 1, p);
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
      const url = new URL(link, SITE + p);
      if (!url.href.startsWith(SITE)) continue;
      assert.ok(existsSync(file(url.pathname.slice(1))), `${p}: ${link}`);
      if (url.hash && !url.pathname.startsWith('/app/')) assert.ok(readFileSync(file(url.pathname.slice(1)), 'utf8').includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${p}: ${link}`);
    }
  }
});

test('search engines get matching languages, valid data and a full sitemap', () => {
  const map = text('sitemap.xml');
  for (const p of PAGES) {
    const html = text(`${p}index.html`);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${p}">`), p);
    assert.ok(map.includes(`<loc>${SITE}${p}</loc>`), p);
    const alternates = [...html.matchAll(/hreflang="(en|es)" href="(https[^"]+)"/g)].map((m) => m[2].slice(SITE.length));
    assert.equal(alternates.length, 2, p);
    assert.ok(alternates.includes(p), p);
    for (const a of alternates) assert.ok(text(`${a}index.html`).includes(`href="${SITE}${p}"`), `${a} does not point back to ${p}`);
    const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1]);
    assert.ok(data['@graph'].length >= 2);
    assert.ok(/<title>.{20,70}<\/title>/.test(html), `${p}: title length`);
  }
  const llms = text('llms.txt');
  for (const [en] of FAQ) assert.ok(llms.includes(en[1]));
  for (const [, link] of llms.matchAll(/https:\/\/trazocode\.com\/([\w./-]*)/g)) assert.ok(existsSync(file(link.replace(/\.$/, ''))), link);
});

test('the figures on the home page are the ones in the README', () => {
  const readme = readFileSync(new URL('README.md', root), 'utf8');
  for (const [en, , trazo, qr] of RESULTS) assert.ok(readme.includes(`| ${en} | ${trazo}% | ${qr}% |`), en);
  const [, t, q] = /\*\*Average\*\* \| \*\*(\d+)%\*\* \| \*\*(\d+)%\*\*/.exec(readme);
  assert.ok(text('llms.txt').includes(`Trazo Code was read ${t}% of the time and QR ${q}%`));
});

test('the code drawn on the home page can be read', async () => {
  const { handDrawn } = await import(new URL('hand.js', out));
  for (const word of ['hola', 'https://example.org/menu', 'ñandú 123']) {
    const svg = handDrawn(encode(word, { level: 'M' }), '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    const { pixels, width, height } = new Resvg(svg, { fitTo: { mode: 'width', value: 700 }, background: '#fff', font: { loadSystemFonts: false } }).render();
    assert.equal(read({ data: new Uint8ClampedArray(pixels), width, height }, { maxTime: 8000 })?.text, word);
  }
});

test('the app works offline: every listed file exists, and none belongs to the site', () => {
  const list = JSON.parse(/FILES = (\[.*?\]);/.exec(text('sw.js'))[1]);
  assert.ok(list.includes('app/'));
  for (const f of list) assert.ok(existsSync(file(f)), f);
  for (const f of ['index.html', 'site.js', 'site.css']) assert.ok(!list.includes(f), f);
});
