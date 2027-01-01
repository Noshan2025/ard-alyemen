// src/vehicles/realcars.js — real 3D vehicles: the civilian cars, wheels that turn, a dark contact shadow under every
// vehicle, PBR paint and glass, and the charred, tilted wreck.
// Civilian cars: "Generic passenger car pack" by Comrade1280 (sketchfab.com/Comrade1280), CC BY 4.0, via
// github.com/TUM-VT/Sumonity-PassengerCars; converted to glTF, Meshopt-compressed, textures turned to grey so one
// model takes any paint colour from its material alone.
import * as THREE from 'three';
import { later, mergeByMaterial, lowPoly, scene, canvasTex, rnd } from '../core.js';
import { pillow, rope, canopy } from '../levels/shapes.js';
import { dress, carPaint, carGlass, lampMat, wheelMat, plateSpots, addPlates } from './carlook.js';

// ---------- shared materials ----------
const GLASS = new THREE.MeshStandardMaterial({ name: 'glass', color: 0x0b1116, roughness: .04, metalness: .9, envMapIntensity: 1.6 });
// head and tail lamps in one unlit material (front white, back red through vertex colours): one draw call per car
const LAMPS = lampMat;
const TEX = {}, PAINT = new Map();
function texFor(name) {
  if (!(name in TEX)) { const t = new THREE.TextureLoader().load('models/cars/' + name + '.webp'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX[name] = t; }
  return TEX[name];
}
// metallic paint with a clear-coat look: low roughness, some metalness and the sky reflected in it
function paint(color, map) {
  const k = color + '|' + (map || '');
  if (!PAINT.has(k)) PAINT.set(k, carPaint(color, map ? texFor(map) : null));
  return PAINT.get(k);
}

// ---------- geometry helpers ----------
// a mesh's triangles as plain float arrays in the space of `root` (quantised glTF attributes made full floats)
function bake(m, inv) {
  const M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
  const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index, cnt = ix ? ix.count : pa.count;
  const P = new Float32Array(cnt * 3), Nn = new Float32Array(cnt * 3), U = new Float32Array(cnt * 2), v = new THREE.Vector3();
  for (let i = 0; i < cnt; i++) {
    const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i, k = ix ? ix.getX(j) : j;
    v.fromBufferAttribute(pa, k).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    if (na) { v.fromBufferAttribute(na, k).applyMatrix3(N).normalize(); Nn[i * 3] = v.x; Nn[i * 3 + 1] = v.y; Nn[i * 3 + 2] = v.z; }
    if (ua) { U[i * 2] = ua.getX(k); U[i * 2 + 1] = ua.getY(k); }
  }
  return { P, N: Nn, U, n: cnt / 3 };
}
function geoFrom(b, tris, off) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(tris.length * 9), N = new Float32Array(tris.length * 9), U = new Float32Array(tris.length * 6);
  tris.forEach((t, i) => { for (let c = 0; c < 3; c++) {
    const s = t * 3 + c, d = i * 3 + c;
    P[d * 3] = b.P[s * 3] - (off ? off.x : 0); P[d * 3 + 1] = b.P[s * 3 + 1] - (off ? off.y : 0); P[d * 3 + 2] = b.P[s * 3 + 2] - (off ? off.z : 0);
    N[d * 3] = b.N[s * 3]; N[d * 3 + 1] = b.N[s * 3 + 1]; N[d * 3 + 2] = b.N[s * 3 + 2]; U[d * 2] = b.U[s * 2]; U[d * 2 + 1] = b.U[s * 2 + 1];
  } });
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return g;
}

