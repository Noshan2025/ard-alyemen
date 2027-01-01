import { plateCarrier } from './levels/shapes.js';
import { unbadge } from './unbadge.js';
import { mergeGeometries } from '../lib/utils/BufferGeometryUtils.js';
// src/characters.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeByMaterial, LV, PI, canvasTex, rnd, scene, later } from './core.js';
import { box, hAt, solids, seaY, PLAY } from './levels/terrain.js';
import { armWith, holdRifle, markHeights, dressPerson, updateFeet } from './folklook.js';
// ================= CHARACTERS =================
const matCache = {};
const mat = c => matCache[c] || (matCache[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .88 }));
function camoTex(cols, blob) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = cols[1 + (i % (cols.length - 1))]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(2, blob), rnd(1.5, blob * .7), rnd(0, 3), 0, 7); g.fill(); }
  });
}
function plaidTex(a, b, c) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.globalAlpha = .7; g.fillStyle = b; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 6, h); g.fillRect(0, i, w, 6); }
    g.globalAlpha = .9; g.fillStyle = c; for (let i = 8; i < 64; i += 16) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); }
  });
}
const tm = t => new THREE.MeshStandardMaterial({ map: t, roughness: .9 });
const DRESS = {
  ally: { body: tm(camoTex(['#b9a57c', '#8f7a52', '#6d5a3c', '#cdbd98'], 9)), vest: mat(0x6b6447), head: tm(plaidTex('#efe9df', '#b3261e', '#b3261e')), helmet: false },
  smug: { body: tm(plaidTex('#3c3a36', '#55524c', '#2a2826')), legs: tm(plaidTex('#2f4a6b', '#e6e1d6', '#151515')), vest: mat(0x2a2622), head: tm(plaidTex('#c9b48a', '#7a3a24', '#3c2a1a')), helmet: false, skirt: true },
  merc: { body: tm(camoTex(['#5b6142', '#3e432c', '#7b7a55', '#2d2f22'], 8)), vest: mat(0x6f6248), head: mat(0x4a5035), helmet: true },
};
// human figure: tapered legs and boots, hips, chest wider than the waist, shoulders, neck, a face with beard and eyes,
// two-part arms holding a detailed rifle. Skin tone, beard and clothing colours vary per person.
const SKIN = [0x8a5a3c, 0x7a4e33, 0x9a6845, 0x6b432b, 0xa0714d], BEARD = [0x1a1410, 0x241b14, 0x2e241c, 0x3a3a38];
const THOBE = [0xe9e4d8, 0xd8d0bf, 0xcfc8b8], JACKET = [0x3b3c3f, 0x2d2a28, 0x4a4239, 0x34383d, 0x5a5247];
const SPH = new THREE.SphereGeometry(1, 12, 10), HELM = new THREE.SphereGeometry(1, 12, 8, 0, PI * 2, 0, PI * .55), CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
function blob(geo, m, sx, sy, sz, x, y, z, parent) { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
// ---- our squad: "BPRE Rifleman" by Kihan_lee (sketchfab.com/dlrlgks1013), CC BY 4.0; mesh simplified, posed with a rifle,
// shirt and trousers recoloured per soldier ----
const OUTFITS = [[0x5b6142, 0x8c7b55], [0x9b8462, 0x535838], [0x44474b, 0xa08c64], [0x7d6f50, 0x3f432c]]; // [shirt, trousers]; 0 = the player
let rifModel = null, SU = null; const rifMats = [];
const rifReady = Promise.all([import('../lib/loaders/GLTF.js'), import('../lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) => new Promise(ok => new GLTFLoader().load('models/rif.glb', gl => {
  SU = su; const root = gl.scene; let base = null;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; m.transparent = false; m.alphaTest = .5; m.depthWrite = true; if (m.name === 'rifle_man') base = m; } });
  if (base && base.map && base.map.image) {
    const img = base.map.image, W = img.width, H = img.height, src = document.createElement('canvas'); src.width = W; src.height = H;
    const sx = src.getContext('2d'); sx.drawImage(img, 0, 0); const px = sx.getImageData(0, 0, W, H);
    for (const [shirt, pants] of OUTFITS) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), out = cx.createImageData(W, H), a = px.data, b = out.data;
      const S = [shirt >> 16 & 255, shirt >> 8 & 255, shirt & 255], P = [pants >> 16 & 255, pants >> 8 & 255, pants & 255];
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], g = a[i + 1], bl = a[i + 2], L = (r + g + bl) / 3;
        let t = null, k = 0;
        if (r > 45 && r > g * 2 && r > bl * 1.8) { t = S; k = L / 58; }                    // red shirt
        else if (bl > 35 && bl > r * 1.15 && bl > g * 1.05) { t = P; k = L / 62; }         // blue jeans
        if (t) { b[i] = Math.min(255, t[0] * k); b[i + 1] = Math.min(255, t[1] * k); b[i + 2] = Math.min(255, t[2] * k); }
        else { b[i] = r; b[i + 1] = g; b[i + 2] = bl; }
        b[i + 3] = a[i + 3];
      }
      cx.putImageData(out, 0, 0);
      const tex = new THREE.CanvasTexture(c); tex.flipY = base.map.flipY; tex.colorSpace = base.map.colorSpace; tex.anisotropy = 4;
      const m = base.clone(); m.map = tex; rifMats.push(m);
    }
  }
  const m = new THREE.Group(); m.add(root); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m); root.scale.multiplyScalar(1.82 / (bb.max.y - bb.min.y));
  m.updateMatrixWorld(true); markHeights(root); rifModel = root; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const RIF_POSE = [['R_UpperArm', [0, 0, 1], 1.05], ['R_UpperArm', [1, 0, 0], -.35], ['R_UpperArm', [0, 1, 0], .1], ['R_Forearm', [1, 0, 0], -1.45], ['R_Forearm', [0, 1, 0], .15],
  ['L_UpperArm', [0, 0, 1], -.95], ['L_UpperArm', [1, 0, 0], -.95], ['L_UpperArm', [0, 1, 0], -.25], ['L_Forearm', [0, 1, 0], -.55], ['L_Forearm', [1, 0, 0], -.45]];
