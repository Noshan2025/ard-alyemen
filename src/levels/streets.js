// src/levels/streets.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeByMaterial, LV, PI, canvasTex, canvasTexHi, lerp, rnd, scene, later } from '../core.js';
import { roofMat, whiteMat, stoneFill } from './houses.js';
import { addSolid, box, crenels, hAt, houses, roadA, roadB, seaY, segDist, solids, texBox } from './terrain.js';
import { facadeTex, fmat, plasterFill } from './cities.js';
import { mat } from '../characters.js';
import { placeTruck, trucks } from '../vehicles/trucks.js';
// ================= MARKET STREETS: asphalt, sidewalks, shops, signs, stalls, poles, parked cars =================
const street = { on: false, s0: 0, s1: 0, L: 0, cars: [], shops: [], spots: [], ang: 0 };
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
  street.cars.length = 0; street.shops.length = 0; street.spots.length = 0;
}
function inStreet(x, z, pad = 0) {
  if (!street.on) return false;
  const [rd, t] = segDist(x, z, roadA, roadB), s = t * street.L;
  return rd < 17 + pad && s > street.s0 - 6 - pad && s < street.s1 + 6 + pad;
}
const asphaltTex = canvasTexHi(128, 512, (g, w, h) => {
  g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = rnd(55, 95) | 0; g.fillStyle = `rgba(${v},${v},${v + 2},.55)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.5), rnd(1, 2.5)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,20,22,${rnd(.08, .22)})`; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(6, 26), rnd(10, 60), rnd(0, 3), 0, PI * 2); g.fill(); }
  // tyre-polished lanes, patch repairs, cracks, sand blown onto the edges
  for (const lx of [w * .3, w * .7]) { const gr = g.createLinearGradient(lx - 14, 0, lx + 14, 0); gr.addColorStop(0, 'rgba(20,20,22,0)'); gr.addColorStop(.5, 'rgba(20,20,22,.22)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); g.fillStyle = gr; g.fillRect(lx - 14, 0, 28, h); }
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,30,32' : '95,95,98'},.5)`; g.fillRect(rnd(15, w - 45), rnd(0, h - 60), rnd(14, 34), rnd(20, 60)); }
  g.strokeStyle = 'rgba(18,18,18,.55)'; g.lineWidth = .8;
  for (let i = 0; i < 14; i++) { let x = rnd(0, w), y = rnd(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rnd(-6, 6); y += rnd(-3, 12); g.lineTo(x, y); } g.stroke(); }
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
  g.fillStyle = '#a39c90'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = rnd(-14, 14) | 0; g.fillStyle = `rgb(${160 + v},${153 + v},${142 + v})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
  for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(60,50,40,.12)'; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
});
const SHOPS = ['بقالة الخير', 'مطعم السعادة', 'صيدلية الشفاء', 'اتصالات وجوالات', 'مخبز الأمانة', 'ملابس الأناقة', 'بنشر وتغيير زيوت', 'مكتبة النور', 'عسل بلدي', 'بن يمني', 'حلويات الأصيل', 'مفروشات الوطن', 'صرافة الأمين', 'ذهب ومجوهرات', 'أدوات كهربائية', 'خضار وفواكه', 'لحوم طازجة', 'قطع غيار سيارات', 'معرض الأثاث', 'كافتيريا الربيع'];
const SIGNC = [['#b3261e', '#fff'], ['#1f5fa8', '#fff'], ['#0f7a4a', '#fff'], ['#f0c419', '#3a2205'], ['#f4f1ea', '#a8201a'], ['#5b2a86', '#fff'], ['#e3711b', '#fff'], ['#202020', '#f5c518']];
let shopSignN = 0, signMats = null, shutterMats = null, awnMats = null, shopWall = null;
function streetMats() {
  if (signMats) return;
  signMats = SHOPS.map((t, i) => {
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
  if (!street.on) {
    // still lay asphalt on the approach road
    laySurface(0, Math.min(street.L - 8, street.L), 3.6, asphaltTex, .14, 8);
    return;
  }
  streetMats();
  const a = street.ang, L = street.L, s0 = street.s0, s1 = street.s1;
  const roadEnd = LV.wallR || LV.rect ? s1 + 8 : L - 10;
  laySurface(0, roadEnd, 3.6, asphaltTex, .14, 8);
  // sidewalks with painted curbs
  const P = new THREE.Vector2(), sideM = new THREE.MeshStandardMaterial({ map: paveTex, roughness: .95 }), curbM = new THREE.MeshStandardMaterial({ map: curbTex, roughness: .8 });
  const cps = checkpointS();
  for (let s = s0; s < s1; s += 4) for (const sd of [-1, 1]) {
    streetPt(s + 2, sd * 4.85, P); const y = hAt(P.x, P.y);
    if (y < seaY + 1) continue;
    rotBox(2.3, .22, 4.02, sideM, P.x, y + .02, P.y, a);
    streetPt(s + 2, sd * 3.72, P); rotBox(.22, .3, 4.02, curbM, P.x, hAt(P.x, P.y) + .06, P.y, a);
  }
  // tall street lamps over the curbs, each with a small blue banner sign, as on Sana'a's avenues
  if (cityLevel()) {
    const poleM = mat(0x8d9399), lampM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    const banM = new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide, map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#1f6fb2'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(6, 6, w - 12, 3); g.fillRect(6, h - 9, w - 12, 3); g.fillStyle = '#f0c419'; g.beginPath(); g.arc(w / 2, h / 2, 14, 0, 7); g.fill(); }) });
    for (let s = s0 + 6; s < s1 - 4; s += 22) for (const sd of [-1, 1]) {
      if (Math.abs(s - cps) < 8) continue;
      const Q = streetPt(s + (sd > 0 ? 11 : 0), sd * 4.1), y = hAt(Q.x, Q.y); if (y < seaY + 1) continue;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, 9, 7), poleM); p.position.set(Q.x, y + 4.5, Q.y); p.castShadow = true; scene.add(p);
      const R = streetPt(s + (sd > 0 ? 11 : 0), sd * 2.9), arm = new THREE.Vector3(R.x - Q.x, 0, R.y - Q.y);
      const ar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, arm.length() + .2, 5), poleM); ar.position.set((Q.x + R.x) / 2, y + 8.8, (Q.y + R.y) / 2); ar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm.normalize()); scene.add(ar);
      const head = rotBox(.35, .12, .7, poleM, R.x, y + 8.75, R.y, a + PI / 2); const lens = rotBox(.28, .03, .6, lampM, R.x, y + 8.68, R.y, a + PI / 2);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1.1), banM); ban.position.set(Q.x, y + 4.6, Q.y); ban.rotation.y = a; ban.translateX(.32); scene.add(ban);
    }
  }
  // a planted median with painted curbs down the boulevard
  if (LV.median) for (let s = s0 + 4; s < s1 - 4; s += 16) {
    const Q = streetPt(s + 5, 0), y = hAt(Q.x, Q.y);
    rotBox(1.5, .3, 10, curbM, Q.x, y + .1, Q.y, a); rotBox(1.2, .32, 9.7, sideM, Q.x, y + .12, Q.y, a);
    if (LV.median === 'palm') later.palm(Q.x, Q.y, rnd(4, 5.5));
    else { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 2.6, 6), mat(0x5a4632)); tr.position.set(Q.x, y + 1.4, Q.y); tr.castShadow = true; scene.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: 0x3f6e2c, roughness: .9, flatShading: true })); cr.position.set(Q.x, y + 3.3, Q.y); cr.scale.set(1.2, .85, 1.2); cr.castShadow = true; scene.add(cr); }
  }
  // shops on both sides
  const wallMats = shopWall, up = new THREE.Vector3();
  for (const sd of [-1, 1]) {
    let s = s0 + rnd(2, 6);
    while (s < s1 - 6) {
      const city = cityLevel(), w = city ? rnd(7, 12) : rnd(5.5, 8.5), D = rnd(7, 9.5), floors = city ? [1, 2, 3, 3, 4, 4, 5, 6, 7][(Math.random() * 9) | 0] : Math.random() < .55 ? 1 : 2, mid = s + w / 2;
      if (Math.abs(mid - cps) < 11 || Math.random() < .12) { s += w + rnd(2.5, 5); continue; }
      const C = streetPt(mid, sd * (6.3 + D / 2)); const y0g = hAt(C.x, C.y);
      const aw = Math.abs(Math.cos(a)) * D + Math.abs(Math.sin(a)) * w, ad = Math.abs(Math.sin(a)) * D + Math.abs(Math.cos(a)) * w;
      if (y0g < seaY + 1.2 || houses.some(o => !o.shop && Math.abs(o.x - C.x) < (o.w + aw) / 2 + 1 && Math.abs(o.z - C.y) < (o.d + ad) / 2 + 1) || solids.some(sl => C.x > sl.x0 - 3 && C.x < sl.x1 + 3 && C.y > sl.z0 - 3 && C.y < sl.z1 + 3)) { s += w + 2; continue; }
      buildShop(C.x, C.y, w, D, floors, sd, a, mid);
      s += w + (Math.random() < .25 ? rnd(3, 5) : .15);
    }
  }
  // street stalls, umbrellas and goods
  const umb = [0xc8372d, 0x1f6fb2, 0xe2a21c, 0x2f8a4c, 0xd85b9a], fruit = [0xd8452b, 0xf0a51c, 0x6aa63a, 0xe9d24a];
  for (let i = 0; i < 12; i++) {
    const s = rnd(s0 + 6, s1 - 6); if (Math.abs(s - cps) < 12) continue;
    const sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * 5.2), y = hAt(Q.x, Q.y) + .22;
    rotBox(1.6, .8, 1.1, mat(0x6b4a2e), Q.x, y + .4, Q.y, a + rnd(-.2, .2));
    for (let k = 0; k < 5; k++) box(.3, .22, .3, mat(fruit[k % 4]), Q.x + rnd(-.6, .6), y + .9, Q.y + rnd(-.4, .4));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 6), mat(0xdedede)); pole.position.set(Q.x, y + 1.2, Q.y); pole.castShadow = true; scene.add(pole);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, .7, 10, 1, true), new THREE.MeshStandardMaterial({ color: umb[i % 5], roughness: .8, side: THREE.DoubleSide }));
    cone.position.set(Q.x, y + 2.55, Q.y); cone.castShadow = true; scene.add(cone);
  }
  // power poles with sagging wires along one side, plus two billboards at the market entrance
  const tops = [];
  for (let s = s0 - 10; s < s1 + 6; s += 24) {
    const Q = streetPt(s, -5.6), y = hAt(Q.x, Q.y);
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
    const s = s0 - 4 + i * 30, sd = i ? 1 : -1, Q = streetPt(s, sd * 10.5), y = hAt(Q.x, Q.y);
    const [txt, bg] = ads[(Math.random() * 3) | 0];
    const bm = new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h - 56, w, 56);
      g.fillStyle = '#fff'; g.font = '800 70px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText(txt, w / 2, 120, w - 30);
      g.fillStyle = bg; g.font = '700 34px Cairo, Tahoma, Arial'; g.fillText('خدمة على مدار الساعة', w / 2, h - 16, w - 30);
    }) });
    for (const o of [-2.2, 2.2]) { const pp = streetPt(s + o, sd * 10.5); const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 6, 6), mat(0x55585c)); p.position.set(pp.x, hAt(pp.x, pp.y) + 3, pp.y); p.castShadow = true; scene.add(p); }
    const b = rotBox(.15, 3, 6.2, mat(0x2a2a2a), Q.x, y + 6.5, Q.y, a);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.8), bm); f.position.set(Q.x - Math.cos(a) * sd * .1, y + 6.5, Q.y + Math.sin(a) * sd * .1); f.rotation.y = a + (sd > 0 ? -PI / 2 : PI / 2); f.rotation.y += PI; scene.add(f);
    const f2 = f.clone(); f2.rotation.y += PI; f2.position.set(Q.x + Math.cos(a) * sd * .1, y + 6.5, Q.y - Math.sin(a) * sd * .1); scene.add(f2);
    b.castShadow = true;
  }
  // parked cars along the curbs (spawned with the level so they can burn and be rebuilt)
  const types = ['shas', 'lc', 'sedan', 'shas', 'van', 'lc', 'taxi', 'shas', 'pickup', 'lc']; // mostly Land Cruisers, as on Yemen's roads
  for (let i = 0, g = 0; i < 14 && g < 200; g++) {
    const s = rnd(s0 + 5, s1 - 5), sd = Math.random() < .5 ? -1 : 1;
    if (Math.abs(s - cps) < 14 || street.cars.some(c => Math.abs(c.s - s) < 6.5 && c.sd === sd)) continue;
    const Q = streetPt(s, sd * 2.35); if (hAt(Q.x, Q.y) < seaY + 1) continue;
    street.cars.push({ s, sd, x: Q.x, z: Q.y, yaw: a + (Math.random() < .5 ? 0 : PI), type: types[i % types.length] }); i++;
  }
  // street fighting positions: sidewalks and the gaps between parked cars
  for (let i = 0; i < 40; i++) { const s = rnd(s0 + 4, s1 - 4), sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * rnd(4.4, 5.6)); if (Math.abs(s - cps) > 8) street.spots.push([Q.x, Q.y]); }
}
// the checkpoint sits at LV.cp along the road
function checkpointS() { return (LV.cp || .4) * street.L; }
// a road surface (asphalt) draped on the terrain from s=a to s=b
function laySurface(sa, sb, hw, tex, lift, rep) {
  const n = Math.max(2, Math.ceil((sb - sa) / 2)), cols = [-hw, -hw / 2, 0, hw / 2, hw], P = new THREE.Vector2();
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(sa, sb, i / n);
    for (let j = 0; j < cols.length; j++) { streetPt(s, cols[j], P); pos.push(P.x, hAt(P.x, P.y) + lift, P.y); uv.push(j / (cols.length - 1), s / rep); }
  }
  const C = cols.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < C - 1; j++) { const k = i * C + j; idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; scene.add(m); return m;
}
// ---- city blocks like today's Sana'a, Taiz and Aden: every building its own style ----
// one texture tile = two storeys (7 m) by two bays (7 m)
function cityFacade(st) {
  return canvasTexHi(256, 256, (g, w, h) => {
    const C = st.base;
    if (st.kind === 'glass') { // blue mirror glass with white mullions and spandrel bands
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, st.g1); gr.addColorStop(.5, st.g2); gr.addColorStop(1, st.g1);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 6; i++) g.fillRect(rnd(0, w), 0, rnd(6, 30), h);
      g.fillStyle = st.frame; for (let f = 0; f < 2; f++) { g.fillRect(0, f * 128, w, 12); g.fillRect(0, f * 128 + 120, w, 8); }
      for (let x = 0; x <= w; x += 32) g.fillRect(x - 2, 0, 4, h);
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
        g.fillStyle = st.frame || '#5a3a22'; g.fillRect(cx - ww / 2, top, ww, wh);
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
];
let cityMats = null, glassMats = null;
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
  if (cityLevel()) { cityMatsInit(); wm = floors >= 5 && Math.random() < .35 ? glassMats[(Math.random() * glassMats.length) | 0] : cityMats[(Math.random() * cityMats.length) | 0]; }
  const H = floors * 3.5 + .5;
  texBox(D, H, w, wm, roofMat, x, y0 + H / 2, z, 7, 7).rotation.y = a;
  rotBox(D + .35, .28, w + .35, whiteMat, x, y0 + H + .14, z, a); // cornice
  // the face toward the road
  const nx = -sd * Math.cos(a), nz = sd * Math.sin(a), fy = Math.atan2(nx, nz), fx = x + nx * (D / 2 + .03), fz = z + nz * (D / 2 + .03);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * .82, 2.9), shutterMats[(Math.random() * shutterMats.length) | 0]);
  sh.position.set(fx, y0 + .5 + 1.45, fz); sh.rotation.y = fy; sh.receiveShadow = true; scene.add(sh);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(w * .94, 1.15), signMats[LV.id === 'anan' && shopSignN % 3 < 2 ? shopSignN++ % 3 : (shopSignN++, (Math.random() * signMats.length) | 0)]);
  sg.position.set(fx + nx * .05, y0 + 4.05, fz + nz * .05); sg.rotation.y = fy; scene.add(sg);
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
  const h = { x, z, w: aw * .8, d: ad * .8, top, top0: top, y0, spot: [x, z], solid, cr: [crenels.length, crenels.length], parts: [], col: [200, 190, 170], shop: true };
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
  trucks.push(t); placeTruck(t, 0); return t;
}

export { street, streetPt, setupStreet, inStreet, asphaltTex, curbTex, paveTex, SHOPS, SIGNC, shopSignN, signMats, shutterMats, awnMats, shopWall, streetMats, rotBox, buildStreet, checkpointS, laySurface, buildShop, makeCar, CAR_COLORS, spawnCar };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  buildStreet: { get: () => buildStreet, enumerable: true },
  inStreet: { get: () => inStreet, enumerable: true },
  rotBox: { get: () => rotBox, enumerable: true },
  setupStreet: { get: () => setupStreet, enumerable: true },
  street: { get: () => street, enumerable: true },
  streetPt: { get: () => streetPt, enumerable: true },
});
