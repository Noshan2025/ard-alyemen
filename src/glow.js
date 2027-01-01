// src/glow.js — two touches of light between the drawn scene and the camera's grade: a soft glow round anything brighter than white
// (explosions, muzzle flashes, lamps) and, on computers, the shade that gathers in corners and where things meet the ground.
import * as THREE from 'three';
import { NIGHT, SET, camera, isTouch, postCam, postMat, rt } from './core.js';
const LITE = isTouch || SET.lite, target = type => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
const A = target(THREE.HalfFloatType), B = target(THREE.HalfFloatType), C = target(THREE.HalfFloatType), D = target(THREE.HalfFloatType), O = LITE ? null : target(THREE.UnsignedByteType);
if (!LITE) { const d = rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; }
const pass = (uniforms, body) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;' + body });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
const draw = (r, m, to) => { quad.material = m; r.setRenderTarget(to); r.render(qs, postCam); };
const v2 = () => ({ value: new THREE.Vector2() });
// only what is brighter than sunlit ground gets through; each tap is weighed down by its own brightness so single pixels do not flicker
const pick = pass({ t: { value: rt.texture }, px: v2() }, `uniform sampler2D t;uniform vec2 px;
vec4 g(vec2 o){vec3 c=min(texture2D(t,vU+o*px).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b)),w=1./(1.+l);return vec4(c*smoothstep(${NIGHT ? '.9,1.8' : '1.5,3.'},l)*w,w);}
void main(){vec4 s=g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.));gl_FragColor=vec4(s.rgb/s.a,1.);}`);
const blur = pass({ t: { value: null }, d: v2() }, `uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316;c+=(texture2D(t,vU+d*3.23).rgb+texture2D(t,vU-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}`);
// corner shade: how much of the half-metre round each point is filled by its neighbours, read from the depth picture at half size
const shade = LITE ? null : pass({ z: { value: rt.depthTexture }, px: v2(), pj: { value: new THREE.Vector4() } }, `uniform sampler2D z;uniform vec2 px;uniform vec4 pj;
float dz(vec2 u){float d=texture2D(z,u).x*2.-1.;return pj.w/(d+pj.z);} // metres in front of the camera
vec3 at(vec2 u){float d=dz(u);return vec3((u*2.-1.)*d/pj.xy,-d);}
void main(){ vec3 p=at(vU);float d=-p.z;if(d>70.||d<.9){gl_FragColor=vec4(1.);return;}
  vec3 r=at(vU+vec2(px.x,0.))-p,l=p-at(vU-vec2(px.x,0.)),u=at(vU+vec2(0.,px.y))-p,b=p-at(vU-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
  float R=.55,a=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,o=0.;vec2 s=pj.xy*.5*R/d;s*=min(1.,.12/max(s.x,s.y));
  for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,g=a+float(i)*2.39996;vec3 q=at(vU+vec2(cos(g),sin(g))*sqrt(f)*s)-p;float m=dot(q,q);o+=max(0.,dot(q,n)/sqrt(m+1e-4)-.12-.004*d)*smoothstep(R*R*2.,R*R*.3,m);}
  gl_FragColor=vec4(vec3(mix(1.-min(.75,o/10.*2.1),1.,smoothstep(40.,70.,d))),1.); }`);
// the grade takes both in, before the tone curve
const U = postMat.uniforms; Object.assign(U, { gA: { value: A.texture }, gC: { value: C.texture }, gO: { value: O && O.texture }, gP: v2() });
const line = 'vec3 sh=clamp(c*4.-nb,-.25,.25)/(1.+c);c=max(c+sh*.12,0.);';
if (!postMat.fragmentShader.includes(line)) console.error('glow: the grade has changed');
postMat.fragmentShader = postMat.fragmentShader.replace('uniform sampler2D t;', 'uniform sampler2D t,gA,gC,gO;uniform vec2 gP;').replace(line, line + `
  ${LITE ? '' : 'float ao=(texture2D(gO,vU+gP*vec2(-1.,-1.)).r+texture2D(gO,vU+gP*vec2(1.,-1.)).r+texture2D(gO,vU+gP*vec2(-1.,1.)).r+texture2D(gO,vU+gP*vec2(1.,1.)).r)*.25;c*=mix(ao,1.,smoothstep(.9,2.2,max(c.r,c.g)));'}
  c+=texture2D(gA,vU).rgb*${LITE ? '.3' : '.22'}+texture2D(gC,vU).rgb*${LITE ? '0.' : '.3'};`);
postMat.needsUpdate = true;
let W = 0, H = 0, off = false;
export function glow(r) {
  if (rt.width !== W || rt.height !== H) { W = rt.width; H = rt.height; const z = (t, k) => t.setSize(Math.max(2, W / k | 0), Math.max(2, H / k | 0)), k = isTouch ? 6 : 4; z(A, k); z(B, k); z(C, 16); z(D, 16); if (O) { z(O, 2); off = false; shade.uniforms.px.value.set(1 / O.width, 1 / O.height); U.gP.value.set(1 / O.width, 1 / O.height); } pick.uniforms.px.value.set(1.5 / W, 1.5 / H); }
  const soft = (from, to, mid) => { const b = blur.uniforms; b.t.value = from.texture; b.d.value.set(1 / mid.width, 0); draw(r, blur, mid); b.t.value = mid.texture; b.d.value.set(0, 1 / mid.height); draw(r, blur, to); };
  draw(r, pick, A); soft(A, A, B); if (!LITE) { soft(A, C, D); soft(C, C, D); }
  if (O && !rt.samples) { if (!off) { off = true; r.setRenderTarget(O); r.setClearColor(0xffffff, 1); r.clear(); } } // a slow computer has eased its picture: no corner shade
  else if (O) { off = false; const e = camera.projectionMatrix.elements; shade.uniforms.pj.value.set(e[0], e[5], e[10], e[14]); draw(r, shade, O); }
}
