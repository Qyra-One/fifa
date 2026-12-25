import { Rig, NB, B, SkelData, qslerp, qyxz, qmul } from './rig';
import { Locomotion } from './locomotion';
import { CLIPS, Clip, NCH, sampleClip, channelsToPose, rootOffset, LOWER } from './clips';
// One animated athlete: locomotion base layer + up to two blended clips + ball-aware inverse kinematics + gaze.
interface Layer { c: Clip | null; t: number; w: number; target: number; speed: number; mirror: boolean; fadeIn: number; fadeOut: number; hold: boolean }
const layer = (): Layer => ({ c: null, t: 0, w: 0, target: 0, speed: 1, mirror: false, fadeIn: .1, fadeOut: .18, hold: false });
const wrap = (a: number) => a - Math.round(a / 6.283185) * 6.283185;
export class Animator {
  rig: Rig; loco: Locomotion; full = [layer(), layer()]; upper = layer(); private tmp = new Float32Array(NCH); private q = new Float32Array(NB * 4);
  gaze: [number, number, number] | null = null; private gy = 0; private gp = 0; gazeW = 1; crouch = 0; wide = 0; carry = 0; yaw = 0;
  /** world-space point the striking foot should meet, with the time (s) until contact */
  strike: { x: number; y: number; z: number; t: number; right: boolean; w: number } | null = null;
  reach: { x: number; y: number; z: number; w: number; both: boolean } | null = null;
  constructor(sk: SkelData, scale = 1) { this.rig = new Rig(sk, scale); this.loco = new Locomotion(this.rig); }
  play(name: string, o: { mirror?: boolean; speed?: number; fadeIn?: number; fadeOut?: number; at?: number; hold?: boolean } = {}) {
    const c = CLIPS[name]; if (!c) throw new Error('clip ' + name);
    let L: Layer; if (c.upper) L = this.upper; else { const a = this.full[0]; if (a.c === c && a.target === 1 && c.loop) return; this.full[1] = a; a.target = 0; L = this.full[0] = layer(); }
    if (c.upper && L.c === c && L.target === 1 && c.loop) return;
    if (c.upper && L.w > 0 && L.c !== c) L.w *= .5;
    L.c = c; L.t = o.at ?? 0; L.target = 1; L.speed = o.speed ?? 1; L.mirror = !!o.mirror; L.fadeIn = o.fadeIn ?? .1; L.fadeOut = o.fadeOut ?? .2; L.hold = !!o.hold;
  }
  stop(which: 'full' | 'upper' | 'all' = 'all', fade = .2) { if (which !== 'upper') for (const l of this.full) { l.target = 0; l.fadeOut = fade; } if (which !== 'full') { this.upper.target = 0; this.upper.fadeOut = fade; } }
  clear() { this.full = [layer(), layer()]; this.upper = layer(); this.strike = null; this.reach = null; this.gaze = null; this.crouch = 0; this.carry = 0; }
  playing(name: string) { return (this.full[0].c?.name === name && this.full[0].target > 0) || (this.upper.c?.name === name && this.upper.target > 0); }
  get fullWeight() { return Math.max(this.full[0].w, this.full[1].w); }
  private step(l: Layer, dt: number) {
    if (!l.c) return; l.t += dt * l.speed;
    if (!l.c.loop && !l.hold && l.t > l.c.dur - l.fadeOut * l.speed) l.target = 0;
    l.w += Math.sign(l.target - l.w) * dt / (l.target ? l.fadeIn : l.fadeOut); l.w = Math.max(0, Math.min(1, l.w)); if (l.w === 0 && l.target === 0) l.c = null;
  }
  update(dt: number, x: number, z: number, vx: number, vz: number, yaw: number, y = 0) {
    const r = this.rig; this.yaw = yaw;
    this.loco.update(dt, x, z, vx, vz, yaw, { crouch: this.crouch, stanceWide: this.wide, carry: this.carry });
    this.step(this.full[1], dt); this.step(this.full[0], dt); this.step(this.upper, dt);
    const rx = r.root[0], ry = r.root[1], rz = r.root[2]; let fk = false;
    for (const l of [this.full[1], this.full[0]]) {
      if (!l.c || l.w <= 0) continue; const w = l.w * l.w * (3 - 2 * l.w);
      sampleClip(l.c, l.t, this.tmp, l.mirror); channelsToPose(this.tmp, this.q, yaw);
      const [ox, oy, oz] = rootOffset(this.tmp), s = r.scale, sn = Math.sin(yaw), cs = Math.cos(yaw);
      // solve the clip alone first so it can be grounded, then blend
      SAVE.set(r.local); const sx = r.root[0], sy = r.root[1], sz = r.root[2];
      r.local.set(this.q); const bx = x + (cs * ox + sn * oz) * s, bz = z + (-sn * ox + cs * oz) * s; let by = r.sk.hipY * s + this.tmp[1] * s; r.root[0] = bx; r.root[1] = by; r.root[2] = bz; r.fk();
      if (l.c.ground) by += -r.lowest(); by += (oy - this.tmp[1]) * s;
      for (let i = 0; i < NB; i++) qslerp(r.local, i * 4, SAVE, i * 4, this.q, i * 4, w);
      r.root[0] = sx + (bx - sx) * w; r.root[1] = sy + (by - sy) * w; r.root[2] = sz + (bz - sz) * w; fk = true;
    }
    if (this.upper.c && this.upper.w > 0) { const l = this.upper, w = l.w * l.w * (3 - 2 * l.w); sampleClip(l.c!, l.t, this.tmp, l.mirror); channelsToPose(this.tmp, this.q, yaw);
      for (let i = 0; i < NB; i++) if (!LOWER.has(i)) qslerp(r.local, i * 4, r.local, i * 4, this.q, i * 4, w); fk = true; }
    this.look(dt, yaw); r.root[1] += y; r.fk();
    // hands: catches, handshakes, hugs, trophies
    if (this.reach && this.reach.w > 0) { const g = this.reach; for (const S of g.both ? ['L', 'R'] : ['R']) { const m = S === 'L' ? 1 : -1, o = g.both ? .085 * m : 0; const px = g.x + Math.cos(yaw) * o, pz = g.z - Math.sin(yaw) * o;
      r.ik(B['uarm' + S], B['farm' + S], B['hand' + S], px, g.y, pz, -Math.sin(yaw) + Math.cos(yaw) * m * .7, -.8, -Math.cos(yaw) - Math.sin(yaw) * m * .7, -1, undefined, g.w); } r.fk(B.clavL); }
    if (this.strike && this.strike.w > 0) { const k = this.strike; const S = k.right ? 'R' : 'L', f = B['foot' + S], e = B['toes' + S]; const ox = r.wp[f * 3] - r.wp[e * 3], oy = r.wp[f * 3 + 1] - r.wp[e * 3 + 1], oz = r.wp[f * 3 + 2] - r.wp[e * 3 + 2];
      FQ.set(r.wq.subarray(f * 4, f * 4 + 4)); r.ik(B['thigh' + S], B['shin' + S], f, k.x + ox * .8, Math.max(.06, k.y + oy * .5), k.z + oz * .8, Math.sin(yaw), .2, Math.cos(yaw), 1, FQ, k.w); r.fk(B['thigh' + S]); }
  }
  private look(dt: number, yaw: number) {
    let ty = 0, tp = 0; if (this.gaze) { const r = this.rig, hx = r.root[0], hz = r.root[2], hy = r.root[1] + .66 * r.scale, dx = this.gaze[0] - hx, dz = this.gaze[2] - hz, d = Math.hypot(dx, dz); ty = wrap(Math.atan2(dx, dz) - yaw); if (Math.abs(ty) > 2.3) ty = 0; ty = Math.max(-1.25, Math.min(1.25, ty)); tp = Math.max(-.7, Math.min(.75, Math.atan2(hy - this.gaze[1], Math.max(d, .4)))); }
    const k = 1 - Math.exp(-dt * 8); this.gy += (ty - this.gy) * k; this.gp += (tp - this.gp) * k; const w = this.gazeW * (1 - .75 * this.full[0].w); if (w < .02) return;
    const L = this.rig.local; for (const [b, a, p] of [[B.chest, .12, 0], [B.neck, .38, .4], [B.head, .42, .45]] as const) { qyxz(FQ, 0, this.gp * 57.3 * p * w, this.gy * 57.3 * a * w, 0); TMP.set(L.subarray(b * 4, b * 4 + 4)); qmul(L, b * 4, FQ, 0, TMP, 0); }
  }
}
const SAVE = new Float32Array(NB * 4), FQ = new Float32Array(4), TMP = new Float32Array(4);
