// src/vehicles/enemy.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeByMaterial, $, PI, WEAPONS, camera, canvas, clamp, isTouch, rnd, scene, later, FOES, LV } from '../core.js';
import { PLAY, box, hAt, roadA, roadB, seaY, solids, startPos, village } from '../levels/terrain.js';
import { _c, _v, los } from '../weapons/rays.js';
import { explode, puff, shake, tracer, __set_shake } from '../fx.js';
import { sfx } from '../audio.js';
import { mat, npcs, spawnNpc } from '../characters.js';
import { hurtTruck, placeTruck, trucks } from './trucks.js';
import { street, streetPt, streetS, laneLat } from '../levels/streets.js';
import { splitWheels } from './realcars.js';
// ---- the mercenary commander's black SUV: he rides on the roof and runs when you close in ----
// Land Cruiser 300 model: "2022-toyota-land-cruiser-300-vxr" by 007 (sketchfab.com/tangwang920), CC BY 4.0; interior, engine and badges removed, simplified
// Land Cruiser 79 pickup: "Toyota Land Cruiser 2016 شاص 76" by DR1KING100K (sketchfab.com/DR1KING100K), CC BY 4.0; rims, badge and textures removed, simplified, repainted
import { dress, carGlass } from './carlook.js';
let shasModel = null;
const shasMats = (() => {
  const S = (c, r = .6, m = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const glass = Object.assign(S(0x0b1116, .04, .9), { name: 'glass' }), tyre = dress(S(0x1a1a1b, .95, 0), 'tyre'), trim = S(0x2b2b2b, .7, .1), metal = S(0x9a9a95, .35, .7);
  return { _: trim, window_glass: glass, back_glass: glass, glass, material_10: tyre, vehicle_generic_5tyrewallblack: tyre, vehicle_generic_434tyrewallblack: dress(S(0xb4b4ae, .45, .35), 'rim'),
    dinghyblack: S(0x2a2a27, .85, .05), chrome: metal, SILVER: metal, iT_mattmetal__PAINT_4: metal, red_3dad: S(0xa01010, .4, .1), RED_7ZAM: S(0xa01010, .4, .1),
    HEADLIGHT_ORANGE: S(0xe08a20, .4, .1), material: S(0x8a7a5c, .9, 0), carpaint: S(0xc9b48c) };
})();
const shasReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/shas.glb', g => {
  const root = g.scene, bb = new THREE.Box3().setFromObject(root), k = 5.3 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k + .04);
  const BODY = new THREE.MeshStandardMaterial({ name: 'body', metalness: .4, roughness: .34, envMapIntensity: 1.2 });
  root.traverse(o => { if (o.isMesh) o.material = o.material.name === 'body' ? BODY : (shasMats[o.material.name] || shasMats._); });
  shasModel = new THREE.Group(); shasModel.add(root);
  const sw = splitWheels(shasModel, { r: .47, cy: .54, z: [-1.26, 1.84] }); mergeByMaterial(shasModel, sw, true);
  shasModel.traverse(o => { if (o.isMesh && o.material.name === 'glass') { o.material = carGlass(o); o.castShadow = false; } }); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
// old camo Hilux technical: "TOYOTA DO AFEGANISTÃO (LOW POLY)" by lm9241221 (sketchfab.com/lm9241221), CC BY 4.0; its fixed gun and ground disc removed
// first-person AKM: "AK-47" by Lokeig (sketchfab.com/lokeig), CC BY-NC 4.0 (free, non-commercial use only); normal map dropped
let akModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/ak.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // the model's barrel points along +x; the view model's points along -z
  r.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.side = THREE.FrontSide; } });
  akModel = new THREE.Group(); akModel.add(r); akModel.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.kind === 'ak') later.buildViewModel('ak');
})).catch(() => {});
// first-person SVD: "SVD 63 - Dragunov" by Lokeig (sketchfab.com/lokeig), CC BY-NC 4.0 (free, non-commercial use only); spare scope removed, textures downsized
// first-person M4A1: "M4A1 01 FBX" by Jeyhun1985 (sketchfab.com/Jeyhun1985), CC BY 4.0; sling removed, mesh simplified
let m4Model = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/m4.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) { o.castShadow = false; const c = o.material.color; if (c.r + c.g + c.b < .05) c.setHex(0x1c1d1f); o.material.roughness = .5; o.material.metalness = .45; } });
  m4Model = new THREE.Group(); m4Model.add(r); m4Model.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.kind === 'm4') later.buildViewModel('m4');
})).catch(() => {});
// first-person machine gun: "M60 Machine Gun - Vietnam War" by Kingy (sketchfab.com/kingy), CC BY-NC 4.0 (free, non-commercial use only); display copy removed, textures downsized
let m60Model = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/m60.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  m60Model = new THREE.Group(); m60Model.add(r); m60Model.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.kind === 'pkm' && !later.curW().def.model) { later.buildViewModel('pkm'); $('wn').textContent = later.curW().def.name; }
})).catch(() => {});
// first-person PKM: "PKM" by Ivan Norman (sketchfab.com/vanidza), CC BY-NC 4.0 (free, non-commercial use only); textures downsized
let pkModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/pk.glb', gl => {
  const r = gl.scene; r.rotation.y = PI;                           // muzzle along +z in the model
  r.traverse(o => { if (o.name === 'box') o.quaternion.identity(); if (o.isMesh) o.castShadow = false; }); // level the tilted barrel
  pkModel = new THREE.Group(); pkModel.add(r); pkModel.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.model === 'pk') later.buildViewModel('pkm', 'pk');
})).catch(() => {});
// RPG-7: "RPG 7 ( Free Model )" by javadbayat (sketchfab.com/javadbayat), CC BY 4.0; LAW: "LAW Light Anti-Tank weapon M72" by Vziuh (sketchfab.com/Vziuh), CC BY 4.0
// (the LAW scene's closed copy removed; both converted and downsized)
let rpgModel = null, lawModel = null;
for (const [file, set, rot, kind] of [['models/rpg.glb', m => rpgModel = m, PI / 2, 'rpg'], ['models/law.glb', m => lawModel = m, PI, 'law']])
  import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load(file, gl => {
    const r = gl.scene; r.rotation.y = rot;
    r.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true); set(m);
    if (later.player.weapons?.length && later.curW().def.kind === kind) later.buildViewModel(kind);
  })).catch(() => {});
