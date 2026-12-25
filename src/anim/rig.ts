// Skeleton, forward kinematics and two-bone IK. All rotations are authored relative to a canonical
// pose: standing upright, arms and legs hanging straight down, facing +Z, +X = athlete's left.
export const BONES = ['pelvis','spine1','spine2','chest','neck','head','jaw',
  'clavL','uarmL','farmL','handL','fingAL','fingBL','thighL','shinL','footL','toesL',
  'clavR','uarmR','farmR','handR','fingAR','fingBR','thighR','shinR','footR','toesR'] as const;
export const NB = BONES.length;
export const B: Record<string, number> = Object.fromEntries(BONES.map((b, i) => [b, i]));

export type Q = Float32Array | number[];
export const qmul = (o: Q, oi: number, a: Q, ai: number, b: Q, bi: number) => {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
export const qrot = (o: Q, oi: number, q: Q, qi: number, x: number, y: number, z: number) => {
  const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty; o[oi + 1] = y + qw * ty + qz * tx - qx * tz; o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
};
export const qslerp = (o: Q, oi: number, a: Q, ai: number, b: Q, bi: number, t: number) => { // nlerp is enough at our step sizes
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -t : t, u = 1 - t;
  let x = a[ai] * u + b[bi] * s, y = a[ai + 1] * u + b[bi + 1] * s, z = a[ai + 2] * u + b[bi + 2] * s, w = a[ai + 3] * u + b[bi + 3] * s;
  const l = 1 / (Math.hypot(x, y, z, w) || 1); o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l;
};
const D = Math.PI / 180;
const T = new Float32Array(16);
/** rotZ(z) * rotX(x) * rotY(y), degrees */
export const qzxy = (o: Q, oi: number, x: number, y: number, z: number) => {
  const sx = Math.sin(x * D / 2), cx = Math.cos(x * D / 2), sy = Math.sin(y * D / 2), cy = Math.cos(y * D / 2), sz = Math.sin(z * D / 2), cz = Math.cos(z * D / 2);
  T[0] = 0; T[1] = 0; T[2] = sz; T[3] = cz; T[4] = sx; T[5] = 0; T[6] = 0; T[7] = cx; qmul(T, 8, T, 0, T, 4);
  T[4] = 0; T[5] = sy; T[6] = 0; T[7] = cy; qmul(o, oi, T, 8, T, 4);
};
/** rotY(y) * rotX(x) * rotZ(z), degrees */
export const qyxz = (o: Q, oi: number, x: number, y: number, z: number) => {
  const sx = Math.sin(x * D / 2), cx = Math.cos(x * D / 2), sy = Math.sin(y * D / 2), cy = Math.cos(y * D / 2), sz = Math.sin(z * D / 2), cz = Math.cos(z * D / 2);
  T[0] = 0; T[1] = sy; T[2] = 0; T[3] = cy; T[4] = sx; T[5] = 0; T[6] = 0; T[7] = cx; qmul(T, 8, T, 0, T, 4);
  T[4] = 0; T[5] = 0; T[6] = sz; T[7] = cz; qmul(o, oi, T, 8, T, 4);
};

export interface SkelData { parent: number[]; joints: number[][]; fix: Float32Array; off: Float32Array; thigh: number; shin: number; hipY: number; ballOff: [number, number]; }

export function prepareSkeleton(parent: number[], J: number[][]): SkelData {
  const fix = new Float32Array(NB * 4), off = new Float32Array(NB * 3);
  for (let i = 0; i < NB; i++) fix[i * 4 + 3] = 1;
  const align = (b: number, child: number, parentFixed: number) => { // minimal rotation taking the bind limb direction to straight down
    const d = [0, 1, 2].map(k => J[child][k] - J[b][k]); const r = [0, 0, 0]; qrot(r, 0, fix, parentFixed * 4, d[0], d[1], d[2]);
    const l = Math.hypot(r[0], r[1], r[2]); const x = r[0] / l, y = r[1] / l, z = r[2] / l;
    // from (x,y,z) to (0,-1,0): axis = v x t = (y*0 - z*-1, ..)
    const q = [z, 0, -x, 1 - y]; const m = Math.hypot(q[0], q[1], q[2], q[3]); for (let k = 0; k < 4; k++) q[k] /= m;
    qmul(fix, b * 4, q, 0, Array.from(fix.subarray(parentFixed * 4, parentFixed * 4 + 4)), 0);
  };
  for (const s of ['L', 'R']) {
    align(B['uarm' + s], B['farm' + s], B.chest); align(B['farm' + s], B['hand' + s], B['uarm' + s]);
    for (const b of ['hand', 'fingA', 'fingB']) fix.copyWithin(B[b + s] * 4, B['farm' + s] * 4, B['farm' + s] * 4 + 4);
    align(B['thigh' + s], B['shin' + s], B.pelvis); align(B['shin' + s], B['foot' + s], B['thigh' + s]);
  }
  for (let i = 1; i < NB; i++) { const p = parent[i]; qrot(off, i * 3, fix, p * 4, J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]); }
  const L = (a: number, b: number) => Math.hypot(...[0, 1, 2].map(k => J[a][k] - J[b][k]));
  const thigh = L(B.thighL, B.shinL), shin = L(B.shinL, B.footL);
  const hipDrop = J[B.pelvis][1] - J[B.thighL][1];
  return { parent, joints: J, fix, off, thigh, shin, hipY: thigh + shin + J[B.footL][1] + hipDrop, ballOff: [J[B.footL][1] - J[B.toesL][1], J[B.footL][2] - J[B.toesL][2]] };
}

