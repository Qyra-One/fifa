import * as THREE from 'three';
import { NB, prepareSkeleton, SkelData } from '../anim/rig';
import { Animator } from '../anim/actor';

export const MAX_ACTORS = 64;
export interface AthleteAssets { geo: THREE.BufferGeometry[][]; skel: SkelData[]; faceMask: THREE.Texture; detail: THREE.Texture; wrinkle: THREE.Texture; digits: THREE.Texture }
export interface Look { variant: number; skin: number; hair: number; hairLen: number; hairCurl: number; hairFade: number; beard: number; boot: [string, string]; height: number; eye: number }
export interface Dress { kit: THREE.Texture; number: number; numColor: string; numOutline: string; numShorts?: string; gloves?: string | null; sleeves?: boolean; pants?: boolean; captain?: boolean }

async function loadTex(url: string, srgb = false) { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; }

export async function loadAthletes(base: string): Promise<AthleteAssets> {
  const [buf, faceMask, detail] = await Promise.all([fetch(base + 'athlete.bin').then(r => { if (!r.ok) throw new Error('athlete.bin ' + r.status); return r.arrayBuffer(); }), loadTex(base + 'facemask.png'), loadTex(base + 'skindetail.png')]);
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl;
  const T = <A,>(n: string, C: any): A => { const [a, l] = h.dir[n]; return new C(buf, o + a, l); };
  const uv = new THREE.BufferAttribute(T<Float32Array>('uv', Float32Array), 2), si = new THREE.BufferAttribute(T<Uint8Array>('sidx', Uint8Array), 4), sw = new THREE.BufferAttribute(T<Uint8Array>('sw', Uint8Array), 4, true), aux = new THREE.BufferAttribute(T<Uint8Array>('aux', Uint8Array), 4);
  const lod = [0, 1, 2].map(i => new THREE.BufferAttribute(T<Uint16Array>('lod' + i, Uint16Array), 1));
  const geo: THREE.BufferGeometry[][] = [], skel: SkelData[] = [];
  for (let v = 0; v < h.variants; v++) {
    const p = new THREE.BufferAttribute(T<Int16Array>('pos' + v, Int16Array), 4, true), n = new THREE.BufferAttribute(T<Int8Array>('nrm' + v, Int8Array), 4, true);
    geo.push(lod.map(ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('uv', uv); g.setAttribute('sIdx', si); g.setAttribute('sW', sw); g.setAttribute('aux', aux); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; }));
    skel.push(prepareSkeleton(h.parent, h.joints[v]));
  }
  return { geo, skel, faceMask, detail, wrinkle: wrinkleTexture(), digits: digitTexture() };
}

/** tileable cloth normal map: long directional folds + knit. rg = normal, b = height */
function wrinkleTexture() {
  const N = 512, h = new Float32Array(N * N), rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  // sparse, long, soft-sided folds laid down as tapered strokes with wrap-around
  for (let i = 0; i < 130; i++) { const cx = rnd() * N, cy = rnd() * N, an = (rnd() < .6 ? .9 : -.7) + (rnd() - .5) * 1.1, len = 50 + rnd() * 150, wd = 7 + rnd() * 20, amp = (rnd() < .5 ? 1 : -.8) * (.4 + rnd()), bend = (rnd() - .5) * .006, c = Math.cos(an), s = Math.sin(an), R = Math.ceil(len + wd * 2);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const l = x * c + y * s, t = -x * s + y * c + bend * l * l, e = (l / len) ** 2; if (e > 1) continue; const q = (t / (wd * (1.1 - e * .6))) ** 2; if (q > 6) continue; h[((cy + y + N * 4 | 0) % N) * N + ((cx + x + N * 4 | 0) % N)] += amp * Math.exp(-q) * (1 - e) ** 1.5 * wd * .1; } }
  const d = new Uint8Array(N * N * 4); let mx = 0, mn = 0; for (const x of h) { mx = Math.max(mx, x); mn = Math.min(mn, x); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], b = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], i = (y * N + x) * 4;
    d[i] = Math.max(0, Math.min(255, 128 - a * 330)); d[i + 1] = Math.max(0, Math.min(255, 128 - b * 330)); d[i + 2] = (h[y * N + x] - mn) / (mx - mn) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** ten numerals side by side; r = fill, g = fill + outline */
