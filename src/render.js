// Vector output. One unit = one cell.
import { ANGLES } from './codec.js';

export const STROKE_LENGTH = 0.68; // tip to tip, including round caps
export const STROKE_WIDTH = 0.2;
export const FRAME_GAP = 0.45; // cell area to frame centre line
export const FRAME_WIDTH = 0.14;
export const QUIET = 0.5; // blank margin outside the frame
const LABEL_GAP = 0.5; // frame to label
const escape = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** End points of every stroke in cell units, reading order. */
export function strokes({ width, cells }) {
  const r = (STROKE_LENGTH - STROKE_WIDTH) / 2;
  return Array.from(cells, (v, i) => {
    const a = (ANGLES[v] * Math.PI) / 180;
    const cx = (i % width) + 0.5, cy = Math.floor(i / width) + 0.5;
    const dx = r * Math.cos(a), dy = -r * Math.sin(a);
    return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
  });
}

/**
 * SVG string. options: frame (true), ink, paper ('none' for transparent), size (width in px),
 * label: plain text under the symbol, meant for the address of a reader. It is not part of the code.
 */
export function toSVG(symbol, { frame = true, ink = '#000', paper = '#fff', size, label = '' } = {}) {
  const { width: W, height: H } = symbol;
  const pad = QUIET + (frame ? FRAME_GAP + FRAME_WIDTH / 2 : 0);
  const f = (v) => +v.toFixed(3);
  const full = W + 2 * pad, letters = [...label].length;
  const font = Math.min(0.075 * full, (0.94 * full) / (0.6 * letters)); // 0.6 em per letter fits any common sans
  const extra = letters ? LABEL_GAP + font : 0;
  const d = strokes(symbol).map((s) => `M${f(s.x1)} ${f(s.y1)}L${f(s.x2)} ${f(s.y2)}`).join('');
  const g = FRAME_GAP, R = 0.9;
  // Three round corners and one square one: tells people which way is up. Readers ignore it.
  const box = `M${R - g} ${-g}H${W + g - R}A${R} ${R} 0 0 1 ${f(W + g)} ${f(R - g)}V${f(H + g)}`
    + `H${f(R - g)}A${R} ${R} 0 0 1 ${-g} ${f(H + g - R)}V${f(R - g)}A${R} ${R} 0 0 1 ${f(R - g)} ${-g}Z`;
  const dims = size ? ` width="${size}" height="${f((size * (H + 2 * pad + extra)) / full)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-pad)} ${f(-pad)} ${f(full)} ${f(H + 2 * pad + extra)}"${dims}>`
    + (paper === 'none' ? '' : `<rect x="${f(-pad)}" y="${f(-pad)}" width="100%" height="100%" fill="${paper}"/>`)
    + `<g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="${STROKE_WIDTH}" d="${d}"/>`
    + (frame ? `<path stroke-width="${FRAME_WIDTH}" d="${box}"/>` : '') + '</g>'
    + (letters ? `<text x="${f(W / 2)}" y="${f(H + pad + LABEL_GAP - QUIET + 0.8 * font)}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${f(font)}" fill="${ink}">${escape(label)}</text>` : '')
    + '</svg>';
}
