// src/vehicles/tanks.js — the invaders' battle tanks: they roll along the avenue on their tracks, stop, swing the turret and shell you and
// your squad. Bullets ring off the armour; rockets, guided missiles, the tactical missile, bombs and the drone get through it, and a hit from
// behind counts half as much again. A destroyed tank cooks off: the turret is thrown into the air and a jet of flame stands over the hull.
// Everything is worked out in tank space: ground at y = 0, nose to +z. Offline battles only, like the aircraft.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { LV, NIGHT, PI, camera, canvasTex, clamp, isTouch, rnd, scene, later } from '../core.js';
import { PLAY, hAt, seaY, solids } from '../levels/terrain.js';
import { groundLift, street, streetPt, streetS, laneLat } from '../levels/streets.js';
import { explode, puff, shake, sup, __set_shake } from '../fx.js';
import { AC, master, noise, sfx } from '../audio.js';
import { npcs, spawnNpc } from '../characters.js';
import { los } from '../weapons/rays.js';
import { player } from '../weapons/player.js';
import { trucks, placeTruck, hurtTruck } from './trucks.js';
import { enemyTotal, __set_enemyTotal } from '../levels/spawn.js';

const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _p = new V3(), _q = new THREE.Quaternion();
const HP = 850, TY = 1.5, tanks = [], tossed = [];
const SAND = 0x9c8862, SAND2 = 0x84724f, RUB = 0x1b1a18, STEEL = 0x3a3833, GUNM = 0x6f6248, BAG = 0x6d6a4c, BAG2 = 0x8a7450, GLASS = 0x10181c, RED = 0x5a1410, LAMP = 0xcfc8a8;

