import { Rig, B, qzxy, qyxz, qrot } from './rig';
import { Swing, Foot, SwingOpt } from './swing';
// Foot-placement driven locomotion. Each foot is pinned to a world position for the whole stance phase and
// flies to a predicted landing spot during swing, so feet cannot skate at any speed or travel direction.
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
const curve = (v: number, k: number[]) => { for (let i = 0; i < k.length - 2; i += 2) if (v < k[i + 2]) return lerp(k[i + 1], k[i + 3], clamp((v - k[i]) / (k[i + 2] - k[i]), 0, 1)); return k[k.length - 1]; };
const smooth = (t: number) => t * t * (3 - 2 * t), bell = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));
// speed (m/s) -> gait parameters, shaped after published running kinematics
const FREQ = [0, .85, 1.4, .95, 3, 1.32, 5, 1.5, 7, 1.78, 9.2, 2.2], DUTY = [0, .66, 1.4, .61, 2.4, .5, 3.2, .4, 5, .33, 7, .27, 9.2, .23], LIFT = [0, .05, 1.4, .085, 3, .2, 5, .33, 7, .42, 9.2, .5];

export class Locomotion {
  phase = 0; fx = [0, 0]; fz = [0, 0]; fy = [0, 0]; yaw = [0, 0]; lx = [0, 0]; lz = [0, 0]; lyaw = [0, 0]; stance = [true, true]; pitch = [0, 0];
  vx = 0; vz = 0; ax = 0; az = 0; speed = 0; init = false; stepping = false; crouch = 0; bank = 0; yawRate = 0; prevYaw = 0; landed = 0; breath = Math.random() * 9;
  /** strike[i] is true on the frame foot i lands: used for turf particles and audio */
  strike = [false, false];
  /** a kick in progress takes both feet over; `out` is what the legs were last asked to do */
  swing = new Swing(); out: [Foot, Foot] = [{ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }]; private toe = [0, 0]; private res = [new Float32Array(5), new Float32Array(5)]; private resT = 0; private join = false;
  constructor(public rig: Rig) {}
  reset(x: number, z: number, yaw: number) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, w = .11 * this.rig.scale * s; this.fx[i] = this.lx[i] = x + Math.cos(yaw) * w; this.fz[i] = this.lz[i] = z - Math.sin(yaw) * w; this.fy[i] = 0; this.yaw[i] = this.lyaw[i] = yaw; this.pitch[i] = 0; this.stance[i] = true; Object.assign(this.out[i], { x: this.fx[i], y: 0, z: this.fz[i], yaw, pitch: 0 }); } this.swing.on = false; this.join = false; this.resT = 0; this.vx = this.vz = this.ax = this.az = this.speed = 0; this.prevYaw = yaw; this.init = true; }
  update(dt: number, x: number, z: number, vx: number, vz: number, yaw: number, opt: { stanceWide?: number; crouch?: number; carry?: number } = {}) {
    if (!this.init || Math.hypot(this.fx[0] - x, this.fz[0] - z) > 3) { this.reset(x, z, yaw); this.vx = vx; this.vz = vz; this.speed = Math.hypot(vx, vz); }
    const r = this.rig, s = r.scale, k = 1 - Math.exp(-dt * 12);
    if (dt > 0) { const ax = (vx - this.vx) / dt, az = (vz - this.vz) / dt, ka = 1 - Math.exp(-dt * 7); this.ax += (clamp(ax, -14, 14) - this.ax) * ka; this.az += (clamp(az, -14, 14) - this.az) * ka;
      let dy = yaw - this.prevYaw; dy -= Math.round(dy / 6.28318) * 6.28318; this.yawRate += (clamp(dy / dt, -9, 9) - this.yawRate) * ka; this.prevYaw = yaw; }
    this.vx = vx; this.vz = vz; this.speed += (Math.hypot(vx, vz) - this.speed) * k; const v = this.speed;
    const sn = Math.sin(yaw), cs = Math.cos(yaw), now = Math.hypot(vx, vz), fwd = now > .2 ? (vx * sn + vz * cs) / now : 1, lat = now > .2 ? (vx * cs - vz * sn) / now : 0; // by the real speed: the smoothed one lags, and dividing by it once froze the legs
    let f = curve(v, FREQ) * (1 + .22 * (1 - Math.max(0, fwd))), d = curve(v, DUTY); const wide = lerp(.115, .045, clamp(v / 6, 0, 1)) * s + (opt.stanceWide ?? 0) * (1 - clamp(v / 4, 0, 1)) + .05 * Math.abs(lat);
    const rest = (i: number) => { const w = wide * (i ? -1 : 1); return [x + cs * w, z - sn * w]; };
    const moving = v > .35;
    if (!moving) {
      let err = 0; for (let i = 0; i < 2; i++) { const q = rest(i); let dy = Math.abs(yaw - this.yaw[i]); dy = Math.abs(dy - Math.round(dy / 6.28318) * 6.28318); err = Math.max(err, Math.hypot(q[0] - this.fx[i], q[1] - this.fz[i]) + dy * .22); }
      if (err > .17) this.stepping = true; else if (err < .1 && this.stance[0] && this.stance[1]) this.stepping = false; f = 1.25; d = .6;
    } else this.stepping = true;
    // a foot left far behind (a hard turn, a sudden push) is picked up sooner instead of being dragged at full stretch
    if (moving && !this.swing.on) for (let i = 0; i < 2; i++) if (this.stance[i]) { const o = Math.hypot(this.fx[i] - x, this.fz[i] - z) / s; if (o > .5) f *= 1 + clamp((o - .5) * 3, 0, 1.2); }
    f *= 1 + .16 * clamp((Math.hypot(this.ax, this.az) - 3) / 7, 0, 1);
    if (this.stepping && !this.swing.on) this.phase = (this.phase + f * dt) % 1;
    const lift = curve(v, LIFT) * s * (fwd > 0 ? 1 : lerp(1, .5, -fwd)) * (moving ? 1 : 1.3);
    const px: number[] = [0, 0], py = [0, 0], pz = [0, 0], pt = [0, 0], py2 = [0, 0], tb = [0, 0];
    if (this.swing.on) { const go = this.swing.step(dt, x, z, vx, vz, s), o = this.swing.out; for (let i = 0; i < 2; i++) { this.strike[i] = false; px[i] = this.fx[i] = o[i].x; py[i] = this.fy[i] = Math.max(0, o[i].y); pz[i] = this.fz[i] = o[i].z; pt[i] = this.pitch[i] = o[i].pitch; py2[i] = this.yaw[i] = o[i].yaw; tb[i] = o[i].y < .06 ? Math.max(0, o[i].pitch) : 0; }
      if (!go) { const k = this.swing.right ? 1 : 0, n = 1 - k; this.phase = k ? .5 : 0; this.stance[k] = true; this.strike[k] = true; this.stance[n] = false; this.lx[n] = this.fx[n]; this.lz[n] = this.fz[n]; this.lyaw[n] = this.yaw[n]; this.stepping = true; this.join = true; } }
    else for (let i = 0; i < 2; i++) {
      const ph = (this.phase + i * .5) % 1; this.strike[i] = false;
      const st = ph < d || !this.stepping;
      if (st) {
        if (!this.stance[i]) { this.stance[i] = true; this.strike[i] = true; }
        const q = this.stepping ? clamp(ph / d, 0, 1) : .3; const roll = moving ? 1 : 0;
        const strikeP = -clamp(.32 - v * .05, 0, .3) * (1 - clamp(q / .18, 0, 1)) * roll * Math.max(0, fwd);        // heel strike when walking / jogging
        const off = smooth(clamp((q - .52) / .48, 0, 1)) * lerp(.65, .95, clamp(v / 6, 0, 1)) * roll * (fwd > 0 ? 1 : .45); // roll over the toes
        this.pitch[i] = strikeP + off; this.fy[i] = 0; tb[i] = off;
      } else {
        if (this.stance[i]) { this.stance[i] = false; this.lx[i] = this.fx[i]; this.lz[i] = this.fz[i]; this.lyaw[i] = this.yaw[i]; }
        const q = clamp((ph - d) / (1 - d), 0, 1), tr = (1 - q) * (1 - d) / f, ah = tr + (moving ? d / (2 * f) : 0), rt = rest(i);
        const e = smooth(Math.pow(q, .8)), push = moving ? .021 * s : 0, tx = rt[0] + vx * ah - clamp(this.ax, -12, 12) * push, tz = rt[1] + vz * ah - clamp(this.az, -12, 12) * push; /* braking and cutting: the foot is planted against the push */
        this.fx[i] = lerp(this.lx[i], tx, e); this.fz[i] = lerp(this.lz[i], tz, e);
        let dy = yaw - this.lyaw[i]; dy -= Math.round(dy / 6.28318) * 6.28318; this.yaw[i] = this.lyaw[i] + dy * e;
        const early = Math.pow(Math.sin(Math.PI * Math.pow(q, .72)), 1.15);
        this.fy[i] = lift * early * (1 - .35 * q);
        const top = lerp(.65, .95, clamp(v / 6, 0, 1)) * (fwd > 0 ? 1 : .45) * (moving ? 1 : .2);
        this.pitch[i] = lerp(top, -.12 - clamp(.2 - v * .02, 0, .2), smooth(clamp(q * 1.25, 0, 1))) + bell(q, .3, .22) * clamp(v / 9, 0, 1) * .75; tb[i] = 0;
      }
      px[i] = this.fx[i]; pz[i] = this.fz[i]; py[i] = this.fy[i]; pt[i] = this.pitch[i]; py2[i] = this.yaw[i];
    }
    // hand-overs between kick and run are carried by a residual that fades, so no foot ever jumps
    if (!this.swing.on && this.join) { this.join = false; this.resT = 1; for (let i = 0; i < 2; i++) { const o = this.out[i]; let dy = o.yaw - py2[i]; dy -= Math.round(dy / 6.28318) * 6.28318; this.res[i].set([o.x + vx * dt - px[i], o.y - py[i], o.z + vz * dt - pz[i], dy, o.pitch - pt[i]]); } }
    if (this.resT > 0 && !this.swing.on) { this.resT = Math.max(0, this.resT - dt / .16); const e = smooth(this.resT); for (let i = 0; i < 2; i++) { const q = this.res[i]; px[i] += q[0] * e; py[i] = Math.max(0, py[i] + q[1] * e); pz[i] += q[2] * e; py2[i] += q[3] * e; pt[i] += q[4] * e; } }
    for (let i = 0; i < 2; i++) { const o = this.out[i]; o.x = px[i]; o.y = py[i]; o.z = pz[i]; o.yaw = py2[i]; o.pitch = pt[i]; this.toe[i] = tb[i]; }
    // --- body
    const run = clamp((v - 1.8) / 2.2, 0, 1), c = Math.cos(this.phase * 2 * Math.PI - d * Math.PI), sprint = clamp((v - 5) / 4, 0, 1); // c=+1 : left mid-stance
    this.breath += dt * (1.6 + sprint);
    const cut = clamp((Math.hypot(this.ax, this.az) - 4) / 8, 0, 1), crouch = Math.max((opt.crouch ?? 0) * (1 - sprint * .5), cut * .55); this.crouch += (crouch - this.crouch) * k;
    const bob = moving ? Math.cos(2 * (this.phase * 2 * Math.PI - d * Math.PI)) * lerp(-.018, -.034, run) * Math.min(1, v) : Math.sin(this.breath) * .003;
    const acl = this.ax * sn + this.az * cs, ala = this.ax * cs - this.az * sn;
    const pitchLean = clamp(acl * 1.55, -15, 20) + v * Math.max(-.3, fwd) * 1.05, side = clamp(ala * 2.6 + this.yawRate * v * .3, -30, 30);
    const h = r.sk.hipY * s * lerp(.985, .955, run) - .02 * Math.abs(side) / 14 * s - this.crouch * .2 * s + (this.swing.on ? this.swing.hop - .02 : bob) * s;
    const leanX = Math.sin(pitchLean * .0174) * .10, leanS = Math.sin(side * .0174) * .22;
    r.root[0] = x + sn * leanX + cs * leanS; r.root[1] = h; r.root[2] = z + cs * leanX - sn * leanS;
    const py_ = moving ? -c * 0 + Math.sin(this.phase * 2 * Math.PI - d * Math.PI) * lerp(3, 9, run) : 0, roll = moving ? c * lerp(2.2, 3.6, run) : 0;
    const yd = yaw / .0174533; const L = r.local;
    qyxz(L, B.pelvis * 4, pitchLean * .55 + this.crouch * 14, yd + py_, -side * .62 - roll);
    qyxz(L, B.spine1 * 4, pitchLean * .2 + this.crouch * 10, -py_ * .55, -side * .1 + roll * .7);
    qyxz(L, B.spine2 * 4, pitchLean * .12 + this.crouch * 8 + Math.sin(this.breath) * .5, -py_ * .65, roll * .5);
    qyxz(L, B.chest * 4, pitchLean * .08 + run * 3 + Math.sin(this.breath) * .8, -py_ * .75, side * .12);
    qyxz(L, B.neck * 4, -pitchLean * .4 - this.crouch * 14, py_ * .4, side * .25); qyxz(L, B.head * 4, -pitchLean * .35 - this.crouch * 12 - run * 2, py_ * .4, side * .3);
    // arms: counter-swing, elbows close up as speed grows
    const sw = -Math.sin(this.phase * 2 * Math.PI - d * Math.PI), amp = moving ? curve(v, [0, 0, 1.4, 17, 3, 26, 5, 38, 9, 56]) : 0, elb = curve(v, [0, 14, 1.4, 20, 3, 68, 5, 86, 9, 98]), carry = opt.carry ?? 0;
    for (let i = 0; i < 2; i++) {
      const S = i ? 'R' : 'L', m = i ? -1 : 1, a = sw * m; // left arm goes forward when the right leg does
      const fl = a * amp + curve(v, [0, 2, 1.4, 2, 5, -6, 9, -4]) + this.crouch * 14, ab = curve(v, [0, 8, 1.4, 8, 4, 13, 9, 16]) + this.crouch * 16 + Math.max(0, side * m) * .7 + carry * 14;
      qzxy(L, B['clav' + S] * 4, 0, a * m * -4 * run, m * -1); qzxy(L, B['uarm' + S] * 4, -fl, m * -(8 + 16 * run + (a > 0 ? a * 12 * run : 0)), m * ab);
      qzxy(L, B['farm' + S] * 4, -(elb + a * 18 * run + this.crouch * 34), 0, 0); qzxy(L, B['hand' + S] * 4, -4, 0, m * -4);
      const curl = lerp(24, 48, run); qzxy(L, B['fingA' + S] * 4, 0, 0, m * -curl * .55); qzxy(L, B['fingB' + S] * 4, 0, 0, m * -curl);
    }
    L[B.jaw * 4] = Math.sin(-.012 + sprint * .06); L[B.jaw * 4 + 3] = Math.cos(-.012 + sprint * .06);
    r.fk();
    // --- legs
    this.legs(yaw);
  }
  /** solve both legs again, after something above them has moved the hips */
  legs(yaw: number) { for (let i = 0; i < 2; i++) { const o = this.out[i]; this.leg(i, o.x, o.y, o.z, o.pitch, o.yaw, this.toe[i], yaw); } }
  kick(o: SwingOpt, x: number, y: number, z: number) { this.swing.start(this, o, x, y, z); this.resT = 0; this.join = false; }
  /** place one foot by its ball-of-foot point, yaw and pitch (radians, + = heel up) */
  leg(i: number, x: number, y: number, z: number, pitch: number, fyaw: number, toeBend: number, yaw: number, weight = 1) {
    const r = this.rig, S = i ? 'R' : 'L', s = r.scale, [oy, oz] = r.sk.ballOff, base = .027 * s;
    qyxz(FQ, 0, pitch * 57.2958, fyaw * 57.2958, 0); qrot(FV, 0, FQ, 0, 0, oy * s, oz * s);
    const hs = Math.max(0, -pitch) * .10 * s;                                                    // heel strike pivots on the heel
    const out = .16 * (i ? -1 : 1), hx = Math.sin(yaw) + Math.cos(yaw) * out, hz = Math.cos(yaw) - Math.sin(yaw) * out;
    r.ik(B['thigh' + S], B['shin' + S], B['foot' + S], x + FV[0], y + base + hs + FV[1], z + FV[2], hx, .15, hz, 1, FQ, weight);
    const t = B['toes' + S]; qzxy(TQ, 0, -Math.min(toeBend, .9) * 57.3, 0, 0); if (weight >= 1) r.local.set(TQ, t * 4); r.fk(B['thigh' + S]);
  }
}
const FQ = new Float32Array(4), FV = new Float32Array(3), TQ = new Float32Array(4);
