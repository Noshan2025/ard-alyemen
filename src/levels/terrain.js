// src/levels/terrain.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { LV, PI, clamp, groundNor, groundTex, lerp, scene, later } from '../core.js';
import { whiteMat } from './houses.js';
import { look, refine, openness, pieces, ground } from './mountain.js';
import { seaWater } from './water.js';
import { setEye, skyline, carveWadis, wadiAt } from './real.js';
// ================= TERRAIN =================
let N, SIZE, H;
const HS = 0.135, PLAY = LV.play || 300;
const castle = new THREE.Vector3();
let seaY = -1e9;
let village = new THREE.Vector3(), startPos = new THREE.Vector3(), roadA = new THREE.Vector2(), roadB = new THREE.Vector2();
function hRaw(x, z) {
  const u = clamp((x / SIZE + .5) * (N - 1), 0, N - 1.001), v = clamp((z / SIZE + .5) * (N - 1), 0, N - 1.001);
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j;
  const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return lerp(lerp(a, b, fu), lerp(c, d, fu), fv);
}
const hAt = hRaw;
const gx = i => (i / (N - 1) - .5) * SIZE;
function segDist(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.y - a.y, l = dx * dx + dz * dz;
  const t = clamp(((px - a.x) * dx + (pz - a.y) * dz) / l, 0, 1);
  return [Math.hypot(px - (a.x + dx * t), pz - (a.y + dz * t)), t];
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// ---- the real shoreline, traced from the satellite photo: the elevation data shows the open sea as flat ground a hair above
// its own sea level, so on its own it cannot tell water from beach. Signed distance to the shore, + out at sea, - inland ----
let shore = null;
function setShore(d) {
  shore = d; if (!d) return; const n = d.n; // the traced outline follows the photo's pixels: smooth it
  for (let p = 0; p < 2; p++) { const s = d.d, o = s.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; o[k] = (s[k] * 2 + s[k - 1] + s[k + 1] + s[k - n] + s[k + n]) / 6; } d.d = o; }
}
function seaDist(x, z) {
  if (!shore) return -1e3;
  const n = shore.n, D = shore.d, u = clamp((x / 1280 + .5) * (n - 1), 0, n - 1.001), v = clamp((z / 1280 + .5) * (n - 1), 0, n - 1.001), i = u | 0, j = v | 0, k = j * n + i;
  return lerp(lerp(D[k], D[k + 1], u - i), lerp(D[k + n], D[k + n + 1], u - i), v - j);
}
function carveSea(again) { // a shelving sea bed, and a beach that climbs gently from the water to the real ground behind it
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, s = seaDist(gx(i), gx(j));
    if (s > 0) H[k] = Math.min(again ? H[k] : 1e9, seaY - Math.min(11, s * .07 + Math.max(0, s - 14) * .16));
    else if (again) { if (s > -24) H[k] = Math.min(H[k], seaY - s * .1 + (s * s) * .0045); } // the town and road never end in a step at the water
    else { const t = clamp(-s / 34, 0, 1), w = t * t * (3 - 2 * t); H[k] = lerp(seaY - s * .075, Math.max(H[k], seaY + 2.1), w); }
  }
}

