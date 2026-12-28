// src/weapons/sam.js — air defence and long-range strikes:
//  * a shoulder-fired surface-to-air missile (Strela-style) with an infra-red seeker: hold the aim on an enemy
//    helicopter or drone until the growl turns into a steady lock tone, then fire; the missile homes in and bursts in the air
//  * enemy attack helicopters that come in during long fights and rocket the squad
//  * a guided tactical missile called from the support menu (or T): it flies in from behind and dives on the target
//  * the targets it is meant for: the enemy headquarters and an armoured vehicle parked beside it
import * as THREE from 'three';
import { $, LV, PI, rnd, clamp, scene, camera, later, VW, VH, FOES } from '../core.js';
import { hAt, PLAY, village, houses, roadA, roadB, seaY, solids } from '../levels/terrain.js';
import { explode, puff, tracer, __set_shake, shake } from '../fx.js';
import { AC, master, sfx } from '../audio.js';
import { npcs, mat } from '../characters.js';
import { trucks, spawnTruck, hurtTruck } from '../vehicles/trucks.js';
import { drones, downDrone, missileMesh } from '../vehicles/enemy.js';
import { makeHeli, aimGround } from './air.js';
import { player, curW } from './player.js';
import { los } from './rays.js';
import { hurtPlayer, eyePos, camDir } from './combat.js';
import { say, feed } from '../ui/hud.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
// ---------- enemy helicopters ----------
const enemyAir = [];
function spawnEnemyHeli() {
  const H = makeHeli(), a = rnd(0, PI * 2), r = PLAY + 60;
  H.g.position.set(village.x + Math.cos(a) * r, hAt(village.x, village.z) + 85, village.z + Math.sin(a) * r);
  H.g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color?.multiplyScalar(.55); o.material.color?.lerp(new THREE.Color(0x6b6248), .35); } }); // darker, sand-tinted enemy paint
  const h = { ...H, pos: H.g.position, vel: new THREE.Vector3(), hp: 900, alive: true, fall: 0, fireT: rnd(6, 9), gunT: 3, orb: Math.random() < .5 ? 1 : -1, ang: a, heat: true };
  enemyAir.push(h);
  feed('⚠️ مروحية معادية تقترب! استخدم صاروخ ستريلا أرض-جو'); say('مروحية للعدو! جهّزوا الأرض-جو');
  return h;
}
function hurtHeli(h, dmg, byPlayer) {
  if (!h.alive) return;
  h.hp -= dmg;
  if (h.hp <= 0) { h.alive = false; h.fall = .01; if (byPlayer) { player.kills++; feed('أسقطت مروحية العدو!'); say('سقطت المروحية! الله أكبر'); } }
}
// bullets and heavy machine-gun rounds along o + d*t
function shootAir(o, d, maxT, dmg) {
  for (const h of enemyAir) {
    if (!h.alive) continue;
    _v.copy(h.pos).sub(o); const t = _v.dot(d); if (t < 0 || t > maxT) continue;
    if (_v.addScaledVector(d, -t).length() < 3.2) { hurtHeli(h, dmg * .35, true); later.__set_crossHitT(.1); return true; }
  }
  return false;
}
function updateEnemyAir(dt) {
  // a helicopter joins the fight now and then while the enemy still holds the town
  if ((player.heliT = (player.heliT ?? rnd(70, 100)) - dt) <= 0) {
    player.heliT = rnd(110, 150);
    if (!enemyAir.some(h => h.alive) && npcs.some(n => n.team === 'enemy' && n.alive)) spawnEnemyHeli();
  }
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  for (let i = enemyAir.length - 1; i >= 0; i--) {
    const h = enemyAir[i];
    if (h.rot) h.rot.rotation.y += dt * 28; if (h.tr) h.tr.rotation.x += dt * 34;
    if (!h.alive) { // spinning down in smoke, then the crash
      h.fall += dt; h.vel.y -= 9.8 * dt; h.g.rotation.y += dt * 4; h.pos.addScaledVector(h.vel, dt);
      if (Math.random() < dt * 30) puff(_v.copy(h.pos), { color: 0x2a2622, size: rnd(1.5, 3), life: rnd(2, 3.5), grow: 2.5, op: .7 });
      if (h.pos.y < hAt(h.pos.x, h.pos.z) + 1 || h.fall > 9) { explode(_v.copy(h.pos).setY(hAt(h.pos.x, h.pos.z) + 1), 10, 250, true, false); scene.remove(h.g); enemyAir.splice(i, 1); }
      continue;
    }
    // orbit the player at rocket range, nose toward the target, a little lower each pass
    h.ang += h.orb * dt * .16;
    const R = 120, gy = Math.max(hAt(P.x, P.z), seaY), tx = P.x + Math.cos(h.ang) * R, tz = P.z + Math.sin(h.ang) * R, ty = gy + 48 + Math.sin(h.ang * 3) * 8;
    _w.set(tx - h.pos.x, ty - h.pos.y, tz - h.pos.z); const L = _w.length();
    h.vel.lerp(_w.multiplyScalar(Math.min(30, L) / Math.max(L, 1)), Math.min(1, dt * .8));
    h.pos.addScaledVector(h.vel, dt);
    const face = Math.atan2(P.x - h.pos.x, P.z - h.pos.z); h.g.rotation.order = 'YXZ';
    h.g.rotation.y += Math.atan2(Math.sin(face - h.g.rotation.y), Math.cos(face - h.g.rotation.y)) * Math.min(1, dt * 1.5);
    h.g.rotation.x = clamp(h.vel.length() / 120, 0, .25);
    const d = h.pos.distanceTo(P), sees = d < 260 && los(_o.copy(h.pos), _d.set(P.x, P.y + 1.5, P.z));
    // rocket pairs at the player's position, then a burst from the chin gun
    if ((h.fireT -= dt) <= 0 && sees) {
      h.fireT = rnd(7, 10);
      for (let k = 0; k < 4; k++) setTimeout(() => {
        if (!h.alive) return;
        const aim = _w.set(P.x + rnd(-7, 7), hAt(P.x, P.z) + .5, P.z + rnd(-7, 7)), from = h.pos.clone().add(new THREE.Vector3(rnd(-1.5, 1.5), -1, 0));
        const p = later.fireRocket(from, aim.clone().sub(from).normalize(), false, 70, 140, 6); p.grav = .4;
      }, k * 220);
      sfx('boom', camera.position.distanceTo(h.pos), .45);
    }
    if ((h.gunT -= dt) <= 0 && sees && d < 180) {
      h.gunT = rnd(2.5, 4);
      for (let k = 0; k < 8; k++) setTimeout(() => { if (!h.alive) return; const hit = _w.set(P.x + rnd(-2.5, 2.5), hAt(P.x, P.z) + rnd(0, 1.5), P.z + rnd(-2.5, 2.5)); tracer(h.pos, hit, .02); if (!player.vehicle && Math.random() < .14) hurtPlayer(9); }, k * 70);
      sfx('gun', d, .5, [900, .5, .6]);
    }
  }
}
// ---------- shoulder-fired SAM: infra-red lock and the homing missile ----------
let samT = null, samLockT = 0, tone = null;
function setTone(kind) { // growl while it searches, a steady high tone once locked
  if (!AC) return;
  if (!kind) { if (tone) { tone.g.gain.setTargetAtTime(0, AC.currentTime, .03); tone.o.stop(AC.currentTime + .2); tone = null; } return; }
  if (!tone) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(master); o.start(); tone = { o, g }; }
  const t = AC.currentTime;
  if (kind === 'lock') { tone.o.frequency.setTargetAtTime(1480, t, .02); tone.g.gain.setTargetAtTime(.05, t, .02); }
  else { tone.o.frequency.setTargetAtTime(520 + Math.sin(t * 22) * 90, t, .01); tone.g.gain.setTargetAtTime(.03 + (Math.sin(t * 9) > 0 ? .015 : 0), t, .01); }
}
function airTargets() {
  const L = [];
  for (const h of enemyAir) if (h.alive) L.push({ o: h, p: h.pos });
  for (const d of drones) if (d.team === 'enemy' && !d.dead) L.push({ o: d, p: d.pos });
  return L;
}
function samLock(dt) {
  const el = $('lock'), def = curW().def;
  if (!def.air || !player.ads || player.vehicle || !player.alive) { samT = null; samLockT = 0; setTone(null); return; }
  const o = camera.position, d = camDir(_d); let best = null, bs = .14;
  for (const t of airTargets()) {
    _v.copy(t.p).sub(o); const L = _v.length(); if (L > 1400 || L < 20) continue;
    const ang = Math.acos(clamp(_v.dot(d) / L, -1, 1)); if (ang < bs && los(_o.copy(o), _w.copy(t.p))) { bs = ang; best = t.o; }
  }
  if (best && best === samT) samLockT = Math.min(1, samLockT + dt * .75); else { samT = best; samLockT = 0; }
  if (!samT) { el.classList.add('hide'); setTone(null); return; }
  setTone(samLockT > .99 ? 'lock' : 'search');
  const tp = _v.copy(samT.pos).project(camera);
  el.classList.remove('hide'); el.classList.toggle('on', samLockT > .99);
  el.style.left = (tp.x * .5 + .5) * VW() + 'px'; el.style.top = (-tp.y * .5 + .5) * VH() + 'px';
  el.textContent = samLockT > .99 ? 'قفل حراري' : 'تتبّع…';
}
const samMissiles = [];
function samFire(from, dir, force) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .9, 8).rotateX(PI / 2), mat(0x5a6146)); m.position.copy(from); scene.add(m);
  const s = { m, vel: dir.clone().multiplyScalar(30), tgt: force || (samLockT > .99 ? samT : null), life: 9, boostT: .25, trail: 0 };
  samMissiles.push(s); setTone(null); samLockT = 0;
  if (!s.tgt) say('أطلقت بدون قفل، الصاروخ لن يتبع الهدف');
  __set_shake(Math.max(shake, .25));
  for (let i = 0; i < 10; i++) puff(_v.copy(from).addScaledVector(dir, -1.4), { color: 0xd6d0c4, size: rnd(.6, 1.2), life: rnd(.8, 1.6), grow: 2.5, op: .6 }); // back-blast
}
function updateSamMissiles(dt) {
  for (let i = samMissiles.length - 1; i >= 0; i--) {
    const s = samMissiles[i]; s.life -= dt;
    const sp = Math.min(240, s.vel.length() + dt * (s.boostT > 0 ? 40 : 160)); s.boostT -= dt;
    const tg = s.tgt && (s.tgt.alive ?? !s.tgt.dead) ? s.tgt : null;
    if (tg) { const want = _w.copy(tg.pos).sub(s.m.position).normalize(); s.vel.normalize().lerp(want, Math.min(1, dt * 5)).normalize(); }
    else s.vel.normalize();
    s.vel.multiplyScalar(sp); s.vel.y -= tg ? 0 : 2 * dt;
    const prev = s.m.position.clone(); s.m.position.addScaledVector(s.vel, dt); s.m.lookAt(_v.copy(s.m.position).add(s.vel));
    if ((s.trail -= dt) <= 0) { s.trail = .015; puff(s.m.position, { color: 0xe4ded2, size: .9, life: 3.2, grow: 3.2, op: .55 }); puff(s.m.position, { color: 0xffc060, size: .45, life: .05, add: true }); }
    const pos = s.m.position; let near = tg && pos.distanceTo(tg.pos) < 5.5;
    if (!near) for (const a of airTargets()) if (a.p.distanceTo(pos) < 6) { near = true; s.tgt = a.o; break; } // proximity fuse
    const ground = pos.y < Math.max(hAt(pos.x, pos.z), seaY);
    if (near || ground || s.life <= 0) {
      if (ground) pos.copy(prev);
      // the warhead bursts in the air: a black puff, fragments, and the target goes down
      explode(pos.clone(), 4, ground ? 120 : 30, true, false);
      if (!ground) for (let k = 0; k < 6; k++) puff(_w.copy(pos), { color: 0xfff0b0, size: rnd(2, 4), life: .12, add: true }); // the airburst flash
      for (let k = 0; k < 14; k++) puff(_v.copy(pos), { color: k % 3 ? 0x24201c : 0xff9a3a, size: rnd(1.5, 3.5), life: rnd(1.5, 3), grow: 2.2, op: .85 });
      const hit = near ? s.tgt : null;
      if (hit) { if (enemyAir.includes(hit)) hurtHeli(hit, 1000, true); else downDrone(hit, true); }
      for (const h of enemyAir) if (h.alive && h !== hit && h.pos.distanceTo(pos) < 8) hurtHeli(h, 600, true);
      scene.remove(s.m); samMissiles.splice(i, 1);
    }
  }
}
// ---------- guided tactical missile ----------
const tac = [];
function callTactical() {
  $('air').classList.add('hide');
  if (player.tacCd > 0) return say('الصاروخ الموجّه جاهز بعد ' + Math.ceil(player.tacCd) + ' ثانية');
  const T = aimGround();
  if (!T) return say('صوّب على الهدف لتحديده بالليزر');
  if (T.distanceTo(player.pos) < 40) return say('الهدف قريب جدًا منك!');
  T.y = hAt(T.x, T.z);
  // launched far behind us; it climbs, cruises and then dives on the laser spot
  const back = camDir(_d).setY(0).normalize(), S = player.pos.clone().addScaledVector(back, -420); S.y = hAt(player.pos.x, player.pos.z) + 160;
  const m = missileMesh(); m.scale.setScalar(.6); m.position.copy(S);
  tac.push({ m, S, T: T.clone(), t: 0, ft: clamp(S.distanceTo(T) / 140, 4, 8) });
  player.tacCd = 60;
  for (let i = 0; i < 10; i++) puff(_v.copy(T).add(new THREE.Vector3(rnd(-.4, .4), .4, rnd(-.4, .4))), { color: 0xff3a2a, size: .5, life: 1.2, add: true }); // the laser spot
  feed('🎯 تم تحديد الهدف، الصاروخ الموجّه في الطريق'); say('الصاروخ في الطريق، ابتعد عن الهدف');
  sfx('jet', 300, .6);
}
function updateTactical(dt) {
  if (player.tacCd > 0) player.tacCd -= dt;
  for (let i = tac.length - 1; i >= 0; i--) {
    const s = tac[i]; s.t += dt; const u = Math.min(1, s.t / s.ft);
    // cruise high, then a steep top-attack dive over the last third
    const p = _v.lerpVectors(s.S, s.T, u); p.y = s.T.y + (s.S.y - s.T.y) * (u < .66 ? 1 - u * .3 : (1 - u) / .34 * .8);
    if (p.distanceToSquared(s.m.position) > 1e-6) s.m.lookAt(p);
    s.m.position.copy(p);
    if (Math.random() < dt * 50) puff(_w.copy(p), { color: 0xd6cdbf, size: rnd(.8, 1.4), life: rnd(1.5, 2.5), grow: 2.2, op: .45 });
    if (u >= 1) {
      explode(s.T.clone().setY(s.T.y + .5), 16, 600, true, true);
      for (const t of trucks) if (!t.wrecked && t.pos.distanceTo(s.T) < 10) hurtTruck(t, 2000, true);
      scene.remove(s.m); tac.splice(i, 1);
    }
  }
}
// ---------- enemy headquarters and an armoured vehicle: targets worth a guided missile ----------
let hq = null;
function setupTargets() {
  hq = null;
  const far = houses.filter(h => !h.shop && !h.dead).sort((a, b) => Math.hypot(b.x - roadA.x, b.z - roadA.y) - Math.hypot(a.x - roadA.x, a.z - roadA.y));
  const h = far.find(o => o.top - o.y0 > 6 && Math.hypot(o.x - village.x, o.z - village.z) < 160) || far[0];
  if (!h) return;
  hq = h;
  if (!h.hqMark) { // a radio mast and the faction's flag on the roof, so it can be picked out from afar
    const g = new THREE.Group(); g.position.set(h.x, h.top, h.z); scene.add(g); h.hqMark = g;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 9, 6), mat(0x9a9a96)); m.position.y = 4.5; g.add(m);
    for (const y of [3, 6, 8.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, .08, .08), mat(0x9a9a96)); b.position.y = y; g.add(b); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide })); f.position.set(1.2, 3.4, 0); g.add(f);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .15, 12), mat(0xd8d8d4)); d.rotation.z = PI / 2.6; d.position.set(-.9, 1.2, .6); g.add(d); // satellite dish
  }
  h.hqMark.visible = true; h.hq = true;
  // an armoured vehicle (up-armoured technical) parked beside it
  const ax = h.x + h.w / 2 + 6, az = h.z;
  if (Math.abs(ax) < PLAY - 10 && hAt(ax, az) > seaY + .5 && !solids.some(q => ax > q.x0 - 3 && ax < q.x1 + 3 && az > q.z0 - 3 && az < q.z1 + 3)) {
    const t = spawnTruck(ax, az, rnd(0, PI * 2), 'enemy', 0x3e4433); t.hp *= 3; t.armor = true;
  }
}
function updateTargets() {
  if (hq && hq.hq && hq.dead) { hq.hq = false; if (hq.hqMark) hq.hqMark.visible = false; feed('💥 دمّرت مقر ' + FOES[LV.foe || 'ghuzat'].name + '!'); say('المقر انتهى! أحسنت'); }
}
function resetSam() {
  for (const h of enemyAir) scene.remove(h.g); enemyAir.length = 0;
  for (const s of samMissiles) scene.remove(s.m); samMissiles.length = 0;
  for (const s of tac) scene.remove(s.m); tac.length = 0;
  player.heliT = rnd(70, 100); player.tacCd = 0; samT = null; samLockT = 0; setTone(null);
  setupTargets();
}
function updateSam(dt) { updateEnemyAir(dt); updateSamMissiles(dt); updateTactical(dt); updateTargets(); }

export { samMissiles, enemyAir, spawnEnemyHeli, hurtHeli, shootAir, samLock, samFire, callTactical, updateSam, resetSam, hq };
Object.defineProperties(later, {
  shootAir: { get: () => shootAir, enumerable: true },
  samLock: { get: () => samLock, enumerable: true },
  samFire: { get: () => samFire, enumerable: true },
  callTactical: { get: () => callTactical, enumerable: true },
  enemyAir: { get: () => enemyAir, enumerable: true },
});
