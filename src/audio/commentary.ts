import raw from './lines.json';
import type { Audio } from './audio';
type Line = { id: string; cat: string; v: 'L' | 'A'; d: number; text: string };
const BY: Record<string, Line[]> = {}; for (const [id, cat, v, d, text] of raw as unknown as [string, string, 'L' | 'A', number, string][]) (BY[cat] ??= []).push({ id, cat, v, d, text });
export const categories = Object.keys(BY);
interface Item { l: Line; pr: number; exp: number; after: number }
/** Two-man booth. The lead calls the play; the analyst fills the gaps. Higher priority interrupts; stale lines are dropped. */
export class Commentary {
  q: Item[] = []; cur: { it: Item; h: { stop: (f?: number) => void } | null; until: number } | null = null; t = 0; last: Record<string, number> = {}; used: string[] = []; quiet = 0; enabled = true; caption: (s: string, who: 'L' | 'A') => void = () => { }; log: { t: number; id: string; text: string }[] = []; rng = Math.random; private token = 0;
  constructor(private a: Audio) { }
  has(c: string) { return !!BY[c]; }
  pick(c: string): Line | null { const l = BY[c]; if (!l) return null; let best: Line | null = null, bs = 1e9; for (const x of l) { const i = this.used.lastIndexOf(x.id); const s = (i < 0 ? 0 : 1000 + i) + this.rng() * 5; if (s < bs) { bs = s; best = x; } } return best; }
  /** queue the first category that exists. pr: 0 filler .. 5 goal. ttl: seconds before the line is no longer true */
  say(cats: string | (string | null | undefined | false)[], pr = 1, ttl = 2.5, delay = 0, cd = 0): boolean { if (!this.enabled) return false; for (const c of Array.isArray(cats) ? cats : [cats]) { if (!c || !BY[c]) continue; if (cd && this.t - (this.last[c] ?? -999) < cd) continue; if (this.cur && pr < this.cur.it.pr + (pr >= 4 ? 0 : 1) && ttl < this.cur.until - this.t) return false; const l = this.pick(c)!; this.last[c] = this.t; this.q.push({ l, pr, exp: this.t + delay + ttl, after: this.t + delay }); this.a.ctx && this.a.load(l.id, 'vo/'); return true; } return false; }
  get talking() { return !!this.cur; }
  clear(pr = 9) { this.q = this.q.filter(i => i.pr >= pr); }
  hush() { this.q = []; this.cur?.h?.stop(.12); this.cur = null; this.a.duck(false); this.token++; }
  update(dt: number) {
    this.t += dt; if (this.cur && this.t > this.cur.until) { this.cur = null; this.quiet = 0; this.a.duck(false); } if (!this.cur) this.quiet += dt; this.q = this.q.filter(i => i.exp > this.t); if (!this.q.length) return; let b: Item | null = null; for (const i of this.q) if (i.after <= this.t && (!b || i.pr > b.pr)) b = i; if (!b) return;
    if (this.cur) { if (b.pr >= 3 && b.pr > this.cur.it.pr) { this.cur.h?.stop(.05); this.cur = null; } else return; } else if (b.pr < 3 && this.quiet < .18) return;
    this.q.splice(this.q.indexOf(b), 1); const it = b, tk = ++this.token; this.used.push(it.l.id); if (this.used.length > 500) this.used.splice(0, 200); const c = this.cur = { it, h: null as any, until: this.t + it.l.d + .08 }; this.log.push({ t: this.t, id: it.l.id, text: it.l.text }); if (this.log.length > 600) this.log.shift(); this.caption(it.l.text, it.l.v); if (this.a.ctx) this.a.load(it.l.id, 'vo/').then(bf => { if (!bf || tk !== this.token || this.cur !== c) return; this.a.duck(true); c.h = this.a.voice(bf, () => { }); c.until = this.t + it.l.d + .08; });
  }
  prefetch(cats: string[]) { if (!this.a.ctx) return; for (const c of cats) for (const l of (BY[c] ?? []).slice(0, 4)) this.a.load(l.id, 'vo/'); }
}
