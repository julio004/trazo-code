// Pictures for the home page and the use cases, taken with the simulated camera. node tools/build-pictures.js FOLDER (then convert the PNG files to WebP)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { drawTrazo, printTrazo, rng, shoot } from '../bench/sim.js';
import { tattoo } from '../bench/tattoo.js';
import { read } from '../src/trazo.js';

const text = 'https://trazocode.com';
for (const [name, src, seed, o] of [
  ['bottle', printTrazo(text, 'H'), 3, { bend: 66, turn: 14 }],
  ['cloth', printTrazo(text, 'H'), 5, { wave: 0.8, turn: 8 }],
  ['hand', drawTrazo(text, 'M', rng(9), { err: 0.35, mm: 70 }), 6, { tilt: 24, turn: 9 }],
  ['stain', printTrazo(text, 'H'), 8, { stain: 0.15, crumple: 0.5, turn: -7 }],
  ['clue', drawTrazo('red chair', 'H', rng(4), { err: 0.35, mm: 70 }), 12, { crumple: 0.7, tilt: 12, turn: -11 }],
  ['tattoo'], // healed ink, each line 1 mm wider
]) {
  const { data, width, height } = src ? shoot(src, rng(seed), { px: 420, noise: 2.5, blur: 0.7, ...o }) : tattoo('trazoM', 'hola', 55, 1, 23, { wave: 0.1 }), png = new PNG({ width, height });
  for (let i = 0; i < data.length; i++) { png.data.fill(data[i], 4 * i, 4 * i + 3); png.data[4 * i + 3] = 255; }
  writeFileSync(join(process.argv[2], `${name}.png`), PNG.sync.write(png));
  const m = PNG.sync.read(PNG.sync.write(png));
  console.log(name, width, read({ data: new Uint8ClampedArray(m.data), width, height })?.text ?? 'NOT READ');
}
