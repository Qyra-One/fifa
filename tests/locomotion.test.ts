import { describe, expect, it } from 'vitest'; import { Locomotion } from '../src/anim/locomotion';
const rig = () => ({ scale: 1, sk: { hipY: .95 }, root: new Float32Array(3), local: new Float32Array(400), wp: new Float32Array(300), wq: new Float32Array(400), ik() { }, fk() { } }) as any;
describe('running', () => {
  it('keeps striding after a player is moved to a new spot while already running', () => { for (let s = 0; s < 1; s += .05) { const L = new Locomotion(rig()); (L as any).leg = () => { }; let x = 0, turns = 0, far = 0; for (let i = 0; i < 30; i++) L.update(1 / 60, x, 0, 0, 0, Math.PI / 2); x = 20; L.phase = s; for (let i = 0; i < 120; i++) { x += 6 / 60; const a = L.phase; L.update(1 / 60, x, 0, 6, 0, Math.PI / 2); if (L.phase < a) turns++; for (const k of [0, 1]) far = Math.max(far, Math.hypot(L.fx[k] - x, L.fz[k])); } expect(turns).toBeGreaterThanOrEqual(2); expect(far).toBeLessThan(1.8); } });
});
