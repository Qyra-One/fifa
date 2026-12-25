import type { Locomotion } from './locomotion';
// A kick, built around the real ball: the standing foot is planted beside it and stays there, the other leg winds up,
// meets the ball at the moment the simulation strikes it, follows through and lands as the first step of the run that follows.
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const turn = (a: number, b: number, t: number) => { let d = b - a; d -= Math.round(d / 6.283185) * 6.283185; return a + d * t; };
/** one foot: ball-of-foot position, yaw and pitch (radians, + = heel up) */
export interface Foot { x: number; y: number; z: number; yaw: number; pitch: number }
const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
export interface SwingOpt { right: boolean; ux: number; uz: number; /** 0 = tap, 1 = full shot */ amp: number; /** struck with the inside of the foot */ inside: boolean; /** seconds until contact */ tc: number; /** receiving: a foot is held out to meet the ball and gives with it */ trap?: boolean; /** a standing tackle: the same reach, but a long low stride that jabs through the ball */ poke?: boolean }
export class Swing {
  on = false; t = 0; tc = .2; right = true; ux = 0; uz = 1; amp = .5; inside = true; trap = false; poke = false; bx = 0; by = .11; bz = 0; hit = false; hop = 0;
  private s0 = foot(); private k0 = foot(); private rel = -1; private r0 = foot(); private c = foot(); private f0 = foot(); readonly out: [Foot, Foot] = [foot(), foot()];
  start(L: Locomotion, o: SwingOpt, bx: number, by: number, bz: number) {
    this.on = true; this.t = 0; this.hit = false; this.rel = -1; this.hop = 0; this.trap = this.poke = false; Object.assign(this, o); this.tc = Math.max(.08, o.tc); this.ball(bx, by, bz);
    const s = o.right ? 0 : 1, k = 1 - s; const get = (f: Foot, i: number) => { f.x = L.out[i].x; f.y = L.out[i].y; f.z = L.out[i].z; f.yaw = L.out[i].yaw; f.pitch = L.out[i].pitch; }; get(this.s0, s); get(this.k0, k);
  }
  /** where the ball will be at contact; ignored once it has been struck */
  ball(x: number, y: number, z: number) { if (!this.hit) { this.bx = x; this.by = y; this.bz = z; } }
  private get follow() { return .13 + .07 * this.amp; }
  private get land() { return .17; }
  get end() { return this.tc + this.follow + this.land; }
  /** returns false when the kick is over and the run takes the feet back */
  step(dt: number, x: number, z: number, vx: number, vz: number, scale: number): boolean {
    this.t += dt; const { t, tc, amp, ux, uz } = this, m = this.right ? 1 : -1, lx = uz * m, lz = -ux * m, dir = Math.atan2(ux, uz); // l = towards the standing foot
    const S = this.out[this.right ? 0 : 1], K = this.out[this.right ? 1 : 0], v = Math.hypot(vx, vz), hx = v > .5 ? vx / v : ux, hz = v > .5 ? vz / v : uz; if (t >= tc) this.hit = true;
    // --- standing foot: step to the ball, hold, then peel off as the body runs over it
    const beh = this.poke ? .74 : this.trap ? .44 : .08, px = this.bx + lx * (this.trap ? .17 : .25) * scale - ux * beh, pz = this.bz + lz * (this.trap ? .17 : .25) * scale - uz * beh, tp = tc * (this.trap ? .92 : .58);
    if (this.rel < 0) {
      const q = smooth(t / tp), far = Math.hypot(px - this.s0.x, pz - this.s0.z); S.x = lerp(this.s0.x, px, q); S.z = lerp(this.s0.z, pz, q); S.y = this.s0.y * (1 - q) + Math.min(.16, far * .16) * Math.sin(Math.PI * clamp(t / tp, 0, 1)); S.yaw = turn(this.s0.yaw, dir, q);
      const over = (x - S.x) * hx + (z - S.z) * hz; S.pitch = lerp(this.s0.pitch, 0, q) + (t > tp ? .75 * smooth((over - .05) / .42) : 0);
      if (t > tc + .03 && (over > .40 * scale || Math.hypot(x - S.x, z - S.z) > .62 * scale)) { this.rel = t; Object.assign(this.r0, S); }
    } else { const q = smooth((t - this.rel) / .16); S.x = lerp(this.r0.x, x - hx * .36 + lx * .07, q); S.z = lerp(this.r0.z, z - hz * .36 + lz * .07, q); S.y = lerp(this.r0.y, .2, q); S.pitch = lerp(this.r0.pitch, 1.05, q); S.yaw = turn(this.r0.yaw, Math.atan2(hx, hz), q); }
    // --- striking foot
    const ax = x - ux * (.26 + .34 * amp) * scale - lx * .13, az = z - uz * (.26 + .34 * amp) * scale - lz * .13, ay = (.16 + .46 * amp) * scale, ta = tc * .52, low = this.by < .3;
    const cYaw = this.inside ? dir - m * 1.05 : dir - m * .22, cPitch = this.inside ? 0 : low ? .55 : .9, cx = this.bx - ux * (this.inside ? .15 : .12), cz = this.bz - uz * (this.inside ? .15 : .12), cy = Math.max(.02, this.by - (this.inside ? .05 : .09));
    if (this.trap) { // no wind-up: the foot goes straight out, turned side on with the toe up, cushions the ball back towards him and comes down
      const gx = this.bx - ux * .16, gz = this.bz - uz * .16, gy = Math.max(.035, this.by - .05); if (t < tc) { const q = smooth(t / tc); K.x = lerp(this.k0.x, gx, q); K.z = lerp(this.k0.z, gz, q); K.y = lerp(this.k0.y, gy, q) + .07 * Math.sin(Math.PI * q); K.yaw = turn(this.k0.yaw, cYaw, q); K.pitch = lerp(this.k0.pitch, -.3, q); this.c = { x: gx, y: gy, z: gz, yaw: cYaw, pitch: -.3 }; }
      else if (t < tc + this.follow) { const e = smooth((t - tc) / this.follow); const g = this.poke ? .16 : -.12; K.x = this.c.x + (vx * .05 + ux * g) * e; K.z = this.c.z + (vz * .05 + uz * g) * e; K.y = lerp(this.c.y, .02, e); K.yaw = this.c.yaw; K.pitch = lerp(-.3, 0, e); this.f0 = { ...K, x: K.x - x, z: K.z - z }; }
      else { const q = (t - tc - this.follow) / this.land, e = smooth(q), a = clamp(v * .11, .02, .5); K.x = x + lerp(this.f0.x, hx * a - lx * .1, e); K.z = z + lerp(this.f0.z, hz * a - lz * .1, e); K.y = this.f0.y * (1 - e) + .05 * Math.sin(Math.PI * clamp(q, 0, 1)); K.yaw = turn(this.f0.yaw, v > .5 ? Math.atan2(hx, hz) : dir, e); K.pitch = 0; }
    } else if (t < ta) { const q = smooth(t / ta); K.x = lerp(this.k0.x, ax, q); K.z = lerp(this.k0.z, az, q); K.y = lerp(this.k0.y, ay, q); K.yaw = turn(this.k0.yaw, dir - m * .25, q); K.pitch = lerp(this.k0.pitch, 1.25, q); }
    else if (t < tc) { const q = (t - ta) / (tc - ta), e = Math.pow(q, 1.55); K.x = lerp(ax, cx, e); K.z = lerp(az, cz, e); K.y = lerp(ay, cy, smooth(q * 1.12)); K.yaw = turn(dir - m * .25, cYaw, smooth(q)); K.pitch = lerp(1.25, cPitch, smooth(q)); this.c = { x: cx, y: cy, z: cz, yaw: cYaw, pitch: cPitch }; }
    else if (t < tc + this.follow) { const q = (t - tc) / this.follow, e = 1 - (1 - q) * (1 - q), far = (.50 + .30 * amp) * scale; K.x = lerp(this.c.x, x + ux * far + lx * .16 * amp, e); K.z = lerp(this.c.z, z + uz * far + lz * .16 * amp, e); K.y = lerp(this.c.y, (.14 + .62 * amp * amp) * scale, e); K.yaw = turn(this.c.yaw, dir, e * .8); K.pitch = lerp(this.c.pitch, this.inside ? -.1 : .35, e); this.f0 = { ...K, x: K.x - x, z: K.z - z }; }
    else { const q = (t - tc - this.follow) / this.land, e = smooth(q), a = clamp(v * .11, .06, .5); K.x = x + lerp(this.f0.x, hx * a - lx * .06, e); K.z = z + lerp(this.f0.z, hz * a - lz * .06, e); K.y = lerp(this.f0.y, 0, Math.pow(clamp(q, 0, 1), 1.4)); K.yaw = turn(this.f0.yaw, Math.atan2(hx, hz), e); K.pitch = lerp(this.f0.pitch, -.08, e); }
    this.hop = this.rel < 0 ? 0 : .055 * amp * Math.sin(Math.PI * clamp((t - this.rel) / Math.max(.05, this.end - this.rel), 0, 1));
    if (this.poke) this.hop = -.13 * Math.sin(Math.PI * clamp(t / this.end, 0, 1));
    if (t >= this.end) { this.on = false; return false; } return true;
  }
}
