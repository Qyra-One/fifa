// One phone against the computer, through the real QR code: scan, pick, play, lose signal, come back, rematch.
// npm run build && node tests/e2e/solo.mjs            pictures land in tests/e2e/out
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { PNG } from 'pngjs'; import jsqrMod from 'jsqr'; import { serve, broker } from '../../server/serve.mjs';
let pw; try { pw = createRequire('/')('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
const { chromium, devices } = pw, jsQR = jsqrMod.default ?? jsqrMod;
const OUT = path.join(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const P = 8133, B = 8134, base = `http://127.0.0.1:${P}/`, srv = await serve(P), brk = await broker(B), T0 = Date.now(); let pass = 0, fail = 0;
const ok = (c, n, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'pass' : 'FAIL'}  ${((Date.now() - T0) / 1000).toFixed(0).padStart(3)}s  ${n}${x !== '' ? `  [${x}]` : ''}`); };
const until = async (p, f, n, ms = 20000, a) => { try { await p.waitForFunction(f, a, { timeout: ms, polling: 60 }); ok(true, n); } catch { ok(false, n); } };
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [], watch = (p, n) => { p.on('pageerror', e => errs.push(`${n}: ${e.stack?.slice(0, 300)}`)); return p; };
const phone = async (dev, url, state) => { const c = await br.newContext({ ...devices[dev], storageState: state }), p = watch(await c.newPage(), dev); p.setDefaultTimeout(12000); await p.goto(url); return { c, p, cdp: await c.newCDPSession(p) }; };
const touch = (d, type, pts) => d.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
try {
  const h = watch(await (await br.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), 'main'); h.setDefaultTimeout(15000);
  await h.goto(`${base}?q=Performance&half=45&seed=11&broker=ws://127.0.0.1:${B}&pad=${base}pad.html`); await until(h, () => window.READY === 'ok', 'main screen loads', 60000);
  await h.screenshot({ path: `${OUT}/menu.png`, timeout: 60000 }); ok(await h.evaluate(() => { const n = document.querySelector('.menu nav').getBoundingClientRect(), m = document.querySelector('.menu .mark').getBoundingClientRect(); return n.top >= m.bottom && document.querySelector('.menu footer').getBoundingClientRect().bottom <= innerHeight; }), 'main menu fits the screen');
  await h.click('[data-m=phone]'); await until(h, () => APP.host?.state === 'open' && document.querySelector('.qr svg'), 'one-phone room opens and shows a QR code'); await h.waitForTimeout(300);
  const im = PNG.sync.read(await h.screenshot({ path: `${OUT}/solo-lobby.png`, timeout: 60000 })), url = jsQR(new Uint8ClampedArray(im.data), im.width, im.height)?.data; ok(url?.includes('pad.html#'), 'QR code decodes', url); await h.setViewportSize({ width: 640, height: 360 });
  const a = await phone('iPhone 13 landscape', url); await until(a.p, () => PAD.client?.state === 'joined', 'phone joins'); await until(h, () => APP.view === 'picks', 'one phone is enough to go on to team choice');
  const x = await phone('Pixel 7 landscape', url); await until(x.p, () => PAD.client?.state === 'refused', 'a second phone is refused'); await x.c.close();
  await a.p.click('#s'); await a.p.click('[data-t=BRA]'); await until(h, () => APP.seatT[0] === 'BRA' && APP.away !== 'BRA', 'picking the opponent\'s team on the phone moves the opponent on');
  const o0 = await h.evaluate(() => APP.away); await h.click('[data-o1="1"]'); ok(await h.evaluate(o => APP.away !== o && APP.away !== APP.seatT[0], o0), 'opponent can be changed on the main screen'); const opp = await h.evaluate(() => APP.away); await h.screenshot({ path: `${OUT}/solo-picks.png`, timeout: 60000 });
  await a.p.click('.go:not(.sec)'); await until(h, () => APP.g.active && !APP.g.hold, 'Ready on the phone starts the match', 40000); ok(await h.evaluate(o => { const m = APP.g.m; return m.cfg.humans[0] && !m.cfg.humans[1] && m.sides[0].def.id === 'BRA' && m.sides[1].def.id === o; }, opp), 'phone has its team, the computer has the other');
  await until(a.p, () => document.querySelector('.play .b'), 'phone switches to the live controller'); const box = await a.p.evaluate(() => { const o = {}; document.querySelectorAll('.b').forEach(b => { const r = b.getBoundingClientRect(); o[b.dataset.k] = [r.x + r.width / 2, r.y + r.height / 2]; }); return o; });
  await touch(a, 'touchStart', [box.pass]); await until(h, () => !APP.g.dir.active, 'pass button skips the pre-match show'); await touch(a, 'touchEnd', []);
  await until(h, () => APP.g.m.phase === 'play' && !APP.g.dir.active, 'ball is in play', 25000);
  await touch(a, 'touchStart', [[150, 200]]); await touch(a, 'touchMove', [[90, 200]]); await until(h, () => { const c = APP.g.m.sides[0].ctrl; return APP.input.phone[0].x < -.8 && c && c.vx < -1; }, 'the stick moves the footballer'); await touch(a, 'touchEnd', []); await a.p.screenshot({ path: `${OUT}/solo-pad.png` });
  const st = await a.c.storageState(); await a.c.close(); await until(h, () => APP.g.pause.has('phone0') && document.querySelector('.drop'), 'losing the phone pauses the match', 8000);
  await h.click('#ai'); await until(h, () => !APP.g.pause.size && APP.input.source[0] === 'solo' && APP.g.m.cfg.humans[0], 'the match can carry on with the keyboard');
  const a2 = await phone('iPhone 13 landscape', url, st); await until(h, () => APP.input.source[0] === 'phone' && APP.host.seats[0].live, 'the phone takes control back when it returns'); await a2.p.click('#s');
  await h.evaluate(() => { window.FF = (s, c) => { const g = APP.g; g.w.render = () => { }; const f = new Function('return ' + c); for (let t = 0; t < s; t += 1 / 30) { g.frame(1 / 30); if (f()) break; } delete g.w.render; }; FF(260, "document.querySelector('#screen [data-done]')"); });
  await until(a2.p, () => PAD.state.v === 'pause' && document.querySelector('#g'), 'phone shows half-time'); await a2.p.click('#g'); await until(h, () => APP.view !== 'half', 'phone starts the second half');
  await h.evaluate(() => FF(400, "document.querySelector('#screen [data-n]')")); await until(a2.p, () => PAD.state.v === 'end' && document.querySelector('#m'), 'phone shows the result'); await a2.p.click('#m'); await until(h, () => APP.g.active && !APP.ended && APP.g.m.minute < 5, 'one tap on the phone starts a rematch');
} catch (e) { fail++; console.log('FAIL', e.stack?.slice(0, 900)); }
ok(errs.length === 0, 'no page errors', errs.slice(0, 3).join(' | ')); console.log(`\n${pass} passed, ${fail} failed`); await br.close(); brk.close(); srv.close(); process.exit(fail ? 1 : 0);
