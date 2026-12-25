import * as THREE from 'three';
import { B, NB, prepareSkeleton, SkelData } from '../anim/rig';
import { Animator } from '../anim/actor';
import { BEARD, type Scout } from '../data/scouting';
import { buildHead, clearHeads, HeadAssets, HeadBuild, loadHeads, SHELLS } from './heads';

export const MAX_ACTORS = 64;
export interface AthleteAssets { geo: THREE.BufferGeometry[][]; skel: SkelData[]; parent: number[]; joints: any[]; faceMask: THREE.Texture; detail: THREE.Texture; skinC: THREE.Texture; skinA: THREE.Texture; heads: HeadAssets; bodyIdx: THREE.BufferAttribute[]; wrinkle: THREE.Texture; digits: THREE.Texture }
export interface Look { variant: number; skin: number; hair: number; hairLen: number; hairCurl: number; hairFade: number; beard: number; boot: [string, string]; height: number; eye: number; style?: number; comb?: [number, number, number]; travel?: number; areas?: Record<string, number>; vary?: number; code?: string; braid?: number; loose?: boolean; tip?: [string, number]; card?: string; face?: { brow?: number; b: number; w: number; tw: Record<string, number>; key: string } }
export interface Dress { kit: THREE.Texture; number: number; numColor: string; numOutline: string; numShorts?: string; gloves?: string | null; sleeves?: boolean; pants?: boolean; captain?: boolean; name?: string }

async function loadTex(url: string, srgb = false) { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; }

