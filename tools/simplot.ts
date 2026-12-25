// dev: dump snapshots of attacks as JSON for plotting
import { Match } from '../src/sim/match'; import { TEAMS } from '../src/data/teams';
const m = new Match(TEAMS[+(process.argv[2] ?? 2)], TEAMS[+(process.argv[3] ?? 5)], { seed: +(process.argv[4] ?? 5), halfSec: 180, difficulty: 2, extraTime: false, penalties: false, humans: [false, false], offside: true }); m.start(); const out: any[] = []; let pick = ''; (m as any).trace = (p: any, k: string, O: any[]) => { pick = p.sp.num + ' ' + O.slice(0, 4).map(o => o.k + ' ' + o.s.toFixed(3)).join(', '); }; let last = -9;
while (!m.finished && out.length < 24) { m.step(); m.events.length = 0; const o = m.owner; if (o && m.t - last > .8 && o.x * m.dir[o.team] > 20) { last = m.t; out.push({ t: m.t, d: m.dir[o.team], team: o.team, pick, ball: [m.ball.x, m.ball.z], p: m.allPlayers.map(p => [p.x, p.z, p.team, p.sp.num, p.mode, p.vx, p.vz, p === o ? 1 : 0, p.run ? 1 : 0]) }); } }
console.log(JSON.stringify(out));
