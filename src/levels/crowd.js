// src/levels/crowd.js — people of the souk: men in thobes or ma'awaz with jackets and turbans, women in black abayas,
// walking up and down the souk alley and the avenue's sidewalks. When shooting starts close by they run off and are gone.
// Every person is one instance in a handful of instanced meshes, so a crowd of dozens costs only a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { PI, rnd, scene } from '../core.js';
import { hAt } from './terrain.js';
import { street, streetPt } from './streets.js';
import { player } from '../weapons/player.js';
import { npcs } from '../characters.js';

const parts = [];      // the instanced meshes: lower garment, jacket and arms, head, headwear, hands and feet
const people = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

function geoms() {
  const T = (g, x, y, z) => { g.translate(x, y, z); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const lower = mergeGeometries([T(new THREE.CylinderGeometry(.19, .25, 1.0, 10), 0, .55, 0)]);
  const upper = mergeGeometries([T(new THREE.BoxGeometry(.46, .56, .27), 0, 1.33, 0), T(new THREE.BoxGeometry(.11, .55, .13), -.29, 1.3, .01), T(new THREE.BoxGeometry(.11, .55, .13), .29, 1.3, .01)]);
  const head = mergeGeometries([T(new THREE.SphereGeometry(.11, 10, 8), 0, 1.75, 0), T(new THREE.CylinderGeometry(.06, .06, .12, 8), 0, 1.62, 0)]);
  const tor = new THREE.TorusGeometry(.1, .045, 6, 12); tor.rotateX(PI / 2);
  const hat = mergeGeometries([T(tor, 0, 1.82, -.005), T(new THREE.SphereGeometry(.11, 10, 6, 0, PI * 2, 0, PI / 2), 0, 1.82, -.005)]);
  const skin = mergeGeometries([T(new THREE.SphereGeometry(.05, 6, 5), -.29, 1.0, .03), T(new THREE.SphereGeometry(.05, 6, 5), .29, 1.0, .03), T(new THREE.BoxGeometry(.11, .05, .24), -.09, .03, .04), T(new THREE.BoxGeometry(.11, .05, .24), .09, .03, .04)]);
  const bd = new THREE.SphereGeometry(.1, 8, 6); bd.scale(1, .75, .9);
  const face = mergeGeometries([T(bd, 0, 1.68, .035), T(new THREE.BoxGeometry(.03, .012, .01), -.045, 1.775, .112), T(new THREE.BoxGeometry(.03, .012, .01), .045, 1.775, .112)]); // beard (or the niqab) and the eyes
  return [lower, upper, head, hat, skin, face];
}
const SKIN = [0x8a5a3c, 0x7a4e33, 0x9a6845, 0x6b432b, 0xa0714d], THOBE = [0xe9e4d8, 0xd8d0bf, 0xcfc8b8, 0xe9e4d8], MAAWAZ = [0x2f4a6b, 0x5a3a2a, 0x3a4a3a, 0x6b2a2a, 0x4a4a52];
const JACKET = [0x3b3c3f, 0x2d2a28, 0x4a4239, 0x34383d, 0x5a5247, 0x6a5a48], TURBAN = [0xefe9df, 0xe0b31a, 0xc9b48a, 0x2f7a3a, 0xf4f1ea, 0xb3261e];
const pick = a => a[Math.random() * a.length | 0];

function clearCrowd() { for (const m of parts) { scene.remove(m); m.dispose(); } parts.length = 0; people.length = 0; }

// paths: each is a start point and a direction with a length; people walk to and fro along them, a little off the centre line
function crowdPaths() {
  const out = [], P = new THREE.Vector2(), Q = new THREE.Vector2(), X = street.wx;
  if (street.alley) { const { s, sd } = street.alley, l0 = 6.3 + X - 1; streetPt(s, sd * l0, P); streetPt(s, sd * (l0 + 1), Q); out.push({ x: P.x, z: P.y, ux: Q.x - P.x, uz: Q.y - P.y, len: 43, w: 1.2, n: 16 }); }
  for (const sd of [-1, 1]) { streetPt(street.s0 + 2, sd * (5.5 + X), P); streetPt(street.s0 + 3, sd * (5.5 + X), Q); out.push({ x: P.x, z: P.y, ux: Q.x - P.x, uz: Q.y - P.y, len: street.s1 - street.s0 - 4, w: .5, n: 11 }); }
  return out;
}
function buildCrowd(on) {
  clearCrowd();
  if (!on || !street.on) return;
  const paths = crowdPaths(), total = paths.reduce((a, p) => a + p.n, 0); if (!total) return;
  const mat = new THREE.MeshStandardMaterial({ roughness: .95 });
  for (const g of geoms()) { const m = new THREE.InstancedMesh(g, mat, total); m.castShadow = true; m.frustumCulled = false; m.userData.dyn = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); parts.push(m); }
  let i = 0;
  for (const p of paths) for (let k = 0; k < p.n; k++, i++) {
    const woman = Math.random() < .25, man = !woman, cols = woman ? [0x111111, 0x161616, 0x0e0e0e, 0x141414, pick(SKIN), 0x0a0a0a]
      : [Math.random() < .5 ? pick(THOBE) : pick(MAAWAZ), pick(JACKET), pick(SKIN), pick(TURBAN), pick(SKIN), pick([0x1a1410, 0x241b14, 0x2e241c, 0x3a3a38])];
    cols.forEach((c, j) => parts[j].setColorAt(i, _c.setHex(c)));
    const h = woman ? rnd(.9, .97) : rnd(.95, 1.06);
    people.push({ p, t: rnd(0, p.len), off: rnd(-p.w, p.w), dir: Math.random() < .5 ? 1 : -1, v: rnd(.9, 1.4), h, ph: rnd(0, 6.3), wait: Math.random() < .3 ? rnd(1, 8) : 0, flee: 0, gone: false, man });
  }
  for (const m of parts) m.instanceColor.needsUpdate = true;
  updateCrowd(0);
}
// fighting close by: the player has just fired, or an alerted enemy is near
function danger(x, z) {
  const now = performance.now() / 1000, dp = Math.hypot(player.pos.x - x, player.pos.z - z);
  if (now - player.lastShot < 6 && dp < 70) return true;
  for (const n of npcs) if (n.team === 'enemy' && n.alive && n.alerted && Math.hypot(n.pos.x - x, n.pos.z - z) < 35) return true;
  return false;
}
let scan = 0;
function updateCrowd(dt) {
  if (!people.length) return;
  scan -= dt; const look = scan <= 0; if (look) scan = .5;
  people.forEach((q, i) => {
    const p = q.p;
    if (q.gone) { _m.makeScale(0, 0, 0); for (const m of parts) m.setMatrixAt(i, _m); return; }
    let x = p.x + p.ux * q.t - p.uz * q.off, z = p.z + p.uz * q.t + p.ux * q.off;
    if (look && !q.flee && danger(x, z)) { q.flee = 1; q.fleeT = performance.now() / 1000; q.wait = 0; const away = (player.pos.x - x) * p.ux + (player.pos.z - z) * p.uz; q.dir = away > 0 ? -1 : 1; q.v = rnd(3.6, 4.6); }
    if (q.flee) { q.flee += dt; if (performance.now() / 1000 - q.fleeT > 7 || q.t <= 0 || q.t >= p.len) q.gone = true; }
    if (q.wait > 0) q.wait -= dt;
    else { q.t += q.dir * q.v * dt; q.ph += dt * q.v * 5.5;
      if (!q.flee && (q.t < 0 || q.t > p.len)) { q.dir *= -1; q.t = Math.max(0, Math.min(p.len, q.t)); if (Math.random() < .4) q.wait = rnd(2, 7); } }
    x = p.x + p.ux * q.t - p.uz * q.off; z = p.z + p.uz * q.t + p.ux * q.off;
    const moving = q.wait <= 0, bob = moving ? Math.abs(Math.sin(q.ph)) * .035 : 0, sway = moving ? Math.sin(q.ph) * .05 : 0;
    _q.setFromAxisAngle(_up, Math.atan2(p.ux * q.dir, p.uz * q.dir) + sway);
    _m.compose(_p.set(x, hAt(x, z) + .17 + bob, z), _q, _s.set(q.h, q.h, q.h));
    for (const m of parts) m.setMatrixAt(i, _m);
  });
  for (const m of parts) m.instanceMatrix.needsUpdate = true;
}
export { buildCrowd, updateCrowd, people as crowd };