// mercenaries: "Soldier" by doctortex (sketchfab.com/doctortex), CC BY 4.0; mesh simplified, textures downsized, posed in code
// ---- one draw per person: the model's separately textured parts are folded into one skinned mesh over a texture atlas
// (colour and normal maps), built once when the model loads. Tinted copies of chosen parts get their own atlas. ----
let ATLAS_VARIANTS = {};
function atlasSkinned(root, tints = []) {
  const parts = []; root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
  if (parts.length < 2) return null;
  const mats = [...new Set(parts.map(o => o.material))];
  const ok = mats.every(m => m.map && m.map.image) && parts.every(o => { const u = o.geometry.attributes.uv; if (!u) return false;
    for (let i = 0; i < u.count; i++) { const x = u.getX(i), y = u.getY(i); if (x < -.01 || x > 1.01 || y < -.01 || y > 1.01) return false; } return true; });
  if (!ok) return null;
  const G = Math.ceil(Math.sqrt(mats.length)), C = 512, PAD = 6, W = G * C;
  const draw = (pick, fill, tint) => { const cv = document.createElement('canvas'); cv.width = cv.height = W; const cx = cv.getContext('2d'); cx.fillStyle = fill; cx.fillRect(0, 0, W, W);
    mats.forEach((m, i) => { const img = pick(m); if (!img) return; const x = (i % G) * C, y = (i / G | 0) * C;
      cx.drawImage(img, x, y, C, C);
      for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [[0, 0, 1, C, x - PAD, y, PAD, C], [C - 1, 0, 1, C, x + C, y, PAD, C], [0, 0, C, 1, x, y - PAD, C, PAD], [0, C - 1, C, 1, x, y + C, C, PAD]]) cx.drawImage(cv, x + sx, y + sy, sw, sh, dx, dy, dw, dh);
      const t = tint && tint(m); if (t) { cx.globalCompositeOperation = 'multiply'; cx.fillStyle = '#' + t.getHexString(THREE.SRGBColorSpace); cx.fillRect(x, y, C, C); cx.globalCompositeOperation = 'source-over'; }
    }); return cv; };
  // cells are drawn at the full cell size with their edge pixels smeared into a gutter; UVs shrink a hair to stay off the seam
  const m0 = mats[0];
  const mk = tint => { const t = new THREE.CanvasTexture(draw(m => m.map.image, '#808080', tint)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const n = new THREE.CanvasTexture(draw(m => m.normalMap && m.normalMap.image, '#8080ff')); n.flipY = false;
    return new THREE.MeshStandardMaterial({ map: t, normalMap: n, normalScale: m0.normalScale.clone(), roughness: m0.roughness, metalness: m0.metalness, alphaTest: m0.alphaTest, side: m0.side, name: 'atlas' }); };
  const bones = [], inv = [], bi = new Map();
  let nv = 0; for (const o of parts) nv += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
  const v3 = new THREE.Vector3(), nm = new THREE.Matrix3(), v4 = new THREE.Vector4(); let k = 0;
  for (const o of parts) {
    const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, sa = g.attributes.skinIndex, wa = g.attributes.skinWeight, ix = g.index;
    const cell = mats.indexOf(o.material), cu = (cell % G) * C, cv = (cell / G | 0) * C, sk = o.skeleton;
    const map = sk.bones.map((b, j) => { if (!bi.has(b)) { bi.set(b, bones.length); bones.push(b); inv.push(sk.boneInverses[j].clone()); } return bi.get(b); });
    nm.getNormalMatrix(o.bindMatrix);
    const cnt = ix ? ix.count : pa.count;
    for (let i = 0; i < cnt; i++) {
      const v = ix ? ix.getX(i) : i;
      v3.fromBufferAttribute(pa, v).applyMatrix4(o.bindMatrix); P[k * 3] = v3.x; P[k * 3 + 1] = v3.y; P[k * 3 + 2] = v3.z;
      if (na) { v3.fromBufferAttribute(na, v).applyMatrix3(nm).normalize(); N[k * 3] = v3.x; N[k * 3 + 1] = v3.y; N[k * 3 + 2] = v3.z; }
      U[k * 2] = (cu + .5 + THREE.MathUtils.clamp(ua.getX(v), 0, 1) * (C - 1)) / W; U[k * 2 + 1] = (cv + .5 + THREE.MathUtils.clamp(ua.getY(v), 0, 1) * (C - 1)) / W;
      v4.fromBufferAttribute(sa, v); SI[k * 4] = map[v4.x]; SI[k * 4 + 1] = map[v4.y]; SI[k * 4 + 2] = map[v4.z]; SI[k * 4 + 3] = map[v4.w];
      v4.fromBufferAttribute(wa, v); SW.set([v4.x, v4.y, v4.z, v4.w], k * 4);
      k++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  const mesh = new THREE.SkinnedMesh(geo, mk()); mesh.castShadow = true; mesh.name = 'atlasBody';
  const host = parts[0].parent; host.add(mesh); host.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  for (const o of parts) o.parent.remove(o);
  const variants = {}; for (const [key, test, col] of tints) variants[key] = mk(m => test(m.name) ? col : null);
  ATLAS_VARIANTS = variants; // kept outside userData: clone() deep-copies userData as JSON
  return mesh;
}
let mercModel = null;
const mercReady = Promise.all([import('../lib/loaders/GLTF.js'), import('../lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) => new Promise(ok => new GLTFLoader().load('models/merc.glb', gl => {
  SU = su; const root = gl.scene;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material.transparent = false; o.material.depthWrite = true; } });
  const m = new THREE.Group(); m.add(root); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m); root.scale.multiplyScalar(1.82 / (bb.max.y - bb.min.y));
  // merging the parts into one atlas mesh broke the skinning after cloning (the body collapsed to a blob): keep the parts
  if (false) try { atlasSkinned(root, [['smug', n => /^(Top|Bottom|Hat)mat/.test(n), new THREE.Color(0x7f8f62)]]); } catch (e) { console.warn('atlas skipped', e); }
  m.updateMatrixWorld(true); markHeights(root); mercModel = root; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
// ---- real people: Microsoft Rocketbox avatars (MIT licence), skin toned darker, textures downsized. A few are loaded
// per visit (each 200–600 KB): civilians in everyday clothes for the smugglers; the invaders keep their own soldier model. ----
// Our fighters wear the same avatars' soldier models (m01–m06), recoloured to desert camouflage with the flag patch removed.
const people = [], soldiers = []; let peopleCount = 0, soldierCount = 0;
const CIVIL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16]; // everyday clothes; the business suits, football kits and shorts among the avatars don't belong here
const pickIds = (n, k) => Array.from({ length: n }, (_, i) => i + 1).sort(() => Math.random() - .5).slice(0, k);
const peopleReady = Promise.all([import('../lib/loaders/GLTF.js'), import('../lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) => {
  SU = su; const list = [...CIVIL.slice().sort(() => Math.random() - .5).slice(0, 5).map(i => ['p', i, people]), ...pickIds(6, 3).map(i => ['m', i, soldiers])];
  return Promise.all(list.map(([pre, i, into]) => new Promise(ok => new GLTFLoader().load('models/people/' + pre + String(i).padStart(2, '0') + '.glb', gl => {
    const root = gl.scene;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; m.transparent = false; m.depthWrite = true; if (m.map) m.map.anisotropy = 4; } });
    const g = new THREE.Group(); g.add(root); g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g); root.scale.multiplyScalar(1.8 / (bb.max.y - bb.min.y));
    g.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(g); root.position.y -= b2.min.y;
    if (pre === 'm') try { unbadge(root, i); } catch (e) { console.warn('badges', e); }
    markHeights(root); into.push(root); ok(true);
  }, undefined, () => ok(false)))));
}).catch(() => false);
const PEOPLE_POSE = [['R_UpperArm', [0, 0, 1], .7], ['R_UpperArm', [1, 0, 0], -.35], ['R_UpperArm', [0, 1, 0], .1], ['R_Forearm', [1, 0, 0], -1.45], ['R_Forearm', [0, 1, 0], .15],
  ['L_UpperArm', [0, 0, 1], -.6], ['L_UpperArm', [1, 0, 0], -.95], ['L_UpperArm', [0, 1, 0], -.25], ['L_Forearm', [0, 1, 0], -.55], ['L_Forearm', [1, 0, 0], -.45]];
