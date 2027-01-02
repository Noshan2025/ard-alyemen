// src/levels/regions.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { addPalm } from './treelook.js';
import { cloth } from '../cloth.js';
import { LV, PI, canvasTex, canvasTexHi, rnd, scene, later } from '../core.js';
import { relief, stoneFill } from './houses.js';
import { PLAY, addSolid, box, castle, hAt, houses, roadA, roadB, segDist, village, seaY, texBox } from './terrain.js';
import { stoneWallMat } from './mountain.js';
import { facadeCanvas, opening } from './photo.js';
import { glass, pane, pmat } from './houselook.js';
import { arcadeTex, buildHouse, facadeTex, fmat, hex, plasterFill, regionStyles, tent, whiteMosque, realHouses, osmStreets, seaBoats, makeBoat } from './cities.js';
import { mat, spawnNpc } from '../characters.js';
import { spawnTruck } from '../vehicles/trucks.js';
import { asphaltTex, inStreet, spawnCar, street, streetPt, laneLat } from './streets.js';
// ---- decorative palms, farm fields and the national flag ----
const palm = (x, z, h) => addPalm(x, hAt(x, z), z, h); // drawn by treelook.js once the town is built
const fieldTex = [canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6f8f3a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(40,60,20,.45)'; g.fillRect(0, y, w, 3); } for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${120 + rnd(-30, 30)},${150 + rnd(-30, 30)},60,.5)`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }),
  canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a7a55'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(200,170,130,.3)'; g.fillRect(0, y + 4, w, 2); } })];
