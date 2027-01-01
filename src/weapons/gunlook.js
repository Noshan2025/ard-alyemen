// src/weapons/gunlook.js — what makes the weapons look real: worn steel edges, chipped paint, wood grain, dust and uneven sheen
// worked out in the shader from the shape itself (so models without textures get them too), a full-length sleeve that leaves the
// view instead of ending in mid-air, and light copies of the real models for weapons lying on the ground.
import * as THREE from 'three';
import { camoMap } from '../squadgear.js';
import { NOISE as SKIN_NOISE, BUMP, handShell, refine, cutGlove, armsGeo, gloveMaterial } from './glove.js';
import { isTouch, SET, LV, later } from '../core.js';
const LITE = isTouch || SET.lite, V3 = THREE.Vector3, SOFT = true; // the other regions' harder grade swallows dark steel: lift it a little there

// which surface a named material is; anything carrying its own colour map is 'tex'
const kindOf = m => { const n = (m.name || '').toLowerCase();
  if (m.map) return 'tex';
  if (/glass|lens/.test(n)) return null;
  if (/wood/.test(n)) return 'wood';
  if (/rubber|hole|bumper/.test(n)) return 'rubber';
  if (/olive|khaki|_od|_ring/.test(n)) return 'paint';
  if (/frame|grip|stock|poly|handle/.test(n)) return 'poly';
  if (/cream|yel|green|brass/.test(n)) return 'plain';
  return 'steel'; };