function digitTexture() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 192; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 192); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 168px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.lineJoin = 'round';
  for (let i = 0; i < 10; i++) { x.save(); x.translate(i * 128 + 64, 102); x.strokeStyle = '#0f0'; x.lineWidth = 18; x.strokeText('' + i, 0, 0); x.fillStyle = '#ff0'; x.fillText('' + i, 0, 0); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}

// one shared bone texture for every athlete on screen
export const boneData = new Float32Array(NB * 3 * 4 * MAX_ACTORS);
export const boneTex = new THREE.DataTexture(boneData, NB * 3, MAX_ACTORS, THREE.RGBAFormat, THREE.FloatType);

const VERT_HEAD = /* glsl */`
attribute vec4 sIdx; attribute vec4 sW; attribute vec4 aux; uniform sampler2D boneTex; uniform float uRow; uniform vec4 uHair; uniform vec4 uFlags; uniform vec3 uWind;
varying vec2 vKuv; flat varying float vMat; varying vec3 vAux; varying vec3 vRest; varying vec3 vWpos;
mat4 bm(float i){ ivec2 p=ivec2(int(i+.5)*3,int(uRow+.5)); vec4 a=texelFetch(boneTex,p,0),b=texelFetch(boneTex,p+ivec2(1,0),0),c=texelFetch(boneTex,p+ivec2(2,0),0); return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.); }
mat4 skinM(){ return bm(sIdx.x)*sW.x+bm(sIdx.y)*sW.y+bm(sIdx.z)*sW.z+bm(sIdx.w)*sW.w; }
vec3 athlete(vec3 p, vec3 n, mat4 m){ float mt=aux.x; vec3 q=p*2.2;
  if(mt>5.5&&mt<6.5){ float s=aux.z/255., f=aux.y/255.; float side=smoothstep(.0,.055,abs(q.x))*(1.-smoothstep(1.70,1.77,q.y)); float len=uHair.x*(1.-uHair.z*.85*side); q+=n*(.0015+len*s*smoothstep(.02,.5,f)); q.y+=len*s*s*.25; q.z-=len*s*s*.3; }
  if(mt>7.5&&mt<8.5&&uFlags.x>.5) q+=n*.0075;
  if(mt>8.5&&mt<9.5&&uFlags.y>.5) q+=n*.008;
  if(mt>9.5&&uFlags.z>.5) q+=n*.022;
  if(mt>2.5&&mt<3.5&&uFlags.z>.5) q+=n*.018;
  vec3 w=(m*vec4(q,1.)).xyz;
  if(mt>.5&&mt<2.5){ float loose=mt<1.5?smoothstep(.62,.28,uv.y)*step(.26,uv.y)+step(uv.y,.26)*.6:smoothstep(.2,.13,uv.y); float t=uWind.z; w+=(m*vec4(n,0.)).xyz*loose*(sin(uv.x*37.+uv.y*23.-t*11.)*.5+sin(uv.x*61.-t*17.)*.3)*.006*length(uWind.xy); w.xz-=uWind.xy*loose*.0042; }
  return w; }
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D kitTex, faceMask, skinDet, wrinkle, digits; uniform vec3 uSkin, uHairCol, uBootA, uBootB, uNumCol, uNumOut, uNumSh, uGlove, uEye; uniform vec4 uHair, uFlags, uNum; uniform float uBeard, uSweat, uDetail, uGrime;
varying vec2 vKuv; flat varying float vMat; varying vec3 vAux; varying vec3 vRest; varying vec3 vWpos;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec2 digit(vec2 p, float d){ if(d<-.5||p.x<0.||p.x>1.||p.y<0.||p.y>1.) return vec2(0.); vec2 q=vec2((d+p.x)/10.,p.y); vec4 t=textureGrad(digits,q,dFdx(vKuv)*vec2(.55,1.2),dFdy(vKuv)*vec2(.55,1.2)); return t.rg; }
vec2 number(vec2 uv, vec2 c, vec2 s){ vec2 p=(uv-c)/s; if(abs(p.x)>1.05||abs(p.y)>.6) return vec2(0.); p.y+=.5; if(uNum.x<-.5) return digit(vec2(p.x+.5,p.y),uNum.y); return max(digit(vec2(p.x+.94,p.y),uNum.x),digit(vec2(p.x+.06,p.y),uNum.y)); }
float gM; float gRough; vec3 gN; float gSkin; float gCloth;
vec3 athleteColor(){ float m=vMat; gRough=.62; gSkin=0.; gCloth=0.; gN=vec3(0.); vec3 c=vec3(1.);
  bool skin=m<.5||m>7.5;
  if(m>7.5&&m<8.5&&uFlags.x>.5){ c=uGlove*(.75+.25*texture2D(wrinkle,vKuv*7.).b); gRough=.8; gCloth=1.; return c; }
  if(m>8.5&&m<9.5&&uFlags.y>.5){ vec4 k=texture2D(kitTex,vec2(.12,.12)); vec3 w=texture2D(wrinkle,vKuv*vec2(5.,3.)).rgb; gN=vec3(w.rg-.5,0.)*1.0; gCloth=1.; gRough=.78; return k.rgb*(.82+.3*w.b); }
  if(m>9.5&&uFlags.z>.5||m>2.5&&m<3.5&&uFlags.z>.5){ vec3 w=texture2D(wrinkle,vRest.xy*vec2(6.,3.)).rgb; gN=vec3(w.rg-.5,0.)*1.2; gCloth=1.; gRough=.85; return texture2D(kitTex,vec2(.62,.2)).rgb*(.8+.3*w.b); }
  if(skin){ gSkin=1.; vec3 d=texture2D(skinDet,vKuv).rgb; float lum=dot(uSkin,vec3(.33)); c=uSkin*(.86+.32*(d.r-.5)*1.5+.02); c*=mix(vec3(1.),vec3(1.13,.86,.82),d.g*.55*smoothstep(.03,.3,lum)); gRough=.52-.05*uSweat;
    if(m<.5){ vec3 f=texture2D(faceMask,vKuv).rgb; c=mix(c,c*vec3(.98,.62,.60)+vec3(.02,0.,.003),f.r*.75); gRough=mix(gRough,.36,f.r); float hd=clamp(vAux.x*1.1,0.,1.); float side=smoothstep(.0,.055,abs(vRest.x))*(1.-smoothstep(1.70,1.77,vRest.y)); float grain=.7+.3*vn(vRest*900.);
      c=mix(c,uHairCol*.5,clamp(f.g*1.15*grain,0.,.95)); c=mix(c,mix(c,uHairCol,.75),clamp(f.b*uBeard*(.45+.75*vn(vRest*1300.)),0.,.92)); c=mix(c,uHairCol*.55+uSkin*.06,hd*grain*(1.-uHair.z*.55*side)*step(.0005,uHair.x)); c*=1.-d.b*.18; }
    float pore=vn(vRest*1500.)-.5; gN=vec3(pore,vn(vRest*1500.+7.)-.5,0.)*.10*uDetail; return c; }
  if(m<2.5){ gCloth=1.; vec4 k=texture2D(kitTex,vKuv); c=k.rgb; vec3 w=texture2D(wrinkle,vKuv*vec2(3.2,2.2)+uNum.w*.37).rgb; vec3 w2=texture2D(wrinkle,vKuv*vec2(1.7,1.1)+uNum.w*.61+.3).rgb; float amt=m<1.5?1.:1.15; gN=vec3((w.rg-.5)*.7+(w2.rg-.5)*.9,0.)*amt; c*=.92+.08*w.b+.06*w2.b; gRough=.74; 
    float knit=sin((vRest.x+vRest.z)*2400.)*sin(vRest.y*2400.); c*=1.+knit*.05*uDetail;
    vec2 n=vec2(0.); if(m<1.5&&uNum.z>.5){ n=number(vKuv,vec2(.75,.735),vec2(.090,.25)); vec2 n2=number(vKuv,vec2(.25,.70),vec2(.034,.085)); n=max(n,n2);} else if(m>1.5&&uNum.z>.5){ n=number(vKuv,vec2(.578,.166),vec2(.030,.05)); }
    if(m<1.5){ c=mix(c,uNumOut,smoothstep(.35,.6,n.g)); c=mix(c,uNumCol,smoothstep(.35,.6,n.r)); } else c=mix(c,uNumSh,smoothstep(.35,.6,n.r)); if(n.r>.5) gRough=.5;
    if(uFlags.w>.5&&m<1.5&&vKuv.x<.24&&vKuv.y<.115&&vKuv.y>.055) c=mix(vec3(.95,.75,.05),vec3(.05),step(.9,fract(vKuv.y*70.)));
    c=mix(c,vec3(.10,.13,.045),uGrime*smoothstep(.45,.75,w2.b)*(m>1.5?.8:.25)); return c; }
  if(m<3.5){ gCloth=1.; c=texture2D(kitTex,vKuv).rgb; float rib=sin(vKuv.x*1500.); gN=vec3(rib*.10*uDetail,0.,0.)+vec3(texture2D(wrinkle,vKuv*vec2(5.,9.)).rg-.5,0.)*.5; gRough=.82; c*=.92+.08*rib*uDetail; c=mix(c,vec3(.12,.14,.05),uGrime*.5*vn(vRest*30.)); return c; }
  if(m<4.5){ float t=vKuv.y; float a=vKuv.x; if(t>1.5){ gRough=.4; return uBootB*.7; } float under=step(.62,a)*step(a,.88); float sw=smoothstep(.012,.0,abs(fract(a*2.+.02)-.36-.22*sin(t*5.)+.1)-.045)*step(.25,t)*step(t,.8); c=mix(uBootA,uBootB,sw); c=mix(c,uBootB*.6,under); float lace=step(abs(a-.25),.045)*step(.34,t)*step(t,.62); c=mix(c,vec3(.9)*step(.45,fract(t*42.))+c*.6,lace*.8); gRough=mix(.34,.5,under); gN=vec3(vn(vRest*700.)-.5,vn(vRest*700.+5.)-.5,0.)*.2*uDetail; if(t<.16&&vRest.y>.098) {c=vec3(.03);} return c; }
  if(m<5.5){ float r=length(vKuv-vec2(0.,-.02)); c=vec3(.78,.74,.72)*(1.-.35*smoothstep(.55,1.,r)); vec3 iris=uEye*(.6+.8*vn(vec3(atan(vKuv.y,vKuv.x)*9.,r*6.,1.))); c=mix(iris,c,smoothstep(.44,.48,r)); c=mix(vec3(.01),c,smoothstep(.17,.21,r)); c*=mix(.35,1.,smoothstep(.52,.40,abs(r-.0)))*.0+1.; gRough=.08; return c*.85; }
  if(m<6.5){ float s=vAux.y, d=vAux.x; float side=smoothstep(.0,.055,abs(vRest.x))*(1.-smoothstep(1.70,1.77,vRest.y)); if(uHair.x<.0012) discard;
    vec3 q=vRest*mix(vec3(1150.,420.,520.),vec3(430.),uHair.y); if(uHair.y>.3){ q+=2.2*vec3(vn(vRest*150.),vn(vRest*150.+3.),vn(vRest*150.+9.)); } float st=vn(q)*.65+vn(q*2.1)*.35; float th=mix(.12,.70,s)+ (1.-smoothstep(.05,.55,d))*.6; if(st<th) discard;
    c=uHairCol*(.32+.95*s)*(.7+.6*vn(vRest*vec3(260.,60.,60.))); gRough=.5; gN=vec3(st-.5,vn(q+3.)-.5,0.)*.9; return c; }
  gRough=.3; return vec3(.86,.82,.74)*.8; }
`;