const fieldMats = fieldTex.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
function fieldPatch(x, z, w, d, ang, kind) {
  if (Math.abs(x) > PLAY + 40 || Math.abs(z) > PLAY + 40) return;
  if (LV.id === 'ghula') { (later.farmWish ||= []).push([x, z, w, d, ang, kind, x, z, 1]); return; } // ploughed once every house stands
  const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 3), Math.ceil(d / 3)); g.rotateX(-PI / 2); g.rotateY(ang);
  const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, hAt(x + pa.getX(i), z + pa.getZ(i)) + .08);
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * d / 8);
  const m = new THREE.Mesh(g, fieldMats[kind]); m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m);
}
// old-city paving: irregular basalt and limestone flags from a jittered grid (seamless), dust in the joints
const paveYellow = canvasTexHi(256, 256, (g, w, h) => {
  g.fillStyle = '#6a5a44'; g.fillRect(0, 0, w, h);
  const N = 8, cs = w / N, C = [];
  for (let j = 0; j < N; j++) { C[j] = []; for (let i = 0; i < N; i++) C[j][i] = [rnd(-.28, .28) * cs, rnd(-.28, .28) * cs]; }
  const cor = (i, j) => { const c = C[(j + N) % N][(i + N) % N]; return [i * cs + c[0], j * cs + c[1]]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const pts = [cor(i, j), cor(i + 1, j), cor(i + 1, j + 1), cor(i, j + 1)], mx = pts.reduce((s, p) => s + p[0], 0) / 4, my = pts.reduce((s, p) => s + p[1], 0) / 4;
    const v = rnd(-18, 18), dark = Math.random() < .55, col = dark ? [92 + v, 86 + v, 78 + v] : [170 + v, 150 + v, 118 + v];
    for (const [ox, oy] of [[0, 0], [-w, 0], [0, -h], [-w, -h]]) {
      const poly = (k, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], n) => { const X = mx + (x - mx) * k + ox, Y = my + (y - my) * k + oy; n ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); };
      poly(.9, `rgb(${col})`);
      poly(.72, `rgba(255,245,225,.06)`);   // worn, polished centre
    }
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd(150, 200) | 0},${rnd(125, 165) | 0},${rnd(90, 120) | 0},${rnd(.05, .2)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 3)); } // dust
});
function pavedDisc(x, z, R) {
  const g = new THREE.RingGeometry(0, R, 72, 36); g.rotateX(-PI / 2);
  const pa = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pa.count; i++) { pa.setY(i, hAt(x + pa.getX(i), z + pa.getZ(i)) + .07); uv.setXY(i, pa.getX(i) / 3.2, pa.getZ(i) / 3.2); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paveYellow, bumpMap: paveYellow, bumpScale: 2.5, roughness: .85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, 0, z); m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
}
function flagPole(x, z, H, W = 9) {
  const y = hAt(x, z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.02 * W, .035 * W, H, 10), new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: .6, roughness: .35 })); p.position.set(x, y + H / 2, z); p.castShadow = true; scene.add(p);
  const tex = canvasTex(192, 128, (g, w, h) => { g.fillStyle = '#ce1126'; g.fillRect(0, 0, w, h / 3); g.fillStyle = '#ffffff'; g.fillRect(0, h / 3, w, h / 3); g.fillStyle = '#000000'; g.fillRect(0, h * 2 / 3, w, h / 3 + 1); });
  const f = cloth(W, W * 2 / 3, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .8 })); f.position.set(x, y + H - W * .36, z); scene.add(f);
}
// ---- Ghulat Ajeeb (Raydah, Amran): stone villages among fields and greenhouses below the escarpment, the Ghula pass ----
function layPath(pts, hw, tex, lift = .18) {
  const pos = [], uv = [], idx = []; let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
    if (i) acc += pts[i].distanceTo(pts[i - 1]);
    for (const k of [-1, 0, 1]) { const x = pts[i].x + px * hw * k, z = pts[i].y + pz * hw * k; pos.push(x, Math.max(hAt(x, z), hAt(pts[i].x, pts[i].y) - .4) + lift, z); uv.push((k + 1) / 2, acc / 8); }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 2; j++) { const k = i * 3 + j; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
}
function buildGhula() {
  const cx = village.x, cz = village.z, J = jawfStyles().jawf;
  // the village: old stone tower houses and newer block houses (where the real houses are, when the map has them)
  const real = realHouses(() => Math.random() < .6 ? (Math.random() < .7 ? 0 : 2) : J[(Math.random() * J.length) | 0], { R: LV.flatR + 70, max: 80, floors: () => 2 + (Math.random() * 3 | 0) });
  for (let i = 0, n = 0; i < 1500 && n < (real ? 0 : 26); i++) {
    const a = rnd(0, PI * 2), r = rnd(10, LV.flatR - 8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6.5, 9), d = rnd(6.5, 9);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 2.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 2.5)) continue;
    buildHouse(x, z, w, d, 2 + (Math.random() * 3 | 0), Math.random() < .6 ? (Math.random() < .7 ? 0 : 2) : J[(Math.random() * J.length) | 0]); n++;
  }
  // Beit Sayel: the first village on the road into al-Ghula, with a blue road sign at its edge;
  // across the road, al-Tair fuel station (canopy, pumps, kiosk, sign)
  {
    const board = (txt, sub, bg, w0, h0, par, y) => {
      const tex = canvasTex(512, 192, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#fff'; g.font = '800 66px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
        g.fillText(txt, w / 2, h / 2 - 18, w - 50); g.font = '600 34px Arial'; g.direction = 'ltr'; g.fillText(sub, w / 2, h / 2 + 50, w - 50);
      });
      const gm = mat(0x8a8d90), bd = box(w0, h0, .08, gm, 0, y, 0, par); bd.material = [gm, gm, gm, gm, new THREE.MeshStandardMaterial({ map: tex, roughness: .5 }), gm]; return bd;
    };
    const ux = roadB.x - roadA.x, uz = roadB.y - roadA.y, L = Math.hypot(ux, uz), dx = ux / L, dz = uz / L, face = Math.atan2(-dx, -dz);
    const px = roadA.x + ux * .3 + dz * 26, pz = roadA.y + uz * .3 - dx * 26;
    for (let i = 0, n = 0; i < 400 && n < 9; i++) {
      const a = rnd(0, PI * 2), r = rnd(3, 24), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (segDist(x, z, roadA, roadB)[0] < 9 || houses.some(o => Math.hypot(o.x - x, o.z - z) < 10)) continue;
      buildHouse(x, z, rnd(6.5, 9), rnd(6.5, 9), 2 + (Math.random() * 3 | 0), Math.random() < .6 ? 0 : J[(Math.random() * J.length) | 0]); n++;
    }
    const sx = roadA.x + ux * .22 + dz * 6, sz = roadA.y + uz * .22 - dx * 6;
    const sg = new THREE.Group(); sg.position.set(sx, hAt(sx, sz), sz); sg.rotation.y = face; scene.add(sg);
    for (const o of [-1.3, 1.3]) box(.1, 2.6, .1, mat(0x8a8d90), o, 1.3, 0, sg);
    board('قرية بيت صايل', 'Bait Sayel', '#1d4f9a', 3.2, 1.2, sg, 2.9);
    LV.spots = { sign: [sx, sz, face] };
    // fuel station on the other side of the road
    const fx = roadA.x + ux * .26 - dz * 16, fz = roadA.y + uz * .26 + dx * 16, fy = hAt(fx, fz);
    const st = new THREE.Group(); st.position.set(fx, fy, fz); st.rotation.y = Math.atan2(dz, -dx); scene.add(st);
    box(16, .25, 12, mat(0x6e6e70), 0, .1, 0, st);                                   // concrete forecourt
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 3], [5, 3]]) box(.4, 4.6, .4, mat(0xf2f2ee), x, 2.4, z, st);
    box(12.5, .6, 8.5, mat(0xf4f4f0), 0, 5, 0, st); box(12.6, .3, 8.6, mat(0x1f8a4c), 0, 4.65, 0, st); // canopy with green band
    for (const x of [-2.5, 2.5]) { box(.8, 1.5, .5, mat(0xe9e6de), x, .95, 0, st); box(.82, .35, .52, mat(0x1f8a4c), x, 1.5, 0, st); box(.3, .25, .02, mat(0x111111), x, 1.2, .26, st); }
    box(7, 3.2, 4, mat(0xe8e2d4), 0, 1.6, -8, st); box(7.2, .3, 4.2, mat(0x1f8a4c), 0, 3.3, -8, st); // kiosk
    box(1.2, 2.2, .05, mat(0x2b3b44), 0, 1.1, -5.98, st);
    const pole = new THREE.Group(); pole.position.set(7.5, 0, 5.5); st.add(pole);
    box(.25, 5.5, .25, mat(0x8a8d90), 0, 2.75, 0, pole);
    board('محطة الطير للمحروقات', 'AL-TAIR FUEL STATION', '#1f8a4c', 4.4, 1.6, pole, 6.2).rotation.y = 0;
    addSolid(fx, fz, 3.6, 3.6, fy - 1, fy + 3.2);
  }
  // hamlets, fields and greenhouses across the plain
  // plastic greenhouse tunnels: dusty, milky sheeting over galvanised hoops, closed at both ends (the hoops of all of them are one mesh)
  const ghM = new THREE.MeshStandardMaterial({ color: 0xd3d0c4, roughness: .6, transparent: true, opacity: .72, side: THREE.DoubleSide }), ghHoops = [];
  for (let i = 0, f = 0, hh = 0, gh = 0; i < 3000 && (f < 40 || hh < 24 || gh < 14); i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR + 6, 280), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 15 || Math.abs(z) > PLAY - 15 || segDist(x, z, roadA, roadB)[0] < 10 || inStreet(x, z, 4)) continue;
    const sl = Math.abs(hAt(x + 6, z) - hAt(x - 6, z)) + Math.abs(hAt(x, z + 6) - hAt(x, z - 6));
    if (sl > 3) continue;
    const k = Math.random();
    if (k < .55 && f < 40) { fieldPatch(x, z, rnd(16, 34), rnd(12, 26), rnd(0, PI), Math.random() < .5 ? 0 : 1); f++; }
    else if (k < .8 && gh < 14) { // plastic greenhouse tunnels
      if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 16)) continue;
      const ang = rnd(0, PI), y = hAt(x, z), L = rnd(14, 24), tg = new THREE.CylinderGeometry(2.6, 2.6, L, 12, 1, true, 0, PI);
      tg.rotateZ(PI / 2); const t = new THREE.Mesh(tg, ghM); t.rotation.y = ang; t.position.set(x, y - .2, z); t.castShadow = true; scene.add(t); gh++;
      for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(2.6, 12, 0, PI), ghM); e.rotation.y = ang + PI / 2; e.position.set(x + Math.cos(ang) * sx * L / 2, y - .2, z - Math.sin(ang) * sx * L / 2); scene.add(e); } // the two end walls
      for (let hx = -L / 2; hx <= L / 2 + .01; hx += L / Math.round(L / 2.2)) { const hg = new THREE.TorusGeometry(2.62, .035, 4, 14, PI); hg.rotateY(PI / 2); hg.translate(hx, 0, 0);
        hg.applyMatrix4(new THREE.Matrix4().makeRotationY(ang).setPosition(x, y - .2, z)); ghHoops.push(hg); }
    } else if (hh < 24) {
      if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 14)) continue;
      buildHouse(x, z, rnd(6.5, 9), rnd(6.5, 9), 2 + (Math.random() * 2 | 0), Math.random() < .5 ? 0 : J[(Math.random() * J.length) | 0]); hh++;
    }
  }
  if (ghHoops.length) { const hm = new THREE.Mesh(mergeGeometries(ghHoops), new THREE.MeshStandardMaterial({ color: 0x8d9290, roughness: .45, metalness: .6 })); hm.castShadow = true; scene.add(hm); }
  // Naqil al-Ghula: switchbacks up the steepest face near the village
  let best = null, bs = 0;
  for (let k = 0; k < 48; k++) for (const r of [120, 160, 200]) {
    const a = k / 48 * PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 40 || Math.abs(z) > PLAY - 40) continue;
    const gxv = hAt(x + 8, z) - hAt(x - 8, z), gzv = hAt(x, z + 8) - hAt(x, z - 8), g = Math.hypot(gxv, gzv);
    if (g > bs) { bs = g; best = { x, z, ux: gxv / g, uz: gzv / g }; }
  }
  if (best && bs > 4) {
    const pts = [], px = -best.uz, pz = best.ux;
    let x = best.x - best.ux * 40, z = best.z - best.uz * 40;
    for (let leg = 0; leg < 7; leg++) {
      const sd = leg % 2 ? -1 : 1;
      for (let t = 0; t <= 1; t += .1) pts.push(new THREE.Vector2(x + px * sd * (t - .5) * 50 + best.ux * t * 10, z + pz * sd * (t - .5) * 50 + best.uz * t * 10));
      x += best.ux * 12; z += best.uz * 12;
      for (let t = 0; t <= 1; t += .25) { const a = (t - .5) * PI; pts.push(new THREE.Vector2(x - best.ux * 2 + px * sd * 25 + px * sd * Math.cos(a) * 5, z - best.uz * 2 + pz * sd * 25 + pz * sd * Math.cos(a) * 5)); }
    }
    layPath(pts, 3.4, asphaltTex);
  }
}
// ---- Al-Jawf: Al-Hazm (concrete desert town on the Marib road) and Barat al-Anan (mud tower houses) ----
function jawfStyles() {
  const S = regionStyles();
  if (!S.jawf) {
    S.jawf = [[222, 208, 182], [206, 202, 194], [232, 226, 212], [214, 196, 160], [200, 212, 204], [218, 212, 210]].map(base => {
      const u = fmat(facadeTex({ base, streak: true, win: 'small', cols: 2, ww: 22, wh: 26, wy: 44, trim: '#f1ede4' }));
      return { g: fmat(arcadeTex({ base: [base[0] - 10, base[1] - 10, base[2] - 10] })), u, u2: u, sb: 0, maf: .2, crown: false, pm: pmat(hex([base[0] - 18, base[1] - 18, base[2] - 18])), par: .8, col: base, fh: 3.3, gh: 3.8 };
    });
    // zabur: courses of puddled mud, each course slightly proud, small windows framed in white gypsum
    const zab = facadeCanvas(256, 256, (g, w, h) => {
      plasterFill(g, w, h, [150, 123, 94], true);
      for (let y = 0; y < h; y += 26) { g.fillStyle = 'rgba(60,35,15,.24)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,230,190,.16)'; g.fillRect(0, y + 4, w, 3); }
      for (let f = 0; f < 2; f++) for (let b = 0; b < 2; b++) { const cx = (b + .5) * w / 2, top = f * 128 + 46; g.fillStyle = '#e6dcc8'; g.fillRect(cx - 15, top - 6, 30, 40); pane(g, cx, top, 20, 29, 'mud', f * 2 + b); }
    });
    S.color = [[236, 190, 196], [176, 206, 226], [238, 214, 140], [244, 242, 236], [180, 220, 196], [240, 196, 160], [214, 214, 230]].map(base => {
      const u = fmat(facadeTex({ base, streak: true, win: 'small', cols: 3, ww: 20, wh: 24, wy: 44, trim: '#ffffff' }));
      return { g: fmat(arcadeTex({ base: [base[0] - 16, base[1] - 16, base[2] - 16] })), u, u2: u, sb: 0, maf: .15, crown: false, pm: pmat(hex(base)), par: .8, col: base, fh: 3.2, gh: 3.8 };
    });
    zab.userData.win = { cols: 2, w: 20 / 256 * 7, y0: 1 - 75 / 128, y1: 1 - 46 / 128, kind: 'mud' };
    const zu = fmat(zab);
    S.zabur = { old: true, g: zu, u: zu, u2: zu, sb: 0, maf: 0, crown: false, pm: pmat(0x957b5e), par: .9, col: [152, 116, 80], fh: 3.0, gh: 3.2 };
  }
  return S;
}
function buildHazm() {
  const S = jawfStyles(), cx = village.x, cz = village.z;
  // concrete blocks where the real town's buildings stand, cut by the main road
  const real = realHouses(() => S.jawf[(Math.random() * S.jawf.length) | 0], { R: LV.flatR + 90, max: 150, floors: () => 1 + (Math.random() * 3 | 0) + (Math.random() < .2 ? 1 : 0) });
  for (let i = 0, n = 0; i < 1600 && n < (real ? 0 : 46); i++) {
    const a = rnd(0, PI * 2), r = rnd(12, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(8, 12), d = rnd(8, 12);
    if (segDist(x, z, roadA, roadB)[0] < 9 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 3.5)) continue;
    buildHouse(x, z, w, d, 1 + (Math.random() * 3 | 0) + (Math.random() < .2 ? 1 : 0), S.jawf[(Math.random() * S.jawf.length) | 0]); n++;
  }
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx + pp.x * 26 - u.x * 10, cz + pp.y * 26 - u.y * 10, 16, 12, [[0, 0, 3.4]], true);
  for (let i = 0; i < 5; i++) { const a = rnd(0, PI * 2), r = rnd(LV.flatR + 30, 220), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) < PLAY - 20 && Math.abs(z) < PLAY - 20 && segDist(x, z, roadA, roadB)[0] > 14) tent(x, z, rnd(0, 3)); }
}
// ---- Haraz: tall tower houses of dressed brown stone packed on the mountain top, rows of small windows
// framed in white gypsum with a little round fanlight, plain stone parapets; stepped field terraces below ----
function harazStyles() {
  const R = regionStyles();
  if (!R.haraz) {
    const up = (base, mor, seed) => facadeCanvas(256, 256, (g, w, h) => {
      stoneFill(g, w, h, base, 5.5, mor, 'stone');
      for (let f = 0; f < 2; f++) for (let b = 0; b < 3; b++) {
        if ((seed + f * 3 + b) % 7 === 3) continue; // the odd blank bay
        const cx = (b + .5) * w / 3 + ((seed * 7 + f * 5 + b * 3) % 9 - 4), top = f * 128 + 50, ww = 15, wh = 24;
        g.fillStyle = '#ece6da'; g.fillRect(cx - ww / 2 - 5, top - 5, ww + 10, wh + 9);            // gypsum frame
        g.beginPath(); g.arc(cx, top - 6, ww / 2 + 4, PI, 0); g.fill();                         // round fanlight frame
        g.fillStyle = '#5d4835'; g.fillRect(cx - ww / 2, top, ww, wh); glass(g, cx - ww / 2 + 1.2, top + 1.2, ww - 2.4, wh - 2.4, seed + f * 3 + b); opening(g, cx - ww / 2, top, ww, wh); // the glazed opening
        g.fillStyle = (seed + b + f) % 3 ? '#e9e3d6' : '#c9a94a'; g.beginPath(); g.arc(cx, top - 6, ww / 2, PI, 0); g.fill(); // alabaster / tinted glass
        g.fillStyle = '#5d4835'; g.fillRect(cx - .8, top, 1.6, wh); g.fillRect(cx - ww / 2, top + wh / 2, ww, 1.4);        // shutter frame
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(cx - ww / 2 - 5, top + wh + 4, ww + 10, 2);    // sill shadow
      }
      g.fillStyle = 'rgba(236,230,218,.55)'; g.fillRect(0, 2, w, 2.5); g.fillRect(0, 130, w, 2.5);  // thin lime course between storeys
    });
    const gr = (base, mor) => facadeCanvas(256, 128, (g, w, h) => {
      stoneFill(g, w, h, base, 11, mor);
      for (const cx of [48, 208]) { g.fillStyle = '#ddd5c6'; g.fillRect(cx - 6, 40, 12, 18); g.fillStyle = '#120c08'; g.fillRect(cx - 3, 43, 6, 13); opening(g, cx - 3, 43, 6, 13); } // slit windows
    });
    const P = [[[178, 148, 108], '#7a6248'], [[164, 136, 100], '#6c5640'], [[188, 160, 120], '#836a4e'], [[154, 130, 100], '#64503c']];
    R.haraz = P.map(([base, mor], i) => {
      const u = relief(up(base, mor, i * 3)), u2 = relief(up(base.map(v => v + 6), mor, i * 3 + 1)); u.userData.cols = u2.userData.cols = 3;
      return { old: true, g: relief(gr(base.map(v => v - 14), mor), .97), u, u2, sb: .12, maf: .3, crown: false, pm: pmat(hex(base.map(v => v - 8))), par: .7, col: base, fh: 3.0, gh: 3.6, topN: 1 };
    });
  }
  return R.haraz;
}
function buildHaraz() {
  const S = harazStyles(), cx = village.x, cz = village.z;
  // the real houses scattered over the slopes, and the packed village on the crest
  realHouses(() => S[(Math.random() * S.length) | 0], { r0: LV.flatR - 4, R: 300, max: 70, slope: 1.1, floors: () => 2 + (Math.random() * 3 | 0) });
  // packed tight like the mountain villages: narrow lanes, taller houses toward the crest
  for (let i = 0, n = 0; i < 2400 && n < 30; i++) {
    const a = rnd(0, PI * 2), r = Math.sqrt(Math.random()) * (LV.flatR - 12) + 4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 9), d = rnd(6, 9);
    if (segDist(x, z, roadA, roadB)[0] < 7 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.3 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.3)) continue;
    const fl = 3 + (Math.random() * 3 | 0) + (r < 25 ? 1 + (Math.random() * 2 | 0) : 0);
    buildHouse(x, z, w, d, fl, S[(Math.random() * S.length) | 0]); n++;
  }
  // dry-stone field terraces stepping down the slopes around the village
  const tm = stoneWallMat(), green = new THREE.MeshStandardMaterial({ color: 0x6f7f3c, roughness: 1 });
  for (let ring = 0; ring < 7; ring++) {
    const R0 = LV.flatR + 6 + ring * 9;
    for (let a = 0; a < PI * 2; a += 7 / R0) {
      const x = cx + Math.cos(a) * R0, z = cz + Math.sin(a) * R0;
      if (segDist(x, z, roadA, roadB)[0] < 10 || Math.abs(x) > PLAY - 6 || Math.abs(z) > PLAY - 6) continue;
      const tx = -Math.sin(a) * 3.6, tz = Math.cos(a) * 3.6, y0 = hAt(x + tx, z + tz), y1 = hAt(x - tx, z - tz); if (Math.abs(y0 - y1) > 1.1) continue; // a wall follows the contour; none across the slope
      const y = Math.min(hAt(x, z), (y0 + y1) / 2), wall = texBox(7.4, 1.3, .6, tm, tm, x, y + .05, z, 2.2, 1.3); wall.rotation.set(0, -a + PI / 2, Math.atan2(y0 - y1, 7.2)); wall.castShadow = wall.receiveShadow = true;
      if (Math.random() < .35) { const c = box(rnd(1.2, 2.5), .5, rnd(.8, 1.6), green, x + Math.cos(a) * 2, hAt(x + Math.cos(a) * 2, z + Math.sin(a) * 2) + .2, z + Math.sin(a) * 2); c.rotation.y = rnd(0, 3); }
    }
  }
}
function buildAnan() {
  const S = jawfStyles(), cx = village.x, cz = village.z;
  for (let i = 0, n = 0; i < 1600 && n < 30; i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 8.5), d = rnd(6, 8.5);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 2 && Math.abs(o.z - z) < (o.d + d) / 2 + 2)) continue;
    buildHouse(x, z, w, d, 3 + (Math.random() * 4 | 0), S.zabur); n++;
  }
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx - pp.x * 20 - u.x * 8, cz - pp.y * 20 - u.y * 8, 13, 10, [[0, 0, 3]], true);
}

