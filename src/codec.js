// Data layer: text <-> bits <-> grid of strokes. No image processing here.
import { SYMBOLS, LENGTHS } from './table.js';
import { encode as polarEncode, decodeList } from './polar.js';

export const MIN_SIDE = 4;
export const MAX_SIDE = 40;
export const MIN_CELLS = 36;
export const CRC_BITS = 24;

/** Code rate per level, as [numerator, denominator]. */
export const LEVELS = { L: [2, 3], M: [1, 2], H: [1, 3], X: [1, 5] };
const LEVEL_ORDER = ['X', 'H', 'M', 'L'];

/** Stroke drawn for each symbol value 0..3, as degrees counter-clockwise from horizontal. */
export const ANGLES = [0, 45, 135, 90];

// ---------------------------------------------------------------- text <-> bits

const CODES = (() => {
  const items = [...LENGTHS].map((c, i) => ({ i, len: parseInt(c, 36) }));
  items.sort((a, b) => a.len - b.len || a.i - b.i);
  const codes = [];
  let code = 0, prev = 0;
  for (const { i, len } of items) {
    code *= 2 ** (len - prev);
    prev = len;
    codes[i] = { len, code };
    code++;
  }
  return codes;
})();
const DECODE = new Map(CODES.map(({ len, code }, i) => [len * 65536 + code, i]));
const MAX_LEN = Math.max(...CODES.map((c) => c.len));
const TOKEN = new Map(SYMBOLS.map((s, i) => [s, i]).slice(5));
const MAX_TOKEN = Math.max(...[...TOKEN.keys()].map((s) => s.length));
const [END, CASE, NUM, ID, BYTES] = [0, 1, 2, 3, 4];
const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const swapCase = (s) => s.replace(/\p{L}/gu, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));

function push(bits, value, n) {
  for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(value / 2 ** i) & 1);
}
const digitBits = (n) => 10 * Math.floor(n / 3) + [0, 4, 7][n % 3];

/** Shortest encoding of a string, found by dynamic programming over (position, case state). */
export function textToBits(text) {
  text = text.normalize('NFC');
  const n = text.length;
  const best = Array.from({ length: n + 1 }, () => [Infinity, Infinity]);
  const from = Array.from({ length: n + 1 }, () => [null, null]);
  best[0][0] = 0;
  const relax = (i, s, cost, step) => {
    if (cost < best[i][s]) { best[i][s] = cost; from[i][s] = step; }
  };
  for (let i = 0; i <= n; i++) {
    for (const s of [0, 1]) relax(i, 1 - s, best[i][s] + CODES[CASE].len, { i, s, sym: CASE });
    if (i === n) break;
    const digits = /^\d{4,19}/.exec(text.slice(i, i + 19))?.[0].length ?? 0;
    const ids = /^[\w-]{4,19}/.exec(text.slice(i, i + 19))?.[0].length ?? 0;
    for (const s of [0, 1]) {
      const c = best[i][s];
      if (c === Infinity) continue;
      for (let k = 1; k <= MAX_TOKEN && i + k <= n; k++) {
        const piece = text.slice(i, i + k);
        const sym = TOKEN.get(s ? swapCase(piece) : piece);
        if (sym !== undefined) relax(i + k, s, c + CODES[sym].len, { i, s, sym });
      }
      for (let k = 4; k <= digits; k++) {
        relax(i + k, s, c + CODES[NUM].len + 4 + digitBits(k), { i, s, sym: NUM, digits: text.slice(i, i + k) });
      }
      for (let k = 4; k <= ids; k++) {
        relax(i + k, s, c + CODES[ID].len + 4 + 6 * k, { i, s, sym: ID, id: text.slice(i, i + k) });
      }
      let run = '';
      for (const cp of text.slice(i, i + 16)) {
        run += cp;
        const utf8 = new TextEncoder().encode(run);
        if (utf8.length > 16) break;
        relax(i + run.length, s, c + CODES[BYTES].len + 4 + 8 * utf8.length, { i, s, sym: BYTES, utf8 });
      }
    }
  }
  const steps = [];
  let i = n, s = best[n][0] <= best[n][1] ? 0 : 1;
  while (from[i][s]) { const f = from[i][s]; steps.push(f); i = f.i; s = f.s; }
  const bits = [0]; // format bit: 0 = text
  const put = (sym) => push(bits, CODES[sym].code, CODES[sym].len);
  for (const f of steps.reverse()) {
    put(f.sym);
    if (f.sym === BYTES) {
      push(bits, f.utf8.length - 1, 4);
      for (const b of f.utf8) push(bits, b, 8);
    } else if (f.sym === ID) {
      push(bits, f.id.length - 4, 4);
      for (const c of f.id) push(bits, ID_CHARS.indexOf(c), 6);
    } else if (f.sym === NUM) {
      push(bits, f.digits.length - 4, 4);
      for (let k = 0; k < f.digits.length; k += 3) {
        const g = f.digits.slice(k, k + 3);
        push(bits, Number(g), [0, 4, 7, 10][g.length]);
      }
    }
  }
  put(END);
  return bits;
}