function prepareTerrain(data) {
  N = data.n; SIZE = 1280;
  H = new Float32Array(data.h.map(v => v * (LV.hs || HS)));
  // smooth
  for (let p = 0; p < 2; p++) {
    const o = H.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += o[(j + b) * N + i + a];
      H[j * N + i] = s / 9;
    }
  }
  if (LV.sea) seaY = (data.sea || 0) * (LV.hs || HS);
  if (shore) carveSea();
  const wet = (x, z, m) => hAt(x, z) < seaY + m;
  if (LV.dunes) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // procedural barchan dunes on the flat desert
    const x = gx(i), z = gx(j), w = vnoise(x * .008 + 7, z * .008), r = Math.abs(Math.sin(x * .03 + z * .011 + vnoise(x * .012, z * .012) * 5));
    H[j * N + i] += LV.dunes * Math.pow(r, 2.5) * (.35 + w);
  }
  if (LV.cones) { // dark volcanic cones standing up out of the plateau, well away from the town
    const rng = (k) => (Math.sin(k * 91.7 + 3.1) * 43758.5) % 1, cs = [];
    for (let k = 0; cs.length < LV.cones && k < 200; k++) {
      const a = Math.abs(rng(k)) * PI * 2, r = 215 + Math.abs(rng(k + 50)) * 70, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) > PLAY - 30 || Math.abs(z) > PLAY - 30 || cs.some(c => Math.hypot(c[0] - x, c[1] - z) < 110)) continue;
      cs.push([x, z, 30 + Math.abs(rng(k + 9)) * 26, 46 + Math.abs(rng(k + 17)) * 30]);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = gx(i), z = gx(j);
      for (const [cx, cz, h, R] of cs) { const d = Math.hypot(x - cx, z - cz) / R; if (d < 1) { const w = 1 - d, crater = d < .22 ? (.22 - d) * 1.6 : 0; H[j * N + i] += h * (w * w * (3 - 2 * w) - crater) * (.85 + vnoise(x * .06, z * .06) * .3); } }
    }
  }
  const rawMid = data.h[(N >> 1) * N + (N >> 1)];
  // find flattest spot near center for the village
  let best = 1e9;
  const SR = LV.wallR ? 56 : LV.coast ? 200 : 130;
  for (let z = -SR; z <= SR; z += 8) for (let x = -SR; x <= SR; x += 8) {
    if (Math.abs(x) > PLAY - LV.flatR - 20 || Math.abs(z) > PLAY - LV.flatR - 20) continue;
    const c = hAt(x, z); let s = 0;
    if (LV.sea) { // keep the town on dry land, and (for a harbour town) with the sea in sight
      if (wet(x, z, .8)) continue;
      for (let k = 0; k < 8; k++) if (wet(x + Math.cos(k * .785) * LV.flatR * .8, z + Math.sin(k * .785) * LV.flatR * .8, .6)) s += 400;
      if (LV.coast) { let cd = 1e9; for (let k = 0; k < 24; k++) for (let r = 20; r < LV.coast && r < cd; r += 8) if (wet(x + Math.cos(k * .2618) * r, z + Math.sin(k * .2618) * r, 0)) cd = r; if (cd > LV.coast) s += 3000; }
    }
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; for (const r of [14, 30]) { const d = hAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - c; s += d * d; } }
    if (s < best) { best = s; village.set(x, LV.sea ? Math.max(c, seaY + 1.8) : c, z); }
  }
  if (LV.at) village.set(LV.at[0], shore ? Math.max(hAt(LV.at[0], LV.at[1]), seaY + 2.4) : hAt(LV.at[0], LV.at[1]), LV.at[1]); // the town stands where the real one does
  // start point: direction with gentlest path
  let bc = 1e9, bdir = 0;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * PI * 2, ex = village.x + Math.cos(a) * LV.road, ez = village.z + Math.sin(a) * LV.road;
    if (Math.abs(ex) > PLAY - 20 || Math.abs(ez) > PLAY - 20) continue;
    let m = 0, prev = hAt(village.x, village.z);
    for (let s = 1; s <= 17; s++) { const h = hAt(village.x + Math.cos(a) * s * 10, village.z + Math.sin(a) * s * 10); m = Math.max(m, Math.abs(h - prev)); prev = h; if (h < seaY + 1.5) m = 1e6; }
    if (hAt(ex, ez) < seaY + 2) continue;
    if (m < bc) { bc = m; bdir = a; }
  }
  if (LV.startA != null) bdir = LV.startA; // the coast road
  roadA.set(village.x + Math.cos(bdir) * (LV.road + 10), village.z + Math.sin(bdir) * (LV.road + 10));
  roadB.set(village.x, village.z);
  later.setupStreet();
  setEye(data.h[clamp(Math.round((village.z / SIZE + .5) * (N - 1)), 0, N - 1) * N + clamp(Math.round((village.x / SIZE + .5) * (N - 1)), 0, N - 1)] - rawMid);
  { const st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    carveWadis(H, N, SIZE, LV.hs || HS, (x, z) => later.inStreet(x, z, 12) ? 0 : Math.min(st(LV.flatR - 6, LV.flatR + 16, Math.hypot(x - village.x, z - village.z)), st(10, 24, segDist(x, z, roadA, roadB)[0]), LV.sea ? st(3, 9, hAt(x, z) - seaY) : 1)); }
  const ha = hAt(roadA.x, roadA.y), hb = village.y;
  // flatten village + road
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = gx(i), z = gx(j), k = j * N + i;
    const d = Math.hypot(x - village.x, z - village.z);
    const w = clamp((LV.flatR - d) / 26, 0, 1);
    H[k] = lerp(H[k], village.y, w * w * (3 - 2 * w));
    const [rd, t] = segDist(x, z, roadA, roadB);
    const mk = later.street.on && t * later.street.L > later.street.s0 - 14 && t * later.street.L < later.street.s1 + 14;
    const rw = mk ? clamp((21 - rd) / 8, 0, 1) : clamp((11 - rd) / 6, 0, 1);
    if (rw > 0) H[k] = lerp(H[k], lerp(ha, hb, t), rw * rw * (3 - 2 * rw) * (mk ? 1 : .85));
  }
  if (LV.mound) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // the old town sits on its own tell
    const d = Math.hypot(gx(i) - village.x, gx(j) - village.z), w = clamp((LV.flatR + 8 - d) / 30, 0, 1);
    H[j * N + i] += LV.mound * w * w * (3 - 2 * w);
  }
  village.y = hAt(village.x, village.z);
  if (LV.jag) { // Aden: raise the crater walls into the sharp, gullied volcanic ridges of Jabal Shamsan
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, e = H[k] - village.y, x = gx(i), z = gx(j);
      if (e <= 3 || Math.hypot(x - village.x, z - village.z) < LV.flatR + 10) continue;
      const w = clamp((e - 3) / 14, 0, 1), rid = 1 - Math.abs(vnoise(x * .018 + 3, z * .018) * 2 - 1), gul = vnoise(x * .07, z * .07);
      H[k] += w * (e * LV.jag * (.55 + rid * .8) + (gul - .5) * 14 * w);
    }
  }
  if (LV.sites) { // Arsh Bilqis and Mahram Bilqis out in the desert
    const ra = Math.atan2(roadA.y - village.z, roadA.x - village.x);
    for (const off of [2.1, -2.0]) {
      let x = 0, z = 0;
      for (const r of [150, 130, 110, 95]) { x = village.x + Math.cos(ra + off) * r; z = village.z + Math.sin(ra + off) * r; if (Math.abs(x) < PLAY - 50 && Math.abs(z) < PLAY - 50) break; }
      x = clamp(x, -PLAY + 50, PLAY - 50); z = clamp(z, -PLAY + 50, PLAY - 50);
      const y = hAt(x, z);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(gx(i) - x, gx(j) - z), w = clamp((52 - d) / 22, 0, 1); if (w > 0) H[j * N + i] = lerp(H[j * N + i], y, w * w * (3 - 2 * w)); }
      later.sites.push(new THREE.Vector3(x, hAt(x, z), z));
    }
  }
  if (LV.castle) { // Al-Qahira castle: the highest knoll near the city, away from the road
    let bh = -1e9;
    for (const r of [96, 112, 128]) for (let k = 0; k < 36; k++) {
      const a = k / 36 * PI * 2, x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
      if (Math.abs(x) > PLAY - 30 || Math.abs(z) > PLAY - 30 || segDist(x, z, roadA, roadB)[0] < 45) continue;
      const h = hAt(x, z); if (h > bh) { bh = h; castle.set(x, h, z); }
    }
    castle.y = Math.max(castle.y, village.y + (LV.castleH || 18)); // the castle sits on its own knoll above the old city
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = gx(i), z = gx(j), k = j * N + i, d = Math.hypot(x - castle.x, z - castle.z);
      const w = clamp((58 - d) / 36, 0, 1); if (w > 0) H[k] = Math.max(H[k], lerp(H[k], castle.y, w * w * (3 - 2 * w)));
    }
    castle.y = hAt(castle.x, castle.z);
  }
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const quiet = [[village.x, village.z, LV.flatR + 10], ...later.sites.map(p => [p.x, p.z, 48])]; if (LV.castle) quiet.push([castle.x, castle.z, 40]);
  [H, N] = refine(H, N, SIZE, { vnoise, base: village.y, floor: LV.sea ? seaY + 2 : -1e9, edge: PLAY + 14, sky: skyline,
    keep: (x, z) => { let k = ss(20, 38, segDist(x, z, roadA, roadB)[0]); for (const [a, b, r] of quiet) k = Math.min(k, ss(r, r + 24, Math.hypot(x - a, z - b))); return later.inStreet(x, z, 14) ? 0 : k; } });
  if (shore) carveSea(true);
  startPos.set(roadA.x, hAt(roadA.x, roadA.y), roadA.y);
}

