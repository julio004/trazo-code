// Image layer: grayscale image -> lattice of strokes -> soft values for the decoder.
// There are no finder patterns. Every stroke votes for the lattice, so the grid is followed
// locally from stroke to stroke and any smooth bend of the surface is absorbed on the way.
import { decodeCells, validSize, MIN_SIDE, MAX_SIDE } from './codec.js';

// ---------------------------------------------------------------- image basics

/** RGBA (ImageData-like) to grayscale { data: Float32Array, width, height }. */
export function toGray({ data, width, height }) {
  const out = new Float32Array(width * height);
  if (data.length === out.length) { out.set(data); return { data: out, width, height }; }
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    const a = data[j + 3] / 255;
    out[i] = (0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]) * a + 255 * (1 - a);
  }
  return { data: out, width, height };
}

/** Resize: area average when shrinking, bilinear when growing. */
function resize(img, scale) {
  const W = Math.max(1, Math.round(img.width * scale)), H = Math.max(1, Math.round(img.height * scale));
  const { data, width, height } = img;
  const out = new Float32Array(W * H);
  const fx = width / W, fy = height / H;
  const n = Math.max(1, Math.round(fx));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const sx = Math.min(width - 1.001, Math.max(0, (x + (b + 0.5) / n) * fx - 0.5));
      const sy = Math.min(height - 1.001, Math.max(0, (y + (a + 0.5) / n) * fy - 0.5));
      const x0 = sx | 0, y0 = sy | 0, u = sx - x0, v = sy - y0, i = y0 * width + x0;
      const dn = height > 1 ? width : 0;
      sum += (data[i] * (1 - u) + data[i + 1] * u) * (1 - v) + (data[i + dn] * (1 - u) + data[i + dn + 1] * u) * v;
    }
    out[y * W + x] = sum / (n * n);
  }
  return { data: out, width: W, height: H };
}

/** Separable Gaussian smoothing. */
function smooth({ data, width: W, height: H }, sigma) {
  const n = Math.ceil(2.5 * sigma);
  const w = Float32Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-((i - n) ** 2) / (2 * sigma * sigma)));
  const sum = w.reduce((a, b) => a + b);
  for (let i = 0; i < w.length; i++) w[i] /= sum;
  const mid = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let k = -n; k <= n; k++) v += w[k + n] * data[y * W + Math.min(W - 1, Math.max(0, x + k))];
    mid[y * W + x] = v;
  }
  for (let k = -n; k <= n; k++) for (let y = 0; y < H; y++) {
    const g = w[k + n], from = Math.min(H - 1, Math.max(0, y + k)) * W, to = y * W;
    for (let x = 0; x < W; x++) out[to + x] += g * mid[from + x];
  }
  return { data: out, width: W, height: H };
}

/** Sensor noise (standard deviation) from second differences; the median ignores real edges. */
function noiseLevel({ data }) {
  const d = [], step = Math.max(1, Math.floor(data.length / 20000));
  for (let i = 1; i < data.length - 1; i += step) d.push(Math.abs(data[i - 1] - 2 * data[i] + data[i + 1]));
  d.sort((a, b) => a - b);
  return (1.4826 * d[d.length >> 1]) / Math.sqrt(6);
}

/** How much darker each pixel is than its surroundings (0 = paper). Local mean and deviation. */
function darkness({ data, width: W, height: H }, radius, floor, invert) {
  const S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let a = 0, b = 0;
    for (let x = 0; x < W; x++) {
      const v = data[y * W + x];
      a += v; b += v * v;
      const i = (y + 1) * (W + 1) + x + 1;
      S[i] = S[i - W - 1] + a; Q[i] = Q[i - W - 1] + b;
    }
  }
  const out = new Float32Array(W * H);
  const sign = invert ? -1 : 1;
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - radius), y1 = Math.min(H, y + radius + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(W, x + radius + 1);
      const n = (y1 - y0) * (x1 - x0);
      const a = y1 * (W + 1) + x1, b = y0 * (W + 1) + x1, c = y1 * (W + 1) + x0, d = y0 * (W + 1) + x0;
      const mean = (S[a] - S[b] - S[c] + S[d]) / n;
      const sd = Math.sqrt(Math.max(0, (Q[a] - Q[b] - Q[c] + Q[d]) / n - mean * mean));
      const v = sign * (mean - data[y * W + x]) - 0.25 * sd - floor;
      if (v > 0) out[y * W + x] = v;
    }
  }
  return { data: out, width: W, height: H };
}

