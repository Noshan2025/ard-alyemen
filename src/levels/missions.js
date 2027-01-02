// src/levels/missions.js — who you fight, and the extra objective some levels carry:
//  * smugglers (المهرّبون): a convoy of lorries and fast technicals loads up beyond the town and runs for the desert or
//    the coast road once it is alerted; stop every vehicle before it gets away
//  * highway bandits (قطّاع الطرق): ambushes dug in along the mountain road between you and the town; clear each one
//  * escort (مرافقة قافلة): our supply lorries drive in along the road; they stop under fire and wait for you,
//    and the mission fails if two of the three are destroyed
//  * hostages (تحرير رهائن): three men held sitting in the walled yard of a house, under guard; kill the guards and
//    reach them; a blast of yours that catches them kills them
//  * defend (الدفاع عن موقع): reach a sandbagged post and hold it against four waves until support arrives
//  * depot (تفجير مخزن ذخيرة): get to the ammunition store, set the charge (stand by it), get clear before it goes;
//    a rocket into the stacks sets it off as well
// The faction's name shows in the mission text, in the HUD and on every enemy.
import * as THREE from 'three';
import { $, LV, PI, rnd, clamp, scene, later, FOES } from '../core.js';
import { hAt, PLAY, village, roadA, roadB, seaY, solids, box, houses, addSolid } from './terrain.js';
import { explode, tracer, puff } from '../fx.js';
import { blockGeo } from './mountain.js';
import { npcs, spawnNpc, mat } from '../characters.js';
import { trucks, spawnTruck, hurtTruck, placeTruck } from '../vehicles/trucks.js';
import { moveVehicle } from '../vehicles/enemy.js';
import { player } from '../weapons/player.js';
import { say, feed } from '../ui/hud.js';
import { __set_enemyTotal, enemyTotal } from './spawn.js';

const FOE = () => FOES[LV.foe || 'ghuzat'];
const M = { convoy: [], route: [], go: false, escaped: 0, t: 0, ambush: [], said: {} };