// [edge wear, dust, sheen variation, wood]
const LOOK = { tex: [.45, .35, .6, 0], wood: [.12, .3, .6, 1], rubber: [0, .6, .5, 0], paint: [.5, .7, .7, 0], poly: [.1, .55, .7, 0], plain: [.2, .4, .5, 0], steel: [.6, .16, .5, 0] };
const NOISE = `
float gh(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// the colour bought in the store (0: none), painted over everything but the lenses; the wear and dust stay on top of it
const SKIN = later.skin = { value: 0 };
const PAINT = `
  if(uSk>.5){ float l=dot(diffuseColor.rgb,vec3(.3,.59,.11)),f=mix(.62,1.,smoothstep(0.,.05,l))*(.82+.36*gB); vec3 c;
    if(uSk<1.5) c=mix(vec3(.17,.108,.052),vec3(.1,.06,.027),smoothstep(.5,.6,gA)*.6);
    else if(uSk<2.5) c=vec3(.011,.012,.014);
    else if(uSk<3.5){ float a=gn(vG*vec3(26.,26.,15.)),b=gn(vG*vec3(31.,31.,18.)+9.); c=vec3(.135,.155,.07); c=mix(c,vec3(.03,.052,.018),smoothstep(.5,.53,a)); c=mix(c,vec3(.1,.055,.025),smoothstep(.58,.61,b)); c=mix(c,vec3(.01,.012,.009),smoothstep(.7,.72,gn(vG*vec3(36.,36.,20.)+21.))); }
    else if(uSk<4.5){ float z=fract(vG.z*3.2+.1); c=z<.333?vec3(.42,.012,.018):z<.666?vec3(.62,.6,.56):vec3(.012); }
    else c=vec3(.5,.235,.03);
    diffuseColor.rgb=c*f; }`;
function finish(m, paint) {
  if (m.userData.fin) return; const k = kindOf(m); if (!k) return; m.userData.fin = k;
  if (k === 'wood') { m.color.setRGB(.2, .098, .042); m.roughness = .52; m.metalness = 0; }
  if (k === 'steel') { m.metalness = Math.max(m.metalness, .6); m.roughness = Math.max(m.roughness, .4); }
  const [w, d, s, wd] = LOOK[k];
  m.onBeforeCompile = sh => { if (paint) sh.uniforms.uSk = SKIN;
    sh.vertexShader = 'attribute vec3 aG;varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;');
    sh.fragmentShader = 'varying vec3 vG;' + (paint ? 'uniform float uSk;' : '') + '\n' + NOISE + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  float gA=gn(vG*14.),gB=gn(vG*vec3(70.,70.,38.)),gC=${LITE ? 'gB' : 'gn(vG*vec3(260.,260.,120.))'};
  vec3 gF=normalize(cross(dFdx(vG),dFdy(vG))+1e-9);
  // how sharply the surface turns: high only on bevels and corners, where handling rubs the finish away
  float gK=length(fwidth(normalize(vNormal)))/max(length(fwidth(vG)),1e-5);
  float gW=smoothstep(110.,420.,gK)*smoothstep(.34,.62,gB*.6+gA*.4)*${w.toFixed(2)};
  float gS=smoothstep(.8,.86,gn(vG*vec3(34.,300.,22.)))*smoothstep(.5,.75,gA)*${(w * (k === 'paint' ? .2 : .3)).toFixed(3)}; // short scratches
  gW=max(gW,gS);
  float gD=smoothstep(.42,.85,gA*.7+gB*.3)*(.35+.65*abs(gF.y))*${d.toFixed(2)};
  float gWood=${wd ? '1.' : k === 'tex' ? 'smoothstep(1.7,2.5,diffuseColor.r/max(diffuseColor.b,.004))*smoothstep(.006,.02,diffuseColor.r)' : '0.'};
  ${wd ? `float gR=gn(vec3(vG.xy*95.+gn(vG*vec3(9.,9.,5.))*3.,vG.z*5.)),gL=gn(vec3(vG.xy*420.,vG.z*16.));
  diffuseColor.rgb*=mix(.5,1.5,gR)*mix(.8,1.15,gL);` : `diffuseColor.rgb*=1.+(gA-.5)*${(s * .4).toFixed(2)}+(gC-.5)*${(s * .18).toFixed(2)};`}
  ${k === 'tex' ? 'diffuseColor.rgb*=mix(vec3(1.),vec3(.92,1.16,.8),gWood);' : ''}${paint ? PAINT : ''}
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${k === 'wood' ? '.3,.19,.1' : '.34,.33,.31'}),gW);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.27,.19),gD*.3);${SOFT ? '' : '\n  diffuseColor.rgb=diffuseColor.rgb*1.3+.014;'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.5),gWood);
  roughnessFactor=clamp(roughnessFactor+(gB-.5)*${(s * .34).toFixed(2)}+(gC-.5)*${(s * .16).toFixed(2)}+gD*.25-gW*.18,.16,1.);${paint ? '\n  if(uSk>4.5) roughnessFactor=.3+gD*.25; else if(uSk>.5) roughnessFactor=max(roughnessFactor,.5);' : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  metalnessFactor=mix(metalnessFactor*(1.-gWood),${k === 'wood' ? '0.' : '.85'},gW)*(1.-gD*.5);${paint ? '\n  if(uSk>4.5) metalnessFactor=.7; else if(uSk>.5) metalnessFactor=mix(.1,.85,gW);' : ''}`);
  };
  m.customProgramCacheKey = () => 'gun-' + k + LITE + !!paint; m.needsUpdate = true;
}
// give every part of the finished weapon its surface; positions in the weapon's own space keep the wear fixed to the metal
const _m = new THREE.Matrix4(), _p = new V3();
function dressGun(g, paint) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert();
  g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; o.receiveShadow = true; // a weapon held in a house's shade darkens with it
    const geo = o.geometry;
    if (!geo.attributes.aG) { _m.multiplyMatrices(inv, o.matrixWorld); const pa = geo.attributes.position, a = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) _p.fromBufferAttribute(pa, i).applyMatrix4(_m).toArray(a, i * 3);
      geo.setAttribute('aG', new THREE.BufferAttribute(a, 3)); }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    for (const m of [].concat(o.material)) finish(m, paint); });
}

