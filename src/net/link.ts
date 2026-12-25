/* Encrypted mailbox over public MQTT-over-WebSocket brokers. Used to introduce phone and host to each other, and as a
   relay when a direct WebRTC link cannot be made. Brokers only ever see random topic names and AES-GCM ciphertext. */
import mqtt from 'mqtt';
import type { MqttClient } from 'mqtt';
export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; export const CODE_LEN = 7;
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const newCode = (): string => { const b = crypto.getRandomValues(new Uint8Array(CODE_LEN * 4)); let s = ''; for (const x of b) if (s.length < CODE_LEN && x < 248) s += ALPHABET[x % ALPHABET.length]; return s.length === CODE_LEN ? s : newCode(); };
export const cleanCode = (s: string) => s.toUpperCase().replace(/0/g, 'O').replace(/[^A-Z0-9]/g, '').replace(/O/g, 'Q').replace(/1|I|L/g, 'J').slice(0, CODE_LEN);
export const rid = (n = 9) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const enc = new TextEncoder(), dec = new TextDecoder();
export interface RoomKeys { topic: string; key: CryptoKey }
export async function deriveRoom(code: string): Promise<RoomKeys> { const m = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']); const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('floodlight-xi/room/v1'), iterations: 210000 }, m, 384)); const topic = 'fxi1/' + [...bits.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join(''); return { topic, key: await crypto.subtle.importKey('raw', bits.slice(16, 48), 'AES-GCM', false, ['encrypt', 'decrypt']) }; }
export type LinkState = 'connecting' | 'online' | 'offline';
/** one encrypted inbox shared across every reachable broker */
export class Link {
  private cs: MqttClient[] = []; private seen = new Set<string>(); private order: string[] = []; onMsg: (m: any, from: string) => void = () => { }; onState: (s: LinkState, up: number) => void = () => { }; closed = false; up = new Set<MqttClient>(); sent = 0; got = 0;
  constructor(public keys: RoomKeys, public me: string, brokers: string[]) {
    for (const url of brokers) { let c: MqttClient; try { c = mqtt.connect(url, { clientId: 'fxi_' + rid(8), clean: true, keepalive: 20, reconnectPeriod: 1500, connectTimeout: 7000, protocolVersion: 4, resubscribe: true }); } catch { continue; }
      this.cs.push(c); c.on('connect', () => c.subscribe(`${keys.topic}/${me}`, { qos: 0 }, e => { if (e || this.closed) return; this.up.add(c); this.onState('online', this.up.size); }));
      c.on('close', () => { this.up.delete(c); if (!this.closed) this.onState(this.up.size ? 'online' : 'offline', this.up.size); }); c.on('error', () => { }); c.on('message', (_t, p) => { void this.open(p as Uint8Array); }); }
  }
  /** relay traffic sticks to one broker; introductions use them all */
  async send(to: string, m: any, all = true) { if (this.closed) return; const body = enc.encode(JSON.stringify([rid(6), this.me, Date.now(), m])), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(to) }, this.keys.key, body)); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); let n = 0; for (const c of this.up) { c.publish(`${this.keys.topic}/${to}`, out as any, { qos: 0 }); this.sent++; if (!all && ++n) break; } }
  private async open(p: Uint8Array) { if (p.length < 29 || p.length > 65536) return; try { const u = new Uint8Array(p); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: enc.encode(this.me) }, this.keys.key, u.slice(12)); const [id, from, , m] = JSON.parse(dec.decode(pt)); if (this.seen.has(id) || typeof from !== 'string') return; this.seen.add(id); this.order.push(id); if (this.order.length > 600) this.seen.delete(this.order.shift()!); this.got++; if (!this.closed) this.onMsg(m, from); } catch { /* not for this room */ } }
  close() { this.closed = true; for (const c of this.cs) try { c.end(true); } catch { /* already gone */ } this.up.clear(); }
}
export const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
export const gathered = (pc: RTCPeerConnection, ms = 1600) => new Promise<void>(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
/* ---------------- input packet: 1 type | 2 sequence | 1 x | 1 y | 1 buttons | 2 tap counter bits */
export const BTN = ['pass', 'shoot', 'through', 'cross', 'sprint', 'skill'] as const;
export interface PadState { x: number; y: number; b: number }
export const packInput = (seq: number, p: PadState) => { const d = new DataView(new ArrayBuffer(6)); d.setUint8(0, 1); d.setUint16(1, seq & 0xffff); d.setInt8(3, Math.round(p.x * 127)); d.setInt8(4, Math.round(p.y * 127)); d.setUint8(5, p.b); return new Uint8Array(d.buffer); };
export const unpackInput = (u: Uint8Array) => { if (u.length !== 6 || u[0] !== 1) return null; const d = new DataView(u.buffer, u.byteOffset, 6); return { seq: d.getUint16(1), x: Math.max(-1, d.getInt8(3) / 127), y: Math.max(-1, d.getInt8(4) / 127), b: d.getUint8(5) & 63 }; };
export const newer = (a: number, b: number) => { const d = (a - b) & 0xffff; return d !== 0 && d < 0x8000; };
export const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)); export const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