// Pull the four wheels out of a vehicle model so they can turn. `root` is in vehicle space (ground at y = 0, nose to +z);
// spec gives the wheel radius, the axle height and the two axle positions along z, measured from the model's underside.
// Every triangle lying inside a wheel's circle on that side moves to a wheel group that turns about its own axle.
function splitWheels(root, spec) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), meshes = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) meshes.push(o); });
  const baked = meshes.map(m => ({ m, b: bake(m, inv) })), R2 = (spec.r * 1.03) ** 2, wheels = [];
  for (const sx of [-1, 1]) for (const cz of spec.z) wheels.push({ sx, cz, xo: 0, parts: [] });
  const near = (x, y, z) => { const dy = y - spec.cy; for (const w of wheels) if (x * w.sx > .35) { const dz = z - w.cz; if (dy * dy + dz * dz <= R2) return w; } return null; };
  for (const { b } of baked) for (let i = 0; i < b.P.length; i += 3) { const w = near(b.P[i], b.P[i + 1], b.P[i + 2]); if (w) w.xo = Math.max(w.xo, Math.abs(b.P[i])); }
  const inW = (x, y, z) => { const w = near(x, y, z); return w && Math.abs(x) > w.xo - (spec.w || .36) ? w : null; };
  for (const { m, b } of baked) {
    const body = [], per = new Map();
    for (let t = 0; t < b.n; t++) {
      let w = null, ok = true;
      for (let c = 0; c < 3 && ok; c++) { const s = (t * 3 + c) * 3, h = inW(b.P[s], b.P[s + 1], b.P[s + 2]); if (!h || (w && h !== w)) ok = false; else w = h; }
      if (ok && w) { if (!per.has(w)) per.set(w, []); per.get(w).push(t); } else body.push(t);
    }
    if (!per.size) continue;
    for (const [w, tris] of per) w.parts.push({ mat: m.material, geo: geoFrom(b, tris, new THREE.Vector3(w.sx * (w.xo - .15), spec.cy, w.cz)) });
    // the mesh keeps the rest, baked into root space
    const keep = geoFrom(b, body); m.removeFromParent(); m.geometry = keep; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.updateMatrix(); root.add(m);
  }
  const out = [];
  for (const w of wheels) {
    if (!w.parts.length) continue;
    const g = new THREE.Group(); g.name = 'wheel'; g.userData.wheel = true; g.userData.r = spec.r; g.position.set(w.sx * (w.xo - .15), spec.cy, w.cz);
    for (const p of w.parts) { const mm = new THREE.Mesh(p.geo, p.mat); mm.castShadow = false; g.add(mm); }
    if (g.children.length > 1) mergeByMaterial(g); root.add(g); out.push(g);
  }
  return out;
}
// split one mesh's triangles by the sign of z: the lamps' front half white, back half red (vertex colours)
function lampColours(m) {
  const g = m.geometry, P = g.attributes.position, C = new Float32Array(P.count * 3);
  for (let t = 0; t < P.count; t += 3) { const z = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3, c = z > 0 ? [1, .97, .86] : [.85, .05, .04];
    for (let k = 0; k < 3; k++) C.set(c, (t + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); m.material = LAMPS;
}

// ---------- the civilian car models ----------
const CARS = { sedan: { file: 'sedan', tex: 'sedan', len: 4.9 }, van: { file: 'multivan', tex: 'multivan', len: 5.1 }, pickup: { file: 'pickup', tex: 'pickup', len: 5.3 }, suv: { file: 'suv', tex: null, len: 5.0 } };
const protos = {};
const carsReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => Promise.all(Object.entries(CARS).map(([k, c]) => new Promise(ok =>
  new GLTFLoader().load('models/cars/' + c.file + '.glb', gl => {
    const root = gl.scene; root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(root), s = c.len / (bb.max.z - bb.min.z), g = new THREE.Group();
    root.scale.multiplyScalar(s); root.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s); g.add(root);
    // the pack's cars face -z: turn them to the game's +z
    root.rotation.y += Math.PI; root.position.x *= -1; root.position.z *= -1;
    g.updateMatrixWorld(true);
    const flat = new THREE.Group(), inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), list = [];
    root.traverse(o => { if (o.isMesh) list.push(o); });
    const wheels = [];
    for (const o of list) { const n = (o.material.name || '').toLowerCase(), b = bake(o, inv);
      let off = null; if (n.startsWith('wheel')) { const bx = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(b.P, 3)); off = bx.getCenter(new THREE.Vector3()); }
      const m = new THREE.Mesh(geoFrom(b, [...Array(b.n).keys()], off), o.material);
      if (off) { const w = new THREE.Group(); w.userData.wheel = true; w.userData.r = off.y; w.position.copy(off); w.add(m); flat.add(w); wheels.push(w); } else flat.add(m);
      if (n.startsWith('body')) m.material = paint(0xffffff, c.tex);
      else if (n.startsWith('glass')) m.material = carGlass(m);
      else if (n.startsWith('optics')) lampColours(m);
      else if (n.startsWith('wheel')) m.material = wheelMat(texFor('wheel'), off.y);
      m.castShadow = m.material.name !== 'glass' && m.material !== LAMPS && !off; }
    mergeByMaterial(flat, wheels);
    protos[k] = { g: flat, low: lowPoly(flat), tex: c.tex, plates: plateSpots(flat) };
    ok(true);
  }, undefined, () => ok(false))))).then(r => r.every(Boolean))).catch(() => false);