let uid = 0;
export class Athlete {
  mesh: THREE.Mesh; anim: Animator; mat: THREE.MeshPhysicalMaterial; depth: THREE.MeshDepthMaterial; u: Record<string, THREE.IUniform>; row: number; lod = -1; visible = true;
  constructor(private A: AthleteAssets, public look: Look, row: number) {
    this.row = row; this.u = { boneTex: { value: boneTex }, uRow: { value: row }, uHair: { value: new THREE.Vector4() }, uFlags: { value: new THREE.Vector4() }, uWind: { value: new THREE.Vector3() }, kitTex: { value: null }, faceMask: { value: A.faceMask }, skinDet: { value: A.detail }, wrinkle: { value: A.wrinkle }, digits: { value: A.digits },
      uSkin: { value: new THREE.Color() }, uHairCol: { value: new THREE.Color() }, uBootA: { value: new THREE.Color() }, uBootB: { value: new THREE.Color() }, uNumCol: { value: new THREE.Color() }, uNumOut: { value: new THREE.Color() }, uNumSh: { value: new THREE.Color() }, uGlove: { value: new THREE.Color('#e8f0ee') }, uEye: { value: new THREE.Color() }, uNum: { value: new THREE.Vector4(-1, 1, 1, uid++) }, uBeard: { value: 0 }, uSweat: { value: 0 }, uDetail: { value: 0 }, uGrime: { value: 0 } };
    this.mat = new THREE.MeshPhysicalMaterial({ roughness: .6, metalness: 0, side: THREE.DoubleSide, specularIntensity: .7 });
    this.mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <beginnormal_vertex>', 'mat4 skM=skinM(); vec3 objectNormal=normalize(mat3(skM)*normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed=athlete(position,normal,skM); vKuv=uv; vMat=aux.x; vAux=aux.yzw/255.; vRest=position*2.2; vWpos=transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
        .replace('#include <color_fragment>', 'diffuseColor.rgb=athleteColor(); if(!gl_FrontFacing&&gCloth>.5) diffuseColor.rgb*=.35;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', `{ vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec2 a=dFdx(vKuv),b=dFdy(vKuv); vec3 t=dpx*b.y-dpy*a.y; float tl=length(t); if(tl>1e-9){ t/=tl; vec3 bt=cross(normal,t); normal=normalize(normal+(t*gN.x+bt*gN.y)*faceDirection); } }`)
        .replace('#include <aomap_fragment>', /* glsl */`float aoB=mix(1.,vAux.z,.85); reflectedLight.indirectDiffuse*=aoB; reflectedLight.indirectSpecular*=aoB*aoB; reflectedLight.directDiffuse*=mix(1.,smoothstep(0.,.55,aoB),.55);
          float nvA=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          if(gSkin>.5){ vec3 sss=diffuseColor.rgb*vec3(1.,.36,.22); reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(.10,.0,-.01)+sss*.10*(1.-nvA)*reflectedLight.indirectDiffuse; }
          if(gCloth>.5){ reflectedLight.indirectDiffuse+=reflectedLight.indirectDiffuse*pow(1.-nvA,3.)*.9; reflectedLight.directSpecular*=.45; reflectedLight.indirectSpecular*=.4; } if(vMat>5.5&&vMat<6.5){ reflectedLight.directSpecular*=.22; reflectedLight.indirectSpecular*=.12; }`);
    };
    this.mat.customProgramCacheKey = () => 'athlete';
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    this.depth.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', 'vec3 transformed=athlete(position,normal,skinM()); if(aux.x>5.5&&aux.x<6.5&&aux.z>140.) transformed=vec3(0.);'); };
    this.depth.customProgramCacheKey = () => 'athleteDepth';
    this.mesh = new THREE.Mesh(A.geo[look.variant][1], this.mat); this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.anim = new Animator(A.skel[look.variant], look.height / 1.8); this.applyLook(look); this.setLod(1);
  }
  applyLook(l: Look) { this.look = l; const u = this.u; u.uSkin.value.copy(SKIN[l.skin]); u.uHairCol.value.set(HAIR[l.hair]); u.uHair.value.set(l.hairLen, l.hairCurl, l.hairFade, 0); u.uBeard.value = l.beard; u.uBootA.value.set(l.boot[0]); u.uBootB.value.set(l.boot[1]); u.uEye.value.set(EYES[l.eye]); this.anim.rig.sk = this.A.skel[l.variant]; this.anim.rig.scale = l.height / 1.8; this.lod = -1; this.setLod(1); }
  dress(d: Dress) { const u = this.u; u.kitTex.value = d.kit; const n = d.number; u.uNum.value.set(n >= 10 ? Math.floor(n / 10) : -1, n % 10, n > 0 ? 1 : 0, u.uNum.value.w); u.uNumCol.value.set(d.numColor); u.uNumOut.value.set(d.numOutline); u.uNumSh.value.set(d.numShorts ?? d.numOutline); u.uFlags.value.set(d.gloves ? 1 : 0, d.sleeves ? 1 : 0, d.pants ? 1 : 0, d.captain ? 1 : 0); if (d.gloves) u.uGlove.value.set(d.gloves); }
  setLod(l: number) { if (l === this.lod) return; this.lod = l; this.mesh.geometry = this.A.geo[this.look.variant][l]; this.u.uDetail.value = l === 0 ? 1 : 0; }
  commit() { this.anim.rig.write(boneData, this.row * NB * 12); }
}
const lin = (h: string) => new THREE.Color(h);
export const SKIN = ['#e8bfa6', '#ddb094', '#cd9b79', '#b98663', '#a06f4e', '#87593e', '#6f4732', '#5a3828'].map(lin);
export const HAIR = ['#0c0907', '#17100b', '#2a1a10', '#46301b', '#7a5a35', '#a8845a', '#5a2f18'];
export const EYES = ['#3a2110', '#4b2e16', '#5b6b4a', '#4d6d86'];
export const BOOTS: [string, string][] = [['#f4f4f0', '#101114'], ['#0d0e11', '#e9e9e4'], ['#ff4b2e', '#fff3e6'], ['#d9ff3b', '#141414'], ['#1fd1d8', '#0b2230'], ['#f7f7f4', '#d8a531'], ['#e8328b', '#ffffff'], ['#2a4bff', '#ffffff']];
/** deterministic, anonymous appearance: never derived from the real squad member */
export function randomLook(seed: number, heightCm = 182): Look {
  let s = (seed * 2654435761) >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return s / 4294967296; }; for (let i = 0; i < 4; i++) r();
  const variant = Math.floor(r() * 8), dark = [1, 4].includes(variant) ? 5 : variant === 7 ? 4 : variant === 3 ? 2 : 0, skin = Math.min(7, dark + Math.floor(r() * 3)), afro = skin >= 5;
  const hair = afro ? Math.floor(r() * 2) : Math.floor(r() ** 1.3 * 7), st = r(); const hairLen = st < .16 ? .003 : st < .55 ? .010 : st < .85 ? .020 : .034;
  return { variant, skin, hair, hairLen: afro && hairLen > .02 ? .03 : hairLen, hairCurl: afro ? 1 : r() < .25 ? .6 : 0, hairFade: r() < .6 ? .75 : .25, beard: r() < .4 ? 0 : r() * .9, boot: BOOTS[Math.floor(r() * BOOTS.length)], height: heightCm / 100, eye: skin > 3 ? 0 : Math.floor(r() * 4) };
}
