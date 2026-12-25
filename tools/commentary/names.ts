// player-name reads, generated from the scouting sheet: writes tools/commentary/names.json
import fs from 'node:fs'; import { TEAMS } from '../../src/data/teams'; import { SCOUT, shirtName } from '../../src/data/scouting';
const C = ['Here is #.', '#, on the ball.', '# has it now.', 'Now #.', 'Forward to #.', '# again.'], G = ['# scores!', "It's #!", '#! What a goal!', '# with the finish!'];
const out: any[] = []; let k = 0; for (const t of TEAMS) for (const p of t.squad) { const s = SCOUT[p.id].say, d = shirtName(p.id, p.name); const add = (cat: string, i: number, style: string, tp: string) => out.push({ cat: `${cat}.${p.id}`, v: 'L', style, text: tp.replace('#', d), say: tp.replace('#', s), id: `${cat}.${p.id}_${i}` }); add('nm', 0, 'calm', '#.'); add('nm', 1, 'calm', C[k % C.length]); add('nmup', 0, 'up', '#!'); add('nmgoal', 0, 'shout', G[k % G.length]); k++; }
fs.writeFileSync('tools/commentary/names.json', JSON.stringify(out)); console.log(out.length);
