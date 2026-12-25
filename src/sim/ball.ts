// Independent football body: gravity, quadratic drag, Magnus lift, spin-coupled bounce, rolling resistance, frame + net.
export const PITCH = { hx: 52.5, hz: 34, goalHalf: 3.66, goalH: 2.44, post: .06, r: .11, boxX: 16.5, boxZ: 20.16, sixX: 5.5, sixZ: 9.16, spot: 11, netDepth: 2.1 };
const G = 9.81, R = PITCH.r, H = 1 / 120;
export interface BallState { x: number; y: number; z: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number }
export class Ball implements BallState {
  x = 0; y = R; z = 0; vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0; inNet = 0; hitFrame = 0; /** where the ball is pressing on a net, and how far it has pushed it (metres, as a vector) */ netHit: [number, number, number, number, number, number] | null = null; bounced = 0; held = false; wet = 0;
  set(x: number, z: number, y = R) { this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.inNet = 0; }
  copy(b: BallState) { this.x = b.x; this.y = b.y; this.z = b.z; this.vx = b.vx; this.vy = b.vy; this.vz = b.vz; this.wx = b.wx; this.wy = b.wy; this.wz = b.wz; return this; }
  get speed() { return Math.hypot(this.vx, this.vy, this.vz); }
  /** velocity and spin as the last step left them: a foot that has changed the pace since then also sets the ball rolling that way */
  private seen = [0, 0, 0, 0]; /** set by a proper kick, which brings its own spin */ struck = false;
  step(dt: number, frame = true) { const s = this.seen; if (!this.struck && this.y < R + .06 && this.vy < 1.2 && this.wx === s[2] && this.wz === s[3] && Math.hypot(this.vx - s[0], this.vz - s[1]) > .15) { this.wx = this.vz / R; this.wz = -this.vx / R; }
    const n = Math.max(1, Math.round(dt / H)); this.hitFrame = 0; this.bounced = 0; this.netHit = null; for (let i = 0; i < n; i++) this.sub(dt / n, frame); s[0] = this.vx; s[1] = this.vz; s[2] = this.wx; s[3] = this.wz; this.struck = false; }
  private sub(h: number, frame: boolean) {
    const px = this.x, py = this.y, pz = this.z; const v = Math.hypot(this.vx, this.vy, this.vz);
    const air = this.y > R + .015 || this.vy > .3;
    const cd = v > 14 ? .23 : v < 9 ? .46 : .46 - (v - 9) / 5 * .23, k = .0541 * cd * v; // drag crisis: a struck ball flies truer than a floated one
    let ax = -k * this.vx, ay = -k * this.vy, az = -k * this.vz;
    const S = .0049; ax += S * (this.wy * this.vz - this.wz * this.vy); ay += S * (this.wz * this.vx - this.wx * this.vz); az += S * (this.wx * this.vy - this.wy * this.vx);
    if (air) ay -= G;
    else { // on the grass: a struck ball skids until its spin catches up, then rolls and slows gently
      const sx = this.vx + this.wz * R, sz = this.vz - this.wx * R, sl = Math.hypot(sx, sz); if (sl > .05) { const j = Math.min(.30 * G * h, sl * .4); this.vx -= sx / sl * j; this.vz -= sz / sl * j; this.wz -= sx / sl * j * 1.5 / R; this.wx += sz / sl * j * 1.5 / R; }
      const s = Math.hypot(this.vx, this.vz); if (s > 1e-4) { const d = Math.min(s, (.70 + .05 * s) * h) / s; this.vx -= this.vx * d; this.vz -= this.vz * d; this.wx -= this.wx * d; this.wz -= this.wz * d; } else { this.vx = this.vz = 0; } this.wy *= 1 - h * 1.2; ay = 0; this.vy = 0; this.y = R; ax *= .55; az *= .55;
    }
    this.vx += ax * h; this.vy += ay * h; this.vz += az * h; const sd = 1 - h * .16; this.wx *= sd; this.wy *= sd; this.wz *= sd;
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h;
    if (this.y < R) { // bounce: contact point slip couples spin and translation
      this.y = R; if (this.vy < -.45) { const e = Math.max(.42, .68 - .012 * -this.vy), jn = (1 + e) * -this.vy; this.bounced = Math.max(this.bounced, -this.vy); this.vy = -this.vy * e; const sx = this.vx + this.wz * R, sz = this.vz - this.wx * R, sl = Math.hypot(sx, sz);
          if (sl > 1e-3) { const j = Math.min(.42 * jn, sl * .29); this.vx -= sx / sl * j; this.vz -= sz / sl * j; this.wz -= sx / sl * j * 1.5 / R; this.wx += sz / sl * j * 1.5 / R; } if (this.vy < .45) this.vy = 0; }
      else this.vy = 0; }
    if (frame && Math.abs(this.x) > 50) this.goalFrame(px, py, pz);
  }
  private goalFrame(px: number, _py: number, pz: number) {
    const s = Math.sign(this.x), gx = s * PITCH.hx, rr = R + PITCH.post;
    for (const zz of [-PITCH.goalHalf - .06, PITCH.goalHalf + .06]) if (this.y < PITCH.goalH + .1) { const dx = this.x - gx, dz = this.z - zz, d = Math.hypot(dx, dz); if (d < rr && d > 1e-5) this.reflect(dx / d, 0, dz / d, rr - d); }
    if (Math.abs(this.z) < PITCH.goalHalf + .06) { const dx = this.x - gx, dy = this.y - (PITCH.goalH + .06), d = Math.hypot(dx, dy); if (d < rr && d > 1e-5) this.reflect(dx / d, dy / d, 0, rr - d); }
    // net: thin, elastic, heavily damped. The panel bulges before it stops the ball.
    const inside = (x: number, z: number) => x * s > PITCH.hx && Math.abs(z) < PITCH.goalHalf; const dep = (this.x - gx) * s;
    if (dep > .05 && dep < 3.2) {
      const back = PITCH.netDepth - .55 * Math.min(1, this.y / PITCH.goalH);
      if (inside(px, pz) && this.y < PITCH.goalH + .6 || this.inNet) { this.inNet = 1; // the net gives like a loose spring, takes the pace off, and lets the ball drop
        const give = (o: number, v: number, k: number) => -(k * o + (v > 0 ? 15 : 46) * v) * H; let ox = 0, oy = 0, oz = 0;
        const a = dep - (back - R); if (a > 0) { ox = s * a; this.vx += s * give(a, this.vx * s, 720); }
        const c = Math.abs(this.z) - (PITCH.goalHalf - R), q = Math.sign(this.z); if (c > 0) { oz = q * c; this.vz += q * give(c, this.vz * q, 900); }
        const e = this.y - (PITCH.goalH - R - .05 * dep); if (e > 0) { oy = e; this.vy += give(e, this.vy, 800); }
        if (ox || oy || oz) { const f = 1 - 5 * H; if (!ox) this.vx *= f; if (!oy) this.vy *= f; if (!oz) this.vz *= f; this.wx *= f; this.wy *= f; this.wz *= f; this.netHit = [this.x, this.y, this.z, ox, oy, oz]; }
      } else if (!inside(px, pz)) { // outside of the net
        if (Math.abs(this.z) < PITCH.goalHalf + .11 && dep < back + .11 && this.y < PITCH.goalH) { if (Math.abs(pz) >= PITCH.goalHalf) { this.z = Math.sign(pz) * (PITCH.goalHalf + .12); this.vz *= -.15; this.vx *= .6; } else if ((px - gx) * s >= back) { this.x = gx + s * (back + .12); this.vx *= -.15; this.vz *= .6; } this.netHit = [this.x, this.y, this.z, Math.abs(pz) >= PITCH.goalHalf ? 0 : -s * .12, 0, Math.abs(pz) >= PITCH.goalHalf ? -Math.sign(pz) * .12 : 0]; }
        if (dep < back && Math.abs(this.z) < PITCH.goalHalf && this.y > PITCH.goalH && this.y < PITCH.goalH + .2 && this.vy < 0) { this.vy *= -.25; this.vx *= .7; this.y = PITCH.goalH + .2; this.netHit = [this.x, this.y, this.z, 0, -.12, 0]; }
      }
    }
  }
  private reflect(nx: number, ny: number, nz: number, pen: number) { const vn = this.vx * nx + this.vy * ny + this.vz * nz; this.x += nx * pen; this.y += ny * pen; this.z += nz * pen; if (vn < 0) { const j = -1.62 * vn; this.vx += nx * j; this.vy += ny * j; this.vz += nz * j; this.hitFrame = Math.max(this.hitFrame, -vn); this.wx *= .5; this.wy *= .5; this.wz *= .5; } }
}
const probe = new Ball();
/** ground speed needed at contact so the ball still travels at `arrive` m/s after `dist` metres */
export function groundSpeed(dist: number, arrive: number) { let lo = arrive, hi = 34; for (let i = 0; i < 9; i++) { const v = (lo + hi) / 2; probe.set(0, 0); probe.vx = v; probe.wz = -v * ROLL / R; let n = 0; while (probe.x < dist && probe.vx > .3 && n++ < 400) probe.step(1 / 60, false); if (probe.x >= dist && probe.vx >= arrive) hi = v; else lo = v; } return hi; }
/** share of rolling spin a passed ball leaves the boot with */
export const ROLL = .72;
/** time for a ground ball to cover dist when struck at v0 */
export function groundTime(dist: number, v0: number) { let v = v0, t = 0, s = 0; while (s < dist && v > .4 && t < 8) { const h = .05; v -= (.70 + .05 * v + .0085 * v * v) * h; s += v * h; t += h; } return s < dist ? 99 : t; }
/** speed for a lofted ball at elevation `el` (rad) to land on a point `dist` away at height `hy` */
export function loftSpeed(dist: number, el: number, hy = .3, back = 0): { v: number; t: number } { let lo = 4, hi = 42, t = 1; for (let i = 0; i < 11; i++) { const v = (lo + hi) / 2; probe.set(0, 0, .15); probe.vx = v * Math.cos(el); probe.vy = v * Math.sin(el); probe.wz = back; t = 0; let ok = false; while (t < 6) { probe.step(1 / 60, false); t += 1 / 60; if (probe.x >= dist) { ok = probe.y >= hy; break; } if (probe.vy < 0 && probe.y <= hy) { ok = false; break; } } if (ok) hi = v; else lo = v; } return { v: hi, t }; }
/** initial velocity direction so that a ball struck at `speed` with given spin crosses the target point */
export function solveShot(x: number, y: number, z: number, tx: number, ty: number, tz: number, speed: number, spinY: number, top: number) {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz); let yaw = Math.atan2(dz, dx), el = Math.atan2(ty - y, d) + 9.81 * d / (2 * speed * speed) * 1.05; el = Math.min(el, .9);
  for (let i = 0; i < 6; i++) { launch(probe, x, y, z, yaw, el, speed, spinY, top); let t = 0, ex = 0, ey = 0; while (t < 4) { probe.step(1 / 60, false); t += 1 / 60; const a = (probe.x - x) * dx / d + (probe.z - z) * dz / d; if (a >= d) { ex = -(probe.x - x) * dz / d + (probe.z - z) * dx / d; ey = probe.y - ty; break; } } if (t >= 4) { el += .12; continue; } yaw -= ex / d * .95; el -= ey / d * .9; }
  return { yaw, el };
}
export function launch(b: Ball, x: number, y: number, z: number, yaw: number, el: number, v: number, spinY: number, top: number) { b.struck = true; const c = Math.cos(yaw), s = Math.sin(yaw); b.x = x; b.y = Math.max(R, y); b.z = z; b.vx = v * Math.cos(el) * c; b.vz = v * Math.cos(el) * s; b.vy = v * Math.sin(el); b.wy = spinY; b.wx = top * s; b.wz = -top * c; b.inNet = 0; }
