// src/levels/streets.js — part of game.js, split into modules (same order, same behaviour)
import { garment, sackGeo, heapGeo, pillow } from './shapes.js';
import { shopNames } from './real.js';
import { dressHall, crescent } from './mosque.js';
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { NIGHT, mergeByMaterial, LV, PI, canvasTex, canvasTexHi, lerp, rnd, scene, later } from '../core.js';
import { lamps } from './night.js';
import { roofMat, whiteMat, stoneFill, soft } from './houses.js';
import { addSolid, box, crenels, hAt, houses, roadA, roadB, seaY, segDist, solids, texBox, seaDist } from './terrain.js';
import { facadeTex, fmat, plasterFill } from './cities.js';
import { PH, facadeCanvas, opening, photoMat, wall, wallMat } from './photo.js';
import { mat } from '../characters.js';
import { placeTruck, trucks } from '../vehicles/trucks.js';
// ================= MARKET STREETS: asphalt, sidewalks, shops, signs, stalls, poles, parked cars =================
const street = { medTrees: [], wx: 0, on: false, s0: 0, s1: 0, L: 0, cars: [], shops: [], spots: [], ang: 0 };
// the driving line of a lane: on a divided avenue each direction keeps to its own carriageway
const laneLat = (s, dir) => dir * (street.wx && s > street.s0 - 2 && s < street.s1 + 6 ? 1.8 + street.wx * .47 : 1.8);
function streetS(x, z) { return ((x - roadA.x) * (roadB.x - roadA.x) + (z - roadA.y) * (roadB.y - roadA.y)) / street.L; }
function streetPt(s, lat, out = new THREE.Vector2()) {
  const dx = (roadB.x - roadA.x) / street.L, dz = (roadB.y - roadA.y) / street.L;
  return out.set(roadA.x + dx * s + dz * lat, roadA.y + dz * s - dx * lat);
}
function setupStreet() {
  street.L = roadA.distanceTo(roadB);
  street.s1 = street.L - (LV.wallR ? LV.wallR + 14 : LV.rect ? Math.max(LV.rect[0], LV.rect[1]) : LV.innerR + 12);
  street.s0 = Math.max(24, street.s1 - (LV.street || 120));
  street.on = street.s1 - street.s0 > 40;
  street.ang = Math.atan2(roadB.x - roadA.x, roadB.y - roadA.y);
  street.wx = street.on && cityLevel() ? 3.6 : 0;
  street.medTrees.length = 0; street.cars.length = 0; street.shops.length = 0; street.spots.length = 0;
}
function inStreet(x, z, pad = 0) {
  if (!street.on) return false;
  const [rd, t] = segDist(x, z, roadA, roadB), s = t * street.L;
  return rd < 17 + street.wx + pad && s > street.s0 - 6 - pad && s < street.s1 + 6 + pad;
}
const asphaltTex = canvasTexHi(128, 512, (g, w, h) => {
  g.fillStyle = PH ? '#77736d' : '#4a4a4c'; g.fillRect(0, 0, w, h); // sun-bleached; the photo brings the grain and cracks
  if (!PH) for (let i = 0; i < 9000; i++) { const v = rnd(55, 95) | 0; g.fillStyle = `rgba(${v},${v},${v + 2},.55)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.5), rnd(1, 2.5)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,20,22,${rnd(.08, .22) * (PH ? .45 : 1)})`; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(6, 26), rnd(10, 60), rnd(0, 3), 0, PI * 2); g.fill(); }
  // tyre-polished lanes, patch repairs, cracks, sand blown onto the edges
  for (const lx of [w * .3, w * .7]) { const gr = g.createLinearGradient(lx - 14, 0, lx + 14, 0); gr.addColorStop(0, 'rgba(20,20,22,0)'); gr.addColorStop(.5, 'rgba(20,20,22,.22)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); g.fillStyle = gr; g.fillRect(lx - 14, 0, 28, h); }
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,30,32' : '95,95,98'},${PH ? .22 : .5})`; g.fillRect(rnd(15, w - 45), rnd(0, h - 60), rnd(14, 34), rnd(20, 60)); }
  g.strokeStyle = 'rgba(18,18,18,.55)'; g.lineWidth = .8;
  if (!PH) for (let i = 0; i < 14; i++) { let x = rnd(0, w), y = rnd(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rnd(-6, 6); y += rnd(-3, 12); g.lineTo(x, y); } g.stroke(); }
  for (const [x0, dir] of [[0, 1], [w, -1]]) { const gr = g.createLinearGradient(x0, 0, x0 + dir * 22, 0); gr.addColorStop(0, 'rgba(190,160,115,.55)'); gr.addColorStop(1, 'rgba(190,160,115,0)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + dir * 22), 0, 22, h); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(185,155,110,${rnd(.1, .35)})`; const e = Math.random() < .5; g.fillRect(e ? rnd(0, 30) : rnd(w - 30, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
  // worn paint
  g.fillStyle = 'rgba(235,232,220,.8)'; g.fillRect(5, 0, 4, h); g.fillRect(w - 9, 0, 4, h);
  g.fillStyle = 'rgba(240,236,224,.85)'; for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 2, y + 20, 4, 70);
  g.fillStyle = 'rgba(74,74,76,.55)'; for (let i = 0; i < 260; i++) g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 4));
});
asphaltTex.anisotropy = 4;
const curbTex = canvasTex(128, 32, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1d1d1d' : '#e8c22a'; g.fillRect(i * 32, 0, 32, h); } g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 300; i++) g.fillRect(rnd(0, w), rnd(0, h), 2, 2); });
const paveTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#a39c90'; g.fillRect(0, 0, w, h); if (PH) return; // the photo brings the slabs
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = rnd(-14, 14) | 0; g.fillStyle = `rgb(${160 + v},${153 + v},${142 + v})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
  for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(60,50,40,.12)'; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
});
const SHOPS = ['بقالة الخير', 'مطعم السعادة', 'صيدلية الشفاء', 'اتصالات وجوالات', 'مخبز الأمانة', 'ملابس الأناقة', 'بنشر وتغيير زيوت', 'مكتبة النور', 'عسل بلدي', 'بن يمني', 'حلويات الأصيل', 'مفروشات الوطن', 'صرافة الأمين', 'ذهب ومجوهرات', 'أدوات كهربائية', 'خضار وفواكه', 'لحوم طازجة', 'قطع غيار سيارات', 'معرض الأثاث', 'كافتيريا الربيع'];
const SIGNC = [['#b3261e', '#fff'], ['#1f5fa8', '#fff'], ['#0f7a4a', '#fff'], ['#f0c419', '#3a2205'], ['#f4f1ea', '#a8201a'], ['#5b2a86', '#fff'], ['#e3711b', '#fff'], ['#202020', '#f5c518']];
// ---- street props made for the game in Blender (models/props.glb): a 3 m roller-shutter bay, the black rooftop water tank on its
// stand, and the vendor's hand cart with fruit. Geometry is dequantised and baked on load so the town's static merge can take it ----
let PROPS = null;
const PM = (() => { const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const housing = S(0x8c9196, .5, .5), wood = S(0x7a5230, .8);
  return { housing, rim: housing, lock: housing, iron: S(0x2a2b2c, .6, .5), tank: S(0x131313, .55), wood, wood2: wood, tyre: S(0x151515, .9),
    fruitA: S(0xe07a1a, .5), fruitB: S(0xb3201a, .45), fruitC: S(0x6e9a2a, .55), panel: S(0x6a737a, .5, .4) }; })();
const SHUT3D = [0x7d8790, 0x5f7b8a, 0x3f6e5a, 0xa05a3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .4 }));
function deq(src, m) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (!a) continue;
    const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); }
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(m); return g;
}
const propsReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/props.glb', gl => {
  const P = {}; gl.scene.updateMatrixWorld(true);
  gl.scene.traverse(o => { if (!o.isMesh) return; let r = o; while (r.parent && r.parent !== gl.scene) r = r.parent;
    (P[r.name] = P[r.name] || []).push({ geo: deq(o.geometry, o.matrixWorld), mat: o.material.name }); });
  PROPS = P; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const _pe = new THREE.Euler();
function placeProp(name, x, y, z, ry, sx = 1, sy = 1, over = null) {
  const L = PROPS && PROPS[name]; if (!L) return false;
  for (const { geo, mat } of L) { const m = new THREE.Mesh(geo, (over && over[mat]) || PM[mat] || PM.housing);
    m.position.set(x, y, z); m.rotation.set(0, ry, 0); m.scale.set(sx, sy, 1); m.castShadow = m.receiveShadow = true; scene.add(m); }
  return true;
}
let shopSignN = 0, signMats = null, shutterMats = null, awnMats = null, shopWall = null;
function streetMats() {
  if (signMats) return;
  const names = shopNames(); signMats = (names.length > 5 ? [...names, ...SHOPS.slice(0, Math.max(0, 16 - names.length))] : [...names, ...SHOPS]).map((t, i) => { // the town's own shops first, by the names on the map
    const [bg, fg] = SIGNC[i % SIGNC.length];
    return new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = fg; g.font = '800 64px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(LV.id === 'anan' && i < 2 ? ['بقالة البراري', 'مجوهرات أبو ربيش'][i] : t, w / 2, h / 2 + 4, w - 40);
      g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 40; k++) g.fillRect(rnd(0, w), rnd(0, h), rnd(4, 30), 2);
    }) });
  });
  shutterMats = ['#7d8790', '#5f7b8a', '#3f6e5a', '#8a8f6a', '#a05a3a', '#6a6f78'].map(c => new THREE.MeshStandardMaterial({ roughness: .55, metalness: .35, map: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 1.5); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y + 2, w, 1); }
    g.fillStyle = 'rgba(40,25,10,.25)'; for (let i = 0; i < 30; i++) g.fillRect(rnd(0, w), rnd(h * .5, h), rnd(1, 3), rnd(6, 30));
    g.fillStyle = '#2a2a2a'; g.fillRect(w / 2 - 8, h - 10, 16, 5);
  }) }));
  awnMats = [['#c8372d', '#f2efe6'], ['#1f6fb2', '#f2efe6'], ['#2f8a4c', '#f4e9c8'], ['#e2a21c', '#fff'], ['#8a3d8f', '#f1e6f2']].map(([a, b]) => new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide, map: canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, h); } }) }));
  const pal = LV.pal === 'shibam' || LV.pal === 'marib' || LV.pal === 'anan' ? [[176, 136, 96], [196, 160, 118], [214, 196, 168]]
    : LV.pal === 'aden' || LV.pal === 'socotra' ? [[234, 230, 220], [214, 224, 220], [232, 214, 170]]
    : [[214, 200, 176], [196, 190, 182], [226, 216, 196], [190, 176, 150], [206, 214, 200]];
  shopWall = pal.map(base => fmat(facadeTex({ base, streak: true, win: 'small', cols: 2, ww: 26, wh: 30, wy: 40, trim: '#e9e3d6' })));
}
function rotBox(w, h, d, m, x, y, z, a) { const b = box(w, h, d, m, x, y, z); b.rotation.y = a; return b; }
function buildStreet() {
  street.fly = null;
  if (!street.on) {
    // still lay asphalt on the approach road
    laySurface(0, Math.min(street.L - 8, street.L), 3.6, asphaltTex, .14, 8);
    return;
  }
  streetMats();
  const a = street.ang, L = street.L, s0 = street.s0, s1 = street.s1;
  const roadEnd = LV.wallR || LV.rect ? s1 + 8 : L - 10;
  const X = street.wx;
  if (!X) laySurface(0, roadEnd, 3.6, asphaltTex, .14, 8);
  else { laySurface(0, s0 - 2, 3.6, asphaltTex, .14, 8); for (const sd of [-1, 1]) laySurface(s0 - 6, roadEnd, 3.3, asphaltTex, .15, 8, sd * 4.0); }
  if (PH && X) laySurface(s0 - 6, roadEnd, .8, bareTex(), .13, 8); // plain asphalt between the two carriageways
  // sidewalks with painted curbs
  const P = new THREE.Vector2(), sideM = photoMat(new THREE.MeshStandardMaterial({ map: paveTex, roughness: .95 }), 'pave', { ang: PI / 2 - a }), curbM = photoMat(new THREE.MeshStandardMaterial({ map: curbTex, roughness: .8 }), 'gravel', { ang: PI / 2 - a, amt: .8 });
  const cps = checkpointS(); for (const sd of [-1, 1]) LIFTS.push([s0, s1, Math.min(sd * (3.6 + X), sd * (6 + X)), Math.max(sd * (3.6 + X), sd * (6 + X)), .13]);
  for (let s = s0; s < s1; s += 4) for (const sd of [-1, 1]) {
    streetPt(s + 2, sd * (4.85 + X), P); const y = hAt(P.x, P.y);
    if (y < seaY + 1) continue;
    rotBox(2.3, .22, 4.02, sideM, P.x, y + .02, P.y, a);
    streetPt(s + 2, sd * (3.72 + X), P); rotBox(.22, .3, 4.02, curbM, P.x, hAt(P.x, P.y) + .06, P.y, a);
  }
  // tall street lamps over the curbs, each with a small blue banner sign, as on Sana'a's avenues
  if (cityLevel()) {
    const poleM = mat(0x8d9399), lampM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    const banM = new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide, map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#1f6fb2'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(6, 6, w - 12, 3); g.fillRect(6, h - 9, w - 12, 3); g.fillStyle = '#f0c419'; g.beginPath(); g.arc(w / 2, h / 2, 14, 0, 7); g.fill(); }) });
    for (let s = s0 + 6; s < s1 - 4; s += 22) for (const sd of [-1, 1]) {
      if (Math.abs(s - cps) < 8) continue;
      const Q = streetPt(s + (sd > 0 ? 11 : 0), sd * (4.1 + X)), y = hAt(Q.x, Q.y); if (y < seaY + 1) continue;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, 9, 7), poleM); p.position.set(Q.x, y + 4.5, Q.y); p.castShadow = true; scene.add(p);
      const R = streetPt(s + (sd > 0 ? 11 : 0), sd * (2.9 + X * .8)), arm = new THREE.Vector3(R.x - Q.x, 0, R.y - Q.y);
      const ar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, arm.length() + .2, 5), poleM); ar.position.set((Q.x + R.x) / 2, y + 8.8, (Q.y + R.y) / 2); ar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm.normalize()); scene.add(ar);
      const on = Math.sin(s * 12.9898 + sd * 4.1) > -.45; if (NIGHT && on) lamps.push({ x: R.x, y: y + 8.6, z: R.y, g: hAt(R.x, R.y) }); // some lamps no longer work
      const head = rotBox(.35, .12, .7, poleM, R.x, y + 8.75, R.y, a + PI / 2); const lens = rotBox(.28, .03, .6, NIGHT && !on ? poleM : lampM, R.x, y + 8.68, R.y, a + PI / 2);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1.1), banM); ban.position.set(Q.x, y + 4.6, Q.y); ban.rotation.y = a; ban.translateX(.32); scene.add(ban);
    }
  }
  // a planted median with painted curbs down the boulevard
  const medKind = LV.median || (X ? 'tree' : null), medStep = X ? 10 : 16;
  if (medKind) for (let s = s0 + (X ? 8 : 4), k = 0; s < s1 - (X ? 16 : 4); s += medStep, k++) {
    if (X && Math.abs(s + 5 - cps) < 16) continue;
    const Q = streetPt(s + 5, 0), y = hAt(Q.x, Q.y);
    rotBox(1.5, .3, 10, curbM, Q.x, y + .1, Q.y, a); rotBox(1.2, .32, 9.7, sideM, Q.x, y + .12, Q.y, a);
    if (X) { for (const o of [2.5, 7.5]) { const T = streetPt(s + o, 0); street.medTrees.push([T.x, T.y]); } continue; } // a close row of trees, as on Sana'a's avenues
    if (medKind === 'palm') later.palm(Q.x, Q.y, rnd(4, 5.5));
    else street.medTrees.push([Q.x, Q.y]); // planted later with the level's real trees, so they look the same and can burn
  }
  // Sana'a: a concrete flyover crosses the avenue (built after the shops, which leave it a gap)
  const flyS = LV.id === 'sanaa' ? (Math.abs(s0 + (s1 - s0) * .7 - cps) > 16 ? s0 + (s1 - s0) * .7 : s0 + (s1 - s0) * .45) : null;
  // round mud tower-houses of the highlands, standing in gaps along the avenue
  const towers = ['sanaa', 'amran', 'dhamar', 'taiz', 'hajjah'].includes(LV.id) ? [[s0 + (s1 - s0) * .22, 1], [s0 + (s1 - s0) * .52, -1]].filter(([t]) => Math.abs(t - cps) > 14 && (flyS === null || Math.abs(t - flyS) > 16)) : [];
  // modern villas set back behind their walls
  const villas = ['sanaa', 'taiz', 'amran', 'hodeidah', 'aden', 'marib', 'dhamar'].includes(LV.id) ? [[s0 + (s1 - s0) * .36, -1], [s0 + (s1 - s0) * .84, 1]].filter(([t, td]) => !(LV.navy && seaDist(streetPt(t, td * 70).x, streetPt(t, td * 70).y) > seaDist(streetPt(t, -td * 70).x, streetPt(t, -td * 70).y)) && Math.abs(t - cps) > 18 && (flyS === null || Math.abs(t - flyS) > 20) && !towers.some(([u]) => Math.abs(u - t) < 16)) : [];
  // Sana'a: a narrow souk alley runs off the avenue between old tower-houses (the shops leave its mouth open)
  const alley = LV.id === 'sanaa' ? pickAlley(s0, s1, cps, flyS, towers, villas, X) : null;
  // shops on both sides
  const wallMats = shopWall, up = new THREE.Vector3();
  const sm = (s0 + s1) / 2, seaSide = LV.navy ? [-1, 1].find(k => { const q = streetPt(sm, k * 70), x = q.x, z = q.y, o = streetPt(sm, -k * 70); return seaDist(x, z) > seaDist(o.x, o.y); }) : 0; // the corniche: nothing is built between the road and the sea
  for (const sd of [-1, 1]) {
    if (sd === seaSide) continue;
    let s = s0 + rnd(2, 6);
    while (s < s1 - 6) {
      const city = cityLevel(), w = city ? rnd(7, 12) : rnd(5.5, 8.5), D = rnd(7, 9.5), floors = city ? [1, 2, 3, 3, 4, 4, 5, 6, 7][(Math.random() * 9) | 0] : Math.random() < .55 ? 1 : 2, mid = s + w / 2;
      if (Math.abs(mid - cps) < 11 || (flyS !== null && Math.abs(mid - flyS) < w / 2 + 8) || towers.some(([t, td]) => td === sd && Math.abs(mid - t) < w / 2 + 6) || villas.some(([t, td]) => td === sd && Math.abs(mid - t) < w / 2 + 12.5) || (alley && alley.sd === sd && Math.abs(mid - alley.s) < w / 2 + 2.6) || Math.random() < .12) { s += w + rnd(2.5, 5); continue; }
      const C = streetPt(mid, sd * (6.3 + X + D / 2)); const y0g = hAt(C.x, C.y);
      const aw = Math.abs(Math.cos(a)) * D + Math.abs(Math.sin(a)) * w, ad = Math.abs(Math.sin(a)) * D + Math.abs(Math.cos(a)) * w;
      if (y0g < seaY + 1.2 || houses.some(o => !o.shop && Math.abs(o.x - C.x) < (o.w + aw) / 2 + 1 && Math.abs(o.z - C.y) < (o.d + ad) / 2 + 1) || solids.some(sl => C.x > sl.x0 - 3 && C.x < sl.x1 + 3 && C.y > sl.z0 - 3 && C.y < sl.z1 + 3)) { s += w + 2; continue; }
      buildShop(C.x, C.y, w, D, floors, sd, a, mid);
      s += w + (Math.random() < .25 ? rnd(3, 5) : .15);
    }
  }
  if (flyS !== null) buildFlyover(flyS);
  for (const [t, td] of towers) { const Q = streetPt(t, td * (11.5 + X)); mudTower(Q.x, Q.y, rnd(12, 16)); }
  street.villas = villas; for (const [t, td] of villas) villa(t, td, X);
  // street stalls, umbrellas and goods
  const umb = [0xc8372d, 0x1f6fb2, 0xe2a21c, 0x2f8a4c, 0xd85b9a], fruit = [0xd8452b, 0xf0a51c, 0x6aa63a, 0xe9d24a];
  for (let i = 0; i < 12; i++) {
    const s = rnd(s0 + 6, s1 - 6); if (Math.abs(s - cps) < 12) continue;
    const sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * (5.2 + X)), y = hAt(Q.x, Q.y) + .22;
    if (!placeProp('cart', Q.x, y - .22, Q.y, a + rnd(-.25, .25))) {
      rotBox(1.6, .8, 1.1, mat(0x6b4a2e), Q.x, y + .4, Q.y, a + rnd(-.2, .2));
      for (let k = 0; k < 5; k++) box(.3, .22, .3, mat(fruit[k % 4]), Q.x + rnd(-.6, .6), y + .9, Q.y + rnd(-.4, .4));
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 6), mat(0xdedede)); pole.position.set(Q.x, y + 1.2, Q.y); pole.castShadow = true; scene.add(pole);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, .7, 10, 1, true), new THREE.MeshStandardMaterial({ color: umb[i % 5], roughness: .8, side: THREE.DoubleSide }));
    cone.position.set(Q.x, y + 2.55, Q.y); cone.castShadow = true; scene.add(cone);
  }
  soukGoods(s0, s1, cps, flyS, X);
  if (cityLevel()) { trafficLights(s0 + 3, X); bunting(s0, s1, cps, X); }
  street.alley = alley; if (LV.id === 'sanaa') { bigMosque(); if (alley) soukAlley(alley, X); saila(s0, cps); }
  // power poles with sagging wires along one side, plus two billboards at the market entrance
  const tops = [];
  for (let s = s0 - 10; s < s1 + 6; s += 24) {
    const Q = streetPt(s, -5.6 - X), y = hAt(Q.x, Q.y);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.11, .16, 9, 7), mat(0x6e6a63)); p.position.set(Q.x, y + 4.5, Q.y); p.castShadow = true; scene.add(p);
    rotBox(.12, .12, 1.8, mat(0x3a3a3a), Q.x, y + 8.6, Q.y, a + PI / 2);
    tops.push(new THREE.Vector3(Q.x, y + 8.6, Q.y));
  }
  const wireM = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  for (let i = 1; i < tops.length; i++) for (const off of [-.7, .7]) {
    const A = tops[i - 1], B = tops[i], pts = [];
    const ox = Math.cos(a) * off, oz = -Math.sin(a) * off;
    for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector3(lerp(A.x, B.x, t) + ox, lerp(A.y, B.y, t) - Math.sin(t * PI) * .9, lerp(A.z, B.z, t) + oz)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
  }
  const ads = [['مؤسسة الأمل للتجارة', '#0f5e9c'], ['مستشفى السلام', '#b3261e'], ['جامعة العلوم', '#0f7a4a']];
  for (let i = 0; i < 2; i++) {
    const s = s0 - 4 + i * 30, sd = i ? 1 : -1, Q = streetPt(s, sd * (10.5 + X)), y = hAt(Q.x, Q.y);
    const [txt, bg] = ads[(Math.random() * 3) | 0];
    const bm = new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h - 56, w, 56);
      g.fillStyle = '#fff'; g.font = '800 70px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText(txt, w / 2, 120, w - 30);
      g.fillStyle = bg; g.font = '700 34px Cairo, Tahoma, Arial'; g.fillText('خدمة على مدار الساعة', w / 2, h - 16, w - 30);
    }) });
    for (const o of [-2.2, 2.2]) { const pp = streetPt(s + o, sd * (10.5 + X)); const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 6, 6), mat(0x55585c)); p.position.set(pp.x, hAt(pp.x, pp.y) + 3, pp.y); p.castShadow = true; scene.add(p); }
    const b = rotBox(.15, 3, 6.2, mat(0x2a2a2a), Q.x, y + 6.5, Q.y, a);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.8), bm); f.position.set(Q.x - Math.cos(a) * sd * .1, y + 6.5, Q.y + Math.sin(a) * sd * .1); f.rotation.y = a + (sd > 0 ? -PI / 2 : PI / 2); scene.add(f); // each face looks outward from the board
    const f2 = f.clone(); f2.rotation.y += PI; f2.position.set(Q.x + Math.cos(a) * sd * .1, y + 6.5, Q.y - Math.sin(a) * sd * .1); scene.add(f2);
    b.castShadow = true;
  }
  // parked cars along the curbs (spawned with the level so they can burn and be rebuilt)
  const types = ['shas', 'lc', 'sedan', 'shas', 'van', 'lc', 'taxi', 'shas', 'pickup', 'lc']; // mostly Land Cruisers, as on Yemen's roads
  for (let i = 0, g = 0; i < 14 && g < 200; g++) {
    const s = rnd(s0 + 5, s1 - 5), sd = Math.random() < .5 ? -1 : 1;
    if (Math.abs(s - cps) < 14 || street.cars.some(c => Math.abs(c.s - s) < 6.5 && c.sd === sd)) continue;
    const Q = streetPt(s, sd * (2.35 + X)); if (hAt(Q.x, Q.y) < seaY + 1) continue;
    street.cars.push({ s, sd, x: Q.x, z: Q.y, yaw: a + (Math.random() < .5 ? 0 : PI), type: types[i % types.length] }); i++;
  }
  if (PH) roadside(s0, s1, X);
  // street fighting positions: sidewalks and the gaps between parked cars
  for (let i = 0; i < 40; i++) { const s = rnd(s0 + 4, s1 - 4), sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * rnd(4.4 + X, 5.6 + X)); if (Math.abs(s - cps) > 8) street.spots.push([Q.x, Q.y]); }
}
// the popular market along the pavements: garments hung on racks before the shops, sacks of spices and grain with their
// tops rolled open, and cheap goods spread on cloths on the ground, all merged into a single mesh
function soukGoods(s0, s1, cps, flyS, X) {
  const geos = [], M = new THREE.Matrix4(), col = new THREE.Color(), a = street.ang;
  const put = (geo, c, s, lat, y, rot = 0) => { const Q = streetPt(s, lat); M.makeRotationY(a + rot).setPosition(Q.x, hAt(Q.x, Q.y) + .22 + y, Q.y); geo.applyMatrix4(M);
    col.set(c); const n = geo.attributes.position.count, ca = new Float32Array(n * 3); for (let i = 0; i < n; i++) { ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(ca, 3)); geos.push(geo); };
  const cloth = ['#b3261e', '#e0b31a', '#1f5fa8', '#7a2f8a', '#0f7a4a', '#e86a9a', '#f2efe6', '#1b1b1b', '#d9762b', '#5a8fd0'];
  const spice = ['#c8402a', '#e2a21c', '#8a5a2a', '#d9c27a', '#6a8a3a', '#f0e6c8'], sack = '#c9b48c', pole = '#8a8f94';
  const pick = A => A[Math.random() * A.length | 0];
  for (const sd of [-1, 1]) for (let s = s0 + 4; s < s1 - 4; s += rnd(3, 5.5)) {
    if (Math.abs(s - cps) < 12 || (flyS !== null && Math.abs(s - flyS) < 9) || Math.random() < .3) continue;
    const r = Math.random(), L = sd * (5.75 + X);
    if (r < .42) { // a garment rack: two poles, a bar, a row of hanging clothes facing the street
      for (const o of [-1.1, 1.1]) put(new THREE.CylinderGeometry(.025, .03, 2.2, 6).toNonIndexed(), pole, s + o, L, 1.1);
      put(new THREE.BoxGeometry(.04, .04, 2.3).toNonIndexed(), pole, s, L, 2.18);
      for (let k = 0; k < 6; k++) { const t = Math.random() * 3 | 0; put(garment(t, t ? rnd(1, 1.45) : rnd(.62, .8)).toNonIndexed().rotateY(PI / 2), pick(cloth), s - .95 + k * .38, L - sd * .05, 2.14, rnd(-.5, .5)); }
    } else if (r < .72) { // sacks of spices, grain and raisins
      for (let k = 0; k < 4; k++) { const ds = -.9 + k * .6, dl = sd * rnd(-.15, .15);
        put(sackGeo().toNonIndexed(), sack, s + ds, L + dl - sd * .1, 0);
        put(heapGeo().toNonIndexed(), pick(spice), s + ds, L + dl - sd * .1, .53); }
    } else { // goods spread on a cloth on the pavement
      put(new THREE.BoxGeometry(1.4, .02, 2).toNonIndexed(), pick(cloth), s, sd * (4.6 + X), .01);
      for (let k = 0; k < 9; k++) put(pillow(rnd(.14, .32), rnd(.07, .2), rnd(.14, .32), Math.random() < .5 ? .9 : .5, 8, 5).toNonIndexed(), pick(cloth.concat(spice)), s + rnd(-.85, .85), sd * (4.6 + X) + rnd(-.55, .55), .06, rnd(0, 3));
    }
  }
  if (!geos.length) return;
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  m.userData.dyn = true; // already one mesh; the town's static merge would drop its colours and turn the clothes black
  m.castShadow = m.receiveShadow = true; scene.add(m); geos.forEach(g => g.dispose());
}
// a signalised junction as in Aden and Sana'a: a grey pole on the kerb, a long arm out over the lanes with signal heads,
// a camera, and a second head low on the pole
function trafficLights(sT, X) {
  const pole = mat(0x9aa0a6), blk = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: .6 });
  const lit = [new THREE.MeshBasicMaterial({ color: 0x29e06a }), new THREE.MeshBasicMaterial({ color: 0xff3020 })], off = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: .4 });
  const a = street.ang;
  for (const sd of [-1, 1]) {
    const Q = streetPt(sT + (sd > 0 ? 0 : 12), sd * (4.4 + X)), y = hAt(Q.x, Q.y), go = sd > 0 ? 0 : 1;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 7, 8), pole); p.position.set(Q.x, y + 3.5, Q.y); p.castShadow = true; scene.add(p);
    const R = streetPt(sT + (sd > 0 ? 0 : 12), sd * (4.4 + X - 6.5)), arm = new THREE.Vector3(R.x - Q.x, 0, R.y - Q.y), len = arm.length();
    const am = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, len, 6), pole); am.position.set((Q.x + R.x) / 2, y + 6.7, (Q.y + R.y) / 2); am.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm.normalize()); scene.add(am);
    const face = a + (sd > 0 ? PI : 0);
    const head = (px, pz, hy, horiz) => { // a black head, three lamps, one lit
      const h = rotBox(horiz ? 1.1 : .42, horiz ? .42 : 1.1, .3, blk, px, hy, pz, face); h.castShadow = true;
      for (let k = 0; k < 3; k++) { const L = new THREE.Mesh(new THREE.CircleGeometry(.13, 12), k === (go ? 0 : 2) ? lit[go ? 1 : 0] : off);
        L.position.set(px, hy + (horiz ? 0 : (1 - k) * .34), pz); L.rotation.y = face; L.translateZ(.16); if (horiz) L.translateX((k - 1) * .34); scene.add(L); }
    };
    for (const f of [.45, .85]) { const H = streetPt(sT + (sd > 0 ? 0 : 12), sd * (4.4 + X - 6.5 * f)); head(H.x, H.y, y + 6.15, true); }
    const C = streetPt(sT + (sd > 0 ? 0 : 12), sd * (4.4 + X - 3.2)); rotBox(.25, .22, .45, mat(0xe8e8e8), C.x, y + 6.5, C.y, face); // camera
    head(Q.x, Q.y, y + 3, false);
  }
}
// strings of little green and white flags slung across the street from pole to pole, as over Sana'a's markets
function bunting(s0, s1, cps, X) {
  const geos = [], col = new THREE.Color(), cs = ['#1f9a4a', '#f4f4f0', '#2f7fd0', '#e0b31a'];
  for (let s = s0 + 8; s < s1 - 6; s += 18) {
    if (Math.abs(s - cps) < 10) continue;
    const A = streetPt(s, -(6 + X)), B = streetPt(s + 6, 6 + X), ya = hAt(A.x, A.y) + 7.5, yb = hAt(B.x, B.y) + 7.5, n = 34;
    for (let k = 1; k < n; k++) { const t = k / n, x = A.x + (B.x - A.x) * t, z = A.y + (B.y - A.y) * t, y = ya + (yb - ya) * t - Math.sin(t * PI) * 1.6;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.22, 0, 0, .22, 0, 0, 0, -.45, 0], 3)); g.computeVertexNormals();
      g.rotateY(Math.atan2(B.x - A.x, B.y - A.y) + PI / 2); g.translate(x, y, z); col.set(cs[k % (s % 36 < 18 ? 2 : 4)]);
      g.setAttribute('color', new THREE.Float32BufferAttribute([col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b], 3)); geos.push(g); }
  }
  if (!geos.length) return;
  const fl = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: NIGHT ? 0x1c2230 : 0xffffff })); fl.userData.dyn = true; scene.add(fl); // kept out of the static merge, which would turn the flags black
}
// the great white mosque on Sana'a's southern skyline: six tall minarets, a big central dome and smaller domes, seen above the city
function bigMosque() {
  const C = streetPt(street.s0 - 40, -(150 + street.wx)), y = hAt(C.x, C.y) - 1, geos = [], white = new THREE.MeshStandardMaterial({ color: 0xded6c6, roughness: .85 });
  const add = (g, x, yy, z) => { g.translate(C.x + x, y + yy, C.y + z); geos.push(g.toNonIndexed ? g.index ? g.toNonIndexed() : g : g); };
  add(new THREE.BoxGeometry(70, 12, 60), 0, 6, 0);
  add(new THREE.CylinderGeometry(12, 12, 6, 24), 0, 15, 0); add(new THREE.SphereGeometry(12, 24, 12, 0, PI * 2, 0, PI / 2), 0, 18, 0);
  for (const [x, z] of [[-22, -18], [22, -18], [-22, 18], [22, 18]]) { add(new THREE.CylinderGeometry(5, 5, 3, 16), x, 13.5, z); add(new THREE.SphereGeometry(5, 16, 8, 0, PI * 2, 0, PI / 2), x, 15, z); }
  for (const [x, z, h] of [[-35, -30, 60], [35, -30, 60], [-35, 30, 60], [35, 30, 60], [-12, -42, 52], [12, -42, 52]]) {
    add(new THREE.CylinderGeometry(1.5, 2, h, 10), x, h / 2, z);
    for (const f of [.55, .8]) add(new THREE.CylinderGeometry(2.7, 2.2, 1.4, 10), x, h * f, z);
    add(new THREE.ConeGeometry(1.6, 6, 10), x, h + 3, z);
  }
  dressHall(C.x, C.y, 70, 60, y, 12, '', 2.1); for (const [x, yy, z, s] of [[0, 30, 0, 3], [-22, 20, -18, 1.4], [22, 20, -18, 1.4], [-22, 20, 18, 1.4], [22, 20, 18, 1.4]]) crescent(C.x + x, y + yy - .2, C.y + z, s);
  const m = new THREE.Mesh(mergeGeometries(geos.map(g => { g.deleteAttribute('uv'); return g; })), white); m.castShadow = true; scene.add(m);
}
// ---- old Sana'a: the souk alleys and the Saila ----
// an old tower-house face: a dark basalt ground storey, then brick storeys with white-framed windows, qamariya fanlights and white friezes
let oldMats = null;
function oldMatsInit() {
  if (oldMats) return;
  const house = (seed) => facadeCanvas(256, 512, (g, w, h) => {
    const base = h * .74; // canvas y grows downward: the ground storey is the bottom quarter
    g.fillStyle = '#7a4a30'; g.fillRect(0, 0, w, base);
    if (!wall(g, w, base, 'brick', [132, 84, 58])) for (let y = 0; y < base; y += 6) for (let x = (y / 6) % 2 * 6; x < w; x += 12) { const v = rnd(-16, 16); g.fillStyle = `rgb(${128 + v | 0},${78 + v | 0},${52 + v | 0})`; g.fillRect(x, y, 11, 5); }
    for (let y = base; y < h; y += 10) for (let x = ((y - base) / 10) % 2 * 9; x < w; x += 18) { const v = rnd(-14, 14); g.fillStyle = `rgb(${84 + v | 0},${78 + v | 0},${72 + v | 0})`; g.fillRect(x + 1, y + 1, 16, 8); }
    g.fillStyle = '#efe9dc'; for (const y of [base - 4, base * .5 - 3, 10]) g.fillRect(0, y, w, 5);                     // white friezes between storeys
    g.fillStyle = 'rgba(239,233,220,.85)'; for (let k = 0; k < 18; k++) g.fillRect(k * 14 + 3, base * .5 + 6, 6, 6);  // a row of white diamonds
    const win = (cx, top, ww, wh) => { g.fillStyle = '#f3eee3'; g.fillRect(cx - ww / 2 - 5, top - 4, ww + 10, wh + 9); g.beginPath(); g.arc(cx, top - 4, ww / 2 + 5, Math.PI, 0); g.fill();
      const cs = ['#d83a2a', '#2f7fd0', '#f0c419', '#2fa05a']; for (let q = 0; q < 4; q++) { g.fillStyle = cs[(q + seed) % 4]; g.beginPath(); g.moveTo(cx, top); g.arc(cx, top, ww / 2 - 1, Math.PI + q * Math.PI / 4, Math.PI + (q + 1) * Math.PI / 4); g.fill(); }
      g.fillStyle = '#2a1a10'; g.fillRect(cx - ww / 2, top + 2, ww, wh - 6); opening(g, cx - ww / 2, top + 2, ww, wh - 6); g.fillStyle = '#c9b48a'; g.fillRect(cx - 1, top + 2, 2, wh - 6); };
    for (const r of [.16, .55]) for (let k = 0; k < 3; k++) win(45 + k * 83, h * r, 26, 46);
    g.fillStyle = '#3a2416'; g.beginPath(); g.moveTo(98, h); g.lineTo(98, h - 70); g.arc(128, h - 70, 30, Math.PI, 0); g.lineTo(158, h); g.fill(); // an arched door in the stone base
  });
  const stone = canvasTexHi(256, 256, (g, w, h) => { // dressed grey basalt for the Saila walls
    g.fillStyle = '#5e5953'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) for (let x = ((y / 22) % 2) * 20; x < w; x += 40) { const v = rnd(-14, 14); g.fillStyle = `rgb(${102 + v | 0},${97 + v | 0},${90 + v | 0})`; g.fillRect(x + 1.5, y + 1.5, 37, 19); }
  });
  const cobble = canvasTex(128, 128, (g, w, h) => { // the alley paving: rough stone setts
    g.fillStyle = '#6e655a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = ((y / 16) % 2) * 10; x < w; x += 20) { const v = rnd(-18, 18); g.fillStyle = `rgb(${172 + v | 0},${150 + v | 0},${122 + v | 0})`; g.fillRect(x + 1, y + 1, 18, 14); }
  });
  stone.wrapS = stone.wrapT = cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping;
  oldMats = { houses: [0, 1, 2].map(i => { const t = house(i); return t.userData.data ? wallMat(t, .95, { glow: .2 }) : new THREE.MeshStandardMaterial({ map: t, roughness: .95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .32 }); }), // lit a little from within: the narrow alley is otherwise in deep shade
    stone: new THREE.MeshStandardMaterial({ map: stone, roughness: .95 }), cobble,
    coping: new THREE.MeshStandardMaterial({ color: 0xcfc8ba, roughness: .9 }), pipe: new THREE.MeshStandardMaterial({ color: 0x8a8a86, roughness: .6, metalness: .3 }) };
}
// a level strip of quads laid along any direction (centre P0, unit direction ux,uz), following the ground
function groundStrip(x0, z0, ux, uz, len, hw, tex, lift, rep) {
  const n = Math.max(2, Math.ceil(len / 1.5)), pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const t = len * i / n; for (let j = 0; j < 3; j++) { const o = (j - 1) * hw, x = x0 + ux * t - uz * o, z = z0 + uz * t + ux * o; pos.push(x, hAt(x, z) + lift, z); uv.push(j / 2, t / rep); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const k = i * 3 + j; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; scene.add(m); return m;
}
const ALLEY_W = 3.8, ALLEY_L = 44;
// find a stretch of the avenue whose side is clear of other buildings and steep ground for the alley to run back into the old town
function pickAlley(s0, s1, cps, flyS, towers, villas, X) {
  const P = new THREE.Vector2();
  for (const f of [.6, .3, .45, .75, .2, .88, .52, .38, .68]) for (const sd of [1, -1]) {
    const s = s0 + (s1 - s0) * f;
    if (Math.abs(s - cps) < 12 || (flyS !== null && Math.abs(s - flyS) < 12) || towers.some(([t, td]) => td === sd && Math.abs(t - s) < 11) || villas.some(([t, td]) => td === sd && Math.abs(t - s) < 18)) continue;
    let ok = true, ymin = 1e9, ymax = -1e9;
    // only the walkway itself must be free: houses already standing beside it simply become its walls
    for (let l = 6.3 + X; l < 6.3 + X + ALLEY_L + 2 && ok; l += 2) for (const o of [-ALLEY_W / 2, 0, ALLEY_W / 2]) {
      streetPt(s + o, sd * l, P); const y = hAt(P.x, P.y); if (o === 0) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
      if (y < seaY + 1 || houses.some(h => !h.shop && Math.abs(h.x - P.x) < h.w / 2 + .4 && Math.abs(h.z - P.y) < h.d / 2 + .4) || solids.some(q => P.x > q.x0 - .4 && P.x < q.x1 + .4 && P.y > q.z0 - .4 && P.y < q.z1 + .4)) { ok = false; break; }
    }
    if (ok && ymax - ymin < 5) return { s, sd };
  }
  return null;
}
// the alley: stone setts with raised kerbs, tall tower-houses close on both sides, washing on lines overhead,
// coloured tarps and stalls of the souk near its mouth, a water pipe along one wall
function soukAlley(al, X) {
  oldMatsInit();
  const a = street.ang, { s, sd } = al, l0 = 6.3 + X - 1, P = new THREE.Vector2(), Q = new THREE.Vector2();
  streetPt(s, sd * l0, P); streetPt(s, sd * (l0 + 1), Q); const ux = Q.x - P.x, uz = Q.y - P.y;
  groundStrip(P.x, P.y, ux, uz, ALLEY_L + 1, ALLEY_W / 2, oldMats.cobble, .16, 2.5).material.emissive = new THREE.Color(0x2a241c);
  // tower-houses on both sides, each its own height, with collision over the footprint
  for (const side of [-1, 1]) {
    let l = l0 + 1.35; // a little behind the shop fronts, so the two walls never share a plane and flicker
    while (l < l0 + ALLEY_L) {
      const len = rnd(6, 9), H = rnd(11, 19), D = 7, C = streetPt(s + side * (ALLEY_W / 2 + D / 2), sd * (l + len / 2));
      const y0 = Math.min(hAt(C.x, C.y), hAt(...streetPt(s + side * ALLEY_W / 2, sd * l).toArray()), hAt(...streetPt(s + side * ALLEY_W / 2, sd * (l + len)).toArray())) - .5;
      if (!houses.some(h => !h.shop && Math.abs(h.x - C.x) < h.w / 2 + 3 && Math.abs(h.z - C.y) < h.d / 2 + 3) && !underFly(C.x, C.y, Math.hypot(len, D) / 2)) {
        texBox(len, H, D, oldMats.houses[(Math.random() * 3) | 0], roofMat, C.x, y0 + H / 2, C.y, len, H).rotation.y = a;
        rotBox(len + .3, .3, D + .3, whiteMat, C.x, y0 + H + .15, C.y, a);
        for (let u = -len / 2 + .9; u <= len / 2 - .8; u += 1.8) for (let v = -D / 2 + .9; v <= D / 2 - .8; v += 1.8) { const R = streetPt(s + side * (ALLEY_W / 2 + D / 2) + v, sd * (l + len / 2 + u)); addSolid(R.x, R.y, 1, 1, y0, y0 + H + .3); }
      }
      l += len + .1;
    }
    // raised stone kerb along the foot of each wall
    for (let l2 = l0 + 1; l2 < l0 + ALLEY_L; l2 += 4) { const K = streetPt(s + side * (ALLEY_W / 2 - .2), sd * (l2 + 2)); rotBox(4, .32, .4, oldMats.coping, K.x, hAt(K.x, K.y) + .3, K.y, a); }
  }
  // a grey water pipe running along one wall
  for (let l2 = l0 + 2; l2 < l0 + ALLEY_L; l2 += 4) { const K = streetPt(s - (ALLEY_W / 2 - .55), sd * (l2 + 2)); const pp = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 4, 8), oldMats.pipe); pp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ux, 0, uz).normalize()); pp.position.set(K.x, hAt(K.x, K.y) + .55, K.y); scene.add(pp); }
  // washing on lines across the alley, tarps over the souk stretch, stalls along the walls
  const cloth = [0xc8372d, 0x1f6fb2, 0xe9e4d8, 0x2f8a4c, 0xe2a21c, 0x5b2a86, 0x1a1a1a, 0xd85b9a], geos = [];
  const put = (g, x, y, z, ry, col) => { g.rotateY(ry); g.translate(x, y, z); const c = new THREE.Color(col), n = g.attributes.position.count, cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(cc, i * 3); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.deleteAttribute('uv'); geos.push(g.index ? g.toNonIndexed() : g); };
  for (let l2 = l0 + 14; l2 < l0 + ALLEY_L - 3; l2 += rnd(5, 8)) {
    const y = hAt(...streetPt(s, sd * l2).toArray()) + rnd(3.6, 5);
    const A = streetPt(s - ALLEY_W / 2, sd * l2), B = streetPt(s + ALLEY_W / 2, sd * l2);
    put(new THREE.BoxGeometry(ALLEY_W, .02, .02), (A.x + B.x) / 2, y, (A.y + B.y) / 2, a + PI / 2, 0x333333);
    for (let k = 0; k < 4; k++) { const t = -.4 + k * .27 + rnd(-.05, .05), W = streetPt(s + t * ALLEY_W, sd * l2); const big = Math.random() < .4; put(new THREE.BoxGeometry(big ? .7 : .45, big ? 1.1 : .7, .03), W.x, y - (big ? .55 : .35), W.y, a + PI / 2, cloth[(Math.random() * cloth.length) | 0]); }
  }
  for (let l2 = l0 + 1.5; l2 < l0 + 14; l2 += 3.2) { // tarps slung over the souk end
    const T = streetPt(s, sd * l2), y = hAt(T.x, T.y) + 3.4, tp = new THREE.BoxGeometry(ALLEY_W + .4, .03, 3);
    tp.rotateZ(rnd(-.12, .12)); put(tp, T.x, y, T.y, a + PI / 2, [0x5a7a98, 0xc9bc98, 0xa8564a, 0x6a8a5c, 0xb8ab88][(Math.random() * 5) | 0]); // sun-faded canvas
    for (const side of [-1, 1]) { const K = streetPt(s + side * (ALLEY_W / 2 - .45), sd * l2); const y0 = hAt(K.x, K.y);
      if (Math.random() < .7) { put(new THREE.BoxGeometry(.7, .8, 1.3), K.x, y0 + .4, K.y, a, 0x6b4a2e); for (let k = 0; k < 3; k++) put(new THREE.BoxGeometry(.25, .2, .3), K.x + rnd(-.25, .25), y0 + .92, K.y + rnd(-.4, .4), a, [0xd8452b, 0xf0a51c, 0x6aa63a, 0xe9d24a, 0x8a5a2a][(Math.random() * 5) | 0]); }
      else for (let k = 0; k < 3; k++) put(new THREE.BoxGeometry(.5, .9, .03), K.x, y0 + 1.6 + k * .02, K.y + (k - 1) * .45, a, cloth[(Math.random() * cloth.length) | 0]); }
  }
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, emissive: 0x3a332a })); m.castShadow = true; m.userData.dyn = true; scene.add(m); // kept out of the level-wide merge, which drops vertex colours
}
// the Saila: the approach road into Sana'a runs sunken between leaning walls of dressed basalt with a pale coping,
// paved in stone, with traffic cones down the middle
function saila(s0, cps) {
  oldMatsInit();
  const a = street.ang; let sa = Math.max(8, s0 - 72), sb = s0 - 12;
  if (sb - sa < 30) { sa = street.s1 + 10; sb = Math.min(street.L - 16, sa + 70); } // a short approach: the Saila runs on into the old town instead
  if (sb - sa < 20) return; street.saila = [sa, sb];
  const P = new THREE.Vector2(), cone = new THREE.MeshStandardMaterial({ color: 0xf06a1a, roughness: .6 }), band = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: .6 });
  laySurface(sa, sb, 4.6, oldMats.cobble, .18, 3);
  for (let s = sa; s < sb; s += 6) {
    if (Math.abs(s + 3 - cps) < 12) continue;
    for (const sd of [-1, 1]) {
      streetPt(s + 3, sd * 5.4, P); const y = hAt(P.x, P.y) - .3, H = 4.2;
      const w = texBox(.9, H, 6.05, oldMats.stone, oldMats.coping, P.x, y + H / 2, P.y, 3, 3); w.rotation.set(0, a, 0); w.rotateZ(-sd * .16); // the wall leans back from the roadway
      streetPt(s + 3, sd * 5.4 + sd * .7, P); rotBox(1.5, .3, 6.05, oldMats.coping, P.x, y + H + .1, P.y, a);
      for (let k = 0; k < 3; k++) { streetPt(s + 1 + k * 2, sd * 5.5, P); addSolid(P.x, P.y, .9, .9, y, y + H); }
    }
    streetPt(s + 3, 0, P); const yc = hAt(P.x, P.y) + .18;
    const c = new THREE.Mesh(new THREE.ConeGeometry(.2, .7, 10), cone); c.position.set(P.x, yc + .35, P.y); c.castShadow = true; scene.add(c);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .1, 10), band); b.position.set(P.x, yc + .42, P.y); scene.add(b);
  }
}
// the checkpoint sits at LV.cp along the road
// ---- the round tower-house (nawba) of Sana'a and the highlands: a tapering rammed-earth drum, a brick top storey with
// white-framed arched windows and coloured fanlights, a white band, and a parapet of stepped merlons with horned corners ----
let towerMats = null;
function towerMatsInit() {
  if (towerMats) return;
  const mud = facadeCanvas(512, 256, (g, w, h) => { // zabur courses: the rammed earth laid in rough horizontal layers, dotted with small white-framed windows
    g.fillStyle = '#9c7d62'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = rnd(-22, 22); g.fillStyle = `rgba(${150 + v | 0},${120 + v | 0},${92 + v | 0},.6)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 14), rnd(2, 6)); }
    wall(g, w, h, 'gravel', [156, 124, 96]); // rammed earth
    for (let y = 0; y < h; y += 21) { g.fillStyle = 'rgba(70,50,35,.22)'; g.fillRect(0, y + rnd(-1, 1), w, 2); g.fillStyle = 'rgba(255,235,210,.12)'; g.fillRect(0, y + 3, w, 1.5); }
    wall(g, w, h, 'gravel');
    for (const [x, y, ww, hh] of [[60, 70, 22, 30], [250, 150, 26, 34], [420, 60, 18, 24], [150, 190, 16, 20], [350, 205, 14, 18]]) {
      g.fillStyle = '#f2ede2'; g.fillRect(x - 6, y - 6, ww + 12, hh + 12); g.beginPath(); g.arc(x + ww / 2, y - 6, ww / 2 + 6, Math.PI, 0); g.fill();
      g.fillStyle = '#2a1d14'; g.fillRect(x, y, ww, hh); opening(g, x, y, ww, hh); g.fillStyle = '#d9cbb0'; g.beginPath(); g.arc(x + ww / 2, y, ww / 2, Math.PI, 0); g.fill();
    }
  });
  const brick = facadeCanvas(512, 128, (g, w, h) => { // the fired-brick top storey with arched qamariya windows
    g.fillStyle = '#8a5236'; g.fillRect(0, 0, w, h);
    if (!wall(g, w, h, 'brick', [146, 92, 66])) for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 * 7; x < w; x += 14) { const v = rnd(-18, 18); g.fillStyle = `rgb(${146 + v | 0},${88 + v | 0},${60 + v | 0})`; g.fillRect(x, y, 13, 6); }
    for (let k = 0; k < 6; k++) { const cx = 42 + k * 86, top = 44, ww = 30, wh = 46;
      g.fillStyle = '#f4f1ea'; g.fillRect(cx - ww / 2 - 6, top - 4, ww + 12, wh + 10); g.beginPath(); g.arc(cx, top - 4, ww / 2 + 6, Math.PI, 0); g.fill();
      const cs = ['#d83a2a', '#2f7fd0', '#f0c419', '#2fa05a']; for (let q = 0; q < 4; q++) { g.fillStyle = cs[q]; g.beginPath(); g.moveTo(cx, top); g.arc(cx, top, ww / 2 - 2, Math.PI + q * Math.PI / 4, Math.PI + (q + 1) * Math.PI / 4); g.fill(); }
      g.fillStyle = '#3a2414'; g.fillRect(cx - ww / 2, top + 2, ww, wh - 6); opening(g, cx - ww / 2, top + 2, ww, wh - 6); g.fillStyle = '#cfc3a8'; for (let r = 0; r < 3; r++) g.fillRect(cx - ww / 2, top + 4 + r * 13, ww, 2); g.fillRect(cx - 1, top + 2, 2, wh - 6); }
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, 5); // the white frieze along the top
  });
  mud.wrapS = brick.wrapS = THREE.RepeatWrapping;
  towerMats = { mud: mud.userData.data ? wallMat(mud, 1, { cyl: [12.5, 14], ns: 1.6 }) : new THREE.MeshStandardMaterial({ map: mud, roughness: 1 }), brick: brick.userData.data ? wallMat(brick, .95, { cyl: [15.5, 3.4] }) : new THREE.MeshStandardMaterial({ map: brick, roughness: .95 }), white: new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: .9 }), roof: new THREE.MeshStandardMaterial({ color: 0x8a5236, roughness: 1 }) };
}
function mudTower(x, z, H) {
  towerMatsInit();
  const y0 = hAt(x, z) - .6, R = rnd(3.6, 4.4), T = towerMats, add = (geo, m, y, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = rx; o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const drum = new THREE.CylinderGeometry(R * .86, R, H, 28, 1, true); drum.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 2; });
  add(drum, T.mud, y0 + H / 2, rnd(0, 6.3));
  add(new THREE.CylinderGeometry(R * .9, R * .86, .35, 28), T.white, y0 + H + .17);                       // the white band
  const top = new THREE.CylinderGeometry(R * .93, R * .9, 3.4, 28, 1, true); top.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 1.5; });
  add(top, T.brick, y0 + H + 2.05, rnd(0, 6.3));
  add(new THREE.CylinderGeometry(R * .93, R * .93, .2, 28), T.roof, y0 + H + 3.75);                       // the roof slab
  const py = y0 + H + 3.85, n = 28;
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = R * .9; // stepped merlons in white plaster
    const m = new THREE.Mesh(new THREE.BoxGeometry(.4, k % 2 ? .45 : .7, .22), T.white); m.position.set(x + Math.cos(a) * r, py + (k % 2 ? .22 : .35), z + Math.sin(a) * r); m.rotation.y = -a; scene.add(m); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4, r = R * .9; // the horned corner finials
    const c = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.3, 4), T.brick); c.position.set(x + Math.cos(a) * r, py + .9, z + Math.sin(a) * r); c.castShadow = true; scene.add(c); }
  // a small timber-and-plaster mashrabiya box hanging off the top storey, and a downpipe
  const a = rnd(0, 6.3), bx = x + Math.cos(a) * (R * .93 + .35), bz = z + Math.sin(a) * (R * .93 + .35);
  const mb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, .7), T.white); mb.position.set(bx, y0 + H + 1.6, bz); mb.rotation.y = -a + Math.PI / 2; mb.castShadow = true; scene.add(mb);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, H, 6), T.white); pipe.position.set(x + Math.cos(a + .6) * (R * .93 + .05), y0 + H / 2 + .5, z + Math.sin(a + .6) * (R * .93 + .05)); scene.add(pipe);
  if (PH) { // soft shade where the drum meets the ground
    const rg = new THREE.RingGeometry(R * .97, R + 2.6, 32, 4).rotateX(-PI / 2), p = rg.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const d = (Math.hypot(p.getX(i), p.getZ(i)) - R * .97) / (R * .03 + 2.6); c[i * 4 + 3] = .95 * Math.max(0, 1 - d); p.setY(i, hAt(x + p.getX(i), z + p.getZ(i)) + .17); }
    rg.setAttribute('color', new THREE.BufferAttribute(c, 4));
    const s = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); s.position.set(x, 0, z); s.renderOrder = 1; s.userData.dyn = true; scene.add(s);
  }
  addSolid(x, z, R * .8, R * .8, y0, y0 + H + 4.5);
}
// is a footprint of radius r centred on (x, z) under the overpass deck (with a metre's clearance)?
function underFly(x, z, r) {
  const f = street.fly; if (!f) return false;
  const ox = x - f.x, oz = z - f.z;
  return Math.abs(ox * f.vx + oz * f.vz) < f.L / 2 + r * .7 && Math.abs(ox * f.ux + oz * f.uz) < f.W / 2 + 1 + r * .7;
}
// formwork joints, rain streaks and stains on bare concrete
let concT = null;
const concreteTex = () => concT || (concT = canvasTexHi(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { const x = rnd(0, w), y = rnd(0, h * .5), l = rnd(40, 180), gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(60,48,36,${rnd(.08, .25)})`); gr.addColorStop(1, 'rgba(60,48,36,0)'); g.fillStyle = gr; g.fillRect(x, y, rnd(2, 12), l); }
  g.fillStyle = 'rgba(50,42,34,.4)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 64, w, 1.2);
  const gr = g.createLinearGradient(0, h * .8, 0, h); gr.addColorStop(0, 'rgba(120,88,55,0)'); gr.addColorStop(1, 'rgba(120,88,55,.5)'); g.fillStyle = gr; g.fillRect(0, h * .8, w, h * .2);
}));
// the ragged edge of the avenue: a strip of gravelly dust fading into the bare ground, with stones and dry weeds (three draw calls)
function roadside(s0, s1, X) {
  let q = 77; const R = (a = 0, b = 1) => { q = (q * 16807) % 2147483647; return a + (b - a) * q / 2147483647; }; // own random numbers, so the rest of the street is laid out as before
  const lat = [5.95, 6.7, 8.6, 11.5], al = [1, .95, .7, 0], pos = [], col = [], uv = [], idx = [], P = new THREE.Vector2(), n = Math.ceil((s1 - s0 + 12) / 1.5);
  for (const sd of [-1, 1]) { const b = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j < 4; j++) { const s = s0 - 6 + i * 1.5; streetPt(s, sd * (lat[j] + X + (j ? R(-.5, .5) : 0)), P); pos.push(P.x, hAt(P.x, P.y) + .11 - j * .02, P.y); uv.push(0, 0);
      const e = Math.min(1, i / 3, (n - i) / 3), v = R(.86, 1.08); col.push(v, v, v, al[j] * e * (j === 2 ? R(.4, 1) : 1)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const k = b + i * 4 + j; sd > 0 ? idx.push(k, k + 1, k + 4, k + 1, k + 5, k + 4) : idx.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(5) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, photoMat(new THREE.MeshStandardMaterial({ color: 0xa5835f, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'gravel', { ns: 1.6 }));
  m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
  const put = (im, i, x, z, y, k, ky, rx) => { E.set(R(-rx, rx), R(0, 6.3), R(-rx, rx)); im.setMatrixAt(i, M.compose(V.set(x, hAt(x, z) + y, z), Q.setFromEuler(E), S.set(k, ky, k * R(.7, 1.1)))); };
  const at = () => { const sd = R() < .5 ? -1 : 1, near = R() < .45; return streetPt(R(s0 - 5, s1 + 4), sd * (X + (near ? R(6.05, 6.5) : R(6.5, 11))), P); };
  const st = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 420);
  for (let i = 0; i < 420; i++) { const p = at(), k = R() < .08 ? R(.09, .2) : R(.02, .07); put(st, i, p.x, p.y, .1, k, k * R(.5, .8), .4); st.setColorAt(i, C.setHSL(.08, R(.08, .25), R(.14, .3))); }
  const blades = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = w / 2 + rnd(-22, 22), l = rnd(35, 118), b = rnd(-42, 42); g.strokeStyle = `hsl(${rnd(44, 74)},${rnd(22, 40)}%,${rnd(30, 58)}%)`; g.lineWidth = rnd(1.2, 3); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + b * .2, h - l * .6, x + b, h - l); g.stroke(); } });
  const wg = mergeGeometries([0, 1, 2].map(k => { const c = new THREE.PlaneGeometry(1, 1); c.translate(0, .48, 0); c.rotateY(k * PI / 3); c.attributes.normal.array.forEach((v, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; }); return c; }));
  const we = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ map: blades, alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }), 170);
  for (let i = 0; i < 170; i++) { const p = at(), k = R(.22, .6); put(we, i, p.x, p.y, .06, k, k * R(.6, 1.1), .1); }
  st.receiveShadow = we.receiveShadow = true; scene.add(st, we);
}
// an overpass like Sana'a's: a long concrete deck on square piers, yellow-and-black kerbs, steel railings, lamps and a few cars
function buildFlyover(sB) {
  { const F = streetPt(sB, 0); for (let i = street.medTrees.length - 1; i >= 0; i--) if (Math.hypot(street.medTrees[i][0] - F.x, street.medTrees[i][1] - F.y) < 4) street.medTrees.splice(i, 1); }
  const C = streetPt(sB, 0), F = streetPt(sB + 1, 0), dx = F.x - C.x, dz = F.y - C.y, n = Math.hypot(dx, dz), ux = dx / n, uz = dz / n; // along the street
  const vx = uz, vz = -ux, yaw = Math.atan2(vx, vz); // across the street: the deck's axis
  const g0 = hAt(C.x, C.y), top = g0 + 7.2, L = 90 + street.wx * 2, W = 12, X = street.wx;
  const cs = c => photoMat(new THREE.MeshStandardMaterial({ map: concreteTex(), color: c, roughness: .92 }), 'plaster', { ns: 1.6, amt: 1.3 });
  const conc = PH ? cs(0xb9b4aa) : new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: .9 }), concD = PH ? cs(0x8f8a82) : new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: .95 });
  const asph = photoMat(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: .95 }), 'asphalt'), curbM = new THREE.MeshStandardMaterial({ map: curbTex, roughness: .8 });
  const at = (a, b) => [C.x + vx * a + ux * b, C.y + vz * a + uz * b];
  const B = (w, h, d, m, a, b, y) => { const [x, z] = at(a, b); const o = box(w, h, d, m, x, y, z); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; return o; };
  street.fly = { x: C.x, z: C.y, ux, uz, vx, vz, L, W, top };
  // no house may stand in the overpass's path: any whose footprint reaches under the deck is taken away before the town is merged
  houses.forEach((h, i) => {
    if (h.shop || h.dead) return;
    const ox = h.x - C.x, oz = h.z - C.y, a = ox * vx + oz * vz, b = ox * ux + oz * uz, r = Math.hypot(h.w, h.d) / 2;
    if (Math.abs(a) > L / 2 + r * .7 || Math.abs(b) > W / 2 + 1 + r * .7) return;
    for (let k = scene.children.length - 1; k >= 0; k--) if (scene.children[k].userData.hid === i) scene.remove(scene.children[k]);
    const si = solids.indexOf(h.solid); if (si >= 0) solids.splice(si, 1);
    for (let k = h.cr[0]; k < h.cr[1]; k++) if (crenels[k]) crenels[k][1] = -1e4;
    h.dead = h.gone = true; h.ruin = 0; h.top = h.top0 = h.y0 - 50; h.w = h.d = 0;
  });
  B(W, 1.1, L, conc, 0, 0, top - .55);                  // the deck slab
  B(W + .6, .5, L, concD, 0, 0, top - 1.25);             // the darker beam under it
  B(W - 1, .05, L, asph, 0, 0, top + .03);
  for (const sd of [-1, 1]) {
    B(.5, .75, L, curbM, 0, sd * (W / 2 - .25), top + .37); // painted kerb walls
    B(.08, .08, L, mat(0x9aa0a6), 0, sd * (W / 2 - .25), top + 1.25); // the steel rail
    for (let a = -L / 2 + 2; a < L / 2; a += 3) B(.06, .5, .06, mat(0x9aa0a6), a, sd * (W / 2 - .25), top + .98);
  }
  B(.4, .5, L, curbM, 0, 0, top + .27);                  // the low centre divider
  // piers on the pavements and beyond the shops, none in the carriageway
  for (const a of [-6.3 - X, 6.3 + X, -24 - X, 24 + X, -40 - X, 40 + X].concat(X ? [0] : [])) {
    const [x, z] = at(a, 0), gy = hAt(x, z);
    const p = box(1.3, top - 1.5 - gy, 2.4, conc, x, (top - 1.5 + gy) / 2, z); p.rotation.y = yaw; p.castShadow = true;
    B(1.8, .6, W - 1, concD, a, 0, top - 1.75);
    addSolid(x, z, .9, .9, gy - 1, top - 1.5);
  }
  // lamps along the deck and a couple of cars crossing it
  const poleM = mat(0x8d9399);
  for (let a = -L / 2 + 8; a < L / 2; a += 16) { const [x, z] = at(a, 0); const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 6, 6), poleM); p.position.set(x, top + 3, z); scene.add(p);
    for (const sd of [-1, 1]) B(.08, .08, 1.6, poleM, a, sd * .8, top + 5.95), B(.3, .1, .5, mat(0xfff3d6), a, sd * 1.5, top + 5.9); }
  const cars = ['lc', 'shas', 'sedan'];
  for (let i = 0; i < 3; i++) { const a = rnd(-L / 2 + 8, L / 2 - 8), sd = i % 2 ? 1 : -1, [x, z] = at(a, sd * 2.8);
    const R = later.realCar && later.realCar(cars[i], [0xf4f4f2, 0xdccba6, 0x2d4a7a][i]); if (!R) continue;
    const g = new THREE.Group(); g.add(R.hi); g.position.set(x, top + .06, z); g.rotation.y = yaw + (sd > 0 ? Math.PI : 0); scene.add(g); }
  // a billboard on the deck's side, facing the avenue
    const bm = new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#0f5e9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 64px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('صنعاء ترحب بكم', w / 2, 100, w - 30); }) });
  for (const sd of [-1, 1]) { const [px, pz] = at(-14 - X, sd * (W / 2 + .05)); const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), bm); f.position.set(px, top - .8, pz); f.rotation.y = yaw + (sd > 0 ? 0 : Math.PI) + Math.PI / 2; scene.add(f); }
}
// how far the paving lies above the bare ground at a point: asphalt, cobbles and sidewalks are laid on top of the terrain
const LIFTS = [];
function groundLift(x, z) {
  if (!LIFTS.length || !street.L) return 0;
  const s = streetS(x, z), dx = (roadB.x - roadA.x) / street.L, dz = (roadB.y - roadA.y) / street.L, lat = (x - roadA.x) * dz - (z - roadA.y) * dx; let h = 0;
  for (const [a, b, lo, hi, y] of LIFTS) if (s > a && s < b && lat > lo && lat < hi && y > h) h = y;
  return h;
}
function checkpointS() { return (LV.cp || .4) * street.L; }
// a road surface (asphalt) draped on the terrain from s=a to s=b
function laySurface(sa, sb, hw, tex, lift, rep, off = 0) {
  LIFTS.push([sa, sb, off - hw, off + hw, lift]);
  const n = Math.max(2, Math.ceil((sb - sa) / 2)), cols = [-hw, -hw / 2, 0, hw / 2, hw].map(c => c + off), P = new THREE.Vector2();
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(sa, sb, i / n);
    for (let j = 0; j < cols.length; j++) { streetPt(s, cols[j], P); pos.push(P.x, hAt(P.x, P.y) + lift, P.y); uv.push(j / (cols.length - 1), s / rep); }
  }
  const C = cols.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < C - 1; j++) { const k = i * C + j; idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, PH && (tex === asphaltTex || tex === bareT) ? roadMat(tex) : new THREE.MeshStandardMaterial({ map: tex, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; scene.add(m); return m;
}
let bareT = null; const roadM = new Map();
const bareTex = () => bareT || (bareT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#77736d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(170,142,104,${rnd(.03, .12)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(4, 14), 0, 7); g.fill(); } }));
const roadMat = tex => roadM.get(tex) || roadM.set(tex, photoMat(new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(1.3, 1.27, 1.22), roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'asphalt', { ang: -street.ang, ns: 1.2 })).get(tex);
// ---- city blocks like today's Sana'a, Taiz and Aden: every building its own style ----
// one texture tile = two storeys (7 m) by two bays (7 m)
function cityFacade(st) {
  return facadeCanvas(256, 256, (g, w, h) => {
    const C = st.base;
    if (st.kind === 'glass') { // blue mirror glass with white mullions and spandrel bands
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, st.g1); gr.addColorStop(.5, st.g2); gr.addColorStop(1, st.g1);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 6; i++) g.fillRect(rnd(0, w), 0, rnd(6, 30), h);
      g.fillStyle = st.frame; for (let f = 0; f < 2; f++) { g.fillRect(0, f * 128, w, 12); g.fillRect(0, f * 128 + 120, w, 8); }
      for (let x = 0; x <= w; x += 32) g.fillRect(x - 2, 0, 4, h);
      return;
    }
    if (st.kind === 'white') { // cream cut stone in big blocks, carved relief panels, a moulded cornice on every floor, arched windows with grilles
      g.fillStyle = st.bg || '#ece5d6'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) { const v = rnd(-10, 8); g.fillStyle = `rgba(${200 + v | 0},${190 + v | 0},${170 + v | 0},.25)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 3)); }
      g.fillStyle = 'rgba(150,135,110,.45)'; for (let y = 0; y < h; y += 16) { g.fillRect(0, y, w, 1); for (let x = (y / 16 % 2) * 24; x < w; x += 48) g.fillRect(x, y, 1, 16); }
      wall(g, w, h, 'plaster');
      const cols = st.cols || 2;
      for (let f = 0; f < 2; f++) { const fy = f * 128;
        g.fillStyle = '#f6f2ea'; g.fillRect(0, fy, w, 10); g.fillStyle = 'rgba(110,95,70,.35)'; g.fillRect(0, fy + 10, w, 3); g.fillRect(0, fy + 2, w, 1);
        if (st.dia) for (let x = 6; x < w; x += 16) { g.fillStyle = st.dia; g.beginPath(); g.moveTo(x, fy + 1); g.lineTo(x + 4, fy + 5); g.lineTo(x, fy + 9); g.lineTo(x - 4, fy + 5); g.fill(); }
        for (let b = 0; b < cols; b++) { const cx = (b + .5) * w / cols, ww = st.ww || 44, wh = st.wh || 58, top = fy + 40;
          // carved panel above the window: a stippled arabesque
          g.fillStyle = '#f7f3ec'; g.fillRect(cx - ww / 2 - 4, top - 30, ww + 8, 16); g.strokeStyle = 'rgba(140,120,90,.55)'; g.lineWidth = 1.2;
          for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx - ww / 2 + 6 + k * (ww - 4) / 3, top - 22, 5, 0, PI * 2); g.stroke(); }
          // the moulded surround and arch
          g.fillStyle = '#f9f6f0'; g.fillRect(cx - ww / 2 - 6, top - 2, ww + 12, wh + 6); g.beginPath(); g.arc(cx, top - 2, ww / 2 + 6, PI, 0); g.fill();
          g.fillStyle = st.frame || '#20262c'; g.beginPath(); g.arc(cx, top, ww / 2, PI, 0); g.fill(); g.fillRect(cx - ww / 2, top, ww, wh); opening(g, cx - ww / 2, top, ww, wh, true);
          g.fillStyle = st.pane || '#1f4f86'; g.beginPath(); g.arc(cx, top, ww / 2 - 3, PI, 0); g.fill(); g.fillRect(cx - ww / 2 + 3, top, ww - 6, wh - 3);
          g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(cx - ww / 2 + 3, top, (ww - 6) / 2, wh - 3);
          g.strokeStyle = st.frame || '#20262c'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, top - ww / 2); g.lineTo(cx, top + wh); for (let k = 1; k < 3; k++) { g.moveTo(cx - ww / 2, top + k * wh / 3); g.lineTo(cx + ww / 2, top + k * wh / 3); } g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, top, ww / 2 - 7, PI, 0); g.stroke();
          // the sill with a little balustrade
          g.fillStyle = '#f6f2ea'; g.fillRect(cx - ww / 2 - 9, top + wh + 3, ww + 18, 7); g.fillStyle = 'rgba(120,105,80,.4)'; for (let k = 0; k < 7; k++) g.fillRect(cx - ww / 2 - 5 + k * (ww + 10) / 6, top + wh + 10, 3, 6);
          // carved panel below
          g.strokeStyle = 'rgba(140,120,90,.45)'; g.strokeRect(cx - ww / 2, top + wh + 16, ww, 12); g.beginPath(); g.moveTo(cx - ww / 2, top + wh + 22); for (let k = 0; k <= 8; k++) g.lineTo(cx - ww / 2 + k * ww / 8, top + wh + (k % 2 ? 17 : 27)); g.stroke();
        }
        // a stone pilaster between the bays
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(w / 2 - 5, fy + 13, 10, 115); g.fillStyle = 'rgba(120,105,80,.25)'; g.fillRect(w / 2 + 5, fy + 13, 2, 115);
      }
      return;
    }
    if (st.kind === 'stone') stoneFill(g, w, h, C, st.bh || 10, st.mor || '#cfc4b2'); else plasterFill(g, w, h, C, true);
    for (let f = 0; f < 2; f++) {
      const fy = f * 128;
      if (st.band) { g.fillStyle = st.band; g.fillRect(0, fy, w, 9); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, fy + 9, w, 3); }
      const cols = st.cols || 2;
      for (let b = 0; b < cols; b++) {
        const cx = (b + .5) * w / cols, ww = st.ww || 40, wh = st.wh || 52, top = fy + (st.wy || 42);
        if (st.trim) { g.fillStyle = st.trim; g.fillRect(cx - ww / 2 - 6, top - 6, ww + 12, wh + 12);
          if (st.arch) { g.beginPath(); g.arc(cx, top - 6, ww / 2 + 6, PI, 0); g.fill(); } }
        if (st.arch) { // the Yemeni arched window with a coloured qamariya fanlight above
          g.fillStyle = st.qam || '#f2efe6'; g.beginPath(); g.arc(cx, top, ww / 2, PI, 0); g.fill();
          if (st.qam) { const cs = ['#d83a2a', '#2f7fd0', '#f0c419', '#2fa05a']; for (let k = 0; k < 4; k++) { g.fillStyle = cs[k]; g.beginPath(); g.moveTo(cx, top); g.arc(cx, top, ww / 2 - 4, PI + k * PI / 4, PI + (k + 1) * PI / 4); g.fill(); } }
        }
        g.fillStyle = st.frame || '#5a3a22'; g.fillRect(cx - ww / 2, top, ww, wh); opening(g, cx - ww / 2, top, ww, wh, !!st.arch);
        g.fillStyle = st.pane || '#1c2228'; g.fillRect(cx - ww / 2 + 3, top + 3, ww - 6, wh - 6);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(cx - ww / 2 + 3, top + 3, (ww - 6) / 2, wh - 6);
        g.fillStyle = st.frame || '#5a3a22'; g.fillRect(cx - 1.5, top, 3, wh);
        if (st.sill) { g.fillStyle = st.sill; g.fillRect(cx - ww / 2 - 8, top + wh + 2, ww + 16, 6); }
        if (st.balcony && b === 0) { g.fillStyle = st.balcony; g.fillRect(cx - ww / 2 - 10, top + wh - 4, ww + 20, 14); g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 0; k < 8; k++) g.fillRect(cx - ww / 2 - 8 + k * (ww + 16) / 7, top + wh - 18, 2, 14); }
      }
    }
  });
}
const CITY_STYLES = [
  { kind: 'stone', base: [150, 92, 62], mor: '#e9dfcc', bh: 9, arch: true, trim: '#f4f1ea', qam: true, frame: '#3a2a1c', band: '#f4f1ea', ww: 34, wh: 50, wy: 48 }, // Sana'a brown stone, white-trimmed arches
  { kind: 'stone', base: [205, 178, 138], mor: '#d9ccb4', bh: 12, frame: '#4a4a4a', pane: '#2a3a48', sill: '#efe8da', band: '#e8dfcc', ww: 46, wh: 54 }, // beige limestone flats
  { kind: 'plaster', base: [226, 212, 182], arch: true, trim: '#8a5a36', frame: '#6a4a2c', pane: '#24303a', band: '#b08a62', ww: 30, wh: 60, wy: 40 }, // cream with tall brown arches
  { kind: 'plaster', base: [186, 184, 178], frame: '#2c2c2c', pane: '#2c5a5a', sill: '#d8d6d0', balcony: '#9a9890', ww: 48, wh: 50 }, // grey concrete block, green glass
  { kind: 'plaster', base: [238, 236, 230], frame: '#d0d4d8', pane: '#2a6fb0', band: '#2a6fb0', ww: 52, wh: 56 }, // white with blue glazing
  { kind: 'stone', base: [176, 130, 96], mor: '#d8cdb8', bh: 11, arch: true, trim: '#e8e0cc', frame: '#2f2f2f', pane: '#30404c', ww: 40, wh: 48, balcony: '#e8e0cc' }, // tan stone with balconies
  { kind: 'plaster', base: [214, 160, 110], frame: '#f2efe6', pane: '#203040', sill: '#f2efe6', band: '#f2efe6', ww: 42, wh: 50 }, // apricot plaster
  // the new white cut-stone buildings of Sana'a, Taiz, Amran and Hodeidah
  { kind: 'white', frame: '#1c2026', pane: '#1f4f86', ww: 44, wh: 58, white: true }, // blue glass
  { kind: 'white', frame: '#2a2018', pane: '#3a2c20', ww: 42, wh: 60, dia: '#b0302a', white: true }, // dark wood glass, red diamonds on the cornice
  { kind: 'white', bg: '#e6dccb', frame: '#1c2026', pane: '#2d5f6e', ww: 46, wh: 56, white: true }, // warmer stone, teal glass
];
// how often each street style appears: Sana'a brown stone and tan stone first, white-with-blue-glass hardly at all
const STYLE_W = [5, 3, 2, 2, .3, 4, 2, 0, 0, 0];
const pickW = w => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return 0; };
const WHITE_ST = CITY_STYLES.map((st, i) => st.white ? i : -1).filter(i => i >= 0);
const whiteCity = () => ['sanaa', 'taiz', 'amran', 'hodeidah', 'aden', 'dhamar'].includes(LV.id);
let cityMats = null, glassMats = null, parM = null, villaMats = null;
function parapetMat() {
  return parM || (parM = new THREE.MeshStandardMaterial({ roughness: .85, map: canvasTex(128, 32, (g, w, h) => {
    g.fillStyle = '#f2ede2'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,105,80,.4)'; g.fillRect(0, h - 4, w, 2);
    for (let x = 8; x < w; x += 16) { g.fillStyle = '#c0453a'; g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 6, 15); g.lineTo(x, 24); g.lineTo(x - 6, 15); g.fill(); }
  }) }));
}
// ---- a modern villa of Sana'a, Marib or Hodeidah: white stone, a columned portico with steps, a curved glass rotunda on the roof,
// blue glass strips, and a boundary wall with pilasters and a black steel gate ----
function villa(sB, sd, X) {
  cityMatsInit();
  if (!villaMats) villaMats = { stone: new THREE.MeshStandardMaterial({ color: 0xefe8da, roughness: .8 }), floor: new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: .25, metalness: .1 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x2b6fb8, roughness: .1, metalness: .7 }), gate: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .5, metalness: .5 }), hedge: new THREE.MeshStandardMaterial({ color: 0x3f6a2c, roughness: 1 }) };
  const V = villaMats, a = street.ang, fy = Math.atan2(-sd * Math.cos(a), sd * Math.sin(a));
  const P = (al, lat) => streetPt(sB + al, sd * lat);
  const ground = P(0, 6.6 + X + 9), g0 = hAt(ground.x, ground.y) - .2;
  const B = (w, h, d, m, al, lat, y) => { const Q = P(al, lat); return rotBox(d, h, w, m, Q.x, g0 + y, Q.y, a); };
  const Lw = 6.6 + X + .3; // the boundary wall along the pavement, with a gate in the middle
  for (const [c, len] of [[-6.5, 9], [6.5, 9]]) { B(len, 2.3, .35, V.stone, c, Lw, 1.15); for (let k = -1; k <= 1; k++) B(.6, 2.7, .55, V.stone, c + k * len / 2, Lw, 1.35); }
  for (const sg of [-1, 1]) B(1.95, 2.4, .08, V.gate, sg * 1, Lw, 1.2);
  B(22, .06, 18, V.floor, 0, Lw + 9.2, .25); // the polished courtyard
  for (const sg of [-1, 1]) B(.6, .6, 6, V.hedge, sg * 9, Lw + 4, .55);
  // the house: two storeys plus a set-back top floor
  const wm = cityMats[WHITE_ST[(Math.random() * WHITE_ST.length) | 0]], dz = Lw + 13;
  const body = P(0, dz); texBox(10, 7.4, 15, wm, roofMat, body.x, g0 + 3.95, body.y, 7, 7).rotation.y = a;
  for (const sg of [-1, 1]) { const wq = P(sg * 6.2, dz - 5.6); texBox(3.4, 8.6, 3.2, wm, roofMat, wq.x, g0 + 4.55, wq.y, 7, 7).rotation.y = a; } // corner bays
  B(15.6, .35, 10.6, V.stone, 0, dz, 7.8); // cornice
  const up = P(0, dz + 1); texBox(6.5, 3.4, 9, wm, roofMat, up.x, g0 + 9.6, up.y, 7, 7).rotation.y = a;
  // the curved glass rotunda over the entrance
  const rq = P(0, dz - 3.2), rot = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.2, 20, 1, false, 0, PI), V.glass); rot.position.set(rq.x, g0 + 9.6, rq.y); rot.rotation.y = fy - PI / 2; scene.add(rot);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, .4, 20, 1, false, 0, PI), V.stone); cap.position.set(rq.x, g0 + 11.4, rq.y); cap.rotation.y = fy - PI / 2; scene.add(cap);
  // the portico: four columns, a slab, the tall glass entrance and the steps
  for (const k of [-2.4, -.8, .8, 2.4]) { const c = P(k, dz - 6.6), col = new THREE.Mesh(new THREE.CylinderGeometry(.28, .32, 6.6, 12), V.stone); col.position.set(c.x, g0 + 4.1, c.y); col.castShadow = true; scene.add(col); }
  B(6.4, .5, 2.8, V.stone, 0, dz - 6.4, 7.6);
  B(3.2, 5.6, .1, V.glass, 0, dz - 5.04, 3.9);
  B(1.6, 2.6, .12, new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: .6 }), 0, dz - 5.0, 2.1);
  for (let k = 0; k < 4; k++) B(6 - k * .5, .2, 3.2 - k * .7, V.floor, 0, dz - 6.8 - (3 - k) * .1, .35 + k * .2);
  for (const sg of [-1, 1]) B(.5, 6.5, .08, V.glass, sg * 3.6, dz - 5.03, 4.2); // blue glass strips
  // collision over the footprint
  for (let u = -6; u <= 6; u += 2) for (let v = dz - 4.5; v <= dz + 4.5; v += 2) { const Q = P(u, v); addSolid(Q.x, Q.y, 1.1, 1.1, g0, g0 + 11.6); }
  for (let u = -11; u <= 11; u += 2) { if (Math.abs(u) < 2) continue; const Q = P(u, Lw); addSolid(Q.x, Q.y, .9, .9, g0, g0 + 2.4); }
}
function cityMatsInit() {
  if (cityMats) return;
  cityMats = CITY_STYLES.map(st => fmat(cityFacade(st)));
  glassMats = [['#3d7fc4', '#9cd0f2', '#f2f4f6'], ['#2b5f8a', '#6fb0d8', '#dfe4e8'], ['#4a8fa8', '#b9e4ee', '#ffffff']].map(([g1, g2, frame]) =>
    new THREE.MeshStandardMaterial({ map: cityFacade({ kind: 'glass', g1, g2, frame }), metalness: .75, roughness: .12, envMapIntensity: 1.6 }));
}
const cityLevel = () => !(LV.pal === 'shibam' || LV.pal === 'marib' || LV.pal === 'anan' || LV.pal === 'socotra');
function buildShop(x, z, w, D, floors, sd, a, s) {
  const c0 = scene.children.length;
  let y0 = 1e9; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x + Math.cos(a) * u * D / 2 + Math.sin(a) * v * w / 2, pz = z - Math.sin(a) * u * D / 2 + Math.cos(a) * v * w / 2; y0 = Math.min(y0, hAt(px, pz)); }
  y0 -= .5;
  let wm = shopWall[(Math.random() * shopWall.length) | 0];
  let par = false;
  if (cityLevel()) { cityMatsInit();
    // no glass towers: the streets of Yemeni towns are stone, brick and plastered blocks over a row of shops
    const si = whiteCity() && Math.random() < .15 ? WHITE_ST[(Math.random() * WHITE_ST.length) | 0] : pickW(STYLE_W); wm = cityMats[si]; par = !!CITY_STYLES[si].white; }
  const H = floors * 3.5 + .5;
  texBox(D, H, w, wm, roofMat, x, y0 + H / 2, z, 7, 7).rotation.y = a;
  rotBox(D + .35, .28, w + .35, whiteMat, x, y0 + H + .14, z, a); // cornice
  if (par) for (const [u, v, dd, ww] of [[-D / 2, 0, .25, w + .2], [D / 2, 0, .25, w + .2], [0, -w / 2, D, .25], [0, w / 2, D, .25]]) // a carved parapet ring with red diamonds
    rotBox(dd, 1.0, ww, parapetMat(), x + Math.cos(a) * u + Math.sin(a) * v, y0 + H + .78, z - Math.sin(a) * u + Math.cos(a) * v, a);
  // the face toward the road
  const nx = -sd * Math.cos(a), nz = sd * Math.sin(a), fy = Math.atan2(nx, nz), fx = x + nx * (D / 2 + .03), fz = z + nz * (D / 2 + .03);
  if (PROPS) {
    const n = Math.max(1, Math.round(w * .82 / 3)), uw = w * .82 / n, pm = { panel: SHUT3D[(Math.random() * SHUT3D.length) | 0] }, tx = Math.cos(fy), tz = -Math.sin(fy);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * uw; placeProp('shutter', fx - nx * .03 + tx * o, y0 + .5, fz - nz * .03 + tz * o, fy, uw / 3, .85, pm); }
    rotBox(.14, 1.24, w * .96, PM.housing, fx, y0 + 4.05, fz, a);                    // the sign's box
    // black water tanks on the roof, on their stands
    if (Math.random() < .65) for (let k = 0, nt = Math.random() < .3 ? 2 : 1; k < nt; k++) {
      const u = rnd(-1, 1) * Math.max(0, D / 2 - 1), v = rnd(-1, 1) * Math.max(0, w / 2 - 1);
      placeProp('tank', x + Math.cos(a) * u + Math.sin(a) * v, y0 + H, z - Math.sin(a) * u + Math.cos(a) * v, rnd(0, 6.28), rnd(.8, 1));
    }
  } else {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * .82, 2.9), shutterMats[(Math.random() * shutterMats.length) | 0]);
    sh.position.set(fx, y0 + .5 + 1.45, fz); sh.rotation.y = fy; sh.receiveShadow = true; scene.add(sh);
  }
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(w * .94, 1.15), signMats[LV.id === 'anan' && shopSignN % 3 < 2 ? shopSignN++ % 3 : (shopSignN++, (Math.random() * signMats.length) | 0)]);
  const so = PROPS ? .09 : .05; sg.position.set(fx + nx * so, y0 + 4.05, fz + nz * so); sg.rotation.y = fy; scene.add(sg);
  if (Math.random() < .55) { const aw = rotBox(1.7, .05, w * .86, awnMats[(Math.random() * awnMats.length) | 0], fx + nx * .8, y0 + 3.3, fz + nz * .8, a); aw.rotateZ(sd * .28); }
  for (let i = c0; i < scene.children.length; i++) scene.children[i].userData.hid = houses.length;
  // collision: small boxes over the rotated footprint
  const top = y0 + H + .28, parts = [];
  for (let u = -D / 2 + 1; u <= D / 2 - .9; u += 1.9) for (let v = -w / 2 + 1; v <= w / 2 - .9; v += 1.9) {
    const px = x + Math.cos(a) * u + Math.sin(a) * v, pz = z - Math.sin(a) * u + Math.cos(a) * v;
    parts.push(addSolid(px, pz, 1.05, 1.05, y0, top));
  }
  const solid = { get y1() { return parts[0].y1; }, set y1(v) { for (const p of parts) p.y1 = v; } };
  const aw = Math.abs(Math.cos(a)) * D + Math.abs(Math.sin(a)) * w, ad = Math.abs(Math.sin(a)) * D + Math.abs(Math.cos(a)) * w;
  const h = { x, z, w: aw * .8, d: ad * .8, top, top0: top, y0, spot: [x, z], solid, cr: [crenels.length, crenels.length], parts: [], col: [200, 190, 170], shop: true, foot: { hx: D / 2, hz: w / 2, a } };
  houses.push(h); street.shops.push(h);
  return h;
}
// ---- civilian vehicles: sedans, taxis, Hiace minibuses, pickups, Land Cruisers ----
function makeCar(type, color) {
  const R = later.realCar && later.realCar(type, color);
  if (R) return realCarRig(type, R);
  const g = new THREE.Group(), body = mat(color), dark = mat(0x161616), trim = mat(0xbfc3c6);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1c2a36, roughness: .15, metalness: .6 });
  const wheels = []; let top = 1.5, hw = 1, hl = 2.3, wr = .34, wz = 1.35;
  if (type === 'van') {
    box(1.9, 1.75, 4.8, body, 0, 1.3, 0, g); box(1.92, .32, 4.82, mat(0x1f7a46), 0, 1.15, 0, g);
    box(1.94, .5, 3.4, glass, 0, 1.75, -.55, g); box(1.75, .7, .06, glass, 0, 1.7, 2.41, g).rotation.x = -.15;
    box(1.6, .18, .08, trim, 0, .6, 2.42, g); top = 2.2; hw = 1; hl = 2.45; wz = 1.6; wr = .36;
  } else if (type === 'suv') {
    box(1.9, .85, 4.7, body, 0, .95, 0, g); box(1.82, .7, 2.9, body, 0, 1.72, -.35, g);
    box(1.86, .45, 2.6, glass, 0, 1.75, -.25, g); box(1.7, .5, .06, glass, 0, 1.72, 1.13, g).rotation.x = -.3;
    box(1.4, .5, .25, mat(0x2a2a2a), 0, 1.0, -2.45, g); top = 2.1; hw = 1; hl = 2.4; wr = .4; wz = 1.45;
  } else if (type === 'pickup') {
    box(1.85, .7, 4.9, body, 0, .85, 0, g); box(1.8, .75, 1.6, body, 0, 1.55, .55, g);
    box(1.82, .42, 1.4, glass, 0, 1.6, .55, g); box(1.65, .5, .06, glass, 0, 1.55, 1.37, g).rotation.x = -.35;
    box(1.6, .1, 2.0, dark, 0, 1.22, -1.4, g);
    for (let i = 0; i < 3; i++) box(rnd(.5, .8), rnd(.3, .6), rnd(.5, .8), mat([0x8a6b3e, 0x3d6b8a, 0xb8b0a0][i]), rnd(-.4, .4), 1.45, -1.0 - i * .5, g);
    top = 1.95; hl = 2.5; wr = .38;
  } else { // sedan / taxi
    box(1.78, .62, 4.4, body, 0, .7, 0, g); box(1.62, .58, 2.2, type === 'taxi' ? mat(0xf4f1e8) : body, 0, 1.28, -.15, g);
    box(1.66, .38, 2.0, glass, 0, 1.3, -.15, g); box(1.5, .45, .06, glass, 0, 1.25, .97, g).rotation.x = -.55; box(1.5, .42, .06, glass, 0, 1.25, -1.28, g).rotation.x = .5;
    if (type === 'taxi') box(.5, .18, .25, mat(0xffe14d), 0, 1.66, -.1, g);
    top = 1.6; hl = 2.2; wr = .31; wz = 1.3;
  }
  box(.36, .14, .05, mat(0xfff4d0), -.62, .85, hl + .02, g); box(.36, .14, .05, mat(0xfff4d0), .62, .85, hl + .02, g);
  box(.3, .12, .05, mat(0xb01515), -.66, .9, -hl - .02, g); box(.3, .12, .05, mat(0xb01515), .66, .9, -hl - .02, g);
  const wg = new THREE.CylinderGeometry(wr, wr, .26, 12); wg.rotateZ(PI / 2);
  for (const [x, z] of [[-.88, wz], [.88, wz], [-.88, -wz], [.88, -wz]]) { const w = new THREE.Mesh(wg, dark); w.position.set(x, wr, z); w.castShadow = true; g.add(w); wheels.push(w); }
  const turret = new THREE.Group(), gun = new THREE.Group(), muzzle = new THREE.Object3D(); g.add(turret); turret.add(gun); gun.add(muzzle);
  mergeByMaterial(g, [turret, ...wheels], true);
  // near: body + four separate (spinning) wheels; far: one merged copy, a single draw call per colour
  const hi = new THREE.Group(); for (const c of [...g.children]) if (c !== turret) hi.add(c); g.add(hi);
  const low = hi.clone(); mergeByMaterial(low, [], true); low.visible = false; g.add(low);
  scene.add(g);
  return { g, turret, gun, muzzle, wheels, hi, low, box: [hw + .05, top, hl + .1], top };
}
// the real car model: body, glass, lamps and four turning wheels near; a one-colour stand-in only far off
function realCarRig(type, R) {
  const g = new THREE.Group(); g.add(R.hi); g.add(R.low);
  const turret = new THREE.Group(), gun = new THREE.Group(), muzzle = new THREE.Object3D(); g.add(turret); turret.add(gun); gun.add(muzzle);
  scene.add(g);
  const top = type === 'van' ? 2.15 : type === 'shas' || type === 'lc' ? 2.0 : type === 'suv' || type === 'pickup' ? 1.95 : 1.55, hl = type === 'shas' ? 2.65 : type === 'van' || type === 'pickup' ? 2.55 : 2.45;
  return { g, turret, gun, muzzle, wheels: R.wheels, hi: R.hi, low: R.low, box: [1.05, top, hl + .05], top };
}
const CAR_COLORS = { shas: [0xf4f4f2, 0xf4f4f2, 0xdccba6, 0xc9b48c, 0xe8e2d4], lc: [0xf4f4f2, 0xe9e6df, 0xb9bcc0, 0x1a1b1d, 0xd9c8a2], sedan: [0xf2f2f0, 0xc9ccd0, 0x2d4a7a, 0x7a1f1f, 0x1d1d1d], taxi: [0xf2c51c], van: [0xf4f4f2, 0xebe8df], pickup: [0xf4f4f2, 0xd8d2c2, 0x8a1d1d, 0x2b3f63], suv: [0xf4f4f2, 0x26292c, 0xb9ad94, 0x8c8f93] };
function spawnCar(c) {
  const cols = CAR_COLORS[c.type] || CAR_COLORS.sedan;
  const t = { ...makeCar(c.type, cols[(Math.random() * cols.length) | 0]), pos: new THREE.Vector3(c.x, hAt(c.x, c.z), c.z), yaw: c.yaw, speed: 0, hp: c.type === 'van' ? 320 : 260, team: 'civ', civ: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0 };
  t.lift = .15; // the asphalt lies this far above the bare ground: without it the tyres (and the contact shadow) sink into the road
  trucks.push(t); placeTruck(t, 0); return t;
}

export { groundLift, propsReady, placeProp, street, streetPt, streetS, laneLat, setupStreet, inStreet, asphaltTex, curbTex, paveTex, SHOPS, SIGNC, shopSignN, signMats, shutterMats, awnMats, shopWall, streetMats, rotBox, buildStreet, checkpointS, laySurface, buildShop, makeCar, CAR_COLORS, spawnCar };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  buildStreet: { get: () => buildStreet, enumerable: true },
  placeProp: { get: () => placeProp, enumerable: true },
  inStreet: { get: () => inStreet, enumerable: true },
  rotBox: { get: () => rotBox, enumerable: true },
  setupStreet: { get: () => setupStreet, enumerable: true },
  street: { get: () => street, enumerable: true },
  streetPt: { get: () => streetPt, enumerable: true },
});
