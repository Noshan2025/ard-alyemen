// src/levels/photo.js — photographed surfaces for the Sana'a street (Poly Haven, CC0; see models/env/ph/LICENSE.txt).
// The painted facade canvas still gives each building its colour, trims and windows; the photo supplies the brick, stone or plaster
// at real-world scale, and the windows are set back into the wall with a parallax step (no extra geometry or draw calls).
import * as THREE from 'three';
import { NIGHT, LV, SET, isTouch, canvasTexHi, scene, sunDir } from '../core.js';
const PH = LV.id === 'sanaa';                 // the whole street scene of Sana'a is photographed; elsewhere the houses are (o.data or o.house)
const LIGHT = isTouch || SET.lite;            // phones and light mode: no window parallax, fewer texture reads
const TILE = { brick: 3, stone: 2, plaster: 3.2, asphalt: 3, gravel: 2.48, pave: 1.8 }; // metres covered by one photo
const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const WHITE = flat(255, 255, 255), FLATN = flat(128, 128, 255);
// soft random spots for dust, rain streaks and patches on the walls
const NOISE = (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256; const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const sets = {};
// until a photo has loaded (or if it never does) the surface shows its plain painted colour
function photo(kind) {
  if (sets[kind]) return sets[kind];
  const u = sets[kind] = { phMap: { value: WHITE }, phNor: { value: FLATN }, phMean: { value: new THREE.Vector3(1, 1, 1) } };
  const L = new THREE.TextureLoader(), set = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = isTouch ? 4 : 8; return t; };
  L.load(`models/env/ph/${kind}_d.jpg`, t => {
    set(t).colorSpace = THREE.SRGBColorSpace;
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += Math.pow(d[i + k] / 255, 2.2) / 1024;
    u.phMean.value.set(...m); u.phMap.value = t;
  });
  L.load(`models/env/ph/${kind}_n.jpg`, t => { u.phNor.value = set(t); });
  return u;
}
const HEAD = `
varying vec3 vPW, vPN;
uniform sampler2D phMap, phNor, phData; uniform vec3 phMean, phSun; uniform vec2 phA, phS; uniform float phK, phNs, phAmt, phDeep, phGlow;
varying vec3 vHs; uniform sampler2D phNoise;
vec3 phT, phB, phG; vec2 phUV; float phM = 1., phWin = 0.; vec3 phLit = vec3(0.);`;
const COLOR = `
  phG = normalize(vPN); bool phTop = abs(phG.y) > .6;
  phT = phTop ? vec3(phA.x, 0., phA.y) : normalize(vec3(phG.z, 0., -phG.x)); phB = phTop ? vec3(phA.y, 0., -phA.x) : vec3(0., 1., 0.);
  #ifdef PH_CYL
  vec2 phm = vMapUv * phS;
  #else
  vec2 phm = vec2(dot(vPW, phT), dot(vPW, phB));
  #endif
  phUV = phm * phK;
  vec2 phu = vMapUv, phdx = dFdx(vMapUv), phdy = dFdy(vMapUv);
  float phShade = 1., phJamb = 0.;
  #ifdef PH_REC
  { vec2 mx = dFdx(phm), my = dFdy(phm), k = (phdx * mx + phdy * my) / max(mx * mx + my * my, vec2(1e-10));   // texture units per metre
    if (!phTop && textureGrad(phData, phu, phdx, phdy).g > .5) {
      vec3 V = normalize(vPW - cameraPosition);
      vec2 u2 = phu + vec2(dot(V, phT), dot(V, phB)) / max(-dot(V, phG), .2) * phDeep * k;
      if (textureGrad(phData, u2, phdx, phdy).g > .5) { phu = u2; phWin = 1.;
        float lz = dot(phSun, phG);                                                                             // shade cast by the reveal onto the pane
        if (lz > .02) phShade = mix(.42, 1., textureGrad(phData, u2 + vec2(dot(phSun, phT), dot(phSun, phB)) / max(lz, .15) * phDeep * k, phdx, phdy).g); else phShade = .8;
      } else phJamb = 1.;
    } }
  #endif
  vec4 sampledDiffuseColor = textureGrad(map, phu, phdx, phdy);
  #ifdef PH_DATA
  phM = textureGrad(phData, phu, phdx, phdy).r * (1. - phWin) * (1. - phJamb);
  #endif
  vec3 phc = texture2D(phMap, phUV).rgb / phMean;
  phc = mix(vec3(dot(phc, vec3(.3, .59, .11))), phc, .65);                                                      // keep the building's own colour
  #ifndef PH_LIGHT
  phc *= mix(1., textureLod(phMap, phUV * .131 + .37, 5.).g / phMean.g, .5);                                        // a second, larger scale hides the repeat
  #endif
  sampledDiffuseColor.rgb *= mix(vec3(1.), clamp(phc, .12, 2.4), phM * phAmt) * phShade;
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(.40, .36, .30), phJamb);
  if (vHs.y > vHs.x) {                                                                                            // a house: its own shade, dust and rain marks
    float sd = vHs.z, n1 = texture2D(phNoise, phm * .011 + sd).r, n2 = texture2D(phNoise, phm * .045 + sd * 3.).g, wal = 1. - phWin * .75;
    sampledDiffuseColor.rgb *= mix(vec3(1.), mix(.84, 1.06, fract(sd * 7.3)) * mix(vec3(1.02, 1., .97), vec3(.98, 1., 1.02), fract(sd * 3.1)), wal);
    sampledDiffuseColor.rgb *= 1. - wal * (.20 * smoothstep(.5, .85, n1 * .65 + n2 * .35) + .06 * n2);
    if (!phTop) {
      float up = vPW.y - vHs.x, dn = vHs.y - vPW.y, s1 = texture2D(phNoise, vec2(phm.x * .055 + sd, phm.y * .0035 + sd)).b, s2 = texture2D(phNoise, vec2(phm.x * .19 + sd, phm.y * .009)).a;
      float run = smoothstep(.5, .8, s1 * .6 + s2 * .4) * smoothstep(5., .2, dn) + .45 * smoothstep(.62, .9, s2);
      sampledDiffuseColor.rgb *= 1. - wal * .19 * run * vec3(.92, 1., 1.06);
      sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(.30, .225, .15), wal * .62 * smoothstep(1.7, .1, up - (n2 - .5) * 1.5));   // splashed earth at the foot
    } else sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(.36, .29, .21), .45 * smoothstep(.35, .7, n1 * .5 + n2 * .5));         // dust lying on the roof
  }
  ${NIGHT ? `
  #ifdef PH_DATA
  if (!phTop) { vec2 wd = textureGrad(phData, phu, phdx, phdy).gb; float id = floor(wd.y / max(wd.x, .01) * 255. + .5);        // every window has its own number: about a third are lit
    float hs = floor(vHs.z * 997. + .5) * .0137; vec3 q = vec3(id * .137 + hs * 3.7, dot(floor(phu), vec2(.731, .419)) + id * .071, hs + dot(floor(phG.xz * 1.5 + .63), vec2(.37, .61)));
    float r = fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453), r2 = fract(r * 57.31);
    vec3 lc = r2 < .72 ? vec3(1., .58, .22) : r2 < .9 ? vec3(1., .78, .5) : vec3(.62, .84, 1.);
    phLit = wd.x * step(r, .38) * lc * (.35 + .75 * fract(r * 91.7)) * (.14 + 1.9 * sampledDiffuseColor.rgb); }
  #endif` : ''}
  diffuseColor *= sampledDiffuseColor;`;
// turn a standard material into a photo surface. o: { data, rec, cyl:[metres per uv x, y], ang, ns, amt, deep, glow }
function photoMat(m, kind, o = {}) {
  if (!PH && !o.house && !o.data) return m;
  const P = photo(kind), a = o.ang || 0, rec = !!(o.data && !LIGHT);
  const defs = (o.data ? '#define PH_DATA\n' : '') + (rec ? '#define PH_REC\n' : '') + (o.cyl ? '#define PH_CYL\n' : '') + (LIGHT ? '#define PH_LIGHT\n' : '');
  const U = { phNoise: { value: NOISE }, phData: { value: o.data || WHITE }, phSun: { value: sunDir }, phA: { value: new THREE.Vector2(Math.cos(a), Math.sin(a)) }, phS: { value: new THREE.Vector2(...(o.cyl || [1, 1])) },
    phK: { value: 1 / TILE[kind] }, phNs: { value: o.ns ?? 1 }, phAmt: { value: o.amt ?? 1 }, phDeep: { value: o.deep ?? .2 }, phGlow: { value: o.glow || 0 } };
  m.bumpMap = null; if (!m.map) m.map = WHITE;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, P, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW, vPN; attribute vec3 aHouse; varying vec3 vHs;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec4 phW = vec4(transformed, 1.); vec3 phO = objectNormal;
#ifdef USE_INSTANCING
{ mat3 im = mat3(instanceMatrix); phO = im * (phO / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]))); phW = instanceMatrix * phW; }
#endif
vHs = aHouse; vPW = (modelMatrix * phW).xyz; vPN = mat3(modelMatrix) * phO;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', defs + '#include <common>' + HEAD)
      .replace('#include <map_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .22, phWin);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 pn = texture2D(phNor, phUV).xyz * 2. - 1.; pn.xy *= phNs * phM; normal = normalize((viewMatrix * vec4(phT * pn.x + phB * pn.y + phG * pn.z, 0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * phGlow;');
    if (NIGHT) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\ntotalEmissiveRadiance += phLit;');
  };
  m.userData.house = true; // mergeStatic hands every house's foot, top and own number to the shader
  m.customProgramCacheKey = () => 'photo|' + defs;
  return m;
}
// a facade canvas that also records which pixels are bare wall (red: gets the photo) and which are window openings (green: set back).
// the drawing code calls wall(g, kind, base) when the bare wall is laid down, and opening(g, …) for each window
function facadeCanvas(w, h, draw) {
  let kind = 'plaster', data = null, open = null;
  const t = canvasTexHi(w, h, (g, W, H) => {
    const R = g.__ph = { base: null, kind, open: [] };
    draw(g, W, H); kind = R.kind;
    const cw = g.canvas.width, ch = g.canvas.height, end = g.getImageData(0, 0, cw, ch), a = end.data, b = R.base && R.base.data;
    for (let i = 0; i < a.length; i += 4) { const same = b && Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 14; a[i] = same ? 255 : 0; a[i + 1] = a[i + 2] = 0; a[i + 3] = 255; }
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const q = c.getContext('2d'); q.putImageData(end, 0, 0);
    q.scale(cw / W, ch / H); let wi = 0; for (const [x, y, ww, wh, arch] of R.open) { q.fillStyle = `rgb(0,255,${(wi++ * 37 + 11) % 256})`; q.beginPath(); q.rect(x, y, ww, wh); if (arch) q.arc(x + ww / 2, y, ww / 2, Math.PI, 0); q.fill(); }
    open = R.open.map(([x, y, ww, wh]) => [x / W, (x + ww) / W, 1 - (y + wh) / H, 1 - y / H]); // where the windows are, in picture coordinates
    delete g.__ph;
    data = new THREE.CanvasTexture(c); data.wrapS = data.wrapT = THREE.RepeatWrapping; data.anisotropy = isTouch ? 2 : 4;
  });
  t.anisotropy = isTouch ? 4 : 8; t.userData = { kind, data, open };
  return t;
}
// lay the bare wall: a flat colour with soft weather stains (the photo brings the brickwork). Returns false where the old painted wall should be used
function wall(g, w, h, kind, base) {
  const R = g.__ph; if (!R) return false;
  if (base) { g.fillStyle = `rgb(${base.map(v => v | 0)})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, r = (.08 + Math.random() * .22) * w, d = Math.random() < .5;
      for (const ox of [-w, 0, w]) { const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, r); gr.addColorStop(0, d ? 'rgba(45,30,18,.13)' : 'rgba(255,240,215,.10)'); gr.addColorStop(1, 'rgba(128,100,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } } }
  R.kind = kind; R.base = g.getImageData(0, 0, g.canvas.width, g.canvas.height); return true;
}
const opening = (g, x, y, w, h, arch) => { if (g.__ph) g.__ph.open.push([x, y, w, h, arch]); };
const wallMat = (t, r = .93, o = {}) => photoMat(new THREE.MeshStandardMaterial({ map: t, roughness: r }), t.userData.kind, { data: t.userData.data, ns: t.userData.kind === 'plaster' ? .8 : 1.1, ...o });

