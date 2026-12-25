import type { Match, Player } from '../sim/match';
import type { SimEvent } from '../sim/types';
import type { Commentary } from '../audio/commentary';
type Cats = string | (string | null | undefined | false)[];
/**
 * What the two commentators know and when they open their mouths. Everything here is driven by match events and running
 * totals, so a line is only offered once it is true: names carry the play, the co-commentator reacts to what just
 * happened, and quiet spells are filled from the state of the game. No rendering, so whole matches can be replayed in tests.
 */
export class Booth {
  /** true while a cut scene or a break owns the screen */ busy = false;
  private t = 0; private rest = 6; private named = -1; private namedT = -99; private side = -1; private wonT = -99; private wonD = 0; private runT = -99; private hot = 0; private woodT = -99; private headed = false;
  private shots = [0, 0]; private on = [0, 0]; private tries: Record<number, number> = {}; private stops: Record<number, number> = {}; private clock = new Set<number>(); private lead = -1; private talk: number[] = [];
  constructor(private C: Commentary, private m: Match, private rnd: () => number, private cup?: string) { for (let i = 0; i < 10; i++) if (C.has('talk.' + i)) this.talk.splice(Math.floor(rnd() * (this.talk.length + 1)), 0, i); }
  private who(id?: number): Player | null { return id == null ? null : this.m.sides[Math.floor(id / 100)]?.players[id % 100] ?? null; }
  private id(t: number) { return this.m.sides[t].def.id; }
  private p(k: number) { return this.rnd() < k; }
  private get diff() { return this.m.sides[0].score - this.m.sides[1].score; }
  /** categories tied to the pitch, so the game can fetch them before they are needed */
  static packs(m: Match) { return ['play', 'talk', ...m.sides.flatMap(s => ['t.' + s.def.id, ...s.players.map(p => 'p.' + p.sp.id)])]; }

  tick(d: number) {
    this.t += d; this.hot = Math.max(0, this.hot - d); this.rest -= d; const m = this.m, C = this.C; if (this.busy) return;
    if (m.phase === 'play' && this.side >= 0 && this.t - this.wonT < 5 && m.owner && m.owner.team === this.side) { const D = m.depth(this.side, m.ball.x); if (this.wonD < -2 && D > this.wonD + 22 && D < 30) { this.wonT = -99; C.say(['counter.' + (this.p(.5) ? this.id(this.side) : ''), 'counter'], 2, 1, 0, 35); } }
    const o = m.owner; if (m.phase === 'play' && o && !o.isGK && !C.talking && C.quiet > 1.1) { const D = m.depth(o.team, m.ball.x), k = o.team * 100 + o.slot; if (D > 37 && Math.abs(m.ball.z) < 19 && this.t - this.runT > 14) { this.runT = this.t; C.say('box', 2, .7); } else if (D > 16 && o.spd > 5.5 && this.t - this.runT > 9 && this.p(d * 1.4)) { this.runT = this.t; this.named = k; this.namedT = this.t; C.say(['nmat.' + o.sp.id, 'attack.' + this.id(o.team)], 2, .7); } }
    this.fill();
  }

  /** the player on the ball: usually just his name, which is most of what a lead commentator says */
  private name(p: Player | null, how: 'pass' | 'win' | 'has') {
    if (!p) return; const C = this.C, k = p.team * 100 + p.slot, D = this.m.depth(p.team, p.x), id = p.sp.id; if (C.talking || C.quiet < .3 || (k === this.named && this.t - this.namedT < 9)) return;
    if (how === 'win') { if (this.p(.5)) this.set(k, C.say([this.p(.5) ? 'nmwin.' + id : null, 'nm.' + id], 1, .7, 0, 60)); return; }
    if (!this.p(D > 14 ? .82 : .62)) return; const r = this.rnd();
    if (D > 30) this.set(k, C.say(r < .25 ? ['nmat.' + id] : ['nmup.' + id, 'nm.' + id], 1, .6)); else if (r < .13) C.say('build', 1, .8, 0, 9); else if (r < .19) C.say('poss.' + this.id(p.team), 1, .9, 0, 45); else this.set(k, C.say(D > 14 && r < .55 ? ['nmup.' + id, 'nm.' + id] : how === 'pass' && r < .45 ? ['nmto.' + id, 'nm.' + id] : ['nm.' + id], 1, .6));
  }
  private set(k: number, ok: boolean) { if (ok) { this.named = k; this.namedT = this.t; } }

