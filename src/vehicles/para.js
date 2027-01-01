// src/vehicles/para.js — enemy paratroopers (offline only): a transport plane crosses the town, a stick of men jumps, and they
// drift down under their canopies, firing as they come. Shoot them in the air, or bring the plane down before it drops them.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { LV, PI, camera, clamp, rnd, scene, later } from '../core.js';
import { PLAY, hAt, seaY, solids } from '../levels/terrain.js';
import { npcs, spawnNpc, stepGait } from '../characters.js';
import { findTarget } from '../ai.js';
import { npcFire } from '../weapons/combat.js';
import { player } from '../weapons/player.js';
import { explode, puff } from '../fx.js';
import { sfx } from '../audio.js';
import { feed, say } from '../ui/hud.js';

const V3 = THREE.Vector3, _v = new V3(), ALT = 92, SPEED = 48;
let planeT = 80, waves = 0; const fallen = [];
const col = new THREE.Color();
function part(L, g, c) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); }

// ---------- the plane: a four-engined high-wing transport ----------
let PLANE = null;
function planeModel() {
  if (PLANE) return PLANE; const L = [], G = 0x646b66, D = 0x4b524e, K = 0x1b1f22;
  const box = (w, h, d, x, y, z, c, rx = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); part(L, g, c); };
  const fus = new THREE.LatheGeometry([[.05, 15], [.9, 14.5], [1.7, 13], [2.15, 10.8], [2.2, 6], [2.2, -5], [1.9, -9], [1.15, -13.5], [.5, -17], [.05, -17.6]].map(([r, z]) => new THREE.Vector2(r, z)).reverse(), 18); fus.rotateX(PI / 2);
  { const p = fus.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -5) p.setY(i, p.getY(i) + (-5 - z) * .13); } fus.computeVertexNormals(); } part(L, fus, G); // the tail sweeps up over the ramp
  const wing = (sx) => { const s = new THREE.Shape(); s.moveTo(0, 2.6); s.lineTo(20, 1.1); s.lineTo(20, -.9); s.lineTo(0, -2.2); const g = new THREE.ExtrudeGeometry(s, { depth: .42, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 1 }); g.rotateX(PI / 2); if (sx < 0) { g.scale(-1, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); } g.computeVertexNormals(); } g.translate(0, 2.5, 2.4); part(L, g, D); };
  wing(1); wing(-1); box(3, .9, 5.4, 0, 2.15, 2.6, G);
  for (const x of [-10.2, -5.2, 5.2, 10.2]) { const e = new THREE.CylinderGeometry(.62, .42, 4.6, 12); e.rotateX(PI / 2); e.translate(x, 1.9, 5); part(L, e, G); const n = new THREE.ConeGeometry(.32, .8, 10); n.rotateX(PI / 2); n.translate(x, 1.9, 7.6); part(L, n, K); }
  const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-12, 0], [-14.6, 6.6], [-17, 6.6], [-17.2, 0]].map(p => new THREE.Vector2(...p))), { depth: .32, bevelEnabled: false }); fin.rotateY(-PI / 2); fin.translate(.16, 2, 0); part(L, fin, D);
  box(12.5, .28, 2.5, 0, 2.5, -15.6, D); box(3.1, .7, 1.5, 0, 1.15, 12.5, K, .5); for (const sx of [-1, 1]) { box(1, 1.2, 5.4, sx * 2.1, -1.5, .6, D); }
  box(2.3, .14, 4.4, 0, -1.35, -9.6, D, .32); box(2.2, 2, .1, 0, -.3, -9.4, K, -.5); // the open ramp
  const body = new THREE.Mesh(mergeGeometries(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .15, side: THREE.DoubleSide }));
  const P = []; for (const x of [-10.2, -5.2, 5.2, 10.2]) { const c = new THREE.CircleGeometry(2.05, 22); c.translate(x, 1.9, 7.45); P.push(c); }
  const disc = new THREE.Mesh(mergeGeometries(P), new THREE.MeshBasicMaterial({ color: 0x23272a, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }));
  PLANE = new THREE.Group(); PLANE.add(body, disc); return PLANE;
}
// ---------- the canopy ----------
let CAN = null;
function canopy() {
  if (!CAN) {
    const N = 16, g = new THREE.SphereGeometry(3, N * 2, 7, 0, PI * 2, 0, PI * .46), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), sc = 1 - .07 * (r / 3) * (1 - Math.abs(Math.cos(a * N / 2))); p.setXYZ(i, p.getX(i) * sc, p.getY(i) * .62, p.getZ(i) * sc); col.set(Math.floor((a + PI) / (PI * 2) * N) % 2 ? 0x6d7150 : 0x7f8260); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    const l = []; for (let i = 0; i < N; i++) { const a = i / N * PI * 2; l.push(Math.cos(a) * 2.9, .25, Math.sin(a) * 2.9, Math.cos(a) * .2, -4.3, Math.sin(a) * .1); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    CAN = [g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, emissive: 0x2a2c1c, emissiveIntensity: .5 }), lg, new THREE.LineBasicMaterial({ color: 0x2b2a24 })];
  }
  const o = new THREE.Group(), d = new THREE.Mesh(CAN[0], CAN[1]); d.castShadow = true; o.add(d, new THREE.LineSegments(CAN[2], CAN[3])); scene.add(o); return o;
}

