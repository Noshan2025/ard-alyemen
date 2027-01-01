// src/levels/fieldlook.js — Marib's ground: the garden of Freedom square (lawn, stone paths, clipped hedges, benches) and the farm fields
// of the oasis (ploughed earth and rows of green crop, each inside its low earth bund)
import * as THREE from 'three';
import { PI, isTouch, scene, SET } from '../core.js';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { PLAY, hAt, houses, roadA, roadB, segDist, solids, vnoise } from './terrain.js';
import { inStreet } from './streets.js';
import { blade, leafCanvas, leafMat, shrub, shrubMat } from './treelook.js';
const LITE = isTouch || SET.lite, UP = new THREE.Vector3(0, 1, 0);
let _s = 77; const R = () => { _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ _s >>> 15, 1 | _s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rr = (a, b) => a + R() * (b - a);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- surfaces: a height picture painted per texel gives both the colour and the relief, repeating without a seam ----
function surface(n, f) {
  const H = new Float32Array(n * n), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), c = [0, 0, 0];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; H[i] = f(x / n, y / n, c); for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.max(0, Math.min(255, c[k])); col[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x], l = 1 / Math.hypot(dx, dy, 1); nor[i * 4] = 127.5 - dx * l * 127; nor[i * 4 + 1] = 127.5 - dy * l * 127; nor[i * 4 + 2] = 127.5 + l * 127; nor[i * 4 + 3] = 255; }
  return [col, nor].map((d, k) => { const t = new THREE.DataTexture(d, n, n); if (!k) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; });
}
const grid = (() => { const g = new Float32Array(65536); for (let i = 0; i < g.length; i++) g[i] = R(); return g; })();
const wrapNoise = (u, v, m, o = 0) => { const x = u * m, y = v * m, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p, r) => grid[((r % m + m) % m * m + (p % m + m) % m + o * 977) & 65535]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
// dry turned earth: five soft furrows across 4 m, broken by clods
const soilTex = () => surface(LITE ? 256 : 512, (u, v, c) => { const w = v + (wrapNoise(u, v, 6) - .5) * .05, r = .5 + .5 * Math.cos(w * 5 * PI * 2), cl = wrapNoise(u, v, 40, 1), cs = wrapNoise(u, v, 90, 2), fine = wrapNoise(u, v, 200, 3), h = r * 3 + cl * cl * 5 + cs * 2.2 + fine * .8, k = 92 + r * 20 + (cl - .5) * 26 + (cs - .5) * 22 + (fine - .5) * 18, straw = fine > .93 && cs > .55 ? 34 : 0; c[0] = k * 1.14 + straw; c[1] = k + straw; c[2] = k * .82 + straw * .6; return h; });
// a thirsty lawn: short blades, yellow in places, earth showing through
const lawnTex = () => surface(LITE ? 256 : 512, (u, v, c) => { const big = wrapNoise(u, v, 5, 4), mid = wrapNoise(u, v, 24, 5), bl = wrapNoise(u * 1, v, 170, 6), bl2 = wrapNoise(u, v, 110, 7), dry = smooth(.55, .9, big * .6 + mid * .5), bare = smooth(.78, .9, mid * .75 + big * .35), k = 50 + bl * 44 + bl2 * 30; c[0] = (k * (.82 + dry * .42)) * (1 - bare) + (k + 50) * bare; c[1] = (k * (1.02 + dry * .1)) * (1 - bare) + (k + 34) * bare; c[2] = (k * .5) * (1 - bare) + (k + 8) * bare; return bl * 3 + bl2 * 2.4; });
const keep = {}, once = (k, f) => keep[k] ||= f();
const flatMat = (k, tex, o) => once(k, () => { const [map, normalMap] = tex(); return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1, envMapIntensity: .7, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }); });
const soil = () => flatMat('soil', soilTex, { transparent: true, normalScale: new THREE.Vector2(.55, .55) }), lawn = () => flatMat('lawn', lawnTex, {});
const photo = (f, srgb) => { const t = new THREE.TextureLoader().load('models/env/ph/' + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const paving = () => once('pave', () => new THREE.MeshStandardMaterial({ map: photo('pave_d.jpg', true), normalMap: photo('pave_n.jpg'), color: new THREE.Color(1.78, 1.74, 1.62), roughness: .95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
const stone = () => once('stone', () => new THREE.MeshStandardMaterial({ map: photo('stone_d.jpg', true), normalMap: photo('stone_n.jpg'), color: new THREE.Color(1.5, 1.55, 1.6), roughness: .95 }));

const add = (m, cast) => { m.castShadow = !!cast; m.receiveShadow = true; m.userData.dyn = true; scene.add(m); return m; };
// a sheet laid on the ground: local columns xs by rows zs, turned by ang about (x, z). put(lx, lz) → [height above ground, r, g, b, alpha]
function sheet(x, z, ang, xs, zs, tile, put, alpha) {
  const c = Math.cos(ang), s = Math.sin(ang), pos = [], uv = [], col = [], idx = [], w = xs.length;
  for (const lz of zs) for (const lx of xs) { const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c, [h, r, g, b, a] = put(lx, lz, wx, wz); pos.push(wx, hAt(wx, wz) + h, wz); uv.push(lx / tile, lz / tile); col.push(r, g, b); if (alpha) col.push(a); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, alpha ? 4 : 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const steps = (a, b, d) => { const n = Math.max(1, Math.ceil((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };

// ---- fields ----
const fields = [], clash = (x, z, w, d, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang), r = Math.hypot(w, d) / 2 + 2; if (Math.abs(x) > PLAY - 4 || Math.abs(z) > PLAY - 4) return true;
  if (fields.some(f => Math.hypot(f.x - x, f.z - z) < (Math.max(f.w, f.d) + Math.max(w, d)) * .56 + 2)) return true;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const lx = i / 4 * (w / 2 + 1.5), lz = j / 4 * (d / 2 + 1.5), X = x + lx * c + lz * s, Z = z - lx * s + lz * c; if (segDist(X, Z, roadA, roadB)[0] < 9 || inStreet(X, Z, 3)) return true; if (i < 4 && Math.abs(hAt(X + 2, Z) - hAt(X, Z)) > 1.1) return true; }
  const hit = (x0, x1, z0, z1) => { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); if (Math.hypot(dx, dz) > r) return false; const mx = (x0 + x1) / 2 - x, mz = (z0 + z1) / 2 - z, e = Math.hypot(x1 - x0, z1 - z0) / 2 + 1; return Math.abs(mx * c - mz * s) < w / 2 + e && Math.abs(mx * s + mz * c) < d / 2 + e; };
  return houses.some(h => hit(h.x - h.w / 2, h.x + h.w / 2, h.z - h.d / 2, h.z + h.d / 2)) || solids.some(o => hit(o.x0, o.x1, o.z0, o.z1));
};
// ask for a field near (x, z), within reach of the point (cx, cz): it moves to free ground if a house, road or another field is there
function addField(x, z, w, d, ang, kind, cx, cz, once) { for (let t = 0; t < (once ? 1 : 60); t++) { if (!clash(x, z, w, d, ang)) { fields.push({ x, z, w, d, ang, kind }); return true; } const a = rr(0, PI * 2), r = rr(48, 96); x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; if (t === 30) { w *= .75; d *= .75; } } return false; }
// sorghum: upright blades along a strip that repeats
const cropTex = () => leafCanvas(512, 256, (g, w) => { g.lineWidth = 3; for (let l = 0; l < 3; l++) for (let k = 0; k < 44; k++) { const x = (k + R()) / 44 * w, n = 4 + R() * 3 | 0, top = rr(60, 130), c = `hsl(${rr(74, 96) | 0},${rr(24, 38) | 0}%,${18 + l * 7 + rr(-2, 7) | 0}%)`;
  for (const o of [-w, 0, w]) { if (x + o < -90 || x + o > w + 90) continue; g.strokeStyle = c; g.beginPath(); g.moveTo(x + o, 256); g.lineTo(x + o, top + 30); g.stroke(); }
  for (let q = 0; q < n; q++) { const sd = R() < .5 ? -1 : 1, y = rr(top + 20, 225), a = -PI / 2 + sd * rr(.35, 1.05), L = rr(50, 90), W = rr(5, 8); for (const o of [-w, 0, w]) if (x + o > -90 && x + o < w + 90) blade(g, x + o, y, a, L, W, c); } } });
function plantFields() {
  if (!fields.length) return; const beds = [], rows = [], e = [0, .45, .85, 1.15, 1.6];
  fields.forEach((f, fi) => {
    const W = f.w / 2 + 1.6, D = f.d / 2 + 1.6, st = LITE ? 2.4 : 1.4, axis = L => [...e.map(v => -L + v), ...steps(-L + 1.6, L - 1.6, st).slice(1, -1), ...e.map(v => L - v).reverse()], green = f.kind === 0, tone = rr(.9, 1.08);
    beds.push(sheet(f.x, f.z, f.ang, axis(W), axis(D), 4, (lx, lz, X, Z) => { const q = Math.min(W - Math.abs(lx), D - Math.abs(lz)), bund = smooth(0, .85, q) * (1 - smooth(1.1, 1.65, q)), n = .84 + vnoise(X * .16 + fi, Z * .16) * .3, k = tone * n * (green ? .74 : 1) * (1 + bund * .22); return [.05 + bund * .24, k, k, k * .98, smooth(0, .5, q)]; }, true)); // the bund fades out into the sand
    if (!green) return; const c = Math.cos(f.ang), s = Math.sin(f.ang), len = LITE ? 2 : 1, gap = LITE ? 1.8 : 1;
    for (let lz = -f.d / 2 + .8; lz < f.d / 2 - .5; lz += gap) for (let lx = -f.w / 2 + 1.3; lx < f.w / 2 - 1; lx += len) { const X = f.x + lx * c + lz * s, Z = f.z - lx * s + lz * c, n = vnoise(X * .13 + 3, Z * .13 + fi * 5) * .75 + vnoise(X * .6, Z * .6 + fi) * .25, e = Math.min(f.w / 2 - Math.abs(lx), f.d / 2 - Math.abs(lz)), k = smooth(.2, .55, n + rr(-.07, .07)) * (.55 + .45 * smooth(.4, 2.5, e)); if (k < .12 || R() < .05) continue; rows.push([X + rr(-.08, .08), hAt(X, Z), Z + rr(-.08, .08), f.ang + rr(-.06, .06), .3 + k * .85 + rr(-.08, .1), c * len, -s * len]); }
  });
  add(new THREE.Mesh(mergeGeometries(beds), soil())).renderOrder = 1;
  if (!rows.length) return;
  // a piece of row: two leaning sheets and a flat one, so it has body from the side and from above
  const g = mergeGeometries([[.2, .1], [-.2, -.1]].map(([t, o]) => { const p = new THREE.PlaneGeometry(LITE ? 2.1 : 1.15, .8); p.translate(0, .38, 0); p.rotateX(t); p.translate(0, 0, o); return p; }).concat((() => { const p = new THREE.PlaneGeometry(LITE ? 2.1 : 1.15, .34); p.rotateX(-PI / 2); p.translate(0, .3, 0); return p; })()));
  { const P = g.attributes.position, col = [], N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const k = .5 + Math.min(1, Math.max(0, P.getY(i) / .7)) * .62; col.push(k, k, k); N.setXYZ(i, 0, 1, 0); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const map = cropTex(); map.flipY = false; map.wrapS = THREE.RepeatWrapping; { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, LITE ? u.getX(i) : u.getX(i) * .55, 1 - u.getY(i)); }
  const mat = leafMat(map, [512, 256], { sat: .62, wind: LITE ? 0 : .012 }), im = new THREE.InstancedMesh(g, mat, rows.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
  const tl = new THREE.Quaternion(), ax = new THREE.Vector3();
  rows.forEach(([x, y, z, a, k, dx, dz], i) => { const dh = (hAt(x + dx / 2, z + dz / 2) - hAt(x - dx / 2, z - dz / 2)) / 2; q.setFromAxisAngle(UP, a + (i & 1 ? PI : 0)); tl.setFromAxisAngle(ax.set(0, 0, 1), Math.atan(dh) * (i & 1 ? -1 : 1)); im.setMatrixAt(i, m.compose(p.set(x, y, z), q.multiply(tl), sc.set(1, k, .55 + k * .45))); im.setColorAt(i, tint.setHSL(.11 + k * .1, .34 - k * .12, .68 + R() * .2)); });
  im.userData.dyn = true; im.receiveShadow = true; scene.add(im);
}

// ---- Freedom square: lawn in four beds, a paved cross and ring around the flag, clipped hedges, benches ----
function garden(fx, fz, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), at = (lx, lz) => [fx + lx * c + lz * s, fz - lx * s + lz * c], W = 11, D = 8, P = 1.25, ring = 3.3, box = (g, lx, ly, lz, turn = 0) => { const [x, z] = at(lx, lz); g.rotateY(ang + turn); g.translate(x, hAt(x, z) + ly, z); return g; };
  add(new THREE.Mesh(sheet(fx, fz, ang, steps(-W, W, .8), steps(-D, D, .8), 2.6, (lx, lz, X, Z) => { const e = Math.min(W - Math.abs(lx), D - Math.abs(lz)), k = .8 + vnoise(X * .35, Z * .35) * .4, worn = 1 - smooth(.1, 1, Math.min(e, Math.abs(Math.abs(lx) - P), Math.abs(Math.abs(lz) - P))); return [.07, k * (1 + worn * .35), k * (1 + worn * .12), k]; }), lawn()));
  const pv = []; for (const [x0, x1, z0, z1] of [[-W - .6, W + .6, -P, P], [-P, P, -D - .6, -P], [-P, P, P, D + .6]]) pv.push(sheet(fx, fz, ang, steps(x0, x1, .8), steps(z0, z1, .8), 1.8, () => [.1, 1, 1, 1]));
  { const g = new THREE.RingGeometry(.2, ring, 40, 5); g.rotateX(-PI / 2); const p = g.attributes.position, u = g.attributes.uv, col = []; for (let i = 0; i < p.count; i++) { const lx = p.getX(i), lz = p.getZ(i), [x, z] = at(lx, lz); p.setXYZ(i, x, hAt(x, z) + .115, z); u.setXY(i, lx / 1.8, lz / 1.8); col.push(1, 1, 1); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); pv.push(g); }
  add(new THREE.Mesh(mergeGeometries(pv), paving()));
  // kerb stones round the beds and the ring, the plinth of the flag pole, benches
  const st = [], block = (w, h, d, lx, ly, lz, t) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)) > .5, ay = Math.abs(n.getY(i)) > .5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / 2, (ay ? p.getZ(i) : p.getY(i)) / 2); } st.push(box(g, lx, ly, lz, t)); };
  const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .9), t = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const k = (i + .5) / n; block(L / n - .03, .26, .16, x0 + (x1 - x0) * k, .07, z0 + (z1 - z0) * k, t); } };
  for (const a of [-1, 1]) for (const b of [-1, 1]) { line(a * P, b * D, a * W, b * D); line(a * W, b * P, a * W, b * D); line(a * P, b * (ring * .93), a * P, b * D); line(a * (ring * .93), b * P, a * W, b * P); }
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * PI * 2, x = Math.cos(a) * ring, z = Math.sin(a) * ring; if (Math.min(Math.abs(x), Math.abs(z)) > P + .1) block(.8, .26, .16, x, .07, z, -a - PI / 2); }
  for (const [r, h, y] of [[1.25, .3, .2], [.85, .35, .5]]) { const g = new THREE.CylinderGeometry(r, r, h, 8); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 3, u.getY(i) * h * .6); st.push(box(g, 0, y, 0)); }
  for (const a of [.785, 2.356, 3.927, 5.498]) { const x = Math.cos(a) * 2.75, z = Math.sin(a) * 2.75, t = -a - PI / 2; block(1.5, .1, .45, x, .52, z, t); for (const o of [-.55, .55]) block(.14, .42, .4, x - Math.sin(a) * o, .28, z + Math.cos(a) * o, t); }
  add(new THREE.Mesh(mergeGeometries(st), stone()), true);
  // hedges along the edge, open where the paths leave; grass tufts on the lawn
  const H = [], run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / (LITE ? .62 : .45)); for (let i = 0; i <= n; i++) H.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, rr(.62, .72), rr(.62, .7)]); };
  for (const a of [-1, 1]) for (const b of [-1, 1]) { run(a * (P + .8), b * (D - .55), a * (W - .55), b * (D - .55)); run(a * (W - .55), b * (P + .8), a * (W - .55), b * (D - 1)); }
  const mat = shrubMat(), im = new THREE.InstancedMesh(shrub(), mat, H.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: .4 });
  H.forEach(([lx, lz, k, h], i) => { const [x, z] = at(lx, lz); im.setMatrixAt(i, m.compose(p.set(x, hAt(x, z), z), q.setFromAxisAngle(UP, rr(0, 6.3)), sc.set(k, h, k))); });
  im.castShadow = im.receiveShadow = true; im.userData.dyn = true; scene.add(im);
  if (!LITE) { const tuft = leafCanvas(128, 64, g => { for (let k = 0; k < 70; k++) blade(g, rr(14, 114), 64, -PI / 2 + rr(-.5, .5), rr(22, 56), rr(2.5, 4), `hsl(${rr(62, 92) | 0},${rr(24, 38) | 0}%,${rr(26, 46) | 0}%)`); }), g = mergeGeometries([0, 1.05, 2.1].map(a => { const b = new THREE.PlaneGeometry(.5, .2); b.translate(0, .09, 0); b.rotateY(a); return b; })), u = g.attributes.uv, n = g.attributes.normal, col = []; for (let i = 0; i < u.count; i++) { const k = u.getY(i) > .5 ? 1 : .7; col.push(k, k, k); u.setY(i, 1 - u.getY(i)); n.setXYZ(i, 0, 1, 0); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const gm = new THREE.InstancedMesh(g, leafMat(tuft, [128, 64], { sat: .9, wind: .02 }), 900); let i = 0; for (let t = 0; t < 4000 && i < 900; t++) { const lx = rr(-W + .2, W - .2), lz = rr(-D + .2, D - .2); if (Math.abs(lx) < P + .2 || Math.abs(lz) < P + .2 || Math.hypot(lx, lz) < ring + .2) continue; const [x, z] = at(lx, lz), k = rr(.6, 1.15); gm.setMatrixAt(i++, m.compose(p.set(x, hAt(x, z) + .06, z), q.setFromAxisAngle(UP, rr(0, 6.3)), sc.set(k, k, k))); } gm.count = i; gm.receiveShadow = true; gm.userData.dyn = true; scene.add(gm); }
  return at;
}
export { addField, fields, garden, plantFields };