// a civilian car of `type` in `color`; null while the models are not there (the caller keeps its drawn car)
function realCar(type, color) {
  if (type === 'shas' || type === 'lc') return yemenCar(type, color);
  const p = protos[type === 'taxi' ? 'sedan' : type] || protos.sedan; if (!p) return null;
  const recolor = o => { if (o.isMesh && o.material.name === 'body') o.material = paint(color, o.material.map ? p.tex : null); };
  const hi = p.g.clone(true); hi.traverse(recolor);
  const wheels = hi.children.filter(c => c.userData.wheel);
  addPlates(hi, p.plates, type === 'taxi');
  const low = p.low.clone(true); low.traverse(o => { if (o.isMesh && o.material.name === 'body') o.material = paint(color, null); }); low.visible = false;
  return { hi, low, wheels };
}

// ---------- the cars Yemen actually drives: Land Cruiser 79 pickups (shas) and Land Cruisers, often loaded high ----------
// (the same licensed models the technicals and the boss use; see the credits in enemy.js)
const yProtos = {};
const LOADC = [0xb23a2a, 0x2f5f8f, 0xd8c9a8, 0x6b8f3a, 0x8a5a9a, 0xe0a030, 0xf0ede6];
const loadMats = LOADC.map(c => dress(new THREE.MeshStandardMaterial({ color: c, roughness: .95 }), 'cloth'));
const rugMats = ['#8a1f22', '#5a2a5e', '#b8532a', '#1f4f6e'].map(c => new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,230,180,.55)'; for (let y = 4; y < h; y += 10) g.fillRect(0, y, w, 3);
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 12) g.fillRect(x, 0, 2, h); }) }));
for (const m of rugMats) dress(m, 'cloth');
const bundleMat = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 1, map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#f2ede2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,80,70,.35)'; g.lineWidth = 2; for (let y = 6; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 4, w * 2 / 3, y - 4, w, y); g.stroke(); } }) });
const ropeMat = new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 1 });
// the swoosh stickers down the flanks of Gulf and Yemeni pickups
const decalMats = [['#7a1e22', '#c9a56a'], ['#5a3a22', '#b0302a'], ['#8a5a2a', '#3a2a1a'], ['#b0302a', '#e08a30']].map(([a, b]) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false, map: canvasTex(512, 96, (g, w, h) => {
  g.lineCap = 'round';
  for (const [c, lw, o] of [[a, 9, 0], [b, 5, 14], [a, 4, 26]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(20, h * .75 - o * .3); g.bezierCurveTo(w * .35, h * .95 - o, w * .55, h * .15 + o * .4, w - 20, h * .35 + o * .5); g.stroke(); }
  g.fillStyle = a; g.beginPath(); g.moveTo(w - 60, h * .2); g.lineTo(w - 10, h * .3); g.lineTo(w - 60, h * .45); g.fill();
}) }));
function addDecals(g, type, src) {
  if (Math.random() < .35) return;
  const bb = new THREE.Box3().setFromObject(src), hw = Math.max(Math.abs(bb.min.x), bb.max.x) + .012, L = (bb.max.z - bb.min.z) * (type === 'shas' ? .62 : .7);
  const m = decalMats[Math.random() * decalMats.length | 0], y = type === 'shas' ? .98 : 1.0, z = type === 'shas' ? .05 : 0;
  for (const sd of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(L, .42), m); d.position.set(sd * hw, y, z); d.rotation.y = sd * Math.PI / 2; if (sd < 0) d.scale.x = -1; g.add(d); }
}
const rackMat = new THREE.MeshStandardMaterial({ color: 0xb8bcbf, roughness: .4, metalness: .7 });
function addLoad(g, type) {
  const B = (w, h, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = true; g.add(b); };
  const O = (geo, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = true; g.add(b); };
  const r = Math.random();
  if (type === 'shas' && r >= .6 && r < .85) { // a canvas canopy over the bed on hoops, as on Yemeni Land Cruiser pickups
    const cv = dress(new THREE.MeshStandardMaterial({ color: [0xc9bc98, 0xb8ab88, 0x9c9a80][Math.random() * 3 | 0], roughness: 1 }), 'cloth');
    O(canopy(1.86, 1.2, 2.25), cv, 0, 1.05, -1.32); for (const z of [-2.3, -1.65, -1.0, -.35]) O(canopy(1.9, 1.225, .1), cv, 0, 1.05, z); // the hoops show through the cloth
    const win = new THREE.MeshStandardMaterial({ color: 0x3a3a32, roughness: .4 }); for (const sx of [-.94, .94]) B(.02, .32, .5, win, sx, 1.95, -1.0, 0);
  }
  if (type === 'shas' && r < .6) { // mattresses, rugs and bundles piled high over the bed and the cab, tied down, as families travel
    let y = 1.05; const n = 5 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) { const h = rnd(.18, .3), m = i % 2 ? rugMats[Math.random() * rugMats.length | 0] : loadMats[Math.random() * loadMats.length | 0];
      O(pillow(rnd(1.72, 1.9), h * 1.25, rnd(2.0, 2.4) + i * .04, .3, 16, 6), m, rnd(-.05, .05), y + h / 2, -1.25 + i * .05, rnd(-.07, .07)); y += h; }
    const top = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), bundleMat); top.scale.set(.95, rnd(.45, .7), 1.25); top.position.set(0, y + .1, -1.0); top.castShadow = true; g.add(top);
    for (const z of [-2.0, -1.3, -.55]) O(rope(1.95, y - .98), ropeMat, 0, (y + 1.05) / 2 + .02, z); // ropes over the load
  } else if (type === 'lc' && r < .5) { // a roof rack, often with bags and boxes on it
    for (const x of [-.72, .72]) B(.05, .05, 2.2, rackMat, x, 2.02, -.35); for (const z of [-1.4, -.35, .7]) B(1.5, .05, .05, rackMat, 0, 2.02, z);
    if (Math.random() < .7) for (let i = 0; i < 3; i++) { const h = rnd(.25, .45); O(pillow(rnd(.55, .85), h, rnd(.5, .7), .5, 12, 7), loadMats[Math.random() * loadMats.length | 0], rnd(-.3, .3), 2.04 + h / 2, -1.1 + i * .6, rnd(-.4, .4)); }
  }
}
// the Land Cruiser with every part brought into car space (its file nests them), and its shiny one-size-fits-all finish sorted by part
function lcModel(src) {
  src.updateMatrixWorld(true); const out = new THREE.Group(), inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const full = (a, f) => { const b = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); f(v); b.set([v.x, v.y, v.z], i * 3); } return new THREE.BufferAttribute(b, 3); };
  src.traverse(o => { if (!o.isMesh) return; M.multiplyMatrices(inv, o.matrixWorld); const nm = new THREE.Matrix3().getNormalMatrix(M), g = new THREE.BufferGeometry(), s = o.geometry;
    g.setAttribute('position', full(s.attributes.position, p => p.applyMatrix4(M))); g.setAttribute('normal', full(s.attributes.normal, p => p.applyMatrix3(nm).normalize()));
    if (s.attributes.uv) g.setAttribute('uv', s.attributes.uv); g.setIndex(s.index);
    const m = new THREE.Mesh(g, o.material), n = o.material.name || ''; m.castShadow = o.castShadow; out.add(m);
    if (n === 'body') return; if (!n) { m.material = carGlass(m); m.castShadow = false; return; } if (/Light|Mirror/.test(n)) return;
    m.material = o.material.clone(); m.material.roughness = /Rim/.test(n) ? .32 : .6; m.material.metalness = /Rim/.test(n) ? .7 : .1; m.material.color.multiplyScalar(.8); dress(m.material, 'part'); });
  return out;
}
function yemenCar(type, color) {
  let src = type === 'shas' ? later.shasModel : later.suvModel; if (!src) return null;
  if (!yProtos[type]) { if (type === 'lc') src = lcModel(src); yProtos[type] = { src, low: lowPoly(src), plates: plateSpots(src, type === 'shas' ? [.74] : undefined) }; }
  src = yProtos[type].src;
  const hi = src.clone(true);
  hi.traverse(o => { if (o.isMesh && o.material.name === 'body') { o.material = paint(color, null); o.castShadow = true; } });
  addLoad(hi, type); addDecals(hi, type, src); addPlates(hi, yProtos[type].plates, false);
  const wheels = []; hi.traverse(o => { if (o.userData.wheel) wheels.push(o); });
  const low = yProtos[type].low.clone(true); low.traverse(o => { if (o.isMesh && o.material.name === 'body') o.material = paint(color, null); }); low.visible = false;
  return { hi, low, wheels };
}