/** Inverse of textToBits. Returns null on any violation, which also filters false reads. */
export function bitsToText(bits) {
  let p = 0;
  const take = (n) => {
    if (p + n > bits.length) throw new RangeError('truncated');
    let v = 0;
    while (n--) v = v * 2 + bits[p++];
    return v;
  };
  try {
    if (take(1) !== 0) return null;
    const bytes = [];
    let swapped = false;
    for (;;) {
      let code = 0, sym;
      for (let len = 1; len <= MAX_LEN && sym === undefined; len++) {
        code = code * 2 + take(1);
        sym = DECODE.get(len * 65536 + code);
      }
      if (sym === undefined) return null;
      if (sym === END) break;
      if (sym === CASE) swapped = !swapped;
      else if (sym === BYTES) for (let k = take(4) + 1; k > 0; k--) bytes.push(take(8));
      else if (sym === ID) for (let k = take(4) + 4; k > 0; k--) bytes.push(ID_CHARS.charCodeAt(take(6)));
      else if (sym === NUM) {
        for (let left = take(4) + 4; left > 0; left -= 3) {
          const k = Math.min(3, left), v = take([0, 4, 7, 10][k]);
          if (v >= 10 ** k) return null;
          bytes.push(...new TextEncoder().encode(String(v).padStart(k, '0')));
        }
      } else bytes.push(...new TextEncoder().encode(swapped ? swapCase(SYMBOLS[sym]) : SYMBOLS[sym]));
    }
    while (p < bits.length) if (bits[p++]) return null; // padding must be zero
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes));
  } catch {
    return null;
  }
}

/** Password-protected message (see seal.js): starts with 1000, has room for one byte, ends in 0 to 7 zeros. */
export function isSealed(bits) {
  const spare = (bits.length - 132) & 7;
  return bits.length >= 140 && bits[0] === 1 && !bits[1] && !bits[2] && !bits[3] && bits.slice(bits.length - spare).every((b) => !b);
}

// ---------------------------------------------------------------- integrity and layout

/** CRC-24 (polynomial 0x864CFB, initial value 0xB704CE) over single bits. */
export function crc24(bits) {
  let r = 0xb704ce;
  for (const b of bits) {
    r ^= b << 23;
    r = r & 0x800000 ? ((r << 1) ^ 0x864cfb) & 0xffffff : (r << 1) & 0xffffff;
  }
  return r;
}

export const infoBits = (cells, level) => Math.floor((2 * cells * LEVELS[level][0]) / LEVELS[level][1]);