  on_(e: SimEvent) {
    const m = this.m, C = this.C, p = this.who(e.p), id = p?.sp.id ?? '', T = (e.team ?? -1) >= 0 ? this.id(e.team!) : '', D = p ? m.depth(p.team, p.x) : 0; const S = (c: Cats, pr: number, ttl: number, delay = 0, cd = 0) => C.say(c, pr, ttl, delay, cd);
    switch (e.type) {
      case 'matchStart': case 'ready': if (e.tag === 'kickoff') this.side = -1; break;
      case 'pass': if (e.tag === 'through' && this.p(.35)) S('thru', 1, .5, 0, 14); else if (e.tag === 'cross' || e.tag === 'drive') S(this.p(.55) ? ['nmcross.' + id, 'cross'] : 'cross', 2, .5, 0, 3); else if ((e.v ?? 0) > 30 && this.p(.35)) S('long', 1, .6, 0, 25); break;
      case 'complete': if (e.tag === 'through' && D > 18) { S('behind', 3, .6, 0, 8); break; } if ((e.tag === 'through' || e.tag === 'lob') && this.p(.45)) { S('goodpass', 1, .8, 0, 14); break; } this.name(p, 'pass'); break;
      case 'touch': if (p && !p.isGK && this.t - this.namedT > 3.5) this.name(p, 'has'); break;
      case 'turnover': if (e.team != null && e.team !== this.side) { this.side = e.team; this.wonT = this.t; this.wonD = m.depth(e.team, e.x ?? 0); } break;
      case 'intercept': if (p?.isGK) break; if (this.p(.3)) S('intercept', 1, .8, .05, 12); else this.name(p, 'win'); break;
      case 'tackleWon': if (this.p(.6)) S(this.p(.4) ? ['nmwin.' + id, 'tackle'] : 'tackle', 1, .9, .05, 5); if (this.p(.12)) S('a.tackle', 1, 2, 1.6, 90); break;
      case 'slideWon': S('slide', 2, 1, .05, 6); if (this.p(.45)) S('a.tackle', 1, 2.5, 1.6, 60); break;
      case 'beaten': if (p) { this.tries[e.p!] = (this.tries[e.p!] ?? 0) + .5; if (D > -8 && this.p(.7)) S(this.p(.6) ? ['nmrun.' + id, 'dribble'] : 'dribble', 2, .7, .2, 6); } break;
      case 'clear': if (this.p(.5)) S('clear', 1, .8, .1, 10); break;
      case 'shot': { if (e.tag === 'pk' || !p) break; this.hot = 20; this.headed = e.tag === 'header'; this.shots[p.team]++; this.tries[e.p!] = (this.tries[e.p!] ?? 0) + 1; const far = Math.hypot(52.5 - D, p.z) > 23; S(e.tag === 'header' ? 'head' : this.p(.6) ? ['nmshot.' + id, 'shot'] : far ? 'shotlong' : 'shot', 3, .3); break; }
      case 'post': this.woodT = this.t; S('post', 4, 1.2); S('a.post', 2, 4, 2.2); break;
      case 'save': { const g = e.tag === 'great'; if (e.p != null) this.stops[e.p] = (this.stops[e.p] ?? 0) + 1; this.on[1 - e.team!]++; S(this.p(g ? .5 : .3) ? ['nmsave.' + id, g ? 'greatsave' : 'save'] : g ? 'greatsave' : 'save', 4, 1.2, .05); if (g || this.p(.4)) S(g && this.p(.6) ? 'a.greatsave' : 'a.save', 2, 3, 1.7, 12); break; }
      case 'catch': if (e.tag === 'shot') { if (e.p != null) this.stops[e.p] = (this.stops[e.p] ?? 0) + 1; this.on[1 - e.team!]++; S(this.p(.55) ? ['nmhold.' + id, 'catch'] : 'catch', 3, 1.2, .1); } else if (this.p(.4)) S(['nmwin.' + id], 1, .8, .1, 20); break;
      case 'block': S('block', 4, .8, .03, 3); break;
      case 'miss': { if (this.t - this.woodT < 2.5) break; const xg = e.v ?? 0, far = p ? Math.hypot(52.5 - Math.abs(D), p.z) > 24 : false; S(e.tag === 'over' ? 'over' : this.p(.45) ? ['nmwide.' + id, 'wide'] : 'wide', 4, 1.2, .05); if (xg > .22) S('a.bigmiss', 2, 4, 1.8); else S(far && this.p(.6) ? 'a.long' : 'a.miss', 2, 4, 1.8, 14); break; }
      case 'corner': S(this.p(.6) ? ['corner.' + T] : 'corner', 2, 2, .7); if (this.p(.4)) S('a.corner', 1, 3, 2.4, 70); break;
      case 'throwin': S('throw', 1, 1.2, .3, 50); break; case 'goalkick': S('goalkick', 1, 1.2, 1, 90); break;
      case 'offside': S('offside', 3, 1.8, .2); if (this.p(.35)) S('a.offside', 1, 4, 2.2); break;
      case 'foul': S(this.p(.5) ? ['nmfoul.' + id, 'foul'] : 'foul', 3, 1.8, .25); if (e.tag !== 'box' && this.p(.4)) S('a.foul', 2, 4, 2.2, 25); break;
      case 'yellow': case 'red': S(e.type === 'yellow' ? 'yellow' : e.tag === 'second' ? 'red2' : 'red', 4, 4, 1.7); S(e.type === 'red' ? 'a.red' : 'a.card', 2, 6, 4.2); break;
      case 'penGiven': S('pengiven', 5, 3, .15); S('a.pen', 2, 5, 2.6); break; case 'freekick': if (e.tag === 'danger') S('fkdanger', 2, 4, 2); break;
      case 'added': S('added', 2, 5, .4); break; case 'half': this.named = -1; this.rest = 8; if (e.v === 2) S('second', 3, 4, .3); break;
      case 'halftime': { const d = this.diff; S('halfwhistle', 4, 3, .3); S(!d ? 'halflevel' : 'half.' + this.id(d > 0 ? 0 : 1), 2, 9, 2); const g = m.sides[0].score + m.sides[1].score, n = this.shots[0] + this.shots[1]; S(Math.abs(this.shots[0] - this.shots[1]) >= 5 ? 'a.half.dom' : g >= 2 || n >= 10 ? 'a.half.good' : !g && n < 5 ? 'a.half.dull' : 'a.half', 2, 14, 4.6); break; }
      case 'extratime': S('extra', 4, 6, .3); break; case 'shootout': S('shootout', 4, 6, .3); S('a.shoot', 2, 12, 3.6); break;
      case 'soNext': S(e.tag === 'win' ? 'so.win' : e.tag === 'must' ? 'so.must' : this.p(.6) ? ['nm.' + id] : 'so.next', 3, 4, .3); break;
      case 'soResult': S(e.tag === 'scored' ? 'penscored' : e.tag === 'saved' ? 'pensaved' : 'penmissed', 5, 2, .1); if (e.tag !== 'scored' && this.p(.6)) S(e.tag === 'saved' ? 'a.pensave' : 'a.penmiss', 2, 4, 1.8); break;
      case 'goal': this.goal(); break; case 'full': this.full(); break;
    }
  }

