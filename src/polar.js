// Polar code with rate matching and CRC-aided successive-cancellation-list decoding.
// Everything is derived from (K, E): there are no tables to ship.

const BETA = 2 ** 0.25;
const SURE = 1e6; // soft value of a bit the decoder knows

/** Reverse the low m bits of i. */
function bitrev(i, m) {
  let r = 0;
  for (let k = 0; k < m; k++) r |= ((i >> k) & 1) << (m - 1 - k);
  return r;
}

const cache = new Map();

/**
 * Code construction for K information bits in E transmitted bits.
 * Returns { N, m, info, frozen, tx, shortened }:
 *   info       ascending list of the K information positions
 *   frozen     Uint8Array(N), 1 = frozen
 *   tx         Int32Array(E), transmitted bit j is codeword bit tx[j]
 *   shortened  codeword positions known to be 0 at the decoder
 */
export function construct(K, E) {
  const key = K * 65536 + E;
  const hit = cache.get(key);
  if (hit) return hit;

  let m = Math.ceil(Math.log2(E));
  // Just above a power of two, repeating a few bits beats puncturing almost half the code.
  if (E <= (9 / 8) * 2 ** (m - 1) && K / 2 ** (m - 1) < 9 / 16) m--;
  const N = 2 ** m;
  const removed = Math.max(0, N - E);
  const puncture = K / E <= 7 / 16;

  const gone = new Uint8Array(N);
  const shortened = [];
  for (let k = 0; k < removed; k++) {
    const pos = bitrev(puncture ? k : N - 1 - k, m);
    gone[pos] = 1;
    if (!puncture) shortened.push(pos);
  }

  // Polarization weight: closed-form reliability of each input position.
  const weight = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < m; j++) if ((i >> j) & 1) weight[i] += BETA ** j;
  }
  const order = [];
  for (let i = 0; i < N; i++) if (!gone[i]) order.push(i);
  order.sort((a, b) => weight[b] - weight[a]);
  const info = order.slice(0, K).sort((a, b) => a - b);
  const frozen = new Uint8Array(N).fill(1);
  for (const i of info) frozen[i] = 0;

  const kept = [];
  for (let i = 0; i < N; i++) if (!gone[i]) kept.push(i);
  const tx = new Int32Array(E);
  for (let j = 0; j < E; j++) tx[j] = kept[j % kept.length];

  const code = { N, m, K, E, info, frozen, tx, shortened };
  cache.set(key, code);
  return code;
}

/** Encode K bits into E bits. */
export function encode(bits, E) {
  const { N, info, tx } = construct(bits.length, E);
  const x = new Uint8Array(N);
  info.forEach((pos, k) => { x[pos] = bits[k]; });
  for (let h = 1; h < N; h *= 2) {
    for (let i = 0; i < N; i += 2 * h) {
      for (let j = i; j < i + h; j++) x[j] ^= x[j + h];
    }
  }
  return Uint8Array.from(tx, (i) => x[i]);
}

/**
 * A list of one path, but several times faster: it goes through the code as a tree and settles at once
 * the branches where every bit is frozen or none is. Frozen bits must come out as 0: in a hurry, it gives
 * up, with null, once enough of them say that this is not a codeword. That can miss a very noisy one.
 */
function decodeOne(chan, code, hurry) {
  const { N, m, frozen, info } = code;
  if (!code.work) { // memory to reuse: a repeated symbol needs thousands of calls
    const known = new Int32Array(N + 1);
    for (let i = 0; i < N; i++) known[i + 1] = known[i] + frozen[i];
    code.work = { known, x: new Uint8Array(N), soft: Array.from({ length: m + 1 }, (_, d) => new Float32Array(N >> d)) };
  }
  const { known, x, soft } = code.work;
  soft[0] = chan;
  let wrong = 0, total = 0, seen = 0;
  /** False to give up. */
  const walk = (d, from) => {
    const v = soft[d], n = N >> d, fixed = known[from + n] - known[from];
    if (fixed === n) {
      for (let b = 0; b < n; b++) {
        const p = v[b];
        x[from + b] = 0;
        if (p < 0) { wrong -= p; total -= p; seen++; } else if (p > 0 && p < SURE / 2) { total += p; seen++; }
      }
      return !hurry || seen < 32 || wrong <= 0.4 * total;
    }
    if (!fixed) {
      for (let b = 0; b < n; b++) x[from + b] = v[b] < 0 ? 1 : 0;
      return true;
    }
    const h = n >> 1, out = soft[d + 1];
    for (let b = 0; b < h; b++) {
      const p = v[b], q = v[b + h], a = p < 0 ? -p : p, c = q < 0 ? -q : q, least = a < c ? a : c;
      out[b] = p < 0 !== q < 0 ? -least : least;
    }
    if (!walk(d + 1, from)) return false;
    for (let b = 0; b < h; b++) out[b] = v[b + h] + (x[from + b] ? -v[b] : v[b]);
    if (!walk(d + 1, from + h)) return false;
    for (let b = from; b < from + h; b++) x[b] ^= x[b + h];
    return true;
  };
  if (!walk(0, 0)) return null;
  // x is the codeword. The code is its own inverse, so encoding it gives the message.
  for (let h = 1; h < N; h *= 2) for (let i = 0; i < N; i += 2 * h) for (let j = i; j < i + h; j++) x[j] ^= x[j + h];
  const bits = new Uint8Array(info.length);
  for (let i = 0; i < bits.length; i++) bits[i] = x[info[i]];
  return { bits, metric: wrong };
}

