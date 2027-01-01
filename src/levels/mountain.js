// src/levels/mountain.js — the mountains: a finer height grid with gullies and rock ledges on the slopes, a range of hills closing the
// horizon beyond the playable square, the rock colour of each region, and the ground drawn in pieces so what is behind the camera costs nothing.
import * as THREE from 'three';
import { LV, clamp, isTouch, SET } from '../core.js';
// rock: colour of bare rock · dust: colour of the lighter ledges and scree · sky: height of the far range in metres (0 = open horizon)
// cut: how sharply the slopes step into ledges · mesa: flat-topped cliffs · green: how much grows on the gentle slopes
const LOOK = {
  haraz:   { rock: 0x6b6056, dust: 0x9a8a74, sky: 78, cut: .5, green: .5 },   // dark trap basalt over terraces
  hajjah:  { rock: 0x6e6457, dust: 0xa09078, sky: 82, cut: .5, green: .45 },
  taiz:    { rock: 0x655d52, dust: 0x978a72, sky: 105, cut: .4, green: .6 },  // Jabal Sabir
  ghula:   { rock: 0x756755, dust: 0xa8977a, sky: 66, cut: .6, green: .3 },
  sanaa:   { rock: 0x6f6156, dust: 0xa08c74, sky: 58, cut: .5, green: .05 },  // Nuqum and Ayban
  amran:   { rock: 0x7a6d5c, dust: 0xb09f82, sky: 44, cut: .6, green: .1 },
  saada:   { rock: 0x86684f, dust: 0xb39570, sky: 54, cut: .6, green: .05 }, // brown sandstone
  anan:    { rock: 0x80654e, dust: 0xae9271, sky: 52, cut: .65, green: 0 },
  shibam:  { rock: 0xa88c68, dust: 0xc9b18a, sky: 62, cut: .9, mesa: true, green: 0 }, // the limestone walls of Wadi Hadramawt
  dhamar:  { rock: 0x4b4540, dust: 0x857a6b, sky: 34, cut: .3, green: .05 },  // black cinder
  aden:    { rock: 0x3f3732, dust: 0x66584c, sky: 0, cut: .45, green: 0 },    // the burnt crater walls of Shamsan
  socotra: { rock: 0x8b857b, dust: 0xb5aea0, sky: 0, cut: .4, green: .25 }    // grey Hajhir granite
}, PLAIN = { rock: 0x8a775f, dust: 0xb7a182, sky: 0, cut: .3, green: 0 };
const look = LOOK[LV.id] || PLAIN;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// twice as many height samples. keep(x, z) → 0 where the ground must stay exactly as it was (town, roads, sites), 1 on open slopes
function refine(H, N, SIZE, o) {
  const M = N * 2 - 1, F = new Float32Array(M * M), cell = SIZE / (M - 1), { vnoise, keep, base, floor, edge } = o;
  const at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  const rid = (x, z) => 1 - Math.abs(vnoise(x, z) * 2 - 1);
  const mid = (a, b, c, d) => (-a + 9 * b + 9 * c - d) / 16; // smooth curve through the samples instead of straight facets
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const a = i >> 1, b = j >> 1, u = i & 1, v = j & 1, x = i * cell - SIZE / 2, z = j * cell - SIZE / 2;
    const lin = (at(a, b) + at(a + u, b) + at(a, b + v) + at(a + u, b + v)) / 4, k = keep(x, z);
    if (k <= 0) { F[j * M + i] = lin; continue; }
    const row = q => u ? mid(at(a - 1, q), at(a, q), at(a + 1, q), at(a + 2, q)) : at(a, q);
    let h = lin + ((v ? mid(row(b - 1), row(b), row(b + 1), row(b + 2)) : row(b)) - lin) * k;
    const q = Math.max(Math.abs(x), Math.abs(z)), far = LV.id === 'aden' ? 0 : sm(edge, edge + 70, q) * (floor > -1e8 ? sm(floor, floor + 5, lin) : 1);
    let s = Math.hypot(at(a + 1, b) - at(a - 1, b), at(a, b + 1) - at(a, b - 1)) / (4 * cell);
    if (far > 0) { // the far range: long ridges broken by valleys, standing on the real relief
      const r = rid(x * .0052 + 3, z * .0052 + 8), r2 = rid(x * .017 + 1, z * .017), w = .4 + .6 * vnoise(x * .0032 + 11, z * .0032);
      const tan = o.sky && o.sky(x, z, edge);
      if (tan != null) { const dist = Math.hypot(x, z), up = Math.max(0, tan); h = h + (Math.max(floor + 1, base + dist * tan * 1.3) - h) * far; h += (r2 - .5) * (1.5 + up * 26) * far; s = Math.max(s, far * Math.min(.8, up * 7)); } // the real mountains, at their real bearing and height over the horizon
      else if (look.sky) { let up = look.sky * w * (.35 + .8 * r * r + .3 * r2);
      if (look.mesa) up = look.sky * (.25 * sm(.2, .5, r + r2 * .25) + .75 * sm(.52, .66, r + r2 * .25 + w * .1));
      h += up * far + (r2 - .5) * 9 * far; s = Math.max(s, far * .7); }
    }
    const w = sm(.14, .5, s) * k * (h > floor ? 1 : 0);
    if (w > 0) {
      const n = vnoise(x * .021, z * .021), wild = Math.max(far, sm(.95, 1.35, s)); // too steep to climb: free to be broken rock
      h += w * ((rid(x * .043 + n * 1.4, z * .043) - .55) * (2.6 + wild * 7) + (rid(x * .12, z * .12 + n) - .5) * (1 + wild * 3));
      const st = wild > .5 ? 8 : 4.2, t = (h - base) / st + n * .8, f = t - Math.floor(t); // ledges: a step of rock, then a shelf
      h += w * look.cut * (wild > .5 ? 1 : .45) * st * (sm(.3, .75, f) - f);
    }
    F[j * M + i] = h;
  }
  // beyond the playable square the ground is drawn at the old density: put the samples in between exactly on its faces
  const q = (M - 1) / 4, out = (i, j) => i <= q || i >= M - 1 - q || j <= q || j >= M - 1 - q;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = i & 1, v = j & 1; if (!(u || v) || !out(i, j)) continue; const g = (a, b) => F[b * M + a];
    F[j * M + i] = u && v ? (g(i - 1, j + 1) + g(i + 1, j - 1)) / 2 : u ? (g(i - 1, j) + g(i + 1, j)) / 2 : (g(i, j - 1) + g(i, j + 1)) / 2; }
  return [F, M];
}
// how open each point is to the sky: gullies darker, crests lighter
function openness(H, N, i, j) {
  const g = (a, b) => H[clamp(b, 0, N - 1) * N + clamp(a, 0, N - 1)], c = g(i, j);
  const near = (g(i - 2, j) + g(i + 2, j) + g(i, j - 2) + g(i, j + 2)) / 4 - c, wide = (g(i - 6, j) + g(i + 6, j) + g(i, j - 6) + g(i, j + 6)) / 4 - c;
  return clamp(1 - near * .16 - wide * .035, .58, 1.18);
}
// cut the ground into square pieces sharing one material; far pieces use every second sample
function pieces(geo, N, mat, scene) {
  const S = 48, A = geo.attributes, q = (N - 1) / 4, list = [];
  for (let cj = 0; cj < N - 1; cj += S) for (let ci = 0; ci < N - 1; ci += S) {
    const inner = ci >= q && ci < N - 1 - q && cj >= q && cj < N - 1 - q, st = inner ? 1 : 2, n = S / st + 1, g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'color']) { const src = A[k], w = src.itemSize, d = new Float32Array(n * n * w); let p = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = ((cj + j * st) * N + ci + i * st) * w; for (let c = 0; c < w; c++) d[p++] = src.array[a + c]; }
      g.setAttribute(k, new THREE.BufferAttribute(d, w)); }
    const ix = new Uint16Array((n - 1) * (n - 1) * 6); let p = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; ix.set([a, b, a + 1, b, b + 1, a + 1], p); p += 6; }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.dyn = true; m.name = 'ground'; scene.add(m); list.push(m);
  }
  geo.dispose(); return list;
}

