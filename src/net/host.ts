import { b64, BTN, ICE, Link, RoomKeys, deriveRoom, gathered, newCode, newer, unb64, unpackInput } from './link';
void b64;
export interface Seat { slot: 0 | 1; cid: string; secHash: string; live: boolean; via: 'direct' | 'relay' | ''; rtt: number; rtts: number[]; lastSeen: number; joined: boolean; pc: RTCPeerConnection | null; fast: RTCDataChannel | null; ctl: RTCDataChannel | null; seq: number; first: boolean; pings: Map<number, number>; gen: number; lost: number; pk: number; buttons: number; ua: string; tried: number; tries: number }
export interface HostEvents { change(): void; input(slot: 0 | 1, x: number, y: number, b: Record<string, boolean>): void; gesture(slot: 0 | 1, k: 'tap' | 'swipe', x: number, y: number, p: number): void; message(slot: 0 | 1, m: any): void; lost(slot: 0 | 1): void; back(slot: 0 | 1): void }
export const LOST_MS = 1800, ROOM_TTL = 45 * 60e3;
const hash = async (s: string) => { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); return [...h].map(b => b.toString(16).padStart(2, '0')).join(''); };
/** The main screen's half of a room: seats two phones, owns their identities, prefers a direct link and falls back to the relay. */
export class Host {
  code = newCode(); keys!: RoomKeys; link!: Link; seats: [Seat | null, Seat | null] = [null, null]; state: 'opening' | 'open' | 'offline' | 'expired' | 'closed' = 'opening'; private timer = 0; born = Date.now(); touched = Date.now(); refused = 0; private pn = 0; locked = false; /** phones this room takes */ max: 1 | 2 = 2; private busy = new Set<string>();
  constructor(private ev: HostEvents, private brokers: string[]) { }
  async open() { this.keys = await deriveRoom(this.code); if (this.state === 'closed') return; this.link = new Link(this.keys, 'host', this.brokers); this.link.onState = s => { if (this.state === 'expired' || this.state === 'closed') return; this.state = s === 'online' ? 'open' : 'offline'; this.ev.change(); }; this.link.onMsg = (m, from) => { void this.relay(m, from); }; this.timer = window.setInterval(() => this.tick(), 250); }
  close() { this.state = 'closed'; clearInterval(this.timer); this.seats.forEach(s => { if (s) { this.send(s.slot, { t: 'closed' }); setTimeout(() => this.drop(s), 150); } }); setTimeout(() => this.link?.close(), 400); }
  private drop(s: Seat) { try { s.pc?.close(); } catch { /* gone */ } s.pc = null; s.fast = s.ctl = null; }
  private seat(cid: string) { return this.seats.find(s => s?.cid === cid) ?? null; }
  private async relay(m: any, from: string) {
    if (!m || typeof m !== 'object' || this.state === 'expired' || this.state === 'closed') return;
    if (m.t === 'join') { if (typeof m.sec !== 'string' || m.sec.length < 16 || m.sec.length > 64 || !/^c[\w-]{8,24}$/.test(from) || this.busy.has(from)) return; this.busy.add(from); try { await this.join(from, m); } finally { this.busy.delete(from); } return; }
    const s = this.seat(from); if (!s) return; if (m.t === 'answer' && m.gen === s.gen && s.pc && s.pc.signalingState === 'have-local-offer') { try { await s.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); } catch { /* stale */ } return; }
    if (m.t === 'in') { this.input(s, unb64(String(m.d)), 'relay'); return; } this.message(s, m);
  }
  private async join(cid: string, m: any) {
    const h = await hash(m.sec); let s = this.seat(cid);
    // the seat belongs to whoever holds the secret it was first claimed with; nobody else can take it over
    if (s && s.secHash !== h) { this.refused++; void this.link.send(cid, { t: 'refused', why: 'taken', nc: String(m.nc ?? '').slice(0, 24) }); return; }
    if (!s) { const free = this.locked ? -1 : this.seats[0] ? this.seats[1] || this.max < 2 ? -1 : 1 : 0; if (free < 0) { this.refused++; void this.link.send(cid, { t: 'refused', why: 'full', nc: String(m.nc ?? '').slice(0, 24) }); return; } s = this.seats[free as 0 | 1] = { slot: free as 0 | 1, cid, secHash: h, live: false, via: '', rtt: 0, rtts: [], lastSeen: performance.now(), joined: true, pc: null, fast: null, ctl: null, seq: 0, first: true, pings: new Map(), gen: 0, lost: 0, pk: 0, buttons: 0, ua: String(m.ua ?? '').slice(0, 40), tried: 0, tries: 0 }; }
    this.touched = Date.now(); s.lastSeen = performance.now(); s.first = true; const was = s.live; s.live = true; if (!s.fast || s.fast.readyState !== 'open' || m.fresh) s.via = 'relay'; void this.link.send(cid, { t: 'welcome', slot: s.slot }); if (!was) this.ev.back(s.slot); this.ev.change(); s.tries = 0; void this.offer(s);
  }
  private async offer(s: Seat) {
    if (typeof RTCPeerConnection === 'undefined') return; this.drop(s); s.tried = performance.now(); const gen = ++s.gen; try {
      const pc = s.pc = new RTCPeerConnection(ICE); s.fast = pc.createDataChannel('pad', { ordered: false, maxRetransmits: 0 }); s.ctl = pc.createDataChannel('ctl'); s.fast.binaryType = 'arraybuffer';
      s.fast.onopen = () => { if (s.gen !== gen) return; s.via = 'direct'; s.tries = 0; s.tried = performance.now(); this.ev.change(); }; s.fast.onmessage = e => { if (s.gen === gen) { if (typeof e.data === 'string') { if (e.data[0] === '{') try { this.message(s, JSON.parse(e.data)); } catch { /* malformed */ } else this.pong(s, e.data); } else this.input(s, new Uint8Array(e.data), 'direct'); } }; s.fast.onclose = () => { if (s.gen === gen && s.via === 'direct') { s.via = 'relay'; this.ev.change(); } };
      s.ctl.onmessage = e => { if (s.gen !== gen) return; try { this.message(s, JSON.parse(e.data)); } catch { /* malformed */ } }; await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (s.gen === gen && pc.localDescription) void this.link.send(s.cid, { t: 'offer', gen, sdp: pc.localDescription.sdp });
    } catch { s.pc = null; }
  }
  private alive(s: Seat) { s.lastSeen = performance.now(); this.touched = Date.now(); if (!s.live) { s.live = true; this.ev.back(s.slot); this.ev.change(); } }
  private input(s: Seat, u: Uint8Array, via: 'direct' | 'relay') { const p = unpackInput(u); if (!p) return; this.alive(s); if (via === 'relay' && s.via === 'direct') return; if (!s.first && !newer(p.seq, s.seq)) return; if (!s.first) { const gap = (p.seq - s.seq) & 0xffff; s.lost += gap - 1; } s.first = false; s.pk++; s.seq = p.seq; s.buttons = p.b; const b: Record<string, boolean> = {}; BTN.forEach((k, i) => b[k] = !!(p.b >> i & 1)); this.ev.input(s.slot, p.x, p.y, b); }
  private gs: string[] = []; private message(s: Seat, m: any) { this.alive(s); if (m.t === 'pong') { this.rtt(s, m.n); return; } if (m.t === 'g') { const i = String(m.i).slice(0, 24); if (this.gs.includes(i)) return; this.gs.push(i); if (this.gs.length > 60) this.gs.shift(); const n = (v: unknown, a: number) => Math.max(a, Math.min(1, Number(v) || 0)); this.ev.gesture(s.slot, m.k === 'swipe' ? 'swipe' : 'tap', n(m.x, -1), n(m.y, -1), n(m.p, 0)); return; } if (m.t === 'leave') { if (this.locked) { s.live = false; s.via = ''; this.drop(s); this.ev.lost(s.slot); this.ev.change(); } else this.free(s.slot); return; } this.ev.message(s.slot, m); }
  private pong(s: Seat, d: string) { this.alive(s); if (d[0] === 'p') this.rtt(s, +d.slice(1)); }
  private rtt(s: Seat, n: number) { const t = s.pings.get(n); if (t == null) return; s.pings.delete(n); const r = performance.now() - t; s.rtt = s.rtt ? s.rtt * .8 + r * .2 : r; s.rtts.push(r); if (s.rtts.length > 240) s.rtts.shift(); }
  /** give a seat back to the lobby */
  free(slot: 0 | 1) { const s = this.seats[slot]; if (!s) return; this.drop(s); this.seats[slot] = null; this.ev.lost(slot); this.ev.change(); }
  send(slot: 0 | 1, m: any) { const s = this.seats[slot]; if (!s) return; if (s.ctl?.readyState === 'open') try { s.ctl.send(JSON.stringify(m)); return; } catch { /* fall through */ } void this.link?.send(s.cid, m, m.t !== 'ping'); }
  all(m: any) { this.send(0, m); this.send(1, m); }
  stats(slot: 0 | 1) { const s = this.seats[slot]; if (!s || !s.rtts.length) return null; const q = [...s.rtts].sort((a, b) => a - b); return { med: q[q.length >> 1], p95: q[Math.floor(q.length * .95)], n: q.length, loss: s.lost / Math.max(1, s.pk + s.lost), via: s.via }; }
  /** one lost message must not leave a phone on the slower relay for the whole match: offer the direct link again, waiting longer each time */
  private again(s: Seat, now: number) { if (!s.live || s.fast?.readyState === 'open' || s.tries >= 6 || now - s.tried < 7000 * 1.6 ** s.tries) return; s.tries++; if (s.via === 'direct') { s.via = 'relay'; this.ev.change(); } void this.offer(s); }
  private tick() {
    const now = performance.now(); if (Date.now() - this.touched > ROOM_TTL && !this.locked) { this.state = 'expired'; this.all({ t: 'closed', why: 'expired' }); clearInterval(this.timer); setTimeout(() => this.link.close(), 400); this.ev.change(); return; }
    for (const s of this.seats) { if (!s) continue; this.again(s, now); const n = ++this.pn; s.pings.set(n, now); if (s.pings.size > 40) s.pings.delete(s.pings.keys().next().value!); if (s.via === 'direct' && s.fast?.readyState === 'open') try { s.fast.send('p' + n); } catch { /* closing */ } else if (n % 2 === 0) void this.link.send(s.cid, { t: 'ping', n }, false); if (s.live && now - s.lastSeen > (s.via === 'direct' ? LOST_MS : LOST_MS * 1.7)) { s.live = false; s.via = ''; s.rtt = 0; s.buttons = 0; this.ev.lost(s.slot); this.ev.change(); } }
  }
}
