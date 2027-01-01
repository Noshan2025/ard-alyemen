// src/levels/cover.js — fighting positions that really stop bullets:
//  Yemeni dry-stone sangars, sandbag walls, concrete Jersey barriers and burnt-out cars, spread along the road in,
//  through the town's streets and up on the heights. Every kind is a single InstancedMesh (one draw call each), and
//  every piece is also a solid box: rounds from either side stop in it, and anyone crouched or prone behind it is covered.
//  The player can also throw up a sandbag wall of their own (up to 3 a mission), as in Squad.
import * as THREE from 'three';
import { LV, PI, rnd, clamp, scene, later, canvasTex } from '../core.js';
import { hAt, PLAY, village, roadA, roadB, segDist, solids, addSolid, startPos, seaY, seaDist } from './terrain.js';
import { osmClear } from './cities.js';
import { wreckGeo } from '../vehicles/realcars.js';
import { bagWall, stoneWall } from './shapes.js';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';

import { stoneMat } from './mountain.js';
const envTex = (f, srgb) => { const t = new THREE.TextureLoader().load('models/env/' + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
// ---------- textures ----------
const bagT = canvasTex(128, 128, (g, w, h) => { // one filled hessian bag: the weave, a seam, dust
  g.fillStyle = '#b8a47a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(70,55,30,${rnd(.08, .2)})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,240,205,${rnd(.04, .14)})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(90,70,42,${rnd(.05, .16)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(5, 18), 0, PI * 2); g.fill(); }
  g.fillStyle = 'rgba(70,52,30,.5)'; g.fillRect(w * .48, 0, 2, h);
});
const concT = canvasTex(128, 128, (g, w, h) => { // weathered concrete with chipped edges and a faded stripe
  g.fillStyle = '#a9a59b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = rnd(-18, 18) | 0; g.fillStyle = `rgba(${150 + v},${146 + v},${138 + v},.5)`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(80,70,60,${rnd(.08, .2)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2), rnd(10, 40)); }
  g.fillStyle = 'rgba(190,150,40,.55)'; g.fillRect(0, 86, w, 10);
});
const charT = canvasTex(128, 128, (g, w, h) => { // scorched paint, bare rusted steel and soot
  g.fillStyle = '#2b2622'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const r = rnd(4, 16); g.fillStyle = Math.random() < .5 ? `rgba(92,60,40,${rnd(.2, .45)})` : `rgba(15,14,13,${rnd(.4, .8)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), r, 0, PI * 2); g.fill(); }
});
// ---------- geometries (unit pieces; length is scaled per instance) ----------
const stoneG = stoneWall(3, 1.15, .9);
const bagG = bagWall(2.6, 1.05, .75);
const jerseyG = (() => { // the classic profile: wide foot, steep sloped face, narrow top
  const s = new THREE.Shape(); s.moveTo(-.31, 0); s.lineTo(.31, 0); s.lineTo(.31, .08); s.lineTo(.16, .33); s.lineTo(.09, 1.0); s.lineTo(-.09, 1.0); s.lineTo(-.16, .33); s.lineTo(-.31, .08); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); g.translate(0, 0, -1.5); g.rotateY(PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .33, uv.getY(i)); // keep the texture from stretching
  return g;
})();
const carG = (() => { // a burnt-out saloon: sagging body, gutted cabin frame, wheels burnt down to the rims
  const parts = [], add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g.index ? g.toNonIndexed() : g); };
  add(new THREE.BoxGeometry(1.75, .62, 4.2), 0, .52, 0);
  add(new THREE.BoxGeometry(1.6, .5, 1.1), 0, .98, -.2);      // the roof line, front pillars gone
  add(new THREE.BoxGeometry(.08, .5, .08), .78, 1.02, .5); add(new THREE.BoxGeometry(.08, .5, .08), -.78, 1.02, .5);
  add(new THREE.BoxGeometry(1.6, .08, 1.9), 0, 1.25, 0);
  for (const [x, z] of [[.86, 1.35], [-.86, 1.35], [.86, -1.35], [-.86, -1.35]]) add(new THREE.CylinderGeometry(.27, .27, .18, 10).rotateZ(PI / 2), x, .27, z);
  for (const g of parts) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
  return mergeGeometries(parts.map(g => { const n = g.clone(); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }));
})();
const KINDS = {
  stone: { geo: stoneG, mat: stoneMat(envTex('rock.jpg', true), envTex('rock_n.jpg')), L: 3, H: 1.15, D: .9 },
  bag: { geo: bagG, mat: new THREE.MeshStandardMaterial({ map: bagT, color: 0xf2e6cc, vertexColors: true, roughness: 1 }), L: 2.6, H: 1.05, D: .75 },
  jersey: { geo: jerseyG, mat: new THREE.MeshStandardMaterial({ map: concT, color: 0x8f8b82, roughness: .9 }), L: 3, H: 1.0, D: .62 },
  car: { geo: carG, mat: new THREE.MeshStandardMaterial({ map: charT, roughness: .85, metalness: .3, side: THREE.DoubleSide }), L: 1.75, H: 1.3, D: 4.2 }, // L is the width across, D the length
};
const CAP = 140;
for (const k of Object.values(KINDS)) {
  k.im = new THREE.InstancedMesh(k.geo, k.mat, CAP); k.im.count = 0; k.im.castShadow = k.im.receiveShadow = true;
  k.im.frustumCulled = false; k.im.userData.dyn = true; scene.add(k.im);
}
const pieces = []; // {kind, x, z, yaw, s, solid, field}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function writeAll() {
  for (const k of Object.values(KINDS)) k.im.count = 0;
  for (const c of pieces) {
    const k = KINDS[c.kind]; if (k.im.count >= CAP) continue;
    _q.setFromAxisAngle(_up, c.yaw + (c.tilt || 0)); _p.set(c.x, c.y, c.z); _s.set(c.s, 1, 1);
    k.im.setMatrixAt(k.im.count++, _m.compose(_p, _q, _s));
  }
  for (const k of Object.values(KINDS)) { k.im.instanceMatrix.needsUpdate = true; k.im.computeBoundingSphere(); }
}
// can a piece of half-size hw x hd go here? (on dry, fairly level ground, clear of buildings, roads and other cover)
function fits(x, z, hw, hd, gap = .8, ignorePlayer) {
  if (Math.abs(x) > PLAY - 8 || Math.abs(z) > PLAY - 8) return false;
  const y = hAt(x, z); if (seaY > -1e3 && y < seaY + .5) return false;
  if (Math.abs(hAt(x + hw, z + hd) - hAt(x - hw, z - hd)) > .9 || Math.abs(hAt(x + hw, z - hd) - hAt(x - hw, z + hd)) > .9) return false;
  for (const s of solids) if (x + hw + gap > s.x0 && x - hw - gap < s.x1 && z + hd + gap > s.z0 && z - hd - gap < s.z1 && s.y1 > y - .5 && s.y0 < y + 2) return false;
  if (!ignorePlayer && Math.hypot(x - startPos.x, z - startPos.z) < 7) return false;
  return true;
}
// yaw snapped to the grid, so the bullet-stopping box matches what you see; the long side faces the threat at (tx,tz)
function faceYaw(x, z, tx, tz) { return Math.abs(tx - x) > Math.abs(tz - z) ? PI / 2 : 0; }
function put(kind, x, z, yaw, s = 1, field = false) {
  const k = KINDS[kind], along = Math.abs(Math.sin(yaw)) > .5; // yaw π/2: the long side runs along z
  let hw = k.L * s / 2, hd = k.D / 2; if (kind === 'car') { hw = k.L / 2; hd = k.D / 2 * s; }
  if (along) [hw, hd] = [hd, hw];
  if (!fits(x, z, hw, hd, field ? .15 : .8, field)) return null;
  const y = Math.min(hAt(x - hw, z - hd), hAt(x + hw, z + hd), hAt(x, z)) - .06;
  const c = { kind, x, y, z, yaw, s, field, tilt: kind === 'car' ? rnd(-.12, .12) : 0 };
  c.solid = addSolid(x, z, hw, hd, y - .3, y + k.H); c.solid.cover = kind;
  pieces.push(c); return c;
}
// ---------- spreading them over the level ----------
const beach = []; // firing positions on the beach [x, z]
function placeCover() {
  const wg = wreckGeo(); if (wg) KINDS.car.im.geometry = wg;
  const cx = village.x, cz = village.z, mount = !!LV.terr || /haraz|ghula|anan|saada|taiz|hajjah/.test(LV.id), coast = !!LV.sea;
  const mix = () => { const r = Math.random(); return coast ? (r < .45 ? 'bag' : r < .8 ? 'jersey' : 'stone') : mount ? (r < .55 ? 'stone' : r < .85 ? 'bag' : 'jersey') : (r < .45 ? 'bag' : r < .7 ? 'stone' : 'jersey'); };
  // 1) along the road in: positions on alternating sides, every 20-ish metres, facing the town
  const L = Math.hypot(roadB.x - roadA.x, roadB.y - roadA.y), ux = (roadB.x - roadA.x) / L, uz = (roadB.y - roadA.y) / L;
  for (let s = 26, side = 1; s < L - 10; s += rnd(17, 26), side = -side) {
    for (let k = 0; k < 4; k++) {
      const off = side * rnd(6.5, 11), x = roadA.x + ux * s - uz * off, z = roadA.y + uz * s + ux * off;
      if (put(mix(), x, z, faceYaw(x, z, cx, cz), rnd(.8, 1.2))) break;
    }
  }
  // 2) burnt-out cars pushed to the roadside
  for (let i = 0, n = 0; i < 60 && n < 5; i++) {
    const s = rnd(30, L - 15), off = (Math.random() < .5 ? -1 : 1) * rnd(5, 8), x = roadA.x + ux * s - uz * off, z = roadA.y + uz * s + ux * off;
    if (put('car', x, z, Math.abs(uz) > Math.abs(ux) ? 0 : PI / 2)) n++;
  }
  // 3) inside the town: barriers and sandbags at the edges of the streets (checkpoints), facing out the way we come in
  const R = (LV.innerR || 60) + 40;
  for (let i = 0, n = 0; i < 900 && n < 26; i++) {
    const a = rnd(0, PI * 2), r = rnd(12, R), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const os = osmClear(x, z);
    if (os < .4 || (os > 5 && Math.random() < .7)) continue; // the edge of a real street, not its middle
    if (segDist(x, z, roadA, roadB)[0] < 5 || (later.inStreet && later.inStreet(x, z, 2))) continue;
    if (put(Math.random() < .5 ? 'jersey' : mix(), x, z, faceYaw(x, z, roadA.x, roadA.y), rnd(.7, 1.1))) n++;
  }
  // 4) sangars on the heights: a front wall and two short side walls, looking down on the road
  const hs = [];
  for (let i = 0; i < 260; i++) { const a = rnd(0, PI * 2), r = rnd(50, 250), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) > PLAY - 20 || Math.abs(z) > PLAY - 20) continue; const y = hAt(x, z), around = (hAt(x + 25, z) + hAt(x - 25, z) + hAt(x, z + 25) + hAt(x, z - 25)) / 4; hs.push([y - around, x, z]); }
  hs.sort((a, b) => b[0] - a[0]);
  let made = 0;
  for (const [, x, z] of hs) {
    if (made >= (mount ? 9 : 5)) break;
    if (pieces.some(c => Math.hypot(c.x - x, c.z - z) < 25)) continue;
    const yaw = faceYaw(x, z, roadA.x, roadA.y), along = yaw > .1, f = along ? Math.sign(roadA.x - x) || 1 : Math.sign(roadA.y - z) || 1;
    const front = put(mount ? 'stone' : 'bag', x, z, yaw, 1); if (!front) continue;
    for (const sd of [-1, 1]) { // side walls, set back behind the front one
      const sx = along ? x - f * 1.4 : x + sd * 1.9, sz = along ? z + sd * 1.9 : z - f * 1.4;
      put(mount ? 'stone' : 'bag', sx, sz, along ? 0 : PI / 2, .55);
    }
    made++;
  }
  // 5) the beach: sandbag nests and concrete barriers in a loose line above the water, facing the road
  beach.length = 0;
  if (LV.navy) for (let i = 0; i < 4000 && beach.length < 11; i++) {
    const s = rnd(4, L + 40), off = rnd(-130, 130), x = roadA.x + ux * s - uz * off, z = roadA.y + uz * s + ux * off, d = -seaDist(x, z);
    if (d < 9 || d > 42 || Math.hypot(x - startPos.x, z - startPos.z) < 48 || beach.some(b => Math.hypot(b[0] - x, b[1] - z) < 17)) continue;
    const c = put(Math.random() < .7 ? 'bag' : 'jersey', x, z, faceYaw(x, z, roadA.x + ux * s, roadA.y + uz * s), rnd(.9, 1.2)); if (!c) continue;
    const q = Math.hypot(off, 1), sx = uz * Math.sign(off), sz = -ux * Math.sign(off); // behind it, on the seaward side
    beach.push([x - sx * 1.7, z - sz * 1.7]);
  }
  // 6) low dry-stone walls round the edge of the town
  for (let i = 0, n = 0; i < 300 && n < 12; i++) { const a = rnd(0, PI * 2), r = rnd(46, 74) + (LV.rect ? 30 : 0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (segDist(x, z, roadA, roadB)[0] < 8 || (later.inStreet && later.inStreet(x, z, 2)) || osmClear(x, z) < 1) continue; if (put('stone', x, z, Math.random() < .5 ? 0 : PI / 2, rnd(1, 1.5))) n++; }
  writeAll();
  return pieces.length;
}
// ---------- the player's own sandbag wall ----------
const FIELD_MAX = 3;
function buildField(player) {
  if (player.vehicle || !player.alive || player.downed) return later.say('لا تستطيع البناء الآن');
  if ((player.bags ?? FIELD_MAX) <= 0) return later.say('استهلكت كل متاريسك في هذه المهمة');
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const x = player.pos.x + fx * 1.9, z = player.pos.z + fz * 1.9, yaw = Math.abs(fx) > Math.abs(fz) ? PI / 2 : 0;
  const c = put('bag', x, z, yaw, .9, true);
  if (!c) return later.say('المكان لا يصلح للمتراس، جرّب أرضاً مستوية مكشوفة');
  player.bags = (player.bags ?? FIELD_MAX) - 1; writeAll();
  for (let i = 0; i < 8; i++) later.puff?.(_p.set(x + rnd(-1, 1), c.y + .3, z + rnd(-1, 1)), { color: 0xb9a888, size: rnd(.5, 1), life: rnd(.6, 1.2), grow: 1.6, op: .5 });
  later.feed('🧱 تم بناء متراس أكياس رمل — بقي ' + player.bags);
  return c;
}
function resetField(player) { // a new attempt: the walls built last time are gone, three new ones in hand
  for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].field) { const k = solids.indexOf(pieces[i].solid); if (k >= 0) solids.splice(k, 1); pieces.splice(i, 1); }
  player.bags = player.bagMax || FIELD_MAX; writeAll();
}

export { beach, KINDS, pieces, placeCover, buildField, resetField, FIELD_MAX };
Object.defineProperties(later, {
  placeCover: { get: () => placeCover, enumerable: true },
  buildField: { get: () => buildField, enumerable: true },
  resetField: { get: () => resetField, enumerable: true },
});
