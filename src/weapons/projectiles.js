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
// thermal lock: the hottest target near the crosshair (burning or running vehicles first, then people)
let lockTgt = null, lockT = 0;
function updateLock(dt) {
  const def = curW().def, el = $('lock');
  if (!def.guided || player.vehicle || !player.alive || !player.ads) { lockTgt = null; lockT = 0; el.classList.add('hide'); canvas.style.filter = ''; later.samLock(dt); return; }
  if (def.air) { lockTgt = null; lockT = 0; canvas.style.filter = ''; return later.samLock(dt); } // the anti-aircraft seeker has its own lock
  canvas.style.filter = player.adsK > .8 ? 'grayscale(1) contrast(1.5) brightness(1.15)' : '';
  const o = camera.position, d = camDir(_d); let best = null, bs = .1;
  const test = (p, w, obj) => { _b.copy(p).sub(o); const L = _b.length(); if (L > 700 || L < 15) return; const ang = Math.acos(clamp(_b.dot(d) / L, -1, 1)) * w; if (ang < bs && los(_a.copy(o), _c.copy(p))) { bs = ang; best = obj; } };
  for (const t of trucks) if (!t.wrecked && t.team === 'enemy') test(_v.copy(t.pos).setY(t.pos.y + 1.2), .6, t);
  for (const n of npcs) if (n.alive && n.team === 'enemy') test(_v.set(n.pos.x, n.pos.y + 1.2, n.pos.z), 1, n);
  if (best && best === lockTgt) lockT = Math.min(1, lockT + dt * .9); else { lockTgt = best; lockT = 0; }
  if (!lockTgt) { el.classList.add('hide'); return; }
  const tp = (lockTgt.wheels ? _v.copy(lockTgt.pos).setY(lockTgt.pos.y + 1.2) : _v.set(lockTgt.pos.x, lockTgt.pos.y + 1.2, lockTgt.pos.z)).project(camera);
  el.classList.remove('hide'); el.classList.toggle('on', lockT > .6);
  el.style.left = (tp.x * .5 + .5) * VW() + 'px'; el.style.top = (-tp.y * .5 + .5) * VH() + 'px';
  el.textContent = lockT > .6 ? 'مقفل' : 'تتبّع…';
}
function dropBomb(p, vel) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.1, 4, 8), mat(0x50544a)); m.position.copy(p); scene.add(m);
  projectiles.push({ m, vel: vel.clone(), byPlayer: true, life: 15, dmg: 520, radius: 14, grav: 9.8, bomb: true, trail: 0 });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt; p.vel.y -= p.grav * dt;
    if (p.guided) { // Konkurs: home on the locked heat source, otherwise ride the line of sight to the crosshair
      let aim = null;
      if (p.tgt && (p.tgt.wheels ? !p.tgt.wrecked : p.tgt.alive)) aim = _v.copy(p.tgt.pos).setY(p.tgt.pos.y + 1.1);
      else if (p.byPlayer && player.alive && curW().def.guided) aim = _v.copy(camera.position).addScaledVector(camDir(_d), camera.position.distanceTo(p.m.position) + 40);
      if (aim) { const sp = p.vel.length(), want = aim.sub(p.m.position).normalize(); p.vel.normalize().lerp(want, Math.min(1, dt * 2.6)).normalize().multiplyScalar(sp); }
    }
    if (p.gren) {
      p.fuse -= dt;
      const np = _v.copy(p.m.position).addScaledVector(p.vel, dt), gy = hAt(np.x, np.z);
      let bounce = np.y < gy + .17;
      for (const s of solids) if (np.x > s.x0 && np.x < s.x1 && np.z > s.z0 && np.z < s.z1 && np.y > s.y0 && np.y < s.y1) { p.vel.x *= -.35; p.vel.z *= -.35; np.copy(p.m.position); break; }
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
    if (!hit) for (const s of solids) if (pos.x > s.x0 && pos.x < s.x1 && pos.z > s.z0 && pos.z < s.z1 && pos.y > s.y0 && pos.y < s.y1) { hit = true; break; }
    if (!hit && !p.bomb) {
      if (!(p.guided && p.tgt && p.tgt.wheels)) for (const n of npcs) if (n.alive && n.team === (p.byPlayer ? 'enemy' : 'ally') && _v.set(n.pos.x, n.pos.y + 1, n.pos.z).distanceTo(pos) < 1.1) { hit = true; break; }
      for (const t of trucks) if (!t.wrecked && t !== player.vehicle && t !== p.owner && _v.copy(t.pos).setY(t.pos.y + 1.1).distanceTo(pos) < 2.3) { hit = true; p.direct = t; break; }
    }
    if (hit) {
      if (pos.y < hAt(pos.x, pos.z)) pos.copy(prev);
      if (p.direct) hurtTruck(p.direct, p.dmg, p.byPlayer); // a direct hit on the vehicle
      explode(pos.clone(), p.radius, p.dmg, p.byPlayer, p.bomb);
      scene.remove(p.m); projectiles.splice(i, 1);
    }
  }
}


export { projectiles, rocketGeo, fireRocket, lockTgt, lockT, updateLock, dropBomb, updateProjectiles };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  fireRocket: { get: () => fireRocket, enumerable: true },
  lockT: { get: () => lockT, enumerable: true },
  lockTgt: { get: () => lockTgt, enumerable: true },
  projectiles: { get: () => projectiles, enumerable: true },
});