// ---- Amran: black basalt houses with white gypsum window frames, packed around the old town on the wide plain ----
function buildAmran() {
  const H = harazStyles(), cx = village.x, cz = village.z;
  // few styles on purpose: every style is its own set of materials, and so its own draw calls
  const pick = r => r < 55 ? (Math.random() < .75 ? 1 : H[(Math.random() * 2) | 0]) : (Math.random() < .55 ? 1 : 0);
  const real = realHouses(pick, { R: LV.flatR + 110, max: 170, gap: 1.6, floors: r => r < 55 ? 3 + (Math.random() * 3 | 0) : 1 + (Math.random() * 3 | 0) });
  for (let i = 0, n = 0; i < 2000 && n < (real > 40 ? 0 : 50); i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6.5, 9), d = rnd(6.5, 9);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.6 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.6)) continue;
    buildHouse(x, z, w, d, 3 + (Math.random() * 3 | 0), pick(r)); n++;
  }
  osmStreets(LV.flatR + 110, true);
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx + pp.x * 22 - u.x * 6, cz + pp.y * 22 - u.y * 6, 15, 12, [[0, 0, 3.2]], true);
}
// ---- Sa'dah: tall houses of puddled mud (zabur), course on course, inside the old mud wall; rough mountains around ----
function buildSaada() {
  const S = jawfStyles(), cx = village.x, cz = village.z;
  const pick = r => r < 70 || Math.random() < .7 ? S.zabur : S.jawf[0];
  const real = realHouses(pick, { R: LV.flatR + 100, max: 160, gap: 1.4, slope: 1, floors: r => r < 60 ? 3 + (Math.random() * 3 | 0) : 2 + (Math.random() * 2 | 0) });
  for (let i = 0, n = 0; i < 2000 && n < (real > 40 ? 0 : 40); i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 8.5), d = rnd(6, 8.5);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.5)) continue;
    buildHouse(x, z, w, d, 3 + (Math.random() * 4 | 0), S.zabur); n++;
  }
  // the old town wall: mud courses with round towers, open where the road runs in
  const wm = S.zabur.g, R = LV.innerR + 6, tw = mat(0x94704c);
  for (let a = 0; a < PI * 2; a += 6 / R) {
    const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
    if (segDist(x, z, roadA, roadB)[0] < 9 || houses.some(o => Math.abs(o.x - x) < o.w / 2 + 1 && Math.abs(o.z - z) < o.d / 2 + 1) || inStreet(x, z, 2)) continue;
    const y = hAt(x, z), m = box(6.4, 5, 1.4, wm, x, y + 2, z); m.rotation.y = -a + PI / 2; addSolid(x, z, 1.6, 1.6, y - 1, y + 4.6);
    if (Math.random() < .14) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 7.5, 10), tw); t.position.set(x, y + 3.2, z); scene.add(t); addSolid(x, z, 2.2, 2.2, y - 1, y + 7); }
  }
  osmStreets(LV.flatR + 60);
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx - pp.x * 18 + u.x * 4, cz - pp.y * 18 + u.y * 4, 15, 12, [[-3, 0, 3], [3, 0, 3], [0, 0, 3.6]], true); // the Hadi mosque's domes
}
// ---- Al-Hudaydah: white Tihama houses with wooden roshan balconies, palms along the corniche, and the port on the Red Sea ----
let port = null;
function buildHodeidah() {
  const A = regionStyles().aden, S = jawfStyles(), cx = village.x, cz = village.z;
  const pick = () => Math.random() < .6 ? A[(Math.random() * Math.min(3, A.length)) | 0] : S.color[(Math.random() * Math.min(2, S.color.length)) | 0];
  const real = realHouses(pick, { R: LV.flatR + 110, max: 170, gap: 1.8, floors: () => 1 + (Math.random() * 3 | 0) + (Math.random() < .15 ? 2 : 0) });
  for (let i = 0, n = 0; i < 2000 && n < (real > 40 ? 0 : 50); i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(7, 11), d = rnd(7, 11);
    if (hAt(x, z) < seaY + 1.2 || segDist(x, z, roadA, roadB)[0] < 9 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 2 && Math.abs(o.z - z) < (o.d + d) / 2 + 2)) continue;
    buildHouse(x, z, w, d, 1 + (Math.random() * 3 | 0), pick()); n++;
  }
  osmStreets(LV.flatR + 110, true);
  // the shore nearest the town: the port is built there
  let best = null;
  for (let k = 0; k < 48; k++) {
    const a = k / 48 * PI * 2;
    for (let r = 30; r < 280; r += 4) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) > PLAY - 30 || Math.abs(z) > PLAY - 30) break; if (hAt(x, z) < seaY - .5) { if (!best || r < best.r) best = { a, r, x, z }; break; } }
  }
  if (best) {
    const a = best.a, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, qx = cx + ux * (best.r - 6), qz = cz + uz * (best.r - 6), qy = Math.max(seaY + 1.4, hAt(qx, qz));
    const conc = mat(0xb9b5aa), yard = mat(0x8e8a82), yaw = Math.atan2(ux, uz);
    // quay: a long concrete apron running along the shore, a pier reaching out to sea
    const quay = box(90, 1.6, 22, conc, qx, qy - .6, qz); quay.rotation.y = yaw + PI / 2;
    const pier = box(10, 1.6, 60, conc, qx + ux * 36, qy - .6, qz + uz * 36); pier.rotation.y = yaw;
    for (const s of [-1, 1]) { const b = box(.5, .6, 60, mat(0xd9b21f), qx + ux * 36 + vx * s * 4.7, qy + .5, qz + uz * 36 + vz * s * 4.7); b.rotation.y = yaw; } // yellow kerbs
    // container stacks in the yard behind the quay
    const CC = [0x2b5d8a, 0xb23b2c, 0x2f7a4a, 0xc9822a, 0xe2ddd2, 0x6b4a8a].map(c => mat(c));
    for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
      const lx = -30 + col * 9, lz = -14 - row * 5, x = qx + vx * lx + ux * lz, z = qz + vz * lx + uz * lz, y = Math.max(seaY + 1.4, hAt(x, z));
      if (hAt(x, z) < seaY + .4 || houses.some(o => Math.hypot(o.x - x, o.z - z) < 9)) continue;
      box(8.5, .2, 4.4, yard, x, y + .05, z).rotation.y = yaw + PI / 2;
      const h = 1 + (Math.random() * 3 | 0);
      for (let k = 0; k < h; k++) { const c = box(6.1, 2.55, 2.45, CC[(Math.random() * CC.length) | 0], x, y + 1.3 + k * 2.6, z); c.rotation.y = yaw + PI / 2 + rnd(-.03, .03); }
      addSolid(x, z, 3.2, 3.2, y - 1, y + h * 2.6);
    }
    // ship-to-shore gantry cranes on the quay edge
    const steel = mat(0xd8a21c), dark = mat(0x3a3a38);
    for (const lx of [-28, 0, 28]) {
      const x = qx + vx * lx + ux * 6, z = qz + vz * lx + uz * 6, g = new THREE.Group(); g.position.set(x, qy, z); g.rotation.y = yaw; scene.add(g);
      for (const [sx, sz] of [[-4, -5], [4, -5], [-4, 5], [4, 5]]) box(.8, 24, .8, steel, sx, 12, sz, g);
      box(9, 1.2, 1, steel, 0, 23, -5, g); box(9, 1.2, 1, steel, 0, 23, 5, g);
      box(1.6, 1.6, 44, steel, 0, 25, 8, g);                   // the boom out over the water
      box(3.4, 2.4, 3.4, dark, 0, 23.4, 2, g);                 // trolley house
      box(.08, 14, .08, dark, 0, 17, 16, g); box(3, .4, 2.4, dark, 0, 10, 16, g); // hoist and spreader
      addSolid(x, z, 5, 6, qy - 1, qy + 26);
    }
    // warehouses
    for (const lx of [-40, 40]) {
      const x = qx + vx * lx - ux * 26, z = qz + vz * lx - uz * 26; if (hAt(x, z) < seaY + .5) continue;
      const y = hAt(x, z), w = box(26, 8, 14, mat(0xcfc8b8), x, y + 3.8, z); w.rotation.y = yaw + PI / 2; box(26.4, .5, 14.4, mat(0x7c8a90), x, y + 8, z).rotation.y = yaw + PI / 2;
      addSolid(x, z, 8, 8, y - 1, y + 8);
    }
    // a freighter alongside the pier, dhows in the harbour
    makeBoat(qx + ux * 40 + vx * 16, qz + uz * 40 + vz * 16, yaw, 2.6);
    port = { x: qx, z: qz, ux, uz, vx, vz, y: qy };
  }
  seaBoats(6);
  // palms along the corniche
  for (let i = 0, n = 0; i < 900 && n < 40; i++) {
    const a = rnd(0, PI * 2), r = rnd(40, 240), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = hAt(x, z);
    if (y < seaY + .8 || y > seaY + 3.5 || houses.some(o => Math.hypot(o.x - x, o.z - z) < 7) || inStreet(x, z, 2)) continue;
    palm(x, z, rnd(6, 10)); n++;
  }
  whiteMosque(cx + rnd(-20, 20), cz + rnd(-20, 20), 16, 12, [[0, 0, 3.4]], true);
}
// street fighters: on the sidewalks, on parked cars and on shop roofs
function spawnStreet() {
  for (const c of street.cars) c.t = spawnCar(c);
  if (!street.on) return;
  const sp = street.spots.slice().sort(() => Math.random() - .5);
  for (let i = 0; i < Math.min(6, sp.length); i++) spawnNpc('enemy', i % 2 ? 'merc' : 'smug', sp[i][0], sp[i][1]);
  street.cars.filter(c => c.t).sort((a, b) => (b.type === 'van' || b.type === 'pickup' || b.type === 'suv') - (a.type === 'van' || a.type === 'pickup' || a.type === 'suv') || Math.random() - .5).slice(0, 4).forEach(c => { const n = spawnNpc('enemy', 'smug', c.t.pos.x, c.t.pos.z, { y: c.t.pos.y + c.t.top }); n.onCar = c.t; });
  street.shops.filter(h => !h.dead).sort(() => Math.random() - .5).slice(0, 3).forEach(h => spawnNpc('enemy', 'merc', h.spot[0], h.spot[1], { y: h.top }));
  // a technical patrolling the market street; it chases you when it sees you
  for (let i = 0; i < (LV.chase ?? 1); i++) {
    const sQ = street.s1 - 8 - i * 30, Q = streetPt(sQ, laneLat(sQ, i % 2 ? 1 : -1));
    const t = spawnTruck(Q.x, Q.y, street.ang + PI, 'enemy', [0x9a8a6a, 0x5c5e52][i % 2]);
    t.gunner = spawnNpc('enemy', 'smug', t.pos.x, t.pos.z); t.gunner.truck = t; t.drive = true; t.wp = 0;
  }
}