const MERC_POSE = [['mixamorigRightArm', [0, 0, 1], 1.35], ['mixamorigRightArm', [1, 0, 0], -.35], ['mixamorigRightArm', [0, 1, 0], .1], ['mixamorigRightForeArm', [1, 0, 0], -1.45], ['mixamorigRightForeArm', [0, 1, 0], .15],
  ['mixamorigLeftArm', [0, 0, 1], -1.25], ['mixamorigLeftArm', [1, 0, 0], -.95], ['mixamorigLeftArm', [0, 1, 0], -.25], ['mixamorigLeftForeArm', [0, 1, 0], -.55], ['mixamorigLeftForeArm', [1, 0, 0], -.45]];
const RIG = {
  ally: { model: () => rifModel, pose: RIF_POSE, thigh: ['L_Thigh', 'R_Thigh'], calf: ['L_Calf', 'R_Calf'] },
  smug: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'], tint: 0x7f8f62 },
  soldier: { model: () => soldiers[soldierCount++ % soldiers.length], pose: PEOPLE_POSE, thigh: ['L_Thigh', 'R_Thigh'], calf: ['L_Calf', 'R_Calf'] },
  people: { model: () => people[peopleCount++ % people.length], pose: PEOPLE_POSE, thigh: ['L_Thigh', 'R_Thigh'], calf: ['L_Calf', 'R_Calf'] },
  merc: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'] }
};
let rifCount = 0;
// Yemeni dress over the base figure: a wrapped shemagh turban, a ma'awaz or thobe to the shins, the belt with its jambiya,
// a shawl over the shoulders and now and then a cartridge belt across the chest. Each piece rides on its bone.
const TURBANS = [['#efe9df', '#b3261e', '#b3261e'], ['#e0b31a', '#b3261e', '#7a2f1a'], ['#efe9df', '#1b1b1b', '#1b1b1b'], ['#2f7a3a', '#e0b31a', '#1b3a1b'], ['#c9b48a', '#7a3a24', '#3c2a1a'], ['#f4f1ea', '#d8d0bf', '#b0a890']].map(c => tm(plaidTex(...c)));
const MAAWAZ = [['#2f4a6b', '#e6e1d6', '#151515'], ['#5a3a2a', '#d9c27a', '#2a1a10'], ['#3a4a3a', '#c8b88a', '#1a1a1a'], ['#6b2a2a', '#e0c8a0', '#2a1010']].map(c => tm(plaidTex(...c)));
const SHAWL = [['#efe9df', '#b3261e', '#b3261e'], ['#d9c8a2', '#8a6a3a', '#5a4020'], ['#c8c0b0', '#6a6a6a', '#3a3a3a'], ['#b8a070', '#e8dcc0', '#7a5a30']].map(c => tm(plaidTex(...c)));
// ---- shaped pieces of dress (no boxes): every piece is a smooth, folded or curved surface ----
// a skirt (ma'awaz) or thobe: a lathe profile that flares a little toward the hem, with soft vertical folds
function skirtGeo(r0, r1, len, folds) {
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(t, 1.4), -t * len)); }
  const g = new THREE.LatheGeometry(pts, 28), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = Math.atan2(v.z, v.x), t = -v.y / len, f = 1 + Math.sin(a * folds + Math.sin(a * 3) * .8) * .035 * t; v.x *= f; v.z *= f; P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// a turban: several wraps of cloth, each a slightly tilted, flattened ring, over a rounded crown
