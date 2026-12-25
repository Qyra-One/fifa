// Offline commentary synthesis: Kokoro-82M (Apache-2.0) with blended, invented voices.
// node synth.mjs <model.onnx> <kokoro-js voices dir> <node_modules with onnxruntime-node & phonemizer> <out dir> <part> <parts>
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
import { LINES as SCRIPT } from './lines.mjs';
const LINES = process.env.NAMES ? JSON.parse(fs.readFileSync(new URL('./names.json', import.meta.url))) : SCRIPT;
const [,, MODEL, VOICES, NM, OUT, PART = '0', PARTS = '1', LIMIT = '99999'] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const req = createRequire(NM + '/x.js'); const ort = req('onnxruntime-node'); const { phonemize } = await import(pathToFileURL(req.resolve('phonemizer')).href);
const chars = { ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '—': 9, '…': 10, '"': 11, '(': 12, ')': 13, '“': 14, '”': 15, ' ': 16, '\u0303': 17, 'ʣ': 18, 'ʥ': 19, 'ʦ': 20, 'ʨ': 21, 'ᵝ': 22, 'A': 24, 'I': 25, 'O': 31, 'Q': 33, 'S': 35, 'T': 36, 'W': 39, 'Y': 41, 'ᵊ': 42, a: 43, b: 44, c: 45, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53, l: 54, m: 55, n: 56, o: 57, p: 58, q: 59, r: 60, s: 61, t: 62, u: 63, v: 64, w: 65, x: 66, y: 67, z: 68, 'ɑ': 69, 'ɐ': 70, 'ɒ': 71, 'æ': 72, 'β': 75, 'ɔ': 76, 'ɕ': 77, 'ç': 78, 'ɖ': 80, 'ð': 81, 'ʤ': 82, 'ə': 83, 'ɚ': 85, 'ɛ': 86, 'ɜ': 87, 'ɟ': 90, 'ɡ': 92, 'ɥ': 99, 'ɨ': 101, 'ɪ': 102, 'ʝ': 103, 'ɯ': 110, 'ɰ': 111, 'ŋ': 112, 'ɳ': 113, 'ɲ': 114, 'ɴ': 115, 'ø': 116, 'ɸ': 118, 'θ': 119, 'œ': 120, 'ɹ': 123, 'ɾ': 125, 'ɻ': 126, 'ʁ': 128, 'ɽ': 129, 'ʂ': 130, 'ʃ': 131, 'ʈ': 132, 'ʧ': 133, 'ʊ': 135, 'ʋ': 136, 'ʌ': 138, 'ɣ': 139, 'ɤ': 140, 'χ': 142, 'ʎ': 143, 'ʒ': 147, 'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ː': 158, 'ʰ': 162, 'ʲ': 164, 'ᵻ': 177 };
const f32 = n => { const b = fs.readFileSync(`${VOICES}/${n}.bin`); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const mix = (...a) => { const o = new Float32Array(f32(a[0][0]).length); for (const [n, w] of a) { const v = f32(n); for (let i = 0; i < o.length; i++) o[i] += v[i] * w; } return o; };
const VO = { L: { calm: mix(['bm_george', .62], ['am_michael', .38]), up: mix(['bm_george', .5], ['am_puck', .5]), shout: mix(['bm_george', .42], ['am_puck', .58]) }, A: { calm: mix(['bm_fable', .5], ['am_fenrir', .5]), up: mix(['bm_fable', .4], ['am_fenrir', .6]) } };
const SPEED = { calm: 1.08, up: 1.16, shout: 1.13 };
const s = await ort.InferenceSession.create(MODEL, { intraOpNumThreads: 1, interOpNumThreads: 1, logSeverityLevel: 3 });
const PUN = /(\s*[;:,.!?—…"]+\s*)+/g;
async function ph(text) { const parts = []; let r = 0; for (const m of text.matchAll(PUN)) { if (m.index > r) parts.push([0, text.slice(r, m.index)]); parts.push([1, m[0]]); r = m.index + m[0].length; } if (r < text.length) parts.push([0, text.slice(r)]);
  let o = ''; for (const [p, t] of parts) o += p ? t : (await phonemize(t, 'en')).join(' '); return o.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').replace(/dʒ/g, 'ʤ').replace(/tʃ/g, 'ʧ').replace(/g/g, 'ɡ').trim(); }
const mine = LINES.filter((_, i) => i % +PARTS === +PART).slice(0, +LIMIT); let secs = 0, t0 = Date.now(), miss = new Set();
for (const l of mine) {
  const file = `${OUT}/${l.id}.mp3`; if (fs.existsSync(file)) continue;
  const p = await ph((l.say ?? l.text).replace(/Goo+al/g, 'Goal')); let q = p; if (/Goo+al|goo+al/.test(l.text)) q = p.replace(/əʊ|oʊ|əʊː/, m => m + 'ːːː');
  const id = [0]; for (const c of q) { const k = chars[c]; if (k == null) miss.add(c); else id.push(k); } id.push(0);
  const st = VO[l.v][l.style].slice(256 * Math.min(id.length - 2, 509), 256 * Math.min(id.length - 2, 509) + 256); const roar = l.cat === 'goalroar';
  const r = await s.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(id.map(BigInt)), [1, id.length]), style: new ort.Tensor('float32', st, [1, 256]), speed: new ort.Tensor('float32', [roar ? .55 : SPEED[l.style]], [1]) });
  const w = r[s.outputNames[0]].data; secs += w.length / 24000;
  // broadcast chain: trim, presence, compression; excited reads are pushed up in pitch and level
  const pitch = { calm: 1, up: 1.035, shout: 1.085 }[l.style] * (l.v === 'A' ? .97 : 1);
  const fx = [`asetrate=${Math.round(24000 * pitch)}`, 'aresample=32000', 'silenceremove=start_periods=1:start_threshold=-45dB', 'areverse', 'silenceremove=start_periods=1:start_threshold=-45dB', 'areverse', 'highpass=f=95', 'equalizer=f=2800:t=q:w=1:g=3', `acompressor=threshold=-22dB:ratio=${l.style === 'shout' ? 6 : 3.5}:attack=4:release=90:makeup=${l.style === 'shout' ? 4 : 2.4}`, 'loudnorm=I=-17:TP=-1.5:LRA=7', 'aresample=32000'];
  const f = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', fx.join(','), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', file], { input: Buffer.from(w.buffer, w.byteOffset, w.byteLength) }); if (f.status) { console.error(l.id, '' + f.stderr); process.exit(1); }
}
console.log('done', mine.length, 'audio s', secs.toFixed(0), 'wall', ((Date.now() - t0) / 1000).toFixed(0), 'missing', [...miss].join(' '));