/** Strokes cover less than half of the surface, so the ink is the side that strays further from the local mean. */
function lightInk({ gray: { data, width, height }, window }) {
  const step = 3, W = Math.ceil(width / step), H = Math.ceil(height / step), radius = Math.ceil(window / step); // one pixel in nine is enough
  const S = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0, a = 0; x < W; x++) {
    a += data[step * (y * width + x)];
    S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + a;
  }
  let skew = 0;
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - radius), y1 = Math.min(H, y + radius + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(W, x + radius + 1);
      const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
      skew += (data[step * (y * width + x)] - sum / ((y1 - y0) * (x1 - x0))) ** 3;
    }
  }
  return skew > 0;
}

/** Connected dark blobs with darkness-weighted centre and second moments. */
function blobs({ data, width: W, height: H }) {
  const label = new Int32Array(W * H);
  const parent = [0];
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (!data[i]) continue;
    let l = 0;
    const join = (j) => {
      const k = label[j];
      if (!k) return;
      const r = find(k);
      if (!l) l = r; else if (r !== l) { if (r < l) { parent[l] = r; l = r; } else parent[r] = l; }
    };
    if (x) join(i - 1);
    if (y) { join(i - W); if (x) join(i - W - 1); if (x < W - 1) join(i - W + 1); }
    if (!l) { l = parent.length; parent.push(l); }
    label[i] = l;
  }
  const map = new Map(), list = [];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (!label[i]) continue;
    const r = find(label[i]);
    let b = map.get(r);
    if (!b) { b = { n: 0, w: 0, x: 0, y: 0, xx: 0, xy: 0, yy: 0 }; map.set(r, b); list.push(b); }
    const v = data[i];
    b.n++; b.w += v; b.x += v * x; b.y += v * y; b.xx += v * x * x; b.xy += v * x * y; b.yy += v * y * y;
  }
  for (const b of list) {
    b.x /= b.w; b.y /= b.w;
    b.xx = b.xx / b.w - b.x * b.x + 1 / 12; b.yy = b.yy / b.w - b.y * b.y + 1 / 12; b.xy = b.xy / b.w - b.x * b.y;
    const mid = (b.xx + b.yy) / 2, dif = Math.hypot((b.xx - b.yy) / 2, b.xy);
    b.len = Math.sqrt(12 * (mid + dif));
    b.wid = Math.sqrt(12 * Math.max(0, mid - dif));
  }
  return list;
}

// ---------------------------------------------------------------- lattice

/** Uniform bucket index for nearest-neighbour queries. */
function index(points, size) {
  const map = new Map();
  points.forEach((p, i) => {
    const k = Math.floor(p.x / size) * 65536 + Math.floor(p.y / size);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  });
  return (x, y, r, visit) => {
    for (let a = Math.floor((x - r) / size); a <= Math.floor((x + r) / size); a++) {
      for (let b = Math.floor((y - r) / size); b <= Math.floor((y + r) / size); b++) {
        for (const i of map.get(a * 65536 + b) ?? []) {
          const d = Math.hypot(points[i].x - x, points[i].y - y);
          if (d <= r) visit(i, d);
        }
      }
    }
  };
}