function turbanGeo() {
  const parts = [];
  for (let k = 0; k < 4; k++) { const t = new THREE.TorusGeometry(.105 - k * .008, .034, 8, 22); t.rotateX(PI / 2); t.rotateZ((k % 2 ? 1 : -1) * .12); t.rotateX((k - 1.5) * .06); t.scale(1, .8, 1.08); t.translate(0, k * .03, 0); parts.push(t); }
  const crown = new THREE.SphereGeometry(.1, 14, 8, 0, PI * 2, 0, PI / 2); crown.scale(1, .8, 1.1); crown.translate(0, .07, 0); parts.push(crown);
  return mergeG(parts);
}
// a loose cloth end: a tapering ribbon that hangs and curls
function ribbonGeo(w0, w1, len, curl) {
  const g = new THREE.PlaneGeometry(1, len, 1, 8), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), t = .5 - y / len; P.setXYZ(i, x * (w0 + (w1 - w0) * t), y, Math.sin(t * PI * .9) * curl); }
  g.computeVertexNormals(); return g;
}
// the jambiya: a sharply curved sheath (the asib) and a rounded horn hilt with a metal collar
function jambiyaGeo() {
  const sh = new THREE.Shape(); sh.moveTo(-.03, 0); sh.quadraticCurveTo(-.035, -.14, .06, -.24); sh.quadraticCurveTo(.1, -.26, .12, -.2); sh.quadraticCurveTo(.03, -.13, .03, 0); sh.closePath();
  const sheath = new THREE.ExtrudeGeometry(sh, { depth: .035, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 10 }); sheath.translate(0, 0, -.017);
  const hilt = new THREE.LatheGeometry([[0, 0], [.022, .005], [.028, .03], [.02, .06], [.032, .09], [.036, .11], [0, .12]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  return [sheath, hilt];
}
const mergeG = parts => { const g = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)); g.computeVertexNormals(); return g; };
const beltTex = (() => { const t = canvasTexL(128, 32, (c, w, h) => { c.fillStyle = '#3a2412'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9a04a'; c.fillRect(0, 3, w, 2); c.fillRect(0, h - 5, w, 2);
  for (let x = 4; x < w; x += 16) { c.fillStyle = '#b3261e'; c.beginPath(); c.moveTo(x, 16); c.lineTo(x + 6, 9); c.lineTo(x + 12, 16); c.lineTo(x + 6, 23); c.fill(); c.fillStyle = '#e6d6a8'; c.fillRect(x + 5, 15, 2, 2); } }); t.repeat.set(4, 1); return t; })();