// ---------- the surface: soil from the satellite photo, layered rock in the region's own colour on the slopes ----------
const LITE = isTouch || SET.lite;
const lin = h => new THREE.Color(h);
const uniforms = { rkCol: { value: lin(look.rock) }, rkDust: { value: lin(look.dust) }, rkGreen: { value: look.green }, shoreY: { value: -1e9 } };
const HEAD = `
  uniform vec3 rkCol, rkDust; uniform float rkGreen, shoreY;
  const vec3 LUM = vec3(.299, .587, .114); float rkA = 0.; // rock share, worked out once per pixel
  vec3 rkW(){ vec3 w = pow(abs(vWN), vec3(4.)); w.y *= .3; return w / (w.x + w.y + w.z); }
  float rkAmt(){ float sl = 1. - normalize(vWN).y; float n = texture2D(rockMap, vWP.xz * .011).g; return smoothstep(.045, .17, sl + (n - .09) * .45); }
  vec3 rkTri(sampler2D m, float k){ vec3 w = rkW(); return texture2D(m, vWP.zy * k).rgb * w.x + texture2D(m, vWP.xz * k).rgb * w.y + texture2D(m, vWP.xy * k).rgb * w.z; }`;
const COLOR = `#include <color_fragment>
  { vec3 sat = texture2D(satMap, vSat).rgb; float dist = length(vWP - cameraPosition);
    float gr = clamp(mix(1.0, dot(sampledDiffuseColor.rgb, LUM) / satGL, .7), .5, 1.55);
    float sl = dot(sat, LUM); sat = mix(vec3(sl), sat, .8); sat *= min(1., .5 / max(sl, .01)); sat = mix(sat, rkDust * (.55 + sl), .35) * vec3(.95, 1., 1.02) * .92; // the evening sun warms it again
    float gn = texture2D(rockMap, vWP.zx * .006).g;
    sat *= .8 + 2.2 * gn;                                                       // broad patches of darker and lighter soil
    sat = mix(sat, vec3(.10, .125, .045) * (.7 + gr * .5), rkGreen * smoothstep(.07, .11, gn) * smoothstep(.16, .05, 1. - normalize(vWN).y) * .75);
    diffuseColor.rgb = sat * gr * vColor.rgb;
    float rk = rkA = rkAmt();
    if (rk > .001) {
      float t = dot(rkTri(rockMap, .085), LUM) / .13;
      #ifndef RK_LITE
      t = t * .62 + dot(rkTri(rockMap, .019), LUM) / .13 * .38;
      if (dist < 60.) t *= mix(1., clamp(dot(rkTri(rockMap, .41), LUM) / .125, .45, 1.7), .6 * smoothstep(60., 15., dist)); // cracks and grain up close
      #endif
      float wob = textureLod(rockMap, vWP.xz * .004, 6.).r * 9., band = textureLod(rockMap, vec2(vWP.x * .0015 + vWP.z * .0011, (vWP.y + wob) * .021), 3.5).g; // beds of harder and softer rock
      vec3 rc = mix(rkCol, rkDust, smoothstep(.06, .14, band) * .65 + smoothstep(.75, .95, normalize(vWN).y) * .3);
      rc = mix(rc, rc * sat / max(dot(sat, LUM), .03), .25) * clamp(t, .28, 1.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, rc * vColor.rgb, rk * .94);
    }
    if (shoreY > -1e8) { // the beach: pale sand, dark and wet where the waves run up
      float hb = vWP.y - shoreY, b = smoothstep(2.9, 1.3, hb + (gn - .09) * 9.);
      vec3 sand = vec3(.52, .42, .29) * (.55 + gr * .45) * mix(.5, 1., smoothstep(.12, .5, hb));
      diffuseColor.rgb = mix(diffuseColor.rgb, sand, b); rkA *= 1. - b;
    } }`;
