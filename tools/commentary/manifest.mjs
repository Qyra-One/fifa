// writes src/audio/lines.json: [id, category, voice, seconds, text]
import { LINES as SCRIPT } from './lines.mjs'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import fs from 'node:fs'; const run = promisify(execFile);
const LINES = [...SCRIPT, ...JSON.parse(fs.readFileSync('tools/commentary/names.json'))];
const out = Array(LINES.length); let k = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (k < LINES.length) { const i = k++, l = LINES[i], f = `public/assets/vo/${l.id}.mp3`; if (!fs.existsSync(f)) { console.log('missing', f); continue; } const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]); out[i] = [l.id, l.cat, l.v, +(+stdout).toFixed(2), l.text]; } }));
fs.writeFileSync('src/audio/lines.json', JSON.stringify(out.filter(Boolean))); console.log(out.filter(Boolean).length, 'lines', (out.filter(Boolean).reduce((a, b) => a + b[3], 0) / 60).toFixed(1), 'minutes');