export async function loadAthletes(base: string): Promise<AthleteAssets> {
  const [heads, skinC, skinA, buf, faceMask, detail] = await Promise.all([loadHeads(base), loadTex(base + 'skinC.jpg', true), loadTex(base + 'skinA.jpg', true), fetch(base + 'athlete.bin').then(r => { if (!r.ok) throw new Error('athlete.bin ' + r.status); return r.arrayBuffer(); }), loadTex(base + 'facemask.png'), loadTex(base + 'skindetail.jpg')]);
  heads.atlas.ids.forEach(i => FITTED.add(i));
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
  const kind = aux.array as Uint8Array, bodyIdx = [0, 1].map(i => { const a = lod[i].array, o: number[] = []; for (let k = 0; k < a.length; k += 3) if (![0, 5, 6, 7].includes(kind[a[k] * 4])) o.push(a[k], a[k + 1], a[k + 2]); return new THREE.BufferAttribute(Uint16Array.from(o), 1); });
  return { heads, skinC, skinA, bodyIdx, geo, skel, parent: h.parent, joints: h.joints, faceMask, detail, wrinkle: wrinkleTexture(), digits: digitTexture() };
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
#ifdef SHELL
attribute float aShell;
#endif
attribute vec4 sIdx; attribute vec4 sW; attribute vec4 aux; uniform sampler2D boneTex; uniform float uRow; uniform vec4 uHair; uniform vec4 uFlags; uniform vec3 uWind;
varying vec2 vKuv; flat varying float vMat; varying vec3 vAux; varying vec3 vRest; varying vec3 vWpos; varying float vBrd;
mat4 bm(float i){ ivec2 p=ivec2(int(i+.5)*3,int(uRow+.5)); vec4 a=texelFetch(boneTex,p,0),b=texelFetch(boneTex,p+ivec2(1,0),0),c=texelFetch(boneTex,p+ivec2(2,0),0); return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.); }
#ifdef STRAND
attribute vec4 aT; varying vec4 vStr; uniform float uVH,uSW;
#endif
mat4 skinM(){ return bm(sIdx.x)*sW.x+bm(sIdx.y)*sW.y+bm(sIdx.z)*sW.z+bm(sIdx.w)*sW.w; }
uniform float uBeardLen; uniform float uMapOn; uniform vec4 uComb;
#if defined(SHELL)||defined(FACE_HI)
attribute vec3 rest;
#endif
varying vec3 vR0;
#ifdef SHELL
attribute vec2 aLen; varying vec4 vCur;
#endif
vec3 athlete(vec3 p, vec3 n, mat4 m){ float mt=aux.x; vec3 q=p*2.2;
#ifdef SHELL
  if(uMapOn>.5){ float s=aShell, L=aLen.x; if(L>.0001){ float w=smoothstep(.006,.022,L)*(1.-uHair.y); vec3 r0=q; vec3 dn=normalize(mix(n,normalize(n*.55+uComb.xyz),w*(.35+.55*s))); q+=dn*(.0004+L*s); q.y-=uComb.w*L*s*s*(1.-uHair.y); vCur=vec4(q,L); } else { q+=n*(.0003+aLen.y*s); q.y-=aLen.y*s*s*.6; } return (m*vec4(q,1.)).xyz; }
  mt=6.; if(aux.y<8.){ q+=n*(.0004+uBeardLen*aShell*smoothstep(20.,120.,aux.z)); q.y-=uBeardLen*aShell*aShell*.5; return (m*vec4(q,1.)).xyz; }
  if(mt>5.5){ float s=aShell, f=aux.y/255.;
#else
  if(mt>5.5&&mt<6.5){ float s=aux.z/255., f=aux.y/255.;
#endif
  float side=smoothstep(.0,.055,abs(q.x))*(1.-smoothstep(1.70,1.77,q.y)); float len=uHair.x*(1.-uHair.z*.85*side), st=uHair.w, g=smoothstep(.02,.5,f); if(st>1.5&&st<3.5){ float c=st<2.5?abs(fract((abs(q.x)*1.0+(1.78-q.y)*.35)*62.)-.5)*2.:length(fract(q.xz*vec2(58.)+q.y*40.)-.5)*1.6; len*=clamp(1.25-c,.12,1.); }
    float cmb=uHair.y>.6?0.:smoothstep(.012,.03,uHair.x); vec3 dn=normalize(mix(n,normalize(vec3(n.x*.55,n.y+.15,n.z*.3-.55)),cmb*s*.8)); q+=dn*(.0015+len*s*g*(1.-.25*cmb)); q.y+=len*s*s*.12; q.z-=len*s*s*.25;
    if(st>.5&&st<1.5){ float bk=smoothstep(.03,-.05,q.z)*smoothstep(1.80,1.70,q.y); q.y-=.115*s*bk*g; q.z-=.012*s*bk; q.x*=1.+.10*s*bk; }
    if(st>3.5&&st<4.5){ float d=length((p*2.2-vec3(0.,1.775,-.075))*vec3(1.,1.,1.)); q+=normalize(vec3(p.x*2.2,.030,-.05))*.055*s*exp(-d*d/.0011); }
    if(st>4.5){ float fr=smoothstep(.0,.09,q.z)*smoothstep(1.71,1.76,q.y); q.y+=.022*s*fr; q.z+=.006*s*fr; } }
  if(mt>7.5&&mt<8.5&&uFlags.x>.5) q+=n*.0075;
  if(mt>8.5&&mt<9.5&&uFlags.y>.5) q+=n*.008;
  if(mt>9.5&&uFlags.z>.5) q+=n*.022;
  if(mt>2.5&&mt<3.5&&uFlags.z>.5) q+=n*.018;
  vec3 w=(m*vec4(q,1.)).xyz;
  if(mt>.5&&mt<2.5){ float loose=mt<1.5?smoothstep(.62,.28,uv.y)*step(.26,uv.y)+step(uv.y,.26)*.6:smoothstep(.2,.13,uv.y); float t=uWind.z; w+=(m*vec4(n,0.)).xyz*loose*(sin(uv.x*37.+uv.y*23.-t*11.)*.5+sin(uv.x*61.-t*17.)*.3)*.006*length(uWind.xy); w.xz-=uWind.xy*loose*.0042; }
  return w; }
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D kitTex, faceMask, skinDet, wrinkle, digits; uniform vec3 uSkin, uHairCol, uBootA, uBootB, uNumCol, uNumOut, uNumSh, uGlove, uEye; uniform vec4 uHair, uFlags, uNum; uniform float uBeard, uSweat, uDetail, uGrime; uniform sampler2D uName; uniform float uNamed; uniform sampler2D uFold; uniform vec3 uLip, uAge; uniform vec4 uTip; uniform float uJaw; vec3 fold3(vec3 p, vec3 o, vec3 k){ vec3 d=p-o; vec2 u=vec2(atan(d.x,d.z)/k.x*.5+.5,(asin(clamp(d.y/length(d),-1.,1.))-k.y)/(k.z-k.y)); return textureLod(uFold,u,0.).rgb; }
#ifdef SHELL
varying vec4 vCur;
#endif
varying vec3 vR0; uniform sampler2D uMap; uniform float uMapOn; uniform vec4 uMapC; uniform vec3 uMapO;
vec3 lookAt3(){ vec3 d=vR0-uMapO; vec2 u=vec2(atan(d.x,d.z)/uMapC.x*.5+.5,(asin(clamp(d.y/length(d),-1.,1.))-uMapC.y)/(uMapC.z-uMapC.y)); if(u.x<.004||u.x>.996) u.x=u.x<.5?.004:.996; return textureLod(uMap,u,0.).rgb; }
varying vec2 vKuv; flat varying float vMat; varying vec3 vAux; varying vec3 vRest; varying vec3 vWpos; varying float vBrd;
uniform sampler2D skinC, skinA, cardTex, hairTex; uniform vec3 uMeanC, uMeanA; uniform float uTone, uTime; uniform vec4 uMark; uniform vec3 uBrowCol;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float gSp=.35; float gScl=0.; float gLip=0.; float gEye=0.; float gHA=1.; float gH=0.; float gWet=0.; float gWetR=.3; vec2 gWG=vec2(0.); float gWL=0.; float gRun=0.; float gM; float gRough; vec3 gN; float gSkin; float gCloth;
float cell(vec3 p){ vec3 i=floor(p), f=fract(p); float d=1.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=vec3(h31(i+g),h31(i+g+17.),h31(i+g+41.)); vec3 r=g+o-f; d=min(d,dot(r,r)); } return sqrt(d); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// sweat: a thin film, beads that gather on forehead / lip / nose / neck, and drops that break loose and run down the face
void beads(vec2 q, float s, float dens, float seed, float px, inout vec2 g2, inout float w){ float fade=1.-smoothstep(.09,.24,px/s); if(fade<=0.) return; vec2 g=q/s, i=floor(g), f=fract(g)-.5; float r1=h21(i+seed); if(r1>dens) return; float r=(.13+.27*pow(h21(i+seed+7.),2.)); vec2 o=(vec2(h21(i+seed+3.),h21(i+seed+5.))-.5)*(1.-2.4*r); vec2 d=(f-o)*vec2(1.,.84); d.x*=1.+.22*sign(d.y)*h21(i+9.); d+=.10*r*(vec2(vn(vec3(g*3.,seed)),vn(vec3(g*3.,seed+5.)))-.5); float k=1.-dot(d,d)/(r*r); if(k>0.){ float e=smoothstep(0.,.22,k)*fade; g2=mix(g2,-1.15*d/r,e); w=max(w,e); } }
vec3 bumpG(vec3 n, vec3 sx, vec3 sy, vec2 d, float fd){ vec3 r1=cross(sy,n), r2=cross(n,sx); float dt=dot(sx,r1)*fd; vec3 g=sign(dt)*(d.x*r1+d.y*r2); return normalize(abs(dt)*n-g); }
vec3 bump(vec3 n, vec3 sx, vec3 sy, float h, float fd){ vec3 r1=cross(sy,n), r2=cross(n,sx); float dt=dot(sx,r1)*fd; vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(dt)*n-g); }
void sweat(vec3 p, float lip, float dry){ if(uSweat<.02) return; float ey=uMark.x, ez=uMark.y, ny=uMark.z; vec3 c=p-vec3(0.,ey,ez-.088); vec2 q=vec2(atan(c.x,c.z)*.088,p.y); float y=p.y-ey, ax=abs(q.x); float front=smoothstep(.17,.10,ax);
  float zone=.85*smoothstep(.022,.034,y)*smoothstep(.100,.070,y)+.75*exp(-pow((y-(ny-ey)-.004)/.022,2.))*smoothstep(.020,.010,ax)+.9*smoothstep(.004,.010,ny-p.y)*smoothstep(.026,.018,ny-p.y)*smoothstep(.030,.020,ax)+.28*smoothstep(.040,.055,ax)*smoothstep(-.075,-.02,y)+.6*smoothstep(-.105,-.125,y)+.10; zone*=front*(1.-lip)*(1.-dry)*(1.-smoothstep(.1,.5,vAux.x));
  vec2 qx=dFdx(q), qy=dFdy(q); float px=max(length(qx),length(qy)); vec2 g=vec2(0.); float w=0.; float cl=.35+1.1*vn(vec3(q*70.,2.));
  beads(q+.31,.0021,zone*uSweat*.9,29.,px,g,w); beads(q,.0036,zone*uSweat*cl*.95,1.,px,g,w); beads(q+.7,.0066,zone*uSweat*cl*.5,13.,px,g,w);
  for(int k=0;k<2;k++){ float cw=k==0?.0125:.019; float gx=q.x/cw+float(k)*.5; float id=floor(gx); float r=h21(vec2(id,float(k)*31.+uNum.w)); if(r>uSweat*.55) continue; float r2=h21(vec2(id,7.+float(k))); float ph=uTime*(.030+.045*r2)+r*37.; float cyc=floor(ph); ph=fract(ph); ph=ph+.035*sin(ph*31.4+r2*6.); float pc=abs((id+.5-float(k)*.5)*cw+(r2-.5)*cw*.45); float top=pc>.014&&pc<.046?ey-.016-.01*r2:ey+.072-.03*h21(vec2(id,cyc)); float yh=top-ph*(.215); float path=(id+.5-float(k)*.5)*cw+(sin(p.y*150.+r*40.)+.5*sin(p.y*390.+r2*20.))*.0011+(r2-.5)*cw*.45; float dx=q.x-path, dy=p.y-yh; if(abs(q.x)>.105||p.y>top) continue;
    float R=.0017+.0011*r2; float aa=1.-smoothstep(.25,.7,px/R);
    float tl=smoothstep(.095,.0,dy)*step(0.,dy); float tw=.00085+.00055*tl; float tr=1.-pow(dx/tw,2.); float br=smoothstep(.30,.55,vn(vec3(q*vec2(200.,150.),r*9.))+tl*.35); if(tr>0.&&tl>0.){ float e=smoothstep(0.,.5,tr)*br*smoothstep(0.,.2,tl)*aa; g=mix(g,vec2(-.85*dx/tw,0.),e); w=max(w,e); gRun=max(gRun,e*smoothstep(-.2,-.75,dx/tw)*(.4+.6*tl)); }
    vec2 e2=vec2(dx,dy*(dy>0.?.52:.95))/R; float kk=1.-dot(e2,e2); if(kk>0.){ float e=smoothstep(0.,.2,kk)*aa; g=mix(g,-1.2*e2,e); w=max(w,e); vec2 hl=e2-vec2(-.35,.40); gRun=max(gRun*(1.-e),e*4.*smoothstep(.30,.05,length(hl))); } }
  { float open=(1.-lip*.9)*smoothstep(.25,.6,vAux.z); g*=open; w*=open; gRun*=open; } /* never across the lips or into the mouth */
  gWG=vec2(dot(g,qx),dot(g,qy)); gWL=g.y*w; float film=uSweat*(.25+.6*smoothstep(.35,.65,vn(p*55.+3.)))*front*(1.-smoothstep(.2,.7,vAux.x)*.6); gWet=max(film*.55,w); gWetR=mix(.36-.10*uSweat,.04,w); gRough=mix(gRough,.36,film); }
