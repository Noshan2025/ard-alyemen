// src/weapons/player.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeByMaterial, $, PI, camera, canvasTex, rnd, scene, later, WEAPONS } from '../core.js';
import { soft } from '../levels/houses.js';
import { hAt } from '../levels/terrain.js';
import { _v } from './rays.js';
import { sfx, speak, stopReloadSnd } from '../audio.js';
import { mat } from '../characters.js';
import { akModel, amrModel, lawModel, m4Model, m60Model, pkModel, rpgModel, svdModel } from '../vehicles/enemy.js';
import { addArms, pumpArm, reloadArms } from './arms.js';
import { foregrip, rearHandle } from './foregrip.js';
import { dressGun, groundModel } from './gunlook.js';
// ================= PLAYER =================
const player = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, hp: 100, alive: true, onGround: true,
  w: 0, weapons: [], ads: false, adsK: 0, fireCd: 0, reloading: 0, hurtT: 0, vehicle: null, crouch: false,
  shots: 0, hits: 0, kills: 0, airCd: 0, misCd: 0, droneCd: 0, sqMode: 0, reviveT: 0, gren: 4, med: 2, healT: 0, lastShot: -99, voiceCd: 0, fleeCd: 0
};
// ---- grenades, first-aid kits and supply pickups ----
const crossTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#2f6b3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(25, 12, 14, 40); g.fillRect(12, 25, 40, 14); g.strokeStyle = '#1d4425'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60); });
const crateTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#4d5536'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b03a'; g.fillRect(0, 26, w, 12); g.strokeStyle = '#2c311f'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60); });
const pickMats = { med: new THREE.MeshStandardMaterial({ map: crossTex, roughness: .7 }), gren: new THREE.MeshStandardMaterial({ map: crateTex, roughness: .8 }), ammo: new THREE.MeshStandardMaterial({ color: 0x4d5a2c, roughness: .75 }) };
const pickups = [];
// a weapon lying on the ground: receiver, barrel, magazine and wooden stock, laid flat
const gunMats = { metal: new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: .5, metalness: .6 }), wood: new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: .8 }), tube: new THREE.MeshStandardMaterial({ color: 0x3e4a2a, roughness: .7 }) };
function groundGun(k) {
  const real = groundModel(k, { ak: akModel, m4: m4Model, pk: pkModel, pkm: m60Model, rpg: rpgModel, sn: svdModel, amr: amrModel, law: lawModel, sg: sgModel }[k] || ATW[k], LOOSE[k] || /^kon_legs_d/);
  if (real) { const w = new THREE.Group(); w.add(real); w.rotation.set(0, Math.random() * PI * 2, PI / 2); return w; }
  const g = new THREE.Group(), B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
  if (k === 'rpg') { const t = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 1.0, 10), gunMats.tube); t.rotation.x = PI / 2; g.add(t);
    const w = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 10), gunMats.tube); w.rotation.x = PI / 2; w.position.z = .62; g.add(w); B(.04, .12, .05, gunMats.wood, 0, -.08, .1); }
  else { const L = k === 'pkm' || k === 'pk' ? 1.15 : .9; B(.06, .1, .45, gunMats.metal, 0, 0, 0); B(.025, .025, L * .45, gunMats.metal, 0, .02, .22 + L * .22); B(.06, .09, .32, gunMats.wood, 0, -.02, -.36);
    if (k === 'pkm' || k === 'pk') { B(.12, .12, .12, gunMats.tube, .07, -.06, .02); B(.02, .16, .02, gunMats.metal, 0, -.08, .5); } else B(.05, .16, .07, gunMats.metal, 0, -.11, .07); }
  g.rotation.set(0, Math.random() * PI * 2, PI / 2); return g;
}
// roads and pavements lie a hand's breadth above the terrain: find the surface a dropped weapon rests on
let paved = null; const _ray = new THREE.Raycaster(), _dn = new THREE.Vector3(0, -1, 0);
function restY(x, z, y) {
  if (!paved) { paved = []; scene.traverse(o => { if (o.isMesh && o.receiveShadow && [].concat(o.material).some(m => m.polygonOffset)) paved.push(o); }); }
  _ray.set(new THREE.Vector3(x, y + .7, z), _dn); _ray.far = .8; const h = _ray.intersectObjects(paved, false)[0]; return h ? Math.max(y, h.point.y) : y;
}
// fold the weapons fighters drop ahead of time, one at a time, so the first one to fall does not make the game stutter
{ const todo = ['ak', 'pk', 'rpg'], t = setInterval(() => { const k = todo[0], m = { ak: akModel, pk: pkModel, rpg: rpgModel }[k]; if (!m) return; groundModel(k, m); todo.shift(); if (!todo.length) { clearInterval(t); restY(player.pos.x, player.pos.z, player.pos.y); } }, 700); }
function addPickup(type, x, z, y, k) {
  const m = type === 'wpn' ? groundGun(k) : new THREE.Mesh(new THREE.BoxGeometry(type === 'med' ? .55 : .7, .38, .45), pickMats[type]); m.castShadow = true;
  const py = type === 'wpn' ? restY(x, z, y ?? hAt(x, z)) : y ?? hAt(x, z); m.position.set(x, py + (type === 'wpn' ? .045 : .25), z); scene.add(m);
  pickups.push({ type, m, x, z, y: py, k });
  // keep the ground from filling up with dropped weapons: the oldest one goes first
  const ws = pickups.filter(p => p.type === 'wpn'); if (ws.length > 14) { const o = ws[0]; scene.remove(o.m); pickups.splice(pickups.indexOf(o), 1); }
}
// pick up a weapon: one you already carry refills it; a new one joins the loadout, or replaces the weapon in hand when four are carried
function takeWeapon(k) {
  const def = WEAPONS[k], have = player.weapons.findIndex(w => w.def === def);
  if (have >= 0) { const w = player.weapons[have]; if (w.mag >= def.mag && player.w === have) return false; w.mag = def.mag; later.feed('أخذت ذخيرة ' + def.name); return true; }
  const main = player.weapons.filter(w => !w.def.side).length, entry = { def, mag: def.mag, res: Infinity };
  if (main < 4) { const pi = player.weapons.findIndex(w => w.def.side); player.weapons.splice(pi < 0 ? player.weapons.length : pi, 0, entry); setWeapon(player.weapons.indexOf(entry)); }
  else { const i = player.weapons[player.w].def.side ? (player.lastW ?? 0) : player.w; player.weapons[i] = entry; setWeapon(i); }
  later.feed('أخذت ' + def.name + ' من الأرض'); return true;
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; if (p.type !== 'wpn') p.m.rotation.y += dt * 1.5; // a dropped weapon lies still
    if (!player.alive || player.vehicle || Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > 1.8 || Math.abs(player.pos.y - p.y) > 2) continue;
    if (p.type === 'wpn') { if (player.downed || !takeWeapon(p.k)) continue; }
    else if (p.type === 'med') { if (player.med >= 4) continue; player.med++; later.feed('أخذت حقيبة إسعاف أولي'); }
    else if (p.type === 'ammo') {
      // refill every carried weapon: rifles a few magazines, launchers a couple of rockets
      let got = false;
      for (const w of player.weapons) { const cap = w.def.reserve; if (w.res >= cap) continue; // never reached now: ammo is unlimited
        w.res = Math.min(cap, w.res + (w.def.rocket ? 2 : w.def.mag * (w.def.mag >= 30 ? 3 : 4))); got = true; }
      if (!got) continue; later.feed('أخذت ذخيرة');
    }
    else { if (player.gren >= 6) continue; player.gren = Math.min(6, player.gren + 2); later.feed('أخذت قنابل يدوية'); }
    sfx('click'); scene.remove(p.m); pickups.splice(i, 1);
  }
}
const grenGeo = new THREE.SphereGeometry(.09, 10, 8);
// hand grenade: "RGD-5" by Навіжена Лярва (sketchfab.com/khalibiorn), CC BY 4.0; textures downsized
let rgdModel = null;
// Konkurs, Strela-2 and the Glock built in Blender (tools/atw_blender.py), each in view-model space and laid out as the drawn ones were
const ATW = {};
for (const k of ['kon', 'sam', 'pst', 'cg', 'stg']) import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load(`models/${k}.glb`, gl => { gl.scene.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); ATW[k] = gl.scene; }));
// the pump-action shotgun built in Blender (tools/sg_blender.py), already in view-model space; its forend 'sg_pump' slides
let sgModel = null;
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/sg.glb', gl => {
  const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const MATS = { steel: S(0x1b1c1e, .42, .65), wood: S(0x4a2614, .55), rubber: S(0x121212, .9), brass: S(0xa8842f, .35, .8) };
  gl.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = MATS[o.material.name] || MATS.steel; } }); sgModel = gl.scene; }));
