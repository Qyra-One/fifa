import * as THREE from 'three';
import { Pipeline, Quality, QUALITY } from './pipeline';
import { Pitch } from './pitch';
import { Stadium, ENVS, FLOOD_POS, Sky } from './stadium';
import { Goals, ballMesh } from './goalnet';
import { Crowd, bakeCrowd } from './crowd';
import { Athlete, AthleteAssets, Dress, Look, boneTex, loadAthletes, MAX_ACTORS, randomLook, TIME, VH } from './athletes';
import { KitDesign, kitTexture } from './kits';
export const REF_KIT: KitDesign = { base: '#16181c', second: '#2b2f36', accent: '#d9ff3b', shorts: '#101114', socks: '#101114', sockTop: '#d9ff3b', number: '#16181c', outline: '#16181c', pattern: 'yoke' };
export const SUIT: KitDesign = { base: '#14181f', second: '#14181f', accent: '#dcdcdc', shorts: '#14181f', socks: '#0c0d10', sockTop: '#0c0d10', number: '#14181f', outline: '#14181f', pattern: 'plain' };
/** the four pylons are not equal: a strong key by the camera, a rim from the far side, two fills. Even light from all corners looks flat */
const KEY = [2.45, .45, 1.6, .35];
export class World {
  pipe: Pipeline; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 16 / 9, .1, 700); pitch = new Pitch(); stadium = new Stadium(); goals = new Goals(); crowd!: Crowd; ball = ballMesh(); A!: AthleteAssets; actors: (Athlete | null)[] = Array(MAX_ACTORS).fill(null); lights: THREE.DirectionalLight[] = []; sun = new THREE.DirectionalLight(); sky: Sky = 'night'; kits = new Map<string, THREE.Texture>(); private pm: THREE.PMREMGenerator; private envRT: THREE.WebGLRenderTarget | null = null; shadowR = 40; focus = new THREE.Vector3(); time = 0; q: Quality = QUALITY.High; trophy: THREE.Object3D | null = null; props = new THREE.Group();
  constructor(canvas: HTMLCanvasElement) {
    this.pipe = new Pipeline(canvas); this.pm = new THREE.PMREMGenerator(this.pipe.r); const s = this.scene; s.add(this.stadium.group, this.pitch.group, this.goals.group, this.ball, this.props);
    for (let i = 0; i < 4; i++) { const l = new THREE.DirectionalLight('#fff', 1); l.position.set(...FLOOD_POS[i]); this.light(l); this.lights.push(l); } this.light(this.sun); this.sun.visible = false;
  }
  private light(l: THREE.DirectionalLight) { l.castShadow = true; l.shadow.bias = -.0006; l.shadow.normalBias = .012; l.shadow.radius = 2.2; l.shadow.camera.near = 1; l.shadow.camera.far = 170; this.scene.add(l, l.target); const up = l.shadow.updateMatrices.bind(l.shadow) as (l: THREE.Light) => void; (l.shadow as any).updateMatrices = (x: THREE.Light) => { if (!this.swapped) { this.swapped = true; for (const a of this.actors) a?.shadowIn(); } up(x); }; }
  private swapped = false;
  async load(base: string, onP: (p: number, s: string) => void = () => { }) { onP(.1, 'athletes'); this.A = await loadAthletes(base); onP(.5, 'crowd'); await 0; const atlas = bakeCrowd(this.pipe.r, this.A); this.crowd = new Crowd(atlas); this.scene.add(this.crowd.mesh, this.crowd.stewards); onP(.8, 'light'); }
  setQuality(q: Quality) { this.q = q; this.pipe.setQuality(q); this.lights.forEach((l, i) => { l.shadow.mapSize.set(q.shadow, q.shadow); l.shadow.map?.dispose(); (l.shadow as any).map = null; l.castShadow = i < q.lights && this.sky !== 'day'; }); this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); (this.sun.shadow as any).map = null; this.pitch.setBlades(q.blades); this.pitch.setAniso(q.aniso); this.crowd?.density(q.crowd); }
  setSky(k: Sky) {
    this.sky = k; const e = ENVS[k]; this.stadium.setEnv(e); const N = this.q.lights; this.lights.forEach((l, i) => { l.color.copy(e.floodCol); l.intensity = e.flood * KEY[i]; l.visible = k !== 'day'; l.castShadow = i < N && k !== 'day'; }); this.sun.visible = k === 'day'; this.sun.color.copy(e.sun); this.sun.intensity = e.sunI; this.sun.position.copy(e.sunDir).multiplyScalar(90); this.pipe.grade.exposure = e.exposure; this.pipe.grade.fog.copy(e.fog); this.pipe.grade.fogK = k === 'night' ? .0003 : .0002; this.pipe.grade.warm = k === 'dusk' ? .35 : 0; if (this.crowd) (this.crowd.u.uL.value as THREE.Vector3).set(...(k === 'night' ? [.12, .13, .155] : k === 'dusk' ? [.30, .27, .27] : [.95, .98, 1.04]) as [number, number, number]); this.bakeEnv();
  }
  bakeEnv() { const s = this.scene, r = this.pipe.r; const hid: THREE.Object3D[] = []; for (const a of this.actors) if (a && a.mesh.visible) { a.mesh.visible = false; hid.push(a.mesh); } this.ball.visible = false; const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.5, 600, rt); c.position.set(0, 4, 0); const b = this.stadium.beams.visible; this.stadium.beams.visible = false; const lm = this.stadium.lampMat.color.clone(); this.stadium.lampMat.color.multiplyScalar(.35); const ei = s.environment; s.environment = null; const ac = r.autoClear; r.autoClear = true; c.update(r, s); this.envRT?.dispose(); this.envRT = this.pm.fromCubemap(rt.texture); s.environment = this.envRT.texture; void ei; c.update(r, s); this.envRT.dispose(); this.envRT = this.pm.fromCubemap(rt.texture); s.environment = this.envRT.texture; r.autoClear = ac; s.environmentIntensity = ENVS[this.sky].envI; rt.dispose(); this.stadium.beams.visible = b; this.stadium.lampMat.color.copy(lm); this.ball.visible = true; hid.forEach(h => h.visible = true); }
  kit(key: string, k: KitDesign, crest: string) { let t = this.kits.get(key); if (!t) { t = kitTexture(k, crest); this.kits.set(key, t); } return t; }
  clearKits() { this.kits.forEach(t => t.dispose()); this.kits.clear(); }
  actor(row: number, look: Look, dress: Dress) { let a = this.actors[row]; if (!a) { a = this.actors[row] = new Athlete(this.A, look, row); this.scene.add(a.mesh); } else a.applyLook(look); a.anim.clear(); a.dress(dress); a.mesh.visible = true; a.visible = true; return a; }
  look(seed: number, h: number) { return randomLook(seed, h); }
  private pm4 = new THREE.Matrix4(); private fr = new THREE.Frustum(); private rank: { a: Athlete; px: number }[] = [];
  /** choose mesh detail by how tall each athlete is on screen, then share a fixed hair budget between the nearest heads */
  private lod() {
    const c = this.cam, q = this.q, k = this.pipe.h / (2 * Math.tan(c.fov * Math.PI / 360)), L = this.rank; L.length = 0; c.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const a of this.actors) { if (!a || !a.mesh.visible) continue; const r = a.anim.rig.root, d = Math.hypot(r[0] - c.position.x, r[1] - c.position.y, r[2] - c.position.z); a.ball.center.set(r[0], r[1], r[2]); L.push({ a, px: this.fr.intersectsSphere(a.ball) ? 1.8 / Math.max(.3, d) * k : 0 }); }
    L.sort((x, y) => y.px - x.px); let want = 0; L.forEach((e, i) => { const px = e.px / (1 + q.lod), hi = i < q.heads && e.px > (e.a.hiOn ? 210 : 240); e.a.near = hi && e.px > 900 && i < 4; e.a.setLod(px > 330 ? 0 : px > 62 ? 1 : 2, hi); if (e.a.hiOn) want += e.a.hairTris * Math.min(1, e.px / 1800); });
    const s = Math.min(1, q.hair / Math.max(1, want)); for (const e of L) if (e.a.hiOn) e.a.hair(Math.max(.04, Math.min(1, e.px / 1800) * s));
  }
  hairReady() { return this.actors.every(a => !a || a.hairReady); }
  /** draw everything once, out of sight, so no shader, texture or mesh reaches the graphics card for the first time in play */
  warm() {
    const back: (() => void)[] = []; this.scene.traverse(o => { const m = o as THREE.Mesh; if ((o as any).isLight) return; const v = o.visible, f = o.frustumCulled; if (m.isMesh || (o as THREE.Group).isGroup || (o as any).isSprite || (o as any).isPoints) { back.push(() => { o.visible = v; o.frustumCulled = f; }); o.visible = true; o.frustumCulled = false; } });
    for (const a of this.actors) if (a) a.prime(); const p = this.pipe, ap = p.aperture; for (const lod of [0, 1]) { for (const a of this.actors) if (a) a.primeLod(lod); p.aperture = .5; p.render(this.scene, this.cam); } p.aperture = ap; back.forEach(f => f()); for (const a of this.actors) if (a) a.unprime(); boneTex.needsUpdate = true;
  }
  render(dt: number) {
    this.time += dt; TIME.value = this.time; VH.value = this.pipe.h || 1080; const p = this.pipe, f = this.focus; p.time = this.time; this.stadium.update(this.time); this.crowd.update(this.time, dt); this.goals.update(dt); for (const a of this.actors) if (a && a.mesh.visible) a.commit(); boneTex.needsUpdate = true; this.lod();
    const R = this.shadowR; for (const l of [...this.lights, this.sun]) { if (!l.visible || !l.castShadow) continue; const sc = l.shadow.camera, dir = l === this.sun ? ENVS[this.sky].sunDir : new THREE.Vector3(l.userData.x ?? l.position.x, 41, 0); void dir; const base = l === this.sun ? ENVS.day.sunDir.clone().multiplyScalar(90) : new THREE.Vector3(...FLOOD_POS[this.lights.indexOf(l)]); const st = R * 2 / this.q.shadow * 4; const fx = Math.round(f.x / st) * st, fz = Math.round(f.z / st) * st; const v = base.clone(); if (l !== this.sun) v.set(base.x * .82, base.y, base.z * .82); l.position.set(fx + v.x, v.y, fz + v.z); l.target.position.set(fx, 0, fz); if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R * .62; sc.bottom = -R * .62; sc.updateProjectionMatrix(); } }
    const feet: { x: number; z: number; on: number }[] = []; if (this.pitch.blades) { const near = this.actors.filter(a => a && a.mesh.visible).map(a => ({ a: a!, d: Math.hypot(a!.anim.rig.root[0] - this.cam.position.x, a!.anim.rig.root[2] - this.cam.position.z) })).sort((x, y) => x.d - y.d).slice(0, 11); for (const { a } of near) for (const S of FEET) { const w = a.anim.rig.wp; feet.push({ x: w[S * 3], z: w[S * 3 + 2], on: w[S * 3 + 1] < .16 ? 1 : 0 }); } feet.push({ x: this.ball.position.x, z: this.ball.position.z, on: this.ball.position.y < .2 ? 1 : 0 }); }
    this.cam.updateMatrixWorld(); this.pitch.update(this.cam, this.time, feet); this.swapped = false; p.render(this.scene, this.cam); if (this.swapped) for (const a of this.actors) a?.shadowOut();
  }
  resize(w: number, h: number, dpr: number) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.pipe.resize(w, h, dpr); }
}
import { B } from '../anim/rig';
const FEET = [B.footL, B.footR];