  private goal() {
    const m = this.m, C = this.C, g = m.goalInfo!, A = m.sides[g.team], B = m.sides[1 - g.team], id = A.def.id, by = g.by, late = m.minute > 85, header = g.type === 'header' || (this.headed && g.type !== 'pk'), n = by?.stats.goals ?? 0, key = by ? by.team * 100 + by.slot : -1; C.clear(); this.hot = 40; this.on[g.team]++; this.rest = 10;
    const kind = header ? 'goalhead' : g.type === 'chip' ? 'goalchip' : g.type === 'finesse' ? 'goalcurl' : g.type === 'pk' ? 'penscored' : g.dist > 22 ? 'goallong' : g.dist < 7 ? 'goaltap' : null;
    // the call: often just the scorer's name, sometimes the roar first, then who and how
    if (g.og || !by) { C.say('owngoal', 5, 2); C.say('a.goal.og', 2, 9, 4.6); }
    else { const r = this.rnd(); const first = r < .42 ? 'nmgoal.' + by.sp.id : r < .68 ? 'goalroar' : r < .85 ? 'goal' : 'goal.' + id; C.say([first, 'goal'], 5, 2); C.say(n === 3 ? 'hattrick' : [kind, first === 'goal' ? 'nmgoal.' + by.sp.id : 'goal'], 4, 6, 1.1); if (n === 2) C.say('brace', 3, 9, 2.6); else if (r >= .42) C.say('nmgoal.' + by.sp.id, 3, 6, 2.2); else if (late && Math.abs(A.score - B.score) <= 1) C.say('goallate', 3, 7, 2.4);
      C.say(this.p(.4) ? ['agoal.' + by.sp.id, 'a.goal'] : header ? 'a.goal.head' : g.dist > 22 && g.type !== 'pk' ? 'a.goal.long' : g.dist < 7 ? 'a.goal.tap' : 'a.goal', 2, 18, 5.6); }
    const lv = A.score === B.score, first = A.score > B.score && A.score - B.score === 1; if (lv) C.say(['equal.' + id, `level.${A.score}-${B.score}`, 'level.x'], 3, 16, 4.4); else C.say(A.score > B.score ? [first && this.p(.4) ? 'lead.' + id : null, `score.${id}.${A.score}-${B.score}`] : [`score.${B.def.id}.${B.score}-${A.score}`], 3, 16, 4.4);
    C.say('a.replay', 2, 20, 9.5, 40); C.say(lv ? 'a.level' : A.score - B.score >= 4 ? 'a.rout' : A.score - B.score === 2 ? 'a.two' : 'a.next', 1, 26, 13, 60); this.lead = A.score > B.score ? g.team : this.lead; if (key >= 0) this.named = key;
  }