import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/rgd.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), k = .14 / Math.max(sz.x, sz.y, sz.z);
  r.scale.multiplyScalar(k); m.updateMatrixWorld(true); r.position.sub(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
  rgdModel = m;
})).catch(() => {});
// what a battle will drop or throw, for warm.js: one grenade and one of each gun that falls from a dead man's hands
later.spares = () => [rgdModel && rgdModel.clone(true), groundModel('ak', akModel), groundModel('pk', pkModel), groundModel('rpg', rpgModel)].filter(Boolean);
function throwGrenade() {
  if (later.state !== 'play' || !player.alive || player.downed || player.vehicle) return;
  if (player.gren <= 0) return later.say('ما عندك قنابل');
  player.gren--;
  const d = later.camDir(new THREE.Vector3()); d.y += .28; d.normalize();
  const m = rgdModel ? rgdModel.clone(true) : new THREE.Mesh(grenGeo, mat(0x3d4a2c)); m.position.copy(camera.position).addScaledVector(d, .6); m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); scene.add(m);
  later.projectiles.push({ m, vel: d.multiplyScalar(17).add(_v.set(player.vel.x, 0, player.vel.z)), byPlayer: true, life: 9, dmg: 210, radius: 7.5, grav: 9.8, gren: true, fuse: 2.8, trail: 0 });
  if (player.voiceCd <= 0) { speak('nade'); player.voiceCd = 3; }
}
function useMed() {
  if (later.state !== 'play' || !player.alive) return;
  if (player.med <= 0) return later.say('ما عندك إسعاف');
  // down and wounded: the kit gets you straight back on your feet
  if (player.downed) { player.med--; player.downed = false; player.bleed = 0; player.hp = 60; player.hurtT = 0; player.healT = 2; $('bleed').classList.add('hide'); sfx('click'); later.feed('أسعفت نفسك ونهضت'); for (const n of later.npcs) if (n.patient === player) { n.patient = null; n.revT = 0; } return; }
  if (player.hp >= 100) return later.say('صحتك كاملة');
  player.med--; player.healT = 3; sfx('click'); later.feed('استخدمت الإسعاف الأولي');
}
// ---- detailed weapon parts: side profiles extruded to thickness, wood grain and worn metal ----
const gunTex = {
  wood: canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#7b3f1c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${rnd(30, 70)},${rnd(12, 30)},5,${rnd(.15, .45)})`; g.lineWidth = rnd(.5, 2.2); g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .03 + i) * rnd(1, 4)); g.stroke(); } g.fillStyle = 'rgba(255,190,120,.08)'; g.fillRect(0, h * .3, w, h * .15); }),
  metal: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#26272a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { const v = rnd(20, 70) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.35)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), 1); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,150,155,.18)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 14), 1); } }),
  poly: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1c1c1d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(80,80,80,${rnd(.1, .3)})`; g.fillRect(rnd(0, w), rnd(0, h), 1, 1); } }),
};
const gunMat = {
  metal: new THREE.MeshStandardMaterial({ map: gunTex.metal, color: 0xbfc0c4, metalness: .55, roughness: .42 }),
  wood: new THREE.MeshStandardMaterial({ map: gunTex.wood, roughness: .48, metalness: .05 }),
  poly: new THREE.MeshStandardMaterial({ map: gunTex.poly, roughness: .7 }),
  tan: new THREE.MeshStandardMaterial({ map: gunTex.poly, color: 0xc9b089, roughness: .75 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: .85 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x5b6142, roughness: .95 }),
};
// pts are [u, v]: u forward toward the muzzle, v up; t = thickness across
function gProf(g, pts, t, m, bev = .006) {
  const sh = new THREE.Shape(); pts.forEach(([u, v], i) => i ? sh.lineTo(u, v) : sh.moveTo(u, v));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -(t - bev * 2) / 2); geo.rotateY(PI / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
  const me = new THREE.Mesh(geo, m); g.add(me); return me;
}
function gCyl(g, r, u0, u1, v, m, x = 0, seg = 12, r2 = r) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, u1 - u0, seg), m); c.rotation.x = -PI / 2; c.position.set(x, v, -(u0 + u1) / 2); g.add(c); return c; }
function gBox(g, w, h, l, u, v, m, x = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, v, -u); g.add(b); return b; }
function curvedMag(g, u0, w, len, bend, t, m) {
  const f = [], r = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8, du = bend * Math.pow(k, 1.5); f.push([u0 + w + du + .006 * k, -.05 - len * k]); r.push([u0 + du - .004 * k, -.05 - len * k]); }
  return gProf(g, [...f, ...r.reverse()], t, m, .004);
}
function buildAK(g) {
  const M = gunMat, o = new THREE.Group(); o.position.z = .05; g.add(o);
  gProf(o, [[-.13, -.05], [.29, -.05], [.29, .03], [.27, .045], [-.09, .052], [-.13, .036]], .066, M.metal);          // receiver + dust cover
  for (let k = 0; k < 4; k++) gBox(o, .068, .004, .006, -.06 + k * .015, .053, M.metal);                                 // cover ribs
  gProf(o, [[-.13, .036], [-.13, -.045], [-.22, -.068], [-.47, -.122], [-.49, -.124], [-.49, .012], [-.47, .018], [-.22, .022]], .05, M.wood); // stock
  gProf(o, [[-.492, -.126], [-.5, -.126], [-.5, .014], [-.492, .014]], .052, M.metal);                                   // butt plate
  gProf(o, [[.035, -.05], [-.025, -.05], [-.085, -.19], [-.075, -.205], [-.03, -.2]], .052, M.wood);                      // pistol grip
  gProf(o, [[.06, -.05], [.065, -.095], [.03, -.1], [.0, -.07], [.006, -.066], [.03, -.088], [.055, -.084], [.05, -.05]], .016, M.metal); // trigger guard
  gProf(o, [[.04, -.05], [.045, -.075], [.035, -.08]], .01, M.metal);                                                     // trigger
  curvedMag(o, .085, .078, .23, .11, .05, M.metal);                                                                       // 30-round magazine
  for (let k = 1; k < 4; k++) gBox(o, .052, .004, .07, .13 + .03 * k * k * .5, -.05 - .055 * k, M.metal);
  gProf(o, [[.29, -.046], [.48, -.038], [.485, -.01], [.48, .022], [.29, .026]], .062, M.wood);                           // lower handguard
  gCyl(o, .024, .3, .45, .045, M.wood, 0, 12, .022);                                                                      // upper handguard
  gCyl(o, .013, .45, .6, .045, M.metal); gBox(o, .03, .03, .03, .6, .04, M.metal);                                       // gas tube + block
  gCyl(o, .0115, .28, .79, .002, M.metal);                                                                                // barrel
  gCyl(o, .004, .3, .74, -.02, M.metal);                                                                                  // cleaning rod
  gBox(o, .03, .05, .035, .71, .02, M.metal); gBox(o, .006, .03, .006, .71, .055, M.metal);                             // front sight block + post
  gBox(o, .05, .02, .06, .3, .05, M.metal); gBox(o, .044, .01, .1, .36, .062, M.metal);                                  // rear sight
  const br = gCyl(o, .016, .79, .835, .002, M.metal); br.rotation.z = .2;                                                 // slant brake
  gCyl(o, .007, .2, .24, .015, M.metal, .04).rotation.set(0, 0, PI / 2);                                                  // charging handle
  gBox(o, .006, .016, .1, .12, .01, M.metal, .036); gBox(o, .008, .03, .012, .06, -.01, M.metal, .038);                 // selector
  return -.84;
}
function buildM4(g) {
  const M = gunMat, o = new THREE.Group(); o.position.z = .05; g.add(o);
  gProf(o, [[-.1, -.05], [.24, -.05], [.26, -.02], [.26, .04], [-.1, .04]], .064, M.poly);                               // upper/lower receiver
  for (let k = 0; k < 14; k++) gBox(o, .045, .012, .008, -.08 + k * .024, .048, M.poly);                                 // flat-top rail
  gProf(o, [[-.1, .03], [-.1, -.04], [-.4, -.06], [-.42, -.105], [-.44, -.105], [-.44, .025], [-.2, .028]], .05, M.tan);   // stock
  gCyl(o, .016, -.3, -.1, .0, M.poly);                                                                                    // buffer tube
  gProf(o, [[.03, -.05], [-.025, -.05], [-.075, -.185], [-.06, -.198], [-.015, -.19]], .05, M.tan);                       // grip
  gProf(o, [[.06, -.05], [.06, -.085], [.0, -.08], [.0, -.06]], .014, M.poly);
  curvedMag(o, .09, .07, .2, .05, .05, M.tan);
  gCyl(o, .036, .26, .56, .0, M.tan, 0, 8);                                                                               // handguard
  for (let k = 0; k < 12; k++) gBox(o, .04, .01, .01, .28 + k * .024, .04, M.poly);
  gCyl(o, .01, .56, .8, .0, M.poly);                                                                                      // barrel
  gProf(o, [[.62, .008], [.66, .008], [.65, .07], [.635, .07]], .02, M.poly);                                             // A-frame front sight
  gCyl(o, .014, .78, .83, .0, M.poly);                                                                                    // flash hider
  gCyl(o, .022, .04, .14, .085, M.poly); gBox(o, .03, .03, .06, .09, .058, M.poly);                                       // red-dot sight
  return -.84;
}
const vm = new THREE.Group(); vm.scale.setScalar(.5); camera.add(vm);
let vmGun = null, vmMuzzle = new THREE.Object3D(), vmFlash;
// the muzzle flame: a hot white-yellow core with ragged orange tongues of fire bursting out
const flameTex = canvasTex(128, 128, (g, w, h) => {
  const c = w / 2; g.translate(c, c);
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + rnd(-.2, .2), L = rnd(36, 62), wd = rnd(5, 10);
    const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(.45, 'rgba(255,150,40,.9)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(Math.cos(a + 1.57) * wd, Math.sin(a + 1.57) * wd); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a - 1.57) * wd, Math.sin(a - 1.57) * wd); g.fill(); }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 34); gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(.5, 'rgba(255,200,90,.85)'); gr.addColorStop(1, 'rgba(255,110,20,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill();
});
vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
vmFlash.renderOrder = 999;
// replace the drawn rifle in g with a textured model fitted to the same length and position; returns the new muzzle z
// spare rounds the model's author laid beside the rifle, and the part whose middle is the bore (a side-hung box or bipod must not push the barrel off the sight line)
const LOOSE = { amr: /^(duplicated_34|pCylinder74)_A_misc/ }, BORE = { amr: /^barrel_A/, pkm: /^polySurface320/, ak: /^r_barrel/ };
function fitGunModel(g, model, top, grow = 1, kind) {
  const bb = new THREE.Box3().setFromObject(g);
  for (const c of [...g.children]) g.remove(c);
  const m = model.clone(true), out = []; if (LOOSE[kind]) m.traverse(o => { if (LOOSE[kind].test(o.name)) out.push(o); }); for (const o of out) o.removeFromParent();
  const mb = new THREE.Box3().setFromObject(m); let cx = (mb.min.x + mb.max.x) / 2; if (BORE[kind]) m.traverse(o => { if (o.isMesh && BORE[kind].test(o.name)) { const b = new THREE.Box3().setFromObject(o); cx = (b.min.x + b.max.x) / 2; } });
  const k = (bb.max.z - bb.min.z) * grow / (mb.max.z - mb.min.z);
  m.scale.multiplyScalar(k); m.position.set(-cx * k, (bb.max.y - top) - mb.max.y * k, bb.max.z - mb.max.z * k);
  g.add(m); return bb.max.z - (mb.max.z - mb.min.z) * k;
}
function buildViewModel(kind, model) {
  if (vmGun) vm.remove(vmGun);
  const g = new THREE.Group(), dk = new THREE.MeshStandardMaterial({ color: 0x1f1e1c, roughness: .55, metalness: .5 }), wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: .7 }), tan = new THREE.MeshStandardMaterial({ color: 0x8f7b58, roughness: .8 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: .9 }), sleeve = new THREE.MeshStandardMaterial({ color: 0x5b6142, roughness: .9 });
  const B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const C = (r, l, m, x, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), m); c.rotation.x = PI / 2; c.position.set(x, y, z); g.add(c); return c; };
  let mz = -.75;
  if (kind === 'rpg') {
    C(.055, 1.0, new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: .7 }), 0, 0, -.2);
    const w = new THREE.Mesh(new THREE.ConeGeometry(.08, .28, 10), new THREE.MeshStandardMaterial({ color: 0x5a6040 })); w.rotation.x = -PI / 2; w.position.set(0, 0, -.82); g.add(w);
    C(.06, .2, wood, 0, -.02, -.1); B(.03, .14, .05, dk, 0, -.1, .05); B(.03, .08, .12, dk, .05, .07, -.25); mz = -.95;
    if (rpgModel) mz = fitGunModel(g, rpgModel, -.06, 1.05);
  } else if (kind === 'kon') { // Konkurs launch tube with the thermal sight block
    C(.075, 1.1, new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: .7 }), 0, .02, -.25);
    B(.1, .12, .2, dk, -.11, .06, -.05); C(.035, .12, dk, -.11, .07, .1); B(.05, .14, .06, dk, 0, -.12, .02); B(.04, .16, .04, dk, .06, -.18, -.35); mz = -.82;
  } else if (kind === 'cg') { // Carl Gustaf: olive tube, the flared venturi behind, the optic on top (stands in until models/cg.glb arrives)
    const ol = new THREE.MeshStandardMaterial({ color: 0x4b5233, roughness: .65 });
    C(.048, .79, ol, 0, .02, -.025); const v = new THREE.Mesh(new THREE.CylinderGeometry(.048, .075, .18, 14), ol); v.rotation.x = PI / 2; v.position.set(0, .02, .49); g.add(v);
    C(.026, .13, dk, 0, .12, 0); B(.034, .12, .04, dk, 0, -.12, -.03).rotation.x = -.3; B(.03, .12, .03, dk, 0, -.12, -.28); mz = -.43;
  } else if (kind === 'stg') { // Stinger: long olive tube, the gripstock and sight up front, the battery under it (until models/stg.glb arrives)
    C(.036, 1.4, new THREE.MeshStandardMaterial({ color: 0x3c4130, roughness: .65 }), 0, .02, .22); B(.07, .07, .6, dk, 0, -.02, -.18);
    C(.022, .16, dk, 0, -.12, -.17).rotation.x = 0; B(.034, .13, .05, dk, 0, -.13, -.02); mz = -.55;
  } else if (kind === 'sam') { // Strela-style launch tube: olive tube, the seeker's glass dome, the gripstock, the battery and the open sight
    const ol = new THREE.MeshStandardMaterial({ color: 0x4f5a3c, roughness: .7 }), glass = new THREE.MeshStandardMaterial({ color: 0x1c2a33, roughness: .15, metalness: .6 });
    C(.055, 1.45, ol, 0, .02, -.32);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8, 0, PI * 2, 0, PI / 2), glass); dome.rotation.x = -PI / 2; dome.position.set(0, .02, -1.05); g.add(dome);
    C(.065, .08, dk, 0, .02, -1.0); C(.062, .06, dk, 0, .02, .38);              // front and rear caps
    B(.05, .16, .07, dk, 0, -.1, .0).rotation.x = .25;                           // gripstock
    C(.03, .16, dk, .0, -.16, .12).rotation.x = 0;                               // battery / coolant unit
    B(.012, .07, .012, dk, -.07, .1, -.55); B(.05, .05, .006, dk, -.07, .12, -.05); // open sight post and ring
    mz = -1.08;
  } else if (kind === 'pst') { // Glock-style sidearm, polymer frame, both hands on the grip; the sight line sits at y = .047
    const poly = new THREE.MeshStandardMaterial({ color: 0x23231f, roughness: .8 }), slide = new THREE.MeshStandardMaterial({ color: 0x2c2d2e, roughness: .4, metalness: .7 });
    B(.03, .032, .19, slide, 0, .024, -.08);                 // slide
    B(.026, .012, .17, poly, 0, -.001, -.075);               // frame rail
    C(.006, .012, dk, 0, .024, -.178);                        // muzzle
    B(.024, .085, .045, poly, 0, -.05, .0).rotation.x = .3;   // grip, raked back
    B(.004, .02, .035, poly, 0, -.018, -.045);                // trigger guard front
    B(.022, .004, .04, poly, 0, -.03, -.035);                 // trigger guard bottom
    B(.005, .01, .005, dk, 0, .045, -.168);                   // front sight post
    B(.008, .009, .006, dk, -.006, .044, .004); B(.008, .009, .006, dk, .006, .044, .004); // rear notch
    B(.02, .02, .03, poly, 0, -.1, .012);                     // magazine base
    mz = -.19;
  } else if (kind === 'ak' || kind === 'm4') {
    mz = kind === 'ak' ? buildAK(g) : buildM4(g);
    if (kind === 'ak' && akModel) fitGunModel(g, akModel, .015, 1, 'ak');
    if (kind === 'm4' && m4Model) fitGunModel(g, m4Model, .01);
  } else {
    const long = kind === 'amr' ? .95 : kind === 'sn' ? .75 : kind === 'pkm' ? .6 : kind === 'sg' ? .55 : .45;
    B(.07, .1, .42, dk, 0, 0, -.08);
    C(.016, long, dk, 0, .02, -.3 - long / 2);
    if (kind === 'ak') { B(.06, .07, .3, wood, 0, -.02, -.42); B(.05, .2, .08, dk, 0, -.14, -.12).rotation.x = .35; B(.06, .11, .28, wood, 0, -.03, .24); }
    if (kind === 'm4') { B(.07, .08, .32, tan, 0, .0, -.4); B(.05, .17, .07, dk, 0, -.12, -.12).rotation.x = .2; B(.05, .09, .26, tan, 0, -.02, .24); B(.04, .06, .08, dk, 0, .09, -.08); }
    if (kind === 'pkm') { B(.1, .12, .5, dk, 0, -.01, -.15); B(.12, .13, .13, new THREE.MeshStandardMaterial({ color: 0x3a3d2c }), .05, -.12, -.1); B(.06, .1, .3, wood, 0, -.03, .28); }
    if (kind === 'sg') { C(.022, .5, dk, 0, -.02, -.5); B(.07, .07, .2, wood, 0, -.06, -.42); B(.06, .12, .3, wood, 0, -.04, .24); }
    if (kind === 'amr') { const ol = new THREE.MeshStandardMaterial({ color: 0x3d4130, roughness: .6 }); B(.09, .13, .6, ol, 0, -.01, -.18); C(.034, .36, dk, 0, .11, -.12); C(.03, .1, dk, 0, .02, -1.28); B(.07, .04, .1, dk, 0, .02, -1.28); B(.07, .14, .34, ol, 0, -.03, .28); B(.05, .14, .07, dk, 0, -.13, -.02); for (const s of [-1, 1]) { const bp = B(.015, .015, .3, dk, s * .04, -.1, -.6); bp.rotation.x = -.9; } }
    if (kind === 'sn') { C(.03, .32, dk, 0, .1, -.1); B(.06, .1, .45, new THREE.MeshStandardMaterial({ color: 0x5b5236 }), 0, -.02, -.25); B(.05, .12, .3, new THREE.MeshStandardMaterial({ color: 0x5b5236 }), 0, -.02, .26); }
    B(.03, .1, .04, dk, 0, -.08, .05);
    mz = -.3 - long - .02;
    if (kind === 'sn' && svdModel) mz = fitGunModel(g, svdModel, -.03, 1.25);
    if (kind === 'amr' && amrModel) mz = fitGunModel(g, amrModel, -.04, 1.3, 'amr');
    if (kind === 'pkm' && model === 'pk') { if (pkModel) mz = fitGunModel(g, pkModel, -.01, 1.12); }
    else if (kind === 'pkm' && m60Model) mz = fitGunModel(g, m60Model, -.02, 1.3, 'pkm');
    if (kind === 'law' && lawModel) mz = fitGunModel(g, lawModel, -.07, 1.45);
  }
  // the RPG's grenade is a part of its own: it leaves with the shot and comes back with the reload
  let head = null; if (kind === 'rpg' && rpgModel) { g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && /Cylinder\.?000/.test(o.parent?.name + o.name)) head = o; }); if (head) { const M = g.matrixWorld.clone().invert().multiply(head.matrixWorld); head.removeFromParent(); head = new THREE.Mesh(head.geometry.clone(), head.material.clone()); M.decompose(head.position, head.quaternion, head.scale); } }
  // arms
  mergeByMaterial(g); for (const c of g.children) mergeByMaterial(c);
  g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.depthTest = true; } });
  if (ATW[kind]) { for (const c of [...g.children]) g.remove(c); const m = ATW[kind].clone(true); g.add(m);
    if (kind === 'kon') { g.userData.legF = m.getObjectByName('kon_legs_f'); g.userData.legD = m.getObjectByName('kon_legs_d'); if (g.userData.legD) g.userData.legD.visible = false; } }
  if (kind === 'sg' && sgModel) { for (const c of [...g.children]) g.remove(c); const m = sgModel.clone(true); g.add(m); mz = -.87;
    const pump = m.getObjectByName('sg_pump'); if (pump) { g.userData.pump = pump; g.userData.pumpZ = pump.position.z; } }
  if (head) { g.add(head); g.userData.head = head; }
  dressGun(g, true);
  if (kind === 'ak') g.add(foregrip()); if (kind === 'rpg') g.add(rearHandle());
  addArms(g, kind === 'pkm' && model === 'pk' ? 'pk' : kind);
  vmMuzzle.position.set(0, kind === 'kon' && ATW.kon ? .17 : .02, mz); g.add(vmMuzzle); vmMuzzle.add(vmFlash); vmFlash.scale.setScalar(.28); vmFlash.visible = false;
  vm.add(g); vmGun = g;
}

function armsReload(k) { reloadArms(vmGun, k); }
// rack the pump after each shotgun shot: back 7 cm and home again, the left hand riding on it
function racked() { if (vmGun && vmGun.userData.pump) vmGun.userData.pumpT = .5; }
function tickPump(dt) {
  const u = vmGun && vmGun.userData; if (!u || !u.pump || !(u.pumpT > 0)) return;
  u.pumpT -= dt; const t = 1 - Math.max(0, u.pumpT) / .5, k = t < .25 ? 0 : Math.sin((t - .25) / .75 * PI) * .07;
  u.pump.position.z = u.pumpZ + k; pumpArm(vmGun, k);
}
function curW() { return player.weapons[player.w]; }
function setWeapon(i) {
  if (player.vehicle) { later.say('انزل من السيارة لتبديل السلاح'); return; }
  if (player.weapons[player.w] && !player.weapons[player.w].def.side) player.lastW = player.w;
  player.w = i; player.reloading = 0; player.ads = false; stopReloadSnd(); // a reload cut short by a weapon change stops its sounds too
  buildViewModel(curW().def.kind, curW().def.model);
  $('wn').textContent = curW().def.name;
  later.say('🔫 ' + curW().def.name);
  sfx('click');
}


export { ATW, armsReload, racked, tickPump, player, crossTex, crateTex, pickMats, pickups, addPickup, updatePickups, grenGeo, rgdModel, throwGrenade, useMed, gunTex, gunMat, gProf, gCyl, gBox, curvedMag, buildAK, buildM4, vm, vmGun, vmMuzzle, vmFlash, fitGunModel, buildViewModel, curW, setWeapon };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  buildViewModel: { get: () => buildViewModel, enumerable: true },
  curW: { get: () => curW, enumerable: true },
  racked: { get: () => racked, enumerable: true },
  player: { get: () => player, enumerable: true },
});
