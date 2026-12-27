// Test sheet: a QR that opens the app and a Trazo Code to read with it. node tools/build-sheet.js URL out.png
import { writeFileSync } from 'node:fs';
import QRCode from 'qrcode';
import { Resvg } from '@resvg/resvg-js';
import { encode, toSVG } from '../src/trazo.js';

const [, , url, out] = process.argv;
const { size, data } = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
let d = '';
for (let i = 0; i < data.length; i++) if (data[i]) d += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
const trazo = toSVG(encode('¡Funciona! Leído con Trazo Code', { level: 'H' }), { label: new URL(url).host }).replace(/^<svg /, '<svg x="640" y="150" width="480" height="480" ').replace(/(<svg x="640"[^>]*?) width="(?!480)[^"]*" height="[^"]*"/, '$1');
const label = (x, t) => `<text x="${x}" y="90" font-family="Verdana, Arial, sans-serif" font-size="30" fill="#141a3c">${t}</text>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700"><rect width="1200" height="700" fill="#fff"/>${label(80, '1. Abre la app con la cámara')}${label(640, '2. Lee este código con la app')}`
  + `<svg x="80" y="150" width="460" height="460" viewBox="0 0 ${size} ${size}"><path d="${d}" fill="#000" shape-rendering="crispEdges"/></svg>${trazo}</svg>`;
writeFileSync(out, new Resvg(svg, { fitTo: { mode: 'width', value: 1800 } }).render().asPng());