// ---------- the dark contact shadow under every vehicle: one instanced draw call for all of them ----------
// shaped like the car's footprint: nearly black under the floor, fading out past the sills (the light is linear, so it has to be strong to read)
const shadowTex = canvasTex(64, 128, (g, w, h) => {
  const I = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = Math.max(0, Math.abs((x + .5) / w * 2 - 1) - .42) / .58, dy = Math.max(0, Math.abs((y + .5) / h * 2 - 1) - .7) / .3, d = Math.min(1, Math.hypot(dx, dy)), k = 1 - d;
    I.data[(y * w + x) * 4 + 3] = 255 * .96 * k * k * (3 - 2 * k);
  }
  g.putImageData(I, 0, 0);
});
const CS_MAX = 96;
const csGeo = new THREE.PlaneGeometry(1, 1); csGeo.rotateX(-Math.PI / 2);
const contact = new THREE.InstancedMesh(csGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }), CS_MAX);
contact.frustumCulled = false; contact.renderOrder = 1; contact.userData.dyn = true; contact.count = 0; scene.add(contact);
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function updateContact(trucks, cam) {
  let n = 0;
  for (const t of trucks) {
    if (n >= CS_MAX || !t.g || !t.g.visible || t.air) continue;
    if (cam && t.g.position.distanceToSquared(cam) > 160 * 160) continue;
    if (t.flat) continue; const L = t.tank ? 9.4 : t.civ ? 5.6 : t.launcher ? 9 : 6.1, W = t.tank ? 4.6 : t.civ ? 2.6 : t.launcher ? 3.4 : 2.7;
    _p.copy(t.g.position); _p.y += .05; _s.set(W, 1, L);
    _m.compose(_p, t.g.quaternion, _s); contact.setMatrixAt(n++, _m);
  }
  contact.count = n; contact.instanceMatrix.needsUpdate = true;
}