const NORMAL = `#include <normal_fragment_maps>
  { float rk = rkA;
    if (rk > .001) { vec3 n = normalize(vWN), w = rkW(), tx = texture2D(rockNor, vWP.zy * .085).xyz * 2. - 1., ty = texture2D(rockNor, vWP.xz * .085).xyz * 2. - 1., tz = texture2D(rockNor, vWP.xy * .085).xyz * 2. - 1.;
      #ifndef RK_LITE
      float nk = 1.2 * smoothstep(60., 15., length(vWP - cameraPosition));
      if (nk > 0.) { tx.xy += (texture2D(rockNor, vWP.zy * .41).xy * 2. - 1.) * nk; ty.xy += (texture2D(rockNor, vWP.xz * .41).xy * 2. - 1.) * nk; tz.xy += (texture2D(rockNor, vWP.xy * .41).xy * 2. - 1.) * nk; }
      #endif
      vec3 wn = normalize(vec3(n.x, tx.y * 1.9 + n.y, tx.x * 1.9 + n.z) * w.x + vec3(ty.x * 1.9 + n.x, n.y, ty.y * 1.9 + n.z) * w.y + vec3(tz.x * 1.9 + n.x, tz.y * 1.9 + n.y, n.z) * w.z);
      normal = normalize(mix(normal, (viewMatrix * vec4(wn, 0.)).xyz, rk)); } }`;
