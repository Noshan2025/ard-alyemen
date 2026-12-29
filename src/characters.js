// src/characters.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeByMaterial, LV, PI, canvasTex, rnd, scene, later } from './core.js';
import { box, hAt } from './levels/terrain.js';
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
  rifModel = root; ok(true);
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
  try { atlasSkinned(root, [['smug', n => /^(Top|Bottom|Hat)mat/.test(n), new THREE.Color(0x7f8f62)]]); } catch (e) { console.warn('atlas skipped', e); }
  mercModel = root; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const MERC_POSE = [['mixamorigRightArm', [0, 0, 1], 1.35], ['mixamorigRightArm', [1, 0, 0], -.35], ['mixamorigRightArm', [0, 1, 0], .1], ['mixamorigRightForeArm', [1, 0, 0], -1.45], ['mixamorigRightForeArm', [0, 1, 0], .15],
  ['mixamorigLeftArm', [0, 0, 1], -1.25], ['mixamorigLeftArm', [1, 0, 0], -.95], ['mixamorigLeftArm', [0, 1, 0], -.25], ['mixamorigLeftForeArm', [0, 1, 0], -.55], ['mixamorigLeftForeArm', [1, 0, 0], -.45]];
const RIG = {
  ally: { model: () => rifModel, pose: RIF_POSE, thigh: ['L_Thigh', 'R_Thigh'], calf: ['L_Calf', 'R_Calf'] },
  smug: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'], tint: 0x7f8f62 },
  merc: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'] }
};
let rifCount = 0;
// Yemeni dress over the base figure: a wrapped shemagh turban, a ma'awaz or thobe to the shins, the belt with its jambiya,
// a shawl over the shoulders and now and then a cartridge belt across the chest. Each piece rides on its bone.
const TURBANS = [['#efe9df', '#b3261e', '#b3261e'], ['#e0b31a', '#b3261e', '#7a2f1a'], ['#efe9df', '#1b1b1b', '#1b1b1b'], ['#2f7a3a', '#e0b31a', '#1b3a1b'], ['#c9b48a', '#7a3a24', '#3c2a1a'], ['#f4f1ea', '#d8d0bf', '#b0a890']].map(c => tm(plaidTex(...c)));
const MAAWAZ = [['#2f4a6b', '#e6e1d6', '#151515'], ['#5a3a2a', '#d9c27a', '#2a1a10'], ['#3a4a3a', '#c8b88a', '#1a1a1a'], ['#6b2a2a', '#e0c8a0', '#2a1010']].map(c => tm(plaidTex(...c)));
const SHAWL = [['#efe9df', '#b3261e', '#b3261e'], ['#d9c8a2', '#8a6a3a', '#5a4020'], ['#c8c0b0', '#6a6a6a', '#3a3a3a'], ['#b8a070', '#e8dcc0', '#7a5a30']].map(c => tm(plaidTex(...c)));
function dressYemeni(g, bones, kind) {
  const pick = a => a[Math.random() * a.length | 0], v = new THREE.Vector3();
  const head = bones.Head || bones.mixamorigHead, hips = bones.Pelvis || bones.mixamorigHips, chest = bones.Spine2 || bones.Spine1 || bones.mixamorigSpine2 || bones.Spine || hips;
  if (!head || !hips) return;
  g.updateMatrixWorld(true);
  const at = (bone, mesh) => { mesh.castShadow = true; g.add(mesh); g.updateMatrixWorld(true); bone.attach(mesh); return mesh; };
  const H = head.getWorldPosition(new THREE.Vector3()), P = hips.getWorldPosition(new THREE.Vector3()), C = chest.getWorldPosition(new THREE.Vector3());
  // turban
  const tM = pick(TURBANS), tor = new THREE.Mesh(new THREE.TorusGeometry(.11, .05, 8, 16), tM); tor.rotation.x = PI / 2; tor.position.set(H.x, H.y + .1, H.z - .01); at(head, tor);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.115, 10, 6, 0, PI * 2, 0, PI / 2), tM); cap.position.set(H.x, H.y + .1, H.z - .01); at(head, cap);
  if (Math.random() < .6) { const tail = new THREE.Mesh(new THREE.BoxGeometry(.1, .3, .03), tM); tail.position.set(H.x - .1, H.y - .08, H.z - .09); tail.rotation.z = .2; at(head, tail); }
  // ma'awaz or thobe: smugglers always, our fighters about half the time
  if (kind === 'smug' || Math.random() < .5) {
    const thobe = Math.random() < .35, len = thobe ? .78 : .62, sk = new THREE.Mesh(new THREE.CylinderGeometry(.21, .27, len, 12, 1, true), thobe ? mat(0xe9e4d8) : pick(MAAWAZ));
    sk.material.side = THREE.DoubleSide; sk.position.set(P.x, P.y - .05 - len / 2, P.z); at(hips, sk);
  }
  // belt and jambiya
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.19, .035, 6, 16), mat(0x5a3a1c)); belt.rotation.x = PI / 2; belt.scale.set(1, .75, 1); belt.position.set(P.x, P.y + .02, P.z); at(hips, belt);
  const jb = new THREE.Mesh(new THREE.BoxGeometry(.07, .26, .05), mat(Math.random() < .5 ? 0xb08a3c : 0x6a4a2a)); jb.position.set(P.x + .02, P.y - .03, P.z + .16); jb.rotation.z = .5; at(hips, jb);
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(.05, .09, .05), mat(0xd8c8a0)); hilt.position.set(P.x - .04, P.y + .09, P.z + .16); at(hips, hilt);
  // shawl over the shoulders
  if (Math.random() < .65) { const sM = pick(SHAWL), sh = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .3), sM); sh.position.set(C.x, C.y + .24, C.z - .01); at(chest, sh);
    for (const sx of [-.13, .13]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.1, .42, .03), sM); t.position.set(C.x + sx, C.y + .02, C.z + .15); at(chest, t); } }
  // cartridge belt across the chest
  if (Math.random() < .4) { const ab = new THREE.Mesh(new THREE.BoxGeometry(.07, .62, .05), mat(0x8a6a30)); ab.position.set(C.x, C.y + .02, C.z + .15); ab.rotation.z = .75; at(chest, ab); }
}
function makeRifleman(outfit, kind = 'ally') {
  const R = RIG[kind], g = new THREE.Group(), m = SU.clone(R.model()); g.add(m); g.updateMatrixWorld(true);
  if (R.tint) m.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'atlas') { const t = ATLAS_VARIANTS[kind]; if (t) o.material = t; } });
  if (R.tint) { R.mats = R.mats || {}; m.traverse(o => { if (o.isMesh && /^(Top|Bottom|Hat)mat/.test(o.material.name)) { const k = o.material.name; if (!R.mats[k]) { R.mats[k] = o.material.clone(); R.mats[k].color.setHex(R.tint); } o.material = R.mats[k]; } }); }
  const bones = {}; m.traverse(o => { if (o.isBone) bones[o.name.replace(/_\d+$/, '').replace(/^Bip001_/, '')] = o; if (o.isMesh && o.material.name === 'rifle_man' && rifMats[outfit]) o.material = rifMats[outfit]; });
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rw = (b, axis, ang) => { b.getWorldQuaternion(qa); b.parent.getWorldQuaternion(qb); b.quaternion.copy(qb.invert().multiply(new THREE.Quaternion().setFromAxisAngle(ax.set(...axis), ang).multiply(qa))); b.updateMatrixWorld(true); };
  for (const [n, a, v] of R.pose) if (bones[n]) rw(bones[n], a, v);
  // legs: swing about the body's side axis, expressed in each bone's own frame
  const leg = n => { const b = bones[n]; if (!b) return null; const q = b.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0).applyQuaternion(q) }; };
  const L = R.thigh.map(leg), K = R.calf.map(leg);
  const legs = [new THREE.Object3D(), new THREE.Object3D()], tq = new THREE.Quaternion();
  const rig = { apply() { for (let i = 0; i < 2; i++) { const a = legs[i].rotation.x; if (L[i]) L[i].b.quaternion.copy(L[i].rest).multiply(tq.setFromAxisAngle(L[i].axis, a)); if (K[i]) K[i].b.quaternion.copy(K[i].rest).multiply(tq.setFromAxisAngle(K[i].axis, Math.max(0, -a) * 1.1)); } } };
  if (kind === 'ally') dressYemeni(g, bones, kind); // the smugglers' model needs its own fitting first
  // rifle held across the chest
  const gun = new THREE.Group(); gun.position.set(-.07, 1.27, .36); g.add(gun);
  const gm = mat(0x1d1b19), wood = mat(0x6b3a1e);
  box(.06, .1, .45, gm, 0, 0, 0, gun); box(.025, .025, .38, gm, 0, .02, .4, gun); box(.06, .06, .2, wood, 0, -.01, .2, gun);
  box(.05, .16, .07, gm, 0, -.11, .07, gun).rotation.x = -.35; box(.05, .1, .05, wood, 0, -.08, -.12, gun).rotation.x = .3;
  box(.05, .09, .3, wood, 0, -.02, -.36, gun);
  mergeByMaterial(gun, [], true);
  // let the renderer skip people outside the view (a padded sphere, so a raised arm never pops)
  m.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius = Math.max(o.boundingSphere.radius * 1.4, 1.4); o.frustumCulled = true; } });
  const muzzle = new THREE.Object3D(); muzzle.position.set(-.07, 1.29, .82); g.add(muzzle);
  scene.add(g);
  return { g, legs, muzzle, rig, gun };
}
function makeChar(kind) {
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
function spawnNpc(team, kind, x, z, opts = {}) {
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


export { matCache, mat, camoTex, plaidTex, tm, DRESS, SKIN, BEARD, THOBE, JACKET, SPH, HELM, CYL, blob, OUTFITS, rifModel, SU, rifMats, rifReady, RIF_POSE, mercModel, mercReady, MERC_POSE, RIG, rifCount, makeRifleman, makeChar, npcs, spawnNpc };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  mat: { get: () => mat, enumerable: true },
  npcs: { get: () => npcs, enumerable: true },
});
