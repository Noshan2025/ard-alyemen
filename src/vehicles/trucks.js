// src/vehicles/trucks.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { NIGHT, lowPoly, mergeByMaterial, PI, scene, later } from '../core.js';
import { box, hAt } from '../levels/terrain.js';
import { _v } from '../weapons/rays.js';
import { explode } from '../fx.js';
import { mat, npcs } from '../characters.js';
import { wheelHands } from '../weapons/arms.js';
import { dress } from './carlook.js';
// ================= TRUCKS =================
const trucks = [];
const LOWS = new WeakMap();
function makeTruck(color) {
  // single-cab desert pickup (the classic "shas"): sand body, brown door stripe, black bumper and grille, white steel rims
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .15 }), dark = mat(0x161616), trim = mat(0x2b2b2b);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: .08, metalness: .6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe9e9e9, roughness: .3, metalness: .7 }), lamp = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0x6b6450, roughness: .2 }); if (NIGHT) { lamp.defines.KEEP_LIT = ''; lamp.emissiveIntensity = 14; }
  const stripe = mat(0x5a2f1e), red = new THREE.MeshStandardMaterial({ color: 0xa31612, emissive: 0x3a0605 }), amber = new THREE.MeshStandardMaterial({ color: 0xe39a2a, emissive: 0x3a2405 });
  // body panels are side profiles extruded across the width with rounded (bevelled) edges, so the silhouette matches the real truck
  const ext = (pts, width, m, bev = .04, x = 0, holes) => {
    const sh = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: width - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
    geo.rotateY(-PI / 2); geo.translate(x + (width - bev * 2) / 2, 0, 0);
    const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  };
  const arch = (cz, r, n = 10) => { const out = []; for (let i = 0; i <= n; i++) { const a = PI * i / n; out.push([cz + Math.cos(a) * r, .43 + Math.sin(a) * r]); } return out; };
  box(1.5, .22, 4.6, dark, 0, .6, -.05, g);                                          // ladder frame
  // lower body: nose, front wings, doors, bed sides; wheel arches cut into the bottom edge
  const cut = cz => arch(cz, .58).reverse().filter(([, v]) => v > .82);      // rear-to-front along the bottom edge
  ext([[2.4, .82], [2.44, 1.18], [2.36, 1.33], [1.2, 1.38], [-.4, 1.4], [-2.48, 1.38], [-2.5, .82], [-2.04, .82], ...cut(-1.45), [-.86, .82], [.96, .82], ...cut(1.55), [2.14, .82]], 1.86, body, .05);
  // wheel arches: the bottom edge follows the wheel, built as panels around each arch
  for (const cz of [1.55, -1.45]) for (const sx of [-1, 1]) {
    const ring = new THREE.Shape(); ring.absarc(0, 0, .64, 0, PI, false); ring.lineTo(-.56, 0); ring.absarc(0, 0, .56, PI, 0, true); ring.lineTo(.64, 0);
    const rg2 = new THREE.ExtrudeGeometry(ring, { depth: .16, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }); rg2.rotateY(PI / 2);
    const fl = new THREE.Mesh(rg2, trim); fl.position.set(sx > 0 ? .9 : -1.06, .5, cz); fl.castShadow = true; g.add(fl);
    box(.02, .55, 1.12, dark, sx * .9, .6, cz, g);                                    // dark wheel well behind the tyre
  }
  // cab: upright greenhouse with a raked windscreen, rounded roof edges
  ext([[-.44, 1.38], [-.44, 2.1], [-.38, 2.16], [.8, 2.16], [.88, 2.1], [1.16, 1.4]], 1.8, body, .06);
  ext([[-.3, 1.52], [-.3, 2.0], [.76, 2.0], [.98, 1.52]], 1.87, glass, 0);           // side windows (both sides)
  ext([[.93, 2.1], [1.21, 1.44], [1.24, 1.44], [.96, 2.1]], 1.64, glass, 0);         // windscreen
  ext([[-.52, 1.56], [-.52, 2.02], [-.5, 2.02], [-.5, 1.56]], 1.5, glass, 0);       // rear window
  for (const sx of [-1, 1]) box(.03, .5, .05, dark, sx * .92, 1.76, .14, g);          // vent-window divider
  ext([[.92, 1.39], [.92, 1.42], [2.3, 1.37], [2.3, 1.34]], 1.7, body, .03);         // hood crease
  for (const sx of [-1, 1]) {
    box(.06, .36, .36, dark, sx * .63, 1.12, 2.49, g);                                // square headlamp housing
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .05, 18), lamp); hl.rotation.x = PI / 2; hl.position.set(sx * .63, 1.12, 2.53); g.add(hl);
    box(.16, .08, .05, amber, sx * .66, .9, 2.5, g);                               // indicator
    box(.04, .05, .38, dark, sx * 1.02, 1.62, 1.0, g).rotation.y = sx * .35;        // mirror arm
    box(.05, .26, .2, dark, sx * 1.14, 1.66, .9, g);                                 // mirror
    box(.02, .08, 3.7, stripe, sx * .985, 1.26, .0, g);                              // side stripe
    box(.02, .035, 3.7, stripe, sx * .985, 1.16, .0, g);
    box(.2, .05, 1.3, trim, sx * 1.0, .7, .35, g);                                   // side step
    box(.08, .16, .05, red, sx * .8, 1.05, -2.57, g);                               // tail lamp
    box(.04, .04, .14, chrome, sx * .985, 1.34, .55, g);                             // door handle
    for (const [z0, z1] of [[-.44, -.4], [1.15, 1.18]]) box(.02, .5, z1 - z0, dark, sx * .985, 1.1, (z0 + z1) / 2, g); // door shut lines
  }
  box(1.0, .38, .05, dark, 0, 1.12, 2.5, g);                                         // grille
  for (let i = 0; i < 4; i++) box(.96, .025, .06, trim, 0, .98 + i * .09, 2.52, g);
  ext([[2.38, .56], [2.62, .56], [2.66, .7], [2.62, .82], [2.38, .82]], 1.98, dark, .03); // front bumper
  for (const sx of [-.5, .5]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .72, 8), dark); bar.position.set(sx, 1.08, 2.66); g.add(bar); }
  box(1.12, .05, .05, dark, 0, 1.43, 2.66, g);                                        // brush-guard top bar
  box(.5, .12, .02, mat(0xf2f2ea), 0, .69, 2.68, g);                                  // number plate
  // bed: floor, flat sides with a top rail, tailgate
  box(1.76, .08, 2.02, trim, 0, .98, -1.45, g);
  for (const sx of [-1, 1]) box(.1, .06, 2.06, body, sx * .9, 1.41, -1.45, g);
  box(1.86, .06, .1, body, 0, 1.41, -2.47, g);
  // wheels: black tyres, white steel rims
  const wg = new THREE.CylinderGeometry(.43, .43, .32, 18); wg.rotateZ(PI / 2);
  const rg = new THREE.CylinderGeometry(.25, .25, .34, 14); rg.rotateZ(PI / 2);
  const hg = new THREE.CylinderGeometry(.08, .08, .36, 8); hg.rotateZ(PI / 2);
  const wheels = [];
  for (const [x, z] of [[-.95, 1.55], [.95, 1.55], [-.95, -1.45], [.95, -1.45]]) {
    const w = new THREE.Mesh(wg, dark); w.position.set(x, .43, z); w.castShadow = true;
    w.add(new THREE.Mesh(rg, chrome)); w.add(new THREE.Mesh(hg, trim)); g.add(w); wheels.push(w);
  }
  // load on the bed: rolled brown tarpaulin behind the cab, blue rope, a jerrycan
  const tarp = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 1.7, 10), mat(0x8a5a32)); tarp.rotation.z = PI / 2; tarp.position.set(0, 1.27, -.15); tarp.scale.set(1, 1, .8); tarp.castShadow = true; g.add(tarp);
  for (const x of [-.5, .1, .6]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.33, .02, 5, 12), mat(0x2f5fa8)); r.rotation.y = PI / 2; r.position.set(x, 1.27, -.15); g.add(r); }
  box(.22, .34, .14, mat(0x3f5a2a), .72, 1.13, -2.3, g);
  // swoosh stripe in red-brown, as painted on many Yemeni pickups
  for (const sx of [-1, 1]) for (const [z, l, r] of [[1.2, 1.3, .1], [.1, 1.1, -.05], [-1.3, 1.6, 0]]) { const st = box(.02, .08, l, mat(0x8e2a1c), sx * 1.005, .98 + r * 2, z, g); st.rotation.x = r; }
  // the real Land Cruiser 79 model replaces the drawn body when it has loaded; the guns below stay the same
  // about a third of them are the old battered camo Hilux with a roll bar instead
  const useHilux = later.hiluxModel && (!later.shasModel || Math.random() < .5);
  let hi = null, low = null;
  if (useHilux || later.shasModel) {
    for (const c of [...g.children]) g.remove(c);
    wheels.length = 0;
    const m = (useHilux ? later.hiluxModel : later.shasModel).clone(true), M = later.shasMats;
    if (useHilux) m.traverse(o => { if (o.isMesh) { if (o.material.name === 'FrontColor') o.material = M._; o.castShadow = true; } });
    else { dress(body, 'paint'); m.traverse(o => { if (o.isMesh) { if (o.material.name === 'body') o.material = body; o.castShadow = o.material.name !== 'glass'; } }); }
    g.add(m); hi = m; m.traverse(o => { if (o.userData.wheel) wheels.push(o); });
    for (const w of wheels) w.traverse(o => { if (o.isMesh) o.castShadow = false; }); // the contact shadow covers them
    // beyond a few dozen metres the textured model swaps for a one-colour-per-part stand-in drawn in one or two calls
    const proto = useHilux ? later.hiluxModel : later.shasModel;
    if (!LOWS.has(proto)) LOWS.set(proto, lowPoly(proto));
    low = LOWS.get(proto).clone(true); low.traverse(o => { if (o.isMesh && o.material.name === 'body') o.material = body; }); low.visible = false; g.add(low);
  }
  const kr = later.gunKind ?? Math.random(), kind = kr < .3 ? 'zu' : kr < .55 ? 'rkt' : 'dshk', gm = mat(0x23251f), olive = mat(0x5d6148);
  let turret, gun, mz;
  const tpart = n => techModel.getObjectByName(n).clone(true), wrap = (par, n, x, y, z) => { const w = new THREE.Group(); w.position.set(x, y, z); w.add(tpart(n)); par.add(w); return w; };
  if (kind === 'rkt' && techModel) {
    // 107 mm rocket pod built in Blender: 12 tubes in three rows held by clamping bands, trunnions on a yoke and turntable,
    // the toothed elevation sector and sight on the left, on a braced stand welded in the bed
    wrap(g, 'rkt_base', 0, 2.05, -1.35);
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.35); g.add(turret); turret.add(tpart('rkt_turret'));
    gun = new THREE.Group(); turret.add(gun); gun.add(tpart('rkt_gun'));
    mz = .52;
  } else if (kind === 'dshk' && techModel) {
    // DShKM built in Blender to the real gun's proportions, on its pedestal welded in the bed
    wrap(g, 'dshk_base', 0, 2.3, -1.25);
    turret = new THREE.Group(); turret.position.set(0, 2.3, -1.25); g.add(turret);
    gun = new THREE.Group(); turret.add(gun); gun.add(tpart('dshk_gun'));
    mz = 1.28;
  } else if (kind === 'rkt') {
    // rocket technical: a 12-tube rocket pod on a pivot frame in the truck bed
    box(.9, .5, .8, olive, 0, 1.35, -1.35, g); box(.16, .5, .16, gm, 0, 1.75, -1.35, g);
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.35); g.add(turret);
    box(.7, .08, .5, gm, 0, -.04, 0, turret);
    gun = new THREE.Group(); gun.position.y = .38; turret.add(gun);
    box(.92, .7, .12, olive, 0, 0, -.55, gun); box(.92, .7, .1, olive, 0, 0, .55, gun);
    const tube = new THREE.CylinderGeometry(.085, .085, 1.4, 10), tm = mat(0x4b5038), hole = new THREE.MeshBasicMaterial({ color: 0x0b0b0a });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = -.3 + c * .2, y = -.2 + r * .2;
      const m = new THREE.Mesh(tube, tm); m.rotation.x = PI / 2; m.position.set(x, y, 0); gun.add(m);
      const h = new THREE.Mesh(new THREE.CircleGeometry(.065, 10), hole); h.position.set(x, y, .705); gun.add(h);
    }
    box(.06, .5, .06, gm, -.52, -.3, -.2, gun);
    mz = .75;
  } else if (kind === 'dshk') {
    // 12.7 mm DShKM on a pintle, built to the real gun's proportions (1.62 m overall, 1.07 m barrel): spade grips and buffer
    // on the backplate, a long receiver with the flat feed cover, the rear half of the barrel ringed with cooling fins, the gas
    // cylinder underneath, carry handle, tall front post, the slotted flat muzzle brake, and the 50-round box feeding a brass belt
    box(.14, 1.2, .14, gm, 0, 1.65, -1.25, g); box(.5, .06, .5, gm, 0, 1.08, -1.25, g);
    turret = new THREE.Group(); turret.position.set(0, 2.3, -1.25); g.add(turret);
    gun = new THREE.Group(); turret.add(gun);
    const gmt = new THREE.MeshStandardMaterial({ color: 0x121314, roughness: .55, metalness: .2 }), brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: .35, metalness: .85 });
    const can = new THREE.MeshStandardMaterial({ color: 0x4e5838, roughness: .7, metalness: .25 }), wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: .7 });
    const cyl = (r1, r2, len, m, x, y, z, seg = 12) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, seg), m); c.rotation.x = PI / 2; c.position.set(x, y, z); gun.add(c); return c; };
    // receiver: long and flat, the feed cover on top with its hump, the tall folding rear sight
    box(.11, .12, .56, gmt, 0, 0, -.14, gun);
    box(.125, .03, .3, gmt, 0, .075, -.02, gun); box(.07, .035, .12, gmt, 0, .105, .02, gun);
    box(.012, .14, .02, gmt, 0, .16, -.2, gun); box(.05, .012, .012, gmt, 0, .225, -.2, gun);
    box(.02, .05, .06, gmt, .065, -.01, -.3, gun);                             // charging handle
    // backplate with the two wooden spade grips angled down and back, butterfly trigger between them
    box(.13, .13, .025, gmt, 0, -.005, -.43, gun);
    for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .12, 8), wood); h.position.set(sx * .055, -.03, -.5); h.rotation.x = -.9; gun.add(h); box(.02, .02, .06, gmt, sx * .055, .0, -.455, gun); }
    box(.05, .02, .02, gmt, 0, .0, -.46, gun);
    // barrel: collar, a long run of thin cooling rings, a band, the bare muzzle end, the round muzzle brake
    cyl(.04, .04, .05, gmt, 0, .0, .165);
    cyl(.022, .02, 1.06, gmt, 0, .0, .67);
    for (let k = 0; k < 30; k++) cyl(.036, .036, .006, gmt, 0, .0, .2 + k * .018, 12);
    cyl(.038, .038, .025, gmt, 0, .0, .76);
    cyl(.028, .028, .05, gmt, 0, .0, 1.2, 10); cyl(.046, .046, .035, gmt, 0, .0, 1.245, 14); cyl(.03, .03, .02, gmt, 0, .0, 1.27, 10);
    // gas cylinder under the barrel to the regulator, front sight on its clamp with the protective ears
    cyl(.015, .015, .7, gmt, 0, -.055, .49, 8); box(.045, .07, .05, gmt, 0, -.035, .86, gun);
    cyl(.03, .03, .04, gmt, 0, .0, 1.05, 10); box(.01, .09, .015, gmt, 0, .075, 1.05, gun);
    for (const sx of [-1, 1]) box(.006, .06, .03, gmt, sx * .02, .065, 1.05, gun);
    // cradle: a plate under the receiver, the curved side arm, the elevating hand wheel, the pintle into the pedestal
    box(.09, .04, .34, gmt, 0, -.08, -.05, gun);
    for (const sx of [-1, 1]) { const arm = box(.016, .035, .26, gmt, sx * .05, -.14, -.12, gun); arm.rotation.x = .55; }
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .02, 16), gmt); wh.rotation.z = PI / 2; wh.position.set(.075, -.1, .04); gun.add(wh);
    box(.025, .02, .02, gmt, .09, -.1, .04, gun);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .1, 10), gmt); pin.position.set(0, -.13, 0); gun.add(pin);
    // the 50-round box on its bracket at the left, with a short brass belt running up into the feed
    box(.09, .17, .27, can, -.14, -.07, -.06, gun); box(.095, .012, .27, gmt, -.14, .02, -.06, gun); box(.06, .02, .02, gmt, -.14, .035, -.06, gun);
    box(.05, .02, .12, gmt, -.08, -.08, -.06, gun);
    for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .1, 6), brass); c.rotation.x = PI / 2; c.position.set(-.115 + k * .009, .02 + k * .008, -.02); gun.add(c); }
    mz = 1.28;
  } else if (zuModel) {
    // ZU-23-2 built in Blender to the real gun's proportions: the base bolted to the bed, the traversing carriage with two seats,
    // hand wheels and balancing springs, and the elevating cradle with the two 2A14 guns, their side magazines and the ZAP-23 sight
    const part = n => zuModel.getObjectByName(n).clone(true);
    const b = new THREE.Group(); b.position.set(0, 2.05, -1.3); b.add(part('base')); g.add(b); // wrapped: the part keeps its own (dequantising) transform
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.3); g.add(turret); turret.add(part('turret'));
    gun = new THREE.Group(); turret.add(gun); gun.add(part('gun'));
    mz = 2.9;
  } else {
    // twin 23 mm anti-aircraft gun: wide carriage, seat, two long barrels with flash hiders
    box(1.1, .6, .9, olive, 0, 1.42, -1.3, g);
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.3); g.add(turret);
    box(1.0, .5, .6, olive, 0, -.1, 0, turret); box(.34, .05, .3, gm, -.74, -.05, -.12, turret); box(.05, .4, .05, gm, -.74, -.27, -.12, turret); box(.3, .04, .14, gm, -.74, -.42, .38, turret); // gunner's seat out on the left of the guns, his footrest ahead
    gun = new THREE.Group(); turret.add(gun);
    for (const sx of [-.2, .2]) {
      box(.18, .26, .9, olive, sx, .2, .1, gun);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, 2.1, 8), gm); b2.rotation.x = PI / 2; b2.position.set(sx, .22, 1.6); gun.add(b2);
      const f2 = new THREE.Mesh(new THREE.CylinderGeometry(.065, .05, .22, 8), gm); f2.rotation.x = PI / 2; f2.position.set(sx, .22, 2.7); gun.add(f2);
      box(.12, .28, .22, olive, sx * 2.2, .15, .15, gun);                       // magazine boxes on the sides
      if (sx > 0) { const st = new THREE.MeshStandardMaterial({ color: 0x55593f, roughness: .6, metalness: .5 }); box(1.4, .55, .05, st, 0, .05, .42, turret); for (const k of [-1, 1]) box(.45, .55, .05, st, k * .82, .05, .28, turret).rotation.y = k * -.6; }
    }
    mz = 2.8;
  }
  mergeByMaterial(gun, [], true); mergeByMaterial(turret, [gun], true); mergeByMaterial(g, [turret, ...(hi ? [] : wheels), hi, low].filter(Boolean), true);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, kind === 'zu' && zuModel ? .2 : .02, mz); gun.add(muzzle);
  scene.add(g);
  return { g, turret, gun, muzzle, wheels, kind, hi, low, body: hi ? (useHilux ? 'hilux' : 'shas') : 'drawn' };
}
// DShKM and rocket pod, made for this game in Blender (tools/tech_blender.py); where they can't load, the drawn guns stay
let techModel = null;
const TECH_MATS = (() => { const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  return { olive: S(0x4d5336, .75, .15), steel: S(0x1d1e1f, .45, .6), dark: S(0x0b0b0b, .9), gun: S(0x141516, .5, .35), brass: S(0xb08a3e, .35, .85), wood: S(0x5a3a1e, .7), can: S(0x4e5838, .7, .25) }; })();
const techReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/tech.glb', g => {
  g.scene.traverse(o => { if (o.isMesh) { o.material = TECH_MATS[o.material.name] || TECH_MATS.olive; o.castShadow = true; } });
  techModel = g.scene; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
