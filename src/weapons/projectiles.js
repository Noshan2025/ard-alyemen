// src/weapons/projectiles.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, PI, VH, VW, camera, canvas, clamp, scene, later } from '../core.js';
import { hAt, seaY, solids } from '../levels/terrain.js';
import { _c, _v, los } from './rays.js';
import { explode, puff } from '../fx.js';
import { sfx } from '../audio.js';
import { mat, npcs } from '../characters.js';
import { hurtTruck, trucks } from '../vehicles/trucks.js';
import { curW, player } from './player.js';
import { _a, _b, _d, camDir } from './combat.js';
// ================= PROJECTILES =================
const projectiles = [];
const rocketGeo = new THREE.CylinderGeometry(.05, .05, .6, 8); rocketGeo.rotateX(PI / 2);
function fireRocket(p, d, byPlayer, speed, dmg = 280, radius = 7) {
  const m = new THREE.Mesh(rocketGeo, mat(0x4a5236)); m.position.copy(p); m.lookAt(p.clone().add(d)); scene.add(m);
  const pr = { m, vel: d.clone().multiplyScalar(speed), byPlayer, life: 8, dmg, radius, grav: 1.2, trail: 0 };
  projectiles.push(pr); return pr;
}
// the heat-seekers find their own target (sam.js); the Konkurs sight still shows the thermal picture
function updateLock(dt) {
  const def = curW().def; canvas.style.filter = def.guided && !def.air && player.ads && player.adsK > .8 && player.alive && !player.vehicle ? 'grayscale(1) contrast(1.5) brightness(1.15)' : '';
  later.samLock(dt);
}
function dropBomb(p, vel, foe) { // foe: an enemy jet's lighter bomb; it shakes the houses but leaves them standing
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.1, 4, 8), mat(0x50544a)); m.position.copy(p); scene.add(m);
  projectiles.push({ m, vel: vel.clone(), byPlayer: !foe, life: 15, dmg: foe ? 170 : 520, radius: foe ? 10 : 14, grav: 9.8, bomb: true, foe, trail: 0 });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt; p.vel.y -= p.grav * dt;
    if (p.gren) {
      p.fuse -= dt;
      const np = _v.copy(p.m.position).addScaledVector(p.vel, dt), gy = hAt(np.x, np.z);
      let bounce = np.y < gy + .17;
      for (const s of solids) if (np.x > s.x0 && np.x < s.x1 && np.z > s.z0 && np.z < s.z1 && np.y > s.y0 && np.y < s.y1) { if (later.roomShot(np, _d.copy(p.vel).normalize(), Infinity)) { p.fuse = 0; break; } p.vel.x *= -.35; p.vel.z *= -.35; np.copy(p.m.position); break; }
      if (bounce) { np.y = gy + .17; p.vel.y = Math.abs(p.vel.y) * .3; p.vel.x *= .6; p.vel.z *= .6; if (Math.abs(p.vel.y) > 1) sfx('click', camera.position.distanceTo(np), .5); }
      p.m.position.copy(np); p.m.rotation.x += dt * Math.min(8, Math.hypot(p.vel.x, p.vel.z) * 1.5);
      if (p.fuse <= 0) { explode(p.m.position.clone().setY(p.m.position.y + .2), p.radius, p.dmg, true); scene.remove(p.m); projectiles.splice(i, 1); }
      continue;
    }
    const prev = p.m.position.clone();
    p.m.position.addScaledVector(p.vel, dt);
    p.m.lookAt(_v.copy(p.m.position).add(p.vel));
    if (p.bomb) p.m.rotateX(PI / 2);
    if (!p.bomb && (p.trail -= dt) <= 0) { p.trail = .02; puff(p.m.position, { color: 0xbdb3a6, size: .5, life: 1.2, grow: 3, op: .6 }); puff(p.m.position, { color: 0xffa040, size: .3, life: .06, add: true }); }
    const pos = p.m.position;
    let hit = pos.y < Math.max(hAt(pos.x, pos.z), seaY) || p.life <= 0;
    if (p.byPlayer && later.ships.length) { const q = later.shipHit(prev, pos); if (q) { pos.copy(q); prev.copy(q); hit = true; } } // a warship's side
    if (!hit) for (const s of solids) if (pos.x > s.x0 && pos.x < s.x1 && pos.z > s.z0 && pos.z < s.z1 && pos.y > s.y0 && pos.y < s.y1) { hit = true; if (!p.bomb) later.roomShot(pos, _d.copy(p.vel).normalize(), Infinity, 3); break; }
    if (!hit && !p.bomb) {
      for (const n of npcs) if (n.alive && n.team === (p.byPlayer ? 'enemy' : 'ally') && _v.set(n.pos.x, n.pos.y + 1, n.pos.z).distanceTo(pos) < 1.1) { hit = true; break; }
      for (const t of trucks) if (!t.wrecked && t !== player.vehicle && t !== p.owner && (t.tank ? later.inTank(t, pos) : _v.copy(t.pos).setY(t.pos.y + 1.1).distanceTo(pos) < 2.3)) { hit = true; p.direct = t; break; }
    }
    if (hit) {
      if (pos.y < hAt(pos.x, pos.z)) pos.copy(prev);
      if (p.direct) { const back = p.direct.tank && later.rearHit(p.direct, p.vel); hurtTruck(p.direct, p.dmg * (back ? 1.5 : 1), p.byPlayer); if (back && p.byPlayer && !p.mate) later.feed('ضربة من الخلف! درعها أضعف هناك'); } // a direct hit on the vehicle
      explode(pos.clone(), p.radius, p.dmg, p.byPlayer, p.bomb && !p.foe);
      scene.remove(p.m); projectiles.splice(i, 1);
    }
  }
}


export { projectiles, rocketGeo, fireRocket, updateLock, dropBomb, updateProjectiles };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  fireRocket: { get: () => fireRocket, enumerable: true },
  projectiles: { get: () => projectiles, enumerable: true },
});
