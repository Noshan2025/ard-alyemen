// src/weapons/sam.js — air defence and long-range strikes:
//  * a shoulder-fired surface-to-air missile (Strela-style) with an infra-red seeker: no lock, no aiming. Point it the right way
//    and fire; the burning missile snakes its way to the nearest heat: helicopter, drone, warship or fighting vehicle
//  * enemy attack helicopters that come in during long fights and rocket the squad
//  * a guided tactical missile called from the support menu (or T): it flies in from behind and dives on the target
//  * the targets it is meant for: the enemy headquarters and an armoured vehicle parked beside it
import * as THREE from 'three';
import { $, LV, PI, rnd, clamp, scene, camera, later, mergeByMaterial, VW, VH, FOES } from '../core.js';
import { hAt, PLAY, village, houses, roadA, roadB, seaY, solids } from '../levels/terrain.js';
import { burnGeo, burnMat, explode, haloMat, puff, tracer, __set_shake, shake } from '../fx.js';
import { AC, master, sfx } from '../audio.js';
import { npcs, mat } from '../characters.js';
import { trucks, spawnTruck, hurtTruck } from '../vehicles/trucks.js';
import { drones, downDrone, missileMesh } from '../vehicles/enemy.js';
import { makeHeli, makeJet, aimGround } from './air.js';
import { dropBomb } from './projectiles.js';
import { player, curW } from './player.js';
import { los } from './rays.js';
import { cloth } from '../cloth.js';
import { hurtPlayer, eyePos, camDir } from './combat.js';
import { say, feed } from '../ui/hud.js';
import { resetNavy, updateNavy } from './navy.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
// ---------- enemy helicopters ----------
const enemyAir = [];
function spawnEnemyHeli() {
  if (LV.navy) { // off Aden and Al-Hudaydah they lift off from the ships; with the ships gone there are no more
    const pad = later.navyPad(); if (!pad) return null;
    const H = makeHeli(); pad.tint(H.g); H.g.position.copy(pad.pos); H.g.rotation.y = pad.yaw;
    const h = { ...H, pos: H.g.position, vel: new THREE.Vector3(), hp: 900, alive: true, fall: 0, fireT: rnd(6, 9), gunT: 3, orb: Math.random() < .5 ? 1 : -1, ang: Math.atan2(pad.pos.z - player.pos.z, pad.pos.x - player.pos.x), heat: true, rise: .01, y0: pad.pos.y };
    enemyAir.push(h); return h;
  }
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
  if (h.cargo) { if (h.hp <= 0) { h.alive = false; h.fall = .01; if (byPlayer) { player.kills++; feed(h.n ? 'أسقطت طائرة الإنزال!' : 'أسقطت طائرة المظليين قبل أن يقفزوا! 💥'); say('سقطت طائرة الإنزال! الله أكبر'); } } return; }
  if (h.jet) { if (h.hp <= 0) { h.alive = false; h.fall = .01; h.spin = Math.random() < .5 ? 2.6 : -2.6; if (byPlayer) { player.kills++; feed('أسقطت طائرة العدو الحربية!'); say('سقطت الطائرة! الله أكبر'); } } return; }
  if (h.hp <= 0) { h.alive = false; h.fall = .01; if (byPlayer) { player.kills++; feed('أسقطت مروحية العدو!'); say('سقطت المروحية! الله أكبر'); } }
}
// bullets and heavy machine-gun rounds along o + d*t
function shootAir(o, d, maxT, dmg) {
  for (const h of enemyAir) {
    if (!h.alive) continue;
    _v.copy(h.pos).sub(o); const t = _v.dot(d); if (t < 0 || t > maxT) continue;
    if (_v.addScaledVector(d, -t).length() < (h.cargo ? 6 : h.jet ? 5 : 3.2)) { hurtHeli(h, dmg * .35, true); later.__set_crossHitT(.1); return true; }
  }
  return false;
}
// ---------- enemy attack jets: they come in low over the town, lay a stick of bombs on the squad, turn round and do it again ----------
const JET = { v: 92, alt: 78, turn: .55 };
let foeJet = null;
function spawnEnemyJet() {
  if (!foeJet) { foeJet = makeJet(true).g; mergeByMaterial(foeJet); scene.remove(foeJet); }
  const g = foeJet.clone(), P = player.vehicle ? player.vehicle.pos : player.pos, a = rnd(0, PI * 2), y = Math.max(hAt(P.x, P.z), seaY) + JET.alt;
  scene.add(g); g.position.set(P.x + Math.cos(a) * 950, y + 60, P.z + Math.sin(a) * 950);
  const j = { g, jet: true, pos: g.position, vel: new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)).multiplyScalar(JET.v), hp: 700, alive: true, fall: 0, heat: true, phase: 'in', pass: 0, bombs: 0, bank: 0, tgt: P.clone(), loud: false };
  enemyAir.push(j); feed('⚠️ طائرة حربية معادية قادمة للقصف! وجّه الصاروخ الحراري نحوها واضرب'); say('طائرة العدو! انتشروا');
  return j;
}
// heat flares: burning decoys thrown out in pairs when a missile closes in; now and then the seeker takes one for the engine
const flares = [], FOOL = .4;
function dropFlare(j, side) {
  const g = new THREE.Sprite(haloMat); g.position.copy(j.pos).addScaledVector(j.vel, -.06); scene.add(g);
  _v.set(j.vel.z, 0, -j.vel.x).normalize().multiplyScalar(side * rnd(16, 30));
  const f = { g, flare: true, alive: true, pos: g.position, vel: j.vel.clone().multiplyScalar(.7).add(_v), t: rnd(3.2, 4.4), e: 0 }; f.vel.y += rnd(-4, 7);
  flares.push(f); return f;
}
function updateFlares(dt) {
  for (let i = flares.length - 1; i >= 0; i--) {
    const f = flares[i]; f.t -= dt; f.vel.multiplyScalar(Math.exp(-dt * .9)); f.vel.y -= 9 * dt; f.pos.addScaledVector(f.vel, dt);
    if (f.t <= 0 || f.pos.y < Math.max(hAt(f.pos.x, f.pos.z), seaY)) { f.alive = false; scene.remove(f.g); flares.splice(i, 1); continue; }
    f.g.scale.setScalar(rnd(4.5, 7) * Math.min(1, f.t) * Math.max(1, camera.position.distanceTo(f.pos) / 110));
    if ((f.e -= dt) <= 0) { f.e = .1; puff(f.pos, { color: 0xf1ece2, size: 1, life: 1.3, grow: 2.6, op: .5 }); puff(f.pos, { color: 0xffd070, size: rnd(.5, .9), life: .35, grow: .4, add: true, vel: _w.set(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3)) }); }
  }
}
function jetFlares(j, dt) {
  for (const s of samMissiles) if (s.tgt === j && !s.met && s.m.position.distanceTo(j.pos) < 280) {
    s.met = true; if ((j.salvos = (j.salvos || 0) + 1) > 3) continue; // three salvos on board
    j.fl = 7; j.flT = 0; s.fool = j.fool ?? Math.random() < FOOL; feed('🔥 الطائرة أطلقت بالونات حرارية!');
  }
  if (j.fl > 0 && (j.flT -= dt) <= 0) {
    j.flT = .11; j.fl--; const a = dropFlare(j, 1); dropFlare(j, -1);
    if (j.fl === 4) for (const s of samMissiles) if (s.fool && s.tgt === j) { s.fool = false; s.tgt = a; a.t = 4.4; say('البالونات خدعت الصاروخ! اضرب مرة ثانية'); }
  }
}
function updateJet(j, dt, P) {
  const q = j.pos; if (j.alive) jetFlares(j, dt);
  if (!j.alive) { // hit: rolling over, burning, down to the ground
    j.fall += dt; j.vel.y -= 11 * dt; q.addScaledVector(j.vel, dt); j.bank += j.spin * dt;
    j.g.rotation.set(-Math.atan2(j.vel.y, Math.hypot(j.vel.x, j.vel.z)), Math.atan2(j.vel.x, j.vel.z), j.bank, 'YXZ');
    const L = j.vel.length();
    for (j.far = (j.far || 0) + L * dt; j.far > 3.2; j.far -= 3.2) {
      _v.copy(q).addScaledVector(j.vel, -j.far / L);
      puff(_v, { color: 0x1d1916, size: rnd(2, 3.4), life: rnd(2.2, 3.4), grow: 2.2, op: .75 });
      puff(_v, { color: HOT[Math.random() * 3 | 0], size: rnd(1.8, 3.2), life: rnd(.25, .5), grow: .6, add: true });
    }
    const gy = Math.max(hAt(q.x, q.z), seaY);
    if (q.y < gy + 1 || j.fall > 14) { if (q.y < gy + 20) explode(_v.copy(q).setY(gy + 1).clone(), 12, 220, true, false); return true; }
    return false;
  }
  const flat = Math.hypot(P.x - q.x, P.z - q.z);
  if (j.phase === 'in' && !j.bombs) j.tgt.copy(P); // tracks the player until the first bomb is away
  const dx = j.tgt.x - q.x, dz = j.tgt.z - q.z, hd = Math.hypot(dx, dz), yaw = Math.atan2(j.vel.x, j.vel.z);
  let rate = 0;
  if (j.phase === 'in') {
    const e = Math.atan2(dx, dz) - yaw, err = Math.atan2(Math.sin(e), Math.cos(e)); rate = clamp(err * 1.6, -JET.turn, JET.turn);
    const ground = Math.max(hAt(j.tgt.x, j.tgt.z), seaY), fallT = Math.sqrt(2 * Math.max(5, q.y - ground) / 9.8), lead = JET.v * fallT;
    if (!j.loud && hd < 520) { j.loud = true; sfx('jet', 60, 1); }
    if (Math.abs(err) < .12 && hd < lead + 24 - j.bombs * 16 && hd > 40 && j.bombs < 4) { // a stick of four, 16 m apart, walking across the target
      dropBomb(_v.copy(q).setY(q.y - 1.5), _w.copy(j.vel).setY(0).add(_o.set(rnd(-1.6, 1.6), 0, rnd(-1.6, 1.6))), true);
      if (!j.bombs++) say('قنابل من الجو! ابتعد'); }
    if (j.bombs && hd < 60 || hd < 30) { j.phase = 'away'; j.pass++; }
  } else if (flat > (j.pass >= 3 ? 1100 : 560)) { if (j.pass >= 3) { j.gone = true; return true; } j.phase = 'in'; j.bombs = 0; j.loud = false; }
  const c = Math.cos(rate * dt), s = Math.sin(rate * dt), vx = j.vel.x * c + j.vel.z * s; j.vel.z = j.vel.z * c - j.vel.x * s; j.vel.x = vx;
  // height: over whatever ground is coming up, a climb after each run
  const u = 1.6, gy = Math.max(seaY, hAt(q.x, q.z), hAt(q.x + j.vel.x * u, q.z + j.vel.z * u), hAt(q.x + j.vel.x * 3, q.z + j.vel.z * 3)), base = Math.max(seaY, hAt(P.x, P.z)) + JET.alt + (j.phase === 'away' ? 45 : 0);
  j.vel.y += (clamp((Math.max(base, gy + 55) - q.y) * .5, -16, 34) - j.vel.y) * Math.min(1, dt * 1.4);
  q.addScaledVector(j.vel, dt); j.bank += (-rate * 1.7 - j.bank) * Math.min(1, dt * 2.5);
  j.g.rotation.set(-Math.atan2(j.vel.y, JET.v), Math.atan2(j.vel.x, j.vel.z), j.bank, 'YXZ');
  if (Math.random() < dt * 22) puff(_v.copy(q).addScaledVector(j.vel, -.08), { color: j.hp < 400 ? 0x2a2622 : 0x9a948a, size: 1.6, life: 1.6, grow: 3, op: j.hp < 400 ? .7 : .22 });
  return false;
}
function updateEnemyAir(dt) {
  updateFlares(dt);
  if ((player.jetT = (player.jetT ?? rnd(45, 65)) - dt) <= 0) {
    player.jetT = rnd(85, 120);
    if (!enemyAir.some(h => h.jet) && (LV.navy || npcs.some(n => n.team === 'enemy' && n.alive))) spawnEnemyJet();
  }
  // a helicopter joins the fight now and then while the enemy still holds the town
  if ((player.heliT = (player.heliT ?? rnd(70, 100)) - dt) <= 0) {
    player.heliT = LV.navy ? rnd(55, 80) : rnd(110, 150);
    if (!enemyAir.some(h => h.alive && !h.jet && !h.cargo) && (LV.navy || npcs.some(n => n.team === 'enemy' && n.alive))) spawnEnemyHeli();
  }
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  for (let i = enemyAir.length - 1; i >= 0; i--) {
    const h = enemyAir[i]; if (h.own) { if (h.own(h, dt)) { scene.remove(h.g); enemyAir.splice(i, 1); } continue; } if (h.jet) { if (updateJet(h, dt, P)) { scene.remove(h.g); enemyAir.splice(i, 1); } continue; }
    const spin = h.rise && h.alive ? Math.min(1, h.rise / 3.5) : 1; if (h.rot) h.rot.rotation.y += dt * 28 * spin; if (h.tr) h.tr.rotation.x += dt * 34;
    if (!h.alive) { // spinning down in smoke, then the crash
      h.fall += dt; h.vel.y -= 9.8 * dt; h.g.rotation.y += dt * 4; h.pos.addScaledVector(h.vel, dt);
      if (Math.random() < dt * 30) puff(_v.copy(h.pos), { color: 0x2a2622, size: rnd(1.5, 3), life: rnd(2, 3.5), grow: 2.5, op: .7 });
      const gy = Math.max(hAt(h.pos.x, h.pos.z), seaY); if (h.pos.y < gy + 1 || h.fall > 9) { explode(_v.copy(h.pos).setY(gy + 1), 10, 250, true, false); scene.remove(h.g); enemyAir.splice(i, 1); }
      continue;
    }
    if (h.rise) { // rotors running up on the deck, then straight up and away
      h.rise += dt; if (h.rise > 3.5) { h.vel.y = Math.min(8, h.vel.y + dt * 3.5); h.pos.addScaledVector(h.vel, dt); h.g.rotation.x = Math.min(.12, (h.pos.y - h.y0) * .006); }
      if (Math.random() < dt * 14) { const a = rnd(0, PI * 2); puff(_v.set(h.pos.x + Math.cos(a) * 5, h.y0 - 1.6, h.pos.z + Math.sin(a) * 5), { color: 0xd5dcdc, size: rnd(1, 2), life: .8, grow: 2, op: .3, vel: new THREE.Vector3(Math.cos(a) * 7, .4, Math.sin(a) * 7) }); }
      if (h.pos.y > h.y0 + 30) h.rise = 0; continue;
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
    const d = h.pos.distanceTo(P), sees = d < 260 * (later.sight ?? 1) && los(_o.copy(h.pos), _d.set(P.x, P.y + 1.5, P.z));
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
// ---------- heat-seeking missiles (Strela, Stinger, Konkurs): point, fire, and the seeker does the rest ----------
let samT = null, seekT = 0, tone = null;
function setTone(kind) { // a steady seeker tone through the sight while something hot is in front
  if (!AC) return;
  if (!kind) { if (tone) { tone.g.gain.setTargetAtTime(0, AC.currentTime, .03); tone.o.stop(AC.currentTime + .2); tone = null; } return; }
  if (!tone) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(master); o.frequency.value = 1480; o.start(); tone = { o, g }; }
  tone.g.gain.setTargetAtTime(.04, AC.currentTime, .02);
}
function airTargets() {
  const L = [];
  for (const h of enemyAir) if (h.alive) L.push({ o: h, p: h.pos });
  for (const d of drones) if (d.team === 'enemy' && !d.dead) L.push({ o: d, p: d.pos });
  if (LV.navy) for (const s of later.ships) if (s.alive) L.push({ o: s, p: s.pos, ship: true });
  return L;
}
const man = o => npcs.includes(o);
const hot = o => o.wheels ? !o.wrecked : o.alive ?? !o.dead; // still worth chasing
const isShip = o => LV.navy && later.ships.includes(o);
const heatPoint = (o, out) => { out.copy(o.pos); if (o.wheels) out.y += 1.1; else if (man(o)) out.y += 1; else if (isShip(o)) out.y += 4; return out; };
// the hottest thing within `cone` of the nose; what stands in plain sight wins over what hides behind a house
function seekHeat(o, d, cone, men) { return heatIn(o, d, cone) || (men ? heatIn(o, d, cone, true) : null); } // a body is a faint source: only when no engine is burning in front
function heatIn(o, d, cone, men) {
  const C = men ? [] : airTargets().map(t => ({ o: t.o, w: t.ship ? 1.1 : .55 }));
  if (!men) for (const t of trucks) if (!t.wrecked && t.team === 'enemy') C.push({ o: t, w: 1 });
  if (men) for (const n of npcs) if (n.alive && n.team === 'enemy') C.push({ o: n, w: 1 });
  for (const c of C) {
    heatPoint(c.o, _v).sub(o); const L = _v.length(), a = Math.acos(clamp(_v.dot(d) / Math.max(L, .01), -1, 1));
    c.s = L < 12 || L > 1400 || a > cone ? 9 : a * c.w + L / 9000; // mostly where the tube points
  }
  C.sort((a, b) => a.s - b.s); let n = 0;
  for (const c of C) { if (c.s >= 9 || n++ > 5) break; if (los(_o.copy(o), heatPoint(c.o, _w))) return c.o; }
  return C.length && C[0].s < 9 ? C[0].o : null;
}
function samLock(dt) { // no lock to wait for: the marker only shows what the missile will go after
  const el = $('lock'), def = curW().def;
  if (!def.guided || player.vehicle || player.drone || !player.alive) { if (samT || tone) { samT = null; setTone(null); } el.classList.add('hide'); return; }
  if ((seekT -= dt) <= 0 || samT && !hot(samT)) { seekT = .2; samT = seekHeat(camera.position, camDir(_d), .8, !def.air); }
  setTone(samT && player.ads ? 'lock' : null);
  const tp = samT && heatPoint(samT, _v).project(camera), on = tp && tp.z < 1 && Math.abs(tp.x) < 1 && Math.abs(tp.y) < 1;
  el.classList.toggle('hide', !on); if (!on) return;
  el.classList.add('on'); el.textContent = 'هدف حراري';
  el.style.left = (tp.x * .5 + .5) * VW() + 'px'; el.style.top = (-tp.y * .5 + .5) * VH() + 'px';
}
const samMissiles = [], HOT = [0xff9a30, 0xff6a18, 0xffc050];
function samFire(from, dir, kon) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 8).rotateX(PI / 2), mat(0x5a6146)); g.add(body);
  const fl = [0, 1].map(k => { const f = new THREE.Mesh(burnGeo, burnMat); f.rotation.set(PI / 2, k * PI / 2, 0, 'XYZ'); f.frustumCulled = false; g.add(f); return f; }), glow = new THREE.Sprite(haloMat); glow.position.z = -.6; g.add(glow);
  g.position.copy(from); g.lookAt(_v.copy(from).add(dir)); scene.add(g);
  const tgt = seekHeat(from, dir, .8, kon);
  samMissiles.push({ m: g, fl, glow, dir: dir.clone(), vel: dir.clone().multiplyScalar(38), tgt, kon, life: 16, age: 0, far: 0, look: 0, clear: true, up: 0, way: new THREE.Vector3(), a: rnd(0, 6), b: rnd(0, 6), turn: Math.random() < .5 ? 1 : -1 });
  setTone(null);
  if (!tgt) say('لا يوجد هدف حار أمامك، الصاروخ يبحث في طريقه');
  __set_shake(Math.max(shake, .25));
  for (let i = 0; i < 10; i++) puff(_v.copy(from).addScaledVector(dir, -1.4), { color: 0xd6d0c4, size: rnd(.6, 1.2), life: rnd(.8, 1.6), grow: 2.5, op: .6 }); // back-blast
}
const _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _want = new THREE.Vector3(), _prev = new THREE.Vector3(), _q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function updateSamMissiles(dt) {
  for (let i = samMissiles.length - 1; i >= 0; i--) {
    const s = samMissiles[i], pos = s.m.position; s.life -= dt; s.age += dt;
    if (s.tgt && !hot(s.tgt)) s.tgt = null;
    const look = (s.look -= dt) <= 0; if (look) s.look = .07;
    if (!s.tgt && look) s.tgt = seekHeat(pos, s.dir, 1.1, s.kon);
    const tg = s.tgt, ship = tg && isShip(tg), low = tg && (tg.wheels || man(tg)); let dist = 999;
    if (tg) {
      heatPoint(tg, _want); dist = _want.distanceTo(pos); if (tg.jet || tg.cargo) _want.addScaledVector(tg.vel, Math.min(2.5, dist / 190)); // a jet is led, not chased
      if (look) { s.clear = !low || los(_o.copy(pos), _w.copy(_want)); s.up = dist > 16 && (!los(_o.copy(pos), _w.copy(pos).addScaledVector(s.dir, Math.min(34, dist - 6))) || !los(_o.copy(pos), _w.copy(pos).addScaledVector(s.vel, Math.min(.4, (dist - 6) / s.vel.length())))) ? 1 : 0;
        if (s.up) { // something solid ahead: whichever way round it is open, over the top first
          _s1.crossVectors(s.dir, UP).normalize(); s.way.copy(UP);
          for (const [x, y] of [[0, 1], [.8, .6], [-.8, .6], [1, .1], [-1, .1]]) { _s2.copy(_s1).multiplyScalar(x).addScaledVector(UP, y); if (los(_o.copy(pos), _w.copy(s.dir).addScaledVector(_s2, 1.1).normalize().multiplyScalar(Math.min(32, dist)).add(pos))) { s.way.copy(_s2); break; } }
        } }
      const hd = low ? Math.hypot(_want.x - pos.x, _want.z - pos.z) : 0;
      if (!s.clear) _want.y += Math.min(60, 22 + hd * .6); else if (hd > 35) _want.y += Math.min(24, (hd - 35) * .5); // over the walls and houses, then a dive onto the roof
      _want.sub(pos).normalize(); if (s.up) _want.addScaledVector(s.way, 1.8);
      if (dist > 20 && pos.y < Math.max(hAt(pos.x, pos.z), seaY) + 3) _want.y += .25;
      _want.normalize(); const off = s.dir.dot(_want); s.brake = .35 + .65 * clamp((off + .2) / 1.1, 0, 1); // turning hard it slows down, so it never circles its target
      if (off < -.9) s.dir.addScaledVector(UP, .3); // dead astern: pick a side to turn to
      s.dir.lerp(_want, Math.min(1, dt * ((s.up ? 11 : 4) + 160 / Math.max(dist, 4)))).normalize();
    }
    const jet = tg && (tg.jet || tg.flare), sp = Math.min(jet ? 210 : s.kon ? 85 : 100, 38 + s.age * (jet ? 130 : 60)) * (s.brake ?? 1);
    // the flight itself snakes: quick hard corrections from side to side, dying away just before the hit
    const k = Math.min(1, s.age * 2.5) * clamp((dist - (low ? 28 : 12)) / 30, 0, 1) * (s.up ? 0 : 1), saw = x => Math.asin(Math.sin(x)) / 1.5708;
    _s1.crossVectors(s.dir, UP); if (_s1.lengthSq() < 1e-4) _s1.set(1, 0, 0); _s1.normalize(); _s2.crossVectors(_s1, s.dir);
    let side = saw(s.age * 8 + s.a) * .95 + Math.sin(s.age * 4.1 + s.b) * .3, lift = Math.sin(s.age * 6.3 + s.b) * .42;
    if (pos.y < Math.max(hAt(pos.x, pos.z), seaY) + 7) lift = Math.abs(lift);
    s.vel.copy(s.dir).addScaledVector(_s1, side * k * s.turn).addScaledVector(_s2, lift * k).normalize().multiplyScalar(sp);
    _prev.copy(pos); pos.addScaledVector(s.vel, dt); s.m.lookAt(_v.copy(pos).add(s.vel));
    // burning motor: a long flickering flame, sparks, and a smoke trail that keeps the shape of the path
    const cd = camera.position.distanceTo(pos), big = Math.max(1, cd / 70), fl = rnd(2.6, 4.2) * big;
    s.fl.forEach(f => { f.scale.set(.55 * big, fl, 1); f.position.z = -.4 - fl / 2; }); s.glow.scale.setScalar(rnd(1.5, 2.2) * big * Math.min(1, .35 + cd / 20));
    for (s.far += sp * dt; s.far > 1.9; s.far -= 1.9) {
      _w.copy(pos).addScaledVector(s.vel, -s.far / sp - .01);
      puff(_w, { color: 0xe9e3d8, size: .8 * Math.min(2, big), life: rnd(2, 2.8), grow: 2.4, op: .7 });
      puff(_w, { color: HOT[Math.random() * 3 | 0], size: rnd(.6, 1) * Math.min(2, big), life: rnd(.3, .6), grow: .5, add: true });
    }
    if (ship || LV.navy) { const q = later.shipHit(_prev, pos); if (q) { // into a warship's side
      const sh = later.ships.reduce((a, b) => b.g.visible && b.pos.distanceTo(q) < a.pos.distanceTo(q) ? b : a);
      explode(q.clone(), 4, 0, true, false); later.hurtShipAt(sh, q, 300); scene.remove(s.m); samMissiles.splice(i, 1); continue; } }
    let hit = null, wall = false, ground = false; const n = Math.max(1, Math.ceil(sp * dt / 1.4));
    for (let j = 1; j <= n && !hit && !wall && !ground; j++) { // small steps, so a fast missile never skips a target or a wall
      _q.lerpVectors(_prev, pos, j / n);
      for (const a of airTargets()) if (!a.ship && a.p.distanceTo(_q) < (a.o.cargo ? 10 : a.o.jet ? 8 : a.o === tg ? 4 : 6)) { hit = a.o; break; }
      if (!hit && tg && tg.flare && tg.pos.distanceTo(_q) < 5) { hit = tg; break; }
      if (!hit) for (const t of trucks) if (!t.wrecked && t.team === 'enemy' && (t.tank ? later.inTank(t, _q) : _v.copy(t.pos).setY(t.pos.y + 1.1).distanceTo(_q) < 2.4)) { hit = t; break; }
      if (!hit && s.kon) for (const m of npcs) if (m.alive && m.team === 'enemy' && _v.copy(m.pos).setY(m.pos.y + 1).distanceTo(_q) < 1.3) { hit = m; break; }
      if (!hit) for (const o of solids) if (_q.x > o.x0 && _q.x < o.x1 && _q.z > o.z0 && _q.z < o.z1 && _q.y > o.y0 && _q.y < o.y1) { wall = true; break; }
      if (!hit && !wall) ground = _q.y < Math.max(hAt(_q.x, _q.z), seaY);
    }
    if (!hit && !wall && !ground && s.life > 0) continue;
    pos.copy(_q);
    const air = hit && !hit.wheels && !man(hit), low2 = !air && s.life > 0;
    if (wall) later.roomShot(pos, _d.copy(s.vel).normalize(), Infinity, 3);
    if (hit && hit.wheels) hurtTruck(hit, 1100, true);
    explode(pos.clone(), low2 ? 7 : 4, low2 ? s.kon ? 420 : 260 : 30, true, false);
    if (!low2) for (let k = 0; k < 6; k++) puff(_w.copy(pos), { color: 0xfff0b0, size: rnd(2, 4), life: .12, add: true }); // the airburst flash
    for (let k = 0; k < 14; k++) puff(_v.copy(pos), { color: k % 3 ? 0x24201c : 0xff9a3a, size: rnd(1.5, 3.5), life: rnd(1.5, 3), grow: 2.2, op: .85 });
    if (hit && hit.flare) hit.t = 0; else if (air) { if (enemyAir.includes(hit)) hurtHeli(hit, 1000, true); else downDrone(hit, true); }
    for (const h of enemyAir) if (h.alive && h !== hit && h.pos.distanceTo(pos) < 8) hurtHeli(h, 600, true);
    scene.remove(s.m); samMissiles.splice(i, 1);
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
  T.y = LV.navy ? Math.max(T.y, hAt(T.x, T.z), seaY) : hAt(T.x, T.z); // a ship's deck stays the aim point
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
    const f = cloth(3.2, 2, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide })); f.position.set(.1, 7.3, 0); g.add(f);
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
  for (const f of flares) scene.remove(f.g); flares.length = 0;
  player.jetT = rnd(45, 65); player.heliT = LV.navy ? rnd(16, 24) : rnd(70, 100); resetNavy(); player.tacCd = 0; samT = null; setTone(null);
  setupTargets();
}
function updateSam(dt) { updateNavy(dt); updateEnemyAir(dt); updateSamMissiles(dt); updateTactical(dt); updateTargets(); }

export { flares, samMissiles, enemyAir, spawnEnemyJet, spawnEnemyHeli, hurtHeli, shootAir, samLock, samFire, callTactical, updateSam, resetSam, hq };
Object.defineProperties(later, {
  shootAir: { get: () => shootAir, enumerable: true },
  samLock: { get: () => samLock, enumerable: true },
  samFire: { get: () => samFire, enumerable: true },
  callTactical: { get: () => callTactical, enumerable: true },
  enemyAir: { get: () => enemyAir, enumerable: true },
});
