import type { Input } from '../sim/types';
/** Device state in screen space: x right, y up. */
export interface Pad { x: number; y: number; sprint: boolean; pass: boolean; through: boolean; shoot: boolean; cross: boolean; skill: boolean }
export const emptyPad = (): Pad => ({ x: 0, y: 0, sprint: false, pass: false, through: false, shoot: false, cross: false, skill: false });
export type Source = 'solo' | 'keysA' | 'keysB' | 'gamepad0' | 'gamepad1' | 'phone' | 'none';
export const KEYS_A: Record<string, string> = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'cross', ShiftLeft: 'sprint', KeyU: 'skill', Space: 'pass' };
export const KEYS_B: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Numpad1: 'pass', Numpad2: 'shoot', Numpad3: 'through', Numpad5: 'cross', Numpad0: 'sprint', Numpad4: 'skill' };
export class InputHub {
  down = new Set<string>(); phone: [Pad, Pad] = [emptyPad(), emptyPad()]; source: [Source, Source] = ['solo', 'none']; anyPress = 0; onPause: () => void = () => { }; onKey: (code: string) => boolean = () => false; lastDevice: 'keys' | 'gamepad' = 'keys'; private gpStart = false;
  constructor() {
    addEventListener('keydown', e => { if (e.repeat) { if (this.down.has(e.code)) e.preventDefault(); return; } const tag = (e.target as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'SELECT') return; if (this.onKey(e.code)) { e.preventDefault(); return; } this.down.add(e.code); this.lastDevice = 'keys'; if (/^(Arrow|Space|Numpad)/.test(e.code) && document.body.classList.contains('playing')) e.preventDefault(); if (e.code === 'Escape' || e.code === 'KeyP') this.onPause(); else if (['Space', 'Enter', 'KeyJ', 'KeyK'].includes(e.code)) this.anyPress++; });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.down.clear(); });
  }
  private keys(map: Record<string, string>, p: Pad) { for (const c in map) if (this.down.has(c)) { const a = map[c]; if (a === 'up') p.y += 1; else if (a === 'down') p.y -= 1; else if (a === 'left') p.x -= 1; else if (a === 'right') p.x += 1; else (p as any)[a] = true; } }
  private gp(i: number, p: Pad) { const g = [...(navigator.getGamepads?.() ?? [])].filter(Boolean)[i]; if (!g) return; let x = g.axes[0] ?? 0, y = -(g.axes[1] ?? 0); const m = Math.hypot(x, y); if (m < .18) x = y = 0; const b = (k: number) => !!g.buttons[k]?.pressed; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; if (m > .3 || g.buttons.some(q => q.pressed)) this.lastDevice = 'gamepad'; p.x += x; p.y += y; p.pass ||= b(0); p.shoot ||= b(1); p.cross ||= b(2); p.through ||= b(3); p.sprint ||= b(7) || b(5); p.skill ||= b(6) || b(4); const st = b(9); if (st && !this.gpStart) this.onPause(); if (i === 0) this.gpStart = st; }
  read(slot: 0 | 1): Pad { const p = emptyPad(), s = this.source[slot]; if (s === 'phone') return { ...this.phone[slot] }; if (s === 'solo') { this.keys(KEYS_A, p); this.keys(KEYS_B, p); this.gp(0, p); } else if (s === 'keysA') this.keys(KEYS_A, p); else if (s === 'keysB') this.keys(KEYS_B, p); else if (s === 'gamepad0') this.gp(0, p); else if (s === 'gamepad1') this.gp(1, p); const m = Math.hypot(p.x, p.y); if (m > 1) { p.x /= m; p.y /= m; } return p; }
  /** convert to pitch axes for a camera whose ground heading is `yaw` (0 = looking toward -Z, as the gantry does) */
  static world(p: Pad, yaw: number): Input { const c = Math.cos(yaw), s = Math.sin(yaw); return { mx: p.x * c + p.y * s, mz: p.x * s - p.y * c, sprint: p.sprint, pass: p.pass, through: p.through, shoot: p.shoot, cross: p.cross, skill: p.skill }; }
}