// ---------- the smuggling convoy ----------
function convoyRoute() {
  // from a loading ground past the town (away from where we come in), out along a track to the edge of the map
  const u = new THREE.Vector2(roadB.x - roadA.x, roadB.y - roadA.y).normalize(), v = new THREE.Vector2(-u.y, u.x);
  const dry = (x, z) => Math.abs(x) < PLAY - 18 && Math.abs(z) < PLAY - 18 && hAt(x, z) > seaY + 1;
  const R = (LV.innerR || 60) + 40;
  let side = 1;
  for (const sd of [1, -1]) { const x = village.x + u.x * R + v.x * sd * 120, z = village.z + u.y * R + v.y * sd * 120; if (dry(x, z)) { side = sd; break; } }
  const pts = [];
  for (const [f, s] of [[R, 0], [R + 30, 40], [R + 50, 110], [R + 70, 190]]) {
    let x = village.x + u.x * f + v.x * side * s, z = village.z + u.y * f + v.y * side * s;
    x = clamp(x, -PLAY + 20, PLAY - 20); z = clamp(z, -PLAY + 20, PLAY - 20);
    for (let k = 0; k < 12 && !dry(x, z); k++) { x -= v.x * side * 12; z -= v.y * side * 12; }
    pts.push(new THREE.Vector2(x, z));
  }
  // and on to the nearest edge of the map: that is where they get away
  const L = pts[pts.length - 1], ex = Math.abs(L.x) > Math.abs(L.y) ? Math.sign(L.x) * (PLAY - 8) : L.x, ez = Math.abs(L.x) > Math.abs(L.y) ? L.y : Math.sign(L.y) * (PLAY - 8);
  pts.push(new THREE.Vector2(ex, ez));
  return pts;
}
function spawnConvoy() {
  M.route = convoyRoute(); M.convoy.length = 0; M.go = M.told = false; M.escaped = 0; M.t = 0;
  const [a, b] = M.route, yaw = Math.atan2(b.x - a.x, b.y - a.y);
  // two lorries with tarpaulin loads and a technical leading them
  for (let k = 0; k < 3; k++) {
    const x = a.x - Math.sin(yaw) * k * 11, z = a.y - Math.cos(yaw) * k * 11;
    const t = spawnTruck(x, z, yaw, 'enemy', [0x8a6a3e, 0xb5ad98, 0x6e7a5a][k]);
    if (k > 0) { // the cargo under a tarpaulin, lashed down
      const c = box(2, 1.1, 2.6, mat(0x5b5a3e), 0, 2.05, -1.3, t.g); c.castShadow = true;
      box(2.06, .12, 2.66, mat(0x47462f), 0, 2.62, -1.3, t.g);
      t.hp *= 1.4;
    }
    t.convoy = true; t.drive = false; t.cw = 1; t.mhp0 = t.hp;
    const n = spawnNpc('enemy', 'smug', x, z); n.truck = t; t.gunner = n; n.convoyDriver = true;
    M.convoy.push(t);
  }
  // a few guards at the loading ground
  for (let k = 0; k < 4; k++) spawnNpc('enemy', 'smug', a.x + rnd(-10, 10), a.y + rnd(-10, 10));
}
function convoyDrive(t, dt) {
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  if (!M.go) { t.speed *= 1 - dt * 2; return; }
  const W = M.route[t.cw]; if (!W) return;
  const tx = W.x, tz = W.y, dd = Math.hypot(tx - t.pos.x, tz - t.pos.z);
  if (dd < 10) { t.cw++; if (t.cw >= M.route.length) { escape(t); return; } }
  const want = Math.hypot(P.x - t.pos.x, P.z - t.pos.z) < 40 ? (LV.escort ? 9 : 13) : LV.escort ? 7 : 10; // where our own lorries came in first there is less time to cut them off
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += .9 * dt; }
  else {
    const dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.4 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    t.speed += clamp(want * (Math.abs(dy) > 1.2 ? .5 : 1) - t.speed, -12 * dt, 5 * dt);
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
function escape(t) {
  if (t.gone) return; t.gone = true; M.escaped++;
  scene.remove(t.g); t.wrecked = true; t.hp = 0;
  for (const n of npcs) if (n.truck === t && n.alive) { n.alive = false; n.g.visible = false; }
  feed('⚠️ مركبة من قافلة التهريب هربت!');
  if (LV.escort && M.escaped < 2) return; // here you also had our own lorries to bring in: one may slip away
  later.endGame(false, 'هربت قافلة التهريب');
}
function updateConvoy(dt) {
  if (!M.convoy.length) return;
  if (LV.escort && !E.done && !M.go) return; // one thing at a time: they wait until our own lorries are in
  M.t += dt;
  const P = player.vehicle ? player.vehicle.pos : player.pos, a = M.route[0];
  if (LV.escort) { // our lorries are in: now the smugglers are the objective, marked on the map, still loading until you are close
    const t = M.convoy.filter(t => !t.wrecked && t.gunner && t.gunner.alive).sort((p, q) => Math.hypot(p.pos.x - P.x, p.pos.z - P.z) - Math.hypot(q.pos.x - P.x, q.pos.z - P.z))[0]; later.objMark = t ? t.pos : null;
    if (t && !M.told) { M.told = true; feed('🎯 قافلة التهريب على الخريطة · اقترب واضربها قبل أن تهرب'); }
  }
  if (!M.go) {
    const near = Math.hypot(P.x - a.x, P.z - a.y) < (LV.escort ? 65 : 230), alerted = M.convoy.some(t => t.hp < t.mhp0) || !LV.escort && npcs.some(n => n.alive && n.team === 'enemy' && n.alerted && Math.hypot(n.pos.x - a.x, n.pos.z - a.y) < 40);
    if (near || alerted || M.t > 150) { M.go = true; feed('⚠️ قافلة التهريب انطلقت! اعترضها قبل أن تهرب'); say('القافلة تتحرك! اقطعوا عليها الطريق'); }
  }
}
function convoyLeft() { return M.convoy.filter(t => !t.wrecked && t.gunner && t.gunner.alive).length; } // a lorry whose driver is dead is stopped for good

// ---------- bandit ambushes on the road ----------
const boulders = [11, 12, 13, 14, 15].map(s => blockGeo(s, 3));
function spawnAmbushes() {
  M.ambush.length = 0;
  const L = roadA.distanceTo(roadB), u = new THREE.Vector2(roadB.x - roadA.x, roadB.y - roadA.y).normalize(), v = new THREE.Vector2(-u.y, u.x);
  for (const [f, k] of [[.3, 0], [.5, 1], [.68, 2]]) {
    const s = L * f, side = k % 2 ? -1 : 1, cx = roadA.x + u.x * s, cz = roadA.y + u.y * s, grp = [];
    // the road block: boulders rolled across the road and a burnt-out car
    if (k === 0) {
      for (let i = -2; i <= 2; i++) { const x = cx + v.x * i * 2.4, z = cz + v.y * i * 2.4, r = new THREE.InstancedMesh(boulders[i + 2], later.rockMat || mat(0x7d6e5c), 1); r.setMatrixAt(0, new THREE.Matrix4()); r.frustumCulled = false; r.castShadow = r.receiveShadow = true; r.scale.setScalar(rnd(.9, 1.35)); r.position.set(x, hAt(x, z) + .5, z); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); scene.add(r); r.userData.dyn = true; M.ambushProps = (M.ambushProps || []).concat(r); }
    }
    for (let i = 0; i < 4; i++) {
      const x = cx + v.x * side * rnd(16, 30) + u.x * rnd(-14, 14), z = cz + v.y * side * rnd(16, 30) + u.y * rnd(-14, 14);
      if (solids.some(q => x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1)) continue;
      const n = spawnNpc('enemy', 'smug', x, z); n.ambush = k; grp.push(n);
    }
    M.ambush.push({ grp, cleared: false, x: cx, z: cz });
  }
}
function updateAmbush() {
  for (const [i, a] of M.ambush.entries()) {
    if (a.cleared || a.grp.some(n => n.alive)) continue;
    a.cleared = true; const left = M.ambush.filter(o => !o.cleared).length;
    feed(`✅ تم تطهير الكمين ${i + 1}` + (left ? ` · بقي ${left}` : ' · الطريق آمن'));
    if (!left) say('الطريق صار آمن! تقدّموا');
  }
}


