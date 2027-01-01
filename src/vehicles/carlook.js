// src/vehicles/carlook.js — what makes the vehicles look driven rather than moulded: lacquered paint with road dust on it, glass you
// can see seats through, rubber and alloy wheels, moulded lamps, Yemeni-style number plates. All of it is done in the materials
// (no transparent sorting, no extra geometry but the plates). Everything is worked out in car space: ground at y = 0, nose to +z.
import * as THREE from 'three';
import { SET, isTouch, canvasTex } from '../core.js';
const LIGHT = isTouch || SET.lite; // phones and light mode: no clear-coat layer
const noise = (() => { // tiling soft noise, two scales in one texture
  const n = 128, d = new Uint8Array(n * n * 4), lat = k => { const a = Array.from({ length: k * k }, Math.random); return (x, y) => { const u = x / n * k, v = y / n * k, i = u | 0, j = v | 0, s = t => t * t * (3 - 2 * t), fu = s(u - i), fv = s(v - j), g = (p, q) => a[(q % k) * k + p % k]; return (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv; }; };
  const a = lat(5), b = lat(13), c = lat(47);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = a(x, y) * .5 + b(x, y) * .3 + c(x, y) * .2, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = v * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
const DUST = 'vec3(.36, .265, .175)';
const VERT = {
  paint: 'vCP = position; vCN = normal; vCS = carS;',
  glass: 'vCP = position; vCN = normal; vCS = 0.; vCV = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;',
};
// each kind changes the surface colour (COL), then roughness / metalness (ROU), then the light it gives off by itself (EMI)
const COL = {
  // dust thrown up from the sills, a thin film on everything facing the sky, darkness underneath
  paint: `float cN = texture2D(carN, vCP.zy * .42 + vec2(vCP.x * .3 + vCS, 0.)).r, cF = texture2D(carN, vCP.zx * 1.7 + vCP.y).r;
    cDust = max(smoothstep(.95, .2, vCP.y + (cN - .5) * .9) * (.28 + .45 * cF), smoothstep(.45, 1., vCN.y) * (.06 + .34 * cN * cF));
    cDust = clamp(cDust * (.3 + .85 * vCS), 0., .7);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${DUST}, cDust) * mix(.3, 1., smoothstep(-.95, -.2, vCN.y)) * mix(.45, 1., smoothstep(.12, .5, vCP.y));`,
  part: `cDust = .16 * texture2D(carN, vCP.zy * .8 + vCP.x).r + .14 * smoothstep(.8, .2, vCP.y); diffuseColor.rgb = mix(diffuseColor.rgb, ${DUST}, cDust);`,
  // tarpaulin, blankets, sacks: sun-faded, creased, dusty on top
  cloth: `float cN = texture2D(carN, vCP.zy * vec2(.5, 1.1) + vCP.x * .7).r, cF = texture2D(carN, vCP.zx * vec2(1.9, 1.3) + vCP.y * 2.3).r;
    cDust = .1 + .35 * cN * smoothstep(-.2, 1., vCN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))), .3) * (.42 + .75 * cN) * (.72 + .5 * cF); diffuseColor.rgb = mix(diffuseColor.rgb, ${DUST}, cDust);`,
  // tyre and rim told apart by the distance from the axle
  wheel: `float cR = length(vCP.yz) / carR, cT = smoothstep(.64, .67, cR), cN = texture2D(carN, vCP.yz * 1.6 + vCP.x).r;
    cDust = (.05 + .38 * cN) * mix(.7, 1., cT); vec3 rim = vec3(.5, .51, .52) * smoothstep(.02, .5, dot(diffuseColor.rgb, vec3(.33))) + .015;
    diffuseColor.rgb = mix(mix(rim, vec3(.022, .021, .02), cT), ${DUST}, cDust * mix(.6, .55, cT));`,
  tyre: `cDust = .05 + .38 * texture2D(carN, vCP.yz * 1.6 + vCP.x).r; diffuseColor.rgb = mix(vec3(.022, .021, .02), ${DUST}, cDust * .55);`,
  rim: `cDust = .12 + .4 * texture2D(carN, vCP.yz * 1.6 + vCP.x).r; diffuseColor.rgb = mix(diffuseColor.rgb, ${DUST}, cDust); `,
  lamp: `float cV = .5 + .5 * cos(vCP.x * 95.), cH = .5 + .5 * cos(vCP.y * 60.); bool cFr = vCP.z > 0.;
    diffuseColor.rgb = cFr ? vec3(.42, .45, .47) * (.45 + .55 * cV) : vec3(.34, .01, .008) * (.5 + .3 * cV + .2 * cH);`,
  // looking in: the ray runs on through the cabin to the seats, then to the far windows
  glass: `vec3 cV = normalize(vCV), cHi = carHi - vec3(.07, .03, .1), cLo = vec3(-cHi.x, carLo.y - .5, carLo.z + .1);
    cV += vec3(equal(cV, vec3(0.))) * 1e-4; vec3 cP = clamp(vCP, cLo, cHi), cE = (mix(cLo, cHi, step(0., cV)) - cP) / cV; float cT = min(cE.x, min(cE.y, cE.z)); vec3 cH = cP + cV * cT;
    float cSill = max(carLo.y, carHi.y - .52) + .07; vec3 cIn = vec3(.03, .026, .022) * (.5 + .5 * smoothstep(cSill - .5, cHi.y, cH.y));
    float cOpen = smoothstep(cSill, cSill + .03, cH.y) * smoothstep(cHi.y + .01, cHi.y - .04, cH.y);
    if (cE.x <= cE.z) cOpen *= smoothstep(.05, .08, abs(mod(cH.z - cHi.z + 1.25, .95) - .475 + .4)); else cOpen *= smoothstep(cHi.x, cHi.x - .1, abs(cH.x));
    if (cE.y > cT) cIn = mix(cIn, vec3(.115, .11, .105), cOpen);
    for (int i = 0; i < 3; i++) { float z = cHi.z - 1.3 - float(i) * .92, t = (z - cP.z) / cV.z; if (t < 0. || t > cT) continue;
      vec2 q = (cP + cV * t).xy; q.x = abs(q.x) - cHi.x * .52; float s = min(length(max(abs(q - vec2(0., cSill - .3)) - vec2(.17, .28), 0.)) - .06, length(max(abs(q - vec2(0., cSill + .14)) - vec2(.07, .035), 0.)) - .05);
      cIn = mix(cIn, vec3(.034, .029, .024) * (.7 + .5 * smoothstep(cSill - .3, cSill + .2, q.y)), smoothstep(.012, -.012, s)); }
    cDust = .05 + .2 * texture2D(carN, vCP.zy * .9 + vCP.x).r * smoothstep(carHi.y, carLo.y, vCP.y); diffuseColor.rgb = ${DUST} * cDust;`,
};
const ROU = 'roughnessFactor = mix(roughnessFactor, .95, min(1., cDust * 1.25));', MET = 'metalnessFactor *= 1. - cDust;';
const EMI = { glass: 'totalEmissiveRadiance += cIn * (1. - cDust);', lamp: 'totalEmissiveRadiance += cFr ? vec3(.05) : vec3(.05, 0., 0.);' };
const SPEC = { glass: 'material.specularColor = vec3(.10);', lamp: 'material.specularColor = vec3(.16);' };
function dress(m, kind, u = {}) {
  const k = kind === 'glass' ? 'glass' : 'paint', U = { carN: { value: noise }, carR: { value: u.r || .34 }, carS: { value: Math.random() }, carLo: { value: u.lo || new THREE.Vector3(-.8, 1, -1.5) }, carHi: { value: u.hi || new THREE.Vector3(.8, 1.5, 1.2) } };
  const decl = '\nvarying vec3 vCP, vCN, vCV; varying float vCS;\n';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float carS;' + decl).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCV = vec3(0.); ' + VERT[k]);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + decl + 'uniform sampler2D carN; uniform float carR; uniform vec3 carLo, carHi; float cDust = 0.;\n')
      .replace('#include <color_fragment>', (kind === 'lamp' ? '' : '#include <color_fragment>\n') + COL[kind])
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (kind === 'glass' ? '' : ROU))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + MET)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (EMI[kind] || ''))
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + (SPEC[kind] || '') + '\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - min(1., cDust * 1.6);\n#endif');
  };
  m.customProgramCacheKey = () => 'car|' + kind;
  return m;
}
// solid colours (white, cream, taxi yellow) are plain lacquer; silver and the dark colours carry metal flake
function carPaint(color, map) {
  const c = new THREE.Color(color), h = c.getHSL({}), solid = (h.l > .72 && color !== 0xc9ccd0) || (h.s > .6 && h.l > .4);
  if (h.l > .72) c.multiplyScalar(.74); // real white paint sends back about three quarters of the light
  const o = { name: 'body', color: c, map: map || null, metalness: solid ? 0 : .5, roughness: solid ? .42 : .36 };
  return dress(LIGHT ? new THREE.MeshStandardMaterial({ ...o, roughness: .3 }) : new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: .05 }), 'paint');
}
// the glass of one model: its own bounds tell the shader where the seats and the far windows are
function carGlass(mesh) {
  mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox;
  return dress(new THREE.MeshStandardMaterial({ name: 'glass', color: 0, roughness: .04, metalness: 0 }), 'glass', { lo: b.min.clone(), hi: b.max.clone() });
}
const lampMat = dress(new THREE.MeshStandardMaterial({ name: 'lamps', vertexColors: true, roughness: .1, metalness: .1 }), 'lamp');
const wheelMat = (map, r) => dress(new THREE.MeshStandardMaterial({ name: 'wheel', map, roughness: .4, metalness: .55 }), 'wheel', { r });