/** Two lattice directions around a stroke, from neighbours that sit on opposite sides of it. */
function localBasis(p, pts, query) {
  const near = [];
  query(p.x, p.y, p.len * 3.2, (i) => {
    const q = pts[i];
    if (q !== p && q.len > p.len * 0.4 && q.len < p.len * 2.5) near.push([q.x - p.x, q.y - p.y]);
  });
  if (near.length < 4 || near.length > 60) return null;
  const axes = [];
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const a = near[i], b = near[j];
    const x = (a[0] - b[0]) / 2, y = (a[1] - b[1]) / 2, L = Math.hypot(x, y);
    const miss = Math.hypot(a[0] + b[0], a[1] + b[1]) / L;
    if (miss < 0.3) axes.push({ x, y, L: L * (1 + miss) });
  }
  axes.sort((a, b) => a.L - b.L);
  const u = axes[0];
  const v = u && axes.find((a) => Math.abs(a.x * u.y - a.y * u.x) > 0.5 * Math.hypot(a.x, a.y) * Math.hypot(u.x, u.y));
  return v ? { ux: u.x, uy: u.y, vx: v.x, vy: v.y, cost: u.L + v.L } : null;
}

/** Closest free stroke to a predicted cell centre, measured in cells so that foreshortening is fair. */
function pick(x, y, b, pts, query, used) {
  const det = b.ux * b.vy - b.uy * b.vx;
  const lu = Math.hypot(b.ux, b.uy), lv = Math.hypot(b.vx, b.vy), cell = Math.sqrt(Math.abs(det));
  if (Math.abs(det) < 0.2 * lu * lv) return -1;
  let best = -1, score = 0.4;
  query(x, y, 0.45 * Math.max(lu, lv), (id) => {
    const p = pts[id];
    if (used.has(id) || p.len > 1.8 * Math.max(lu, lv) || p.len < 0.15 * cell) return;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot((dx * b.vy - dy * b.vx) / det, (dy * b.ux - dx * b.uy) / det);
    if (d < score) { best = id; score = d; }
  });
  return best;
}

const cellKey = (i, j) => (i + 512) * 1024 + (j + 512);

/** Walk outwards from a seed, one lattice step at a time, updating the local basis on the way. */
function grow(seed, basis, pts, query) {
  const nodes = new Map(), used = new Map();
  const add = (i, j, id, b) => {
    const n = { i, j, id, x: pts[id].x, y: pts[id].y, ...b };
    nodes.set(cellKey(i, j), n); used.set(id, n);
    return n;
  };
  const queue = [add(0, 0, seed, { ux: basis.ux, uy: basis.uy, vx: basis.vx, vy: basis.vy })];
  while (queue.length && nodes.size < 4000) {
    const c = queue.shift();
    const f = fit(nodes, c.i, c.j, { reach: 2, sigma: 1 });
    if (f && f.n > 5) { c.ux = f.ux; c.uy = f.uy; c.vx = f.vx; c.vy = f.vy; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = c.i + di, j = c.j + dj;
      if (Math.abs(i) > 90 || Math.abs(j) > 90 || nodes.has(cellKey(i, j))) continue;
      const best = pick(c.x + di * c.ux + dj * c.vx, c.y + di * c.uy + dj * c.vy, c, pts, query, used);
      if (best < 0) continue;
      const mx = (pts[best].x - c.x) * (di + dj), my = (pts[best].y - c.y) * (di + dj), g = 0.3;
      const b = { ux: c.ux, uy: c.uy, vx: c.vx, vy: c.vy };
      if (di) { b.ux += g * (mx - b.ux); b.uy += g * (my - b.uy); } else { b.vx += g * (mx - b.vx); b.vy += g * (my - b.vy); }
      queue.push(add(i, j, best, b));
    }
  }
  return nodes;
}