// ---- Hajjah: tall dressed-stone tower houses strung along the steep ridge, terraces falling away below; Al-Qahira castle crowns the summit ----
function buildHajjah() {
  const H = harazStyles(), cx = village.x, cz = village.z;
  const pick = r => H[r < 60 ? (Math.random() < .7 ? 0 : 2) : (Math.random() < .6 ? 2 : 0)];
  const nearFort = (x, z) => Math.hypot(x - castle.x, z - castle.z) < 36;
  const real = realHouses(pick, { R: LV.flatR + 110, max: 170, gap: 1.5, slope: 1.1, skip: nearFort, floors: r => r < 60 ? 3 + (Math.random() * 3 | 0) : 2 + (Math.random() * 3 | 0) });
  for (let i = 0, n = 0; i < 2000 && n < (real > 40 ? 0 : 46); i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 8.5), d = rnd(6, 8.5);
    if (nearFort(x, z) || segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.5)) continue;
    buildHouse(x, z, w, d, 3 + (Math.random() * 3 | 0), pick(r)); n++;
  }
  osmStreets(LV.flatR + 110, true);
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx - pp.x * 22 - u.x * 6, cz - pp.y * 22 - u.y * 6, 14, 11, [[0, 0, 3]], true);
}
// ---- Dhamar: a wide high plateau ringed by dark volcanic cones; old quarters of stone and fired brick with minarets, a main road with checkpoints ----
function buildDhamar() {
  const H = harazStyles(), cx = village.x, cz = village.z;
  const pick = r => H[r < 55 ? (Math.random() < .6 ? 3 : 1) : (Math.random() < .5 ? 1 : 3)];
  const real = realHouses(pick, { R: LV.flatR + 120, max: 175, gap: 1.6, floors: r => r < 55 ? 2 + (Math.random() * 3 | 0) : 1 + (Math.random() * 3 | 0) });
  for (let i = 0, n = 0; i < 2000 && n < (real > 40 ? 0 : 50); i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(7, 10), d = rnd(7, 10);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.6 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.6)) continue;
    buildHouse(x, z, w, d, 2 + (Math.random() * 3 | 0), pick(r)); n++;
  }
  osmStreets(LV.flatR + 120, true);
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx + pp.x * 24 - u.x * 4, cz + pp.y * 24 - u.y * 4, 16, 12, [[0, 0, 3.4]], true);
  whiteMosque(cx - pp.x * 30 + u.x * 26, cz - pp.y * 30 + u.y * 26, 12, 10, [[0, 0, 2.8]], true);
}