// ---------- number plates: white with a coloured band, the country's name over Arabic digits; made-up numbers ----------
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const plateMat = new THREE.MeshStandardMaterial({ name: 'plate', roughness: .45, metalness: .1, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(1024, 512, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  for (let i = 0; i < 16; i++) { const x = (i % 4) * 256, y = (i >> 2) * 128, W = 256, H = 128, taxi = i >= 12;
    g.fillStyle = taxi ? '#c99a1e' : '#c9c8c0'; g.fillRect(x, y, W, H); g.strokeStyle = '#1b1b1b'; g.lineWidth = 6; g.strokeRect(x + 5, y + 5, W - 10, H - 10);
    g.fillStyle = taxi ? '#1b1b1b' : '#23508c'; g.fillRect(x + 8, y + 8, 40, H - 16); g.fillStyle = '#eee'; g.font = 'bold 34px Arial'; g.fillText(AR(1 + i % 9), x + 28, y + H / 2);
    g.fillStyle = '#161616'; g.font = 'bold 28px Arial'; g.fillText('اليمن', x + 150, y + 30); g.font = 'bold 60px Arial'; g.fillText(AR(10000 + (Math.random() * 89999 | 0)), x + 150, y + 82);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(110,82,52,${Math.random() * .22})`; g.beginPath(); g.arc(x + Math.random() * W, y + H - Math.random() ** 2 * H, 2 + Math.random() * 12, 0, 7); g.fill(); } }
}) });
// where the bodywork is at the middle of the nose and tail, at plate height (found once per model)
function plateSpots(root, fy = [.52, .6, .45]) {
  const R = new THREE.Raycaster(), out = []; root.updateMatrixWorld(true);
  const list = []; root.traverse(o => { if (o.isMesh) list.push(o); });
  for (const sg of [1, -1]) { let best = null;
    for (const y of sg > 0 ? fy : [.8, .7, .92, .6]) { const z = [];
      for (const [x, dy] of [[0, 0], [-.2, 0], [.2, 0], [0, .05], [0, -.05]]) { R.set(new THREE.Vector3(x, y + dy, sg * 6), new THREE.Vector3(0, 0, -sg)); const h = R.intersectObjects(list, false)[0]; z.push(h ? Math.abs(h.point.z) : 0); }
      const hi = Math.max(...z), dev = hi - Math.min(...z); if (!best || dev < best.dev - .02) best = { y, z: hi, dev }; }
    if (best && best.dev < .6) out.push([sg, best.y, best.z + .012]); }
  return out;
}
function addPlates(g, spots, taxi) {
  const i = taxi ? 12 + (Math.random() * 4 | 0) : Math.random() * 12 | 0, P = [], N = [], U = [], u0 = (i % 4) / 4, v0 = 1 - ((i >> 2) + 1) / 4;
  for (const [sg, y, z] of spots) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(a * sg * .21, y + b * .07, sg * z); N.push(0, 0, sg); U.push(u0 + (a + 1) / 8, v0 + (b + 1) / 8); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (P.length) g.add(new THREE.Mesh(q, plateMat));
}
export { dress, carPaint, carGlass, lampMat, wheelMat, plateSpots, addPlates };
