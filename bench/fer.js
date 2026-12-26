// Frame error rate of the polar code over AWGN, against the finite-length limit.
// Usage: node bench/fer.js K E
import { encode, decodeList } from '../src/polar.js';

const [K, E] = process.argv.slice(2).map(Number);
const T = 400;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function tail(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const p = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782
    + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? p : 1 - p;
}

/** Normal approximation (Polyanskiy et al.) for binary-input AWGN: best possible code. */
function limit(snr) {
  const s2 = 10 ** (-snr / 10);
  let a = 0, b = 0;
  for (let i = 0; i < 40000; i++) {
    const v = 1 - Math.log2(1 + Math.exp(-2 * (1 + Math.sqrt(s2) * gauss()) / s2));
    a += v / 40000; b += v * v / 40000;
  }
  return tail((E * a - K + 0.5 * Math.log2(E)) / Math.sqrt(E * (b - a * a)));
}

let row = `K=${K} E=${E} R=${(K / E).toFixed(2)}`;
for (let snr = -7; snr <= 6; snr++) {
  const best = limit(snr);
  if (best > 0.5 || best < 5e-3) continue;
  const s = Math.sqrt(10 ** (-snr / 10));
  let bad = 0;
  for (let t = 0; t < T; t++) {
    const u = Uint8Array.from({ length: K }, () => Math.random() < 0.5);
    const llr = Float32Array.from(encode(u, E), (b) => 2 * ((b ? -1 : 1) + s * gauss()) / s ** 2);
    bad += !decodeList(llr, K, 8).some((c) => c.bits.every((b, i) => b === u[i]));
  }
  row += ` | ${snr} dB: ${(bad / T).toFixed(3)} (limit ${best.toFixed(3)})`;
}
console.log(row);