// ZU-23-2 model, made for this game in Blender (three parts: base, turret, gun); where it can't load, the trucks keep the drawn gun
let zuModel = null;
const ZU_MATS = (() => { const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  return { olive: S(0x4d5336, .75, .15), steel: S(0x1d1e1f, .45, .6), dark: S(0x0b0b0b, .9), seat: S(0x1e1d1a, .85), glass: S(0x1d2a30, .08, .9) }; })();
const zuReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/zu23.glb', g => {
  g.scene.traverse(o => { if (o.isMesh) { o.material = ZU_MATS[o.material.name] || ZU_MATS.olive; o.castShadow = true; } });
  zuModel = g.scene; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const SHAS = [0xd8cbb0, 0xe6e0d2, 0xcdbd9b, 0xbfae8c];
function spawnTruck(x, z, yaw, team, color) {
  color = SHAS[(Math.random() * SHAS.length) | 0];
  const t = { ...makeTruck(color), pos: new THREE.Vector3(x, hAt(x, z), z), yaw, speed: 0, hp: 700, team, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0 };
  trucks.push(t); placeTruck(t, 0); return t;
}
// ---- driver's cab (only for the truck the player rides in): dashboard with gauges, a steering wheel on its column,
// A-pillars, door cards, roof liner, the seat and a back wall with its window, so the driver's view is from inside ----
const DRIVER_EYE = new THREE.Vector3(.42, 1.72, -.08);
function driverEye(t, out) { t.g.updateWorldMatrix(true, false); return out.copy(t.eye || DRIVER_EYE).applyMatrix4(t.g.matrixWorld); }
// cab placement per body: the old Hilux is open-topped (roll bar), lower and shorter in the cab than the Land Cruiser
const CAB_FIT = { hilux: { dy: -.2, dz: -.55, ey: 1.72, roof: false }, shas: { dy: 0, dz: 0, ey: 1.72, roof: true } };
// the cab built in Blender (tools/cab_blender.py): padded dash, binnacle with four dials, centre stack, column and stalks,
// windscreen frame and mirror, door cards, levers and seats, and the four-spoke wheel; the drawn cab stays as the fallback
let cabModel = null;
const CAB_MATS = (() => { const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // a little of their own light: the cab's inside lies in the truck's shadow, and pure black panels read as holes
  const E = (c, r, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, emissive: e });
  return { dash: E(0x2a2724, .8, 0x14120f), plast: E(0x3a3530, .7, 0x1a1714), fab: new THREE.MeshStandardMaterial({ color: 0x9a8f7c, emissive: 0x2a2620, roughness: .95 }), chrome: S(0x9a9a95, .3, .9),
    face: new THREE.MeshBasicMaterial({ color: 0xd9d2c0 }), dark: S(0x0c0c0c, .9), vinyl: E(0x5a4d3e, .6, 0x221c15) }; })();
