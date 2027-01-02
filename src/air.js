// src/air.js — air you can see: haze that lies low over the ground and thins with height, in every material's own fog,
// and warmer towards the sun. Must run before the first picture, when the shaders are built. Shafts of sunlight are in glow.js.
import * as THREE from 'three';
import { NIGHT, sunDir } from './core.js';
const AIR = { base: 0, H: 16 };
const f = v => v.toFixed(5);
function layAir(base) {
  AIR.base = base; const C = THREE.ShaderChunk, D = NIGHT ? .0011 : .0017;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vAir;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vAir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  C.fog_pars_fragment += '\n#ifdef USE_FOG\n varying vec3 vAir;\n#endif';
  C.fog_fragment += `
#ifdef USE_FOG
 { float aL = length(vAir), aY = clamp((cameraPosition.y - (${f(base)})) / ${f(AIR.H)}, -1., 20.), aD = clamp(vAir.y / ${f(AIR.H)}, -12., 40.);
   float aO = ${f(D)} * aL * exp(-aY) * (abs(aD) < .002 ? 1. : (1. - exp(-aD)) / aD);
   float aS = max(dot(vAir / max(aL, .001), vec3(${f(sunDir.x)}, ${f(sunDir.y)}, ${f(sunDir.z)})), 0.); aS *= aS; aS *= aS;
   gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(vec3(1.), vec3(${NIGHT ? '1.1,1.15,1.3' : '1.35,1.12,.88'}), aS), min(.42, 1. - exp(-aO))); }
#endif`;
}
export { AIR, layAir };