// ---------- shared ----------
const X = { mk: [], boomHooked: false };
const foeKind = () => (LV.foe || 'ghuzat') === 'ghuzat' ? 'merc' : 'smug';
const free = (x, z, m = 1.5) => Math.abs(x) < PLAY - 15 && Math.abs(z) < PLAY - 15 && hAt(x, z) > seaY + 1 && !solids.some(q => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m);
const pd = (p) => { const P = player.vehicle ? player.vehicle.pos : player.pos; return Math.hypot(P.x - p.x, P.z - p.z); };
function prop(w, h, d, col, x, y, z, solid) { const b = box(w, h, d, mat(col), x, y + h / 2, z); b.castShadow = b.receiveShadow = true; X.mk.push(b); if (solid) addSolid(x, z, w / 2, d / 2, y, y + h); return b; }
function guards(cx, cz, k, r0, r1) {
  const out = [];
  for (let i = 0, tries = 0; i < k && tries < 60; tries++) { const a = rnd(0, PI * 2), r = rnd(r0, r1), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!free(x, z, .6)) continue; const n = spawnNpc('enemy', foeKind(), x, z); n.yaw = Math.atan2(x - cx, z - cz); out.push(n); i++; }
  return out;
}

// ---------- escort: our supply lorries ----------
const E = { trucks: [], route: [], hold: '', done: false, fire: 0, saidHold: '' };
function spawnEscort() {
  const a = new THREE.Vector2(roadA.x, roadA.y), b = new THREE.Vector2(village.x, village.z), L = a.distanceTo(b), u = b.clone().sub(a).normalize();
  const end = Math.max(60, L - (LV.innerR || 50) * .6);
  E.route = []; for (let s = 60; s < end; s += 35) E.route.push(new THREE.Vector2(a.x + u.x * s, a.y + u.y * s)); E.route.push(new THREE.Vector2(a.x + u.x * end, a.y + u.y * end));
  E.trucks.length = 0; E.done = E.ok = false; E.hold = ''; E.saidHold = '';
  const yaw = Math.atan2(u.x, u.y);
  for (let k = 0; k < 3; k++) {
    const s = 44 - k * 13, x = a.x + u.x * s, z = a.y + u.y * s;
    for (const o of [...trucks]) if (o.civ && Math.hypot(o.pos.x - x, o.pos.z - z) < 7) { scene.remove(o.g); trucks.splice(trucks.indexOf(o), 1); } // no parked car under the lorry
    const t = spawnTruck(x, z, yaw, 'ally');
    const c = box(2, 1.1, 2.6, mat(0x6b5a3a), 0, 2.05, -1.3, t.g); c.castShadow = true; box(2.06, .12, 2.66, mat(0x4f4630), 0, 2.62, -1.3, t.g); // sacks of flour and water under a tarpaulin
    if (t.turret) t.turret.visible = false;
    t.escort = true; t.cw = 0; t.hp = 1300; t.mhp0 = 1300; t.idx = k;
    E.trucks.push(t);
  }
  // they will be hit on the way in: two groups dug in beside the road
  for (const f of [.45, .78]) { const s = end * f, side = f < .6 ? 1 : -1; guards(a.x + u.x * s - u.y * side * 26, a.y + u.y * s + u.x * side * 26, 5, 0, 12).forEach(n => { n.yaw = Math.atan2(u.y * side, -u.x * side); }); }
}
function escortDrive(t, dt) {
  if (t.arrived) { t.speed *= 1 - dt * 3; moveVehicle(t, dt); return; }
  const W = E.route[t.cw]; if (!W) return;
  const dd = Math.hypot(W.x - t.pos.x, W.y - t.pos.z);
  if (dd < 8) { t.cw++; if (t.cw >= E.route.length) { t.arrived = true; feed(`✅ وصلت شاحنة الإمداد ${t.idx + 1}`); return; } }
  const ahead = E.trucks.find(o => o.idx === t.idx - 1 && !o.wrecked);
  if (ahead && ahead.arrived && ahead.pos.distanceTo(t.pos) < 16 && t.cw >= E.route.length - 2) { t.arrived = true; feed(`✅ وصلت شاحنة الإمداد ${t.idx + 1}`); return; } // pulled up behind the one in front
  let want = E.hold ? 0 : 8;
  if (ahead && ahead.pos.distanceTo(t.pos) < 14) want = Math.min(want, ahead.pos.distanceTo(t.pos) < 10 ? 0 : 4);
  // blocked (a parked car, a wreck, a wall corner): back off a little and drive round it, trying the other side next time
  if (t.stuck > .5) { t.rev = .8; t.stuck = 0; t.av = 2.2; t.avS = -(t.avS || -1); }
  if (t.av > 0) t.av -= dt;
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 12 * dt, -4); }
  else {
    const h = Math.atan2(W.x - t.pos.x, W.y - t.pos.z) + (t.av > 0 ? t.avS * .85 : 0), dy = Math.atan2(Math.sin(h - t.yaw), Math.cos(h - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.3 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    t.speed += clamp(want - t.speed, -10 * dt, 4 * dt);
  }
  // a parked car in the way: the heavy lorry shoves it aside at a crawl
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
  for (const o of trucks) {
    if (o === player.vehicle || o.escort && !o.wrecked || !(o.civ || o.wrecked || !(o.gunner && o.gunner.alive))) continue; // parked cars, wrecks and abandoned technicals
    const dx = o.pos.x - t.pos.x, dz = o.pos.z - t.pos.z, fwd = dx * fx + dz * fz, lat = dx * fz - dz * fx;
    if (fwd > 0 && fwd < 7.5 && Math.abs(lat) < 3.9) { const sd = lat >= 0 ? 1 : -1; o.pos.x += fz * sd * 2.5 * dt; o.pos.z -= fx * sd * 2.5 * dt; o.pos.y = hAt(o.pos.x, o.pos.z); placeTruck(o, 0); t.speed = Math.min(t.speed, 2.5); t.stuck = 0; }
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
function updateEscort(dt) {
  if (!E.trucks.length || E.done) return;
  const alive = E.trucks.filter(t => !t.wrecked);
  if (E.trucks.length - alive.length >= 2) { feed('⚠️ دُمّرت شاحنات الإمداد'); later.endGame(false, 'دمّر العدو قافلة الإمداد'); E.done = true; return; }
  if (alive.every(t => t.arrived)) { E.done = E.ok = true; later.objMark = null; feed('✅ وصلت قافلة الإمداد'); say('القافلة وصلت سالمة! أحسنتم'); return; }
  const lead = alive.filter(t => !t.arrived).sort((p, q) => p.idx - q.idx)[0]; if (!lead) return;
  later.objMark = lead.pos;
  // the convoy stops when it comes under fire close by, and waits when its escort has fallen behind
  const contact = npcs.some(n => n.team === 'enemy' && n.alive && !n.fled && n.pos.distanceTo(lead.pos) < 45);
  if (contact) for (const n of npcs) if (n.team === 'enemy' && n.alive && !n.fled && n.pos.distanceTo(lead.pos) < 65) n.spotT = performance.now() + 1500; // whoever is holding it up shows on the map
  E.hold = contact ? 'contact' : pd(lead.pos) > 70 ? 'wait' : '';
  if (E.hold && E.hold !== E.saidHold) { if (E.hold === 'contact') { feed('⚠️ القافلة تحت النار ومتوقفة · طهّر الطريق'); say('القافلة توقفت! نظّفوا الطريق قدّامها'); } else feed('القافلة تنتظرك · ارجع لها'); }
  E.saidHold = E.hold;
  // the enemy shoots at the lorries too
  if ((E.fire -= dt) <= 0) {
    E.fire = .45;
    const sh = npcs.filter(n => n.team === 'enemy' && n.alive && n.alerted && !n.fled && alive.some(t => t.pos.distanceTo(n.pos) < 65));
    if (sh.length) {
      const n = sh[Math.random() * sh.length | 0], t = alive.reduce((p, q) => p.pos.distanceTo(n.pos) < q.pos.distanceTo(n.pos) ? p : q);
      const from = n.muzzle ? n.muzzle.getWorldPosition(new THREE.Vector3()) : n.pos.clone().setY(n.pos.y + 1.4), to = t.pos.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(.8, 2.2), rnd(-1, 1)));
      tracer(from, to, .03); if (Math.random() < .4) { hurtTruck(t, 8, false); puff(to, { color: 0xffe0a0, size: .4, life: .08, add: true }); }
    }
  }
}

// ---------- hostages in the yard of a house ----------
const H = { men: [], guards: [], pos: null, freed: false, dead: false };
function spawnHostages() {
  H.men.length = 0; H.guards.length = 0; H.freed = H.dead = false;
  const cand = houses.filter(h => !h.dead && h.w > 4 && h.w < 18 && h.d > 4 && h.d < 18 && Math.hypot(h.x - village.x, h.z - village.z) > 20 && Math.hypot(h.x - village.x, h.z - village.z) < 110);
  // the house on the far side of the town from where we come in
  const far = (h) => Math.hypot(h.x - roadA.x, h.z - roadA.y);
  cand.sort((p, q) => far(q) - far(p));
  let h = null, sx = 0, sz = 0, side = null;
  for (const c of cand.slice(0, 25)) {
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const x = c.x + dx * (c.w / 2 + 3.2), z = c.z + dz * (c.d / 2 + 3.2);
      if (free(x, z, 2.5) && Math.abs(hAt(x, z) - hAt(c.x, c.z)) < 1.5) { h = c; sx = x; sz = z; side = [dx, dz]; break; }
    }
    if (h) break;
  }
  if (!h) { const a = Math.atan2(village.z - roadA.y, village.x - roadA.x); sx = village.x + Math.cos(a) * 40; sz = village.z + Math.sin(a) * 40; side = [Math.cos(a), Math.sin(a)]; }
  H.pos = new THREE.Vector3(sx, hAt(sx, sz), sz);
  // the yard wall: mud, chest high, open on the side along the house
  const y = hAt(sx, sz) - .2, [dx, dz] = side, px = -dz, pz = dx;
  prop(Math.abs(px) * 7 + Math.abs(dx) * .5 + .01, 1.7, Math.abs(pz) * 7 + Math.abs(dz) * .5 + .01, 0x9a7d5c, sx + dx * 3, y, sz + dz * 3, true);
  for (const k of [-1, 1]) prop(Math.abs(dx) * 3 + Math.abs(px) * .5 + .01, 1.7, Math.abs(dz) * 3 + Math.abs(pz) * .5 + .01, 0x9a7d5c, sx + px * 3.5 * k + dx * 1.5, y, sz + pz * 3.5 * k + dz * 1.5, true);
  for (let i = 0; i < 3; i++) {
    const x = sx + px * (i - 1) * 1.4 - dx * .6, z = sz + pz * (i - 1) * 1.4 - dz * .6;
    const n = spawnNpc('ally', 'smug', x, z); npcs.splice(npcs.indexOf(n), 1);
    if (n.gun) n.gun.visible = false; if (n.rig?.gun) n.rig.gun.visible = false;
    n.yaw = Math.atan2(dx, dz) + PI; n.g.position.copy(n.pos); n.g.rotation.set(0, n.yaw, 0); n.rig?.pose?.(-1.45, .25, .62);
    n.name = 'رهينة'; H.men.push(n);
  }
  H.guards = guards(sx + dx * 6, sz + dz * 6, 6, 3, 14);
  later.objMark = H.pos;
}
function updateHostages(dt) {
  if (!H.men.length || H.dead) return;
  if (!H.freed) {
    const g = H.guards.filter(n => n.alive).length;
    if (!g && pd(H.pos) < 6 && !player.vehicle) {
      H.freed = true; later.objMark = null; feed('✅ تم تحرير الرهائن الثلاثة'); say('الرهائن بخير! أخرجوهم من هنا');
      for (const n of H.men) n.rig?.pose?.(0, 0, 0);
    }
    return;
  }
  // free: they walk out the way we came in
  for (const n of H.men) {
    if (!n.g.visible) continue;
    const dx = roadA.x - n.pos.x, dz = roadA.y - n.pos.z, d = Math.hypot(dx, dz);
    if (d < 8) { n.g.visible = false; scene.remove(n.g); continue; }
    n.pos.x += dx / d * 1.6 * dt; n.pos.z += dz / d * 1.6 * dt; n.pos.y = hAt(n.pos.x, n.pos.z); n.yaw = Math.atan2(dx, dz);
    n.ph = (n.ph || 0) + dt * 6; n.rig?.gait?.(n.ph, .3, 0); n.g.position.copy(n.pos); n.g.rotation.set(0, n.yaw, 0);
  }
}

