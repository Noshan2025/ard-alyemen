// src/levels/shapes.js — rounded, irregular shapes for everything that used to be a plain box: filled sandbags, dry-laid stones,
// bundles and mattresses on the pickups, sacks and heaps on the market stalls.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// a pillow: a ball pulled towards a box. e: 1 = ball, .2 = nearly a box
function pillow(w, h, d, e = .45, su = 10, sv = 6) {
  const g = new THREE.SphereGeometry(1, su, sv), P = g.attributes.position, f = v => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, f(P.getX(i)) * w / 2, f(P.getY(i)) * h / 2, f(P.getZ(i)) * d / 2);
  g.computeVertexNormals(); return g;
}
function tint(g, r, gg, b) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// a wall of filled bags in running bond, L long, H high, D deep
function bagWall(L, H, D, seed = 5) {
  const R = rng(seed), out = [], rows = 5, rh = H / (rows - .45);
  for (let r = 0; r < rows; r++) { const n = Math.round(L / .62), off = r % 2 ? .5 : 0;
    for (let i = 0; i < n + (off ? 1 : 0); i++) { const end = off && (i === 0 || i === n), w = L / n * (end ? .55 : 1.04), x = end ? (i ? L / 2 - w / 2 : -L / 2 + w / 2) : (i + .5 - off) * L / n - L / 2;
      const g = pillow(w, rh * 1.22, D * (1 - r * .035), .5, 8, 5), v = .82 + R() * .3; g.rotateZ((R() - .5) * .09); g.rotateY((R() - .5) * .12); g.translate(x, rh * (r + .5), (R() - .5) * .05); out.push(tint(g, v, v * (.97 + R() * .05), v * (.93 + R() * .07))); } }
  return mergeGeometries(out);
}
// dry-laid stones of many sizes round a dark core
function stoneWall(L, H, D, seed = 9) {
  const R = rng(seed), out = [], core = new THREE.BoxGeometry(L * .94, H * .86, D * .6).toNonIndexed(); core.translate(0, H * .43, 0); out.push(core);
  for (let y = 0; y < H - .08;) { const rh = .2 + R() * .12;
    for (const sd of [-1, 1]) for (let x = -L / 2; x < L / 2 - .1;) { const w = Math.min(.24 + R() * .34, L / 2 - x + .06), g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, a = R() * 9, b = R() * 9;
      for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), f = v => Math.sign(v) * Math.abs(v) ** .62, k = 1 + Math.sin(X * 3 + a) * Math.sin(Y * 4 + b) * .13; P.setXYZ(i, f(X) * w * .53 * k, f(Y) * rh * .56 * k, f(Z) * D * .3 * k); }
      g.rotateZ((R() - .5) * .16); g.translate(x + w / 2, y + rh / 2, sd * D * .27); out.push(g); x += w; }
    y += rh; }
  for (const g of out) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const g = mergeGeometries(out); g.computeVertexNormals(); return g;
}
export { pillow, bagWall, stoneWall, tint, rng };
// a box with soft edges and slightly swollen sides (gabion baskets, draped tables); keeps the box's own texture layout
function bulge(w, h, d, k = .05, r = .06) {
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) * 2, y = P.getY(i) * 2, z = P.getZ(i) * 2, c = Math.max(0, Math.abs(x) + Math.abs(z) - 1.5) * r * 2, s = 1 + k * (1 - y * y) * 2 - c; P.setXYZ(i, x * w / 2 * s, y * h / 2 - (y > 0 ? (x * x + z * z) * .02 * h : 0), z * d / 2 * s); }
  g.computeVertexNormals(); return g;
}
// a rope tied right round a load w wide and h high
function rope(w, h, r = .018) {
  const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, f = v => Math.sign(v) * Math.abs(v) ** .45; pts.push(new THREE.Vector3(f(Math.cos(a)) * w / 2, f(Math.sin(a)) * h / 2, 0)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, r, 4, true);
}
// a canvas canopy: straight sides curving over into the roof
function canopy(w, h, d) {
  const s = new THREE.Shape(), a = w / 2, r = Math.min(a, h) * .55; s.moveTo(-a, 0); s.lineTo(-a, h - r); s.quadraticCurveTo(-a, h, -a + r, h); s.lineTo(a - r, h); s.quadraticCurveTo(a, h, a, h - r); s.lineTo(a, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .04, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -d / 2 + .04); return g;
}
// a garment on a hanger, seen from the front: 0 shirt, 1 long dress, 2 shawl
function garment(kind, h) {
  const s = new THREE.Shape(), q = kind ? .16 : .2;
  if (kind === 2) { s.moveTo(-.13, 0); s.lineTo(.13, 0); s.lineTo(.17, -h); s.lineTo(-.15, -h * .94); }
  else { s.moveTo(-.07, 0); s.quadraticCurveTo(0, -.06, .07, 0); s.lineTo(.19, -.05); s.lineTo(.29, kind ? -.5 : -.3); s.lineTo(.21, kind ? -.53 : -.33); s.lineTo(.16, -.2); s.lineTo(q + .03, -h); s.lineTo(-q - .03, -h); s.lineTo(-.16, -.2); s.lineTo(-.21, kind ? -.53 : -.33); s.lineTo(-.29, kind ? -.5 : -.3); s.lineTo(-.19, -.05); }
  s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .015, bevelEnabled: true, bevelSize: .01, bevelThickness: .012, bevelSegments: 1, curveSegments: 4 }); return g;
}
// an open sack, full to the brim
const sackGeo = () => new THREE.LatheGeometry([[0, 0], [.2, .01], [.265, .1], [.275, .25], [.245, .42], [.25, .5], [.285, .54], [.27, .57], [.225, .55]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
const heapGeo = (r = .23, h = .14) => new THREE.LatheGeometry([[r, 0], [r * .8, h * .5], [r * .4, h * .88], [.001, h]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
// the squad's plate carrier, in metres round the chest bone: front and back plates, shoulder straps, side bands, three rifle pouches,
// a radio with its aerial and a medical pouch. c: [vest, pouches]
function plateCarrier(c, flag) {
  const out = [], C = new THREE.Color(), add = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); C.set(hex); out.push(tint(g, C.r, C.g, C.b)); };
  const plate = (sd, hex) => { // an armour plate: shooter's cut at the top corners, bent round the body, padded edges
    const s = new THREE.Shape(); s.moveTo(-.135, -.17); s.lineTo(.135, -.17); s.quadraticCurveTo(.155, -.17, .155, -.15); s.lineTo(.155, .05); s.lineTo(.1, .155); s.quadraticCurveTo(0, .13, -.1, .155); s.lineTo(-.155, .05); s.lineTo(-.155, -.15); s.quadraticCurveTo(-.155, -.17, -.135, -.17);
    const g = new THREE.ExtrudeGeometry(s, { depth: .028, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 5, steps: 1 }).toNonIndexed(), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, P.getZ(i) - x * x * 2.1); } if (sd < 0) g.rotateY(Math.PI); g.translate(0, 0, sd > 0 ? .124 : -.112); add(g, hex); };
  plate(1, c[0]); plate(-1, c[0]);
  for (const sx of [-1, 1]) { // shoulder straps with their pads
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.088, .13, .145], [.1, .2, .1], [.104, .232, .01], [.1, .2, -.1], [.088, .13, -.132]].map(([x, y, z]) => new THREE.Vector3(sx * x, y, z))), 12, .021, 6), c[0]);
    add(pillow(.062, .03, .13, .5).translate(sx * .104, .243, .005), c[1]); }
  for (const y of [-.12, -.045]) { const pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * .186, y, Math.sin(a) * .14)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 32, .03, 6, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i) / .14, P.getX(i) / .186), q = Math.cos(a) * .186, w = Math.sin(a) * .14; P.setX(i, q + (P.getX(i) - q) * .45); P.setZ(i, w + (P.getZ(i) - w) * .45); } add(g, c[1]); }
  for (const x of [-.088, 0, .088]) { add(pillow(.078, .15, .05, .3).translate(x, -.095, .178 - x * x * 2), c[1]); add(pillow(.08, .045, .056, .35).translate(x, -.035, .179 - x * x * 2), c[0]); }
  for (let y = .03; y < .1; y += .028) add(new THREE.BoxGeometry(.2, .01, .006, 1, 1, 1).translate(0, y, .17), c[1]); // webbing
  add(pillow(.06, .125, .045, .35).translate(.13, .045, .135), 0x1c1d1b); add(new THREE.CylinderGeometry(.004, .005, .2, 5).translate(.145, .19, .135), 0x141414);
  add(pillow(.15, .1, .05, .35).translate(0, -.08, -.165), c[1]); add(pillow(.2, .16, .05, .4).translate(0, .055, -.162), c[0]);
  if (flag) for (const [y, h] of [[.117, 0xce1126], [.107, 0xf2f2f2], [.097, 0x0c0c0c]]) add(new THREE.BoxGeometry(.05, .01, .004).translate(0, y, .172), h);
  return mergeGeometries(out);
}
export { bulge, rope, canopy, garment, sackGeo, heapGeo, plateCarrier };