// ---------- the drop ----------
const free = (x, z) => Math.abs(x) < PLAY - 8 && Math.abs(z) < PLAY - 8 && hAt(x, z) > seaY + .5 && !solids.some(s => x > s.x0 - 1.2 && x < s.x1 + 1.2 && z > s.z0 - 1.2 && z < s.z1 + 1.2);
function zone(n) { // open ground 35 to 85 m from the player
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  for (let t = 0; t < 40; t++) { const a = rnd(0, PI * 2), r = rnd(38, 82), cx = P.x + Math.cos(a) * r, cz = P.z + Math.sin(a) * r, L = [];
    for (let i = 0; i < 60 && L.length < n; i++) { const x = cx + rnd(-26, 26), z = cz + rnd(-26, 26); if (free(x, z) && Math.hypot(x - P.x, z - P.z) > 24 && !L.some(q => Math.hypot(q[0] - x, q[1] - z) < 5)) L.push([x, z]); }
    if (L.length === n) return { x: cx, z: cz, L }; }
  return null;
}
function spawnPlane() {
  const Z = zone(5); if (!Z) return null; const g = planeModel().clone(), a = rnd(0, PI * 2), y = Math.max(hAt(Z.x, Z.z), seaY) + ALT, d = new V3(Math.sin(a), 0, Math.cos(a));
  g.position.set(Z.x - d.x * 620, y, Z.z - d.z * 620); g.rotation.set(0, a, 0); scene.add(g);
  const h = { g, cargo: true, pos: g.position, vel: d.multiplyScalar(SPEED), hp: 900, alive: true, heat: true, fall: 0, Z, n: 0, s: -620, own: fly };
  later.enemyAir.push(h); waves++; feed('✈️ طائرة مظليين للعدو! أسقطها بصاروخ حراري قبل أن يقفزوا'); say('طائرة إنزال! أسقطوها قبل القفز'); return h;
}
function fly(h, dt) { // true once it is gone
  const P = h.pos;
  if (!h.alive) {
    h.fall += dt; h.vel.y -= 7 * dt; P.addScaledVector(h.vel, dt); h.g.rotation.z += dt * .55; h.g.rotation.x = Math.min(.7, h.g.rotation.x + dt * .22);
    if (Math.random() < dt * 40) { puff(_v.set(P.x + rnd(-5, 5), P.y + 2, P.z + rnd(-3, 3)), { color: 0x221e1b, size: rnd(3, 5), life: rnd(2, 3.5), grow: 2.2, op: .8 }); puff(_v, { color: 0xff8a2a, size: rnd(2, 3.5), life: .4, add: true }); }
    const gy = Math.max(hAt(P.x, P.z), seaY); if (P.y < gy + 2 || h.fall > 12) { if (h.fall <= 12) { const q = P.clone().setY(gy + 1); explode(q, 14, 260, true, false); } return true; } return false;
  }
  P.addScaledVector(h.vel, dt); h.s += SPEED * dt; if (!h.loud && h.s > -330) { h.loud = true; sfx('jet', 120, .8); }
  if (h.n < 5 && h.s > -48 + h.n * 24 && later.state === 'play' && npcs.some(n => n.team === 'enemy' && n.alive)) { jump(h, h.Z.L[h.n++]); if (h.n === 1) say('يقفزون! أطلقوا عليهم في الجو'); }
  return h.s > 900;
}
function jump(h, [x, z]) {
  const n = spawnNpc('enemy', 'merc', h.pos.x, h.pos.z, { y: h.pos.y - 3 }); n.roof = false; n.alerted = true; n.yaw = Math.atan2(h.vel.x, h.vel.z); n.acc0 = n.acc; n.acc *= .5;
  n.para = { x, z, t: 0, vx: h.vel.x * .5, vz: h.vel.z * .5, vy: -2, c: null, o: 0, ph: rnd(0, 6), see: rnd(.5, 1.5), fire: rnd(2, 4) }; return n;
}
// one man in the air; ai.js hands him over until his boots touch the ground
function paraStep(n, dt) {
  const p = n.para, P = n.pos, gy = hAt(P.x, P.z); p.t += dt;
  if (!p.c && p.t > .9) { p.c = canopy(); p.c.scale.set(.12, 1.3, .12); }
  if (p.c) { p.o = Math.min(1, p.o + dt * 1.3); const e = 1 - (1 - p.o) ** 3; p.c.scale.set(.12 + .88 * e, 1.3 - .3 * e, .12 + .88 * e); }
  p.vy += ((p.c ? -5.6 : -15) - p.vy) * Math.min(1, dt * (p.c ? 2.2 : 1.2));
  const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz), sp = p.c ? Math.min(6.5, d * .8) : 0, e = Math.min(1, dt * (p.c ? 1.2 : .1)); p.vx += (dx / (d || 1) * sp - p.vx) * e; p.vz += (dz / (d || 1) * sp - p.vz) * e;
  P.x += p.vx * dt; P.z += p.vz * dt; P.y += p.vy * dt; const sw = Math.sin(p.t * 1.5 + p.ph);
  if (n.alive) {
    if ((p.see -= dt) <= 0) { p.see = rnd(.7, 1.2); n.target = P.y - gy < 75 ? findTarget(n) : null; }
    if (n.target) { const T = n.target.pos; n.yaw += Math.atan2(Math.sin(Math.atan2(T.x - P.x, T.z - P.z) - n.yaw), Math.cos(Math.atan2(T.x - P.x, T.z - P.z) - n.yaw)) * Math.min(1, dt * 4); if (p.c && (p.fire -= dt) <= 0) { p.k = (p.k || 3) - 1; p.fire = p.k > 0 ? .13 : rnd(1.6, 3); if (!p.k) p.k = 3; npcFire(n, false); } }
    stepGait(n, 0, dt);
  }
  n.g.position.copy(P); n.g.rotation.set(n.alive ? .08 + sw * .07 : .3, n.yaw, sw * .1); n.g.visible = true;
  if (p.c) { p.c.position.set(P.x - sw * .25, P.y + 5.7, P.z); p.c.rotation.set(sw * .05, n.yaw, sw * .1); }
  if (P.y > gy + .05) return;
  P.y = gy; n.para = null; n.roof = false; n.acc = n.acc0; n.home.set(P.x, 0, P.z); n.g.rotation.set(0, n.yaw, 0); if (p.c) fallen.push({ g: p.c, t: 0, y: gy });
  if (n.alive) { n.last = player.pos.clone(); n.react = rnd(.5, 1); } else n.deadT = 0;
  for (let i = 0; i < 5; i++) puff(_v.set(P.x + rnd(-.5, .5), gy + .2, P.z + rnd(-.5, .5)), { color: 0xc2a47c, size: rnd(.5, .9), life: rnd(.7, 1.2), grow: 2, op: .5 });
}
function resetPara() {
  for (const f of fallen) scene.remove(f.g); fallen.length = 0; for (const c of [...scene.children]) if (c.children.length === 2 && CAN && c.children[0].geometry === CAN[0]) scene.remove(c); planeT = rnd(70, 95); waves = 0;
}
function updatePara(dt) {
  if (LV.foe !== 'bandit' && waves < 3 && (planeT -= dt) <= 0) { planeT = rnd(140, 190); if (npcs.filter(n => n.team === 'enemy' && n.alive).length > 1 && !spawnPlane()) planeT = 15; }
  for (let i = fallen.length - 1; i >= 0; i--) { const f = fallen[i]; f.t += dt; const k = Math.min(1, f.t / 1.6); f.g.position.y = f.y + 5.7 * (1 - k) ** 1.5 + .1; f.g.position.x += (1 - k) * 2.2 * dt; f.g.scale.set(1, Math.max(.07, 1 - k), 1); f.g.children[1].visible = k < .5; if (f.t > 22) { scene.remove(f.g); fallen.splice(i, 1); } } // the silk sinks over him and lies there a while
}
Object.defineProperties(later, { paraStep: { value: paraStep } });
export { spawnPlane, resetPara, updatePara, planeModel, canopy };
