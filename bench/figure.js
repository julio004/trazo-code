// Contact sheet: the same photographs of Trazo and QR, printed and hand-drawn. node bench/figure.js out.png
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { rng, shoot, printTrazo, printQR, drawTrazo, drawQR } from './sim.js';

const text = 'https://example.org', size = 374;
const shots = [{}, { tilt: 60 }, { bend: 65 }, { crumple: 0.7 }, { wave: 1 }, { stain: 0.12 }];
const rows = [printTrazo(text, 'H'), printQR(text, 'H'), drawTrazo(text, 'H', rng(9)), drawQR(text, 'H', rng(9))];
const out = new PNG({ width: size * shots.length, height: size * rows.length });
rows.forEach((src, r) => shots.forEach((o, c) => {
  const img = shoot(src, rng(5), { px: 220, turn: 10, ...o });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = 4 * ((r * size + y) * out.width + c * size + x);
    out.data.fill(img.data[y * size + x], at, at + 3);
    out.data[at + 3] = 255;
  }
}));
writeFileSync(process.argv[2], PNG.sync.write(out, { colorType: 0 }));