export { buildHajjah, buildDhamar, buildAmran, buildSaada, buildHodeidah, port, palm, fieldTex, fieldMats, fieldPatch, paveYellow, pavedDisc, flagPole, layPath, buildGhula, jawfStyles, buildHazm, harazStyles, buildHaraz, buildAnan, spawnStreet };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  buildAnan: { get: () => buildAnan, enumerable: true },
  buildGhula: { get: () => buildGhula, enumerable: true },
  buildHaraz: { get: () => buildHaraz, enumerable: true },
  buildHazm: { get: () => buildHazm, enumerable: true },
  buildAmran: { get: () => buildAmran, enumerable: true },
  buildHajjah: { get: () => buildHajjah, enumerable: true },
  buildDhamar: { get: () => buildDhamar, enumerable: true },
  paveDark: { get: () => asphaltTex, enumerable: true },
  harazStyles: { get: () => harazStyles, enumerable: true },
  buildSaada: { get: () => buildSaada, enumerable: true },
  buildHodeidah: { get: () => buildHodeidah, enumerable: true },
  port: { get: () => port, enumerable: true },
  fieldPatch: { get: () => fieldPatch, enumerable: true },
  flagPole: { get: () => flagPole, enumerable: true },
  jawfStyles: { get: () => jawfStyles, enumerable: true },
  palm: { get: () => palm, enumerable: true },
  paveYellow: { get: () => paveYellow, enumerable: true },
  pavedDisc: { get: () => pavedDisc, enumerable: true },
});
