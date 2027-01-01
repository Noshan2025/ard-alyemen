// src/levels/treelook.js — how the trees look: umbrella acacias, date palms, dragon's blood trees, clipped ficus, cypresses, desert roses
// and shrubs. Every kind has a detailed form for the nearest trees and a light one for the rest; both are instanced (one draw call each).
import * as THREE from 'three';
import { LV, PI, camera, isTouch, scene, SET, sun } from '../core.js';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
const LITE = isTouch || SET.lite, SOFT = LV.id === 'sanaa', V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
// its own random numbers, so the shapes are the same every time and the layout of the map is not disturbed
let _s = 1; const R = () => { _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ _s >>> 15, 1 | _s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + R() * (b - a), seed = n => { _s = n; };

// ---- leaf textures, drawn once. Clear pixels keep the colour of the leaves, so edges stay clean from far away ----
function leafCanvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; draw(g, w, h);
  const d = g.getImageData(0, 0, w, h).data, cols = Math.max(1, w / 128 | 0), cw = w / cols;
  for (let q = 0; q < cols; q++) { // average per strip: green and dry leaves share one picture
    let r = 0, gg = 0, b = 0, n = 1; for (let y = 0; y < h; y += 2) for (let x = q * cw; x < (q + 1) * cw; x += 2) { const i = (y * w + x) * 4; if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } }
    for (let y = 0; y < h; y++) for (let x = q * cw; x < (q + 1) * cw; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 90) { d[i] = r / n; d[i + 1] = gg / n; d[i + 2] = b / n; } }
  }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const hsl = (h, s, l) => `hsl(${h | 0},${s | 0}%,${l | 0}%)`, lazy = f => { let t; return () => t ||= f(); };