/**
 * List decoder. llr[j] > 0 means transmitted bit j is probably 0; 0 is an erasure.
 * Returns candidate messages (Uint8Array of K bits), most likely first.
 * hurry, only with L = 1: drop at once what does not look like a codeword, and return none.
 */
export function decodeList(llr, K, L = 8, hurry = false) {
  const E = llr.length;
  const { N, m, frozen, info, tx, shortened } = construct(K, E);

  const chan = new Float32Array(N);
  for (let j = 0; j < E; j++) chan[tx[j]] += llr[j];
  for (const i of shortened) chan[i] = SURE;

  if (L === 1) return [decodeOne(chan, construct(K, E), hurry)].filter(Boolean);

  // Layer d holds arrays of size N >> d. Arrays are shared between paths and copied on write.
  const P = [], C = [], ref = [], free = [];
  for (let d = 0; d <= m; d++) {
    P.push(Array.from({ length: L }, () => new Float32Array(N >> d)));
    C.push(Array.from({ length: L }, () => new Uint8Array(2 * (N >> d))));
    ref.push(new Int32Array(L));
    free.push(Array.from({ length: L }, (_, i) => L - 1 - i));
  }
  const at = Array.from({ length: m + 1 }, () => new Int32Array(L).fill(-1));
  const active = new Uint8Array(L);
  const metric = new Float64Array(L);
  const msg = Array.from({ length: L }, () => new Uint8Array(K));

  const own = (d, l, keepP, keepC) => {
    const s = at[d][l];
    if (ref[d][s] === 1) return s;
    const t = free[d].pop();
    if (keepP) P[d][t].set(P[d][s]);
    if (keepC) C[d][t].set(C[d][s]);
    ref[d][s]--;
    ref[d][t] = 1;
    at[d][l] = t;
    return t;
  };
  const clone = (l, l2) => {
    for (let d = 0; d <= m; d++) { at[d][l2] = at[d][l]; ref[d][at[d][l]]++; }
    active[l2] = 1;
    metric[l2] = metric[l];
    msg[l2].set(msg[l]);
  };
  const kill = (l) => {
    active[l] = 0;
    for (let d = 0; d <= m; d++) {
      const s = at[d][l];
      if (--ref[d][s] === 0) free[d].push(s);
    }
  };

  const calc = (d, phase) => {
    if (d === 0) return;
    if (!(phase & 1)) calc(d - 1, phase >> 1);
    const h = N >> d;
    for (let l = 0; l < L; l++) {
      if (!active[l]) continue;
      const up = P[d - 1][at[d - 1][l]];
      const s = own(d, l, false, true);
      const out = P[d][s];
      if (phase & 1) {
        const c = C[d][s];
        for (let b = 0; b < h; b++) out[b] = up[b + h] + (c[b] ? -up[b] : up[b]);
      } else {
        for (let b = 0; b < h; b++) {
          const x = up[b], y = up[b + h];
          const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
          const v = ax < ay ? ax : ay;
          out[b] = (x < 0) !== (y < 0) ? -v : v;
        }
      }
    }
  };
  const update = (d, phase) => {
    const h = N >> d;
    const side = (phase >> 1) & 1;
    for (let l = 0; l < L; l++) {
      if (!active[l]) continue;
      const c = C[d][at[d][l]];
      const up = C[d - 1][own(d - 1, l, true, true)];
      const o = side ? 2 * h : 0;
      for (let b = 0; b < h; b++) { up[o + b] = c[b] ^ c[h + b]; up[o + h + b] = c[h + b]; }
    }
    if (side && d > 1) update(d - 1, phase >> 1);
  };

  active[0] = 1;
  for (let d = 0; d <= m; d++) { at[d][0] = free[d].pop(); ref[d][at[d][0]] = 1; }
  P[0][at[0][0]].set(chan);

  const setBit = (l, phase, u) => { C[m][own(m, l, true, true)][phase & 1] = u; };
  let k = 0;
  for (let phase = 0; phase < N; phase++) {
    calc(m, phase);
    if (frozen[phase]) {
      for (let l = 0; l < L; l++) {
        if (!active[l]) continue;
        const v = P[m][at[m][l]][0];
        if (v < 0) metric[l] -= v;
        setBit(l, phase, 0);
      }
    } else {
      const forks = [];
      for (let l = 0; l < L; l++) {
        if (!active[l]) continue;
        const v = P[m][at[m][l]][0];
        forks.push([metric[l] + (v < 0 ? -v : 0), l, 0], [metric[l] + (v > 0 ? v : 0), l, 1]);
      }
      forks.sort((a, b) => a[0] - b[0]);
      forks.length = Math.min(forks.length, L);
      const keep = new Map();
      for (const f of forks) {
        if (!keep.has(f[1])) keep.set(f[1], []);
        keep.get(f[1]).push(f);
      }
      for (let l = 0; l < L; l++) if (active[l] && !keep.has(l)) kill(l);
      for (const [l, fs] of keep) {
        if (fs.length === 2) {
          const l2 = active.indexOf(0);
          clone(l, l2);
          metric[l2] = fs[1][0];
          msg[l2][k] = fs[1][2];
          setBit(l2, phase, fs[1][2]);
        }
        metric[l] = fs[0][0];
        msg[l][k] = fs[0][2];
        setBit(l, phase, fs[0][2]);
      }
      k++;
    }
    if (phase & 1) update(m, phase);
  }
  const out = [];
  for (let l = 0; l < L; l++) if (active[l]) out.push(l);
  out.sort((a, b) => metric[a] - metric[b]);
  return out.map((l) => ({ bits: msg[l].slice(), metric: metric[l] }));
}