const ammoTex = (() => { const t = canvasTexL(64, 16, (c, w, h) => { c.fillStyle = '#4a3a22'; c.fillRect(0, 0, w, h); for (let x = 1; x < w; x += 6) { c.fillStyle = '#c8a040'; c.fillRect(x, 2, 4, 12); c.fillStyle = '#8a6a28'; c.fillRect(x, 2, 4, 3); } }); t.repeat.set(6, 1); return t; })();
function canvasTexL(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const BELT_M = new THREE.MeshStandardMaterial({ map: beltTex, roughness: .8 }), AMMO_M = new THREE.MeshStandardMaterial({ map: ammoTex, roughness: .5, metalness: .4 });
const HORN_M = [0xd8c8a0, 0x6a4a2a, 0x2a1e14].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .45 })), SHEATH_M = [0x6a4a2a, 0x2a2420, 0x8a6a3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 })), BRASS_M = new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: .35, metalness: .8 });
let TGEO = null, JGEO = null;
function dressYemeni(g, bones, kind) {
  const pick = a => a[Math.random() * a.length | 0];
  const head = bones.Head || bones.mixamorigHead, hips = bones.Pelvis || bones.mixamorigHips, chest = bones.Spine2 || bones.Spine1 || bones.mixamorigSpine2 || bones.Spine || hips;
  if (!head || !hips) return;
  TGEO = TGEO || turbanGeo(); JGEO = JGEO || jambiyaGeo();
  g.updateMatrixWorld(true);
  const at = (bone, mesh) => { mesh.castShadow = true; g.add(mesh); g.updateMatrixWorld(true); bone.attach(mesh); return mesh; };
  const H = head.getWorldPosition(new THREE.Vector3()), P = hips.getWorldPosition(new THREE.Vector3()), C = chest.getWorldPosition(new THREE.Vector3());
  // turban: wrapped cloth, its loose end down the back of the neck now and then
  const tM = pick(TURBANS), tur = new THREE.Mesh(TGEO, tM); tur.position.set(H.x, H.y + .12, H.z - .02); at(head, tur);
  if (Math.random() < .6) { const tl = new THREE.Mesh(ribbonGeo(.1, .06, .3, -.05), tM); tl.material.side = THREE.DoubleSide; tl.position.set(H.x - .06, H.y - .06, H.z - .1); tl.rotation.set(.15, .3, .15); at(head, tl); }
  // ma'awaz or thobe: smugglers always, our fighters about half the time
  if (kind === 'smug' || Math.random() < .5) {
    const thobe = Math.random() < .35, len = thobe ? .9 : .74, sk = new THREE.Mesh(skirtGeo(.19, thobe ? .24 : .22, len, thobe ? 9 : 7), thobe ? mat(0xe9e4d8) : pick(MAAWAZ));
    sk.material.side = THREE.DoubleSide; sk.position.set(P.x, P.y + .04, P.z); at(hips, sk);
  }
  // the wide embroidered belt with its jambiya at the front
  const bg = new THREE.CylinderGeometry(.2, .205, .075, 24, 1, true), belt = new THREE.Mesh(bg, BELT_M); belt.scale.set(1, 1, .78); belt.position.set(P.x, P.y + .03, P.z); at(hips, belt);
  const jS = new THREE.Mesh(JGEO[0], pick(SHEATH_M)), jH = new THREE.Mesh(JGEO[1], pick(HORN_M)), col = new THREE.Mesh(new THREE.TorusGeometry(.024, .008, 6, 12), BRASS_M);
  jS.position.set(P.x, P.y + .05, P.z + .17); jS.rotation.z = .12; at(hips, jS);
  jH.position.set(P.x - .003, P.y + .05, P.z + .175); at(hips, jH);
  col.rotation.x = PI / 2; col.position.set(P.x - .002, P.y + .055, P.z + .175); at(hips, col);
  // shawl draped over the shoulders, its two ends hanging down the chest
  if (Math.random() < .65) {
    const sM = pick(SHAWL), dr = new THREE.Mesh(new THREE.TorusGeometry(.17, .045, 8, 18, PI * 1.15), sM); dr.rotation.set(PI / 2 - .25, 0, PI * 1.07); dr.scale.set(1.15, 1, .8); dr.position.set(C.x, C.y + .22, C.z - .02); at(chest, dr);
    for (const sx of [-.12, .12]) { const t = new THREE.Mesh(ribbonGeo(.1, .085, .42, .025), sM); t.material.side = THREE.DoubleSide; t.position.set(C.x + sx, C.y + .02, C.z + .14); t.rotation.z = -sx * .4; at(chest, t); }
  }
  // cartridge belt slung across the chest: a band of brass rounds that wraps round the body
  if (Math.random() < .4) {
    const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * .2, Math.cos(a) * .17, Math.sin(a) * .155)); } // round the chest, tilted shoulder to hip
    const crv = new THREE.CatmullRomCurve3(pts, true), ab = new THREE.Mesh(new THREE.TubeGeometry(crv, 40, .022, 6, true), AMMO_M);
    ab.position.set(C.x, C.y + .02, C.z + .01); at(chest, ab);
  }
}
function makeRifleman(outfit, kind = 'ally') {
  const R = RIG[kind], g = new THREE.Group(), m = SU.clone(R.model()); g.add(m); g.updateMatrixWorld(true);
  if (R.tint) m.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'atlas') { const t = ATLAS_VARIANTS[kind]; if (t) o.material = t; } });
  if (R.tint) { R.mats = R.mats || {}; m.traverse(o => { if (o.isMesh && /^(Top|Bottom|Hat)mat/.test(o.material.name)) { const k = o.material.name; if (!R.mats[k]) { R.mats[k] = o.material.clone(); R.mats[k].color.setHex(R.tint); } o.material = R.mats[k]; } }); }
  const bones = {}; m.traverse(o => { if (o.isBone) bones[o.name.replace(/_\d+$/, '').replace(/^Bip0?01_/, '')] = o; if (o.isMesh && o.material.name === 'rifle_man' && rifMats[outfit]) o.material = rifMats[outfit]; });
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rw = (b, axis, ang) => { b.getWorldQuaternion(qa); b.parent.getWorldQuaternion(qb); b.quaternion.copy(qb.invert().multiply(new THREE.Quaternion().setFromAxisAngle(ax.set(...axis), ang).multiply(qa))); b.updateMatrixWorld(true); };
  dressPerson(m);
  // legs: swing about the body's side axis, expressed in each bone's own frame
  const leg = n => { const b = bones[n]; if (!b) return null; const q = b.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0).applyQuaternion(q) }; };
  const L = R.thigh.map(leg), K = R.calf.map(leg);
  const legs = [new THREE.Object3D(), new THREE.Object3D()], tq = new THREE.Quaternion();
  const restY = m.position.y;
  const rig = {
    apply() { for (let i = 0; i < 2; i++) { const a = legs[i].rotation.x; if (L[i]) L[i].b.quaternion.copy(L[i].rest).multiply(tq.setFromAxisAngle(L[i].axis, a)); if (K[i]) K[i].b.quaternion.copy(K[i].rest).multiply(tq.setFromAxisAngle(K[i].axis, Math.max(0, -a) * 1.1)); } },
    // a walking or running gait: each thigh swings on its half of the cycle (negative = forward), the knee folds as the leg
    // comes through and stays a little soft on the ground, the hips sink with the stride and rise over the standing leg,
    // and a runner leans into it
    // a still pose (a hostage sitting on the ground): thighs (negative = forward), knees bent, the body lowered by dy
    pose(th, knee, dy) { for (let i = 0; i < 2; i++) { if (L[i]) L[i].b.quaternion.copy(L[i].rest).multiply(tq.setFromAxisAngle(L[i].axis, th)); if (K[i]) K[i].b.quaternion.copy(K[i].rest).multiply(tq.setFromAxisAngle(K[i].axis, knee)); } m.position.y = restY - dy; },
    gait(p, amp, run) {
      for (let i = 0; i < 2; i++) {
        const q = p + i * PI, th = -amp * Math.sin(q), sw = Math.max(0, Math.cos(q));
        const st = (1 - Math.min(1, amp / .15)) * (rig.up || 0); // standing to shoot: left foot forward, right foot back, knees soft
        const knee = amp * (.18 + (1.1 + run * 1.3) * sw * sw) + (amp > .02 ? .04 : 0) + st * (i ? .12 : .16);
        if (L[i]) L[i].b.quaternion.copy(L[i].rest).multiply(tq.setFromAxisAngle(L[i].axis, th + st * (i ? .1 : -.27)));
        if (K[i]) K[i].b.quaternion.copy(K[i].rest).multiply(tq.setFromAxisAngle(K[i].axis, knee));
      }
      const k = Math.min(1, amp / .35);
      m.position.y = restY - .9 * (1 - Math.cos(amp * .75)) - k * .025 + k * (.018 + run * .04) * Math.cos(2 * p);
      m.rotation.x = run * .13 * k;
      if (rig.gun && !rig.hold) { rig.gun.position.y = rig.gunY + m.position.y - restY; rig.gun.position.z = rig.gunZ + run * .1 * k; }
    }
  };
  // the code-built Yemeni dress is off at the owner's request (realistic models to come)
  if (false && kind !== 'merc') dressYemeni(g, bones, kind);
  // rifle held across the chest
  const gun = new THREE.Group(); gun.position.set(-.07, 1.27, .36); g.add(gun); rig.gun = gun; rig.gunY = 1.27; rig.gunZ = .36;
  // an AK-47 at its real proportions (0.88 m): wooden stock, stamped receiver with the rounded dust cover, curved
  // magazine ahead of the pistol grip, wooden handguards over the gas tube, front-sight tower and slant brake
  const gm = mat(0x1d1b19), wood = mat(0x6b3a1e);
  const cy = (r, len, m, y, z, rr = r) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rr, r, len, 8), m); c.rotation.x = PI / 2; c.position.set(0, y, z); gun.add(c); return c; };
  box(.046, .072, .3, gm, 0, 0, .15, gun); cy(.024, .28, gm, .03, .15);                    // receiver and dust cover
  box(.04, .03, .05, gm, 0, .045, .29, gun); box(.012, .012, .012, gm, 0, .062, .30, gun); // rear sight block and leaf
  box(.016, .01, .05, gm, .03, .02, .2, gun);                                              // charging handle
  box(.034, .09, .042, wood, 0, -.075, .06, gun).rotation.x = .28;                          // pistol grip
  box(.008, .008, .07, gm, 0, -.05, .1, gun); box(.008, .025, .008, gm, 0, -.04, .135, gun); // trigger guard
  for (const [y, z, a, h] of [[-.07, .17, .12, .08], [-.135, .19, .32, .07], [-.19, .225, .55, .06]]) box(.03, h, .062, gm, 0, y, z, gun).rotation.x = a; // curved magazine
  box(.052, .052, .2, wood, 0, -.01, .4, gun); box(.04, .03, .16, wood, 0, .045, .38, gun);  // lower and upper handguards
  cy(.011, .14, gm, .045, .53); box(.026, .05, .03, gm, 0, .025, .6, gun);                 // gas tube, gas block
  cy(.01, .2, gm, .005, .55); box(.022, .06, .02, gm, 0, .035, .64, gun); box(.006, .03, .006, gm, 0, .075, .64, gun); // barrel, front sight
  cy(.015, .045, gm, .005, .67, .013);                                                     // slant muzzle brake
  const st = box(.04, .085, .26, wood, 0, -.035, -.12, gun); st.rotation.x = .14;           // stock, dropping to the butt
  box(.044, .11, .014, gm, 0, -.055, -.25, gun).rotation.x = .14;                           // butt plate
  mergeByMaterial(gun, [], true);
  // seat the rifle in the hands as posed: the pistol grip in the right palm, the barrel laid along the line to the left
  // palm, so the support hand holds the handguard whatever the model's arm lengths
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, .02, .62); gun.add(muzzle);
  rig.hold = holdRifle(g, bones, gun); armWith(gun);
  rig.feet = [bones.L_Foot || bones.mixamorigLeftFoot, bones.R_Foot || bones.mixamorigRightFoot].filter(Boolean);
  if (!rig.hold) for (const [n, a, v] of R.pose) if (bones[n]) rw(bones[n], a, v);
  g.updateMatrixWorld(true);
  const bn = (...ns) => ns.map(k => bones[k]).find(Boolean), palm = (h, f) => { const p = h.getWorldPosition(new THREE.Vector3()); return f ? p.lerp(f.getWorldPosition(new THREE.Vector3()), .55) : p; };
  const hR = bn('R_Hand', 'mixamorigRightHand'), hL = bn('L_Hand', 'mixamorigLeftHand');
  if (!rig.hold && hR && hL) {
    const pR = palm(hR, bn('R_Finger2', 'R_Finger1', 'mixamorigRightHandMiddle1')), pL = palm(hL, bn('L_Finger2', 'L_Finger1', 'mixamorigLeftHandMiddle1'));
    g.worldToLocal(pR); g.worldToLocal(pL);
    const z = pL.clone().sub(pR); if (z.z < .05) z.z = .05; z.normalize().lerp(new THREE.Vector3(0, 0, 1), .25).normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    gun.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    gun.position.copy(pR).sub(new THREE.Vector3(0, -.045, .06).applyQuaternion(gun.quaternion));
    rig.gunY = gun.position.y; rig.gunZ = gun.position.z;
  }
  // let the renderer skip people outside the view (a padded sphere, so a raised arm never pops)
  m.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius = Math.max(o.boundingSphere.radius * 1.4, 1.4); o.frustumCulled = true; } });
  scene.add(g);
  return { g, legs, muzzle, rig, gun };
}
// the squad's bullet-proof vests, fixed to the chest bone so they turn and lean with the body
const VESTS = [[0x2e3a24, 0x222b1a], [0x1e2022, 0x2c2f31], [0x4a3c26, 0x372c1b]]; let vestN = 0, vestMat = null; const vestG = [];
// how deep the chest is, clothes and pouches included: the vest has to go round all of it
function chestDepth(c, p) {
  let a = Infinity, b = -Infinity; const v = new THREE.Vector3(), zs = [];
  c.g.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count, st = Math.max(1, n / 6000 | 0); for (let i = 0; i < n; i += st) { o.getVertexPosition(i, v); c.g.worldToLocal(o.localToWorld(v)); if (Math.abs(v.x - p.x) < .1 && Math.abs(v.y - p.y - .03) < .11 && Math.abs(v.z - p.z) < .4) zs.push(v.z); } });
  if (zs.length < 20) return [p.z - .118, p.z + .118]; zs.sort((x, y) => x - y); a = zs[zs.length * .01 | 0]; b = zs[zs.length * .99 | 0]; return [a, b];
}
function armour(c) {
  let chest = null; c.g.updateMatrixWorld(true); const B = {}; c.g.traverse(o => { if (o.isBone) B[o.name.replace(/_\d+$/, '').replace(/^Bip0?01_/, '')] = o; }); chest = B.Spine2 || B.mixamorigSpine2 || B.Spine1 || B.mixamorigSpine1; if (!chest) return c;
  const i = vestN++ % VESTS.length; vestG[i] = vestG[i] || plateCarrier(VESTS[i], true); vestMat = vestMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const v = new THREE.Mesh(vestG[i], vestMat), p = c.g.worldToLocal(chest.getWorldPosition(new THREE.Vector3())); v.name = 'vest'; const [z0, z1] = chestDepth(c, p), k = 1 + (Math.min(1.5, Math.max(1, (z1 - z0) / .236)) - 1) * .36; v.scale.set(1 + (k - 1) * .3, 1, k); v.position.set(p.x, p.y + .03, p.z + .01 + ((z0 + z1) / 2 - p.z - .016) * .3); v.castShadow = true; c.g.add(v); c.g.updateMatrixWorld(true); chest.attach(v); c.vest = v; return c;
}
function makeChar(kind) {
  if (kind === 'ally' && soldiers.length) return armour(makeRifleman(-1, 'soldier'));
  if ((kind === 'ally' || kind === 'smug') && people.length) return makeRifleman(-1, 'people');
  if (kind === 'ally' && rifModel) return makeRifleman(1 + (rifCount++ % 3));
  if (kind === 'merc' && mercModel) return makeRifleman(-1, 'merc');
  if (kind === 'smug' && mercModel) return makeRifleman(-1, 'smug');
  const C = DRESS[kind], g = new THREE.Group(), pick = a => a[Math.random() * a.length | 0];
  const skin = mat(pick(SKIN)), beard = mat(pick(BEARD)), boot = mat(kind === 'smug' ? 0x3a2a1c : 0x241c15);
  const civil = kind === 'smug', jacket = civil ? mat(pick(JACKET)) : C.body, thobe = mat(pick(THOBE));
  const legs = [];
  for (const sx of [-.12, .12]) {
    const l = new THREE.Group(); l.position.set(sx, .92, 0); g.add(l);
    if (civil) { blob(SPH, skin, .06, .05, .06, 0, -.86, .02, l); box(.12, .05, .26, mat(0x4a3424), 0, -.89, .05, l); } // bare ankles and sandals under the ma'awaz
    else {
      box(.19, .46, .21, C.body, 0, -.22, 0, l);            // thigh
      box(.16, .42, .18, C.body, 0, -.62, .01, l);          // shin
      box(.17, .14, .28, boot, 0, -.86, .05, l);            // boot
      box(.18, .05, .3, mat(0x14100c), 0, -.93, .05, l);    // sole
    }
    legs.push(l);
  }
  if (civil) {
    // ma'awaz (wrap skirt) or thobe, belt with jambiya, tailored jacket on top
    const skirtM = Math.random() < .5 ? C.legs : thobe;
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(.24, .29, .86, 12), skirtM); sk.position.y = .5; sk.castShadow = true; g.add(sk);
    box(.48, .08, .3, mat(0x3b2a1a), 0, .96, 0, g);
    const j = box(.07, .26, .05, mat(0xb08a3c), .03, .9, .19, g); j.rotation.z = .5;
  } else box(.46, .22, .27, C.body, 0, .98, 0, g);          // hips
  // torso: waist then broader chest, shoulders rounded
  box(.42, .3, .25, civil ? thobe : C.body, 0, 1.18, 0, g);
  box(.52, .3, .29, civil ? jacket : C.body, 0, 1.43, 0, g);
  for (const sx of [-.27, .27]) blob(SPH, civil ? jacket : C.body, .1, .09, .12, sx, 1.53, 0, g);
  if (civil) { box(.13, .5, .02, thobe, 0, 1.3, .15, g); for (const sx of [-.2, .2]) box(.05, .6, .3, jacket, sx, 1.3, 0, g); } // shirt front between the jacket lapels
  else {
    box(.55, .44, .33, C.vest, 0, 1.33, 0, g);               // plate carrier / chest rig
    for (const sx of [-.16, 0, .16]) box(.12, .15, .06, mat(kind === 'merc' ? 0x4e4836 : 0x5a5a3c), sx, 1.22, .19, g); // magazine pouches
    box(.4, .06, .05, mat(0x2a2a22), 0, 1.5, .17, g);
  }
  // neck and head
  const nk = new THREE.Mesh(CYL, skin); nk.scale.set(.065, .12, .065); nk.position.y = 1.62; g.add(nk);
  const hd = new THREE.Group(); hd.position.y = 1.76; g.add(hd);
  blob(SPH, skin, .11, .135, .12, 0, 0, 0, hd);
  blob(SPH, skin, .03, .045, .03, 0, -.01, .12, hd);                         // nose
  for (const sx of [-.045, .045]) { box(.03, .012, .01, mat(0x0d0b0a), sx, .03, .113, hd); box(.05, .012, .01, beard, sx, .06, .112, hd); } // eyes, brows
  for (const sx of [-.11, .11]) blob(SPH, skin, .02, .035, .025, sx, .005, 0, hd); // ears
  if (Math.random() < .85) { blob(SPH, beard, .105, .08, .1, 0, -.075, .03, hd); box(.07, .014, .01, beard, 0, -.03, .118, hd); } // beard and moustache
  if (C.helmet) {
    blob(SPH, C.head, .135, .12, .145, 0, .02, -.005, hd).geometry = HELM;
    box(.08, .05, .04, mat(0x1a1a1a), 0, .1, .135, hd);                        // NVG mount
    for (const sx of [-.1, .1]) box(.012, .1, .02, mat(0x2a2a22), sx, -.04, .03, hd); // chin straps
  } else {
    // shemagh wrapped as a turban, loose tail over the shoulder
    const wr = new THREE.Mesh(new THREE.TorusGeometry(.105, .045, 8, 16), C.head); wr.rotation.x = PI / 2; wr.position.y = .07; wr.castShadow = true; hd.add(wr);
    blob(SPH, C.head, .11, .06, .115, 0, .1, 0, hd);
    box(.09, .28, .04, C.head, -.09, -.17, -.1, hd).rotation.z = .15;
  }
  // arms in a firing grip: upper arm, forearm, hand
  const arm = (sx, ry, rx, len2, hx, hz) => {
    const sh = new THREE.Group(); sh.position.set(sx, 1.5, .02); sh.rotation.set(rx, ry, 0); g.add(sh);
    const sleeve = civil ? jacket : C.body;
    box(.12, .12, .3, sleeve, 0, 0, .15, sh);
    const el = new THREE.Group(); el.position.set(0, 0, .3); el.rotation.y = -ry * 1.4; sh.add(el);
    box(.1, .1, len2, sleeve, 0, 0, len2 / 2, el);
    blob(SPH, skin, .05, .045, .06, 0, 0, len2 + .03, el);
  };
  arm(.25, -.35, .25, .26); arm(-.24, .5, .18, .3);
  // rifle: receiver, barrel, curved magazine, stock, grip
  const gun = new THREE.Group(); gun.position.set(.06, 1.38, .52); g.add(gun);
  const gm = mat(0x1d1b19), wood = mat(0x6b3a1e);
  box(.06, .1, .45, gm, 0, 0, 0, gun); box(.025, .025, .38, gm, 0, .02, .4, gun); box(.06, .06, .2, wood, 0, -.01, .2, gun);
  box(.05, .16, .07, gm, 0, -.11, .07, gun).rotation.x = -.35; box(.05, .1, .05, wood, 0, -.08, -.12, gun).rotation.x = .3;
  box(.05, .09, .3, wood, 0, -.02, -.36, gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(.06, 1.4, .98); g.add(muzzle);
  scene.add(g);
  return { g, legs, muzzle };
}