// a blade: a tapered leaf from (x,y) along angle a
function blade(g, x, y, a, len, w, col) { const c = Math.cos(a), s = Math.sin(a), nx = -s * w / 2, ny = c * w / 2; g.fillStyle = col; g.beginPath(); g.moveTo(x - nx * .5, y - ny * .5); g.quadraticCurveTo(x + c * len * .4 - nx * 1.5, y + s * len * .4 - ny * 1.5, x + c * len, y + s * len); g.quadraticCurveTo(x + c * len * .4 + nx * 1.5, y + s * len * .4 + ny * 1.5, x + nx * .5, y + ny * .5); g.fill(); }
// date palm: a green frond on the left half, a dry one on the right; the stalk starts at the top edge (v = 0)
const frondTex = lazy(() => leafCanvas(256, 512, (g, w, h) => { seed(5);
  for (const dry of [0, 1]) { const cx = 64 + dry * 128;
    for (let i = 0; i < 118; i++) { const t = i / 118, y = 26 + t * 462, L = 60 * Math.pow(Math.sin(Math.min(1, t * 1.15 + .1) * PI * .86 + .12), .55) * rr(.86, 1);
      if (dry && R() < .25) continue;
      for (const sd of [-1, 1]) blade(g, cx, y, PI / 2 - sd * (1.02 - t * .55 + rr(-.09, .09)), Math.max(14, Math.min(L, 62 / Math.sin(1.02 - t * .55 + .1))), rr(4.2, 6), dry ? hsl(rr(32, 40), rr(28, 40), rr(36, 52)) : hsl(rr(74, 92), rr(20, 32), rr(27, 42))); }
    g.strokeStyle = dry ? '#8d7350' : '#8f8d52'; for (let y = 0; y < 490; y += 6) { g.lineWidth = 6.5 * (1 - y / 560); g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y + 6); g.stroke(); } }
}));
// acacia: thin twigs carrying rows of tiny leaflets
const sprayTex = lazy(() => leafCanvas(512, 512, (g, w, h) => { seed(9);
  for (let layer = 0; layer < 3; layer++) for (let k = 0; k < 22; k++) {
    const a0 = k / 22 * PI * 2 + rr(-.2, .2), r0 = rr(0, 90), len = rr(110, 235 - r0 * .5); let x = 256 + Math.cos(a0) * r0, y = 256 + Math.sin(a0) * r0, a = a0;
    const pts = []; for (let i = 0; i < 12; i++) { pts.push([x, y, a]); x += Math.cos(a) * len / 12; y += Math.sin(a) * len / 12; a += rr(-.16, .16); }
    g.strokeStyle = hsl(30, 18, 26 + layer * 5); g.lineWidth = 2.4; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    pts.forEach(([px, py, pa], i) => { for (const sd of [-1, 1]) { const b = pa + sd * rr(.7, 1.2), L = rr(24, 40), cx = Math.cos(b), cy = Math.sin(b), c = hsl(rr(68, 92), rr(22, 36), 20 + layer * 8 + rr(-4, 8));
      if (Math.hypot(px + cx * L - 256, py + cy * L - 256) > 250) continue;
      for (let q = 3; q < L; q += 4.2) for (const s2 of [-1, 1]) { const e = b + s2 * 1.15; blade(g, px + cx * q, py + cy * q, e, 8.5 * (1 - q / L * .45), 4.2, c); } } });
  }
}));
// dragon's blood tree: a rosette of stiff sword leaves
const rosetteTex = lazy(() => leafCanvas(256, 256, (g) => { seed(3); for (let l = 0; l < 3; l++) for (let k = 0; k < 40; k++) blade(g, 128, 128, k / 40 * PI * 2 + rr(-.1, .1), rr(84, 124) - l * 20, rr(8, 11), hsl(rr(84, 108), rr(18, 32), 17 + l * 8 + rr(-3, 7))); }));
// cypress: a plume of fine upright scales
const plumeTex = lazy(() => leafCanvas(128, 256, (g, w, h) => { seed(4); for (let k = 0; k < 620; k++) { const t = Math.pow(R(), .8), y = 14 + t * 205, W = 52 * Math.pow(Math.sin(Math.min(1, t * .9 + .08) * PI * .8), .7), x = 64 + rr(-W, W); blade(g, x, y + 22, -PI / 2 + (x - 64) / 64 * .6 + rr(-.3, .3), rr(14, 26), rr(3.5, 5.5), hsl(rr(82, 112), rr(20, 32), 13 + k / 620 * 15 + rr(-3, 6))); } }));
// desert rose: pink flowers among a few green leaves
const roseTex = lazy(() => leafCanvas(256, 256, (g) => { seed(8); for (let k = 0; k < 46; k++) { const a = rr(0, 6.3), r = rr(0, 60); blade(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + rr(-.5, .5), rr(36, 60), 13, hsl(rr(84, 104), rr(26, 40), rr(24, 40))); }
  for (let k = 0; k < 15; k++) { const a = rr(0, 6.3), r = 92 * Math.sqrt(R()), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = rr(62, 76); for (let p = 0; p < 5; p++) { const b = a + p * PI * .4; g.fillStyle = hsl(rr(336, 346), rr(52, 66), l); g.beginPath(); g.ellipse(x + Math.cos(b) * 11, y + Math.sin(b) * 11, 11, 7, b, 0, 7); g.fill(); } g.fillStyle = '#f0dcc0'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }));
// trunks: the palm's woven stubs of old fronds
const palmBark = lazy(() => { seed(6); const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#665849'; g.fillRect(0, 0, 128, 128);
  for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) { const x = i * 32 + (j & 1) * 16, y = j * 32, l = rr(40, 54); for (const ox of [0]) { g.fillStyle = hsl(rr(28, 36), 16, l); g.beginPath(); g.moveTo(x + ox, y + 30); g.lineTo(x + 16, y + 3); g.lineTo(x + 32, y + 30); g.lineTo(x + 16, y + 40); g.fill(); g.strokeStyle = 'rgba(30,22,15,.45)'; g.lineWidth = 1; for (let q = 0; q < 5; q++) { const X = x + 8 + q * 4; g.beginPath(); g.moveTo(X, y + 34); g.lineTo(x + 12 + q * 2, y + 12); g.stroke(); } g.fillStyle = 'rgba(235,215,185,.35)'; g.fillRect(x + 11, y + 4, 10, 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
const load = new THREE.TextureLoader(), barkTex = lazy(() => { const t = load.load('assets/trees/bark.webp'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 4; return t; }), broadTex = lazy(() => { const t = load.load('assets/trees/leafcluster.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });

// ---- materials ----
const sway = { value: 0 };
// leaves: lit from both sides alike, glowing a little against the sun, as full from far as from near, moving in the wind
function leafMat(map, size, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .42, vertexColors: true, roughness: .82, side: THREE.DoubleSide, envMapIntensity: .8 }), sat = o.sat ?? 1, wind = o.wind || 0;
  m.onBeforeCompile = s => { s.uniforms.uSway = sway;
    if (wind) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 wp=instanceMatrix[3].xyz; float w=uSway*1.5+wp.x*.3+wp.z*.2, r=length(transformed.xz); transformed.x+=sin(w+transformed.y*.6)*r*${(wind * .5).toFixed(3)}; transformed.y+=sin(w*1.7+transformed.x*1.3+transformed.z*1.1)*r*${wind.toFixed(3)}; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `{ vec2 d=vMapUv*vec2(${size[0]}.,${size[1]}.); float l=.5*log2(max(dot(dFdx(d),dFdx(d)),dot(dFdy(d),dFdy(d)))); diffuseColor.a*=1.+clamp(l,0.,5.)*.3; }
  ${sat !== 1 ? `diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${sat.toFixed(2)})*vec3(1.16,1.,.86);` : ''}
  #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*pow(saturate(dot(-normalize(vViewPosition),directionalLights[0].direction)),4.)*.1;
  #endif
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*${SOFT ? '.06' : '.16'};`); };
  m.customProgramCacheKey = () => 'leaf' + size + sat + wind; return m;
}
const depthMat = m => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .35, side: THREE.DoubleSide });
// wood: weathered grey (the sunset grade turns plain brown to red), dusty at the foot
function woodMat(map, color, near) {
  const m = new THREE.MeshStandardMaterial({ map, color, vertexColors: true, roughness: 1, ...(near && !LITE ? { bumpMap: map, bumpScale: 2.2 } : {}) });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${SOFT ? '.6' : '.35'})*${SOFT ? '1.05' : '1.35'};`); };
  m.customProgramCacheKey = () => 'wood'; return m;
}

// ---- geometry ----
// leaf cards gathered into one mesh: centre, two half-axes, normal, shade, and the part of the picture to use
function Cards() {
  const pos = [], nor = [], uv = [], col = [], idx = []; const q = new THREE.Quaternion(), e = new THREE.Euler();
  const C = { strip(rows, shade, u0 = 0, u1 = 1) { // rows of [left, middle, right] points: a folded frond
      const b = pos.length / 3; rows.forEach(({ p, n, v }, i) => { p.forEach((a, k) => { pos.push(a.x, a.y, a.z); nor.push(n.x, n.y, n.z); uv.push(u0 + (u1 - u0) * k / (p.length - 1), v); const s = Array.isArray(shade) ? shade[i] : shade; col.push(s, s, s); }); });
      const w = rows[0].p.length; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < w - 1; k++) { const a = b + i * w + k; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } },
    card(c, u, v, n, sh, r = [0, 0, 1, 1]) { const b = pos.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c.x + u.x * i + v.x * j, c.y + u.y * i + v.y * j, c.z + u.z * i + v.z * j); nor.push(n.x, n.y, n.z); uv.push(i < 0 ? r[0] : r[2], j < 0 ? r[1] : r[3]); const s = typeof sh === 'number' ? sh : sh[j < 0 ? 0 : 1]; col.push(s, s, s); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); },
    turned(c, ex, ey, ez, hw, hh, n, sh, r) { q.setFromEuler(e.set(ex, ey, ez, 'YXZ')); C.card(c, V(hw, 0, 0).applyQuaternion(q), V(0, hh, 0).applyQuaternion(q), n, sh, r); },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; } };
  return C;
}
// a limb: a bent, tapering tube through the given points [point, radius]
function limb(out, pts, sides, tint = [1, 1, 1], bark = .9) {
  const pos = [], nor = [], uv = [], col = [], idx = [], d = V(), a = V(), b = V(), ref = V(.31, .1, .94); let L = 0;
  pts.forEach(([p, r], i) => { const o = pts[Math.min(i + 1, pts.length - 1)][0], m = pts[Math.max(i - 1, 0)][0]; d.subVectors(o, m).normalize(); a.crossVectors(d, Math.abs(d.dot(ref)) > .93 ? V(1, 0, 0) : ref).normalize(); b.crossVectors(d, a).normalize(); if (i) L += p.distanceTo(pts[i - 1][0]);
    for (let k = 0; k <= sides; k++) { const t = k / sides * PI * 2, c = Math.cos(t), s = Math.sin(t), n = V(a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(k / sides * Math.max(1, Math.round(pts[0][1] * 6)), L * bark); col.push(...tint); } });
  const w = sides + 1; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const q = i * w + k; idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); out.push(g);
}
const bend = (a, b, k, r0, r1, n = 3) => { const o = []; const m = a.clone().lerp(b, .5).add(V(rr(-k, k), rr(0, k), rr(-k, k))); for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t); o.push([p, r0 + (r1 - r0) * t]); } return o; };
const join = a => mergeGeometries(a);

// ---- kinds. Trunk in metres from the ground, crown around its own centre (height ch of the tree) ----
// umbrella acacia: stems forking low, limbs fanning out to a wide, flat, layered top
function acacia(near) {
  const W = [], C = Cards(), top = (x, z) => .55 - (x * x + z * z) * .075; seed(21);
  const pads = [[0, 0]]; for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + rr(-.25, .25), r = rr(1.35, 1.7); pads.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let k = 0; k < 9; k++) { const a = k / 9 * PI * 2 + rr(-.2, .2), r = rr(2.5, 3); pads.push([Math.cos(a) * r, Math.sin(a) * r]); }
  pads.forEach(p => { p[2] = top(p[0], p[1]) + rr(-.28, .2); });
  limb(W, [[V(0, -.35, 0), .34], [V(.03, .15, .02), .22], [V(.08, .9, -.05), .17], [V(.05, 1.5, .03), .16]], near ? 8 : 5);
  const forks = []; for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + .3, f = V(Math.cos(a) * rr(.95, 1.3), rr(2.85, 3.2), Math.sin(a) * rr(.95, 1.3)); forks.push(f); limb(W, bend(V(.05, 1.3 + k * .05, .03), near ? f : V(f.x * 1.75, 4.25, f.z * 1.75), .18, .115, near ? .06 : .03, near ? 4 : 2), near ? 6 : 3); }
  if (near) pads.forEach((p, i) => { const e = V(p[0], 4.3 + p[2] - .12, p[1]), f = forks.slice().sort((a, b) => a.distanceTo(e) - b.distanceTo(e))[0]; limb(W, bend(f, e, .16, .05, .016, 3), 4); for (let q = 0; q < 2; q++) { const m = f.clone().lerp(e, rr(.35, .6)); limb(W, bend(m, e.clone().add(V(rr(-.6, .6), rr(-.05, .1), rr(-.6, .6))), .1, .024, .009, 2), 3); } });
  for (const [x, z, y] of pads) { const r = Math.hypot(x, z), n = V(x * .22, 1, z * .22).normalize(), N = near ? 7 : 2;
    for (let k = 0; k < N; k++) { const s = near ? rr(.55, .85) : 1.15, c = V(x + rr(-.5, .5) * (near ? 1.2 : .3), y + rr(-.16, .14), z + rr(-.5, .5) * (near ? 1.2 : .3)), sh = rr(.84, 1.08) + (c.y - y) * .5;
      if (near ? k < 4 : k === 0) C.turned(c, -PI / 2 + rr(-.4, .4), rr(0, 6.3), rr(-.3, .3), s, s, n, sh); // flat sprays make the roof
      else C.turned(c, rr(-.25, .25), rr(0, 6.3), rr(-.12, .12), s * 1.1, s * .36, n, [sh * .62, sh], [0, .33, 1, .67]); } } // upright ones its edge
  return [join(W), C.geo()];
}
// clipped ficus: a dense round head on a few pale stems
function ficus(near) {
  const W = [], C = Cards(); seed(31);
  limb(W, [[V(0, -.35, 0), .3], [V(0, .15, 0), .19], [V(.03, 1, .02), .15], [V(0, 1.75, 0), .16]], near ? 8 : 5);
  for (let k = 0; k < 5; k++) { const a = k * 1.257 + .4; limb(W, bend(V(0, 1.6, 0), V(Math.cos(a) * 1.15, rr(2.7, 3.1), Math.sin(a) * 1.15), .15, .09, .035, near ? 3 : 1), near ? 5 : 3); }
  const N = near ? 210 : 52, g = PI * (3 - Math.sqrt(5)); for (let k = 0; k < N; k++) { const y = 1 - (k + .5) / N * 1.62, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * g, l = 1 + .09 * Math.sin(a * 3 + y * 5) + rr(-.1, .04), d = V(Math.cos(a) * r, y, Math.sin(a) * r), c = V(d.x * 1.95 * l, d.y * 1.15 * l - .05, d.z * 1.95 * l), n = d.clone().add(V(0, .75, 0)).normalize(), s = near ? rr(.36, .52) : rr(.75, .95);
    C.turned(c, -Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)) + rr(-.65, .65), Math.atan2(d.x, d.z) + rr(-.65, .65), rr(0, 6.3), s, s, n, THREE.MathUtils.clamp(.8 + y * .28 + rr(-.1, .12), .42, 1.2)); }
  for (let k = 0; k < (near ? 22 : 8); k++) { const a = rr(0, 6.3), r = rr(0, 1.2); C.turned(V(Math.cos(a) * r, rr(-.45, .3), Math.sin(a) * r), rr(0, 3), rr(0, 3), 0, .75, .75, UP, .34); } // dark inside
  return [join(W), C.geo()];
}
function cypress(near) {
  const W = [], C = Cards(); seed(41); limb(W, [[V(0, -.3, 0), .2], [V(0, .2, 0), .13], [V(0, 1.6, 0), .1]], near ? 7 : 4);
  const N = near ? 250 : 60; for (let k = 0; k < N; k++) { const t = Math.pow((k + .5) / N, 1.15), y = -3.85 + t * 7.5, rad = (.98 * Math.pow(Math.sin(Math.min(1, t * 1.9 + .22) * PI / 2), .8) * Math.pow(1 - t, .62) + .05) * (1 + .1 * Math.sin(k * 1.7)), a = k * 2.4, n = V(Math.cos(a), .55, Math.sin(a)).normalize(), h = near ? rr(.38, .58) : rr(.75, 1), w = near ? rr(.2, .29) : rr(.42, .55);
    C.turned(V(Math.cos(a) * rad * .8, y, Math.sin(a) * rad * .8), rr(-.1, .22), PI / 2 - a + rr(-.9, .9), rr(-.15, .15), w, -h, n, rr(.6, 1.25) * (.8 + t * .28)); }
  for (let k = 0; k < 5; k++) C.turned(V(0, -2.6 + k * 1.15, 0), 0, k * 1.3, 0, .5 - k * .07, 1, UP, .4); return [join(W), C.geo()];
}
// one arching frond: base point, heading, lift angle, length, droop
function frond(C, b, a, lift, len, droop, seg, sh, dry, hw = .46) {
  const dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), rows = []; let p = b.clone(), g = lift;
  for (let i = 0; i <= seg; i++) { const t = i / seg, f = V(dir.x * Math.cos(g), Math.sin(g), dir.z * Math.cos(g)), up = V(-dir.x * Math.sin(g), Math.cos(g), -dir.z * Math.sin(g)), w = hw, fold = .26 * w, n = up.clone().add(V(0, .5, 0)).normalize();
    rows.push({ v: .01 + t * .975, n, p: [p.clone().addScaledVector(side, -w).addScaledVector(up, fold), p.clone(), p.clone().addScaledVector(side, w).addScaledVector(up, fold)] }); p = p.clone().addScaledVector(f, len / seg); g -= droop / seg * (.5 + t); }
  C.strip(rows, rows.map((_, i) => sh * (.62 + .42 * Math.min(1, i / seg * 2.2))), dry ? .5 : 0, dry ? 1 : .5);
}
function palm(near) {
  const W = [], C = Cards(); seed(51); const H = 6.8, rings = near ? 22 : 2, pts = [];
  for (let i = 0; i <= rings; i++) { const t = i / rings, bx = Math.sin(t * 2.2) * .1, r = .2 + .1 * Math.pow(1 - t, 5) + (t > .93 ? .05 : 0); pts.push([V(bx, -.3 + t * (H + .3), 0), r + (near && i % 2 ? .025 : 0)]); }
  limb(W, pts, near ? 9 : 5, [1, 1, 1], 1.9); W[0].attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 1.5; });
  const top = V(.08, -.12, 0), N = near ? 30 : 13; // the newest fronds stand up, the older ones arch over and hang
  for (let k = 0; k < N; k++) { const t = k / (N - 1), a = k * 2.4 + rr(-.15, .15); frond(C, top.clone().add(V(Math.cos(a) * .1, .22 * (1 - t), Math.sin(a) * .1)), a, 1.32 - t * 1.5 + rr(-.1, .1), rr(3, 3.6) * (t < .15 ? .85 : 1), rr(1, 1.35), near ? 6 : 3, rr(.88, 1.1) * (1.06 - t * .24), false, near ? .46 : .6); }
  for (let k = 0, M = near ? 13 : 5; k < M; k++) frond(C, top.clone().add(V(0, -.14, 0)), k * 2.4 + 1, rr(-.75, -.35), rr(1.9, 2.7), rr(.7, 1), near ? 4 : 2, rr(.72, .95), true, near ? .36 : .5); // dry skirt
  if (near) for (let k = 0; k < 5; k++) { const a = k * 1.257 + .5, d = V(Math.cos(a), 0, Math.sin(a)), s = V(0, 6.7, 0), m = V(d.x * .62, 6.72, d.z * .62), e = V(d.x * .78, 6.2, d.z * .78); limb(W, [[s, .025], [m, .02], [e, .015]], 3, [1.5, 1.05, .45]); for (let q = 0; q < 4; q++) { const o = V(rr(-.11, .11), rr(-.1, .1), rr(-.11, .11)); limb(W, [[m, .012], [e.clone().add(o), .045], [e.clone().add(o).add(V(o.x * .4, -.38, o.z * .4)), .05], [e.clone().add(o).add(V(o.x * .4, -.5, o.z * .4)), .01]], 4, [1.5, .72, .2], 9); } } // dates
  return [join(W), C.geo()];
}
// dragon's blood tree: a stout pale trunk that forks again and again under a dense umbrella of sword-leaf rosettes
function dragon(near) {
  const W = [], C = Cards(); seed(61); const roof = (x, z) => 4.05 + 1.0 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 11.2)) , G = [1, 1, 1];
  limb(W, [[V(0, -.35, 0), .46], [V(0, .3, 0), .34], [V(.04, 1.4, 0), .29], [V(0, 2.3, 0), .31]], near ? 9 : 5, G);
  const arms = near ? 7 : 4;
  for (let i = 0; i < arms; i++) { const a = i / arms * PI * 2 + rr(-.15, .15), r = i % 2 ? 1.25 : .85, p = V(Math.cos(a) * r, 3.15 + (i % 2 ? 0 : .2), Math.sin(a) * r); limb(W, bend(V(0, 2.15, 0), p, .08, near ? .17 : .2, .11, near ? 3 : 1), near ? 6 : 3, G);
    if (near) for (let j = 0; j < 3; j++) { const b = a + (j - 1) * .5 + rr(-.1, .1), r2 = rr(1.5, 2.15), q = V(Math.cos(b) * r2, 3.72 + rr(-.05, .12), Math.sin(b) * r2); limb(W, bend(p.clone().add(V(0, -.05, 0)), q, .06, .1, .065, 2), 5, G); for (let m = 0; m < 2; m++) { const c = b + (m - .5) * .42, r3 = r2 + rr(.35, .85), e = V(Math.cos(c) * r3, 0, Math.sin(c) * r3); e.y = roof(e.x, e.z) - .12; limb(W, bend(q, e, .05, .06, .035, 1), 4, G); } }
    else { const r2 = 2.6, e = V(Math.cos(a) * r2, 4.2, Math.sin(a) * r2); limb(W, [[p, .13], [e, .04]], 3, G); } }
  // the crown's centre is at ch = 3.7
  const N = near ? 88 : 20; for (let k = 0; k < N; k++) { const r = 3.12 * Math.sqrt((k + .5) / N), a = k * 2.4, x = Math.cos(a) * r, z = Math.sin(a) * r, y = roof(x, z) - 3.7, n = V(x * .2, 1, z * .2).normalize(), s = near ? rr(.5, .64) : 1.02, sh = rr(.85, 1.12);
    C.turned(V(x, y + .05, z), -PI / 2 + z * .17 + rr(-.15, .15), 0, -x * .17 + rr(-.15, .15), s, s, n, sh);
    if (near || r > 1.9) { const b = near ? rr(0, 3) : -a; C.turned(V(x, y + .12, z), 0, b, 0, s, s * .5, n, [sh * .6, sh], [0, .5, 1, 1]); if (near && r > 2.2) C.turned(V(x, y + .12, z), 0, b + 1.5, 0, s, s * .5, n, [sh * .6, sh], [0, .5, 1, 1]); } }
  { const rows = near ? 4 : 2, sd = near ? 14 : 8; for (let i = 0; i < rows; i++) for (let k = 0; k < sd; k++) { const P = (i, k) => { const r = 3 * (i / rows), a = k / sd * PI * 2; return V(Math.cos(a) * r, roof(Math.cos(a) * r, Math.sin(a) * r) - 3.84, Math.sin(a) * r); }; // a dark lining closes the gaps
      C.strip([{ v: .44, n: UP, p: [P(i, k), P(i, k + 1)] }, { v: .56, n: UP, p: [P(i + 1, k), P(i + 1, k + 1)] }], .42, .44, .56); } }
  return [join(W), C.geo()];
}
// desert rose of Socotra: a swollen bottle of a trunk, a few stubby arms, flowers at their ends
function roses(list) {
  const W = [], C = Cards(); seed(71);
  limb(W, [[V(0, -.25, 0), .6], [V(0, .1, 0), .72], [V(.02, .45, 0), .77], [V(.03, .85, 0), .66], [V(0, 1.25, .03), .42], [V(0, 1.6, 0), .27]], LITE ? 7 : 10, [1, 1, 1], .5);
  for (let k = 0; k < 7; k++) { const a = k * .9, r = rr(.35, .75), e = V(Math.cos(a) * r, rr(2, 2.5), Math.sin(a) * r); limb(W, bend(V(Math.cos(a) * .1, 1.45, Math.sin(a) * .1), e, .1, .13, .06, 2), 5, [1, 1, 1], .5); for (let q = 0; q < 3; q++) C.turned(e.clone().add(V(rr(-.1, .1), rr(0, .1), rr(-.1, .1))), q ? rr(-.4, .4) : -PI / 2, rr(0, 6), 0, .34, .34, UP, rr(.9, 1.1)); }
  const wood = new THREE.InstancedMesh(join(W), woodMat(barkTex(), 0xf0e6da, false), list.length), mat = leafMat(roseTex(), [256, 256]), crown = new THREE.InstancedMesh(C.geo(), mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), p = V();
  list.forEach(([x, y, z, k], i) => { q.setFromAxisAngle(UP, x * 3.1); m.compose(p.set(x, y, z), q, s.set(k, k * (.85 + (z * 7.7 % 1 + 1) % 1 * .35), k)); wood.setMatrixAt(i, m); crown.setMatrixAt(i, m); });
  crown.customDepthMaterial = depthMat(mat); for (const o of [wood, crown]) { o.castShadow = o.receiveShadow = true; scene.add(o); }
}
// qat, coffee and field crops: a low bush of small leafy cards
function shrub() { const C = Cards(); seed(81); for (let k = 0; k < (LITE ? 8 : 13); k++) { const a = k * 2.4, r = .62 * Math.sqrt(k / 13), y = .95 - r * .7 + rr(-.25, .2), s = rr(.42, .62); C.turned(V(Math.cos(a) * r, y, Math.sin(a) * r), rr(-.9, .3), rr(0, 6.3), rr(0, 6.3), s, s, V(Math.cos(a) * r, 1, Math.sin(a) * r).normalize(), .6 + y * .4); } return C.geo(); }
const shrubMat = () => { const m = leafMat(broadTex(), [512, 512], { sat: .55 }); m.color.set(0xe6e2b4); return m; };

const KIND = {
  acacia: { make: acacia, leaf: () => leafMat(sprayTex(), [512, 512], { sat: .8, wind: LITE ? 0 : .006 }), bark: barkTex, wood: 0xb9a78f },
  ficus: { make: ficus, leaf: () => leafMat(broadTex(), [512, 512], { sat: .55, wind: LITE ? 0 : .005 }), bark: barkTex, wood: 0xc4b6a2 },
  cypress: { make: cypress, leaf: () => leafMat(plumeTex(), [128, 256], { sat: .85, wind: LITE ? 0 : .01 }), bark: barkTex, wood: 0xa08c76 },
  palm: { make: palm, leaf: () => leafMat(frondTex(), [256, 512], { sat: .72, wind: LITE ? 0 : .012 }), bark: palmBark, wood: 0xc2b09a },
  dragon: { make: dragon, leaf: () => leafMat(rosetteTex(), [256, 256], { sat: .7 }), bark: barkTex, wood: 0xcdc2b4 }
};
// ---- instances, with the nearest trees swapped for the detailed form ----
const NEAR = LITE ? 8 : 34, DIST = LITE ? 26 : 52, sets = [], ZERO = new THREE.Matrix4().makeScale(0, 0, 0), _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _l = new THREE.Quaternion(), _sc = V(), _p = V(), _ax = V(), WHITE = new THREE.Color(1, 1, 1);
function makeTrees(kind, n) {
  const K = KIND[kind], leaf = K.leaf(), dm = depthMat(leaf), wn = woodMat(K.bark(), K.wood, true), wf = woodMat(K.bark(), K.wood, false), S = { kind, slots: [], list: [] };
  const mk = (near, n) => { const [w, c] = K.make(near), o = [new THREE.InstancedMesh(w, near ? wn : wf, n), new THREE.InstancedMesh(c, leaf, n)]; o[1].customDepthMaterial = dm; o[1].setColorAt(0, WHITE); for (const m of o) { m.castShadow = m.receiveShadow = true; scene.add(m); } return o; };
  [S.trunk, S.crown] = mk(false, n); S.trunk.count = S.crown.count = 0; S.near = mk(true, Math.min(NEAR, n)); for (const m of S.near) { m.frustumCulled = false; for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO); }
  sets.push(S); return S;
}
// put tree t (x, y, z, k size, hs trunk stretch, sh crown size) where it stands, in its light or detailed form
function place(S, t, ch, sh, color) {
  const sp = Math.sin(t.x * 12.9 + t.z * 78.2) * 43758.5, r = sp - Math.floor(sp), r2 = (r * 97.3) % 1, lean = S.kind === 'palm' ? .09 : S.kind === 'cypress' ? .02 : .055, k = t.k, hs = t.hs || 1;
  _q.setFromAxisAngle(UP, t.x * 7.3 % 6.28); _l.setFromAxisAngle(_ax.set(Math.cos(r * 6.28), 0, Math.sin(r * 6.28)), lean * r2).multiply(_q);
  const wx = k * (.93 + r2 * .16), wz = k * (.93 + r * .16), hy = k * (.95 + r * .1);
  _a.compose(_p.set(t.x, t.y, t.z), _l, _sc.set(S.kind === 'palm' ? k : wx, hy * hs, S.kind === 'palm' ? k : wz));
  _p.set(0, ch, 0).applyMatrix4(_a); _b.compose(_p, _l, _sc.set(wx * sh, hy * sh, wz * sh));
  const near = t.slot >= 0, [w, c] = S.near; S.trunk.setMatrixAt(t.i, near ? ZERO : _a); S.crown.setMatrixAt(t.i, near ? ZERO : _b); S.crown.setColorAt(t.i, color);
  if (near) { w.setMatrixAt(t.slot, _a); c.setMatrixAt(t.slot, _b); c.setColorAt(t.slot, color); w.instanceMatrix.needsUpdate = c.instanceMatrix.needsUpdate = c.instanceColor.needsUpdate = true; }
  S.trunk.instanceMatrix.needsUpdate = S.crown.instanceMatrix.needsUpdate = S.crown.instanceColor.needsUpdate = true;
}
let tick = 0; const _f = V();
// a few times a second: who is close (or looked at through a scope)?
function updateTrees(dt, force) {
  sway.value += Math.min(dt, .1); if ((tick -= dt) > 0 && !force) return; tick = .3; const c = camera.position, zoom = Math.min(1, camera.fov / 62); camera.getWorldDirection(_f);
  for (const S of sets) { const L = S.list, cap = S.near[0].count, pick = [];
    for (const t of L) { const dx = t.x - c.x, dz = t.z - c.z; let d = Math.hypot(dx, dz); if (zoom < .7 && dx * _f.x + dz * _f.z > d * .94) d *= zoom; if (d < (t.slot >= 0 ? DIST + 5 : DIST)) { t._d = d; pick.push(t); } }
    if (pick.length > cap) { pick.sort((a, b) => a._d - b._d); pick.length = cap; }
    const keep = new Set(pick); for (let i = 0; i < cap; i++) { const t = S.slots[i]; if (t && !keep.has(t)) { S.slots[i] = null; t.slot = -1; for (const m of S.near) { m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; } S.put(t); } }
    let i = 0; for (const t of pick) if (!(t.slot >= 0)) { while (S.slots[i]) i++; S.slots[i] = t; t.slot = i; S.put(t); } }
}
// ---- palms that are only scenery (avenues, corniche, oases): collected while the town is built, planted at the end ----
const palmList = [], _pc = new THREE.Color();
const addPalm = (x, y, z, h) => palmList.push({ x, y, z, h, k: .8 + Math.min(.25, h * .025), slot: -1, i: palmList.length });
function plantPalms() {
  if (!palmList.length) return; const S = makeTrees('palm', palmList.length); S.trunk.count = S.crown.count = palmList.length; S.list = palmList;
  S.put = t => place(S, t, 6.9, 1, _pc.setHSL(.17, .2, .86 + (t.x * 3.7 % 1 + 1) % 1 * .12)); for (const t of palmList) { t.hs = t.h / 6.8 / t.k; S.put(t); }
}
export { addPalm, blade, leafCanvas, leafMat, makeTrees, palmList, place, plantPalms, roses, shrub, shrubMat, updateTrees };