// .50 cal sniper: "Palestinian Ghoul Sniper" by Ahmad Qasem (sketchfab.com/ahmadqasem), CC BY 4.0; textures downsized
let amrModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/amr.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  amrModel = new THREE.Group(); amrModel.add(r); amrModel.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.kind === 'amr') later.buildViewModel('amr');
})).catch(() => {});
let svdModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/svd.glb', gl => {
  const r = gl.scene; r.rotation.y = -PI / 2;                    // barrel along -x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  svdModel = new THREE.Group(); svdModel.add(r); svdModel.updateMatrixWorld(true);
  if (later.player.weapons?.length && later.curW().def.kind === 'sn') later.buildViewModel('sn');
})).catch(() => {});
let hiluxModel = null;
const hiluxReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/hilux.glb', g => {
  const root = g.scene, bb = new THREE.Box3().setFromObject(root), k = 5.0 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
  const seen = new Set(); root.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.name === 'FrontColor') { o.material = shasMats._; return; }
    if (seen.has(m)) return; seen.add(m); if (/Mirror/.test(m.name)) return;
    m.metalnessMap = null; m.metalness = Math.min(m.metalness, .1); if (m.map && !/Glass|Szyby/.test(m.name)) m.color.multiplyScalar(1.5); }); // the file marks every part as bare metal, which left the truck almost black
  hiluxModel = new THREE.Group(); hiluxModel.add(root);
  const hw = splitWheels(hiluxModel, { r: .4, cy: .4, z: [-1.15, 1.65] }); mergeByMaterial(hiluxModel, hw); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
let suvModel = null;
// loaded on demand: where the loader or the model is unavailable the game simply runs without the SUV
const suvReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/suv.glb', g => {
  const root = g.scene, glass = new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: .05, metalness: .7 });
  const paint = new THREE.MeshStandardMaterial({ name: 'body', color: 0x101113, roughness: .28, metalness: .55 });
  root.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true;
    const n = o.material.name || '';
    if (/1350010001/.test(n)) o.material = paint;
    else if (/Glass_011/.test(n)) o.material = glass;
    else { o.material.transparent = /Light/.test(n); o.material.opacity = 1; o.material.alphaTest = /Grid|Rim/.test(n) ? .4 : 0; o.material.depthWrite = true; }
  });
  const bb = new THREE.Box3().setFromObject(root), k = 4.98 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
  suvModel = new THREE.Group(); suvModel.add(root); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
let boss = null;
// ---- ballistic missile launchers on both sides: "Iskander-M (low-poly)" by Inmate (sketchfab.com/Inmate3108), CC BY 4.0 ----
let iskModel = null;
const iskReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/isk.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = 13 / (bb.max.z - bb.min.z);
  m.scale.setScalar(k); m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m);
  r.position.set(-(bb.min.x + bb.max.x) / 2 / k, -bb.min.y / k, -(bb.min.z + bb.max.z) / 2 / k); m.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(m);
  r.traverse(o => { if (o.isMesh && new THREE.Box3().setFromObject(o).max.y > bb.max.y * .85) o.userData.missile = true; });
  iskModel = m; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const launchers = [], missiles = [];