const npcs = [];
// nobody starts inside a wall or a house: the nearest clear ground is used instead
const walled = (x, z) => { const h = hAt(x, z); return solids.some(s => x > s.x0 - .4 && x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4 && s.y1 > h + .5 && s.y0 < h + 1.7); };
function clearSpot(x, z) {
  if (!walled(x, z)) return [x, z];
  for (let r = 1; r < 24; r += .8) for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2 + r, p = x + Math.cos(a) * r, q = z + Math.sin(a) * r; if (Math.abs(p) < PLAY - 8 && Math.abs(q) < PLAY - 8 && hAt(p, q) > seaY + .3 && !walled(p, q)) return [p, q]; }
  return [x, z];
}
function spawnNpc(team, kind, x, z, opts = {}) {
  if (team === 'enemy' && opts.y == null) [x, z] = clearSpot(x, z);
  const m = makeChar(kind);
  const n = {
    team, kind, ...m, pos: new THREE.Vector3(x, opts.y ?? hAt(x, z), z), home: new THREE.Vector3(x, 0, z),
    yaw: rnd(0, 6), hp: team === 'ally' ? 160 : kind === 'merc' ? 110 : 90, alive: true, downed: false,
    alerted: false, react: 0, think: rnd(0, .3), target: null, last: null, fireCd: rnd(.5, 1.5), burst: 3,
    walk: 0, goal: null, wait: rnd(0, 3), roof: opts.y != null, truck: null, deadT: 0, slot: opts.slot ?? 0,
    acc: team === 'ally' ? 1 : kind === 'merc' ? 1 : .8, dmg: team === 'ally' ? 28 : kind === 'merc' ? 7 : 6,
    rpm: kind === 'merc' ? 700 : 600, name: team === 'ally' ? opts.name : kind === 'merc' ? 'غازٍ' : 'مهرّب', flee: 0, cryT: 0
  };
  if (opts.role) { // the squad's roles (SQUAD in core.js)
    n.role = opts.role; n.img = opts.img;
    if (n.role === 'sniper') Object.assign(n, { acc: 1.8, dmg: 95, rpm: 40 });
    if (n.role === 'heavy') Object.assign(n, { acc: .95, dmg: 22, rpm: 650, hp: 200 });
    if (n.role === 'medic') n.hp = 150;
  }
  if (team === 'enemy' && LV.tough) { n.hp *= LV.tough; n.acc *= 1.15; n.dmg = Math.round(n.dmg * 1.25); }
  n.mhp = n.hp;
  npcs.push(n); return n;
}