// ---------- the model ----------
const col = new THREE.Color();
function paint(g, c, y0) { // one merged mesh per moving part: the colour and the height over the ground travel with the vertices
  if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, a = new Float32Array(n * 3), h = new Float32Array(n); col.set(c);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; h[i] = g.attributes.position.getY(i) + y0; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('tkH', new THREE.BufferAttribute(h, 1)); return g;
}
function kit(y0) {
  const L = [], add = (g, c) => { L.push(paint(g, c, y0)); };
  return {
    add, mesh: m => { const o = new THREE.Mesh(mergeGeometries(L), m); o.castShadow = o.receiveShadow = true; return o; },
    box: (w, h, d, x, y, z, c = SAND, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); add(g, c); },
    // axis: 'x' across, 'y' up, 'z' along the gun (r0 is the front end there)
    cyl: (r0, r1, l, ax, x, y, z, c = SAND, n = 14) => { const g = new THREE.CylinderGeometry(r0, r1, l, n); if (ax === 'x') g.rotateZ(PI / 2); if (ax === 'z') g.rotateX(PI / 2); g.translate(x, y, z); add(g, c); },
    // a side profile [z, y] drawn across the width, edges bevelled
    ext: (pts, w, c = SAND, bev = .03, x = 0) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 }); g.rotateY(-PI / 2); g.translate(x + w / 2 - bev, 0, 0); add(g, c); },
    // sloped armour: a floor outline [x, z] and a roof outline with as many points
    loft: (lo, hi, yl, yh, c = SAND) => { const P = [], tri = (a, b, d) => P.push(...a, ...b, ...d), n = lo.length, A = lo.map(([x, z]) => [x, yl, z]), B = hi.map(([x, z]) => [x, yh, z]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } for (let i = 1; i < n - 1; i++) { tri(B[0], B[i], B[i + 1]); tri(A[0], A[i + 1], A[i]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); add(g, c); },
    tube: (pts, r, c) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), 18, r, 5), c),
  };
}
const spots = (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const x = rnd(0, n), y = rnd(0, n), r = rnd(2, 26), v = Math.random() < .5 ? 0 : 255; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${v},${v},${v},.22)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
let MAT = null, PROTO = null;
function mats() {
  if (MAT) return MAT;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: .08 });
  m.onBeforeCompile = s => { // desert paint: sun-bleached patches, dust lying on top, dried mud below, rain streaks down the plates, a cast-steel grain
    s.uniforms.tkN = { value: spots };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tkH; varying float vH; varying vec3 vTP, vTN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = tkH; vTP = position; vTN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vTP, vTN; uniform sampler2D tkN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 an = abs(vTN); vec2 tu = an.y > .6 ? vTP.xz : an.x > an.z ? vTP.zy : vTP.xy;
        float a = texture2D(tkN, tu * .23).r, b = texture2D(tkN, tu * 1.1 + .3).r, st = texture2D(tkN, vec2((tu.x + tu.y * .03) * 1.7, tu.y * .12)).r;
        diffuseColor.rgb *= .74 + .5 * a; diffuseColor.rgb *= 1. - .38 * smoothstep(.52, .72, st) * step(an.y, .6) * .55;
        float cm = texture2D(tkN, tu * .085 + .17).r + (a - .5) * .5; if (vH > .55) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.56, .47, .42), smoothstep(.535, .565, cm) * .85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .06, .05), smoothstep(.7, .76, b) * smoothstep(.5, .62, a) * .6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .31, .20), clamp(smoothstep(.5, 1., vTN.y) * (.15 + .5 * b), 0., .6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .155, .10), clamp(smoothstep(1.15, .35, vH + (b - .5) * .9) * .7, 0., .7));
        diffuseColor.rgb *= mix(.45, 1., smoothstep(-.9, -.1, vTN.y)); }`);
  };
  m.customProgramCacheKey = () => 'tank';
  const tr = canvasTex(64, 64, (g, w) => { g.fillStyle = '#2b2722'; g.fillRect(0, 0, w, w); // one shoe: two rubber pads, the gap to the next, the end connectors
    g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, w, 9); g.fillStyle = '#4b443a'; g.fillRect(5, 16, 23, 38); g.fillRect(36, 16, 23, 38); g.fillStyle = '#5d5446'; g.fillRect(5, 16, 23, 3); g.fillRect(36, 16, 23, 3); g.fillStyle = '#6a6152'; g.fillRect(0, 11, 4, 46); g.fillRect(60, 11, 4, 46); });
  return MAT = { tank: m, tr };
}
// the line of one track round its wheels [z, y]
const WH = [-2.5, -1.68, -.86, -.04, .78, 1.6, 2.42];
function trackLine() {
  const P = [], arc = (cz, cy, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(3.18, .74, .38, PI / 2, -PI * .32, 9); arc(2.42, .42, .39, -PI * .3, -PI / 2, 3); arc(-2.5, .42, .39, -PI / 2, -PI * .7, 3); arc(-3.32, .76, .38, -PI * .68, -PI * 1.5, 9);
  for (let i = 1; i < 8; i++) { const z = -3.32 + 6.5 * i / 8; P.push([z, 1.13 - .035 * Math.sin(i * PI)]); } return P;
}
function trackGeo() {
  const L = trackLine(), pos = [], uv = [], W = .31, T = .07; let s = 0; const quad = (a, b, c, d, v0, v1) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); };
  for (const sx of [-1, 1]) for (let i = 0; i < L.length; i++) { const [z0, y0] = L[i], [z1, y1] = L[(i + 1) % L.length], l = Math.hypot(z1 - z0, y1 - y0) || 1e-4, nz = (y1 - y0) / l, ny = -(z1 - z0) / l, v0 = s / .19, v1 = (s + l) / .19, x = sx * 1.47; s += l;
    const o = (k, z, y) => [x + k * W, y - ny * -T, z + nz * -T], n = (k, z, y) => [x + k * W, y, z];
    quad(n(1, z0, y0), n(-1, z0, y0), n(-1, z1, y1), n(1, z1, y1), v0, v1); quad(o(-1, z0, y0), o(1, z0, y0), o(1, z1, y1), o(-1, z1, y1), v0, v1); quad(n(-1, z0, y0), o(-1, z0, y0), o(-1, z1, y1), n(-1, z1, y1), v0, v1); quad(o(1, z0, y0), n(1, z0, y0), n(1, z1, y1), o(1, z1, y1), v0, v1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function proto() {
  if (PROTO) return PROTO; const M = mats();
  // ---- hull
  const h = kit(0);
  h.ext([[-3.55, .5], [-3.85, .95], [-3.85, 1.2], [3.4, 1.2], [3.85, .95], [3.2, .48]], 2.3, SAND2);
  h.ext([[-3.95, 1.06], [-3.98, 1.52], [-1.7, 1.56], [1.35, 1.5], [3.72, 1.17], [3.98, 1.02], [3.75, .94], [-3.8, .98]], 3.5);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) { const z = 3.15 - i * .98; h.box(.07, i === 6 ? .34 : .6, .93, sx * 1.8, i === 6 ? 1.12 : .99, z, i % 2 ? SAND : 0x96825c); for (const k of [-.3, .3]) h.cyl(.03, .03, .03, 'x', sx * 1.845, 1.2, z + k, SAND2, 6); } // armoured side skirts, the last panel cut short over the sprocket
    for (const z of WH) { h.cyl(.34, .34, .5, 'x', sx * 1.47, .44, z, RUB, 20); h.cyl(.25, .25, .54, 'x', sx * 1.47, .44, z, SAND2, 16); h.cyl(.09, .09, .6, 'x', sx * 1.47, .44, z, STEEL, 8); }
    h.cyl(.33, .33, .44, 'x', sx * 1.47, .74, 3.18, SAND2, 18); h.cyl(.34, .34, .46, 'x', sx * 1.47, .76, -3.32, STEEL, 11); h.cyl(.16, .16, .56, 'x', sx * 1.47, .76, -3.32, SAND2, 8);
    h.box(.52, .14, .2, sx * 1.35, 1.2, 3.62, SAND2); h.cyl(.085, .085, .06, 'z', sx * 1.24, 1.27, 3.72, LAMP, 12); h.cyl(.05, .05, .06, 'z', sx * 1.45, 1.27, 3.72, STEEL, 10); // head lamps behind their guard
    for (const dx of [-.24, .24]) h.box(.03, .22, .16, sx * 1.35 + dx, 1.3, 3.66, STEEL); h.box(.51, .03, .16, sx * 1.35, 1.41, 3.66, STEEL);
    h.box(.28, .12, .03, sx * 1.45, 1.3, -3.99, RED); h.box(.16, .22, .2, sx * .8, .85, 3.93, STEEL); h.box(.14, .2, .2, sx * .85, .9, -3.95, STEEL); // tail lamps, towing eyes
    h.box(.5, .2, 1.3, sx * 1.42, 1.62, -2.9, SAND2); // stowage on the track guards
    h.tube([[sx * 1.05, 1.5, 1.9], [sx * 1.25, 1.55, 1.3], [sx * 1.6, 1.56, .6], [sx * 1.62, 1.6, -.6], [sx * 1.6, 1.58, -1.9]], .028, STEEL); // tow cable
  }
  for (let i = 0; i < 6; i++) { h.box(.36, .09, .17, -.95 + i * .38, 1.29, 2.98, RUB, .15); h.box(.3, .11, .05, -.95 + i * .38, 1.3, 2.98, STEEL, .15); }
  h.box(.06, .05, 1.3, 1.62, 1.55, .9, 0x6b4a2a); h.box(.2, .04, .26, 1.62, 1.56, .2, STEEL); h.box(.05, .05, 1.1, -1.62, 1.55, 1.1, STEEL); h.box(.34, .22, .5, -1.42, 1.6, -1.75, 0x56583c); for (const x of [-.8, .8]) h.box(.5, .02, .42, x, 1.5, 1.45, SAND2);
  for (let i = 0; i < 9; i++) h.box(2.1, .035, .12, 0, 1.56, -3.72 + i * .22, i % 2 ? STEEL : SAND2, .35); // louvres over the engine
  for (let i = 0; i < 6; i++) h.box(2.3, .03, .05, 0, 1.12 + i * .065, -4.0, i % 2 ? RUB : STEEL); // exhaust grille
  h.cyl(.36, .38, .07, 'y', 0, 1.46, 1.75, SAND2, 18); for (const a of [-.5, 0, .5]) h.box(.17, .09, .08, Math.sin(a) * .42, 1.47, 1.75 + Math.cos(a) * .42, GLASS, 0, a); // the driver's hatch and periscopes
  for (const [x, z] of [[-1.0, 2.5], [-.4, 2.9], [.45, 2.9], [1.0, 2.5]]) h.box(.1, .05, .1, x, 1.34 - (z - 2.5) * .12, z, STEEL); h.cyl(1.3, 1.3, .1, 'y', 0, 1.52, 0, STEEL, 28);
  // ---- turret: long wedge-shaped cheeks, sloped sides, a bustle with its basket
  const t = kit(TY);
  t.loft([[-.55, 2.0], [-1.72, 1.02], [-1.78, .2], [-1.66, -1.9], [-1.5, -2.35], [1.5, -2.35], [1.66, -1.9], [1.78, .2], [1.72, 1.02], [.55, 2.0]].reverse(), [[-.5, 1.72], [-1.3, .82], [-1.42, .1], [-1.34, -1.85], [-1.28, -2.3], [1.28, -2.3], [1.34, -1.85], [1.42, .1], [1.3, .82], [.5, 1.72]].reverse(), .1, .86);
  t.cyl(1.25, 1.25, .16, 'y', 0, .05, 0, SAND2, 26);
  t.cyl(.42, .45, .16, 'y', -.62, .94, -.35, SAND2, 20); t.cyl(.33, .36, .07, 'y', -.62, 1.05, -.35, SAND, 18); for (let i = 0; i < 8; i++) { const a = i * PI / 4; t.box(.16, .1, .07, -.62 + Math.sin(a) * .43, .97, -.35 + Math.cos(a) * .43, GLASS, 0, a); } // commander's cupola
  t.cyl(.36, .39, .07, 'y', .6, .89, -.45, SAND2, 18); t.box(.3, .04, .08, .6, .94, -.75, STEEL); // loader's hatch
  t.box(.5, .36, .6, -.78, 1.0, .55, SAND); t.box(.36, .2, .02, -.78, 1.04, .86, GLASS); t.cyl(.15, .17, .4, 'y', .62, 1.04, .5, SAND2, 14); t.cyl(.19, .19, .2, 'y', .62, 1.3, .5, SAND, 14); t.box(.2, .13, .02, .62, 1.3, .69, GLASS); // gunner's sight, the panoramic sight
  t.cyl(.03, .03, .3, 'y', -.62, 1.22, .05, STEEL, 6); t.box(.1, .14, .5, -.62, 1.4, .1, GUNM); t.cyl(.022, .03, .95, 'z', -.62, 1.42, .8, STEEL, 8); t.box(.16, .16, .24, -.45, 1.38, .05, BAG); t.box(.02, .1, .14, -.66, 1.4, -.2, STEEL); // heavy machine gun over the cupola
  // roof plates: blow-off panels over the ammunition, weld seams, bolts, lifting eyes, grab rails, wind sensor
  for (const x of [-.62, .62]) { t.box(1.1, .03, .82, x, .875, -1.68, SAND); t.box(1.14, .012, .86, x, .87, -1.68, STEEL); for (const a of [-.48, .48]) for (const b of [-.34, 0, .34]) t.cyl(.025, .025, .03, 'y', x + a, .9, -1.68 + b, STEEL, 6); }
  for (const z of [-1.16, .98]) t.box(2.3, .014, .025, 0, .866, z, SAND2); t.box(.02, .014, 1.5, 0, .866, .1, SAND2); t.cyl(.02, .025, .5, 'y', .1, 1.08, -1.2, STEEL, 6); t.box(.1, .05, .1, .1, 1.35, -1.2, STEEL);
  for (const [x, z] of [[-1.15, .7], [1.15, .7], [-1.15, -1.1], [1.15, -1.1]]) { t.box(.05, .1, .14, x, .9, z, STEEL); } for (const sx of [-1, 1]) { t.box(.025, .025, .8, sx * 1.4, .78, .0, STEEL); t.box(.3, .22, .5, sx * 1.02, .97, -.9, sx > 0 ? BAG : 0x56583c); }
  for (const sx of [-1, 1]) { for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(.045, .045, .24, 8); g.rotateX(PI / 2 - .5); g.rotateY(sx * (.5 + (i % 3) * .2)); g.translate(sx * (1.62 + .02 * (i % 3)), .5 + (i / 3 | 0) * .13, .95 - (i % 3) * .13); t.add(g, STEEL); } // smoke dischargers
    t.box(.14, .34, 1.1, sx * 1.66, .5, -.95, SAND2, 0, 0, sx * .28); t.cyl(.012, .02, 2.3, 'y', sx * 1.15, 2.0, -2.1, RUB, 5); t.cyl(.05, .06, .16, 'y', sx * 1.15, .94, -2.1, STEEL, 8); }
  for (const y of [.28, .55, .82]) { t.box(2.9, .03, .03, 0, y, -2.98, STEEL); for (const sx of [-1, 1]) t.box(.03, .03, .7, sx * 1.44, y, -2.64, STEEL); } for (let i = 0; i < 7; i++) t.box(.03, .58, .03, -1.44 + i * .48, .55, -2.98, STEEL); t.box(2.86, .03, .64, 0, .27, -2.66, STEEL);
  t.cyl(.17, .17, 1.1, 'x', -.7, .48, -2.62, BAG, 10); t.cyl(.15, .15, .95, 'x', .5, .46, -2.55, BAG2, 10); t.box(.5, .36, .42, 1.05, .5, -2.68, 0x56583c); t.cyl(.14, .14, 1.3, 'x', .1, .74, -2.66, 0x5d5a40, 10); t.box(.34, .4, .3, -.05, .5, -2.78, BAG2); // rolled tarpaulins, packs, an ammunition box
  // ---- gun: mantlet, sleeved barrel, fume extractor, collar; it turns on a pin inside the turret
  const g = kit(TY + .46);
  g.box(1.0, .56, .5, 0, 0, .32, SAND); g.ext([[.5, -.28], [.5, .28], [.95, .17], [.95, -.17]], .78, SAND); g.cyl(.17, .2, .4, 'z', 0, 0, 1.05, SAND2, 16); g.cyl(.035, .035, .2, 'z', .34, .06, .98, RUB, 8);
  g.cyl(.105, .12, 1.7, 'z', 0, 0, 2.0, GUNM, 16); g.cyl(.15, .15, .62, 'z', 0, 0, 3.1, SAND2, 16); g.cyl(.12, .15, .08, 'z', 0, 0, 3.45, SAND2, 16); g.cyl(.15, .12, .08, 'z', 0, 0, 2.75, SAND2, 16);
  g.cyl(.082, .1, 1.5, 'z', 0, 0, 4.2, GUNM, 16); for (const z of [1.7, 2.3, 3.85, 4.4]) g.cyl(.122, .122, .05, 'z', 0, 0, z, SAND2, 16); g.cyl(.1, .1, .12, 'z', 0, 0, 4.92, STEEL, 16); g.cyl(.062, .062, .02, 'z', 0, 0, 4.985, 0x050505, 14);
  return PROTO = { hull: h.mesh(M.tank), turret: t.mesh(M.tank), gun: g.mesh(M.tank), track: trackGeo() };
}
function makeTank() {
  const P = proto(), g = new THREE.Group(), turret = new THREE.Group(), gun = new THREE.Group(), muzzle = new THREE.Object3D();
  const tex = MAT.tr.clone(); tex.needsUpdate = true; const tm = new THREE.MeshStandardMaterial({ map: tex, roughness: .8, metalness: .25, side: THREE.DoubleSide }), tr = new THREE.Mesh(P.track, tm); tr.castShadow = !isTouch; tr.receiveShadow = true;
  g.add(P.hull.clone(), tr, turret); turret.position.set(0, TY, .05); turret.add(P.turret.clone(), gun); gun.position.set(0, .46, 1.35); gun.add(P.gun.clone(), muzzle); muzzle.position.z = 5.05; scene.add(g);
  return { g, turret, gun, muzzle, wheels: [], tex };
}

// ---------- the battle ----------
const SECOND = { sanaa: 1, aden: 1, hodeidah: 1 };
let wait2 = 0, squadT = 8, hintT = 0, warnT = 0;
const ends = () => [Math.max(18, street.s0 - 24), street.s1 - 8];
function spawnTank(s, dir = -1) {
  const Q = streetPt(s, laneLat(s, dir), new THREE.Vector2()), A = streetPt(s + dir, laneLat(s, dir), new THREE.Vector2());
  const t = { ...makeTank(), pos: new V3(Q.x, hAt(Q.x, Q.y), Q.y), yaw: Math.atan2(A.x - Q.x, A.y - Q.y), speed: 0, hp: HP, team: 'enemy', tank: true, kind: 'tank', body: 'tank', gunner: null, wrecked: false, heat: 0, lift: groundLift(Q.x, Q.y), fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0, box: [1.85, 2.4, 4.0], top: 2.5,
    dir, lane: 1, reload: rnd(3, 5), seeT: 0, held: 0, miss: 1.9, rec: 0, tilt: { p: 0, r: 0, y: 0 }, tgt: null, stuckT: 0, rev: 0 };
  for (const o of [...trucks]) if (o.civ && !o.wrecked && Math.hypot(o.pos.x - Q.x, o.pos.z - Q.y) < 5.5) { scene.remove(o.g); trucks.splice(trucks.indexOf(o), 1); } // no parked car inside it
  trucks.push(t); tanks.push(t); placeTruck(t, 0); t.g.updateMatrixWorld(true);
  const n = spawnNpc('enemy', 'merc', Q.x, Q.y, { y: t.pos.y + .5 }); n.name = 'طاقم الدبابة'; n.named = true; n.onCar = t; n.inside = [0, .25, 0]; n.g.visible = false; t.crew = n; __set_enemyTotal(enemyTotal + 1); // the crew count as an enemy: the town is not clear while the tank lives
  return t;
}
// a stretch of road near the town end with nothing solid standing on it; far enough from the player when one drives in later
function freeS(far) {
  for (let s = street.s1 - 12; s > street.s1 - 44 && s > street.s0 + 10; s -= 4) { const Q = streetPt(s, laneLat(s, -1), _v2); if (far && Math.hypot(Q.x - player.pos.x, Q.y - player.pos.z) < 55) continue; if (!trucks.some(o => !(o.civ || o.wrecked && !o.tank && !o.launcher) && Math.hypot(o.pos.x - Q.x, o.pos.z - Q.y) < (o.tank ? 9 : 6))) return s; }
  return null;
}
function resetTanks() {
  for (const o of tossed) scene.remove(o.g); tossed.length = 0; tanks.length = 0; wait2 = 0; squadT = 10; hum(null);
  if (later.net.on || !street.on || LV.foe === 'bandit') return; // the highway bandits have none
  spawnTank(freeS() ?? street.s1 - 12); if (SECOND[LV.id]) wait2 = 110;
}
const inTank = (t, p, m = .25) => { const x = p.x - t.pos.x, z = p.z - t.pos.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw), y = p.y - t.pos.y; return Math.abs(x * c - z * s) < 1.85 + m && Math.abs(x * s + z * c) < 4 + m && y > -.5 && y < 2.6 + m; };
// what is left of a blow after the armour: small arms do nothing at all
function tankArmor(t, dmg, byPlayer) {
  if (t.hp <= 0) return dmg; const d = dmg - 90;
  if (d <= 0) { if (byPlayer && dmg > 8 && performance.now() > hintT) { hintT = performance.now() + 20000; later.say('الرصاص لا يؤثر في الدبابة! استخدم صاروخًا'); } return 0; }
  if (byPlayer && d > 60) { const left = Math.max(0, Math.round((t.hp - d) / HP * 100)); if (left > 0) { clearTimeout(t.fd); t.fd = setTimeout(() => { if (!t.wrecked) later.feed('إصابة مباشرة! بقي من درع الدبابة ' + Math.max(1, Math.round(t.hp / HP * 100)) + '%'); }, 60); } }
  t.alert = 12; return d;
}
const rearHit = (t, v) => { const l = Math.hypot(v.x, v.z) || 1; return (v.x * Math.sin(t.yaw) + v.z * Math.cos(t.yaw)) / l > .6; }; // the round travels the way the tank faces
const BURNT = new THREE.MeshStandardMaterial({ color: 0x1c1815, roughness: 1, metalness: .1 });
function tankDead(t) {
  const g = t.turret; g.updateWorldMatrix(true, true); scene.attach(g); g.traverse(o => { if (o.isMesh) o.material = BURNT; }); t.smoke = 70; t.jet = 7; t.gun.position.z = 1.35;
  tossed.push({ g, v: new V3(rnd(-2.5, 2.5), rnd(11, 14), rnd(-2.5, 2.5)), w: new V3(rnd(-1.6, 1.6), rnd(-1.5, 1.5), rnd(-2.2, 2.2)), on: true });
  later.say('دُمّرت الدبابة! طار برجها'); hum(null);
}
// parked cars go flat under the tracks
function crush(o, t) {
  if (o.flat) return; o.flat = true; o.wrecked = true; o.smoke = 0; o.box = [1.0, .85, 2.3]; o.g.scale.set(1.12, .42, 1.06); o.g.rotation.z += rnd(-.06, .06); o.g.updateMatrixWorld(true);
  sfx('boom', camera.position.distanceTo(o.pos), .35); t.bump = 1; for (let i = 0; i < 8; i++) puff(_a.copy(o.pos).add(_b.set(rnd(-1, 1), rnd(.3, 1), rnd(-2, 2))), { color: i % 2 ? 0xb9a78a : 0x8fa6ad, size: rnd(.4, .9), life: rnd(.7, 1.4), grow: 2, op: .6, vel: new V3(rnd(-1, 1), rnd(.5, 1.5), rnd(-1, 1)) });
}
function roll(t, dt) {
  const nx = t.pos.x + Math.sin(t.yaw) * t.speed * dt, nz = t.pos.z + Math.cos(t.yaw) * t.speed * dt; let block = Math.abs(nx) > PLAY - 6 || Math.abs(nz) > PLAY - 6 || hAt(nx, nz) < seaY - .1;
  const fw = Math.sign(t.speed) || 1;
  for (const k of [0, 2.6 * fw]) { const x = nx + Math.sin(t.yaw) * k, z = nz + Math.cos(t.yaw) * k; for (const s of solids) if (x > s.x0 - 1.7 && x < s.x1 + 1.7 && z > s.z0 - 1.7 && z < s.z1 + 1.7 && t.pos.y < s.y1 - .7 && t.pos.y + 2.4 > s.y0) { block = true; break; } }
  for (const o of trucks) { if (o === t || o.flat) continue; const d = Math.hypot(o.pos.x - nx - Math.sin(t.yaw) * 1.5 * fw, o.pos.z - nz - Math.cos(t.yaw) * 1.5 * fw); const soft = (o.civ || o.wrecked) && !o.tank && !o.launcher; if (d < (soft ? 3.3 : 5)) { if (soft) crush(o, t); else if (d <= Math.hypot(o.pos.x - t.pos.x - Math.sin(t.yaw) * 1.5 * fw, o.pos.z - t.pos.z - Math.cos(t.yaw) * 1.5 * fw)) block = true; } }
  if (block) { t.speed = 0; t.stuckT += dt; } else { t.pos.x = nx; t.pos.z = nz; t.stuckT = Math.max(0, t.stuckT - dt); }
  t.tex.offset.y = (t.tex.offset.y - (Math.abs(t.speed) > .05 ? t.speed : t.pivot * 1.4) * dt / .19) % 1;
  if (!player.vehicle && player.alive && Math.abs(t.speed) > 1 && (t.hitCd = (t.hitCd || 0) - dt) <= 0 && inTank(t, player.pos, .1)) { later.hurtPlayer(70); t.hitCd = 1.1; __set_shake(Math.max(shake, .7)); }
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function look(t) { // the nearest of you and the squad it can see; you first when it is close
  const P = player.vehicle ? player.vehicle.pos : player.pos, R = (NIGHT ? 125 : 180) * (later.sight ?? 1); let best = null, bd = R; const eye = _a.set(t.pos.x, t.pos.y + 2.5, t.pos.z);
  const see = (o, p, k, h) => { const d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z) * k; if (d < bd && los(eye, _c.set(p.x, p.y + h, p.z))) { bd = d; best = o; } };
  if (player.alive && !player.downed) see(player, P, .7, player.vehicle ? 1.5 : player.stance === 2 ? .5 : 1.2);
  for (const n of npcs) if (n.team === 'ally' && n.alive && !n.downed && !n.inside) see(n, n.pos, 1, 1.2);
  return best;
}
const tp = (o, out) => out.copy(o === player && player.vehicle ? player.vehicle.pos : o.pos);
function tankDrive(t, dt) {
  if ((t.seeT -= dt) <= 0) { t.seeT = .4; const o = look(t); if (o !== t.tgt) { if (o) { t.held = 0; t.miss = Math.max(t.miss, 1.5); t.reload = Math.max(t.reload, o === player ? 3.2 : 1.5); } } t.tgt = o; if (o) { t.last = streetS(tp(o, _b).x, _b.z); t.alert = 12; } }
  t.alert = (t.alert || 0) - dt; t.reload -= dt; t.rec = Math.max(0, t.rec - dt * 1.9); t.bump = Math.max(0, (t.bump || 0) - dt * 1.3);
  // ---- along the avenue: on patrol up and down it; in a fight it closes to gun range, holds, and backs away from anyone who gets too near
  const s = streetS(t.pos.x, t.pos.z), E = ends(); let want = 4.2, mv = 1;
  if (t.alert > 0 && t.last !== undefined) { const g = clamp(t.last, E[0], E[1]) - s, d = Math.abs(t.last - s); t.dir = Math.sign(t.last - s) || t.dir; if ((t.keepT = (t.keepT || 0) - dt) <= 0) { t.keepT = rnd(8, 14); t.keep = rnd(26, 72); } // it never stands in one place for long
    want = !t.tgt ? Math.abs(g) > 12 ? 5.5 : 0 : d > t.keep + 5 ? 4.6 : 0; if (t.tgt && d < Math.max(20, t.keep - 12)) { mv = -1; want = 3; } if (mv < 0 && (s - t.dir * 8 < E[0] || s - t.dir * 8 > E[1])) want = 0; if (t.tgt && t.reload < 1) want = Math.min(want, 1); }
  else if (s < E[0] + 4) t.dir = 1; else if (s > E[1] - 4) t.dir = -1;
  if (t.stuckT > 1.2) { t.stuckT = 0; t.rev = 2.2; t.lane = -t.lane; } if (t.rev > 0) { t.rev -= dt; mv = -1; want = 2.4; }
  if (t.halt > 0) { t.halt -= dt; want = 0; t.speed = 0; t.stuckT = 0; } // a mine broke the track
  const Q = streetPt(s + t.dir * mv * 11, laneLat(s, t.dir) * t.lane, _v2), hd = Math.atan2(Q.x - t.pos.x, Q.y - t.pos.z) + (mv < 0 ? PI : 0), dy = want > 0 ? wrap(hd - t.yaw) : 0;
  t.pivot = clamp(dy * 2, -1, 1); t.yaw += t.pivot * .55 * dt; if (Math.abs(dy) > .5) want = 0; t.speed += clamp(want * mv - t.speed, -5 * dt, 2.6 * dt); roll(t, dt);
  // ---- the gun
  let yw = 0, pt = 0, on = false;
  if (t.tgt) { tp(t.tgt, _b); const d = Math.hypot(_b.x - t.pos.x, _b.z - t.pos.z), dh = _b.y + .7 - (t.pos.y + TY + .46); _c.set(_b.x - t.pos.x, dh, _b.z - t.pos.z).applyQuaternion(_q.copy(t.g.quaternion).invert()); yw = Math.atan2(_c.x, _c.z); pt = -Math.atan2(_c.y, Math.hypot(_c.x, _c.z)); on = d > 9; t.dist = d; }
  const e = wrap(yw - t.aimYaw); t.aimYaw = wrap(t.aimYaw + clamp(e, -.8 * dt, .8 * dt)); t.aimPitch += clamp(clamp(pt, -.36, .2) - t.aimPitch, -.4 * dt, .4 * dt);
  if (on && Math.abs(e) < .03) { t.held += dt; if (t.held > .2 && t.reload < 1.7 && t.tgt === player && performance.now() > warnT) { warnT = performance.now() + 9000; later.say('⚠ الدبابة تصوّب عليك! احتمِ'); } if (t.held > 1.1 && t.reload <= 0) shell(t); } else t.held = Math.max(0, t.held - dt * 2);
  t.gun.position.z = 1.35 - .42 * t.rec * t.rec; t.tilt.p = -.035 * t.rec * t.rec * Math.cos(t.aimYaw) - Math.sin(t.bump * PI) * .07; t.tilt.r = .03 * t.rec * t.rec * Math.sin(t.aimYaw);
}
const _v2 = new THREE.Vector2();
function shell(t) {
  t.reload = rnd(6.5, 8.5); t.rec = 1; const mp = t.muzzle.getWorldPosition(new V3()), T = tp(t.tgt, new V3()), k = (1.1 + t.dist * .018) * t.miss; T.y += .35; t.miss = Math.max(.75, t.miss * .72); // the first rounds fall wide, then it finds the range
  T.x += rnd(-k, k); T.z += rnd(-k, k); const d = T.sub(mp).normalize(), p = later.fireRocket(mp.clone(), d, false, 130, 125, 6.5); p.owner = t; p.shell = true;
  puff(mp, { color: 0xffe2a8, size: 4.2, life: .09, add: true }); for (let i = 0; i < 7; i++) puff(_a.copy(mp).addScaledVector(d, i * .45), { color: i < 3 ? 0xffb04a : 0xff7a22, size: rnd(1, 2), life: rnd(.1, .25), grow: 2, add: true });
  for (let i = 0; i < 9; i++) puff(_a.copy(mp).addScaledVector(d, rnd(0, 2.5)), { color: 0xbfb4a2, size: rnd(1, 2), life: rnd(1, 2.2), grow: 2.6, op: .5, vel: new V3(d.x * 4 + rnd(-1, 1), rnd(.3, 1.4), d.z * 4 + rnd(-1, 1)) });
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; puff(_a.set(mp.x + Math.cos(a), hAt(mp.x, mp.z) + .3, mp.z + Math.sin(a)), { color: 0xc2a47c, size: 1.4, life: 1.5, grow: 2.6, op: .45, vel: new V3(Math.cos(a) * 4, .6, Math.sin(a) * 4) }); }
  const cd = camera.position.distanceTo(mp); sfx('boom', cd, 1); sfx('gun', cd, 1.6, [240, .6, 1.8]); __set_shake(Math.max(shake, clamp(1 - cd / 90, 0, .8))); if (cd < 60) sup.v = Math.min(1, sup.v + .1);
}
// a squad mate with a rocket, when one of them has a clear line to it
function squadAT(dt) {
  if ((squadT -= dt) > 0) return; squadT = rnd(11, 17); const L = tanks.filter(t => !t.wrecked); if (!L.length) return;
  for (const n of npcs) { if (n.team !== 'ally' || !n.alive || n.downed || n.seated || n.role === 'medic') continue;
    const t = L.find(t => { const d = t.pos.distanceTo(n.pos); return d > 14 && d < 170 && los(_a.set(n.pos.x, n.pos.y + 1.65, n.pos.z), _c.set(t.pos.x, t.pos.y + 2, t.pos.z)); }); if (!t) continue;
    const from = new V3(n.pos.x, n.pos.y + 1.65, n.pos.z), D = from.distanceTo(t.pos), T = t.pos.clone(); T.y += 1.5 + .6 * (D / 95) ** 2; T.add(_b.set(rnd(-1, 1), rnd(-.4, .5), rnd(-1, 1)).multiplyScalar(D * .018));
    n.yaw = Math.atan2(T.x - n.pos.x, T.z - n.pos.z); const d = T.sub(from).normalize(), p = later.fireRocket(from.addScaledVector(d, .9), d, true, 95, 170, 6); p.mate = n.name;
    for (let i = 0; i < 6; i++) puff(_b.copy(from).addScaledVector(d, -1.6), { color: 0xcfc8bb, size: rnd(.6, 1.2), life: rnd(.8, 1.5), grow: 2.4, op: .6 }); sfx('gun', camera.position.distanceTo(from), 1.2, [500, .35, 1]); later.feed('🚀 ' + n.name + ' أطلق صاروخًا على الدبابة'); return; }
  squadT = 4;
}
// ---- the engine: a low turbine rumble and the clatter of the tracks, from the nearest tank
let eng = null;
function hum(t) {
  if (!AC || !master) return; const now = AC.currentTime;
  if (!t) { if (eng) { eng.g.gain.cancelScheduledValues(now); eng.g.gain.setTargetAtTime(0, now, .2); } return; }
  if (!eng) { try { const g = AC.createGain(), f = AC.createBiquadFilter(), o = AC.createOscillator(), og = AC.createGain(), src = AC.createBufferSource(), c = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 170; o.type = 'sawtooth'; o.frequency.value = 38; og.gain.value = .5; l.type = 'square'; l.frequency.value = 9; lg.gain.value = .35; c.gain.value = .9;
    src.buffer = noise; src.loop = true; src.connect(c); l.connect(lg); lg.connect(c.gain); c.connect(f); o.connect(og); og.connect(f); f.connect(g); g.connect(master); src.start(); o.start(); l.start(); eng = { g, f, o, l }; } catch (e) { return; } }
  const d = camera.position.distanceTo(t.pos), sp = Math.min(1, Math.abs(t.speed) / 5 + Math.abs(t.pivot || 0) * .4), v = .5 * (.45 + .55 * sp) / (1 + (d / 22) ** 1.6);
  eng.o.frequency.setTargetAtTime(34 + sp * 22, now, .3); eng.l.frequency.setTargetAtTime(3 + sp * 11, now, .3); eng.f.frequency.setTargetAtTime(130 + sp * 190, now, .3);
  eng.g.gain.cancelScheduledValues(now); eng.g.gain.setTargetAtTime(v < .004 ? 0 : v, now, .1); eng.g.gain.setTargetAtTime(0, now + .5, .2); // it dies away by itself when the game is paused
}
function updateTanks(dt) {
  if (wait2 > 0 && (wait2 -= dt) <= 0) { const s = freeS(true); if (s === null) wait2 = 8; else { spawnTank(s).alert = 0; later.feed('⚠️ دبابة ثانية للعدو دخلت الشارع'); later.say('دبابة ثانية قادمة!'); } }
  let near = null, nd = 1e9;
  for (const t of tanks) {
    if (!t.wrecked) { const d = t.pos.distanceTo(camera.position); if (d < nd) { nd = d; near = t; } if (!t.seen && d < 150 && (t.tgt || d < 70)) { t.seen = true; later.feed('⚠️ دبابة للعدو! دمّرها بصاروخ أو درون'); later.say('دبابة قدّامنا! جهّز الصاروخ'); } continue; }
    if (t.jet > 0) { t.jet -= dt; const k = Math.min(1, t.jet / 3); _p.set(t.pos.x, t.pos.y + 1.5, t.pos.z); // burning charges roar out of the turret ring
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 45) puff(_a.copy(_p).add(_b.set(rnd(-.5, .5), rnd(0, 1), rnd(-.5, .5))), { color: Math.random() < .4 ? 0xfff0b8 : 0xff8a28, size: rnd(1, 1.9) * (.5 + k), life: rnd(.3, .6), grow: 1.2, add: true, vel: new V3(rnd(-1, 1), rnd(8, 15) * (.3 + k), rnd(-1, 1)) }); }
  }
  if (near && nd < 130) { hum(near); if (nd < 16 && Math.abs(near.speed) > 1) __set_shake(Math.max(shake, .12 * (1 - nd / 16))); }
  for (const o of tossed) { if (!o.on) continue; o.v.y -= 9.8 * dt; o.g.position.addScaledVector(o.v, dt); o.g.rotation.x += o.w.x * dt; o.g.rotation.y += o.w.y * dt; o.g.rotation.z += o.w.z * dt; if (Math.random() < dt * 40) puff(o.g.position, { color: Math.random() < .5 ? 0xff8a2a : 0x2c2622, size: rnd(.8, 1.5), life: rnd(.4, 1), grow: 1.6, op: .8 });
    const gy = hAt(o.g.position.x, o.g.position.z) + .25; if (o.v.y < 0 && o.g.position.y < gy) { o.g.position.y = gy; o.on = false; o.g.rotation.set(rnd(-.12, .12) + (Math.random() < .5 ? PI - .1 : 0), o.g.rotation.y, rnd(-.15, .15)); if (Math.abs(o.g.rotation.x) > 1) o.g.position.y += .75; sfx('boom', camera.position.distanceTo(o.g.position), .5); __set_shake(Math.max(shake, clamp(.6 - o.g.position.distanceTo(camera.position) / 60, 0, .5)));
      for (let i = 0; i < 10; i++) { const a = i * .63; puff(_a.copy(o.g.position).add(_b.set(Math.cos(a), .2, Math.sin(a))), { color: 0xb89a74, size: 1.3, life: 1.5, grow: 2.5, op: .5, vel: new V3(Math.cos(a) * 3, .7, Math.sin(a) * 3) }); } } }
  squadAT(dt);
}
export { tanks, spawnTank, resetTanks, updateTanks, inTank, makeTank };
Object.defineProperties(later, {
  tankArmor: { get: () => tankArmor, enumerable: true }, tankDead: { get: () => tankDead, enumerable: true }, tankDrive: { get: () => tankDrive, enumerable: true }, inTank: { get: () => inTank, enumerable: true }, rearHit: { get: () => rearHit, enumerable: true },
});