// lay a flat outline (convex, [x, z] corners) on the ground: it is cut along the very triangles the ground is drawn with, so the ground
// can never come through it. emit(x, y, z) is called three times for every triangle
const DS = 48; // the size of the ground's pieces in mountain.js; far pieces are drawn with every second sample
function cutAt(P, f) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; }
function drape(poly, emit) {
  const G = poly.map(([x, z]) => [(x / SIZE + .5) * (N - 1), (z / SIZE + .5) * (N - 1)]), X = G.map(p => p[0]), Z = G.map(p => p[1]), q = (N - 1) / 4, at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  const inner = c => c >= q && c < N - 1 - q, i1 = Math.max(...X), j1 = Math.max(...Z), seen = new Set();
  for (let j = Math.max(0, Math.floor(Math.min(...Z))); j < Math.min(N - 1, j1); j++) for (let i = Math.max(0, Math.floor(Math.min(...X))); i < Math.min(N - 1, i1); i++) {
    const bi = Math.floor(i / DS) * DS, bj = Math.floor(j / DS) * DS, st = inner(bi) && inner(bj) ? 1 : 2, a = bi + Math.floor((i - bi) / st) * st, b = bj + Math.floor((j - bj) / st) * st, key = b * N + a;
    if (st > 1) { if (seen.has(key)) continue; seen.add(key); }
    let P = cutAt(G, p => p[0] - a); P = cutAt(P, p => a + st - p[0]); P = cutAt(P, p => p[1] - b); P = cutAt(P, p => b + st - p[1]); if (P.length < 3) continue;
    const h00 = at(a, b), h10 = at(a + st, b), h01 = at(a, b + st), h11 = at(a + st, b + st), side = p => 1 - (p[0] - a) / st - (p[1] - b) / st;
    for (const s of [1, -1]) {
      const T = cutAt(P, p => s * side(p)); if (T.length < 3) continue;
      const put = p => { const u = (p[0] - a) / st, v = (p[1] - b) / st; emit((p[0] / (N - 1) - .5) * SIZE, s > 0 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v), (p[1] / (N - 1) - .5) * SIZE); };
      for (let k = 1; k < T.length - 1; k++) { put(T[0]); put(T[k]); put(T[k + 1]); }
    }
  }
}
const solids = []; // AABBs {x0,x1,z0,z1,y0,y1}
function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1);
  geo.rotateX(-PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, hAt(pos.getX(k), pos.getZ(k)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(), t = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), ny = nor.getY(k);
    const n = vnoise(x * .05, z * .05), n2 = vnoise(x * .2, z * .2);
    const slope = 1 - ny;
    c.setRGB(.66 + n * .08, .52 + n * .06, .36 + n * .04, THREE.SRGBColorSpace); // dry soil
    const band = (y / 1.6) % 1;
    const dc = Math.hypot(x - village.x, z - village.z);
    if (LV.wallR && dc < LV.wallR + 4) { t.setRGB(.6 + n2 * .06, .53 + n2 * .05, .44 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, .85); } // packed earth / paving inside the walls
    else if (LV.wallR && slope < .12 && n > .55) { t.setRGB(.5, .5, .3, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .55) * 4, 0, .7)); } // fields of the Sana'a basin
    if (LV.terr && slope < .22 && n > .38) { // Haraz terraces
      t.setRGB(band < .55 ? .46 : .56, band < .55 ? .5 : .54, band < .55 ? .26 : .32, THREE.SRGBColorSpace);
      c.lerp(t, clamp((n - .38) * 3, 0, .85));
    }
    if (slope > .2) { t.setRGB(.5 + n2 * .1, .43 + n2 * .08, .36 + n2 * .06, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .2) * 3.5, 0, 1)); }
    if (LV.pal === 'aden' && y > village.y + 9 && dc > LV.flatR + 6) { t.setRGB(.27 + n2 * .1, .21 + n2 * .07, .18 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((y - village.y - 9) / 10, 0, .9)); }
    if (LV.id === 'taiz' && slope > .06 && dc > LV.flatR) { t.setRGB(.36 + n2 * .1, .42 + n2 * .1, .26 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .06) * 3, 0, .6) * clamp(n * 1.6, 0, 1)); }
    if (LV.pal === 'aden') { if (slope > .07) { t.setRGB(.3 + n2 * .08, .26 + n2 * .06, .24 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .07) * 4, 0, .92)); } } // dark volcanic rock of the crater
    if (LV.pal === 'shibam') {
      if (slope > .25) { t.setRGB(.62 + n2 * .08, .46 + n2 * .06, .33, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .25) * 2.5, 0, .9)); }
      else if (y < village.y + 4 && n > .5 && dc > 92) { t.setRGB(.36, .44, .22, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .5) * 4, 0, .75)); } // irrigated fields of the wadi
    }
    if (LV.pal === 'marib') { t.setRGB(.86 + n2 * .05, .72 + n2 * .05, .5 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, dc < LV.flatR + 6 ? .35 : .8); }
    if (LV.pal === 'jawf') { t.setRGB(.82 + n2 * .05, .7 + n2 * .05, .52 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, dc < LV.flatR + 6 ? .3 : .65); }
    if (LV.pal === 'anan' && slope > .12) { t.setRGB(.42 + n2 * .08, .37 + n2 * .06, .32 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .12) * 3, 0, .85)); }
    if (LV.pal === 'dhamar') { t.setRGB(.6 + n2 * .05, .55 + n2 * .05, .46 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, .55); // grey-brown soil of the high plateau
      if (dc > LV.flatR + 20 && y > village.y + 1.5) { t.setRGB(.11 + n2 * .05, .1 + n2 * .04, .1 + n2 * .03, THREE.SRGBColorSpace); c.lerp(t, clamp((y - village.y - 1.5) / 5, 0, .95)); } } // black basalt and cinder of the volcanic cones
    if (LV.pal === 'socotra') { t.setRGB(.6 + n2 * .06, .58 + n2 * .05, .52 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, .6);
      if (slope > .08) { t.setRGB(.74 + n2 * .1, .73 + n2 * .1, .7 + n2 * .08, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .08) * 4, 0, .85)); } // grey-white limestone
      if (y > seaY + 5 && vnoise(x * .025 + 4, z * .025) > .38) { t.setRGB(.46 + n2 * .1, .5 + n2 * .1, .34, THREE.SRGBColorSpace); c.lerp(t, .35); }
      if (n > .55 && slope < .3) { t.setRGB(.42, .5, .3, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .55) * 3, 0, .6)); } }
    if (LV.sea && y < seaY + 2.2) { if (LV.pal === 'socotra') t.setRGB(.97, .95, .9, THREE.SRGBColorSpace); else t.setRGB(.9, .84, .7, THREE.SRGBColorSpace); c.lerp(t, clamp((seaY + 2.2 - y) / 1.2, 0, .95)); } // beach
    if (LV.sea && y < seaY) { const dp = clamp((seaY - y) / 7, 0, 1); t.setRGB(lerp(.55, .05, dp), lerp(.92, .35, dp), lerp(.86, .55, dp), THREE.SRGBColorSpace); c.lerp(t, .9); } // turquoise shallows over white sand, deep blue further out
    const [rd] = segDist(x, z, roadA, roadB);
    if (rd < 4.5) { if (LV.wallR) t.setRGB(.5, .48, .45, THREE.SRGBColorSpace); else t.setRGB(.74, .62, .47, THREE.SRGBColorSpace); c.lerp(t, clamp((4.5 - rd) / 2, 0, .9)); }
    if (later.hasSat) later.satTint(c, rd < 4.5 ? clamp((4.5 - rd) / 2, 0, .9) : 0); // the satellite photo carries the colour
    const wd = wadiAt(x, z); if (wd > .15 && (!LV.sea || y > seaY + 1)) { const k2 = clamp((wd - .15) * 1.3, 0, .75) * (.7 + n2 * .6); c.r *= 1 + .5 * k2; c.g *= 1 + .47 * k2; c.b *= 1 + .42 * k2; } // pale washed gravel in the wadi beds
    const op = openness(H, N, k % N, k / N | 0); col.set([c.r * op, c.g * op, c.b * op], k * 3); // shade pooled in the gullies
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, normalMap: groundNor, normalScale: new THREE.Vector2(.9, .9), roughness: .97 });
  if (later.hasSat) later.satMaterial(mat);
  pieces(geo, N, mat, scene);
  if (LV.sea) {
    if (shore) { ground.uniforms.shoreY.value = seaY; scene.add(seaWater(shore, seaY)); return; }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: LV.pal === "aden" ? 0x2aa7bd : 0x27c0cf, emissive: 0x0b5a6a, emissiveIntensity: .55, roughness: .22, metalness: 0, transparent: true, opacity: .72, depthWrite: false }));
    w.rotation.x = -PI / 2; w.position.y = seaY; w.receiveShadow = true; scene.add(w);
  }
}

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  (parent || scene).add(m); return m;
}
function addSolid(x, z, hw, hd, y0, y1) { const s = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0, y1 }; solids.push(s); return s; }