vec2 digit(vec2 p, float d){ if(d<-.5||p.x<0.||p.x>1.||p.y<0.||p.y>1.) return vec2(0.); vec2 q=vec2((d+p.x)/10.,p.y); vec4 t=textureGrad(digits,q,dFdx(vKuv)*vec2(.55,1.2),dFdy(vKuv)*vec2(.55,1.2)); return t.rg; }
vec2 number(vec2 uv, vec2 c, vec2 s){ vec2 p=(uv-c)/s; if(abs(p.x)>1.05||abs(p.y)>.6) return vec2(0.); p.y+=.5; if(uNum.x<-.5) return digit(vec2(p.x+.5,p.y),uNum.y); return max(digit(vec2(p.x+.94,p.y),uNum.x),digit(vec2(p.x+.06,p.y),uNum.y)); }
#ifdef STRAND
varying vec4 vStr;
#endif
vec3 athleteColor(){ float m=vMat; gRough=.62; gSkin=0.; gCloth=0.; gN=vec3(0.); vec3 c=vec3(1.);
#ifdef STRAND
  { float s=vStr.x; gHA=vStr.w; if(gHA<.03) discard; bool hr=vStr.y<.5||vStr.y>2.5; if(vStr.y>2.5) s=.25+.75*vStr.z; c=hr?uHairCol:uBrowCol; if(hr) c=mix(c,uTip.rgb*.62,uTip.a*smoothstep(.35,.85,s)*smoothstep(.40,.62,vStr.z)); c*=(hr?mix(.30,1.25,smoothstep(0.,.8,s)):mix(.6,1.1,s))*(.62+.76*vStr.z); gRough=.44; gSp=hr?.75:.35; return c; }
#endif
  bool skin=m<.5||(m>7.5&&m<10.5);
  if(m>7.5&&m<8.5&&uFlags.x>.5){ c=uGlove*(.75+.25*texture2D(wrinkle,vKuv*7.).b); gRough=.8; gCloth=1.; return c; }
  if(m>8.5&&m<9.5&&uFlags.y>.5){ vec4 k=texture2D(kitTex,vec2(.12,.12)); vec3 w=texture2D(wrinkle,vKuv*vec2(5.,3.)).rgb; gN=vec3(w.rg-.5,0.)*1.0; gCloth=1.; gRough=.78; return k.rgb*(.82+.3*w.b); }
  if(m>9.5&&uFlags.z>.5||m>2.5&&m<3.5&&uFlags.z>.5){ vec3 w=texture2D(wrinkle,vRest.xy*vec2(6.,3.)).rgb; gN=vec3(w.rg-.5,0.)*1.2; gCloth=1.; gRough=.85; return texture2D(kitTex,vec2(.62,.2)).rgb*(.8+.3*w.b); }
  if(skin){ gSkin=1.; vec3 d=texture2D(skinDet,vKuv).rgb; vec3 r=mix(pow(texture2D(skinC,vKuv).rgb/uMeanC,vec3(1.35)),texture2D(skinA,vKuv).rgb/uMeanA,uTone); c=uSkin*clamp(r,0.,2.4); vec3 r0c=r;
    if(m<.5){ float ck=exp(-pow(length(vec2(abs(vRest.x)-.040,vRest.y-uMark.x+.036)/vec2(.020,.018)),2.))+.9*exp(-pow(length(vec2(vRest.x,vRest.y-uMark.z)/vec2(.016,.016)),2.))+.8*smoothstep(.066,.076,abs(vRest.x)); c*=mix(vec3(1.),vec3(1.04,.80,.76),ck*.55*(1.-uTone*.7)); } gRough=.50; gH=(d.r-.5)*.0011;
    float blot=vn(vRest*38.+uNum.w)*.6+vn(vRest*95.+uNum.w)*.4; c*=vec3(1.)+(blot-.5)*vec3(.10,.17,.18)*(1.-uTone*.5);
    if(m<.5){ vec3 f=texture2D(faceMask,vKuv).rgb; gRough=mix(gRough,.40,f.r); vec3 hm=vec3(0.); bool mapped=false;
#ifdef FACE_HI
      if(uMapOn>.5){ mapped=true; hm=lookAt3(); }
#endif
      float hd=clamp(vAux.x*1.1,0.,1.); float side=smoothstep(.0,.055,abs(vRest.x))*(1.-smoothstep(1.70,1.77,vRest.y)); float grain=.7+.3*vn(vRest*900.); float far=1.-uDetail;
      c=mix(c,uHairCol*.38,clamp(f.g*1.7*grain,0.,.95)*far);
      float bd=pow(uBeard,.8)*1.3, strand=vn(vRest*vec3(2100.,800.,2100.))*.6+vn(vRest*vec3(900.,420.,900.)+4.)*.4; float bk=clamp(f.b*bd*(.25+1.25*smoothstep(.32,.68,strand))+f.b*max(0.,bd-.75)*.5,0.,.95); { float av=smoothstep(.05,.85,f.b+.5*(vn(vRest*vec3(420.,260.,420.)+7.)-.5))*clamp(bd*.72,0.,.74)*step(.02,f.b); bk=mix(bk,av,smoothstep(.0005,.0016,length(fwidth(vRest)))); } if(mapped){ bool brw=vRest.y>uMark.x-.004; float sn=brw?vn(vec3(vRest.x*700.,vRest.y*1900.+abs(vRest.x)*500.,1.))*.6+vn(vRest*vec3(1500.,2600.,900.))*.4:strand; float fp=smoothstep(.0005,.0016,length(fwidth(vRest))); bk=clamp(mix(hm.g*(.45+1.1*smoothstep(.30,.66,sn)),hm.g*.92,fp)*(brw?.42*smoothstep(.3,.8,hm.g):.62),0.,.95)*(1.-f.r*.8); } c=mix(c,uBrowCol*.55+uSkin*.05,bk); gRough=mix(gRough,.62,bk); c=mix(c,c*vec3(.82,.88,.92),f.b*.25*(1.-uTone));
      float sc=vn(vRest*vec3(1500.,1500.,1500.)); if(mapped){ c=mix(c,uHairCol*.55+uSkin*.05,clamp(smoothstep(.1,.9,hm.r)*(.80+.18*smoothstep(.25,.6,sc)),0.,.96)); d.b=hm.r; gScl=smoothstep(.12,.55,hm.r)*smoothstep(.015,.07,hm.b); } else c=mix(c,uHairCol*.5+uSkin*.06,clamp(d.b*mix(.45+.55*smoothstep(.25,.6,sc),1.,far)*(1.-uHair.z*mix(.35,.22,far)*side)*(uHair.x<.0005?.30:1.)*(1.+.8*far),0.,.96)); c*=mix(1.,.62+.38*vAux.z,.75);
#ifdef FACE_HI
      sweat(vRest,f.r,clamp(bk*1.5+d.b,0.,1.)); c*=(1.-.08*gWet)*clamp(1.+.55*gWL,.6,1.6); gWet*=1.-gScl;
      if(mapped){ c=mix(c,uSkin*uLip*(.72+.28*dot(r0c,vec3(.33)))*mix(.55,1.,smoothstep(.1,.75,vAux.z)),clamp(f.r,0.,1.)*.85); vec3 fd=fold3(vR0,uMapO.xyz,uMapC.xyz); float seam=min(fd.r,fd.g); fd=(fd-vec3(seam,seam,0.))*uAge; c*=1.-.80*smoothstep(.25,.8,seam); gWet*=(1.-seam)*(1.-.75*f.r); gLip=clamp(f.r+seam,0.,1.); gRough=mix(gRough,.55,f.r); gRough=mix(gRough,.9,seam); float fs=fd.r+fd.g+fd.b; gH-=.0006*fs; c*=mix(vec3(1.),vec3(.66,.54,.50),clamp(fs*.62,0.,1.)); float sk=exp(-pow(length((vec2(abs(vRest.x)-.031,vRest.y-uMark.x+.004))/vec2(.021,.016)),2.)*1.1); c*=mix(vec3(1.),vec3(.78,.72,.74),sk*.55); }
#endif
    } else { float w=uSweat*(.35+.65*smoothstep(.35,.7,vn(vRest*60.))); gRough=mix(gRough,.30,w); }
    if(uDetail>.5){ float pz=cell(vRest*620.); float fine=vn(vRest*1900.); gH+=(-.00011*(1.-smoothstep(.10,.42,pz))+.00005*fine)*(m<.5?1.:.8); c*=1.-.10*(1.-smoothstep(.08,.35,pz)); } return c; }
  if(m<2.5){ gCloth=1.; vec4 k=texture2D(kitTex,vKuv); c=k.rgb; vec3 w=texture2D(wrinkle,vKuv*vec2(3.2,2.2)+uNum.w*.37).rgb; vec3 w2=texture2D(wrinkle,vKuv*vec2(1.7,1.1)+uNum.w*.61+.3).rgb; float amt=m<1.5?1.:1.15; gN=vec3((w.rg-.5)*.62+(w2.rg-.5)*.6,0.)*amt; c*=.95+.05*w.b+.03*w2.b; gRough=.74; 
    float knit=sin((vRest.x+vRest.z)*2400.)*sin(vRest.y*2400.); c*=1.+knit*.05*uDetail;
    vec2 n=vec2(0.); if(m<1.5&&uNum.z>.5){ n=number(vKuv,vec2(.75,.735),vec2(.090,.25)); vec2 n2=number(vKuv,vec2(.25,.70),vec2(.034,.085)); n=max(n,n2); vec2 q=(vKuv-vec2(.75,.893))/vec2(.350,.062)+.5; if(uNamed>.5&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) n=max(n,texture2D(uName,q).rg); } else if(m>1.5&&uNum.z>.5){ n=number(vKuv,vec2(.578,.166),vec2(.030,.05)); }
    if(m<1.5){ c=mix(c,uNumOut,smoothstep(.35,.6,n.g)); c=mix(c,uNumCol,smoothstep(.35,.6,n.r)); } else c=mix(c,uNumSh,smoothstep(.35,.6,n.r)); if(n.r>.5) gRough=.5;
    if(uFlags.w>.5&&m<1.5&&vKuv.x<.24&&vKuv.y<.115&&vKuv.y>.055) c=mix(vec3(.95,.75,.05),vec3(.05),step(.9,fract(vKuv.y*70.)));
    c=mix(c,vec3(.10,.13,.045),uGrime*smoothstep(.45,.75,w2.b)*(m>1.5?.8:.25)); return c; }
  if(m<3.5){ gCloth=1.; c=texture2D(kitTex,vKuv).rgb; float rib=sin(vKuv.x*1500.); gN=vec3(rib*.10*uDetail,0.,0.)+vec3(texture2D(wrinkle,vKuv*vec2(5.,9.)).rg-.5,0.)*.5; gRough=.82; c*=.92+.08*rib*uDetail; c=mix(c,vec3(.12,.14,.05),uGrime*.5*vn(vRest*30.)); return c; }
  if(m<4.5){ float t=vKuv.y; float a=vKuv.x; if(t>1.5){ gRough=.4; return uBootB*.7; } float under=step(.62,a)*step(a,.88); float sw=smoothstep(.012,.0,abs(fract(a*2.+.02)-.36-.22*sin(t*5.)+.1)-.045)*step(.25,t)*step(t,.8); c=mix(uBootA,uBootB,sw); c=mix(c,uBootB*.6,under); float lace=step(abs(a-.25),.045)*step(.34,t)*step(t,.62); c=mix(c,vec3(.9)*step(.45,fract(t*42.))+c*.6,lace*.8); gRough=mix(.34,.5,under); gN=vec3(vn(vRest*700.)-.5,vn(vRest*700.+5.)-.5,0.)*.2*uDetail; if(t<.16&&vRest.y>.098) {c=vec3(.03);} return c; }
  if(m<5.5){ vec2 e=(vKuv-vec2(0.,-.02))*1.10; float r=length(e), an=atan(e.y,e.x); float vein=smoothstep(.62,.9,vn(vec3(e*9.,1.)+vn(vec3(e*22.,4.))*1.6))*smoothstep(.5,.95,r); c=mix(vec3(.40,.365,.345),vec3(.34,.15,.12),vein*.3+.30*smoothstep(.55,1.,abs(e.x))); float fib=vn(vec3(an*14.,r*5.,1.))*.6+vn(vec3(an*37.,r*9.,3.))*.4; vec3 iris=uEye*(.55+1.1*fib)*(1.2-.75*smoothstep(.30,.46,r))+uEye*vec3(1.4,1.1,.7)*.4*smoothstep(.30,.20,r); c=mix(iris,c,smoothstep(.415,.485,r)); c=mix(vec3(.003),c,smoothstep(.165,.205,r));
    float lid=mix(.10,1.,smoothstep(.42,-.12,vKuv.y))*mix(.6,1.,smoothstep(-.75,-.35,vKuv.y))*mix(1.,.55,smoothstep(.55,1.05,abs(e.x))); c*=lid*(.25+.6*vAux.z); gRough=.5; gWet=.30*smoothstep(.45,-.1,vKuv.y); gWetR=.04; gEye=1.; return c; }
  if(m<6.5){ float s=vAux.y, d=vAux.x; float side=smoothstep(.0,.055,abs(vRest.x))*(1.-smoothstep(1.70,1.77,vRest.y)); 
#ifdef SHELL
    if(uMapOn>.5){ vec3 hm=lookAt3(); float fp=length(fwidth(vRest));
      if(vBrd>.5){ bool brw=vRest.y>uMark.x-.004; vec3 qb=brw?vec3(vRest.x*800.,vRest.y*1700.+abs(vRest.x)*500.,vRest.z*300.):vRest*vec3(1500.,700.,1500.); float sb=vn(qb)*.65+vn(qb*2.1)*.35, tb=mix(.36,.84,s)+(1.-(brw?smoothstep(.45,1.,hm.g):smoothstep(.12,.65,hm.g)))*.55; gHA=mix(clamp((sb-tb)/max(fwidth(sb),.02)+.6,0.,1.),smoothstep(.15,.85,hm.g)*(.55-.5*s),smoothstep(.0005,.0016,fp)); if(gHA<.04) discard; c=uBrowCol*(.40+.8*s)*(.7+.6*vn(vRest*500.)); gRough=.5; return c; }
      float cu=uHair.y; vec3 q=vRest*mix(vec3(900.,900.,260.),vec3(520.),cu); if(cu>.3) q+=2.4*cu*vec3(vn(vRest*170.),vn(vRest*170.+3.),vn(vRest*170.+9.)); float st=vn(q)*.62+vn(q*2.1)*.38; float cl=vn(vRest*mix(vec3(170.,170.,50.),vec3(210.),cu)+vec3(0.,0.,uNum.w)); 
      float th=mix(.10,.74,s)+(1.-smoothstep(.10,.80,hm.r+(cl-.5)*.25))*.8+(cl-.5)*mix(.35,.75,cu)*s; if(uHair.w>1.5&&uHair.w<3.5){ float row=uHair.w<2.5?abs(fract(vRest.x*52.+sin(vRest.z*40.)*.15)-.5)*2.:length(fract(vRest.xz*62.+vRest.y*30.)-.5)*1.7; th+=smoothstep(.45,.95,row)*.9; }
      if(cu>.6){ float k=smoothstep(.008,.02,vCur.w); vec3 p3=vCur.xyz*mix(420.,250.,k); p3+=1.1*vec3(vn(vCur.xyz*110.),vn(vCur.xyz*110.+5.),vn(vCur.xyz*110.+11.)); float a=vn(p3), b2=vn(p3*2.3+3.); float curl=a*.68+b2*.32; st=mix(st,curl,k); cl=mix(cl,a,k); th=mix(th,mix(.16,.66,s*s)+(1.-smoothstep(.10,.80,hm.r+(a-.5)*.3))*.8,k); }
      gHA=clamp((st-th)/max(fwidth(st),.02)+.6,0.,1.); if(gHA<.04) discard; c=uHairCol*(.22+1.05*s)*(.62+.75*cl)*(.8+.4*vn(vRest*vec3(700.,700.,120.))); gRough=.48; gN=vec3(st-.5,vn(q+3.)-.5,0.)*.9; return c; }
    if(vBrd>0.){ float fb=texture2D(faceMask,vKuv).b*smoothstep(.45,1.,uBeard+.25); vec3 qb=vRest*vec3(1500.,700.,1500.); float sb=vn(qb)*.65+vn(qb*2.1)*.35, tb=mix(.34,.80,s)+(1.-smoothstep(.10,.80,fb))*.55; float fp=length(fwidth(vRest)); gHA=mix(clamp((sb-tb)/max(fwidth(sb),.02)+.6,0.,1.),smoothstep(.10,.75,fb+.45*(vn(vRest*vec3(420.,260.,420.))-.5))*(.62-.45*s),smoothstep(.0005,.0016,fp)); if(gHA<.04) discard; c=uBrowCol*(.35+.8*s)*(.7+.6*vn(vRest*500.)); gRough=.5; return c; }
#endif
    if(uHair.x<.0012) discard;
    vec3 q=vRest*mix(vec3(1150.,420.,520.),vec3(430.),uHair.y); if(uHair.y>.3){ q+=2.2*vec3(vn(vRest*150.),vn(vRest*150.+3.),vn(vRest*150.+9.)); } float st=vn(q)*.65+vn(q*2.1)*.35; float th=mix(.12,.70,s)+ (1.-smoothstep(.05,.55,d))*.6; th-=(1.-uDetail)*.5*(1.-smoothstep(.55,1.,s)); /* from the stand, hair is a solid shape: gaps between strands only sparkle */
#ifdef SHELL
    th=mix(.12,.70,s)+(1.-smoothstep(.10,.75,texture2D(skinDet,vKuv,1.5).b))*.75;
#endif
    gHA=clamp((st-th)/max(fwidth(st),.02)+.6,0.,1.); if(gHA<.04) discard;
    c=uHairCol*(.32+.95*s)*(.7+.6*vn(vRest*vec3(260.,60.,60.))); gRough=.5; gN=vec3(st-.5,vn(q+3.)-.5,0.)*.9; return c; }
#ifdef FACE_HI
  if(m<7.5){ float k=abs(fract(vKuv.x)-.5)*2., v=vKuv.y; float gap=smoothstep(.80,1.,k); float gumL=.16+.16*k*k; float g=1.-smoothstep(gumL-.05,gumL+.03,v); vec3 e=mix(vec3(.66,.57,.43),vec3(.76,.73,.67),smoothstep(.2,.75,v)); e=mix(e,vec3(.62,.66,.68),smoothstep(.86,1.,v)*.5)*(1.-.62*gap); gRough=mix(.16,.3,g); return mix(e,vec3(.42,.13,.12),g)*(.10+.75*vAux.z*vAux.z)*smoothstep(.01,.11,uJaw); }
#endif
  if(m<7.5){ gRough=.25; return vec3(.74,.69,.60)*(.15+.85*vAux.z); }
#ifdef CARD
  { vec3 t; if(m>12.5){ t=texture2D(cardTex,vKuv).rgb; gHA=t.g; c=uHairCol*.25; } else if(m<11.5){ if(uMapOn>.5) discard; t=texture2D(cardTex,vKuv).rgb; gHA=clamp(t.r*1.25,0.,1.); c=uBrowCol*.42+uSkin*.03; gRough=.6; }
    else { t=texture2D(hairTex,vKuv).rgb; gHA=t.g; float L=t.r*2.; c=uHairCol*mix(.55,1.45,smoothstep(.35,1.7,L))*(.55+.45*L); L=mix(L,L*(.55+.9*vn(vec3(vKuv*vec2(620.,14.),3.))),.6); c*=.8+.35*L; gRough=.52; gSp=mix(.06,.9,smoothstep(.55,1.9,L)); gH=t.r*.0016; } if(gHA<.05) discard; if(m>11.5) gHA=clamp((gHA-.42)/max(fwidth(gHA),.08)+.5,0.,1.); else gHA=smoothstep(.10,.75,gHA)*.92; if(gHA<.03) discard; return c; }
#endif
  return vec3(.8); }
