import * as THREE from 'three';
import { Pipeline, Quality, QUALITY } from './pipeline';
import { Pitch } from './pitch';
import { Stadium, ENVS, FLOOD_POS, Sky } from './stadium';
import { Goals, ballMesh } from './goalnet';
import { Crowd, bakeCrowd } from './crowd';
import { Athlete, AthleteAssets, Dress, Look, boneTex, loadAthletes, MAX_ACTORS, randomLook } from './athletes';
import { KitDesign, kitTexture } from './kits';
export const REF_KIT: KitDesign = { base: '#16181c', second: '#2b2f36', accent: '#d9ff3b', shorts: '#101114', socks: '#101114', sockTop: '#d9ff3b', number: '#16181c', outline: '#16181c', pattern: 'yoke' };
export const SUIT: KitDesign = { base: '#14181f', second: '#14181f', accent: '#dcdcdc', shorts: '#14181f', socks: '#0c0d10', sockTop: '#0c0d10', number: '#14181f', outline: '#14181f', pattern: 'plain' };
export class World {
  pipe: Pipeline; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 16 / 9, .1, 700); pitch = new Pitch(); stadium = new Stadium(); goals = new Goals(); crowd!: Crowd; ball = ballMesh(); A!: AthleteAssets; actors: (Athlete | null)[] = Array(MAX_ACTORS).fill(null); lights: THREE.DirectionalLight[] = []; sun = new THREE.DirectionalLight(); sky: Sky = 'night'; kits = new Map<string, THREE.Texture>(); private pm: THREE.PMREMGenerator; private envRT: THREE.WebGLRenderTarget | null = null; shadowR = 40; focus = new THREE.Vector3(); time = 0; q: Quality = QUALITY.High; trophy: THREE.Object3D | null = null; props = new THREE.Group();
  constructor(canvas: HTMLCanvasElement) {
    this.pipe = new Pipeline(canvas); this.pm = new THREE.PMREMGenerator(this.pipe.r); const s = this.scene; s.add(this.stadium.group, this.pitch.group, this.goals.group, this.ball, this.props);
    for (let i = 0; i < 4; i++) { const l = new THREE.DirectionalLight('#fff', 1); l.position.set(...FLOOD_POS[i]); this.light(l); this.lights.push(l); } this.light(this.sun); this.sun.visible = false;
  }
  private light(l: THREE.DirectionalLight) { l.castShadow = true; l.shadow.bias = -.0006; l.shadow.normalBias = .012; l.shadow.radius = 2.2; l.shadow.camera.near = 1; l.shadow.camera.far = 170; this.scene.add(l, l.target); }
  async load(base: string, onP: (p: number, s: string) => void = () => { }) { onP(.1, 'athletes'); this.A = await loadAthletes(base); onP(.5, 'crowd'); await 0; const atlas = bakeCrowd(this.pipe.r, this.A); this.crowd = new Crowd(atlas); this.scene.add(this.crowd.mesh, this.crowd.stewards); onP(.8, 'light'); }
  setQuality(q: Quality) { this.q = q; this.pipe.setQuality(q); this.lights.forEach((l, i) => { l.shadow.mapSize.set(q.shadow, q.shadow); l.shadow.map?.dispose(); (l.shadow as any).map = null; l.castShadow = i < q.lights && this.sky !== 'day'; }); this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); (this.sun.shadow as any).map = null; this.pitch.setBlades(q.blades); this.crowd?.density(q.crowd); }
  setSky(k: Sky) {
    this.sky = k; const e = ENVS[k]; this.stadium.setEnv(e); const N = this.q.lights; this.lights.forEach((l, i) => { l.color.copy(e.floodCol); l.intensity = e.flood; l.visible = k !== 'day'; l.castShadow = i < N && k !== 'day'; }); this.sun.visible = k === 'day'; this.sun.color.copy(e.sun); this.sun.intensity = e.sunI; this.sun.position.copy(e.sunDir).multiplyScalar(90); this.pipe.grade.exposure = e.exposure; this.pipe.grade.fog.copy(e.fog); this.pipe.grade.fogK = k === 'night' ? .0016 : .0010; this.pipe.grade.warm = k === 'dusk' ? .35 : 0; if (this.crowd) (this.crowd.u.uL.value as THREE.Vector3).set(...(k === 'night' ? [.21, .222, .245] : k === 'dusk' ? [.30, .27, .27] : [.95, .98, 1.04]) as [number, number, number]); this.bakeEnv();
  }
  bakeEnv() { const s = this.scene, r = this.pipe.r; const hid: THREE.Object3D[] = []; for (const a of this.actors) if (a && a.mesh.visible) { a.mesh.visible = false; hid.push(a.mesh); } this.ball.visible = false; const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.5, 600, rt); c.position.set(0, 4, 0); const b = this.stadium.beams.visible; this.stadium.beams.visible = false; const lm = this.stadium.lampMat.color.clone(); this.stadium.lampMat.color.multiplyScalar(.35); const ei = s.environment; s.environment = null; const ac = r.autoClear; r.autoClear = true; c.update(r, s); this.envRT?.dispose(); this.envRT = this.pm.fromCubemap(rt.texture); s.environment = this.envRT.texture; void ei; c.update(r, s); this.envRT.dispose(); this.envRT = this.pm.fromCubemap(rt.texture); s.environment = this.envRT.texture; r.autoClear = ac; s.environmentIntensity = ENVS[this.sky].envI; rt.dispose(); this.stadium.beams.visible = b; this.stadium.lampMat.color.copy(lm); this.ball.visible = true; hid.forEach(h => h.visible = true); }
  kit(key: string, k: KitDesign, crest: string) { let t = this.kits.get(key); if (!t) { t = kitTexture(k, crest); this.kits.set(key, t); } return t; }
  clearKits() { this.kits.forEach(t => t.dispose()); this.kits.clear(); }
  actor(row: number, look: Look, dress: Dress) { let a = this.actors[row]; if (!a) { a = this.actors[row] = new Athlete(this.A, look, row); this.scene.add(a.mesh); } else a.applyLook(look); a.anim.clear(); a.dress(dress); a.mesh.visible = true; a.visible = true; return a; }
  look(seed: number, h: number) { return randomLook(seed, h); }
  /** choose mesh detail by how tall each athlete is on screen */
  private lod() { const c = this.cam, k = this.pipe.h / (2 * Math.tan(c.fov * Math.PI / 360)), b = this.q.lod; for (const a of this.actors) { if (!a || !a.mesh.visible) continue; const r = a.anim.rig.root, d = Math.hypot(r[0] - c.position.x, r[1] - c.position.y, r[2] - c.position.z), px = 1.8 / d * k / (1 + b); a.setLod(px > 330 ? 0 : px > 62 ? 1 : 2); } }
  render(dt: number) {
    this.time += dt; const p = this.pipe, f = this.focus; p.time = this.time; this.stadium.update(this.time); this.crowd.update(this.time, dt); this.goals.update(dt); for (const a of this.actors) if (a && a.mesh.visible) a.commit(); boneTex.needsUpdate = true; this.lod();
    const R = this.shadowR; for (const l of [...this.lights, this.sun]) { if (!l.visible || !l.castShadow) continue; const sc = l.shadow.camera, dir = l === this.sun ? ENVS[this.sky].sunDir : new THREE.Vector3(l.userData.x ?? l.position.x, 41, 0); void dir; const base = l === this.sun ? ENVS.day.sunDir.clone().multiplyScalar(90) : new THREE.Vector3(...FLOOD_POS[this.lights.indexOf(l)]); const st = R * 2 / this.q.shadow * 4; const fx = Math.round(f.x / st) * st, fz = Math.round(f.z / st) * st; const v = base.clone(); if (l !== this.sun) v.set(base.x * .82, base.y, base.z * .82); l.position.set(fx + v.x, v.y, fz + v.z); l.target.position.set(fx, 0, fz); if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R * .62; sc.bottom = -R * .62; sc.updateProjectionMatrix(); } }
    const feet: { x: number; z: number; on: number }[] = []; if (this.pitch.blades) { const near = this.actors.filter(a => a && a.mesh.visible).map(a => ({ a: a!, d: Math.hypot(a!.anim.rig.root[0] - this.cam.position.x, a!.anim.rig.root[2] - this.cam.position.z) })).sort((x, y) => x.d - y.d).slice(0, 11); for (const { a } of near) for (const S of FEET) { const w = a.anim.rig.wp; feet.push({ x: w[S * 3], z: w[S * 3 + 2], on: w[S * 3 + 1] < .16 ? 1 : 0 }); } feet.push({ x: this.ball.position.x, z: this.ball.position.z, on: this.ball.position.y < .2 ? 1 : 0 }); }
    this.cam.updateMatrixWorld(); this.pitch.update(this.cam, this.time, feet); p.render(this.scene, this.cam);
  }
  resize(w: number, h: number, dpr: number) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.pipe.resize(w, h, dpr); }
}
import { B } from '../anim/rig';
const FEET = [B.footL, B.footR];
