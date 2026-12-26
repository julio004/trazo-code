// Read every code this project knows in a PNG. node tools/read-picture.js picture.png
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { read } from '../src/trazo.js';

const { data, width, height } = PNG.sync.read(readFileSync(process.argv[2]));
console.log('Trazo:', read({ data, width, height })?.text ?? null);
console.log('QR:', jsQR(new Uint8ClampedArray(data), width, height)?.data ?? null);