  private full() {
    const m = this.m, C = this.C, w = m.winner; C.clear(); const id = w >= 0 ? this.id(w) : ''; C.say(w < 0 ? 'draw' : this.cup === 'f' ? 'champion.' + id : m.shootout ? 'pens.' + id : 'win.' + id, 5, 5, .4);
    const gap = Math.abs(this.diff); C.say(this.cup && this.cup !== 'f' && w >= 0 ? 'through.cup' : w < 0 ? 'a.full.draw' : gap >= 3 ? 'a.full.big' : !m.shootout && this.shots[w] < this.shots[1 - w] - 3 ? 'a.full.steal' : m.shootout ? 'a.trophy_' : 'a.full', 2, 16, 4.2); if (this.cup === 'f') C.say('a.trophy', 2, 26, 12); C.say('bye', 1, 40, 15);
  }

  /** quiet spells: pick something true about this match */
  private fill() {
    const m = this.m, C = this.C, L = m.minute; if (this.rest > 0 || C.talking || C.quiet < 1.5 || Math.abs(m.ball.x) > 32 || (m.phase !== 'play' && m.phase !== 'throwin' && m.phase !== 'goalkick')) return;
    this.rest = 7 + this.rnd() * 8; const S = (c: Cats, cd: number, ttl = 1.5) => C.say(c, 1, ttl, 0, cd), d = this.diff, up = d > 0 ? 0 : 1, [a, b] = [this.id(0), this.id(1)], [x, y] = this.shots, n = x + y, score = d ? `score.${this.id(up)}.${m.sides[up].score}-${m.sides[1 - up].score}` : `level.${m.sides[0].score}-${m.sides[1].score}`;
    for (const k of [15, 30, 60, 75]) if (L >= k && L < k + 3 && !this.clock.has(k)) { this.clock.add(k); S('clock.' + k, 0); C.say([d ? null : score, d ? 'ahead.' + this.id(up) : score], 1, 4, 1.2); return; }
    const opts: [number, () => boolean][] = [];
    if (L > 86) opts.push([5, () => S('time.late', 60)], [5, () => S(d ? 'a.late' : 'a.late0', 60)]);
    for (const t of [0, 1] as const) if (this.shots[t] - this.shots[1 - t] >= 4) opts.push([3, () => S('dom.' + this.id(t), 150)]);
    for (const [k, v] of Object.entries(this.tries)) { const q = this.who(+k); if (v >= 2.5 && q && !q.off) opts.push([3, () => S('apraise.' + q.sp.id, 9999)]); }
    for (const [k, v] of Object.entries(this.stops)) { const q = this.who(+k); if (v >= 3 && q && !q.off) opts.push([3, () => S('apraise.' + q.sp.id, 9999)], [d && up === q.team ? 0 : 1, () => S('a.keeper', 9999)]); }
    if (d) opts.push([2, () => S(L > 58 ? 'a.chasing' : 'a.lead', 100)], [1.5, () => S([this.p(.5) ? score : null, 'ahead.' + this.id(up)], 170)]); if (n >= 9 && L < 75 && Math.abs(x - y) < 4) opts.push([2, () => S('a.open', 160)]); if (L > 68) opts.push([2, () => S('a.tired', 160)]); if (L < 14) opts.push([2.5, () => S('a.early', 200)]); if (L < 55) opts.push([2, () => S('tactics.' + (this.p(.5) ? a : b), 80)]);
    if (!this.hot && this.t > 45) opts.push([2, () => S('a.lull', 70)], [1.5, () => S('a.shape', 70)]); opts.push([1, () => S('crowd', 110)]);
    if (this.talk.length && L < 84 && !this.hot) opts.push([2.6, () => { const k = this.talk[0]; if (!S('talk.' + k, 0)) return false; this.talk.shift(); C.say('reply.' + k, 1, 5, .4); this.rest += 5; return true; }]);
    for (let i = 0; i < 4 && opts.length; i++) { let r = this.rnd() * opts.reduce((s, o) => s + o[0], 0), j = 0; while (j < opts.length - 1 && (r -= opts[j][0]) > 0) j++; if (opts.splice(j, 1)[0][1]()) return; }
  }
}
