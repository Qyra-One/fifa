import { clamp, lerp } from '../sim/match';
export interface Shot3 { p: [number, number, number]; at: [number, number, number]; fov: number; ap?: number; focus?: number; sr?: number }
export type CamMode = 'Broadcast' | 'Tactical' | 'Close' | 'Touchline';
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Gantry camera: leads the ball, breathes with the play, and never whips. */
export class BroadcastCam {
  mode: CamMode = 'Broadcast'; height = 1; zoom = 1; x = 0; z = 0; w = 52; vx = 0; vz = 0; cx = 0; fresh = true;
  update(dt: number, b: { x: number; y: number; z: number; vx: number; vz: number }, extra: { x: number; z: number }[], aspect: number, dead: boolean): Shot3 {
    const lead = dead ? 0 : .55; let tx = b.x + clamp(b.vx * lead, -9, 9), tz = b.z + clamp(b.vz * lead * .5, -4, 4); tx = clamp(tx, -44, 44); tz = clamp(tz, -24, 24); if (this.fresh) { this.x = tx; this.z = tz; this.cx = tx; this.fresh = false; } this.x = damp(this.x, tx, 2.6, dt); this.z = damp(this.z, tz, 2.0, dt); const M = this.mode; if (M === 'Broadcast') return this.gantry(dt, tx, tz, Math.hypot(b.vx, b.vz), b.y, extra, aspect); const sp = Math.hypot(b.vx, b.vz); let W = (M === 'Tactical' ? 72 : M === 'Close' ? 30 : M === 'Touchline' ? 32 : 30) + clamp((sp - 11) * .45, 0, 8) + clamp(b.y * .7, 0, 6) - (Math.abs(b.x) > 32 ? 4 : 0); W /= this.zoom; for (const e of extra) { const d = Math.abs(e.x - this.x) * 2 + 8; if (d > W) W = Math.min(W * 1.18, d); } this.w = damp(this.w, W, 1.1, dt);
    const H = (M === 'Tactical' ? 34 : M === 'Close' ? 15 : M === 'Touchline' ? 7.5 : 17) * this.height, Z = M === 'Touchline' ? 47 : M === 'Tactical' ? 60 : M === 'Close' ? 52 : 59; this.cx = damp(this.cx, this.x * (M === 'Close' ? .8 : M === 'Touchline' ? .9 : .64), 2.6, dt); const px = this.cx, dz = Z - this.z, dx = px - this.x, D = Math.hypot(dx, dz, H); const fov = 2 * Math.atan(this.w / 2 / D / aspect) * 57.2958; return { p: [px, H, Z], at: [this.x, .6, this.z * .82 - (M === 'Tactical' ? 0 : 1.2)], fov: clamp(fov, 6, 55), ap: 0, sr: clamp(this.w * .66, 24, 58) };
  }
  /** the main match camera: rides level with the ball instead of swivelling after it, 17.5 m up and 45 m back, about 34 m of pitch across the middle of the picture */
  private gantry(dt: number, tx: number, tz: number, sp: number, by: number, extra: { x: number; z: number }[], aspect: number): Shot3 {
    let W = 34 + clamp((sp - 15) * .3, 0, 4) + clamp(by * .5, 0, 4); W /= this.zoom; for (const e of extra) { const d = Math.abs(e.x - this.x) * 2 + 7; if (d > W) W = Math.min(W * 1.12, d); } this.w = damp(this.w, W, 1.1, dt);
    const ax = clamp(this.x, -41, 41), az = clamp(this.z * .72 + 2.2, -4.5, 14), back = 45, H = 17.5 * this.height; this.cx = damp(this.cx, ax * .965, 6, dt); void tx; void tz; const D = Math.hypot(back, H, this.cx - ax);
    return { p: [this.cx, H, az + back], at: [ax, 0, az], fov: clamp(2 * Math.atan(this.w / 2 / D / aspect) * 57.2958, 6, 40), ap: 0, sr: clamp(this.w * .72, 26, 58) };
  }
}
/** slow organic drift so locked-off shots feel operated */
export function handheld(t: number, k: number): [number, number, number] { return [Math.sin(t * .9 + 1) * .6 + Math.sin(t * 2.3) * .3, Math.sin(t * 1.1) * .5 + Math.sin(t * 2.9 + 2) * .25, Math.sin(t * .7 + 4) * .4].map(v => v * k) as [number, number, number]; }
export const ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const mix3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
