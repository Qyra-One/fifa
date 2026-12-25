// player ids, caption names and keepers, for the line generator: npx tsx tools/commentary/squads.ts
import fs from 'node:fs'; import { TEAMS } from '../../src/data/teams'; import { shirtName } from '../../src/data/scouting';
fs.writeFileSync('tools/commentary/names.json', JSON.stringify(TEAMS.flatMap(t => t.squad.map(p => ({ id: p.id, name: shirtName(p.id, p.name).replace(/^[A-Z][a-z]?\. /, ''), gk: p.pos === 'GK' })))));
