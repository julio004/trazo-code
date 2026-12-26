// Assembles the installable app into dist/: web/ + the library + jsQR + icons + an offline file list.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'web'), out, { recursive: true });
for (const d of ['trazo', 'vendor', 'icons', 'fonts']) mkdirSync(join(out, d), { recursive: true });
for (const f of ['trazo', 'codec', 'seal', 'polar', 'table', 'render', 'detect']) cpSync(join(root, `src/${f}.js`), join(out, `trazo/${f}.js`));
cpSync(join(root, 'node_modules/jsqr/dist/jsQR.js'), join(out, 'vendor/jsqr.js'));
cpSync(join(root, 'node_modules/jsqr/LICENSE'), join(out, 'vendor/jsqr-LICENSE.txt'));
const font = join(root, 'node_modules/@fontsource-variable/atkinson-hyperlegible-next');
cpSync(join(font, 'files/atkinson-hyperlegible-next-latin-wght-normal.woff2'), join(out, 'fonts/atkinson.woff2'));
cpSync(join(font, 'LICENSE'), join(out, 'fonts/LICENSE.txt'));

/** Nine strokes on ballpoint blue. pad leaves room for the circular crop of maskable icons. */
function icon(pad, radius) {
  const angles = [45, 0, 135, 90, 135, 45, 0, 45, 90], c = (100 - 2 * pad) / 3, r = c * 0.29;
  const d = angles.map((a, i) => {
    const x = pad + c * ((i % 3) + 0.5), y = pad + c * (Math.floor(i / 3) + 0.5), t = (a * Math.PI) / 180;
    const dx = r * Math.cos(t), dy = r * Math.sin(t);
    return `M${(x - dx).toFixed(2)} ${(y + dy).toFixed(2)}L${(x + dx).toFixed(2)} ${(y - dy).toFixed(2)}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="#2438c9"/><path d="${d}" stroke="#fff" stroke-width="${(c * 0.25).toFixed(2)}" stroke-linecap="round" fill="none"/></svg>`;
}
writeFileSync(join(out, 'icons/icon.svg'), icon(11, 20));
for (const [name, size, pad, radius] of [['icon-192', 192, 11, 20], ['icon-512', 512, 11, 20], ['maskable-512', 512, 22, 0], ['apple-180', 180, 14, 0]]) {
  writeFileSync(join(out, `icons/${name}.png`), new Resvg(icon(pad, radius), { fitTo: { mode: 'width', value: size } }).render().asPng());
}

const files = readdirSync(out, { recursive: true }).map(String).filter((f) => statSync(join(out, f)).isFile()).map((f) => f.split(sep).join('/')).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
const build = hash.digest('hex').slice(0, 12);
const offline = ['./', ...files.filter((f) => !/^(_headers|sw\.js|index\.html)$|LICENSE/.test(f))];
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'web/sw.js'), 'utf8').replace('__BUILD__', build).replace('__FILES__', JSON.stringify(offline)));
console.log(`dist/ ready: build ${build}, ${files.length} files, ${Math.round(files.reduce((a, f) => a + statSync(join(out, f)).size, 0) / 1024)} KB`);
