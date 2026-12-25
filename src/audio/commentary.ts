import raw from './lines.json';
import type { Audio } from './audio';
type Line = { id: string; cat: string; v: 'L' | 'A'; d: number; text: string; pack: string; at: number; n: number };
const BY: Record<string, Line[]> = {}; for (const [pack, rows] of Object.entries(raw as unknown as Record<string, [string, string, 'L' | 'A', number, string, number][]>)) { let at = 0; for (const [id, cat, v, d, text, n] of rows) { (BY[cat] ??= []).push({ id, cat, v, d, text, pack, at, n }); at += n; } }
export const categories = Object.keys(BY);
interface Item { l: Line; pr: number; exp: number; after: number }
const KEY = 'fxi.said';
/** Two-man booth. The lead calls the play; the analyst fills the gaps. Higher priority interrupts; stale lines are dropped. */
export class Commentary {
  q: Item[] = []; cur: { it: Item; h: { stop: (f?: number) => void } | null; until: number } | null = null; t = 0; last: Record<string, number> = {}; used: string[] = []; quiet = 0; enabled = true; caption: (s: string, who: 'L' | 'A') => void = () => { }; log: { t: number; id: string; text: string; v: string; d: number; cut?: number }[] = []; rng = Math.random; private token = 0; private lastV = '';
  constructor(private a: Audio) { try { this.used = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]'); } catch { /* first visit, or storage is off */ } }
  /** remember what was said, so the next match does not open with the same lines */
  private remember() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(this.used.slice(-600))); } catch { /* storage is off */ } }
  has(c: string) { return !!BY[c]; }
  pick(c: string): Line | null { const l = BY[c]; if (!l) return null; let best: Line | null = null, bs = 1e9; for (const x of l) { const i = this.used.lastIndexOf(x.id); const s = (i < 0 ? 0 : 1000 + i) + this.rng() * 5; if (s < bs) { bs = s; best = x; } } return best; }
  /** queue the first category that exists. pr: 0 filler .. 5 goal. ttl: seconds before the line is no longer true */
  say(cats: string | (string | null | undefined | false)[], pr = 1, ttl = 2.5, delay = 0, cd = 0): boolean {
    if (!this.enabled) return false;
    for (const c of Array.isArray(cats) ? cats : [cats]) {
      if (!c || !BY[c]) continue; if (cd && this.t - (this.last[c] ?? -99999) < cd) continue;
      if (this.cur && pr < this.cur.it.pr + (pr >= 4 ? 0 : 1) && delay + ttl < this.cur.until - this.t) return false;
      const l = this.pick(c)!; this.last[c] = this.t; this.q.push({ l, pr, exp: this.t + delay + ttl, after: this.t + delay }); if (this.a.ctx) void this.a.clip(l.pack, l.at, l.n); return true;
    } return false;
  }
  get talking() { return !!this.cur; }
  /** a new match: cooldowns start again, but not the memory of what has been said */
  reset() { this.q = []; this.last = {}; this.quiet = 0; }
  clear(pr = 9) { this.q = this.q.filter(i => i.pr >= pr); }
  hush() { this.q = []; this.cur?.h?.stop(.12); this.cur = null; this.a.duck(false); this.token++; this.remember(); }
  update(dt: number) {
    this.t += dt; if (this.cur && this.t > this.cur.until) { this.cur = null; this.quiet = 0; } else if (!this.cur) this.quiet += dt; if (!this.cur && this.quiet > .25) this.a.duck(false);
    this.q = this.q.filter(i => i.exp > this.t); let b: Item | null = null; for (const i of this.q) if (i.after <= this.t && (!b || i.pr > b.pr)) b = i; if (!b) return;
    if (this.cur) {
      if (b.pr < 3 || b.pr <= this.cur.it.pr) return; const left = this.cur.until - this.t;
      if (left < .4 && b.pr < 5) { b.exp = Math.max(b.exp, this.t + .1); return; }                  // let him finish the word
      this.log[this.log.length - 1].cut = left; this.cur.h?.stop(b.l.v === this.cur.it.l.v ? .035 : .1); this.cur = null;
    } else if (b.pr < 3 && this.quiet < (b.l.v === this.lastV ? .16 : .3)) return;
    this.q.splice(this.q.indexOf(b), 1); const it = b, l = it.l, tk = ++this.token, t0 = this.t; this.lastV = l.v; this.used.push(l.id); if (this.used.length > 1200) this.used.splice(0, 500); const c = this.cur = { it, h: null as any, until: this.t + l.d + .05 };
    this.log.push({ t: this.t, id: l.id, text: l.text, v: l.v, d: l.d }); if (this.log.length > 900) this.log.shift(); this.caption(l.text, l.v);
    if (this.a.ctx) void this.a.clip(l.pack, l.at, l.n).then(bf => { if (tk !== this.token || this.cur !== c) return; if (!bf || (this.t - t0 > .7 && it.pr < 4)) { this.cur = null; return; } this.a.duck(true); c.h = this.a.voice(bf, () => { }); c.until = this.t + l.d + .05; });
  }
  /** fetch whole sound packs before they are needed, a few at a time */
  async prefetch(packs: string[]) { if (!this.a.ctx) return; const q = [...packs]; await Promise.all([0, 1, 2].map(async () => { for (let p; (p = q.shift());) await this.a.pack(p); })); }
}