// ---------- defend a sandbagged post against waves ----------
const D = { pos: null, phase: '', wave: 0, waves: 4, left: [], next: 0, waveT: 0, away: 0 };
function spawnDefend() {
  // the highest open ground between the way in and the town, looking down on it
  const a = new THREE.Vector2(roadA.x, roadA.y), b = new THREE.Vector2(village.x, village.z), u = b.clone().sub(a).normalize(), v = new THREE.Vector2(-u.y, u.x), L = a.distanceTo(b);
  let best = null, bh = -1e9;
  for (let f = .25; f <= .7; f += .05) for (let o = -70; o <= 70; o += 10) {
    const x = a.x + u.x * L * f + v.x * o, z = a.y + u.y * L * f + v.y * o;
    if (!free(x, z, 6)) continue; const h = hAt(x, z) - Math.abs(o) * .02; if (h > bh) { bh = h; best = [x, z]; }
  }
  if (!best) best = [a.x + u.x * L * .45, a.y + u.y * L * .45];
  const [x, z] = best; D.pos = new THREE.Vector3(x, hAt(x, z), z);
  // a ring of sandbags, open at the back
  const back = Math.atan2(a.x - x, a.y - z);
  for (let i = 0; i < 10; i++) { const ang = back + PI / 5 + i * (PI * 2 - PI / 2.5) / 9, r = 4.2, sx = x + Math.sin(ang) * r, sz = z + Math.cos(ang) * r;
    const sb = prop(1.6, .95, .7, 0x9b8a64, sx, hAt(sx, sz) - .05, sz, false); sb.rotation.y = ang; addSolid(sx, sz, .7, .7, hAt(sx, sz), hAt(sx, sz) + .9); }
  D.phase = 'go'; D.wave = 0; D.left = []; D.away = 0; later.objMark = D.pos;
}
function startWave() {
  D.wave++; D.left = []; D.waveT = 0;
  const k = 5 + D.wave * 2, dirs = [rnd(0, PI * 2)]; if (D.wave >= 2) dirs.push(dirs[0] + rnd(1.4, 2.4));
  for (let i = 0, tries = 0; i < k && tries < 200; tries++) {
    const ang = dirs[i % dirs.length] + rnd(-.3, .3), r = rnd(170, 220), x = D.pos.x + Math.sin(ang) * r, z = D.pos.z + Math.cos(ang) * r;
    if (!free(x, z, .8)) continue;
    const n = spawnNpc('enemy', foeKind(), x, z); n.alerted = true; n.last = D.pos.clone().add(new THREE.Vector3(rnd(-6, 6), 0, rnd(-6, 6))); n.yaw = ang + PI; D.left.push(n); i++;
  }
  feed(`⚠️ الموجة ${D.wave} من ${D.waves} تتقدّم نحو الموقع`); say(D.wave === 1 ? 'جايين! اثبتوا في الموقع' : 'موجة ثانية! لا تتركوا الموقع');
}
function updateDefend(dt) {
  if (!D.pos || D.phase === 'done') return;
  const d = pd(D.pos);
  if (D.phase === 'go') { if (d < 7) { D.phase = 'hold'; D.next = 6; feed('🛡️ وصلت الموقع · اثبت حتى يصل الدعم'); say('تمركزوا هنا، العدو بيهاجم'); } return; }
  // leaving the post for long gives it up
  D.away = d > 45 ? D.away + dt : Math.max(0, D.away - dt * 2);
  if (D.away > 4 && D.away - dt <= 4) feed('⚠️ ارجع للموقع!');
  if (D.away > 25) { D.phase = 'done'; later.endGame(false, 'تركت الموقع فسقط بيد العدو'); return; }
  // attackers who lost their way are sent on to the post again, and help comes in the end even if a few hang back out of reach
  if (D.wave && D.next <= 0 && (D.push = (D.push || 0) + dt) > 5) { D.push = 0; for (const n of D.left) if (n.alive && !n.fled && !n.target && n.pos.distanceTo(D.pos) > 30) { n.alerted = true; (n.last ||= new THREE.Vector3()).set(D.pos.x + rnd(-8, 8), D.pos.y, D.pos.z + rnd(-8, 8)); } }
  const alive = D.wave >= D.waves && D.waveT > 110 ? 0 : D.left.filter(n => n.alive && !n.fled).length;
  if (D.wave && alive === 0 && D.next <= 0) { if (D.wave >= D.waves) { D.phase = 'done'; later.objMark = null; feed('✅ وصل الدعم · صمدت في الموقع'); say('الدعم وصل! صمدنا'); return; } D.next = 15; feed(`✅ صدّيت الموجة ${D.wave} · استعد`); }
  if (D.next > 0) { D.next -= dt; if (D.next <= 0) startWave(); }
  else if (D.wave && (D.waveT += dt) > 80 && D.wave < D.waves) { D.next = .01; } // the next one does not wait for the stragglers
}