// ---------- a burnt-out wreck: charred black, sitting low and leaning on a burst tyre ----------
const CHAR = new THREE.MeshStandardMaterial({ name: 'char', color: 0x141210, roughness: 1, metalness: .05 });
const CHAR2 = new THREE.MeshStandardMaterial({ name: 'char2', color: 0x2a2520, roughness: .95, metalness: .2 });
function charWreck(t) {
  t.g.traverse(o => { if (o.isMesh && o !== t.flame) o.material = o.material.name === 'glass' ? CHAR2 : CHAR; });
  t.tilt = { p: rnd(-.05, .05), r: (Math.random() < .5 ? -1 : 1) * rnd(.07, .14), y: -rnd(.12, .22) };
  for (const w of t.wheels || []) { w.scale.setScalar(.88); }
}

// one geometry of a gutted saloon for the wrecks lying by the road: the real car without its glass and lamps, sunk on burst tyres
function wreckGeo() {
  const c = realCar('sedan', 0x222222); if (!c) return null; const P = [], N = [], U = []; c.hi.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(c.hi.matrixWorld).invert();
  c.hi.traverse(o => { if (!o.isMesh || o.material.name === 'glass' || o.material === LAMPS || o.material.transparent) return; const b = bake(o, inv); for (let i = 0; i < b.P.length; i += 3) { const x = b.P[i], y = b.P[i + 1], z = b.P[i + 2]; P.push(x + Math.sin(z * 3 + y * 4) * .025, Math.max(0, y - .17 + Math.sin(z * 2.2 + x * 3) * .03), z); } for (const v of b.N) N.push(v); for (let i = 0; i < b.n * 3; i++) U.push(b.P[i * 3 + 2] * .35, b.P[i * 3 + 1] * .5 + b.P[i * 3] * .3); });
  for (const w of c.wheels) for (const [r0, r1, wd] of [[.3, .2, .2], [.19, .05, .1]]) { const t = new THREE.LatheGeometry([[r1, -wd / 2], [r0 - .03, -wd / 2], [r0, -wd / 4], [r0, wd / 4], [r0 - .03, wd / 2], [r1, wd / 2]].map(([a, b]) => new THREE.Vector2(a, b)), 16).rotateZ(Math.PI / 2).toNonIndexed(); t.translate(w.position.x, .27, w.position.z); P.push(...t.attributes.position.array); N.push(...t.attributes.normal.array); U.push(...t.attributes.uv.array); } // bare rims on the ground
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
export { wreckGeo, carsReady, realCar, splitWheels, updateContact, charWreck, GLASS, paint };
Object.defineProperties(later, {
  realCar: { get: () => realCar, enumerable: true },
  splitWheels: { get: () => splitWheels, enumerable: true },
  charWreck: { get: () => charWreck, enumerable: true },
});