// drive a character's legs from its ground speed (m/s): cadence rises with speed, stride length follows from it so the
// feet keep pace with the ground, and the swing eases in and out when it starts or stops
function stepGait(n, sp, dt) {
  const f = Math.min(3.2, Math.max(1.7, 1.6 + .22 * sp)), run = Math.min(1, Math.max(0, (sp - 2.5) / 3));
  const goal = sp > .05 ? Math.min(.6, Math.max(.2, Math.asin(Math.min(.62, sp / f / 1.8)))) : 0;
  n.gA = (n.gA || 0) + (goal - (n.gA || 0)) * Math.min(1, dt * 8);
  if (sp > .05) n.phase = (n.phase || 0) + dt * PI * f;
  else if (n.gA < .02) n.phase = 0;
  if (n.rig && n.rig.hold) { // rifle at the shoulder in a fight, lowered across the body otherwise
    n.hk = n.hk ?? 0; const up = n.target || n.puppet || n.truck || (n.alerted && sp < 3) ? 1 : 0; n.hk += (up - n.hk) * Math.min(1, dt * 7); if (Math.abs(up - n.hk) < .004) n.hk = up;
    n.ht = (n.ht || 0) + dt; n.rig.hold(n.hk, n.ht); n.rig.up = n.hk;
  }
  if (n.rig && n.rig.gait) n.rig.gait(n.phase || 0, n.gA, run);
  else { const sw = Math.sin(n.phase || 0) * n.gA; n.legs[0].rotation.x = sw; n.legs[1].rotation.x = -sw; }
}
export { updateFeet, stepGait, peopleReady, matCache, mat, camoTex, plaidTex, tm, DRESS, SKIN, BEARD, THOBE, JACKET, SPH, HELM, CYL, blob, OUTFITS, rifModel, SU, rifMats, rifReady, RIF_POSE, mercModel, mercReady, MERC_POSE, RIG, rifCount, makeRifleman, makeChar, npcs, spawnNpc };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  mat: { get: () => mat, enumerable: true },
  npcs: { get: () => npcs, enumerable: true },
});