/** Weighted affine fit of the lattice around (i, j): position and local basis. */
function fit(nodes, i, j, { skip = false, sigma = 1.3, reach = 3 } = {}) {
  let s = 0, si = 0, sj = 0, sii = 0, sij = 0, sjj = 0, x = 0, y = 0, xi = 0, xj = 0, yi = 0, yj = 0, n = 0;
  for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) {
    if (skip && !a && !b) continue;
    const p = nodes.get(cellKey(i + a, j + b));
    if (!p) continue;
    const w = Math.exp(-(a * a + b * b) / (2 * sigma * sigma));
    n++; s += w; si += w * a; sj += w * b; sii += w * a * a; sij += w * a * b; sjj += w * b * b;
    x += w * p.x; y += w * p.y; xi += w * p.x * a; xj += w * p.x * b; yi += w * p.y * a; yj += w * p.y * b;
  }
  if (n < 4) return null;
  const A = sii * sjj - sij * sij, B = sij * sj - si * sjj, C = si * sij - sii * sj;
  const det = s * A + si * B + sj * C;
  if (Math.abs(det) < 1e-4 * s * s * s) return null;
  const D = s * sjj - sj * sj, E = si * sj - s * sij, F = s * sii - si * si;
  const solve = (p, q, r) => [(A * p + B * q + C * r) / det, (B * p + D * q + E * r) / det, (C * p + E * q + F * r) / det];
  const [cx, ux, vx] = solve(x, xi, xj), [cy, uy, vy] = solve(y, yi, yj);
  return { x: cx, y: cy, ux, uy, vx, vy, n };
}

/** Drop strokes that disagree with their neighbourhood, then fill gaps and edges with leftovers. */
function refine(nodes, pts, query) {
  for (let round = 0; round < 2; round++) {
    for (const [k, p] of [...nodes]) {
      const f = fit(nodes, p.i, p.j, { skip: true });
      const cell = f && Math.min(Math.hypot(f.ux, f.uy), Math.hypot(f.vx, f.vy));
      if (!f || Math.hypot(p.x - f.x, p.y - f.y) > 0.42 * cell) nodes.delete(k);
    }
    const used = new Set([...nodes.values()].map((p) => p.id));
    const tried = new Set();
    for (const p of [...nodes.values()]) {
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const i = p.i + a, j = p.j + b, k = cellKey(i, j);
        if (nodes.has(k) || tried.has(k)) continue;
        tried.add(k);
        const f = fit(nodes, i, j);
        if (!f) continue;
        const best = pick(f.x, f.y, f, pts, query, used);
        if (best >= 0) { used.add(best); nodes.set(k, { i, j, id: best, x: pts[best].x, y: pts[best].y }); }
      }
    }
  }
  return nodes;
}

/** Occupied rectangle after trimming sparse outer rows and columns. */
function bounds(nodes) {
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const p of nodes.values()) {
    i0 = Math.min(i0, p.i); i1 = Math.max(i1, p.i); j0 = Math.min(j0, p.j); j1 = Math.max(j1, p.j);
  }
  const row = (j) => { let n = 0; for (let i = i0; i <= i1; i++) n += nodes.has(cellKey(i, j)); return n / (i1 - i0 + 1); };
  const col = (i) => { let n = 0; for (let j = j0; j <= j1; j++) n += nodes.has(cellKey(i, j)); return n / (j1 - j0 + 1); };
  while (i1 - i0 > 2 && j1 - j0 > 2) {
    const e = [col(i0), col(i1), row(j0), row(j1)], m = Math.min(...e);
    if (m >= 0.4) break;
    if (m === e[0]) i0++; else if (m === e[1]) i1--; else if (m === e[2]) j0++; else j1--;
  }
  let n = 0;
  for (const p of nodes.values()) n += p.i >= i0 && p.i <= i1 && p.j >= j0 && p.j <= j1;
  return { i0, i1, j0, j1, n, fill: n / ((i1 - i0 + 1) * (j1 - j0 + 1)) };
}

