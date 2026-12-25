import type { Difficulty } from '../sim/types'; import type { Sky } from '../render/stadium';
export interface Settings { quality: 'Automatic' | 'Ultra' | 'High' | 'Balanced' | 'Performance'; cam: 'Broadcast' | 'Tactical' | 'Close' | 'Touchline'; height: number; zoom: number; half: number; diff: Difficulty; sky: Sky; master: number; crowd: number; voice: number; sfx: number; music: number; captions: boolean; commentary: boolean; replays: boolean; extra: boolean }
export const DEFAULTS: Settings = { quality: 'Automatic', cam: 'Broadcast', height: 1, zoom: 1, half: 180, diff: 1, sky: 'night', master: .9, crowd: .8, voice: 1, sfx: .9, music: .5, captions: false, commentary: true, replays: true, extra: false };
const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem('fxi-' + k) ?? 'null'); } catch { return null; } }; const put = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem('fxi-' + k); else localStorage.setItem('fxi-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } };
/* captions used to be on by default and covered the play; switch them off once for people who never chose */
if (!get('cap2')) { const o = get<Partial<Settings>>('settings'); if (o) { o.captions = false; put('settings', o); } put('cap2', 1); }
export const store = { settings: { ...DEFAULTS, ...(get<Partial<Settings>>('settings') ?? {}) } as Settings, save() { put('settings', this.settings); }, get, put };
export const DIFFS = ['Beginner', 'Amateur', 'Professional', 'World Class', 'Legendary'];