export class Rig {
  local = new Float32Array(NB * 4);     // authored local rotations
  wq = new Float32Array(NB * 4);        // world rotations
  wp = new Float32Array(NB * 3);        // world joint positions
  root = new Float32Array(3);           // pelvis world position (already includes scale)
  constructor(public sk: SkelData, public scale = 1) { this.reset(); }
  reset() { this.local.fill(0); for (let i = 0; i < NB; i++) this.local[i * 4 + 3] = 1; }
  fk(from = 0) {
    const { parent, off } = this.sk, { wq, wp, local, scale } = this;
    for (let i = from; i < NB; i++) {
      const p = parent[i];
      if (p < 0) { wq.set(local.subarray(0, 4)); wp.set(this.root); continue; }
      qmul(wq, i * 4, wq, p * 4, local, i * 4);
      qrot(wp, i * 3, wq, p * 4, off[i * 3] * scale, off[i * 3 + 1] * scale, off[i * 3 + 2] * scale);
      wp[i * 3] += wp[p * 3]; wp[i * 3 + 1] += wp[p * 3 + 1]; wp[i * 3 + 2] += wp[p * 3 + 2];
    }
  }
  /** Solve a limb so its end joint reaches (x,y,z); the middle joint bends toward the hint (knees: forward, elbows: backward). */
  ik(up: number, mid: number, end: number, x: number, y: number, z: number, hx: number, hy: number, hz: number, sign: 1 | -1, endRot?: Q, weight = 1) {
    const { wp, wq, local, scale, sk } = this; const par = sk.parent[up];
    const ox = wp[up * 3], oy = wp[up * 3 + 1], oz = wp[up * 3 + 2];
    const la = Math.hypot(sk.off[mid * 3], sk.off[mid * 3 + 1], sk.off[mid * 3 + 2]) * scale, lb = Math.hypot(sk.off[end * 3], sk.off[end * 3 + 1], sk.off[end * 3 + 2]) * scale;
    let dx = x - ox, dy = y - oy, dz = z - oz, d = Math.hypot(dx, dy, dz) || 1e-5; const dm = Math.min(d, (la + lb) * .9985); const dn = Math.max(dm, Math.abs(la - lb) + .02);
    dx /= d; dy /= d; dz /= d;
    const ca = Math.max(-1, Math.min(1, (la * la + dn * dn - lb * lb) / (2 * la * dn))), sa = Math.sqrt(1 - ca * ca);
    let k = hx * dx + hy * dy + hz * dz; hx -= dx * k; hy -= dy * k; hz -= dz * k; let hl = Math.hypot(hx, hy, hz);
    if (hl < 1e-4) { hx = 0; hy = 1; hz = 0; k = dy; hx -= dx * k; hy -= dy * k; hz -= dz * k; hl = Math.hypot(hx, hy, hz) || 1; }
    hx /= hl; hy /= hl; hz /= hl;
    const ax = dx * ca + hx * sa, ay = dy * ca + hy * sa, az = dz * ca + hz * sa;                 // upper direction
    const kx = ox + ax * la, ky = oy + ay * la, kz = oz + az * la;
    let bx = ox + dx * dn - kx, by = oy + dy * dn - ky, bz = oz + dz * dn - kz; const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const setW = (b: number, vx: number, vy: number, vz: number, parent: number) => { // -Y along v, +Z*sign toward the hint
      const yx = -vx, yy = -vy, yz = -vz; let fx = hx * sign, fy = hy * sign, fz = hz * sign; const c = fx * yx + fy * yy + fz * yz; fx -= yx * c; fy -= yy * c; fz -= yz * c; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      const xx = yy * fz - yz * fy, xy = yz * fx - yx * fz, xz = yx * fy - yy * fx;
      m2q(TM, xx, xy, xz, yx, yy, yz, fx, fy, fz);
      TQ[0] = -wq[parent * 4]; TQ[1] = -wq[parent * 4 + 1]; TQ[2] = -wq[parent * 4 + 2]; TQ[3] = wq[parent * 4 + 3];
      qmul(TL, 0, TQ, 0, TM, 0);
      if (weight < 1) qslerp(local, b * 4, local, b * 4, TL, 0, weight); else local.set(TL, b * 4);
      qmul(wq, b * 4, wq, parent * 4, local, b * 4);
    };
    setW(up, ax, ay, az, par); this.place(mid); setW(mid, bx, by, bz, up); this.place(end);
    if (endRot) { TQ[0] = -wq[mid * 4]; TQ[1] = -wq[mid * 4 + 1]; TQ[2] = -wq[mid * 4 + 2]; TQ[3] = wq[mid * 4 + 3]; qmul(TL, 0, TQ, 0, endRot, 0); if (weight < 1) qslerp(local, end * 4, local, end * 4, TL, 0, weight); else local.set(TL, end * 4); }
    qmul(wq, end * 4, wq, mid * 4, local, end * 4);
  }
  place(i: number) { const p = this.sk.parent[i], { wp, wq, scale } = this, o = this.sk.off; qrot(wp, i * 3, wq, p * 4, o[i * 3] * scale, o[i * 3 + 1] * scale, o[i * 3 + 2] * scale); wp[i * 3] += wp[p * 3]; wp[i * 3 + 1] += wp[p * 3 + 1]; wp[i * 3 + 2] += wp[p * 3 + 2]; }
  /** lowest point of the body, used to keep authored full-body clips in contact with the ground */
  lowest() { let m = 9; for (let k = 0; k < CONTACT.length; k += 2) { const y = this.wp[CONTACT[k] * 3 + 1] - CONTACT[k + 1] * this.scale; if (y < m) m = y; } return m; }
  /** write 3x4 skin matrices (rows) for this rig */
  write(out: Float32Array, o: number) {
    const { fix, joints } = this.sk, { wq, wp, scale: s } = this;
    for (let i = 0; i < NB; i++) {
      qmul(TQ, 0, wq, i * 4, fix, i * 4); const x = TQ[0], y = TQ[1], z = TQ[2], w = TQ[3], j = joints[i];
      const m00 = (1 - 2 * (y * y + z * z)) * s, m01 = 2 * (x * y - z * w) * s, m02 = 2 * (x * z + y * w) * s, m10 = 2 * (x * y + z * w) * s, m11 = (1 - 2 * (x * x + z * z)) * s, m12 = 2 * (y * z - x * w) * s,
        m20 = 2 * (x * z - y * w) * s, m21 = 2 * (y * z + x * w) * s, m22 = (1 - 2 * (x * x + y * y)) * s;
      out[o++] = m00; out[o++] = m01; out[o++] = m02; out[o++] = wp[i * 3] - (m00 * j[0] + m01 * j[1] + m02 * j[2]);
      out[o++] = m10; out[o++] = m11; out[o++] = m12; out[o++] = wp[i * 3 + 1] - (m10 * j[0] + m11 * j[1] + m12 * j[2]);
      out[o++] = m20; out[o++] = m21; out[o++] = m22; out[o++] = wp[i * 3 + 2] - (m20 * j[0] + m21 * j[1] + m22 * j[2]);
    }
  }
}
const CONTACT = [B.pelvis, .115, B.chest, .12, B.head, .06, B.shinL, .055, B.shinR, .055, B.footL, .072, B.footR, .072, B.toesL, .024, B.toesR, .024, B.handL, .03, B.handR, .03, B.farmL, .045, B.farmR, .045, B.uarmL, .06, B.uarmR, .06];
const TM = new Float32Array(4), TQ = new Float32Array(4), TL = new Float32Array(4);
export const m2q = (o: Q, xx: number, xy: number, xz: number, yx: number, yy: number, yz: number, zx: number, zy: number, zz: number) => { // columns x,y,z
  const t = xx + yy + zz; let s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; o[3] = s / 4; o[0] = (yz - zy) / s; o[1] = (zx - xz) / s; o[2] = (xy - yx) / s; }
  else if (xx > yy && xx > zz) { s = Math.sqrt(1 + xx - yy - zz) * 2; o[3] = (yz - zy) / s; o[0] = s / 4; o[1] = (yx + xy) / s; o[2] = (zx + xz) / s; }
  else if (yy > zz) { s = Math.sqrt(1 + yy - xx - zz) * 2; o[3] = (zx - xz) / s; o[0] = (yx + xy) / s; o[1] = s / 4; o[2] = (zy + yz) / s; }
  else { s = Math.sqrt(1 + zz - xx - yy) * 2; o[3] = (xy - yx) / s; o[0] = (zx + xz) / s; o[1] = (zy + yz) / s; o[2] = s / 4; }
};