const houses = [], crenels = [];
function texBox(w, h, d, side, top, x, y, z, tw, th, parent) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  for (const f of [0, 1, 4, 5]) { const span = (f < 2 ? d : w) / tw; for (let v = 0; v < 4; v++) { const k = f * 4 + v; uv.setXY(k, uv.getX(k) * span, uv.getY(k) * h / th); } }
  const m = new THREE.Mesh(geo, [side, side, top, top, side, side]);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m;
}
// white parapet band + stepped merlons (shurrafat) along the roof edge
function crown(x, z, w, d, y) {
  box(w + .24, .28, d + .24, whiteMat, x, y + .14, z);
  const n = (L, f) => { const c = Math.max(2, Math.round(L / .85)); for (let i = 0; i <= c; i++) f(-L / 2 + L * i / c, i === 0 || i === c); };
  n(w, (o, corner) => { for (const sz of [-1, 1]) crenels.push([x + o, y + .28, z + sz * d / 2, 0, corner]); });
  n(d, (o, corner) => { if (!corner) for (const sx of [-1, 1]) crenels.push([x + sx * w / 2, y + .28, z + o, 1, false]); });
}

export { drape, N, SIZE, H, HS, PLAY, castle, seaY, village, startPos, roadA, roadB, hRaw, hAt, gx, segDist, hash, vnoise, prepareTerrain, setShore, seaDist, solids, buildTerrain, box, addSolid, houses, crenels, texBox, crown };