const cabReady = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/cab.glb', g => {
  g.scene.traverse(o => { if (o.isMesh) { o.material = CAB_MATS[o.material.name] || CAB_MATS.plast; o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
  cabModel = g.scene; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
function makeCab(fit = CAB_FIT.shas) {
  if (cabModel) {
    const c = new THREE.Group(), part = n => { const w = new THREE.Group(); w.add(cabModel.getObjectByName(n).clone(true)); return w; };
    c.add(part('cab')); if (fit.roof) c.add(part('roof'));
    const pivot = new THREE.Group(); pivot.position.set(.42, 1.465, .6); pivot.rotation.x = .45; c.add(pivot);
    const steer = new THREE.Group(); pivot.add(steer); steer.add(part('wheel'));
    const needle = new THREE.Mesh(new THREE.BoxGeometry(.004, .042, .002), new THREE.MeshBasicMaterial({ color: 0xc0301c }));
    const np = new THREE.Group(); np.position.set(.335, 1.605, .757); np.rotation.y = PI; c.add(np); needle.position.y = .02; np.add(needle);
    c.position.set(0, fit.dy, fit.dz);
    const arms = wheelHands(c, steer, new THREE.Vector3(.16, 1.55, -.22), new THREE.Vector3(.68, 1.55, -.22)); arms();
    return { g: c, steer, needle: np, arms };
  }
  const c = new THREE.Group(), plast = mat(0x2e2a25), fab = new THREE.MeshStandardMaterial({ color: 0x9a8f7c, emissive: 0x2a2620, roughness: .95 }), dash = mat(0x1d1b18), chromeM = mat(0x9a9a95), face = new THREE.MeshBasicMaterial({ color: 0xd9d2c0 });
  box(1.72, .2, .42, dash, 0, 1.47, 1.0, c);                                                   // dashboard body
  box(1.72, .05, .5, plast, 0, 1.6, 1.02, c).rotation.x = -.18;                                 // dash top, raked to the glass
  box(.52, .15, .12, dash, .42, 1.66, .8, c);                                                    // gauge pod hood
  for (const x of [.3, .54]) { const d = new THREE.Mesh(new THREE.CircleGeometry(.075, 20), face); d.position.set(x, 1.62, .735); d.rotation.y = PI; c.add(d);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.078, .01, 6, 20), chromeM); ring.position.copy(d.position); c.add(ring); }
  const needle = new THREE.Mesh(new THREE.BoxGeometry(.006, .065, .004), new THREE.MeshBasicMaterial({ color: 0xc0301c }));
  const np = new THREE.Group(); np.position.set(.3, 1.62, .73); np.rotation.y = PI; c.add(np); needle.position.y = .03; np.add(needle);
  box(.3, .14, .03, plast, -.05, 1.5, .78, c);                                                   // radio / centre stack
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .42, 8), plast); col.position.set(.42, 1.44, .8); col.rotation.x = 1.0; c.add(col);
  const pivot = new THREE.Group(); pivot.position.set(.42, 1.5, .64); pivot.rotation.x = -.75; c.add(pivot);
  const steer = new THREE.Group(); pivot.add(steer);
  steer.add(new THREE.Mesh(new THREE.TorusGeometry(.18, .02, 8, 28), plast));
  for (const a of [0, 2.2, -2.2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.03, .18, .02), plast); s.position.set(Math.sin(a) * .09, -Math.cos(a) * .09, 0); s.rotation.z = a; steer.add(s); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .05, 12), dash); hub.rotation.x = PI / 2; steer.add(hub);
  for (const sx of [-1, 1]) {
    box(.07, .8, .07, plast, sx * .86, 1.78, 1.02, c).rotation.x = -.42;                       // A-pillar
    box(.05, .34, 1.32, fab, sx * .88, 1.47, .32, c);                                            // door card
    box(.06, .05, 1.32, plast, sx * .88, 1.66, .32, c);                                          // window sill
    box(.06, .62, .06, plast, sx * .87, 1.83, -.4, c);                                           // B-pillar
  }
  if (fit.roof) box(1.78, .03, 1.5, fab, 0, 2.13, .32, c);                                       // roof liner
  box(1.78, .3, .04, fab, 0, 1.52, -.43, c);                                                     // back wall below the window
  if (fit.roof) { box(1.78, .06, .05, plast, 0, 2.08, -.43, c); box(.26, .07, .02, plast, 0, 2.0, .92, c); } // back window header, mirror
  box(.5, .12, .5, fab, .42, 1.3, -.05, c); box(.5, .6, .1, fab, .42, 1.66, -.34, c);           // driver's seat
  box(.5, .12, .5, fab, -.42, 1.3, -.05, c); box(.5, .6, .1, fab, -.42, 1.66, -.34, c);         // passenger seat
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 6), chromeM); stick.position.set(0, 1.42, .42); stick.rotation.x = -.3; c.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), dash); knob.position.set(0, 1.56, .38); c.add(knob);
  mergeByMaterial(c, [pivot, np], true);
  c.position.set(0, fit.dy, fit.dz);
  c.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  // the driver's gloved hands on the wheel, the sleeves running back to his shoulders
  const arms = wheelHands(c, steer, new THREE.Vector3(.16, 1.55, -.22), new THREE.Vector3(.68, 1.55, -.22)); arms();
  return { g: c, steer, needle: np, arms };
}
const _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
function placeTruck(t, dt) {
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
  const hf = hAt(t.pos.x + fx * 1.6, t.pos.z + fz * 1.6), hb = hAt(t.pos.x - fx * 1.6, t.pos.z - fz * 1.6);
  const hl = hAt(t.pos.x + fz * .9, t.pos.z - fx * .9), hr = hAt(t.pos.x - fz * .9, t.pos.z + fx * .9);
  t.pos.y = (hf + hb + hl + hr) / 4;
  const pitch = Math.atan2(hb - hf, 3.2), roll = Math.atan2(hl - hr, 1.8);
  t.g.position.copy(t.pos); t.g.position.y += t.lift || 0;
  t.g.rotation.set(0, 0, 0); t.g.rotation.order = 'YXZ';
  if (t.tilt) { t.pos.y += t.tilt.y; t.g.position.y = t.pos.y + (t.lift || 0); }
  t.g.rotation.set(pitch + (t.tilt ? t.tilt.p : 0), t.yaw, roll + (t.tilt ? t.tilt.r : 0));
  t.slope = (hf - hb) / 3.2;
}
function hurtTruck(t, dmg, byPlayer) {
  if (t.wrecked) return;
  if (t.tank && !(dmg = later.tankArmor(t, dmg, byPlayer))) return; // tanks.js: bullets ring off
  if (t.escort && byPlayer) return; // your own rocket going off beside them does not lose the convoy
  if (t.escort) dmg *= t.arrived ? 0 : t.cw ? .22 : .1; // hardly touched until they set off, safe once in; the supply lorries are sandbagged: the road ahead can be cleared before they are lost
  t.hp -= dmg; if (byPlayer) t.lastBy = true;
  if (t.hp < 220 && !t.onFire) { t.onFire = true; if (t.team === 'enemy' || later.player.vehicle === t) later.say(later.player.vehicle === t ? 'السيارة تحترق! انزل بسرعة' : t.launcher ? 'منصة العدو تحترق' : t.tank ? 'الدبابة تحترق!' : 'سيارة العدو تحترق'); }
  if (t.hp <= 0) {
    t.wrecked = true; t.hp = 0; if (t.tank) later.tankDead(t);
    later.charWreck(t); placeTruck(t, 0);
    explode(_v.copy(t.pos).setY(t.pos.y + 1.2), t.civ ? 7.5 : 9, t.civ ? 170 : 220, byPlayer);
    for (const n of npcs) if (n.onCar === t && n.alive) later.hurtNpc(n, 999, byPlayer);
    t.smoke = 20;
    if (t.gunner && t.gunner.alive) later.hurtNpc(t.gunner, 999, byPlayer);
    if (later.player.vehicle === t) { later.exitVehicle(); later.hurtPlayer(70); }
    if (t.launcher && t.team === 'ally') { later.feed('العدو دمّر منصة صواريخنا!'); later.say('خسرنا منصة الصواريخ'); }
    if (t.team === 'enemy') {
      later.feed(t.launcher ? (byPlayer ? 'دمّرت منصة صواريخ العدو!' : 'تدمير منصة صواريخ العدو!') : t.tank ? (byPlayer ? 'دمّرت دبابة للعدو! 💥' : 'تدمير دبابة للعدو!') : t.boss ? 'تفجّرت سيارة قائد الغزاة!' : byPlayer ? 'دمّرت سيارة رشاش للعدو' : 'تدمير سيارة رشاش للعدو');
      for (const n of npcs) if (n.team === 'enemy' && n.alive && !n.fled && !n.roof && !n.truck && n.pos.distanceTo(t.pos) < 30 && Math.random() < .45) later.startFlee(n);
    }
  }
}
function truckMount(t, out) { return out.set(0, 2.85, -2.15).applyMatrix4(t.g.matrixWorld); }
function gunnerEye(t, out) { // behind the gun, looking through the shield's window
  const k = t.kind; t.turret.updateWorldMatrix(true, false);
  return out.set(0, k === 'zu' ? .62 : k === 'rkt' ? .95 : .42, k === 'zu' ? -.85 : k === 'rkt' ? -1.5 : -1.05).applyMatrix4(t.turret.matrixWorld);
}


export { trucks, makeTruck, SHAS, spawnTruck, _n, _q, _m, placeTruck, hurtTruck, truckMount, gunnerEye, makeCab, driverEye, DRIVER_EYE, CAB_FIT, zuReady, techReady, cabReady };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  hurtTruck: { get: () => hurtTruck, enumerable: true },
  trucks: { get: () => trucks, enumerable: true },
});