const layouts = new Map();
/** Pseudo-random bit order and mask for a W x H symbol. Spreads any stain over the whole message. */
function layout(W, H) {
  const key = W * 64 + H;
  if (layouts.has(key)) return layouts.get(key);
  let x = (0x54525a4f ^ (W * 65536 + H)) >>> 0;
  const next = () => {
    x = (x ^ (x << 13)) >>> 0; x ^= x >>> 17; x = (x ^ (x << 5)) >>> 0;
    return x;
  };
  const E = 2 * W * H;
  const order = Int32Array.from({ length: E }, (_, i) => i);
  for (let i = E - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const mask = Uint8Array.from({ length: E }, () => next() >>> 31);
  const out = { order, mask };
  layouts.set(key, out);
  return out;
}

export const validSize = (W, H) => W >= MIN_SIDE && H >= MIN_SIDE && W <= MAX_SIDE && H <= MAX_SIDE && W * H >= MIN_CELLS;

/**
 * Encode text into a symbol { width, height, level, cells }, cells[y * width + x] in 0..3.
 * options.level   minimum protection: L, M, H or X (default M)
 * options.height  fixed number of rows, for strips; omitted = square
 */
export function encode(text, options) {
  const bits = textToBits(text), { W, H, level } = pickSize(bits.length, options);
  return encodeBits(bits, W, H, level);
}

/** Smallest symbol that holds a message of `length` bits, and the strongest level that fits in it. */
export function pickSize(length, { level = 'M', height } = {}) {
  if (!LEVELS[level]) throw new RangeError(`unknown level ${level}`);
  const need = length + CRC_BITS;
  let W, H;
  for (let side = MIN_SIDE; side <= MAX_SIDE; side++) {
    const h = height ?? side;
    if (side < h || !validSize(side, h) || infoBits(side * h, level) < need) continue;
    [W, H] = [side, h];
    break;
  }
  if (!W) throw new RangeError('text does not fit in the largest symbol');
  // Same size, spare room: use the strongest level that still fits.
  return { W, H, level: LEVEL_ORDER.find((l) => infoBits(W * H, l) >= need) };
}

/** Symbol of a given size and level from message bits (format bit to END, without padding or CRC). */
export function encodeBits(message, W, H, level) {
  const bits = [...message], K = infoBits(W * H, level);
  if (!validSize(W, H) || W < H || bits.length + CRC_BITS > K) throw new RangeError('message does not fit');
  while (bits.length < K - CRC_BITS) bits.push(0);
  push(bits, crc24(bits), CRC_BITS);
  const coded = polarEncode(Uint8Array.from(bits), 2 * W * H);
  const { order, mask } = layout(W, H);
  const cells = new Uint8Array(W * H);
  coded.forEach((b, j) => {
    const at = order[j];
    cells[at >> 1] |= (b ^ mask[at]) << (1 - (at & 1));
  });
  return { width: W, height: H, level, cells };
}

/**
 * Soft decoding. z holds (cos 2a, sin 2a) times confidence for the stroke of each cell, a measured
 * counter-clockwise; a missing stroke is (0, 0). Returns { text, level, agreement } or null.
 * A password-protected symbol has text null and its message in `sealed`, for unseal().
 */
export function decodeCells(z, W, H, L = 8, levels = LEVEL_ORDER, hurry = false) {
  if (!validSize(W, H)) return null;
  const E = 2 * W * H;
  const { order, mask } = layout(W, H);
  const llr = new Float32Array(E);
  for (let j = 0; j < E; j++) {
    const at = order[j], c = z[at & ~1], s = z[at | 1];
    const v = at & 1 ? c - s : c + s;
    llr[j] = mask[at] ? -v : v;
  }
  for (const level of levels) {
    const K = infoBits(W * H, level);
    if (K <= CRC_BITS) continue;
    for (const { bits } of decodeList(llr, K, L, hurry)) {
      let crc = 0;
      for (let i = K - CRC_BITS; i < K; i++) crc = crc * 2 + bits[i];
      const body = bits.subarray(0, K - CRC_BITS);
      if (crc24(body) !== crc) continue;
      const text = bitsToText(body), locked = text === null && isSealed(body);
      if (text === null && !locked) continue;
      const again = polarEncode(bits, E);
      let good = 0, total = 0;
      for (let j = 0; j < E; j++) {
        const a = Math.abs(llr[j]);
        total += a;
        if (llr[j] < 0 === (again[j] === 1)) good += a;
      }
      return { text, level, agreement: good / total, ...(locked && { sealed: body.subarray(0, body.length - ((body.length - 132) & 7)).join('') }) };
    }
  }
  return null;
}