/** A lattice can be labelled along its diagonals by mistake. The labelling that fills a rectangle is right. */
function relabel(nodes) {
  // Right-handed axes first, so that a mirrored reading really means a mirrored symbol.
  let turn = 0;
  for (const p of nodes.values()) {
    const r = nodes.get(cellKey(p.i + 1, p.j)), q = nodes.get(cellKey(p.i, p.j + 1));
    if (r && q) turn += Math.sign((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x));
  }
  const flip = turn < 0 ? -1 : 1;
  let best = null;
  for (const [a, b, c, d] of [[1, 0, 0, 1], [1, 1, 0, 1], [1, -1, 0, 1], [1, 0, 1, 1], [1, 0, -1, 1]]) {
    const m = new Map();
    for (const p of nodes.values()) {
      const pj = flip * p.j;
      const i = a * p.i + b * pj, j = c * p.i + d * pj;
      if (Math.abs(i) < 200 && Math.abs(j) < 200) m.set(cellKey(i, j), { i, j, id: p.id, x: p.x, y: p.y });
    }
    const box = bounds(m);
    const score = box.fill * Math.sqrt(box.n);
    if (!best || score > best.score) best = { nodes: m, box, score };
  }
  return best;
}

// ---------------------------------------------------------------- reading strokes

const RING = [];
for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
  const x = a / 8, y = b / 8;
  if (x * x + y * y <= 0.27) RING.push([x, y, Math.exp(-(x * x + y * y) / 0.13)]);
}

/** Doubled-angle vector of the ink inside one cell, sampled through the local basis. */
function sampleCell(dark, f) {
  const { data, width: W, height: H } = dark;
  let cx = 0, cy = 0, out = [0, 0, 0];
  for (let pass = 0; pass < 2; pass++) {
    let s = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
    for (const [x, y, w] of RING) {
      const u = x + cx, v = y + cy;
      const px = f.x + u * f.ux + v * f.vx, py = f.y + u * f.uy + v * f.vy;
      const x0 = Math.floor(px), y0 = Math.floor(py);
      if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue;
      const p = px - x0, q = py - y0, i = y0 * W + x0;
      const g = w * ((data[i] * (1 - p) + data[i + 1] * p) * (1 - q) + (data[i + W] * (1 - p) + data[i + W + 1] * p) * q);
      s += g; sx += g * x; sy += g * y; xx += g * x * x; yy += g * y * y; xy += g * x * y;
    }
    if (s <= 0) return [0, 0, 0];
    sx /= s; sy /= s;
    const a = xx / s - sx * sx, b = yy / s - sy * sy, c = xy / s - sx * sy;
    out = [(a - b) / (a + b + 1e-9), (-2 * c) / (a + b + 1e-9), s];
    cx = Math.max(-0.2, Math.min(0.2, cx + sx)); cy = Math.max(-0.2, Math.min(0.2, cy + sy));
  }
  return out;
}

/** Soft value for every cell of the rectangle: Float32Array [cos 2a, sin 2a] * confidence. */
function readCells(dark, pts, nodes, { i0, i1, j0, j1 }) {
  const W = i1 - i0 + 1, H = j1 - j0 + 1;
  const z = new Float32Array(2 * W * H), ink = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = nodes.get(cellKey(i + i0, j + j0));
    const f = fit(nodes, i + i0, j + j0) ?? fit(nodes, i + i0, j + j0, { reach: 6, sigma: 3 });
    if (!f) { ink.push(0); continue; }
    const at = 2 * (j * W + i);
    const [c, s, w] = sampleCell(dark, f);
    ink.push(w);
    z[at] = c; z[at + 1] = s;
    if (!p) continue;
    // Stroke seen as its own blob: use its full shape, mapped back to the flat cell.
    const b = pts[p.id], det = f.ux * f.vy - f.uy * f.vx;
    const ax = f.vy / det, ay = -f.vx / det, bx = -f.uy / det, by = f.ux / det;
    const xx = ax * ax * b.xx + 2 * ax * ay * b.xy + ay * ay * b.yy;
    const yy = bx * bx * b.xx + 2 * bx * by * b.xy + by * by * b.yy;
    const xy = ax * bx * b.xx + (ax * by + ay * bx) * b.xy + ay * by * b.yy;
    const size = Math.sqrt(12 * Math.max(xx, yy));
    const trust = size > 1.15 ? 0.3 : 1; // touches a neighbour
    z[at] = (z[at] + 2 * trust * (xx - yy) / (xx + yy)) / (1 + 2 * trust);
    z[at + 1] = (z[at + 1] - 4 * trust * xy / (xx + yy)) / (1 + 2 * trust);
  }
  // Nearly blank cells carry no information.
  const typical = [...ink].sort((a, b) => a - b)[ink.length >> 1] || 1;
  for (let k = 0; k < ink.length; k++) {
    const t = Math.min(1, (3 * ink[k]) / typical);
    z[2 * k] *= t; z[2 * k + 1] *= t;
  }
  return { z, W, H };
}

