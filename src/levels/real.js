// src/levels/real.js — what the open maps know about each place (real/<id>.json): the real skyline around it, its wadis, its mosques
// and shops by name, and the streets the older street files lacked. © OpenStreetMap contributors (ODbL); AWS Terrain Tiles.
import { LV, clamp, lerp } from '../core.js';
let REAL = null;
const loadReal = () => fetch('real/' + LV.id + '.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { REAL = d; });
const real = () => REAL;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- the skyline: rings of real elevations from 1.1 to 22 km, drawn in on the strip beyond the playable square so that every
// crest stands at its real bearing and its real angle above the horizon ----
let eye = 0;                                            // real metres of the village above the centre of the map
const setEye = m => { eye = m; };
function skyline(x, z, edge) {                          // → tangent of the real angle up to the ground in that direction
  const F = REAL && REAL.far; if (!F) return null;
  const r = Math.hypot(x, z), t = clamp((r - edge) / 330, 0, 1) * (F.d.length - 1), a = (Math.atan2(z, x) / (2 * Math.PI) + 1) % 1 * F.az;
  const i = Math.min(t | 0, F.d.length - 2), u = t - i, j = a | 0, v = a - j, at = (p, q) => F.h[p * F.az + q % F.az];
  const E = lerp(lerp(at(i, j), at(i, j + 1), v), lerp(at(i + 1, j), at(i + 1, j + 1), v), u), d = F.d[i] * (F.d[i + 1] / F.d[i]) ** u;
  return (E - eye) / d;
}

// ---- wadis: where the water really runs, worked out from the real heights (every cell drains to its lowest neighbour and the
// streams are counted), plus the watercourses drawn on the map. Each becomes a shallow bed with sloping banks ----
let BED = null, BN = 0, BS = 1280;
function carveWadis(H, N, SIZE, hs, keep) {
  const M = new Float32Array(N * N), cell = SIZE / (N - 1), flat = ['hodeidah', 'hazm', 'aden', 'shibam'].includes(LV.id); // on a plain the drainage is noise: only the mapped wadis
  if (!flat) {
    const F = H.slice(), done = new Uint8Array(N * N), heap = [], to = new Int32Array(N * N).fill(-1), order = [];
    const less = (a, b) => F[a] < F[b], push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
    const pop = () => { const o = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], heap[i])) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return o; };
    for (let i = 0; i < N; i++) for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!done[k]) { done[k] = 1; push(k); }
    while (heap.length) { const k = pop(); order.push(k); const i = k % N, j = k / N | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b, n = q * N + p; if (p < 0 || q < 0 || p >= N || q >= N || done[n]) continue; done[n] = 1; F[n] = Math.max(F[n], F[k] + 1e-4); to[n] = k; push(n); } }
    const A = new Float32Array(N * N).fill(1);
    for (let q = order.length - 1; q >= 0; q--) { const k = order[q]; if (to[k] >= 0) A[to[k]] += A[k]; }
    for (let k = 0; k < N * N; k++) if (A[k] > 170) M[k] = Math.min(1, .45 + Math.log2(A[k] / 170) * .16);
  }
  for (const w of (REAL && REAL.wadis) || []) for (let s = 1; s < w.p.length; s++) { const [x0, z0] = w.p[s - 1], [x1, z1] = w.p[s], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (cell * .5)) || 1;
    for (let q = 0; q <= n; q++) { const i = Math.round((lerp(x0, x1, q / n) / SIZE + .5) * (N - 1)), j = Math.round((lerp(z0, z1, q / n) / SIZE + .5) * (N - 1)); if (i > 0 && j > 0 && i < N - 1 && j < N - 1) M[j * N + i] = Math.max(M[j * N + i], .7); } }
  let B = M; for (let p = 0; p < 2; p++) { const o = B.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; B[k] = Math.max(o[k] * .8, (o[k] * 2 + o[k - 1] + o[k + 1] + o[k - N] + o[k + N]) / 6 * 1.15); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, w = Math.min(1, B[k]) * keep(i * cell - SIZE / 2, j * cell - SIZE / 2); B[k] = w; H[k] -= w * 2.3; }
  BED = B; BN = N; BS = SIZE;
}
function wadiAt(x, z) { // 0 … 1: how much of a stream bed this spot is
  if (!BED) return 0; const u = clamp((x / BS + .5) * (BN - 1), 0, BN - 1.001), v = clamp((z / BS + .5) * (BN - 1), 0, BN - 1.001), i = u | 0, j = v | 0, k = j * BN + i;
  return lerp(lerp(BED[k], BED[k + 1], u - i), lerp(BED[k + BN], BED[k + BN + 1], u - i), v - j);
}

// real shop names for the market street (no hospitals, schools or offices): the nearest ones first
function shopNames() {
  const o = []; for (const [, , n, k] of (REAL && REAL.shops) || []) { if (!'gpro'.includes(k) || /مستشفى|مدرسة|جامعة|صحي|إذاعة|اذاعة|مسجد|جامع|عيادة|حديقة|برج/.test(n)) continue; let s = n.replace(/\(.*$/, '').trim(); if (s.length > 22) s = s.slice(0, 22).replace(/\s\S*$/, ''); if (s.length > 3 && !o.includes(s)) o.push(s); if (o.length >= 14) break; }
  return o;
}
export { loadReal, real, setEye, skyline, carveWadis, wadiAt, shopNames, sm };
