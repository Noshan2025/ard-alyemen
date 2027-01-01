// src/levels/water.js — the open sea of the coastal cities: turquoise over the shallows, deep blue-green further out,
// moving swell, and lines of foam that run up the real shoreline (its distance map comes from the satellite photo)
import * as THREE from 'three';
const time = { value: 0 };
function seaWater(shore, y) {
  const n = shore.n, px = new Uint8Array(n * n);
  for (let i = 0; i < px.length; i++) px[i] = Math.max(0, Math.min(255, 128 + shore.d[i] * 2)); // half a unit per step
  const map = new THREE.DataTexture(px, n, n, THREE.RedFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .24, metalness: 0, transparent: true, depthWrite: false });
  m.onBeforeCompile = sh => {
    sh.uniforms.uShore = { value: map }; sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSea; uniform sampler2D uShore; uniform float uT; float seaFoam = 0.;
      vec2 wv(vec2 p, vec2 d, float k, float s, float a){ return d * a * cos(dot(p, d) * k + uT * s); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 uv = vSea.xz / 1280. + .5; float sd = (texture2D(uShore, clamp(uv, .003, .997)).r * 255. - 128.) * .5;
        float deep = smoothstep(2., 46., sd), n = ns(vSea.xz * .55 + uT * .25), n2 = ns(vSea.xz * .09 - uT * .03);
        vec3 c = mix(vec3(.10, .36, .34), vec3(.018, .105, .135), deep) * (.86 + n2 * .3);
        float run = sd + n * 2.2 + n2 * 2., w1 = fract(run * .11 + uT * .085);                     // breakers walking in to the beach
        seaFoam = smoothstep(.86, .97, w1) * smoothstep(13., 3., sd) * smoothstep(.25, .6, n + .15) + smoothstep(1.9, .5, sd + n * 1.2);
        seaFoam = clamp(seaFoam, 0., 1.);
        diffuseColor.rgb = mix(c, vec3(.85, .88, .86), seaFoam * .8);
        diffuseColor.a = mix(mix(.5, .96, smoothstep(0., 26., sd)), .85, seaFoam); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float d = length(vSea - cameraPosition), f1 = 1. / (1. + d * .012), f2 = smoothstep(130., 25., d); vec2 p = vSea.xz;
        vec2 g = (wv(p, vec2(.8, .6), .35, 1.1, .06) + wv(p, vec2(-.5, .86), .55, 1.5, .05) + wv(p + n2(p), vec2(.97, -.2), .92, 2.1, .045)) * f1
          + (wv(p, vec2(.3, .95), 2.3, 3.1, .05) + wv(p, vec2(-.9, .4), 3.1, 3.9, .045) + (vec2(ns(p * 2.3 + uT), ns(p * 2.3 - uT + 9.)) - .5) * .16) * f2;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1., -g.y)), 0.)).xyz); }
      roughnessFactor = mix(roughnessFactor, .8, seaFoam);`)
      .replace('n2(p)', 'ns(p * .2) * 6.');
  };
  m.customProgramCacheKey = () => 'sea';
  const w = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), m); w.rotation.x = -Math.PI / 2; w.position.y = y; w.receiveShadow = true; w.renderOrder = -1;
  w.onBeforeRender = () => { time.value = performance.now() / 1000 % 3600; };
  return w;
}
export { seaWater };
