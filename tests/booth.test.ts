import { describe, expect, it } from 'vitest'; import { Match } from '../src/sim/match'; import { TEAMS } from '../src/data/teams'; import { Commentary } from '../src/audio/commentary'; import { Booth } from '../src/game/booth'; import type { SimEvent } from '../src/sim/types';
const silent: any = { ctx: null, duck() { }, clip() { }, voice() { }, pack() { } };
/** plays whole matches with no screen or sound and records what the commentators say */
function call(C: Commentary, k: number, o: any = {}) {
  const m = new Match(TEAMS[(k * 3 + 3) % 8], TEAMS[(k * 5 + 2) % 8], { seed: 11 + k * 7, halfSec: 150, difficulty: 2, extraTime: false, penalties: false, humans: [false, false], offside: true, ...o }); let s = 9 + k; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; C.rng = rnd; C.hush(); C.reset(); C.log = []; const B = new Booth(C, m, rnd); m.start(); const said: { id: string; text: string; d: number; t: number; v: string; score: string; ev: SimEvent[] }[] = [], unknown = new Set<string>(); let ev: SimEvent[] = [], n = 0, over = 0; const t0 = C.t;
  const say = C.say.bind(C); C.say = (c, ...r) => { for (const x of Array.isArray(c) ? c : [c]) if (x && !C.has(x)) unknown.add(x); return say(c, ...r); };
  while (over < 20 && C.t - t0 < 1500) { m.step(); for (const e of m.events.splice(0)) { ev.push(e); B.on_(e); } B.tick(1 / 60); C.update(1 / 60); while (n < C.log.length) { const l = C.log[n++]; said.push({ ...l, score: `${m.sides[0].score}-${m.sides[1].score}`, ev: ev.slice(-40) }); } if (m.phase === 'full') over += 1 / 60; }
  delete (C as any).say; return { m, said, unknown, secs: C.t - t0 };
}
describe('commentary', () => {
  const C = new Commentary(silent), games = [0, 1, 2, 3].map(k => call(C, k));
  it('has a recording for everything the booth asks for', () => { const u = new Set(games.flatMap(g => [...g.unknown])); for (const x of u) expect(x).toMatch(/^(score\.|level\.|equal\.$|counter\.$|a\.trophy_|nm(at|up|to|shot|wide|run|cross|goal|save|hold)\.)/); });
  it('names the player who really took the shot', () => { let n = 0; for (const g of games) for (const l of g.said) { const c = /^nmshot\.(.+)_\d$/.exec(l.id); if (!c) continue; const e = l.ev.filter(e => e.type === 'shot').at(-1)!; expect(g.m.sides[Math.floor(e.p! / 100)].def.squad.some(p => p.id === c[1])).toBe(true); expect(c[1].slice(0, 3)).toBe(g.m.sides[e.team!].def.id); n++; } expect(n).toBeGreaterThan(5); });
  it('never gives the wrong score', () => { for (const g of games) for (const l of g.said) { const c = /^score\.(\w+)\.(\d)-(\d)/.exec(l.id); if (!c) continue; const [a, b] = l.score.split('-').map(Number); expect([`${g.m.sides[0].def.id}:${a}-${b}`, `${g.m.sides[1].def.id}:${b}-${a}`]).toContain(`${c[1]}:${c[2]}-${c[3]}`); } });
  it('does not keep saying the same thing', () => { for (const g of games) { const c: Record<string, number> = {}; for (const l of g.said) if (l.text.split(' ').length > 3) c[l.text] = (c[l.text] ?? 0) + 1; expect(Math.max(...Object.values(c))).toBeLessThanOrEqual(3); } });
  it('keeps talking, but leaves room for the crowd', () => { for (const g of games) { const talk = g.said.reduce((a, l) => a + l.d, 0) / g.secs; expect(talk).toBeGreaterThan(.35); expect(talk).toBeLessThan(.75); } });
  it('uses names, and both commentators', () => { const all = games.flatMap(g => g.said); expect(all.filter(l => /^(nm|ap|ag)/.test(l.id)).length / all.length).toBeGreaterThan(.25); expect(all.filter(l => l.v === 'A').length / all.length).toBeGreaterThan(.1); });
  it('raises the voice for a goal', () => { for (const g of games) for (const l of g.said) if (/^(goalroar|nmgoal)/.test(l.id)) expect(l.ev.some(e => e.type === 'goal')).toBe(true); });
});
