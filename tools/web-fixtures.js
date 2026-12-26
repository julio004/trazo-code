// Test pictures for the app, written to dist/test/. They never reach production: build-web.js empties dist/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { rng, shoot, printTrazo, printQR, drawTrazo } from '../bench/sim.js';

const out = new URL('../dist/test/', import.meta.url);
mkdirSync(out, { recursive: true });
const make = (name, src, o) => {
  const img = shoot(src, rng(5), { px: 260, turn: 10, noise: 4, blur: 0.6, ...o }), png = new PNG({ width: img.width, height: img.height });
  for (let i = 0; i < img.width * img.height; i++) { png.data.fill(img.data[i], 4 * i, 4 * i + 3); png.data[4 * i + 3] = 255; }
  writeFileSync(new URL(`${name}.png`, out), PNG.sync.write(png));
};
const text = 'https://example.org/hola';
make('plano', printTrazo(text, 'H'), {});
make('curvado', printTrazo(text, 'H'), { bend: 60 });
make('arrugado', printTrazo('WIFI:T:WPA;S:Casa;P:clave de prueba;;', 'H'), { crumple: 0.6 });
make('mano', drawTrazo('hola', 'H', rng(9), { err: 0.3 }), {});
make('qr', printQR('https://example.com/qr', 'M'), {});
const blank = new PNG({ width: 400, height: 400 }); // a sheet with no code
blank.data.fill(230);
writeFileSync(new URL('vacio.png', out), PNG.sync.write(blank));