/** The same grid seen under one of the 8 rotations and mirror images. */
function orient({ z, W, H }, k) {
  const swap = k & 1, w = swap ? H : W, h = swap ? W : H;
  const out = new Float32Array(z.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let i = swap ? y : x, j = swap ? x : y;
    if (k & 2) i = W - 1 - i;
    if (k & 4) j = H - 1 - j;
    let c = z[2 * (j * W + i)], s = z[2 * (j * W + i) + 1];
    if (k & 2) s = -s;
    if (k & 4) s = -s;
    if (swap) c = -c; // transpose: a -> 270 - a in y-down cells
    out[2 * (y * w + x)] = c; out[2 * (y * w + x) + 1] = s;
  }
  return { z: out, W: w, H: h };
}
const ROTATIONS = [0, 3, 5, 6], MIRRORS = [1, 2, 4, 7];

// ---------------------------------------------------------------- public API

/** Corners in the image of a rectangle of cells. */
function outline(nodes, { i0, i1, j0, j1 }) {
  return [[i0, j0, -1, -1], [i1, j0, 1, -1], [i1, j1, 1, 1], [i0, j1, -1, 1]].map(([i, j, p, q]) => {
    const f = fit(nodes, i, j, { reach: 6, sigma: 3 });
    return f && { x: f.x + 0.5 * (p * f.ux + q * f.vx), y: f.y + 0.5 * (p * f.uy + q * f.vy) };
  }).filter(Boolean);
}

/** Cells after which the grid repeats itself, sideways or downwards; 0 if it does not. */
function period({ z, W, H }, down) {
  const like = [], most = Math.min(MAX_SIDE, (down ? H : W) - 3);
  for (let n = MIN_SIDE; n <= most; n++) {
    const di = down ? 0 : n, dj = down ? n : 0;
    let same = 0, all = 1e-9;
    for (let y = 0; y + dj < H; y++) for (let x = 0; x + di < W; x++) {
      const p = 2 * (y * W + x), q = 2 * ((y + dj) * W + x + di);
      same += z[p] * z[q] + z[p + 1] * z[q + 1];
      all += Math.hypot(z[p], z[p + 1]) * Math.hypot(z[q], z[q + 1]);
    }
    like[n] = same / all;
  }
  const best = like.reduce((a, b) => Math.max(a, b), 0);
  return best < 0.5 ? 0 : like.findIndex((v) => v > best - 0.1); // not a multiple of the period
}