`;

export const TIME = { value: 0 };
/** drawing height in pixels, so hair never gets thinner than a pixel */
export const VH = { value: 1080 };
const DIRECT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
  vec3 skinWrap = irradiance; if(gSkin>.5){ float g=dot(gGeoN,directLight.direction), d=dot(geometryNormal,directLight.direction); vec3 wr=vec3(.22,.12,.085)*mix(1.,.7,uTone); vec3 nl=vec3(mix(d,g,.75),mix(d,g,.35),mix(d,g,.2)); vec3 k=clamp((nl+wr)/(1.+wr),0.,1.); skinWrap=k*mix(vec3(1.),k,wr*1.6)*directLight.color; }`).replace(/reflectedLight\.directDiffuse \+= irradiance/, 'reflectedLight.directDiffuse += skinWrap');
export type Part = 'body' | 'face' | 'shell' | 'card' | 'strand';
function athleteMaterial(u: Record<string, THREE.IUniform>, part: Part) {
  const hi = part === 'face', m = new THREE.MeshPhysicalMaterial({ roughness: .6, metalness: 0, side: THREE.DoubleSide, specularIntensity: .7, alphaToCoverage: true, clearcoat: hi ? 1 : 0, clearcoatRoughness: .1 }); m.defines = { ...m.defines, ...(hi ? { FACE_HI: 1 } : {}), ...(part === 'shell' ? { SHELL: 1 } : {}), ...(part === 'card' ? { CARD: 1 } : {}), ...(part === 'strand' ? { STRAND: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <beginnormal_vertex>', part === 'strand' ? 'mat4 skM=skinM(); vec3 sP=(skM*vec4(position.xyz*2.2,1.)).xyz, sT=normalize(mat3(skM)*aT.xyz), sV=normalize(cameraPosition-sP), sS=normalize(cross(sT,sV)); float sd=(gl_VertexID&1)==1?1.:-1.; vec3 sO=normalize(mat3(skM)*(position.xyz*2.2-vec3(0.,1.70,.05))); vec3 objectNormal=normalize(normalize(cross(sS,sT))*.55+sO*.75+sS*sd*.45);' : 'mat4 skM=skinM(); vec3 objectNormal=normalize(mat3(skM)*normal);')
      .replace('#include <begin_vertex>', part === 'strand' ? 'float px=2.*distance(cameraPosition,sP)/(projectionMatrix[1][1]*uVH); float wd=aux.w/2.5e5*uSW, hw=max(wd,px*.55); vec3 transformed=sP+sS*sd*hw; vMat=14.; vKuv=vec2(0.); vAux=vec3(1.); vBrd=0.; vR0=vec3(0.); vRest=position.xyz*2.2; vWpos=transformed; vStr=vec4(max(0.,aT.w),aux.y,aux.z/255.,min(1.,wd/hw*1.25));' : 'vec3 transformed=athlete(position,normal,skM); vKuv=uv; vMat=aux.x; vBrd=0.; vAux=aux.yzw/255.;\n#ifdef SHELL\nvMat=6.; vBrd=uMapOn>.5?(aLen.x>.0001?0.:1.):aux.y<8.?aux.z/255.:0.; vAux.y=aShell;\n#endif\n#if defined(SHELL)||defined(FACE_HI)\nvR0=rest;\n#endif\nvRest=position*2.2; vWpos=transformed;');
    s.fragmentShader = s.fragmentShader.replace('float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );', 'float dotNVcc = saturate( dot( gGeoN, geometryViewDir ) );').replace('#include <common>', '#include <common>\nvec3 gGeoN;\n' + FRAG_HEAD).replace('#include <lights_physical_pars_fragment>', DIRECT)
      .replace('#include <color_fragment>', 'diffuseColor.rgb=athleteColor(); diffuseColor.a=gHA; if(!gl_FrontFacing&&gCloth>.5) diffuseColor.rgb*=.35; if(!gl_FrontFacing&&gSkin>.5) diffuseColor.rgb*=.04;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `if(vMat>10.5) normal*=faceDirection; gGeoN=normal; { vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec2 a=dFdx(vKuv),b=dFdy(vKuv); vec3 t=dpx*b.y-dpy*a.y; float tl=length(t); if(tl>1e-9){ t/=tl; vec3 bt=cross(normal,t); normal=normalize(normal+(t*gN.x+bt*gN.y)*faceDirection); } if(uDetail>.5) normal=bump(normal,dpx,dpy,gH,faceDirection); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', `#ifdef USE_CLEARCOAT
        vec3 clearcoatNormal=bumpG(normalize(mix(gGeoN,normal,.35)),dFdx(-vViewPosition),dFdy(-vViewPosition),gWG,faceDirection);
        #endif`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
        material.clearcoat=gWet; material.clearcoatRoughness=clamp(gWetR,.03,1.);
        #endif`)
      .replace('#include <aomap_fragment>', /* glsl */`vec3 upV=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float hor=mix(.12,1.,smoothstep(-.45,.25,dot(reflect(-normalize(vViewPosition),gGeoN),upV))); reflectedLight.indirectSpecular*=mix(1.,hor,gSkin); float aoB=mix(1.,vAux.z,.85); reflectedLight.indirectDiffuse*=aoB; reflectedLight.indirectSpecular*=aoB*aoB; reflectedLight.directDiffuse*=mix(1.,smoothstep(0.,.55,aoB),.55); reflectedLight.directSpecular*=smoothstep(.1,.6,aoB);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=hor*aoB*aoB*(1.-.75*pow(1.-clamp(dot(gGeoN,normalize(vViewPosition)),0.,1.),2.)); clearcoatSpecularDirect=min(clearcoatSpecularDirect*smoothstep(.15,.6,aoB),vec3(3.5)); clearcoatSpecularIndirect+=vec3(.95,.98,1.)*gRun*.035*smoothstep(.2,.7,aoB);
        #endif
        if(gEye>.5){ reflectedLight.indirectSpecular*=.08; reflectedLight.directSpecular*=.3; 
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=.35;
        #endif
        }
        float nvA=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        if(gLip>0.){ reflectedLight.indirectSpecular*=1.-.85*gLip; reflectedLight.directSpecular*=1.-.45*gLip; if(gLip>.99){ reflectedLight.indirectSpecular*=.2; reflectedLight.directSpecular*=.3; } }
        if(gSkin>.5){ reflectedLight.indirectDiffuse*=mix(vec3(.80),vec3(.90,.76,.73),1.-nvA)*mix(vec3(1.,.86,.80),vec3(1.),aoB); reflectedLight.directDiffuse*=1.12; }
        if(gCloth>.5){ reflectedLight.indirectDiffuse+=reflectedLight.indirectDiffuse*pow(1.-nvA,3.)*.9; reflectedLight.directSpecular*=.45; reflectedLight.indirectSpecular*=.4; } { float sk=1.-.94*gScl; reflectedLight.directSpecular*=sk; reflectedLight.indirectSpecular*=sk; reflectedLight.indirectDiffuse*=1.-.5*gScl; } if(vMat>5.5&&vMat<6.5||vMat>10.5){ vec3 hs=gSp*mix(vec3(.5),uHairCol*3.5,.5); reflectedLight.directSpecular*=hs; reflectedLight.indirectSpecular*=hs*.5; }`);
  };
  m.customProgramCacheKey = () => 'athlete-' + part; return m;
}

let uid = 0;
/** one-off head and body for a named player: two base shapes blended, then local sculpting around measured landmarks */
const sculpted = new Map<string, { geo: THREE.BufferGeometry[]; skel: SkelData }>();
/** forget one-off bodies and heads, except for the players named in keep */
export function clearSculpts(keep?: Set<string>) { sculpted.forEach((s, k) => { if (keep?.has(k)) return; s.geo.forEach(g => g.dispose()); sculpted.delete(k); }); clearHeads(keep); }
function sculpt(A: AthleteAssets, l: Look) {
  const f = l.face; if (!f) return { geo: A.geo[l.variant], skel: A.skel[l.variant] }; const hit = sculpted.get(f.key); if (hit) return hit;
  const ga = A.geo[l.variant][0], gb = A.geo[f.b][0], pa = ga.attributes.position.array as Int16Array, pb = gb.attributes.position.array as Int16Array, na = ga.attributes.normal.array as Int8Array, nb = gb.attributes.normal.array as Int8Array, ax = ga.attributes.aux.array as Uint8Array, N = pa.length / 4, K = 2.2 / 32767, w = f.w; const P = new Float32Array(N * 3), n8 = new Int8Array(na.length); let ey = 0, ez = 0, ex = 0, c = 0;
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = (pa[i * 4 + k] * (1 - w) + pb[i * 4 + k] * w) * K; n8[i * 4 + k] = Math.round(na[i * 4 + k] * (1 - w) + nb[i * 4 + k] * w); } if (ax[i * 4] === 5 && P[i * 3] > 0) { ex += P[i * 3]; ey += P[i * 3 + 1]; ez += P[i * 3 + 2]; c++; } } ex /= c; ey /= c; ez /= c;
  let nz = -9, ny = 0; for (let i = 0; i < N; i++) if (ax[i * 4] === 0 && Math.abs(P[i * 3]) < .012 && P[i * 3 + 1] > ey - .07 && P[i * 3 + 1] < ey - .015 && P[i * 3 + 2] > nz) { nz = P[i * 3 + 2]; ny = P[i * 3 + 1]; } const my = ny - .034, cy = my - .043; const t = (k: string) => (f.tw[k] ?? 0) / 9, G = (d2: number, s: number) => Math.exp(-d2 / (2 * s * s)), S = (a: number, b: number, x: number) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const T = { j: t('j'), n: t('n'), l: t('l'), o: t('o'), h: t('h'), c: t('c'), b: t('b'), k: t('k'), B: t('B') };
  for (let i = 0; i < N; i++) { const m = ax[i * 4], o = i * 3; let x = P[o], y = P[o + 1], z = P[o + 2]; const head = (m === 0 || m >= 5 && m <= 7) ? S(cy - .06, cy - .01, y) : 0;
    if (head > 0 && m !== 5) { const front = S(ez - .09, ez - .02, z), sx = Math.sign(x) || 1; x *= 1 + .13 * T.j * S(ey - .035, my, y) * head; const gn = G((y - ny) ** 2 + (z - nz) ** 2 * .5 + x * x * .6, .015) * front; x *= 1 + .55 * T.n * gn; z += .011 * T.l * gn; y -= .004 * T.l * gn; const gm = G((y - my) ** 2 * 2.2 + x * x * .35, .012) * front; z += .006 * T.o * gm; y += (y - my) * .5 * T.o * gm; const gc = G((y - cy) ** 2 + x * x * .7, .016) * front; z += .011 * T.c * gc; y -= .007 * T.c * gc; const gb2 = G((y - ey - .021) ** 2 * 1.5 + (Math.abs(x) - ex) ** 2 * .3, .011) * front; z += .006 * T.b * gb2; const gk = G((Math.abs(x) - .052) ** 2 + (y - ey + .038) ** 2, .018) * S(ez - .10, ez - .03, z); x += sx * .008 * T.k * gk; z += .004 * T.k * gk; }
    if (head > 0) y = ey + (y - ey) * (1 + .075 * T.h * head); else if (T.B && m !== 4) { const a = .013 * T.B; x += n8[i * 4] / 127 * a; z += n8[i * 4 + 2] / 127 * a; }
    P[o] = x; P[o + 1] = y; P[o + 2] = z; }
  const p16 = new Int16Array(pa.length); for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) p16[i * 4 + k] = Math.max(-32767, Math.min(32767, Math.round(P[i * 3 + k] / K))); p16[i * 4 + 3] = pa[i * 4 + 3]; }
  const pos = new THREE.BufferAttribute(p16, 4, true), nor = new THREE.BufferAttribute(n8, 4, true); const geo = A.geo[l.variant].map(g => { const q = new THREE.BufferGeometry(); for (const k of ['uv', 'sIdx', 'sW', 'aux']) q.setAttribute(k, g.attributes[k]); q.setAttribute('position', pos); q.setAttribute('normal', nor); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; return q; });
  const skel = prepareSkeleton(A.parent, A.joints[l.variant].map((v: any, i: number) => Array.isArray(v) ? v.map((q: number, k: number) => q * (1 - w) + A.joints[f.b][i][k] * w) : v * (1 - w) + A.joints[f.b][i] * w)); const r = { geo, skel }; sculpted.set(f.key, r); return r;
}
function nameTexture(s: string) { const c = document.createElement('canvas'); c.width = 1024; c.height = 144; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 144); s = s.toUpperCase(); x.font = '700 112px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; (x as any).letterSpacing = '7px'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(s).width, k = Math.min(1, 960 / w); x.translate(512, 78); x.scale(k, 1); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#0f0'; x.strokeText(s, 0, 0); x.fillStyle = '#ff0'; x.fillText(s, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; }
export class Athlete {
  hi: THREE.Mesh[] = []; private head: HeadBuild | null = null; hiOn = false; private shells = false;
  private body: { geo: THREE.BufferGeometry[]; skel: SkelData };
  mesh: THREE.Mesh; anim: Animator; mat: THREE.MeshPhysicalMaterial; depth: THREE.MeshDepthMaterial; u: Record<string, THREE.IUniform>; row: number; lod = -1; visible = true;
  constructor(private A: AthleteAssets, public look: Look, row: number) {
    this.body = sculpt(A, look);
    this.row = row; this.u = { boneTex: { value: boneTex }, uRow: { value: row }, uHair: { value: new THREE.Vector4() }, uFlags: { value: new THREE.Vector4() }, uWind: { value: new THREE.Vector3() }, kitTex: { value: null }, faceMask: { value: A.faceMask }, skinDet: { value: A.detail }, wrinkle: { value: A.wrinkle }, digits: { value: A.digits },
      uSkin: { value: new THREE.Color() }, uHairCol: { value: new THREE.Color() }, uBootA: { value: new THREE.Color() }, uBootB: { value: new THREE.Color() }, uNumCol: { value: new THREE.Color() }, uNumOut: { value: new THREE.Color() }, uNumSh: { value: new THREE.Color() }, uGlove: { value: new THREE.Color('#e8f0ee') }, uEye: { value: new THREE.Color() }, uNum: { value: new THREE.Vector4(-1, 1, 1, uid++) }, uBeard: { value: 0 }, uSweat: { value: .55 }, uDetail: { value: 0 }, uGrime: { value: 0 }, uName: { value: null }, uNamed: { value: 0 }, skinC: { value: A.skinC }, skinA: { value: A.skinA }, uMeanC: { value: new THREE.Vector3(...A.heads.J.skin.C) }, uMeanA: { value: new THREE.Vector3(...A.heads.J.skin.A) }, uTone: { value: 0 }, uTime: TIME, uMark: { value: new THREE.Vector4() }, uBeardLen: { value: 0 }, uBrowCol: { value: new THREE.Color() }, uMap: { value: null }, uFold: { value: A.heads.folds }, uLip: { value: new THREE.Vector3(1, 1, 1) }, uTip: { value: new THREE.Vector4() }, uAge: { value: new THREE.Vector3() }, uJaw: { value: 0 }, uMapOn: { value: 0 }, uVH: VH, uSW: { value: 1 }, uMapC: { value: new THREE.Vector4(A.heads.atlas.az, A.heads.atlas.e0, A.heads.atlas.e1, 0) }, uMapO: { value: new THREE.Vector3(...A.heads.atlas.c) }, uComb: { value: new THREE.Vector4(0, .25, -.8, .12) }, cardTex: { value: A.heads.cards }, hairTex: { value: null } };
    this.mat = athleteMaterial(this.u, 'body');
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    this.depth.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', 'vec3 transformed=athlete(position,normal,skinM()); if(aux.x>5.5&&aux.x<6.5&&aux.z>140.) transformed=vec3(0.);'); };
    this.depth.customProgramCacheKey = () => 'athleteDepth';
    this.mesh = new THREE.Mesh(this.body.geo[1], this.mat); this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    for (const part of ['face', 'shell', 'card', 'strand'] as const) { const m = new THREE.Mesh(new THREE.BufferGeometry(), athleteMaterial(this.u, part)); m.frustumCulled = false; m.visible = false; m.castShadow = part !== 'shell' && part !== 'strand'; m.receiveShadow = true; if (part === 'card') { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying float vM;\n' + VERT_HEAD).replace('#include <begin_vertex>', 'vec3 transformed=athlete(position,normal,skinM()); vC=uv; vM=aux.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying float vM; uniform sampler2D hairTex;').replace('#include <map_fragment>', 'if(vM<11.5||vM>12.5||texture2D(hairTex,vC).g<.5) discard;'); }; d.customProgramCacheKey = () => 'athleteCardDepth'; m.customDepthMaterial = d; } else m.customDepthMaterial = this.depth; this.mesh.add(m); this.hi.push(m); }
    this.anim = new Animator(this.body.skel, look.height / 1.8); this.applyLook(look); this.setLod(1); for (const m of [this.mesh, ...this.hi]) { (m as any).boundingSphere = this.ball; m.frustumCulled = true; }
  }
  applyLook(l: Look) { this.look = l; this.body = sculpt(this.A, l); const u = this.u; u.uSkin.value.copy(SKIN[l.skin]); u.uHairCol.value.set(HAIR[l.hair]); u.uBrowCol.value.set(HAIR[l.hair === 7 ? 2 : l.hair === 5 ? 4 : l.hair]); u.uHair.value.set(l.hairLen, l.hairCurl, l.hairFade, l.style ?? 0); u.uBeard.value = l.beard; u.uBootA.value.set(l.boot[0]); u.uBootB.value.set(l.boot[1]); u.uEye.value.set(EYES[l.eye]); this.anim.rig.sk = this.body.skel; this.anim.rig.scale = l.height / 1.8; this.head = l.face ? buildHead(this.A.heads, l) : null; if (this.head) { const h = this.head; this.hi[0].geometry = h.face; this.hi[1].geometry = h.shell; this.hi[2].geometry = h.card; u.uMark.value.copy(h.mark); u.hairTex.value = this.A.heads.hair.get(h.hair) ?? this.A.heads.cards; } u.uTone.value = TONE[l.skin]; u.uBeardLen.value = Math.max(0, l.beard - .5) * .008; this.shells = l.hairLen > .0012 || l.beard > .52; if (l.card) u.uHair.value.set(.005, l.hairCurl * .5, .2, 0); u.uMap.value = this.head?.map ?? null; u.uMapOn.value = this.head?.map ? 1 : 0; if (this.head?.map) { this.shells = false; } { const c = new THREE.Color(l.tip?.[0] ?? '#000'); u.uTip.value.set(c.r, c.g, c.b, l.tip?.[1] ?? 0); } if (l.face && this.head?.map) { const T = this.A.heads.tones.get(l.face.key), e = u.uEye.value.clone(); this.tone(T ?? [1998, 2, .6, .87, .55, .74, .05, .03, .02, -1, -1, -1], l); if (!T) u.uEye.value.copy(e); } this.lod = -1; this.setLod(1); }
  /** colours measured from reference pictures: skin hue, lip against skin, iris and hair against skin. Depth of tone stays with the scouting sheet. */
  private tone(T: number[], l: Look) { const u = this.u, S = u.uSkin.value as THREE.Color, lum = (c: THREE.Color) => c.r * .2126 + c.g * .7152 + c.b * .0722, c = (a: number, b: number, x: number) => Math.max(a, Math.min(b, x)); const L = lum(S) * (T[12] ?? 1);
    const rg = c(1.55, 2.35, T[1]) * .7 + S.r / S.g * .3, bg = c(.42, .74, T[2]) * .7 + S.b / S.g * .3, g = L / (rg * .2126 + .7152 + bg * .0722); S.setRGB(g * rg, g, g * bg);
    const m = (v: number, d: number, a: number, b: number) => c(a, b, v) * .6 + d * .4; u.uLip.value.set(m(T[3], .88, .62, 1.15), m(T[4], .56, .42, .85), m(T[5], .72, .5, 1.05));
    const I = new THREE.Color(T[6], T[7], T[8]), k = lum(I), warm = I.r / Math.max(1e-4, I.b); if (l.skin >= 5 || k < .075) u.uEye.value.setRGB(.013, .0065, .0035); else if (warm > 1.75) u.uEye.value.setRGB(c(.02, .075, I.r * .32), c(.009, .036, I.g * .28), c(.004, .014, I.b * .22)); else u.uEye.value.setRGB(c(.02, .055, I.r * .24), c(.03, .075, I.g * .33), c(.03, .09, I.b * .42));
    if (T[9] >= 0 && l.hair !== 7) { const H = new THREE.Color(T[9], T[10], T[11]).multiplyScalar(L * .62), q = lum(H), B = u.uHairCol.value as THREE.Color, w = .65, hi = l.skin >= 5 ? .012 : .13, k2 = c(.0025, hi, q) / Math.max(q, 1e-5); H.multiplyScalar(k2); H.b = Math.min(H.b, H.g * .92); B.lerp(H, w); (u.uBrowCol.value as THREE.Color).copy(B).multiplyScalar(lum(B) > .03 ? .6 : .9); }
    const a = c(0, 1, (2026 - T[0] - 20) / 17); u.uAge.value.set(.22 + .6 * a, .03 + .62 * a, .40 + .5 * a); }
  dress(d: Dress) { const u = this.u; u.kitTex.value = d.kit; const n = d.number; u.uNum.value.set(n >= 10 ? Math.floor(n / 10) : -1, n % 10, n > 0 ? 1 : 0, u.uNum.value.w); u.uNumCol.value.set(d.numColor); u.uNumOut.value.set(d.numOutline); u.uNumSh.value.set(d.numShorts ?? d.numOutline); u.uFlags.value.set(d.gloves ? 1 : 0, d.sleeves ? 1 : 0, d.pants ? 1 : 0, d.captain ? 1 : 0); if (d.gloves) u.uGlove.value.set(d.gloves); u.uName.value?.dispose(); u.uName.value = d.name ? nameTexture(d.name) : null; u.uNamed.value = d.name ? 1 : 0; }
  /** hi swaps in the sculpted head; the body mesh then draws without its own */
  setLod(l: number, hi = false) { hi &&= !!this.head; if (l === this.lod && hi === this.hiOn) return; this.lod = l; this.hiOn = hi; const g = this.body.geo[l]; if (hi) { let b = this.bodies.get(g); if (!b) { b = new THREE.BufferGeometry(); for (const k in g.attributes) b.setAttribute(k, g.attributes[k]); b.setIndex(this.A.bodyIdx[Math.min(l, 1)]); b.boundingSphere = g.boundingSphere; this.bodies.set(g, b); } this.mesh.geometry = b; } else this.mesh.geometry = g; this.hi[0].visible = this.hi[2].visible = hi; this.hi[1].visible = hi && this.shells; this.hi[3].visible = hi && !!this.head?.strands && this.hi[3].geometry === this.head.strands; this.u.uDetail.value = l === 0 || hi ? 1 : 0; }
  private bodies = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  /** draw a share of the strands, each a little wider, so distant hair costs a fraction of a portrait */
  hair(k: number) { const g = this.head?.strands, m = this.hi[3]; m.visible = this.hiOn && !!g; if (!g || !m.visible) return; if (m.geometry !== g) m.geometry = g; g.setDrawRange(0, Math.ceil(g.index!.count / 3 * k) * 3); this.u.uSW.value = Math.min(3.2, Math.pow(k, -.72)); }
  get hairTris() { return (this.head?.strands?.index?.count ?? 0) / 3; }
  get hairReady() { return !this.head?.map || !!this.head.strands; }
  /** simple stand-ins for the shadow pass: the camera's mesh is already queued when shadows are drawn */
  private kept: THREE.BufferGeometry | null = null; near = false;
  shadowIn() { if (!this.mesh.visible) return; this.kept = this.mesh.geometry; if (!(this.hiOn && this.near)) { this.mesh.geometry = this.body.geo[this.lod > 1 ? 2 : this.hiOn ? 1 : 2]; for (const h of this.hi) h.castShadow = false; } else { this.hi[0].castShadow = true; this.hi[2].castShadow = true; } }
  prime() { const g = this.head?.strands; if (g) { this.hi[3].geometry = g; g.setDrawRange(0, 3); } }
  primeLod(l: number) { this.mesh.visible = true; this.setLod(l, !!this.head); if (!this.head) this.setLod(l + 1); this.hi.forEach((h, i) => h.visible = !!this.head && (i !== 3 || !!this.head.strands) && (i !== 1 || this.shells)); }
  unprime() { this.head?.strands?.setDrawRange(0, Infinity); this.lod = -1; this.setLod(2); }
  shadowOut() { if (this.kept) this.mesh.geometry = this.kept; this.kept = null; }
  readonly ball = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
  commit() { this.u.uJaw.value = 2 * this.anim.rig.local[B.jaw * 4]; this.anim.rig.write(boneData, this.row * NB * 12); }
}
/** players whose look comes from measured maps rather than from the scouting code alone */
export const FITTED = new Set<string>();
const TONE = [0, 0, .12, .34, .55, .8, .95, 1]; void SHELLS;
const lin = (h: string) => new THREE.Color(h);
export const SKIN = ['#94634f', '#8e5d47', '#87563e', '#84573d', '#79513a', '#684634', '#53382b', '#412c22'].map(lin);
export const HAIR = ['#0c0907', '#150f0b', '#23170f', '#2d1f13', '#4b3722', '#7d6240', '#38200f', '#cdb988', '#8d8a86'];
export const EYES = ['#1c100a', '#2c1a0e', '#36402c', '#33495a'];
export const BOOTS: [string, string][] = [['#f4f4f0', '#101114'], ['#0d0e11', '#e9e9e4'], ['#ff4b2e', '#fff3e6'], ['#d9ff3b', '#141414'], ['#1fd1d8', '#0b2230'], ['#f7f7f4', '#d8a531'], ['#e8328b', '#ffffff'], ['#2a4bff', '#ffffff']];
const STYLE: Record<string, [number, number, number, number]> = { b: [0, 0, 0, 0], z: [.003, .4, .2, 0], s: [.009, 0, .3, 0], n: [.017, 0, .3, 0], m: [.029, .1, .25, 0], q: [.021, 0, .6, 5], f: [.011, .9, .92, 0], c: [.036, 1, .85, 0], a: [.058, 1, .25, 0], t: [.021, 1, .8, 3], r: [.013, .8, .2, 2], l: [.058, .7, 0, 0], L: [.070, 1, 0, 0], u: [.011, 0, .1, 4] };
/** direction hair is combed in, and how far it travels for its height */
const COMB: Record<string, [[number, number, number], number]> = { s: [[.15, .2, .9], 1.3], n: [[.55, .25, .8], 1.35], m: [[.1, .35, -1], 2.4], q: [[.25, .9, -.35], 1.5], f: [[0, .1, 1], 1.1], z: [[0, 0, 1], 1], l: [[.15, .1, -.55], 3], L: [[.1, .2, -.35], 3], u: [[0, .3, -1], 3], r: [[0, .2, -1], 2], t: [[0, .2, 0], 1], c: [[0, .2, 0], 1], a: [[0, .2, 0], 1], b: [[0, 0, 1], 1] };
const CARD: Record<string, string | undefined> = { n: 'short01', q: 'short04', m: 'culturalibre_hair_02', a: 'afro01', l: 'rehmanpolanski_hair_bun_brown', L: 'culturalibre_hair_01' };
/** appearance of a named squad member, from the scouting sheet */
export function scoutLook(s: Scout, id: string, heightCm: number): Look {
  let h = 7; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const r = () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return h / 4294967296; }; r(); r(); const [len, curl, fade, style] = STYLE[s.style]; const tw: Record<string, number> = {}; for (const k of 'jnlohcbkpumizqvgfetwsy') tw[k] = (s.tw[k] ?? 0) * 2.5 + (r() - .5) * (k in s.tw ? 1 : 5); tw.v += 5; tw.z -= 3; tw.B = (s.tw.B ?? 0) + (s.traits.includes('s') ? 1.5 : 0);
  return { variant: s.face[0], skin: s.skin, hair: s.hair, hairLen: len, hairCurl: s.skin >= 5 && style === 0 ? 1 : s.skin >= 5 ? Math.max(curl, style === 0 && len > .005 ? 1 : curl) : s.style === 'f' && s.skin >= 4 ? .9 : s.style === 'f' ? .3 : curl, hairFade: fade, style, beard: s.beard / 9, boot: BOOTS[Math.floor(r() * BOOTS.length)], height: heightCm / 100, eye: s.skin >= 3 ? 0 : s.skin === 0 && (s.hair >= 4 || r() < .5) ? 3 : r() < .08 ? 2 : Math.floor(r() * 2), comb: ((c, m) => c && [c[0] * m, c[1], c[2]] as [number, number, number])(COMB[s.style]?.[0], FITTED.has(id) || h & 64 ? 1 : -1), travel: COMB[s.style]?.[1], vary: h & 65535, areas: BEARD[id], code: s.style, braid: s.style === 'r' ? 2 : s.style === 't' ? 1 : s.style === 'u' ? 3 : 0, loose: 'Ll'.includes(s.style) || !!s.tw.H, tip: s.tw.H ? [HAIR[5], s.tw.H / 9] : undefined, card: undefined, face: { brow: s.tw.W ?? Math.floor(r() * 4), b: s.face[1], w: .25 + r() * .25, tw, key: id } };
}
/** deterministic invented appearance, used for officials, coaches and bench extras */
export function randomLook(seed: number, heightCm = 182): Look {
  let s = (seed * 2654435761) >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return s / 4294967296; }; for (let i = 0; i < 4; i++) r();
  const variant = Math.floor(r() * 8), dark = [1, 4].includes(variant) ? 5 : variant === 7 ? 4 : variant === 3 ? 2 : 0, skin = Math.min(7, dark + Math.floor(r() * 3)), afro = skin >= 5;
  const hair = afro ? Math.floor(r() * 2) : Math.floor(r() ** 1.3 * 7), st = r(); const hairLen = st < .16 ? .003 : st < .55 ? .010 : st < .85 ? .020 : .034;
  return { variant, skin, hair, hairLen: afro && hairLen > .02 ? .03 : hairLen, hairCurl: afro ? 1 : r() < .25 ? .6 : 0, hairFade: r() < .6 ? .75 : .25, beard: r() < .4 ? 0 : r() * .9, boot: BOOTS[Math.floor(r() * BOOTS.length)], height: heightCm / 100, eye: skin > 3 ? 0 : Math.floor(r() * 4) };
}