// ---------- the ammunition depot ----------
const P = { pos: null, phase: '', plant: 0, fuse: 0, guards: [] };
function spawnDepot() {
  const a = Math.atan2(village.z - roadA.y, village.x - roadA.x);
  let spot = null;
  for (let r = 30; r < 140 && !spot; r += 10) for (let k = 0; k < 12; k++) { const ang = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .35, x = village.x + Math.cos(ang) * r, z = village.z + Math.sin(ang) * r; if (free(x, z, 7)) { spot = [x, z]; break; } }
  if (!spot) spot = [village.x + Math.cos(a) * 50, village.z + Math.sin(a) * 50];
  const [x, z] = spot, y = hAt(x, z) - .1; P.pos = new THREE.Vector3(x, y + .1, z);
  // a stone store: three walls and a flat roof, stacked with green ammunition boxes and rocket crates
  prop(7, 2.6, .5, 0x8b7d6b, x, y, z - 2.5, true); prop(.5, 2.6, 5, 0x8b7d6b, x - 3.25, y, z, true); prop(.5, 2.6, 5, 0x8b7d6b, x + 3.25, y, z, true); prop(7.4, .3, 5.6, 0x6f6455, x, y + 2.6, z - .1, false);
  for (let i = 0; i < 14; i++) prop(.9, .45, .55, [0x4b5a32, 0x556339, 0x3f4c2a][i % 3], x - 2.2 + (i % 5) * 1.1, y + Math.floor(i / 5) * .46, z - 1.8 + (i % 2) * .6, false);
  for (let i = 0; i < 4; i++) prop(1.5, .35, .4, 0x6d5a3a, x - 1.5 + (i % 2) * 2.2, y + 1.4 + (i > 1 ? .36 : 0), z - 1.6, false);
  addSolid(x, z - 1.4, 2.8, 1, y, y + 1.4);
  P.guards = guards(x, z + 4, 6, 3, 16); P.phase = 'go'; P.plant = 0; later.objMark = P.pos;
}
function blowDepot(byPlayer) {
  if (P.phase === 'boom' || P.phase === 'done') return; P.phase = 'boom';
  explode(P.pos.clone().setY(P.pos.y + 1), 14, 420, byPlayer, true);
  for (const m of X.mk) if (m.position.distanceTo(P.pos) < 6) m.visible = false;
  // the stock cooks off: secondary blasts for a few seconds
  for (let i = 1; i <= 7; i++) setTimeout(() => explode(P.pos.clone().add(new THREE.Vector3(rnd(-6, 6), rnd(.5, 3), rnd(-6, 6))), rnd(3, 6), 120, byPlayer, false), i * rnd(250, 600));
  setTimeout(() => { P.phase = 'done'; later.objMark = null; feed('✅ تم تدمير مخزن الذخيرة'); say('المخزن طار! انسحبوا'); }, 4500);
}
function updateDepot(dt) {
  if (!P.pos || P.phase === 'done' || P.phase === 'boom') return;
  if (P.phase === 'go') {
    const near = pd(P.pos.clone().setZ(P.pos.z + 1)) < 3.5 && !player.vehicle, threat = npcs.some(n => n.team === 'enemy' && n.alive && n.pos.distanceTo(P.pos) < 18);
    if (near && !threat) { P.plant += dt; if (P.plant >= 4) { P.phase = 'fuse'; P.fuse = 20; feed('💣 العبوة جاهزة · 20 ثانية · ابتعد!'); say('العبوة مزروعة! ابتعدوا عن المخزن'); } }
    else if (near && threat) { if (P.plant === 0) feed('⚠️ اقضِ على الحراس قبل زرع العبوة'); P.plant = Math.max(0, P.plant - dt) || 0; }
    else P.plant = Math.max(0, P.plant - dt * .5);
    return;
  }
  if (P.phase === 'fuse') { const f0 = P.fuse; P.fuse -= dt; if (Math.ceil(P.fuse) !== Math.ceil(f0) && P.fuse <= 5 && P.fuse > 0) feed(`💣 ${Math.ceil(P.fuse)}`); if (P.fuse <= 0) blowDepot(true); }
}

