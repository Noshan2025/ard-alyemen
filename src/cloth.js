// src/cloth.js — real cloth for the flags: a net of points joined by threads, hung from its pole, blown by the wind of the moment
// (light air, rain or sandstorm) and thrown about by explosions. Only cloth that is on screen and near is worked out.
import * as THREE from 'three';
import { camera, later } from './core.js';
const cloths = [], STEP = 1 / 60, _w = new THREE.Vector3(), _c = new THREE.Vector3();
// W x H metres, hung by its left edge; the mesh is added by the caller
function cloth(W, H, mat, nx = 12, ny = 8) {
  const g = new THREE.PlaneGeometry(W, H, nx, ny).translate(W / 2, 0, 0), P = g.attributes.position, n = P.count, row = nx + 1;
  P.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(W, H) * 1.1);
  const A = [], L = [], add = (a, b) => { A.push(a, b); L.push(Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b))); };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * row + i;
    if (i < nx) add(k, k + 1); if (j < ny) add(k, k + row); if (i < nx && j < ny) { add(k, k + row + 1); add(k + 1, k + row); } if (i < nx - 1) add(k, k + 2); }
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.userData.dyn = true;
  const c = { m, g, n, row, W, p: P.array, q: Float32Array.from(P.array), A: Uint16Array.from(A), L: Float32Array.from(L), acc: 0, t: Math.random() * 50, seen: 2, kick: new THREE.Vector3() };
  for (let k = 0; k < n; k++) if (k % row) c.p[k * 3 + 2] = Math.sin(k) * .02 * W; // never perfectly flat, or the wind could not take hold
  m.onBeforeRender = () => { c.seen = 2; };
  for (let i = 0; i < 90; i++) step(c, _w.set(5, 0, 2)); g.computeVertexNormals();
  cloths.push(c); return m;
}
function step(c, wind) {
  const { p, q, n, row, A, L } = c, N = c.g.attributes.normal.array, h2 = STEP * STEP; c.t += STEP;
  const gust = .75 + .35 * Math.sin(c.t * .9) * Math.sin(c.t * .37 + 1);
  for (let k = 0; k < n; k++) { if (k % row === 0) continue; const i = k * 3;
    const s = Math.sin(c.t * 5.1 - p[i] * 9 / c.W + p[i + 1] * .8), vx = (p[i] - q[i]) * .985, vy = (p[i + 1] - q[i + 1]) * .985, vz = (p[i + 2] - q[i + 2]) * .985;
    const ax = (wind.x - wind.z * .45 * s) * gust - vx / STEP, ay = s * .6 - vy / STEP, az = (wind.z + wind.x * .45 * s) * gust - vz / STEP; // air moving past this point
    const f = (ax * N[i] + ay * N[i + 1] + az * N[i + 2]) * 3.2, d = .55; // pushed along its own face, dragged a little along the cloth
    q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
    p[i] += vx + (N[i] * f + ax * d + c.kick.x) * h2; p[i + 1] += vy + (N[i + 1] * f + ay * d + c.kick.y - 9.8) * h2; p[i + 2] += vz + (N[i + 2] * f + az * d + c.kick.z) * h2; }
  for (let r = 0; r < 5; r++) for (let e = 0; e < L.length; e++) { const a = A[e * 2], b = A[e * 2 + 1], i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const fa = a % row ? 1 : 0, fb = b % row ? 1 : 0; if (!(fa + fb)) continue; const k = (l - L[e]) / l / (fa + fb);
    p[i] += dx * k * fa; p[i + 1] += dy * k * fa; p[i + 2] += dz * k * fa; p[j] -= dx * k * fb; p[j + 1] -= dy * k * fb; p[j + 2] -= dz * k * fb; }
  c.kick.multiplyScalar(.86);
}
function updateCloths(dt) {
  for (const c of cloths) {
    if (c.seen-- <= 0) { c.seen = 0; continue; }
    if (c.m.getWorldPosition(_c).distanceTo(camera.position) > 60 + c.W * 30) continue;
    c.acc = Math.min(c.acc + dt, STEP * 3); if (c.acc < STEP) continue;
    const w = later.wind ? later.wind() : _w.set(5, 0, 2);
    while (c.acc >= STEP) { c.acc -= STEP; step(c, w); }
    c.g.attributes.position.needsUpdate = true; c.g.computeVertexNormals();
  }
}
// an explosion of radius r at p throws the cloth away from it
later.blast = (p, r) => { for (const c of cloths) { c.m.getWorldPosition(_c).sub(p); const d = _c.length(), R = r * 6 + 8; if (d < R) c.kick.add(_c.multiplyScalar((1 - d / R) * 420 / Math.max(d, 1))).clampLength(0, 600); } };
export { cloth, updateCloths };
