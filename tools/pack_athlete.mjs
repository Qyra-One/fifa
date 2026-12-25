// Packs the raw arrays from build_athlete.py: welded normals, baked AO, LODs, hair shells -> public/assets/athlete.bin
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
const [,, IN, OUT] = process.argv;
await MeshoptSimplifier.ready;
const meta = JSON.parse(fs.readFileSync(`${IN}/meta.json`));
const rd = (n, T) => { const b = fs.readFileSync(`${IN}/${n}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const pos = rd('pos.f32', Float32Array), uv = rd('uv.f32', Float32Array), mat = rd('mat.f32', Float32Array), hair = rd('hair.f32', Float32Array),
  sidx = rd('sidx.u8', Uint8Array), sw = rd('sw.f32', Float32Array), tris = rd('tris.u32', Uint32Array);
const nv = meta.nv, NV = meta.variants;
const P = v => pos.subarray(v * nv * 3, (v + 1) * nv * 3);
// --- weld map (same material family + same position)
const weld = new Uint32Array(nv); { const m = new Map(), p = P(0);
  for (let i = 0; i < nv; i++) { const fam = [0, 8, 9, 10].includes(mat[i]) ? 0 : mat[i]; const k = fam + '|' + [0, 1, 2].map(c => Math.round(p[i * 3 + c] * 20000)).join(); if (!m.has(k)) m.set(k, i); weld[i] = m.get(k); } }
// lip vertices must not soften the hem normals: skip triangles that touch a lip when accumulating outer verts
function normals(p) {
  const n = new Float32Array(nv * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < tris.length; t += 3) {
    const [i, j, k] = [tris[t], tris[t + 1], tris[t + 2]];
    a.fromArray(p, i * 3); b.fromArray(p, j * 3).sub(a); c.fromArray(p, k * 3).sub(a); b.cross(c);
    for (const x of [i, j, k]) { const w = weld[x] * 3; n[w] += b.x; n[w + 1] += b.y; n[w + 2] += b.z; }
  }
  for (let i = 0; i < nv; i++) { const w = weld[i] * 3; if (w !== i * 3) { n[i * 3] = n[w]; n[i * 3 + 1] = n[w + 1]; n[i * 3 + 2] = n[w + 2]; } }
  for (let i = 0; i < nv; i++) { const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1; n[i * 3] /= l; n[i * 3 + 1] /= l; n[i * 3 + 2] /= l; }
  return n;
}
const norms = Array.from({ length: NV }, (_, v) => normals(P(v)));
// --- AO
const ao = new Float32Array(nv);
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P(0)), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(tris), 1));
  const bvh = new MeshBVH(g), o = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), ray = new THREE.Ray(), N = 48, dirs = [];
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), f = i * 2.399963; dirs.push(new THREE.Vector3(r * Math.cos(f), y, r * Math.sin(f))); }
  const p = P(0), nn = norms[0];
  for (let i = 0; i < nv; i++) { o.fromArray(p, i * 3); n.fromArray(nn, i * 3); let s = 0, w = 0;
    for (const q of dirs) { d.copy(q); const c = d.dot(n); if (c <= .05) continue; w += c; ray.origin.copy(o).addScaledVector(n, .003); ray.direction.copy(d); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, .5); s += c * (h ? Math.min(1, h.distance / .5) ** .6 : 1); }
    ao[i] = w ? s / w : 1; } }
// --- LODs
const range = k => meta.ranges.filter(r => r[0] === k);
const inR = (i, k) => range(k).some(r => i >= r[1] && i < r[1] + r[2]);
const triOf = f => { const o = []; for (let t = 0; t < tris.length; t += 3) if (f(tris[t])) o.push(tris[t], tris[t + 1], tris[t + 2]); return Uint32Array.from(o); };
const p0 = Float32Array.from(P(0)); const attr = new Float32Array(nv * 5);
for (let i = 0; i < nv; i++) { attr.set([norms[0][i * 3], norms[0][i * 3 + 1], norms[0][i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5); }
const simp = (idx, ratio, err = .05, lock = []) => MeshoptSimplifier.simplifyWithAttributes(idx, p0, 3, attr, 5, [.25, .25, .25, .4, .4], null, Math.floor(idx.length * ratio / 3) * 3, err, lock)[0];
const kinds = ['head', 'arm', 'hand', 'leg', 'teeth', 'eyes', 'jersey', 'shorts', 'socks', 'boots'];
const R = [ // ratios per LOD
  { head: .8, arm: .9, hand: .4, leg: 1, teeth: 1, eyes: 1, jersey: 1, shorts: 1, socks: 1, boots: 1 },
  { head: .16, arm: .4, hand: .07, leg: .5, teeth: 0, eyes: .5, jersey: .38, shorts: .42, socks: .4, boots: .45 },
  { head: .05, arm: .15, hand: .02, leg: .25, teeth: 0, eyes: .0, jersey: .12, shorts: .16, socks: .14, boots: .14 } ];
const SH = [10, 4, 1];
const lods = R.map((r, li) => { const out = []; for (const k of kinds) { if (!r[k]) continue; const idx = triOf(i => inR(i, k)); const s = r[k] >= 1 ? idx : simp(idx, r[k], li == 2 ? .2 : .06); for (const x of s) out.push(x); } return out; });
// --- hair shells appended after nv
const hr = range('hair')[0]; const ht = triOf(i => inR(i, 'hair')); const S = SH[0]; const total = nv + hr[2] * (S - 1);
const src = new Uint32Array(total), shell = new Float32Array(total);
for (let i = 0; i < nv; i++) { src[i] = i; if (inR(i, 'hair')) shell[i] = 1 / S; }
for (let s = 1; s < S; s++) for (let j = 0; j < hr[2]; j++) { const k = nv + (s - 1) * hr[2] + j; src[k] = hr[1] + j; shell[k] = (s + 1) / S; }
const htL = [ht, simp(ht, .5, .02), simp(ht, .12, .1)];
const shellIdx = (s, l) => [...htL[l]].map(i => s === 0 ? i : nv + (s - 1) * hr[2] + (i - hr[1]));
SH.forEach((n, l) => { for (let s = 0; s < n; s++) lods[l].push(...shellIdx(n === 1 ? 4 : Math.min(S - 1, Math.round((s + 1) / n * S) - 1), l)); });
// --- write
const POSS = 2.2, bufs = [], dir = {}; let o = 0;
const put = (name, ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); dir[name] = [o, ta.length]; bufs.push(b); o += b.length; const pad = (4 - o % 4) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); o += pad; } };
for (let v = 0; v < NV; v++) { const p = P(v), a = new Int16Array(total * 4), n = new Int8Array(total * 4);
  for (let i = 0; i < total; i++) for (let c = 0; c < 3; c++) { a[i * 4 + c] = Math.round(p[src[i] * 3 + c] / POSS * 32767); n[i * 4 + c] = Math.round(norms[v][src[i] * 3 + c] * 127); }
  put(`pos${v}`, a); put(`nrm${v}`, n); }
const u = new Float32Array(total * 2), si = new Uint8Array(total * 4), w8 = new Uint8Array(total * 4), aux = new Uint8Array(total * 4);
for (let i = 0; i < total; i++) { const s = src[i]; u.set([uv[s * 2], uv[s * 2 + 1]], i * 2); let sum = 0, best = 0; for (let c = 0; c < 4; c++) { si[i * 4 + c] = sidx[s * 4 + c]; const w = Math.round(sw[s * 4 + c] * 255); w8[i * 4 + c] = w; sum += w; } w8[i * 4 + best] += 255 - sum;
  aux.set([mat[s], Math.round(hair[s] * 255), Math.round(shell[i] * 255), Math.round(Math.min(1, ao[s]) * 255)], i * 4); }
put('uv', u); put('sidx', si); put('sw', w8); put('aux', aux); lods.forEach((l, i) => put(`lod${i}`, Uint16Array.from(l)));
const h = Buffer.from(JSON.stringify({ dir, nv: total, variants: NV, bones: meta.bones, parent: meta.parent, joints: meta.joints, scale: POSS, mat: meta.mat }));
const head = Buffer.alloc(4 + Math.ceil(h.length / 4) * 4, 32); head.writeUInt32LE(head.length - 4, 0); h.copy(head, 4);
fs.writeFileSync(`${OUT}/athlete.bin`, Buffer.concat([head, ...bufs])); for (const f of ['facemask', 'skindetail']) fs.copyFileSync(`${IN}/${f}.png`, `${OUT}/${f}.png`);
console.log('verts', total, 'lod tris', lods.map(l => l.length / 3), 'bytes', o);
