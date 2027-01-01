// src/weapons/air.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, LV, PI, camera, canvasTex, clamp, lerp, rnd, scene, later } from '../core.js';
import { soft } from '../levels/houses.js';
import { box, seaY } from '../levels/terrain.js';
import { _up } from '../levels/cities.js';
import { _v, castRay, rayTerrain } from './rays.js';
import { puff, explode } from '../fx.js';
import { rotor, rotorNode, sfx } from '../audio.js';
import { mat, npcs } from '../characters.js';
import { trucks } from '../vehicles/trucks.js';
import { player } from './player.js';
import { camDir } from './combat.js';
import { dropBomb, fireRocket } from './projectiles.js';
// ================= AIR SUPPORT =================
const aircraft = [];
// attack helicopter: "Boeing AH-64D Apache Combat Helicopter" by Muhamad Mirza Arrafi (Sketchfab), CC BY 4.0;
// main and tail rotors split into their own parts so they can spin
let heliModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/heli.glb', gl => {
  const r = gl.scene; r.rotation.y = -PI / 2;                    // nose along +x in the model -> +z here
  r.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = 16 / (bb.max.z - bb.min.z);
  m.scale.setScalar(k); m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m);
  r.position.sub(bb.getCenter(new THREE.Vector3()).divideScalar(k)); m.updateMatrixWorld(true);
  for (const [name, piv] of [['rotor', 'rotP'], ['tail', 'tailP']]) {
    const n = r.getObjectByName(name); if (!n) continue;
    const c = new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3());
    const p = new THREE.Group(); p.name = piv; p.position.copy(m.worldToLocal(c)); m.add(p); p.updateMatrixWorld(true); p.attach(n);
  }
  heliModel = m; later.heliReady = true;
})).catch(() => {});
function makeHeli() {
  if (heliModel) {
    const g = new THREE.Group(), m = heliModel.clone(true); g.add(m);
    const rot = m.getObjectByName('rotP') || new THREE.Group(), tr = m.getObjectByName('tailP') || new THREE.Group();
    scene.add(g); return { g, rot, tr };
  }
  const g = new THREE.Group(), c = mat(0x4b5340), dk = mat(0x1d1f1b);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), c); body.scale.set(1.3, 1.25, 3); body.castShadow = true; g.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 10, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: .2, metalness: .6 })); glass.position.set(0, .3, 1.9); glass.rotation.x = .9; glass.scale.set(1, 1, .9); g.add(glass);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.18, .38, 6, 8), c); tail.rotation.x = PI / 2; tail.position.set(0, .4, -5); g.add(tail);
  box(.1, 1.6, .9, c, 0, 1.1, -7.8, g);
  box(4, .12, .7, c, 0, -.2, .2, g);
  for (const s of [-1.8, 1.8]) { const pod = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 1.3, 8), dk); pod.rotation.x = PI / 2; pod.position.set(s, -.45, .3); g.add(pod); }
  for (const s of [-.9, .9]) box(.08, .08, 3.4, dk, s, -1.35, .2, g);
  const rot = new THREE.Group(); rot.position.y = 1.45; g.add(rot);
  for (let k = 0; k < 4; k++) box(.35, .05, 7.2, dk, 0, 0, 0, rot).rotation.y = k * PI / 4;
  const tr = new THREE.Group(); tr.position.set(.2, 1.2, -7.9); g.add(tr);
  box(.04, 1.6, .15, dk, 0, 0, 0, tr);
  scene.add(g); return { g, rot, tr };
}
// ground-attack jet in the style of the Su-25: slim fuselage, bubble canopy, engine pods under straight shoulder wings,
// tall fin, bombs and rocket pods on pylons, desert camouflage
let jetCamo = null, foeCamo = null;
function makeJet(foe) { // foe: the enemy's, in two-tone grey
  let skin = foe ? foeCamo : jetCamo;
  if (!skin) skin = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = foe ? '#767d82' : '#b59a6c'; g.fillRect(0, 0, w, h);
    for (const [c, n, r] of foe ? [['#4d545a', 13, 36], ['#8d9498', 9, 24]] : [['#7a6142', 14, 34], ['#5f6a48', 12, 28], ['#cdb88e', 10, 20]]) for (let i = 0; i < n; i++) {
      g.fillStyle = c; g.beginPath(); const x = rnd(0, w), y = rnd(0, h);
      for (let k = 0; k < 9; k++) { const a = k / 9 * PI * 2, rr = r * rnd(.5, 1.1); g.lineTo(x + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr * .8); }
      g.fill();
    }
    g.strokeStyle = 'rgba(40,35,25,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  if (foe) foeCamo = skin; else jetCamo = skin;
  const g = new THREE.Group(), camo = new THREE.MeshStandardMaterial({ map: skin, roughness: .7, metalness: .2 });
  const belly = new THREE.MeshStandardMaterial({ color: 0x8fa3b0, roughness: .6, metalness: .25 }), dk = mat(0x2a2d30), metal = new THREE.MeshStandardMaterial({ color: 0x55585b, roughness: .35, metalness: .8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x24333d, roughness: .05, metalness: .7, transparent: true, opacity: .85 });
  // fuselage: lathe profile along z (nose at +z)
  const prof = [[0, 7.6], [.12, 7.3], [.42, 6.4], [.62, 5.2], [.78, 3.6], [.84, 1.5], [.82, -1.5], [.72, -4.2], [.5, -6.3], [.36, -7.2]].map(([r, z]) => new THREE.Vector2(r, z));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), camo); fus.rotation.x = PI / 2; fus.rotation.z = PI; fus.scale.set(1, 1, 1.1); g.add(fus);
  const fusB = fus.clone(); fusB.material = belly; fusB.scale.set(.98, 1, 1.06); fusB.position.y = -.06; g.add(fusB);
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.4, 4), metal); pit.rotation.x = PI / 2; pit.position.z = 8.3; g.add(pit);  // pitot
  // canopy and its frame
  const can = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 10, 0, PI * 2, 0, PI / 2), glass); can.scale.set(1, .85, 2.3); can.position.set(0, .62, 3.4); g.add(can);
  box(.05, .5, .05, dk, 0, .95, 4.25, g); box(.9, .05, .05, dk, 0, .62, 2.3, g);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, 5), camo); spine.position.set(0, .7, -.8); g.add(spine);
  // straight, slightly swept shoulder wings with thickness and wingtip pods
  const wsh = new THREE.Shape(); wsh.moveTo(0, 1.6); wsh.lineTo(7.2, .2); wsh.lineTo(7.2, -1.1); wsh.lineTo(0, -1.6); wsh.closePath();
  const wgeo = new THREE.ExtrudeGeometry(wsh, { depth: .18, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 1 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(wgeo, camo); w.rotation.x = PI / 2; w.position.set(0, .35, -.4); w.scale.x = sx; w.rotation.y = -sx * .04; g.add(w);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(.16, 1.6, 4, 8), metal); tip.rotation.x = PI / 2; tip.position.set(sx * 7.3, .28, -.3); g.add(tip);
    // engine nacelle hugging the fuselage, intake in front, glowing nozzle behind
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, 5.6, 14), camo); nac.rotation.x = PI / 2; nac.position.set(sx * 1.05, .05, -1.6); g.add(nac);
    const ink = new THREE.Mesh(new THREE.TorusGeometry(.42, .1, 6, 14), dk); ink.position.set(sx * 1.05, .05, 1.2); g.add(ink);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(.42, .36, .7, 14, 1, true), metal); noz.rotation.x = PI / 2; noz.position.set(sx * 1.05, .05, -4.7); g.add(noz);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(.36, 14), new THREE.MeshBasicMaterial({ color: 0xff7a2a })); glow.position.set(sx * 1.05, .05, -4.9); glow.rotation.y = PI; g.add(glow);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xff9a40, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.position.set(sx * 1.05, .05, -5.6); fl.scale.set(1.4, 1.4, 1); g.add(fl);
    // tailplanes
    const tp = new THREE.Shape(); tp.moveTo(0, .9); tp.lineTo(2.8, -.2); tp.lineTo(2.8, -.9); tp.lineTo(0, -1.1); tp.closePath();
    const t = new THREE.Mesh(new THREE.ExtrudeGeometry(tp, { depth: .1, bevelEnabled: false }), camo); t.rotation.x = PI / 2; t.position.set(0, .45, -6.4); t.scale.x = sx; g.add(t);
    // pylons: an iron bomb inboard, a rocket pod outboard
    for (const [px, kind] of [[2.6, 'bomb'], [4.4, 'pod']]) {
      box(.08, .3, 1.2, dk, sx * px, .02, -.4, g);
      if (kind === 'bomb') {
        const bm = new THREE.Mesh(new THREE.CapsuleGeometry(.2, 1.4, 4, 10), mat(0x4a5040)); bm.rotation.x = PI / 2; bm.position.set(sx * px, -.32, -.3); g.add(bm);
        for (let k = 0; k < 4; k++) box(.02, .3, .3, mat(0x4a5040), sx * px, -.32, -1.3, g).rotation.z = k * PI / 4;
      } else {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, 1.9, 12), mat(0x5d6148)); pod.rotation.x = PI / 2; pod.position.set(sx * px, -.34, -.3); g.add(pod);
        const face = new THREE.Mesh(new THREE.CircleGeometry(.24, 12), dk); face.position.set(sx * px, -.34, .66); g.add(face);
      }
    }
  }
  // tall swept fin with a rudder line
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(2.8, 0); fin.lineTo(3.2, 3.0); fin.lineTo(2.3, 3.0); fin.closePath();
  const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: .12, bevelEnabled: false }), camo); fm.rotation.y = PI / 2; fm.position.set(-.06, .6, -4.3); g.add(fm);
  box(.14, 2.4, .05, dk, 0, 1.9, -6.3, g).rotation.x = -.3;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(1.15);
  scene.add(g); return { g };
}
let markerT = 0, markerP = new THREE.Vector3();
function aimGround() {
  const o = camera.position, d = camDir(new THREE.Vector3());
  const far = LV.navy ? 720 : 380; const gr = rayTerrain(o, d, far), ob = castRay(o, d, far, 'ally').t; let t = ob < 26 ? gr : Math.min(gr, ob); // a lorry or wall right in front does not hide the ground behind it
  if (LV.navy && d.y < 0) t = Math.min(t, (seaY - o.y) / d.y); // the surface of the sea
  if (!isFinite(t) || t >= far) return null;
  return o.clone().addScaledVector(d, t);
}
function callAir(type) {
  $('air').classList.add('hide');
  if (player.airCd > 0) return later.say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية');
  const tgt = aimGround();
  if (!tgt) return later.say('صوّب على الأرض لتحديد الهدف');
  if (tgt.distanceTo(player.pos) < 25) return later.say('الهدف قريب جدًا منك!');
  markerP.copy(tgt); markerT = 14;
  const dir = new THREE.Vector3(tgt.x - player.pos.x, 0, tgt.z - player.pos.z).normalize();
  if (type === 'heli') {
    const h = makeHeli();
    const start = tgt.clone().addScaledVector(dir, -520).setY(tgt.y + 70);
    h.g.position.copy(start);
    aircraft.push({ type, ...h, pos: h.g.position, target: tgt, phase: 'in', shots: 10, cd: 0, t: 0, dir });
    rotor(true);
    later.say('الهليكوبتر في الطريق');
  } else {
    const j = makeJet(), speed = 120, alt = 75;
    const start = tgt.clone().addScaledVector(dir, -1000).setY(tgt.y + alt);
    j.g.position.copy(start);
    aircraft.push({ type, ...j, pos: j.g.position, target: tgt, vel: dir.clone().multiplyScalar(speed), lead: speed * Math.sqrt(2 * alt / 9.8), dropped: 0, t: 0 });
    setTimeout(() => sfx('jet', 0, 1), 3500);
    later.say('الطائرة في الطريق، ابتعد عن الهدف');
  }
  player.airCd = 50;
}
// enemy surface-to-air missile: when the player's helicopter works over the target, an enemy within 600 m may fire a
// shoulder-launched missile at it. The pilot fires flares; the missile is decoyed or it hits, and a hit helicopter
// trails smoke and pulls out early with its remaining rockets
const sams = [];
function enemySam(a, dt) {
  if (a.samTried || a.phase !== 'atk' || a.t < 3) return;
  const sh = npcs.filter(n => n.alive && n.team === 'enemy' && !n.truck && n.pos.distanceTo(a.pos) < 600);
  if (!sh.length) { a.samTried = true; return; }
  if (Math.random() > dt * .25) return; a.samTried = Math.random() < .5 || (a.samN = (a.samN || 0) + 1) > 1;
  const n = sh[Math.random() * sh.length | 0], p = new THREE.Vector3(n.pos.x, n.pos.y + 1.6, n.pos.z);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.2, 6), mat(0x3c4130)); m.position.copy(p); scene.add(m);
  sams.push({ m, a, v: new THREE.Vector3(0, 30, 0), t: 0, hit: Math.random() < .45, flared: false });
  sfx('gun', camera.position.distanceTo(p), 1.2, [300, .6, 1.4]);
  later.say('صاروخ أرض-جو على الهليكوبتر!'); later.feed('⚠️ العدو أطلق صاروخ ستينغر على الهليكوبتر');
}
function updateSams(dt) {
  for (let i = sams.length - 1; i >= 0; i--) {
    const s = sams[i], a = s.a; s.t += dt;
    const to = new THREE.Vector3().subVectors(a.pos, s.m.position), L = to.length();
    if (!s.flared && L < 160) { s.flared = true; for (let k = 0; k < 10; k++) puff(_v.copy(a.pos).add(new THREE.Vector3(rnd(-2, 2), -1, rnd(-2, 2))), { color: 0xffe0a0, size: 1.2, life: 2.2, add: true, vel: new THREE.Vector3(rnd(-12, 12), rnd(-8, 2), rnd(-12, 12)) }); }
    const aim = s.hit || !s.flared ? to : to.add(new THREE.Vector3(30, -25, 20));
    s.v.lerp(aim.normalize().multiplyScalar(140), Math.min(1, dt * 3)); s.m.position.addScaledVector(s.v, dt); s.m.lookAt(_v.copy(s.m.position).add(s.v)); s.m.rotateX(PI / 2);
    puff(s.m.position, { color: 0xd8d2c6, size: .7, life: 1.6, grow: 3, op: .6 }); puff(s.m.position, { color: 0xffa040, size: .35, life: .05, add: true });
    if ((s.hit && L < 4) || s.t > 6) {
      explode(s.m.position.clone(), 5, 0, false);
      scene.remove(s.m); sams.splice(i, 1);
      if (s.hit && L < 4 && aircraft.includes(a)) { a.phase = 'out'; a.t = 0; a.hurt = true; later.say('الهليكوبتر انضربت! تنسحب'); later.feed('🚁 الهليكوبتر أُصيبت بصاروخ أرض-جو وانسحبت'); }
      else later.feed('✅ الهليكوبتر أفلتت من الصاروخ بالمشاعل الحرارية');
    }
  }
}
function updateAir(dt) {
  updateSams(dt);
  if (markerT > 0) { markerT -= dt; if (Math.random() < dt * 14) puff(_v.copy(markerP).add(new THREE.Vector3(rnd(-.3, .3), .5, rnd(-.3, .3))), { color: 0xd8342a, size: 1.4, life: 3, grow: 2.5, op: .7, vel: new THREE.Vector3(rnd(-.6, .6), 3, rnd(-.6, .6)) }); }
  for (let i = aircraft.length - 1; i >= 0; i--) {
    const a = aircraft[i]; a.t += dt;
    if (a.type === 'heli') {
      a.rot.rotation.y += dt * 28; a.tr.rotation.x += dt * 40;
      const toT = new THREE.Vector3().subVectors(a.target, a.pos); toT.y = 0;
      const dist = toT.length();
      if (a.phase === 'in') {
        const v = toT.normalize().multiplyScalar(dist > 160 ? 45 : 18);
        a.pos.addScaledVector(v, dt); a.pos.y = lerp(a.pos.y, a.target.y + 42, dt * .6);
        a.g.rotation.set(-.15, Math.atan2(v.x, v.z), 0);
        if (dist < 115) a.phase = 'atk';
      } else if (a.phase === 'atk') {
        enemySam(a, dt);
        a.pos.addScaledVector(toT.normalize(), dt * 6);
        a.g.rotation.y = Math.atan2(toT.x, toT.z);
        if ((a.cd -= dt) <= 0) {
          a.cd = .4;
          let aim = a.target.clone().add(new THREE.Vector3(rnd(-7, 7), 0, rnd(-7, 7)));
          const en = npcs.filter(n => n.alive && n.team === 'enemy' && n.pos.distanceTo(a.target) < 30);
          if (en.length && Math.random() < .7) aim = en[Math.random() * en.length | 0].pos.clone();
          for (const t of trucks) if (t.team === 'enemy' && !t.wrecked && t.pos.distanceTo(a.target) < 30 && Math.random() < .5) aim = t.pos.clone();
          const from = new THREE.Vector3((a.shots % 2 ? 1.8 : -1.8), -.5, 1).applyMatrix4(a.g.matrixWorld);
          fireRocket(from, aim.sub(from).normalize(), true, 95, 230, 6.5);
          sfx('gun', camera.position.distanceTo(a.pos), 1.2, [600, .3, 1]);
          if (--a.shots <= 0) { a.phase = 'out'; a.t = 0; }
        }
      } else {
        a.pos.addScaledVector(a.dir, dt * 55); a.pos.y += dt * 8;
        if (a.hurt && Math.random() < dt * 25) puff(_v.copy(a.pos), { color: 0x2a2622, size: 2, life: 3, grow: 2.5, op: .7, vel: new THREE.Vector3(0, 1, 0) });
        a.g.rotation.set(-.2, Math.atan2(a.dir.x, a.dir.z), 0);
        if (a.t > 12) { scene.remove(a.g); aircraft.splice(i, 1); rotor(false); continue; }
      }
      if (rotorNode) rotorNode.g.gain.value = clamp(1.2 / (1 + camera.position.distanceTo(a.pos) / 60), 0, .9);
    } else {
      if (a.dropped >= 3) { a.climb = Math.min((a.climb || 0) + dt * 30, 45); a.vel.y = a.climb; a.bank = Math.min((a.bank || 0) + dt * .9, 1.1); a.vel.applyAxisAngle(_up, dt * .35); if (!a.flares && a.climb > 12) { a.flares = true; for (let k = 0; k < 14; k++) puff(a.pos.clone().add(new THREE.Vector3(rnd(-2, 2), -1, rnd(-2, 2))), { color: 0xffe0a0, size: 1.1, life: 2.2, grow: .4, op: 1, add: true, vel: new THREE.Vector3(rnd(-14, 14), rnd(-14, -4), rnd(-14, 14)) }); sfx('jet', camera.position.distanceTo(a.pos), .7); } }
      else a.bank = Math.sin(a.t * .7) * .12;
      a.pos.addScaledVector(a.vel, dt);
      a.g.rotation.set(-Math.atan2(a.vel.y, Math.hypot(a.vel.x, a.vel.z)), Math.atan2(a.vel.x, a.vel.z), a.bank || 0, 'YXZ');
      if (Math.random() < dt * 30) puff(_v.set(0, .1, -6.4).applyMatrix4(a.g.matrixWorld), { color: 0x9a948a, size: 1.6, life: 1.6, grow: 3, op: .22, vel: new THREE.Vector3() });
      const hd = Math.hypot(a.target.x - a.pos.x, a.target.z - a.pos.z);
      const ahead = (a.target.x - a.pos.x) * a.vel.x + (a.target.z - a.pos.z) * a.vel.z > 0;
      if (a.dropped < 3 && ahead && hd <= a.lead + a.dropped * 10) { dropBomb(a.pos.clone().setY(a.pos.y - 1), a.vel.clone().multiplyScalar(.98)); a.dropped++; }
      if (a.t > 30) { scene.remove(a.g); aircraft.splice(i, 1); }
    }
  }
}


export { aircraft, heliModel, makeHeli, jetCamo, makeJet, markerT, markerP, aimGround, callAir, updateAir };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  aimGround: { get: () => aimGround, enumerable: true },
  aircraft: { get: () => aircraft, enumerable: true },
});