/** Cloth covered with one symbol again and again: add up all the copies, then look for the first cell. */
function tryWeave(grid, nodes, box, stats, budget) {
  const W = period(grid, false), H = W && period(grid, true);
  if (!H || !validSize(W, H)) return null;
  const sum = new Float32Array(2 * W * H);
  for (let y = 0; y < grid.H; y++) for (let x = 0; x < grid.W; x++) {
    const p = 2 * (y * grid.W + x), q = 2 * ((y % H) * W + (x % W));
    sum[q] += grid.z[p]; sum[q + 1] += grid.z[p + 1];
  }
  for (const k of [...ROTATIONS, ...MIRRORS]) {
    const o = orient({ z: sum, W, H }, k), z = new Float32Array(sum.length);
    if (o.W < o.H) continue;
    for (let b = 0; b < o.H; b++) for (let a = 0; a < o.W; a++) {
      if (performance.now() > budget) return null;
      for (let y = 0, q = 0; y < o.H; y++) for (let x = 0; x < o.W; x++) {
        const p = 2 * (((y + b) % o.H) * o.W + ((x + a) % o.W));
        z[q++] = o.z[p]; z[q++] = o.z[p + 1];
      }
      stats.decodes++;
      const hit = decodeCells(z, o.W, o.H, 1, undefined, true); // in a hurry: adding up the copies leaves little noise
      if (!hit || hit.agreement < 0.8) continue; // so many tries need more proof than the checksum
      // Outline the copy closest to the middle.
      const [x, y] = k & 1 ? [b, a] : [a, b];
      const first = (at, n, flip, from, to) => {
        const i = from + (flip ? -at : at);
        return i + n * Math.round(((from + to - n + 1) / 2 - i) / n);
      };
      const i0 = first(x, W, k & 2, box.i0, box.i1), j0 = first(y, H, k & 4, box.j0, box.j1);
      const corners = outline(nodes, { i0, i1: i0 + W - 1, j0, j1: j0 + H - 1 });
      return { ...hit, width: o.W, height: o.H, mirrored: MIRRORS.includes(k), corners };
    }
  }
  return null;
}

function tryLattice(dark, pts, lattice, stats, budget) {
  const { nodes, box } = lattice;
  const whole = readCells(dark, pts, nodes, box);
  const woven = tryWeave(whole, nodes, box, stats, budget);
  if (woven) return woven;
  const b = box, W = b.i1 - b.i0 + 1, H = b.j1 - b.j0 + 1;
  const boxes = [b];
  // An edge row or column may be completely lost or be clutter: squares tell us which size to expect.
  if (W !== H && Math.abs(W - H) <= 2) {
    const d = Math.abs(W - H);
    for (let s = 0; s <= d; s++) {
      boxes.push(W < H ? { ...b, i0: b.i0 - s, i1: b.i1 + d - s } : { ...b, j0: b.j0 - s, j1: b.j1 + d - s });
      boxes.push(W > H ? { ...b, i0: b.i0 + s, i1: b.i1 - d + s } : { ...b, j0: b.j0 + s, j1: b.j1 - d + s });
    }
  }
  if (W === H) for (const [p, q] of [[1, 1], [1, 0], [0, 1], [0, 0]]) boxes.push({ i0: b.i0 - p, i1: b.i1 + 1 - p, j0: b.j0 - q, j1: b.j1 + 1 - q });
  for (const [n, bx] of boxes.entries()) {
    if (!validSize(bx.i1 - bx.i0 + 1, bx.j1 - bx.j0 + 1)) continue;
    const grid = n ? readCells(dark, pts, nodes, bx) : whole;
    for (const L of n ? [8] : [1, 8]) {
      for (const k of [...ROTATIONS, ...MIRRORS]) {
        if (performance.now() > budget) return null;
        const o = orient(grid, k);
        if (o.W < o.H) continue; // symbols are always at least as wide as tall
        stats.decodes++;
        const hit = decodeCells(o.z, o.W, o.H, L);
        if (!hit) continue;
        return { ...hit, width: o.W, height: o.H, mirrored: MIRRORS.includes(k), corners: outline(nodes, bx) };
      }
    }
  }
  return null;
}