// ---- contact shading: a soft dark skirt where every building meets the ground, on the wall and on the ground (one draw call) ----
function contactShade(houses, hAt) {
  const pos = [], col = [], own = [], K = PH ? 1 : .42; // the other towns have a harder grade: a lighter shade does
  const quad = (a, b, c, d, aa, ab, ac, ad) => { for (const [p, al] of [[a, aa], [b, ab], [c, ac], [a, aa], [c, ac], [d, ad]]) { pos.push(...p); col.push(0, 0, 0, al * K); } };
  houses.forEach(h => {
    if (h.dead || h.gone || h.ruin || !(h.w > 0)) return;
    const f = h.foot || { hx: h.w / 2, hz: h.d / 2, a: 0 }, ca = Math.cos(f.a), sa = Math.sin(f.a), s0 = pos.length / 3;
    const W = (u, v, y, l) => { const x = h.x + ca * u + sa * v, z = h.z - sa * u + ca * v; return [x, y === null ? hAt(x, z) + l : y, z]; };
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * f.hx, j * f.hz, i, j]);
    for (let e = 0; e < 4; e++) { const A = C[e], B = C[(e + 1) % 4], nx = (A[2] + B[2]) / 2, nz = (A[3] + B[3]) / 2, len = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(len / 3));
      const at = (t, o, l) => { const k = t * 2 - 1; return W(A[0] + (B[0] - A[0]) * t + nx * o + (B[0] - A[0]) / len * o * k, A[1] + (B[1] - A[1]) * t + nz * o + (B[1] - A[1]) / len * o * k, null, l); };
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n;
        quad(at(t0, 0, .19), at(t0, .7, .19), at(t1, .7, .19), at(t1, 0, .19), .95, .72, .72, .95);
        quad(at(t0, .7, .19), at(t0, 2.4, .19), at(t1, 2.4, .19), at(t1, .7, .19), .72, 0, 0, .72);
        quad(at(t0, .02, .05), at(t1, .02, .05), at(t1, .02, .55), at(t0, .02, .55), .88, .88, .55, .55);
        quad(at(t0, .02, .55), at(t1, .02, .55), at(t1, .02, 2), at(t0, .02, 2), .55, .55, 0, 0); } }
    own.push([h, s0, pos.length / 3 - s0]);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeBoundingSphere();
  for (const [h, s, c] of own) h.parts.push({ geo: g, s, c });       // goes down with the building if it collapses
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.renderOrder = 1; m.userData.dyn = true; scene.add(m); return m;
}
export { PH, photoMat, facadeCanvas, wall, opening, wallMat, contactShade };