// a blast reaching the mission objects
function onBoom(p, radius, byPlayer) {
  if (byPlayer && H.men.length && !H.dead && !H.freed && H.pos.distanceTo(p) < radius + 1.5) { H.dead = true; for (const n of H.men) n.g.rotation.x = -PI / 2; later.objMark = null; feed('⚠️ قُتل الرهائن في الانفجار'); later.endGame(false, 'قُتل الرهائن'); }
  if (P.pos && (P.phase === 'go' || P.phase === 'fuse') && radius >= 2.5 && P.pos.distanceTo(p) < 4.5) blowDepot(byPlayer);
}

// ---------- start of a level, every frame, and the HUD line ----------
function startMissions() {
  for (const r of M.ambushProps || []) scene.remove(r); M.ambushProps = [];
  M.convoy.length = 0; M.ambush.length = 0;
  for (const m of X.mk) scene.remove(m); X.mk.length = 0; later.objMark = null; later.onBoom = onBoom;
  for (const n of H.men) scene.remove(n.g); H.men.length = 0; E.trucks.length = 0; D.pos = null; P.pos = null;
  if (LV.escort) spawnEscort();
  if (LV.hostage) spawnHostages();
  if (LV.defend) spawnDefend();
  if (LV.depot) spawnDepot();
  if (LV.convoy) spawnConvoy();
  if (LV.ambush) spawnAmbushes();
  // every enemy carries the faction's name
  for (const n of npcs) if (n.team === 'enemy') n.name = n.boss ? FOE().boss : FOE().one;
  $('obj').textContent = LV.title + ' · العدو: ' + FOE().name;
  __set_enemyTotal(npcs.filter(n => n.team === 'enemy').length);
}
function updateMissions(dt) {
  updateConvoy(dt); updateAmbush(); updateEscort(dt); updateHostages(dt); updateDefend(dt); updateDepot(dt);
  const tot = npcs.filter(n => n.team === 'enemy').length; if (tot > enemyTotal) __set_enemyTotal(tot); // enemies that join during the fight
  for (const n of npcs) if (n.team === 'enemy' && !n.named) { n.name = n.boss ? FOE().boss : FOE().one; n.named = true; } // late arrivals too
}
function missionLine() {
  let o = later.navyLine?.() || '';
  const m = (p) => ` (${Math.round(pd(p))}م)`;
  if (LV.escort && E.trucks.length) { const a = E.trucks.filter(t => !t.wrecked).length; o += E.done ? E.ok ? ' · قافلة الإمداد: وصلت ✓' : ' · قافلة الإمداد: دُمّرت ✗' : ` · قافلة الإمداد: ${a}/3 ${E.hold === 'contact' ? '— تحت النار' : E.hold === 'wait' ? '— تنتظرك' : '— تتحرك'}`; }
  if (LV.hostage && H.men.length) o += H.freed ? ' · الرهائن: تحرّروا ✓' : ` · الرهائن: محتجزون · الحراس ${H.guards.filter(n => n.alive).length}` + m(H.pos);
  if (LV.defend && D.pos) o += D.phase === 'go' ? ' · اذهب إلى الموقع' + m(D.pos) : D.phase === 'done' ? ' · الموقع: صمدت ✓' : D.next > 0 && D.wave ? ` · الموجة القادمة بعد ${Math.ceil(D.next)} ث` : ` · الموجة ${D.wave}/${D.waves} · المهاجمون ${D.left.filter(n => n.alive && !n.fled).length}`;
  if (LV.depot && P.pos) o += P.phase === 'go' ? (P.plant > 0 ? ` · زرع العبوة ${Math.round(P.plant / 4 * 100)}%` : ' · مخزن الذخيرة' + m(P.pos)) : P.phase === 'fuse' ? ` · الانفجار بعد ${Math.ceil(P.fuse)} ث` : ' · المخزن: دُمّر ✓';
  if (LV.convoy && M.convoy.length) { const l = convoyLeft(); o += l ? ` · القافلة: ${l} مركبات ${M.go ? '— تهرب!' : 'متوقفة'}` : M.escaped ? ' · القافلة: هربت ✗' : ' · القافلة: دُمّرت ✓'; }
  if (LV.ambush && M.ambush.length) o += ` · الكمائن: ${M.ambush.filter(a => a.cleared).length}/${M.ambush.length}`;
  return o;
}
function missionDone() { return later.net.on || (!LV.navy || later.navyDone()) && (!LV.convoy || !convoyLeft()) && (!LV.ambush || M.ambush.every(a => a.cleared)) && (!LV.escort || E.ok) && (!LV.hostage || H.freed) && (!LV.defend || D.phase === 'done') && (!LV.depot || P.phase === 'done'); }

export { M as mission, E as escort, H as hostage, D as defend, P as depot, startMissions, updateMissions, missionLine, missionDone, convoyDrive, escortDrive };
Object.defineProperties(later, {
  convoyDrive: { get: () => convoyDrive, enumerable: true },
  escortDrive: { get: () => escortDrive, enumerable: true },
  missionLine: { get: () => missionLine, enumerable: true },
  missionDone: { get: () => missionDone, enumerable: true },
});