function pass(gray, radius, floor, invert, stats, budget) {
  stats.passes = (stats.passes ?? 0) + 1;
  const dark = darkness(gray, radius, floor, invert);
  const limit = Math.max(gray.width, gray.height) / 3;
  const pts = blobs(dark).filter((b) => b.n >= 6 && b.len > 3 && b.len < limit);
  if (pts.length < 16 || pts.length > 30000) return null;
  const mid = pts.map((p) => p.len).sort((a, b) => a - b)[pts.length >> 1];
  const query = index(pts, Math.max(4, mid * 1.5));
  // Seeds are spread over the image; clear strokes go first.
  const seeds = pts.map((_, i) => i).filter((i) => pts[i].len > 1.15 * pts[i].wid);
  const taken = new Set(), lattices = [];
  for (let s = 0, trials = 0; s < seeds.length && trials < 40; s++) {
    const id = seeds[(s * 7919) % seeds.length];
    if (taken.has(id)) continue;
    const basis = localBasis(pts[id], pts, query);
    if (!basis) continue;
    if (performance.now() > budget) break;
    trials++;
    const raw = grow(id, basis, pts, query);
    if (raw.size < 20) continue;
    const nodes = refine(raw, pts, query);
    if (nodes.size < 20) continue;
    for (const p of nodes.values()) taken.add(p.id);
    const lattice = relabel(nodes);
    if (lattice.box.fill > 0.5 && lattice.box.n >= 18) lattices.push(lattice);
    if (lattice.box.fill > 0.8 && lattice.box.n > 0.4 * pts.length) break; // clearly the subject
  }
  lattices.sort((a, b) => b.score - a.score);
  for (const lattice of lattices.slice(0, 3)) {
    const b = lattice.box;
    (stats.lattices ??= []).push(`${b.i1 - b.i0 + 1}x${b.j1 - b.j0 + 1}:${b.fill.toFixed(2)}`);
    const hit = tryLattice(dark, pts, lattice, stats, budget);
    if (hit) return hit;
  }
  return null;
}

/**
 * Find and read one symbol in an image. Accepts ImageData or { data, width, height } (RGBA or gray).
 * options.maxTime   milliseconds before giving up (default 1500; use ~120 for live video)
 * options.light     also try light strokes on a dark background (default true)
 * Returns { text, level, width, height, agreement, mirrored, corners } or null.
 */
export function read(image, { maxTime = 1500, light = true, stats = {} } = {}) {
  const budget = performance.now() + maxTime;
  const full = toGray(image);
  const noise = noiseLevel(full);
  stats.decodes = 0;
  const big = Math.max(full.width, full.height);
  // [working size, smoothing, window as a fraction of the image, noise margin]:
  // normal, blurred, harsh shadows, dense, very close.
  const plans = [[900, 1.2, 1 / 22, 1], [900, 3, 1 / 37, 1], [900, 1.2, 1 / 22, 3], [1600, 1.2, 1 / 40, 1], [480, 1.2, 1 / 12, 1]];
  const sizes = new Map();
  /** The picture at the size and smoothing of a plan. The last one is kept: both colours of ink use it. */
  let last, lastPlan;
  const prepare = (plan) => {
    if (plan === lastPlan) return last;
    const [side, sigma, radius, margin] = plan, scale = Math.min(side / big, 3);
    if (!sizes.has(scale)) sizes.set(scale, Math.abs(scale - 1) < 0.05 ? full : resize(full, scale));
    const base = sizes.get(scale), k = full.width / base.width;
    const left = noise / Math.max(1, 3.5 * sigma * k, k); // noise that survives smoothing
    const window = Math.max(5, Math.round(radius * Math.max(base.width, base.height)));
    lastPlan = plan;
    return last = { gray: smooth(base, sigma), window, floor: 1.5 + margin * left, k };
  };
  // The likely colour of the ink goes first; the other one gets its best chance right after.
  const [first, ...rest] = plans, guess = light && lightInk(prepare(first));
  const order = !light ? plans.map((p) => [p, false])
    : [[first, guess], [first, !guess], ...rest.map((p) => [p, guess]), ...rest.map((p) => [p, !guess])];
  for (const [plan, invert] of order) {
    if (performance.now() > budget) return null;
    const { gray, window, floor, k } = prepare(plan);
    const hit = pass(gray, window, floor, invert, stats, budget);
    if (hit) {
      hit.corners = hit.corners.map((c) => ({ x: c.x * k, y: c.y * k }));
      return hit;
    }
  }
  return null;
}
