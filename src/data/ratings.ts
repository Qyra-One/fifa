import type { Attr, Pos } from '../sim/types';
import { CLASS, PACE, Scout, TRAIT } from './scouting';
// Floodlight XI ratings. Every number is computed from public football facts, never from another game's database:
//   position template  +  international pedigree (caps)  +  output (goals per cap, league goals/assists per game)
//   +  a hand-written scouting sheet (scouting.ts: pace grade, class, traits)  +  selection (tournament starter, league appearances)  +  physical profile (age, height).
export interface RawPlayer { name: string; number: number; pos: Pos; alt: Pos[]; foot: 'R' | 'L' | 'B' | null; birth: string | null; heightCm: number | null; club: string; caps: number | null; goals: number | null; season?: { apps: number; goals: number; assists: number } }
const T: Record<Pos, Attr> = {
  //      acc spd fin pow pas cro ctl dri agi str sta psn awr tac gk
  GK: at(56, 56, 22, 56, 66, 30, 58, 36, 66, 74, 56, 40, 60, 24, 78), RB: at(79, 80, 54, 68, 75, 76, 75, 74, 77, 70, 83, 66, 74, 75, 10), LB: at(79, 80, 54, 68, 75, 77, 75, 75, 77, 69, 83, 66, 74, 75, 10),
  CB: at(68, 71, 42, 66, 71, 46, 68, 60, 63, 82, 74, 48, 81, 81, 10), DM: at(70, 70, 60, 74, 80, 64, 78, 72, 72, 78, 83, 65, 79, 78, 10), CM: at(73, 73, 66, 75, 82, 72, 80, 77, 77, 73, 85, 72, 71, 71, 10),
  AM: at(77, 75, 75, 76, 83, 77, 84, 83, 83, 64, 77, 80, 52, 50, 10), RW: at(85, 85, 76, 76, 77, 80, 82, 85, 85, 62, 77, 80, 46, 43, 10), LW: at(85, 85, 76, 76, 77, 80, 82, 85, 85, 62, 77, 80, 46, 43, 10), ST: at(80, 81, 83, 81, 71, 60, 79, 78, 76, 77, 76, 86, 42, 38, 10) };