// ---- the fighter's arms: the model is cut at the shoulder, inside the view; draw the upper sleeve out until it leaves the frame ----
// the model's forearm and hand are two open shells: a bent wrist showed the hole between them. The end of the forearm is drawn
// on into the heel of the hand and turns with it, so the skin bends instead of parting
function wrists(geo, arm, bones, inv) {
  const at = geo.attributes, P = at.position, W = at.skinWeight, I = at.skinIndex;
  for (const S of ['L', 'R']) { const A = arm[S]; if (!A) continue;
    const fi = bones.findIndex(b => b.name === `Bip01_${S}_Forearm`), hi = bones.findIndex(b => b.name === `Bip01_${S}_Hand`), back = A.toFore.clone().invert(), joint = _p.setFromMatrixPosition(inv[hi].clone().invert()).applyMatrix4(inv[fi]).x, box = new THREE.Box3(), heel = [];
    for (let i = 0; i < P.count; i++) { let best = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, best)) best = k;
      const own = I.getComponent(i, best), x = at.aArm.getX(i); if (own === hi && x > .24 && x < joint + .0235) heel.push(i); if (own !== fi || x < .222) continue;
      _p.fromBufferAttribute(at.aArm, i); box.expandByPoint(_p); _p.x = joint + .014; at.aArm.setX(i, _p.x); _p.applyMatrix4(back); P.setXYZ(i, _p.x, _p.y, _p.z); I.setXYZW(i, hi, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); }
    // and the heel's flared edge is laid exactly on it, its inner lip pushed out of sight
    const cy = (box.min.y + box.max.y) / 2, cz = (box.min.z + box.max.z) / 2, ry = (box.max.y - box.min.y) / 2, rz = (box.max.z - box.min.z) / 2;
    for (const i of heel) { _p.fromBufferAttribute(at.aArm, i); const d = Math.hypot((_p.y - cy) / ry, (_p.z - cz) / rz), lip = _p.x < joint + .0135; if (!lip && d < .98) continue; const k = d > .98 ? (lip ? 1 : 1.07) / d : .7; _p.x = d <= .98 ? _p.x + .02 : lip ? joint + .008 : _p.x + .003; _p.y = cy + (_p.y - cy) * k; _p.z = cz + (_p.z - cz) * k; _p.applyMatrix4(back); P.setXYZ(i, _p.x, _p.y, _p.z); I.setXYZW(i, hi, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); } }
}
// bare forearm between the cuff and the hand, drawn in the arm's own measure (metres along it, angle round it: 0 the back, pi the
// inside): veins and tendons standing out under the skin, pores and blotches, short dark hair thick on the back and thin inside
const ARM_SKIN = '#define RMAX .3\n' + SKIN_NOISE + `
float vein(float g,float c,float w){float d=sin((g-c)*.5)*.078/w;return exp(-d*d);}
void forearm(inout vec3 sk){
  float x=vArm.x,g=atan(vArm.y,vArm.z),in_=smoothstep(.184,.196,x)*(1.-smoothstep(.27,.3,x)),fw=fwidth(g)*15.3+.02; if(in_<=0.) return;
  float n=aN(vArm*260.),m=aN(vArm*70.),wv=(m-.5)*.25;
  float v=max(max(vein(g,.55+.34*sin(x*52.)+wv,.0027),vein(g,-.6+.3*sin(x*61.+2.)+wv,.0023)),max(vein(g,1.75+.34*sin(x*47.+4.1)+wv,.0028),vein(g,2.45+.3*sin(x*64.+.6)+wv,.0021)));
  v=max(v,max(vein(g,-1.7+.3*sin(x*49.+1.2)+wv,.0024),vein(g,1.15+(x-.19)*13.+wv,.0018)*.7))*smoothstep(.15,.75,m);
  float td=(vein(g,3.0,.004)+vein(g,-2.85,.0035))*smoothstep(.2,.25,x);
  rlf=(v*.00062+td*.00025+(n-.5)*.00016+(aN(vArm*620.)-.5)*.0001)*in_*(1.-.85*smoothstep(.225,.265,x));
  sk*=1.+((m-.5)*.16+(n-.5)*.1-td*.03)*in_; sk*=mix(vec3(1.),vec3(.84,.95,.97),v*.6*in_); sk.r*=1.+(aN(vArm*38.+7.)-.5)*.12*in_;
  #ifdef ARM_HAIR
  float back=mix(.05,.5,smoothstep(-.6,.5,cos(g)))*in_*smoothstep(.29,.25,x),hr=0.;
  for(int k=0;k<3;k++){ float fk=float(k); vec2 q=vec2(x*(185.-fk*22.)+fk*.37,g*15.2789+x*(190.+fk*95.)+fk*.31+(m-.5)*5.),c=floor(q); q-=c; c.y=mod(c.y,96.); q.x=fract(q.x+aH(c.yy+fk)); 
    float h=aH(c+fk*17.),b=aH(c.yx+fk*31.+5.),d=abs(q.y-.5-(b-.5)*.5-(q.x-.5)*(q.x-.5)*(h-.5)*1.3),w=.05*(1.-q.x*.7);
    hr=max(hr,step(h,back)*smoothstep(w+fw,w*.4,d)*min(1.,w*1.6/fw)*smoothstep(0.,.08,q.x)*smoothstep(1.,.75,q.x)); }
  sk=mix(sk,sk*vec3(.42,.36,.32),hr*.55);
  #endif
}
` + BUMP;
function longSleeves(root) {
  root.updateMatrixWorld(true); const gloves = [];
  root.traverse(o => { if (!o.isSkinnedMesh) return;
    const geo = o.geometry = o.geometry.clone(), pa = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, bones = o.skeleton.bones, inv = o.skeleton.boneInverses;
    const P = new Float32Array(pa.count * 3), H = new Float32Array(pa.count), left = new Uint8Array(pa.count), C = new Float32Array(pa.count * 3), arm = {};
    for (const S of ['L', 'R']) { const u = bones.findIndex(b => b.name === `Bip01_${S}_UpperArm`), f = bones.findIndex(b => b.name === `Bip01_${S}_Forearm`); if (u < 0 || f < 0) continue;
      const toBone = inv[u].clone().multiply(o.bindMatrix), elbow = new V3().setFromMatrixPosition(inv[f].clone().invert()).applyMatrix4(inv[u]).x; arm[S] = { toFore: inv[f].clone().multiply(o.bindMatrix), toBone, back: toBone.clone().invert(), elbow }; }
    for (let i = 0; i < pa.count; i++) {
      _p.fromBufferAttribute(pa, i); let best = 0, hand = 0;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), n = bones[si.getComponent(i, k)].name; if (w > sw.getComponent(i, best)) best = k; if (/Hand|Finger/.test(n)) hand += w; }
      H[i] = hand; const n = bones[si.getComponent(i, best)].name, A = arm[/_R_/.test(n) ? 'R' : 'L']; left[i] = A === arm.L ? 1 : 0;
      if (A && !/Forearm|Hand|Finger/.test(n)) { _p.applyMatrix4(A.toBone); const L = Math.abs(A.elbow), sg = Math.sign(A.elbow) || 1, d = (A.elbow - _p.x) * sg; if (d > 0) _p.x = A.elbow - sg * (d + 2.6 * d * d / L); _p.applyMatrix4(A.back); }
      _p.toArray(P, i * 3); if (A) _p.applyMatrix4(A.toFore).toArray(C, i * 3); // the place on the sleeve, measured along the straight arm
    }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aHand', new THREE.BufferAttribute(H, 1)); geo.setAttribute('aArm', new THREE.BufferAttribute(C, 3));
    const shell = handShell(geo, Array.from(H, (_, i) => C[i * 3]));
    wrists(geo, arm, bones, inv); o.receiveShadow = true;
    // rounder hands, and a fingerless glove over them
    const D = refine(geo, H, left, shell, LITE ? [1, 1] : [2, 2]), { keep, glove } = cutGlove(D, arm, bones, inv, o.bindMatrix), ng = o.geometry = armsGeo(D.C, keep, v => arm[v.L ? 'L' : 'R'].toFore);
    ng.userData.left = Uint8Array.from(D.C, v => v.L && !v.S ? 1 : 0); // the watch is fitted to the left forearm's corners
    const gm = new THREE.SkinnedMesh(glove, gloveMaterial(LITE)); gm.name = 'glove'; gm.position.copy(o.position); gm.quaternion.copy(o.quaternion); gm.scale.copy(o.scale); gm.bind(o.skeleton, o.bindMatrix); gm.receiveShadow = true; gm.frustumCulled = false; gloves.push([o.parent, gm]);
    const m = o.material = o.material.clone();
    m.onBeforeCompile = sh => { sh.uniforms.cmT = { value: camoMap };
      sh.vertexShader = 'attribute float aHand;attribute vec3 aArm;varying float vHd;varying vec3 vArm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHd=aHand;vArm=aArm;');
      // the sleeve is one cloth from the shoulder to a buttoned cuff above the wrist, laid along the arm from the camouflage of the
      // jacket; the hand keeps its own skin, its orange taken down and the creases and knuckles brought out
      sh.fragmentShader = (LITE ? '' : '#define ARM_HAIR\n') + 'varying float vHd;varying vec3 vArm;uniform sampler2D cmT;float slv,rlf=0.;\n' + sh.fragmentShader.replace('void main() {', ARM_SKIN + 'void main() {').replace('#include <map_fragment>', `#include <map_fragment>
  { slv=1.-smoothstep(.182,.1845,vArm.x); vec3 w=abs(normalize(vec3(0.,vArm.yz)+1e-5)); w=w*w*w; vec2 a=vec2(vArm.x,vArm.y)*.55,b=vec2(vArm.x,vArm.z)*.55+.031;
    #define CAMO(q) texture2D(map,vec2(.41,.51)+.13*vec2(.45,1.)*(abs(fract((q).yx/vec2(.234,.52))*2.-1.)*2.-1.)).rgb
    vec3 cm=(texture2D(cmT,a*3.4).rgb*w.z+texture2D(cmT,b*3.4+.37).rgb*w.y)/(w.y+w.z); // the squad's white and grey cloth
    float fold=sin(vArm.x*95.+sin(vArm.y*60.)*1.6+sin(vArm.z*47.)*1.9)*sin(vArm.x*37.+vArm.y*30.),cuff=smoothstep(.15,.153,vArm.x),st=smoothstep(.0016,.0006,min(abs(vArm.x-.1515),abs(vArm.x-.183)));
    cm*=(1.+fold*.16*(1.-cuff))*mix(1.,.86,cuff)*(1.-st*.45);
    vec3 sk=mix(diffuseColor.rgb,diffuse*texture2D(map,vec2(.376,.163),5.).rgb*vec3(.8,.74,.7),max(1.-smoothstep(.72,.98,vHd),1.-smoothstep(1.3,1.6,diffuseColor.r/max(diffuseColor.g,.01)))); float l=dot(sk,vec3(.3,.59,.11)); sk=mix(vec3(l),sk,.72)*vec3(1.34,1.35,1.38); sk*=mix(.72,1.12,smoothstep(.1,.34,l)); forearm(sk); sk*=mix(.45,1.,smoothstep(.184,.204,vArm.x));
    diffuseColor.rgb=mix(sk,diffuse*cm*1.08,slv); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.62,.95,slv);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,max(slv,1.-smoothstep(.6,.95,vHd)))); if(slv<.5) normal=armBump(normal);'); // the forearm's own relief is stretched into stripes
    };
    m.customProgramCacheKey = () => 'arms-long4';
  });
  for (const [p, g] of gloves) p.add(g);
}

// ---- a light copy of a detailed model for the ground: nearby corners joined, one mesh a material, barrel to +z ----
const LEN = { ak: .88, m4: .84, pk: 1.17, pkm: 1.1, sn: 1.22, amr: 1.45, rpg: 1.2, law: .7, sg: 1, kon: 1.2, sam: 1.45, cg: 1, stg: 1.5, pst: .2 }, lite = {};
function groundModel(k, src, drop) {
  if (lite[k]) return lite[k].clone(true); if (!src) return null;
  const par = src.parent; if (par) return null; src.updateMatrixWorld(true);
  const parts = []; src.traverse(o => { if (o.isMesh && !(drop && drop.test(o.name)) && o.visible) parts.push(o); }); if (!parts.length) return null;
  const bb = new THREE.Box3(); for (const o of parts) bb.expandByObject(o);
  const L = LEN[k] || .9, sc = L / (bb.max.z - bb.min.z), c = bb.getCenter(new V3()), cell = LITE ? .012 : .007, by = new Map(), n = new V3(), nm = new THREE.Matrix3();
  for (const o of parts) { const ms = [].concat(o.material)[0]; if (!by.has(ms)) by.set(ms, { P: [], N: [], U: [], I: [], seen: new Map() });
    const B = by.get(ms), g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index, map = []; nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < pa.count; i++) { _p.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).sub(c).multiplyScalar(sc); _p.x = -_p.x; _p.z = -_p.z;
      if (na) { n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); n.x = -n.x; n.z = -n.z; } else n.set(0, 1, 0);
      const u = ua ? ua.getX(i) : 0, v = ua ? ua.getY(i) : 0, key = [_p.x, _p.y, _p.z].map(q => Math.round(q / cell)).join() + '|' + [n.x, n.y, n.z].map(q => Math.round(q)).join() + '|' + Math.round(u * 24) + ',' + Math.round(v * 24);
      let j = B.seen.get(key); if (j === undefined) { j = B.P.length / 3; B.seen.set(key, j); B.P.push(_p.x, _p.y, _p.z); B.N.push(n.x, n.y, n.z); B.U.push(u, v); } map[i] = j; }
    const cnt = ix ? ix.count : pa.count; for (let i = 0; i < cnt; i += 3) { const [a, b, d] = [0, 1, 2].map(q => map[ix ? ix.getX(i + q) : i + q]); if (a !== b && b !== d && a !== d) B.I.push(a, b, d); } }
  const g = new THREE.Group();
  for (const [m, B] of by) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(B.P, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(B.N, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(B.U, 2)); e.setIndex(B.I);
    const mm = m.clone(); mm.userData = {}; const me = new THREE.Mesh(e, mm); me.castShadow = true; g.add(me); }
  dressGun(g); lite[k] = g; return g.clone(true);
}
export { dressGun, longSleeves, groundModel };
