// src/weapons/rays.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { later } from '../core.js';
import { hAt, solids } from '../levels/terrain.js';
import { treeT, trees } from '../levels/cities.js';
// ================= LINE OF SIGHT / RAYS =================
const _v = new THREE.Vector3();
function los(a, b) {
  const d = a.distanceTo(b), n = Math.ceil(d / 2);
  for (let i = 1; i < n; i++) {
    _v.lerpVectors(a, b, i / n);
    if (_v.y < hAt(_v.x, _v.z) + .15) return false;
    for (const s of solids) if (_v.x > s.x0 && _v.x < s.x1 && _v.z > s.z0 && _v.z < s.z1 && _v.y > s.y0 && _v.y < s.y1) return false;
  }
  return true;
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return Infinity; const t = -b - Math.sqrt(h); return t > 0 ? t : Infinity;
}
function rayBox(o, d, x0, x1, y0, y1, z0, z1) {
  let tmin = 0, tmax = Infinity;
  for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-8) { if (oo < a || oo > b) return Infinity; continue; }
    let t1 = (a - oo) / dd, t2 = (b - oo) / dd; if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity;
  }
  return tmin > 0 ? tmin : Infinity;
}
function rayTerrain(o, d, maxT) {
  let prev = 0;
  for (let t = 1; t <= maxT; t += 1.2) {
    const y = o.y + d.y * t;
    if (y < hAt(o.x + d.x * t, o.z + d.z * t)) {
      let a = prev, b = t;
      for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (o.y + d.y * m < hAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return b;
    }
    prev = t;
  }
  return Infinity;
}
// first wall, barricade or bit of ground between a and b: its distance from a, or Infinity when the line is clear.
// The first metre is ignored, so a fighter leaning over their own sandbags can still shoot out.
const _sd = new THREE.Vector3();
function blockedShot(a, b) {
  const L = a.distanceTo(b); if (L < 1.2) return Infinity;
  _sd.subVectors(b, a).divideScalar(L);
  const x0 = Math.min(a.x, b.x) - 1, x1 = Math.max(a.x, b.x) + 1, z0 = Math.min(a.z, b.z) - 1, z1 = Math.max(a.z, b.z) + 1;
  let best = Infinity;
  for (const s of solids) {
    if (s.x1 < x0 || s.x0 > x1 || s.z1 < z0 || s.z0 > z1) continue;
    const t = rayBox(a, _sd, s.x0, s.x1, s.y0, s.y1, s.z0, s.z1); if (t > 1 && t < best) best = t;
  }
  const tg = rayTerrain(a, _sd, L); if (tg > 1 && tg < best) best = tg;
  return best < L - .35 ? best : Infinity;
}
const HITS = [[1.63, .15, 'head'], [1.28, .27], [.95, .25], [.5, .2]];
const _c = new THREE.Vector3();
// returns {t, kind, obj, head}
function castRay(o, d, maxT, shooterTeam) {
  let best = { t: Math.min(maxT, rayTerrain(o, d, maxT)), kind: 'ground' };
  for (const s of solids) { const t = rayBox(o, d, s.x0, s.x1, s.y0, s.y1, s.z0, s.z1); if (t < best.t) best = { t, kind: 'wall' }; }
  if (later.ships?.length && maxT > 20) { const q = later.rayShip(o, d, best.t); if (q.t < best.t) best = { t: q.t, kind: 'ship', obj: q.obj }; }
  for (const n of later.npcs) {
    if (!n.alive || n.team === shooterTeam || n.downed) continue;
    if (Math.abs(n.pos.x - o.x) > maxT + 2 && Math.abs(n.pos.z - o.z) > maxT + 2) continue;
    for (const [hy, r, part] of HITS) {
      _c.set(n.pos.x, n.pos.y + (n.lf || 0) + hy * (n.prone ? .22 : n.crouch ? .62 : 1), n.pos.z); // crouched behind cover: everything sits lower
      const t = raySphere(o, d, _c, r);
      if (t < best.t) best = { t, kind: 'npc', obj: n, head: part === 'head' };
    }
  }
  for (const tr of trees) {
    if (Math.abs(tr.x - o.x) > maxT || Math.abs(tr.z - o.z) > maxT) continue;
    const k = tr.k * (1 - tr.char * .45);
    const TT = treeT(tr); let t = raySphere(o, d, _c.set(tr.x, tr.y + TT.ch * tr.k, tr.z), TT.cr * k);
    t = Math.min(t, raySphere(o, d, _c.set(tr.x, tr.y + TT.th * .45 * tr.k, tr.z), .3 * TT.tr * tr.k));
    if (t < best.t) best = { t, kind: 'tree', obj: tr };
  }
  for (const v of later.trucks) {
    if (v === later.player.vehicle) continue;
    const c = Math.cos(-v.yaw), s = Math.sin(-v.yaw);
    const lx = o.x - v.pos.x, lz = o.z - v.pos.z;
    const lo = { x: lx * c + lz * s, y: o.y - v.pos.y, z: -lx * s + lz * c }, ld = { x: d.x * c + d.z * s, y: d.y, z: -d.x * s + d.z * c };
    const bx = v.box || [1.05, 2.0, 2.4], t = rayBox(lo, ld, -bx[0], bx[0], .3, bx[1], -bx[2], bx[2]);
    if (t < best.t) best = { t, kind: 'truck', obj: v };
  }
  return best;
}


export { blockedShot, _v, los, raySphere, rayBox, rayTerrain, HITS, _c, castRay };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  _v: { get: () => _v, enumerable: true },
});