function at(...a: number[]): Attr { const [acc, spd, fin, pow, pas, cro, ctl, dri, agi, str, sta, psn, awr, tac, gk] = a; return { acc, spd, fin, pow, pas, cro, ctl, dri, agi, str, sta, psn, awr, tac, gk }; }
export const POS_WEIGHTS: Record<Pos, Partial<Attr>> = { GK: { gk: 1 }, CB: { awr: .3, tac: .3, str: .18, pas: .1, spd: .12 }, RB: { spd: .18, awr: .2, tac: .2, cro: .16, sta: .14, pas: .12 }, LB: { spd: .18, awr: .2, tac: .2, cro: .16, sta: .14, pas: .12 }, DM: { pas: .28, awr: .24, tac: .22, ctl: .14, sta: .12 }, CM: { pas: .32, ctl: .22, sta: .14, dri: .12, awr: .1, fin: .1 }, AM: { pas: .27, dri: .23, ctl: .22, fin: .16, psn: .12 }, RW: { dri: .28, spd: .22, cro: .15, fin: .2, ctl: .15 }, LW: { dri: .28, spd: .22, cro: .15, fin: .2, ctl: .15 }, ST: { fin: .36, psn: .26, pow: .12, ctl: .12, spd: .14 } };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export function rate(p: RawPlayer, starter: boolean, sc?: Scout, ref = 2026.45): { attr: Attr; ovr: number } {
  const a = { ...T[p.pos] }; const caps = p.caps ?? 5, gpc = caps ? (p.goals ?? 0) / Math.max(caps, 8) : 0; const age = p.birth ? ref - (+p.birth.slice(0, 4) + (+p.birth.slice(5, 7) - 1) / 12) : 26;
  const pedigree = 6.5 * (1 - Math.exp(-caps / 28)), pick = starter ? 3.2 : 0, s = p.season, use = s ? clamp((s.apps - 18) / 16, -1, 1) * 1.6 : 0; const cls = pedigree + pick + use - 1.5;
  for (const k of Object.keys(a) as (keyof Attr)[]) if (!(k === 'gk' && p.pos !== 'GK')) a[k] += cls * (['acc', 'spd', 'str'].includes(k) ? .35 : 1);
  if (p.pos !== 'GK') {
    const exp = { ST: .33, RW: .2, LW: .2, AM: .17, CM: .08, DM: .04, RB: .03, LB: .03, CB: .04, GK: 0 }[p.pos], out = clamp((gpc - exp) / .25, -.6, 1.6); a.fin += out * 6; a.psn += out * 4; a.pow += out * 3;
    if (s && s.apps > 5) { const g = clamp((s.goals / s.apps - exp) / .3, -.6, 1.8), v = clamp((s.assists / s.apps - .12) / .15, -.6, 2); a.fin += g * 4; a.psn += g * 2.5; a.pas += v * 2.2; a.cro += v * 3; a.dri += v * 1.6; }
    // physical profile
    const slow = Math.max(0, age - 30), young = Math.max(0, 23 - age); a.acc -= slow * 1.5; a.spd -= slow * 1.6; a.sta -= slow * 1.1; a.agi -= slow * .6; a.acc += young * .8; a.spd += young * .6; a.awr -= young * 1; a.str -= young * 1.2; a.awr += Math.min(3, slow * .5); a.pas += Math.min(2.5, slow * .4);
  } else { a.gk += clamp((age - 26) * .25, -2, 2); }
  const h = p.heightCm ?? 181; a.str += (h - 181) * .42; a.agi -= (h - 181) * .38; a.acc -= (h - 181) * .2; if (p.pos === 'GK') a.gk += (h - 190) * .15;
  // stable individual character so two similar profiles do not play identically
  let seed = 0; for (const c of p.name) seed = (seed * 31 + c.charCodeAt(0)) | 0; for (const k of Object.keys(a) as (keyof Attr)[]) { seed = Math.imul(seed ^ (seed >>> 13), 1540483477) | 0; if (k !== 'gk' || p.pos === 'GK') a[k] += ((seed >>> 8) % 1000 / 1000 - .5) * 4; a[k] = Math.round(clamp(a[k], 8, 96)); }
  if (sc) {
    for (const t of sc.traits) for (const [k, v] of Object.entries(TRAIT[t].add)) a[k as keyof Attr] += v!; if (p.pos !== 'GK') { const v = PACE[sc.pace]; a.spd = v * .85 + a.spd * .15; a.acc = (v + clamp((180 - h) * .35, -5, 4) + (sc.traits.includes('a') ? 2 : 0)) * .85 + a.acc * .15; }
    // settle the role-defining skills on the class anchor; pace, strength and stamina stay as scouted
    const W = POS_WEIGHTS[p.pos], ks = (Object.keys(W) as (keyof Attr)[]), body = ['spd', 'acc', 'str', 'sta']; const o = () => ks.reduce((q, k) => q + a[k] * W[k]!, 0) / ks.reduce((q, k) => q + W[k]!, 0); const goal = CLASS[sc.cls] * .8 + o() * .2; for (let i = 0; i < 6; i++) { const d = goal - o(); for (const k of Object.keys(a) as (keyof Attr)[]) if (!body.includes(k) && (k !== 'gk' || p.pos === 'GK')) a[k] += d * (k in W ? 1 : .45) * (d > 0 ? clamp((98 - a[k]) / 14, 0, 1) : 1); }
    for (const k of Object.keys(a) as (keyof Attr)[]) a[k] = Math.round(clamp(a[k], 8, 97));
  }
  let o = 0, w = 0; for (const [k, v] of Object.entries(POS_WEIGHTS[p.pos])) { o += a[k as keyof Attr] * v!; w += v!; } return { attr: a, ovr: Math.round(o / w) };
}

/** the six headline numbers on a player's card (keepers get their own set) */
export function headline(a: Attr, pos: Pos): [string, number][] { const R = Math.round; return pos === 'GK' ? [['REF', R(a.gk * .8 + a.agi * .2)], ['HAN', R(a.gk * .85 + a.str * .15)], ['POS', R(a.gk * .7 + a.awr * .3)], ['KIC', R(a.pas * .6 + a.pow * .4)], ['CMD', R(a.gk * .5 + a.str * .5)], ['SPD', R(a.spd * .5 + a.acc * .5)]] : [['PAC', R(a.acc * .45 + a.spd * .55)], ['SHO', R(a.fin * .55 + a.pow * .3 + a.psn * .15)], ['PAS', R(a.pas * .7 + a.cro * .3)], ['DRI', R(a.dri * .5 + a.ctl * .3 + a.agi * .2)], ['DEF', R(a.awr * .5 + a.tac * .5)], ['PHY', R(a.str * .6 + a.sta * .4)]]; }