const ground = { uniforms, head: (LITE ? '\n#define RK_LITE\n' : '') + HEAD, color: COLOR, normal: NORMAL, key: 'ground-rock-s' + (LITE ? 'L' : '') };

// ---------- loose stones: blocks split along flat faces, wearing the same rock ----------
function blockGeo(seed = 1, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3(); let s = seed * 7919; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cuts = Array.from({ length: 11 }, () => [new THREE.Vector3(R() * 2 - 1, (R() * 2 - 1) * .8, R() * 2 - 1).normalize(), .52 + R() * .34]);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); for (const [n, d] of cuts) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .94); }
    v.multiplyScalar(1 + Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * .05); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function stoneMat(map, nor) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .96 }), U = { rkCol: uniforms.rkCol, rkDust: uniforms.rkDust };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp, vTone; varying vec3 vOP, vON;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = normalize(mat3(instanceMatrix) * objectNormal).y; vTone = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5); vOP = position * length(instanceMatrix[0].xyz) + vTone * 7.; vON = objectNormal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp, vTone; varying vec3 vOP, vON; uniform vec3 rkCol, rkDust;')
      .replace('#include <map_fragment>', `{ vec3 w = pow(abs(vON), vec3(4.)); w /= w.x + w.y + w.z;
        vec3 c = texture2D(map, vOP.zy * .3).rgb * w.x + texture2D(map, vOP.xz * .3).rgb * w.y + texture2D(map, vOP.xy * .3).rgb * w.z;
        diffuseColor.rgb = mix(rkCol, rkDust, .1 + .3 * vTone + .3 * smoothstep(.3, 1., vUp)) * clamp(dot(c, vec3(.299, .587, .114)) / .13, .35, 1.8) * (.72 + .28 * smoothstep(-.6, .4, vUp)); }`); };
  m.customProgramCacheKey = () => 'stone'; return m;
}
// dry-stone terrace walls in the local rock
let _wall = null;
function stoneWallMat() {
  if (_wall) return _wall; const L = new THREE.TextureLoader(), T = f => { const t = L.load('models/env/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }, d = T('stonewall.jpg'); d.colorSpace = THREE.SRGBColorSpace;
  _wall = new THREE.MeshStandardMaterial({ map: d, normalMap: T('stonewall_n.jpg'), color: new THREE.Color(look.dust).lerp(new THREE.Color(look.rock), .6).multiplyScalar(.72), roughness: 1 });
  _wall.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= clamp(dot(texture2D(map, vMapUv).rgb, vec3(.299, .587, .114)) / .072, .3, 1.7);'); }; // the photo gives the joints, the region gives the colour
  _wall.customProgramCacheKey = () => 'drystone'; return _wall;
}
export { stoneWallMat, look, refine, openness, pieces, ground, blockGeo, stoneMat };
