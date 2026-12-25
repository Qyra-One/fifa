export type Pos = 'GK' | 'RB' | 'CB' | 'LB' | 'DM' | 'CM' | 'AM' | 'RW' | 'LW' | 'ST';
export interface Attr { acc: number; spd: number; fin: number; pow: number; pas: number; cro: number; ctl: number; dri: number; agi: number; str: number; sta: number; psn: number; awr: number; tac: number; gk: number }
export interface SquadPlayer { id: string; name: string; num: number; pos: Pos; alt: Pos[]; foot: 'R' | 'L' | 'B'; height: number; attr: Attr; ovr: number }
export interface Tactics { possession: number; directness: number; press: number; line: number; width: number; tempo: number; risk: number; counter: number }
export interface TeamDef { id: string; name: string; short: string; formation: string; tactics: Tactics; squad: SquadPlayer[]; xi: number[] /* indices into squad, slot order */ }
export interface Input { mx: number; mz: number; sprint: boolean; pass: boolean; through: boolean; shoot: boolean; cross: boolean; skill: boolean }
/** touchpad gestures, in pitch axes. p: how hard it was flicked, 0..1 */
export interface Gesture { k: 'tap' | 'swipe'; x: number; z: number; p: number }
export const emptyInput = (): Input => ({ mx: 0, mz: 0, sprint: false, pass: false, through: false, shoot: false, cross: false, skill: false });
export type Difficulty = 0 | 1 | 2 | 3 | 4;
export type Phase = 'kickoff' | 'play' | 'throwin' | 'corner' | 'goalkick' | 'freekick' | 'penalty' | 'goal' | 'halftime' | 'shootout' | 'full' | 'idle';
export interface SimEvent { type: string; t: number; team?: number; p?: number; q?: number; x?: number; z?: number; v?: number; tag?: string; }
export interface PStats { shots: number; onTarget: number; goals: number; assists: number; passes: number; passesOk: number; tackles: number; inter: number; saves: number; fouls: number; yellow: number; red: number; dist: number; touches: number; dribbles: number; mins: number; xg: number; crosses: number }
export const newStats = (): PStats => ({ shots: 0, onTarget: 0, goals: 0, assists: 0, passes: 0, passesOk: 0, tackles: 0, inter: 0, saves: 0, fouls: 0, yellow: 0, red: 0, dist: 0, touches: 0, dribbles: 0, mins: 0, xg: 0, crosses: 0 });
export interface MatchConfig { seed: number; halfSec: number; difficulty: Difficulty; extraTime: boolean; penalties: boolean; humans: [boolean, boolean]; offside: boolean; training?: boolean }
export class Rng { s: number; constructor(seed: number) { this.s = (seed >>> 0) || 1; } next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } g() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(6.283185 * this.next()); } range(a: number, b: number) { return a + (b - a) * this.next(); } }
/** slot layout per shape: [role, depth 0 own goal..1 opponent goal, lateral -1 right..+1 left] in the order GK, right-to-left per line */
export const FORMATIONS: Record<string, [Pos, number, number][]> = {
  '4-3-3': [['GK', .02, 0], ['RB', .24, -.78], ['CB', .19, -.27], ['CB', .19, .27], ['LB', .24, .78], ['CM', .46, -.40], ['DM', .38, 0], ['CM', .46, .40], ['RW', .70, -.76], ['ST', .76, 0], ['LW', .70, .76]],
  '4-2-3-1': [['GK', .02, 0], ['RB', .24, -.78], ['CB', .19, -.27], ['CB', .19, .27], ['LB', .24, .78], ['DM', .39, -.25], ['DM', .39, .25], ['RW', .64, -.74], ['AM', .60, 0], ['LW', .64, .74], ['ST', .77, 0]],
  '4-4-2': [['GK', .02, 0], ['RB', .24, -.78], ['CB', .19, -.27], ['CB', .19, .27], ['LB', .24, .78], ['RW', .52, -.72], ['CM', .43, -.24], ['CM', .43, .24], ['LW', .52, .72], ['ST', .73, -.22], ['ST', .75, .22]],
  '3-5-2': [['GK', .02, 0], ['CB', .20, -.46], ['CB', .17, 0], ['CB', .20, .46], ['RB', .44, -.88], ['CM', .46, -.34], ['DM', .37, 0], ['CM', .46, .34], ['LB', .44, .88], ['ST', .73, -.22], ['ST', .75, .22]],
  '5-3-2': [['GK', .02, 0], ['RB', .25, -.84], ['CB', .18, -.42], ['CB', .16, 0], ['CB', .18, .42], ['LB', .25, .84], ['CM', .44, -.38], ['DM', .38, 0], ['CM', .44, .38], ['ST', .70, -.22], ['ST', .72, .22]],
  '4-1-4-1': [['GK', .02, 0], ['RB', .24, -.78], ['CB', .19, -.27], ['CB', .19, .27], ['LB', .24, .78], ['DM', .35, 0], ['RW', .58, -.76], ['CM', .52, -.27], ['CM', .52, .27], ['LW', .58, .76], ['ST', .77, 0]],
};