function spawnLaunchers() {
  if (!iskModel) return;
  for (const s of missiles) scene.remove(s.m); missiles.length = 0;
  launchers.length = 0;
  const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize();
  const free = (x, z) => Math.abs(x) < PLAY - 15 && Math.abs(z) < PLAY - 15 && hAt(x, z) > seaY + .5
    && !solids.some(o => x > o.x0 - 9 && x < o.x1 + 9 && z > o.z0 - 9 && z < o.z1 + 9)
    && !trucks.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 12)
    && Math.abs(hAt(x + dir.x * 6, z + dir.y * 6) - hAt(x - dir.x * 6, z - dir.y * 6)) < 2.2 && Math.abs(hAt(x + dir.y * 3, z - dir.x * 3) - hAt(x - dir.y * 3, z + dir.x * 3)) < 1.4;
  for (const [team, bx, bz, r0, r1] of [['enemy', village.x, village.z, 55, 90], ['ally', startPos.x, startPos.z, -24, -14]]) {
    let x = null, z = null;
    for (let i = 0; i < 400 && x === null; i++) {
      const f = rnd(r0, r1) * (i < 200 ? 1 : 1.3), side = rnd(-1, 1) * (team === 'ally' ? 14 : 30) * (1 + i / 200);
      const px = bx + dir.x * f + dir.y * side, pz = bz + dir.y * f - dir.x * side;
      if (free(px, pz)) { x = px; z = pz; }
    }
    if (x === null) continue;
    const g = iskModel.clone(true); scene.add(g);
    const mis = []; g.traverse(o => { if (o.userData.missile) mis.push(o); });
    const t = { g, wheels: [], turret: new THREE.Object3D(), gun: new THREE.Object3D(), muzzle: new THREE.Object3D(), pos: new THREE.Vector3(x, hAt(x, z), z),
      yaw: Math.atan2(dir.x, dir.y) + (team === 'enemy' ? PI : 0) + rnd(-.3, .3), speed: 0, hp: 750, team, launcher: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0,
      box: [1.5, 3.4, 6.4], top: 3.4, mis, misT: rnd(22, 32), reloadT: 0, revealed: false };
    trucks.push(t); launchers.push(t); placeTruck(t, 0); t.g.updateMatrixWorld(true);
  }
}
function missileMesh() {
  const g = new THREE.Group(), c = new THREE.MeshStandardMaterial({ color: 0x3c4434, roughness: .6, metalness: .3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, 5.4, 12), c); body.rotation.x = PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.46, 1.8, 12), c); nose.rotation.x = PI / 2; nose.position.z = 3.6; g.add(nose);
  for (let k = 0; k < 4; k++) { const f = box(.06, 1.1, 1.1, c, 0, 0, -2.4, g); f.rotation.z = k * PI / 2; f.position.set(Math.sin(k * PI / 2) * .7, Math.cos(k * PI / 2) * .7, -2.3); }
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffb04a, blending: THREE.AdditiveBlending, depthWrite: false })); fl.scale.set(2.6, 2.6, 1); fl.position.z = -3.3; g.add(fl);
  scene.add(g); return g;
}
function launchMissile(L, T, byPlayer) {
  const S = new THREE.Vector3(0, 9.5, -5.2).applyMatrix4(L.g.matrixWorld);
  const hid = L.mis.find(m => m.visible); if (hid) hid.visible = false;
  if (!L.mis.some(m => m.visible)) L.reloadT = 30;
  const dist = Math.hypot(T.x - S.x, T.z - S.z), H = clamp(dist * .38, 90, 240), ft = clamp(dist / 60, 6, 12);
  const m = missileMesh(); m.position.copy(S);
  missiles.push({ m, S: S.clone(), T: T.clone(), H, ft, t: 0, byPlayer, team: L.team });
  for (let i = 0; i < 22; i++) puff(_v.copy(S).add(new THREE.Vector3(rnd(-3, 3), rnd(-8, 0), rnd(-3, 3))), { color: i % 3 ? 0xd9d0c2 : 0xb7ab98, size: rnd(2.5, 4.5), life: rnd(2.5, 4.5), grow: 3, op: .6, vel: new THREE.Vector3(rnd(-2, 2), rnd(0, 3), rnd(-2, 2)) });
  for (let i = 0; i < 8; i++) puff(_v.copy(S).add(new THREE.Vector3(rnd(-1, 1), rnd(-4, 0), rnd(-1, 1))), { color: 0xffa040, size: rnd(1.5, 3), life: .5, add: true });
  const pd = camera.position.distanceTo(S); sfx('boom', pd, 1.5); setTimeout(() => sfx('jet', pd, .8), 200); __set_shake(Math.max(shake, clamp(1 - pd / 120, 0, .6)));
}
function updateMissiles(dt) {
  for (let i = missiles.length - 1; i >= 0; i--) {
    const s = missiles[i]; s.t += dt; const u = Math.min(1, s.t / s.ft);
    const p = new THREE.Vector3().lerpVectors(s.S, s.T, u); p.y += s.H * 4 * u * (1 - u);
    if (p.distanceToSquared(s.m.position) > 1e-6) s.m.lookAt(p);
    s.m.position.copy(p);
    if (Math.random() < dt * 45) puff(_v.copy(p), { color: 0xd6cdbf, size: rnd(1.4, 2.4), life: rnd(2, 3.5), grow: 2.4, op: .45 });
    if (!s.byPlayer && s.ft - s.t < 5 && Math.random() < dt * 10) puff(_v.copy(s.T).add(new THREE.Vector3(rnd(-.4, .4), .5, rnd(-.4, .4))), { color: 0xd8342a, size: 2, life: 2.5, grow: 3, op: .75, vel: new THREE.Vector3(rnd(-.4, .4), 2.2, rnd(-.4, .4)) });
    if (!s.byPlayer && !s.warn2 && s.ft - s.t < 3) { s.warn2 = true; if (later.player.pos.distanceTo(s.T) < 30) later.say('الصاروخ سيسقط عندك! ابتعد الآن'); }
    if (u >= 1) { explode(s.T.clone().setY(hAt(s.T.x, s.T.z) + .5), 15, 300, s.byPlayer, true); scene.remove(s.m); missiles.splice(i, 1); }
  }
}
function updateLaunchers(dt) {
  if (later.player.misCd > 0) later.player.misCd -= dt;
  const P = later.player.vehicle ? later.player.vehicle.pos : later.player.pos;
  for (const L of launchers) {
    if (L.wrecked) continue;
    if (L.reloadT > 0 && (L.reloadT -= dt) <= 0) for (const m of L.mis) m.visible = true;
    if (L.team !== 'enemy' || later.ships?.some(s => s.alive && !s.small)) continue; // while the fleet is afloat the missiles come from the sea
    const d = Math.hypot(P.x - L.pos.x, P.z - L.pos.z);
    if (d > 650 || d < 50 || !L.mis.some(m => m.visible)) continue;
    if ((L.misT -= dt) > 0) continue;
    L.misT = rnd(40, 55);
    const ally = launchers.find(o => o.team === 'ally' && !o.wrecked);
    const T = ally && Math.random() < .3 ? ally.pos.clone().add(new THREE.Vector3(rnd(-8, 8), 0, rnd(-8, 8))) : P.clone().add(new THREE.Vector3(rnd(-14, 14), 0, rnd(-14, 14)));
    T.y = hAt(T.x, T.z);
    launchMissile(L, T, false); L.revealed = true;
    later.feed('⚠️ منصة العدو أطلقت صاروخًا باليستيًا! ابتعد عن الدخان الأحمر');
    later.say('صاروخ قادم! ابتعد عن الدخان الأحمر');
  }
}
// ---- FPV suicide drones: "FPV-dron_NonStop" by Viktor_ (sketchfab.com/Viktor.Zhuravlev), CC BY 4.0; mesh simplified ----
let fpvModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/fpv.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = .9 / (bb.max.x - bb.min.x); m.scale.setScalar(k); m.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(m); r.position.sub(bb.getCenter(new THREE.Vector3()).divideScalar(k));
  fpvModel = m;
})).catch(() => {});
const drones = [];
function makeDrone() {
  let g;
  if (fpvModel) g = fpvModel.clone(true);
  else { g = new THREE.Group(); const dk = mat(0x1d1f1b); box(.55, .03, .06, dk, 0, 0, 0, g).rotation.y = PI / 4; box(.55, .03, .06, dk, 0, 0, 0, g).rotation.y = -PI / 4; box(.12, .1, .2, mat(0x2a6fb0), 0, .07, 0, g); }
  const w = new THREE.Group(); w.add(g); scene.add(w); return w;
}
function spawnDrone(team, from, tgt) {
  const g = makeDrone(); g.position.copy(from);
  const d = { g, pos: g.position, vel: new THREE.Vector3(0, 2, 0), team, tgt, life: team === 'ally' ? 32 : 45, dead: false, buzz: 0 };
  drones.push(d); return d;
}
function downDrone(d, byPlayer) {
  if (d.dead) return; d.dead = true;
  if (later.player.drone === d) endDrone();
  scene.remove(d.g); drones.splice(drones.indexOf(d), 1);
  explode(d.pos.clone(), 3.2, 60, byPlayer, false);
  for (let i = 0; i < 6; i++) puff(_v.copy(d.pos), { color: 0x2a2622, size: rnd(.3, .6), life: rnd(1, 2), grow: 1.5, op: .8, vel: new THREE.Vector3(rnd(-3, 3), rnd(-4, 1), rnd(-3, 3)) });
}
function blowDrone(d, into) {                                  // reached its target: full warhead
  if (d.dead) return; d.dead = true;
  if (later.player.drone === d) endDrone();
  scene.remove(d.g); drones.splice(drones.indexOf(d), 1);
  explode(d.pos.clone(), d.team === 'ally' ? 6.5 : 5, d.team === 'ally' ? 320 : 150, d.team === 'ally', !into); // in through a window the room burns and the house stays up
}
// a shot along o + d*t (t < maxT) that passes a drone brings it down
function shootDrones(o, d, maxT, byPlayer) {
  for (const dr of drones) {
    if (dr === later.player.drone) continue;
    later._b.copy(dr.pos).sub(o); const t = later._b.dot(d); if (t < 0 || t > maxT) continue;
    if (later._b.addScaledVector(d, -t).length() < .75) { downDrone(dr, byPlayer); if (byPlayer && dr.team === 'enemy') { later.feed('أسقطت درون العدو في الجو!'); later.__set_crossHitT(.12); } return true; }
  }
  return false;
}
function endDrone() {
  const d = later.player.drone; if (!d) return;
  later.player.drone = null; canvas.style.filter = ''; $('dronehud')?.classList.add('hide');
  camera.position.set(later.player.pos.x, later.player.pos.y + 1.62, later.player.pos.z);
  if (d.homeYaw != null) { later.player.yaw = d.homeYaw; later.player.pitch = d.homePitch; }
}
function callDrone() {
  $('air').classList.add('hide');
  if (later.player.drone) return;
  if (later.player.vehicle) return later.say('انزل من السيارة أولًا');
  if (later.player.droneCd > 0) return later.say('الدرون جاهز بعد ' + Math.ceil(later.player.droneCd) + ' ثانية');
  const f = later.camDir(new THREE.Vector3());
  const d = spawnDrone('ally', later.eyePos(new THREE.Vector3()).addScaledVector(f, 1.2).add(new THREE.Vector3(0, .6, 0)), null);
  d.vel.copy(f).multiplyScalar(8); d.homeYaw = later.player.yaw; d.homePitch = later.player.pitch;
  later.player.drone = d; later.player.droneCd = 35; later.player.ads = false; d.g.visible = false;
  if (!$('dronehud')) { const e = document.createElement('div'); e.id = 'dronehud'; e.style.cssText = 'position:absolute;left:50%;top:70px;transform:translateX(-50%);color:#9dff8a;font-weight:800;font-size:15px;text-shadow:0 1px 3px #000;pointer-events:none;z-index:5'; $('hud').appendChild(e); }
  $('dronehud').classList.remove('hide');
  later.say(isTouch ? 'أنت تقود الدرون: وجّهه بالسحب، وزر الإطلاق للتفجير' : 'أنت تقود الدرون: وجّهه بالفأرة، والنقر للتفجير');
}
function updateDrones(dt) {
  if (later.player.droneCd > 0) later.player.droneCd -= dt;
  // the enemy sends a suicide drone now and then while their side still fights
  if ((later.player.edT = (later.player.edT ?? rnd(30, 45)) - dt) <= 0) {
    later.player.edT = rnd(28, 45);
    const P = later.player.vehicle ? later.player.vehicle.pos : later.player.pos;
    if (npcs.some(n => n.team === 'enemy' && n.alive) && Math.hypot(P.x - village.x, P.z - village.z) < 420 && drones.filter(d => d.team === 'enemy').length < 2) {
      const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize(), side = rnd(-40, 40), f = rnd(40, 80);
      const x = village.x + dir.x * f + dir.y * side, z = village.z + dir.y * f - dir.x * side;
      const allies = npcs.filter(n => n.team === 'ally' && n.alive);
      const tgt = Math.random() < .7 || !allies.length ? later.player : allies[Math.random() * allies.length | 0];
      spawnDrone('enemy', new THREE.Vector3(x, hAt(x, z) + 30, z), tgt);
      later.feed('⚠️ درون انتحاري للعدو يقترب! صوّب عليه وأسقطه'); later.say('درون قادم! أسقطه');
    }
  }
  for (const d of [...drones]) { // a copy: one blast may bring down the drones flying beside it
    if (d.dead) continue; d.life -= dt;
    const gy = LV.navy ? Math.max(hAt(d.pos.x, d.pos.z), seaY) : hAt(d.pos.x, d.pos.z), lim = LV.navy && d.team === 'ally' ? 760 : PLAY; // ours may fly out to the fleet
    if (d === later.player.drone) {
      const f = later.camDir(later._d), sp = clamp(24 - later.input.my * 10, 12, 34);
      d.vel.lerp(f.multiplyScalar(sp), Math.min(1, dt * 4));
      $('dronehud').textContent = 'درون · البطارية ' + Math.max(0, Math.ceil(d.life)) + ' · ' + Math.round(d.pos.y - gy) + ' م';
      if (!later.player.alive) { endDrone(); }
    } else if (d.team === 'enemy') {
      if (d.tgt !== later.player && !(d.tgt && d.tgt.alive)) d.tgt = later.player;
      const aim = later.tgtPos(d.tgt, later._b), hd = Math.hypot(aim.x - d.pos.x, aim.z - d.pos.z);
      if (hd > 22) aim.y = Math.max(aim.y, gy) + 12;
      const want = aim.sub(d.pos).normalize().multiplyScalar(hd > 22 ? 21 : 25);
      d.vel.lerp(want, Math.min(1, dt * 2.2));
      if ((d.buzz -= dt) <= 0) { d.buzz = .5; const dd = camera.position.distanceTo(d.pos); if (dd < 90) sfx('gun', dd, .25, [2200, .45, .15]); }
      // allies near the drone try to shoot it down
      for (const n of npcs) if (n.team === 'ally' && n.alive && n.pos.distanceTo(d.pos) < 45 && Math.random() < dt * .12) { tracer(later._a.set(n.pos.x, n.pos.y + 1.4, n.pos.z), d.pos, .02); downDrone(d, false); later.feed(n.name + ' أسقط درون العدو'); break; }
      if (d.dead) continue;
    } else {                                              // our drone whose pilot let go: keep flying straight
    }
    const from = LV.navy && d.team === 'ally' ? later._a.copy(d.pos) : null; d.pos.addScaledVector(d.vel, dt);
    if (from) { const q = later.shipHit(from, d.pos); if (q) { d.pos.copy(q); blowDrone(d); continue; } }
    if (d.vel.lengthSq() > .01) { d.g.rotation.order = 'YXZ'; d.g.rotation.set(-clamp(d.vel.y / 30, -.6, .6) - .25, Math.atan2(d.vel.x, d.vel.z), 0); }
    // impact: ground, buildings, vehicles, people (our drone hits enemies; theirs hits us)
    let into = false, hit = d.pos.y < gy + .35 || d.life <= 0 || Math.abs(d.pos.x) > lim || Math.abs(d.pos.z) > lim;
    if (!hit) for (const o of solids) if (d.pos.x > o.x0 && d.pos.x < o.x1 && d.pos.z > o.z0 && d.pos.z < o.z1 && d.pos.y < (o.y1 ?? 99)) { hit = true; if (d.vel.lengthSq() > 1) into = later.roomShot(d.pos, _v.copy(d.vel).normalize().clone(), Infinity, 2); break; }
    if (!hit) for (const t of trucks) if (!t.wrecked && (t.tank ? later.inTank(t, d.pos, .5) : _v.copy(t.pos).setY(t.pos.y + 1.3).distanceTo(d.pos) < (t.launcher ? 4 : 2.6)) && (d.team === 'ally' ? t.team === 'enemy' : t.team !== 'enemy')) { hit = true; if (t.tank) later.hurtTruck(t, 950, d.team === 'ally'); break; } // the charge goes off against the thin roof armour
    if (!hit) for (const n of npcs) if (n.alive && (d.team === 'ally' ? n.team === 'enemy' : n.team === 'ally') && _v.set(n.pos.x, n.pos.y + 1, n.pos.z).distanceTo(d.pos) < 1.8) { hit = true; break; }
    if (!hit && d.team === 'enemy' && _v.set(later.player.pos.x, later.player.pos.y + 1, later.player.pos.z).distanceTo(d.pos) < 1.9) hit = true;
    if (hit) blowDrone(d, into);
  }
}
function callMissile() {
  $('air').classList.add('hide');
  const L = launchers.find(o => o.team === 'ally' && !o.wrecked);
  if (!L) return later.say(launchers.length ? 'منصة صواريخنا مدمّرة' : 'لا توجد منصة صواريخ في هذه المرحلة');
  if (later.player.misCd > 0) return later.say('الصاروخ جاهز بعد ' + Math.ceil(later.player.misCd) + ' ثانية');
  if (!L.mis.some(m => m.visible)) return later.say('المنصة تعيد التذخير');
  const E = launchers.find(o => o.team === 'enemy' && !o.wrecked);
  let T = later.aimGround();
  if (E && E.revealed && (!T || T.distanceTo(E.pos) < 60)) T = E.pos.clone();
  if (!T) return later.say(E ? 'صوّب على الأرض لتحديد الهدف، أو انتظر حتى تكشف منصة العدو' : 'صوّب على الأرض لتحديد الهدف');
  if (T.distanceTo(later.player.pos) < 30) return later.say('الهدف قريب جدًا منك!');
  T.add(new THREE.Vector3(rnd(-3, 3), 0, rnd(-3, 3))); T.y = hAt(T.x, T.z);
  launchMissile(L, T, true); later.player.misCd = 40;
  later.say(E && T.distanceTo(E.pos) < 12 ? 'أُطلق الصاروخ على منصة العدو' : 'أُطلق الصاروخ');
}
function spawnBoss() {
  if (!suvModel || boss) return;
  let x = village.x, z = village.z;
  for (let i = 0; i < 300; i++) {
    const a = rnd(0, PI * 2), r = rnd(14, 40), px = village.x + Math.cos(a) * r, pz = village.z + Math.sin(a) * r;
    if (solids.some(o => px > o.x0 - 4 && px < o.x1 + 4 && pz > o.z0 - 4 && pz < o.z1 + 4) || trucks.some(o => Math.hypot(o.pos.x - px, o.pos.z - pz) < 7)) continue;
    x = px; z = pz; break;
  }
  const g = suvModel.clone(true); scene.add(g);
  const t = { g, wheels: [], turret: new THREE.Object3D(), gun: new THREE.Object3D(), muzzle: new THREE.Object3D(), pos: new THREE.Vector3(x, hAt(x, z), z), yaw: rnd(0, PI * 2), speed: 0, hp: 900, team: 'enemy', boss: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0, box: [1.0, 1.95, 2.5], top: 1.95 };
  trucks.push(t); placeTruck(t, 0);
  // the leader drives, a bodyguard rides beside him; both sit inside (hidden) and die with the car, or by shots through the glass
  const n = spawnNpc('enemy', 'merc', x, z, { y: t.pos.y + 1, name: 'قائد الغزاة' });
  n.name = 'قائد الغزاة'; n.onCar = t; n.boss = true; n.inside = [.42, .45, .25]; n.hp = n.mhp = 420; n.acc *= 1.2; n.g.visible = false;
  const gd = spawnNpc('enemy', 'merc', x, z, { y: t.pos.y + 1 }); gd.name = 'حارس القائد'; gd.onCar = t; gd.inside = [-.42, .45, .25]; gd.hp = gd.mhp = 160; gd.g.visible = false;
  boss = t; t.rider = n;
}
function bossDrive(t, dt) {
  const P = later.player.vehicle ? later.player.vehicle.pos : later.player.pos, d = Math.hypot(P.x - t.pos.x, P.z - t.pos.z), n = t.rider;
  if (!t.run && (d < 110 || (n && n.alerted) || t.hp < 900)) { t.run = true; later.feed(FOES[LV.foe || 'ghuzat'].boss + ' يهرب بسيارته! طارده'); later.say('القائد يهرب! لحّقوه'); }
  // the engine gives out in the end: a man on foot could never catch the car, and the battle could not be won
  if (t.run && !t.broke && (t.runT = (t.runT || 0) + dt) > 75) {
    t.broke = true; later.feed('تعطلت سيارة القائد! نزلوا منها، اقضِ عليهم'); later.say('تعطلت سيارة القائد!');
    let k = 1; for (const o of npcs) if (o.onCar === t && o.alive) { o.inside = null; o.onCar = null; o.roof = null; o.g.visible = true; o.pos.set(t.pos.x + Math.cos(t.yaw) * 2.1 * k, 0, t.pos.z - Math.sin(t.yaw) * 2.1 * k); o.pos.y = hAt(o.pos.x, o.pos.z); o.alerted = true; k = -k; }
  }
  if (!t.run || t.broke || !n || !n.alive) { t.speed *= 1 - dt * 1.5; if (Math.abs(t.speed) > .05) moveVehicle(t, dt); return; }
  // run away from the player; slide along the map edge instead of stopping there
  let ax = t.pos.x - P.x, az = t.pos.z - P.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
  let tx = t.pos.x + ax * 70, tz = t.pos.z + az * 70;
  if (Math.abs(tx) > PLAY - 25) tx = Math.sign(tx) * (PLAY - 25), tz += (t.side || (t.side = Math.random() < .5 ? 1 : -1)) * 60;
  if (Math.abs(tz) > PLAY - 25) tz = Math.sign(tz) * (PLAY - 25), tx += (t.side || 1) * 60;
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; t.side = -(t.side || 1); }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += .9 * dt; }
  else {
    const want = d < 40 ? 17 : d > 200 ? 8 : 14, dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.6 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    t.speed += clamp(want * (Math.abs(dy) > 1.2 ? .55 : 1) - t.speed, -12 * dt, 7 * dt);
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
// ---- enemy technicals that patrol, chase and flee along the road ----
function moveVehicle(t, dt) {
  let nx = t.pos.x + Math.sin(t.yaw) * t.speed * dt, nz = t.pos.z + Math.cos(t.yaw) * t.speed * dt;
  let blocked = Math.abs(nx) > PLAY || Math.abs(nz) > PLAY || hAt(nx, nz) < seaY - .3;
  for (const s of solids) if (nx > s.x0 - 1.4 && nx < s.x1 + 1.4 && nz > s.z0 - 1.4 && nz < s.z1 + 1.4 && t.pos.y < s.y1 - 1) { blocked = true; break; }
  for (const o of trucks) if (o !== t && Math.hypot(o.pos.x - nx, o.pos.z - nz) < 3.6) { blocked = true; if (o.civ && Math.abs(t.speed) > 7 && !o.wrecked) hurtTruck(o, Math.abs(t.speed) * 6, false); break; }
  if (blocked) { t.speed *= -.25; t.stuck = (t.stuck || 0) + dt; } else { t.pos.x = nx; t.pos.z = nz; t.stuck = Math.max(0, (t.stuck || 0) - dt * .5); }
  for (const w of t.wheels) w.rotation.x += t.speed * dt / (w.userData.r || .42);
  // run-over
  if (!later.player.vehicle && later.player.alive && Math.abs(t.speed) > 5 && Math.hypot(later.player.pos.x - t.pos.x, later.player.pos.z - t.pos.z) < 2.6 && (t.hitCd || 0) <= 0) { later.hurtPlayer(40); t.hitCd = 1.2; __set_shake(Math.max(shake, .6)); }
  t.hitCd = (t.hitCd || 0) - dt;
}
function aiDrive(t, dt) {
  const P = later.player.vehicle ? later.player.vehicle.pos : later.player.pos, d = Math.hypot(P.x - t.pos.x, P.z - t.pos.z);
  t.seeT = (t.seeT || 0) - dt;
  if (t.seeT <= 0) { t.seeT = .5; t.sees = d < 75 || (d < 170 && los(later._a.set(t.pos.x, t.pos.y + 2.4, t.pos.z), _c.set(P.x, P.y + 1.5, P.z))); if (t.sees) t.alert = 8; }
  t.alert = (t.alert || 0) - dt;
  let tx, tz, want;
  if (t.hp < 280) { // flee away from the player
    const ax = t.pos.x - P.x, az = t.pos.z - P.z, l = Math.hypot(ax, az) || 1;
    tx = clamp(t.pos.x + ax / l * 60, -PLAY + 20, PLAY - 20); tz = clamp(t.pos.z + az / l * 60, -PLAY + 20, PLAY - 20); want = 14;
    if (!t.fledSaid && d < 150) { t.fledSaid = true; later.feed('سيارة العدو تهرب! طاردها'); }
  } else if (t.alert > 0 && later.player.vehicle && Math.abs(later.player.vehicle.speed) > 6) { // a real chase: you drive off, it runs you down
    const pv = later.player.vehicle, sp = Math.abs(pv.speed), fx = Math.sin(pv.yaw) * Math.sign(pv.speed), fz = Math.cos(pv.yaw) * Math.sign(pv.speed);
    t.side = t.side || (Math.random() < .5 ? 1 : -1);
    // aim for a point a little behind and off to one side of where you will be in a second, so its gunner has a clear shot
    const ahead = d > 40 ? sp * 1.4 : -9;
    tx = clamp(P.x + fx * ahead + fz * t.side * 6, -PLAY + 15, PLAY - 15); tz = clamp(P.z + fz * ahead - fx * t.side * 6, -PLAY + 15, PLAY - 15);
    want = Math.min(24, d > 30 ? sp + 6 : sp + (d > 14 ? 1 : -2));
    if (!t.chaseSaid && d < 120) { t.chaseSaid = true; later.feed('طقم للعدو يلاحقك!'); later.say('طقم وراك! ثبّت'); }
  } else if (t.alert > 0) { // chase: circle the player at fighting range
    t.orb = (t.orb || (Math.random() < .5 ? 1 : -1));
    const ang = Math.atan2(t.pos.z - P.z, t.pos.x - P.x) + t.orb * .55, R = later.player.vehicle ? 22 : 30;
    tx = clamp(P.x + Math.cos(ang) * R, -PLAY + 15, PLAY - 15); tz = clamp(P.z + Math.sin(ang) * R, -PLAY + 15, PLAY - 15); want = d > 60 ? 13 : 8;
  } else { // patrol up and down the road
    const ends = [Math.max(20, street.s0 - 30), Math.min(street.L - 25, (street.on ? street.s1 : street.L * .7))];
    const dir = t.wp ? 1 : -1, sT = streetS(t.pos.x, t.pos.z), sG = Math.abs(sT - ends[t.wp || 0]) > 22 ? sT + dir * 18 : ends[t.wp || 0]; // keep to its own carriageway
    const Q = streetPt(sG, laneLat(sG, dir));
    tx = Q.x; tz = Q.y; want = 7;
    if (Math.hypot(tx - t.pos.x, tz - t.pos.z) < 8) t.wp = t.wp ? 0 : 1;
  }
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += (t.orb || 1) * .9 * dt; }
  else {
    const dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.5 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    const tgt = want * (Math.abs(dy) > 1.2 ? .55 : 1);
    t.speed += clamp(tgt - t.speed, -12 * dt, (tgt > 14 ? 8 : 6) * dt); // pursuit pulls harder
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
export function __set_boss(v) { return (boss = v); }

export { pkModel, shasModel, shasMats, shasReady, akModel, m4Model, m60Model, rpgModel, lawModel, amrModel, svdModel, hiluxModel, hiluxReady, suvModel, suvReady, boss, iskModel, iskReady, launchers, missiles, spawnLaunchers, missileMesh, launchMissile, updateMissiles, updateLaunchers, fpvModel, drones, makeDrone, spawnDrone, downDrone, blowDrone, shootDrones, endDrone, callDrone, updateDrones, callMissile, spawnBoss, bossDrive, moveVehicle, aiDrive };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  downDrone: { get: () => downDrone, enumerable: true },
  drones: { get: () => drones, enumerable: true },
  hiluxModel: { get: () => hiluxModel, enumerable: true },
  shasMats: { get: () => shasMats, enumerable: true },
  shasModel: { get: () => shasModel, enumerable: true },
  suvModel: { get: () => suvModel, enumerable: true },
});
