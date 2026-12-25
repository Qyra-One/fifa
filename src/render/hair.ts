import * as THREE from 'three';
import { strandData, StrandData, StrandInput } from './strands';
/* Hair takes about a tenth of a second per head to grow, so it is grown in workers while the page stays responsive. */
const SPH = new THREE.Sphere(new THREE.Vector3(), 1e6);
function geometry(d: StrandData) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(d.pos, 4, true)); G.setAttribute('aT', new THREE.BufferAttribute(d.tan, 4, true)); G.setAttribute('aux', new THREE.BufferAttribute(d.aux, 4)); G.setAttribute('sIdx', new THREE.BufferAttribute(d.si, 4)); G.setAttribute('sW', new THREE.BufferAttribute(d.sw, 4, true)); G.setIndex(new THREE.BufferAttribute(d.ind, 1)); G.boundingSphere = SPH; return G; }
interface Job { I: StrandInput; done: (g: THREE.BufferGeometry) => void }
const jobs = new Map<number, Job>(); let pool: Worker[] | null = null, broken = false, next = 0;
/** dev pages set this to get hair in the same call */
export const HAIR = { sync: false };
function local(j: Job) { j.done(geometry(strandData(j.I))); }
function fail() { if (broken) return; broken = true; pool?.forEach(w => w.terminate()); pool = null; const l = [...jobs.values()]; jobs.clear(); const step = () => { const j = l.shift(); if (j) { local(j); setTimeout(step, 0); } }; step(); }
function workers() { if (!pool) pool = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const w = new Worker(new URL('./strands.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<{ id: number; d: StrandData }>) => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); j?.done(geometry(e.data.d)); }; w.onerror = fail; return w; }); return pool; }
export function growHair(I: StrandInput, done: (g: THREE.BufferGeometry) => void) {
  if (HAIR.sync || broken || typeof Worker === 'undefined') { local({ I, done }); return; } const id = next++; jobs.set(id, { I, done });
  try { const p = workers(); p[id % p.length].postMessage({ id, I }); } catch { fail(); }
}
export const hairPending = () => jobs.size;
