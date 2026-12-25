#!/usr/bin/env python3
"""High-detail heads: subdivided face, facial morph set, brow / lash / hair cards, photographic skin.
usage: build_heads.py <makehuman/data> <tmp dir> <card+skin asset dir (CC0, ara3d-data/assets)> <public/assets>"""
import sys, gzip, json, struct
import numpy as np
AS, PUB = sys.argv[3], sys.argv[4]
from build_athlete import *
from PIL import Image, ImageFilter
def pack(f):
    b = gzip.decompress(open(f'{AS}/{f}', 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n; a = {}
    for x in h['arrays']: T = dict(Uint32Array='<u4', Float32Array='<f4', Uint8Array='u1', Uint16Array='<u2')[x['type']]; a[x['name']] = np.frombuffer(b, T, x['length'], o + x['offset'])
    return h['meta'], a
VP = np.stack([grounded(build(**s)) for s in VARIANTS])
# ---- skin: one Catmull-Clark step expressed as stencils over the base mesh
Fh = F[skin_head & ~skin_arm]; FTh = FT[skin_head & ~skin_arm]
def subdivide(Fq, FTq, soft=.55):
    vid = {v: i for i, v in enumerate(np.unique(Fq))}; st = []; edges = {}; vf = defaultdict(list); ve = defaultdict(set)
    fp = [{int(a): .25 for a in f} for f in Fq]
    for fi, f in enumerate(Fq):
        for a, b in zip(f, np.roll(f, -1)): edges.setdefault((min(a, b), max(a, b)), []).append(fi)
        for a in f: vf[a].append(fi)
    for (a, b) in edges: ve[a].add((a, b)); ve[b].add((a, b))
    def acc(*t):
        d = defaultdict(float)
        for w, s in t:
            for k, x in s.items(): d[int(k)] += w * x
        return dict(d)
    ei = {}; nV = len(vid); order = list(vid); pos = [None] * nV
    for v in order:
        be = [e for e in ve[v] if len(edges[e]) == 1]; me = {int(v): 1.}
        if be: s = acc((.75, me), *[(.125, {int(e[0] if e[1] == v else e[1]): 1.}) for e in be[:2]]) if len(be) == 2 else me
        else:
            n = len(vf[v]); Qv = [(1 / n / n, fp[f]) for f in vf[v]]; Rv = [(2 / n / n, {int(e[0]): .5, int(e[1]): .5}) for e in ve[v]]; s = acc(((n - 3) / n, me), *Qv, *Rv)
        pos[vid[v]] = acc((soft, s), (1 - soft, me))
    for e, fs in edges.items():
        ei[e] = len(pos); m = {int(e[0]): .5, int(e[1]): .5}; pos.append(m if len(fs) == 1 else acc((.5 * soft, m), (.25 * soft, fp[fs[0]]), (.25 * soft, fp[fs[1]]), (1 - soft, m)))
    fi0 = len(pos); pos += fp; key = {}; ov = []; ouv = []; q = []
    def out(p, t):
        k = (p, round(t[0], 5), round(t[1], 5))
        if k not in key: key[k] = len(ov); ov.append(p); ouv.append(t)
        return key[k]
    for i, (f, ft) in enumerate(zip(Fq, FTq)):
        T = VT[ft]; c = out(fi0 + i, T.mean(0)); E_ = [out(ei[(min(f[k], f[(k + 1) % 4]), max(f[k], f[(k + 1) % 4]))], (T[k] + T[(k + 1) % 4]) / 2) for k in range(4)]; C_ = [out(vid[f[k]], T[k]) for k in range(4)]
        for k in range(4): q.append([C_[k], E_[k], c, E_[k - 1]])
    return pos, np.array(ov), np.array(ouv), np.array(q)
spos, sov, souv, sq = subdivide(Fh, FTh)
stencils = list(spos); outp = list(sov); ouv = list(souv); omat = [0] * len(sov); quads = [sq]
# ---- eyes and teeth straight from the helpers
def plain(sel, m):
    key = {}; q = []; base = len(outp)
    for f, ft in zip(F[sel], FT[sel]):
        r = []
        for a, t in zip(f, ft):
            if (a, t) not in key: key[(a, t)] = len(outp); outp.append(len(stencils)); stencils.append({int(a): 1.}); ouv.append(VT[t]); omat.append(m)
            r.append(key[(a, t)])
        q.append(r)
    quads.append(np.array(q)); return base, len(outp)
e0, e1 = plain(eyeF, 5); t0, t1 = plain(np.isin(fgrp, ['helper-upper-teeth', 'helper-lower-teeth']), 7)
base0 = np.array([list(stencils[p])[0] for p in outp[e0:e1]])
for s, sg in (('l', 1), ('r', -1)):
    m = np.sign(V[base0][:, 0]) == sg; c = V[base0][m]; ctr = (c.max(0) + c.min(0)) / 2; R = (c.max(0) - c.min(0))[0] / 2
    for k, x in zip(np.where(m)[0], c): ouv[e0 + k] = (x[:2] - ctr[:2]) / R
nskin = len(sov)
# ---- cards: brows, lashes, hair. Each vertex rides on three base vertices plus a fixed offset
Pn = V / 10
def cards(meta, a, m, tile):
    sc = np.ones(3)
    for ax, (i, j, den) in enumerate(meta['scale']): d = np.abs(V[i] - V[j]); sc[int(np.argmax(d))] = d.max() / den
    n = meta['vertexCount']; refs = a['refs'].reshape(n, 3); w = a['weights'].reshape(n, 3).astype(float); off = a['offsets'].reshape(n, 3) * sc / 10; UV = a['uvs'].reshape(-1, 2); fv = a['faceVerts'].reshape(-1, 4) if len(a['faceVerts']) % 4 == 0 else None; fu = a['faceUVs'].reshape(-1, 4)
    key = {}; q = []; b = len(stencils); offs = []; first = len(outp)
    for i in range(n):
        d = defaultdict(float)
        for r, x in zip(refs[i], w[i]): d[int(r)] += x
        stencils.append(dict(d)); offsets[b + i] = off[i]
    for f, t in zip(fv, fu):
        r = []
        for x, y in zip(f, t):
            if (x, y) not in key: key[(x, y)] = len(outp); outp.append(b + int(x)); u = UV[y]; ouv.append([tile[0] + u[0] * tile[2], tile[1] + u[1] * tile[2]]); omat.append(m)
            r.append(key[(x, y)])
        q.append(r)
    return np.array(q)
offsets = {}
BROWS = ['009', '012', '008', '004']; browq = [cards(*pack(f'proxies/eyebrows_eyebrow{b}.pack'), 11, ((i % 2) * .5, .5 - (i // 2) * .5, .5)) for i, b in enumerate(BROWS)]
lashq = cards(*pack('proxies/eyelashes_eyelashes01.pack'), 13, (0, 0, 1))
HAIRS = ['short01', 'short02', 'short03', 'short04', 'afro01', 'culturalibre_hair_02', 'rehmanpolanski_hair_bun_brown', 'long01', 'ponytail01', 'culturalibre_hair_01', 'culturalibre_hair_05', 'braid01']; HAIRS = HAIRS if '--all' in sys.argv else [h for h in HAIRS if h in open(__file__.replace('build_heads.py', 'hair.txt')).read().split()]
hairq = [cards(*pack(f'proxies/hair_{h}.pack'), 12, (0, 0, 1)) for h in HAIRS]
# ---- reduce to the base vertices actually used
used = sorted({k for s in stencils for k in s}); ui = {k: i for i, k in enumerate(used)}; used = np.array(used); print('base', len(used), 'pos', len(stencils), 'out', len(outp))
sn = np.array([len(s) for s in stencils], 'u1'); si = np.concatenate([[ui[k] for k in s] for s in stencils]).astype('<u2'); sw_ = []
for s in stencils:
    w = np.round(np.array(list(s.values())) * 16384).astype(int); w[np.argmax(np.abs(w))] += 16384 - w.sum(); sw_.append(w)
sw_ = np.concatenate(sw_).astype('<i2')
SPARSE = np.zeros((len(stencils), len(used)), 'f4'); r = np.repeat(np.arange(len(stencils)), sn); np.add.at(SPARSE, (r, si), sw_ / 16384)
offA = np.zeros((len(stencils), 3), '<f4')
for k, v in offsets.items(): offA[k] = v
# skin weights per output vertex
W = SPARSE @ SW[used]; W = W[np.array(outp)]; om = np.array(omat); J_ = BI['jaw']; H_ = BI['head']
W[om == 5] = 0; W[om == 5, H_] = 1; rig_ = om >= 11; W[rig_] = 0; W[rig_, H_] = 1
up = set(np.unique(F[fgrp == 'helper-upper-teeth']))
for i in range(t0, t1): b = list(stencils[outp[i]])[0]; W[i] = 0; W[i, H_ if b in up else J_] = 1
o = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, o, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6); wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
sd = np.asarray(Image.open(f'{OUT}/hairline.png').convert('L').filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4)).resize((2048, 2048))).astype(float) / 255
uvA = np.array(ouv); hm = np.clip((sd[np.clip(((1 - uvA[:, 1]) * 2048).astype(int), 0, 2047), np.clip((uvA[:, 0] * 2048).astype(int), 0, 2047)] - .05) / .8, 0, 1); hm[om != 0] = 0
earm = ear_w; ear_ = (SPARSE @ earm[used])[np.array(outp)] > .3; hm[ear_] = 0
# ---- morphs
def lr(n): d, x = n.split('/'); return [f'{d}/l-{x}', f'{d}/r-{x}']
M = {}
def morph(code, plus, minus): M[code + '+'] = plus; M[code + '-'] = minus
def T(*n): return [(x, w) for x, w in n]
morph('j', T(('chin/chin-width-incr', .7), ('head/head-square', .35)), T(('chin/chin-width-decr', .7), ('chin/chin-triangle', .45)))
morph('n', T(('nose/nose-scale-horiz-incr', .55), ('nose/nose-width3-incr', .5), ('nose/nose-flaring-incr', .4)), T(('nose/nose-scale-horiz-decr', .5), ('nose/nose-width3-decr', .5)))
morph('l', T(('nose/nose-scale-depth-incr', .55), ('nose/nose-scale-vert-incr', .4)), T(('nose/nose-scale-depth-decr', .55), ('nose/nose-scale-vert-decr', .3)))
morph('o', T(('mouth/mouth-upperlip-volume-incr', .8), ('mouth/mouth-lowerlip-volume-incr', .8), ('mouth/mouth-scale-vert-incr', .35)), T(('mouth/mouth-upperlip-volume-decr', .8), ('mouth/mouth-lowerlip-volume-decr', .7), ('mouth/mouth-scale-vert-decr', .3)))
morph('h', T(('head/head-scale-vert-incr', .45), ('head/head-rectangular', .3)), T(('head/head-scale-vert-decr', .4), ('head/head-round', .4)))
morph('c', T(('chin/chin-prominent-incr', .9), ('chin/chin-height-incr', .3)), T(('chin/chin-prominent-decr', .9)))
morph('b', T(('eyebrows/eyebrows-trans-down', .5), ('eyebrows/eyebrows-trans-forward', .7)), T(('eyebrows/eyebrows-trans-up', .5), ('eyebrows/eyebrows-trans-backward', .5)))
morph('k', T(*[(x, .8) for x in lr('cheek/cheek-bones-incr')], *[(x, .5) for x in lr('cheek/cheek-volume-decr')]), T(*[(x, .7) for x in lr('cheek/cheek-bones-decr')], *[(x, .5) for x in lr('cheek/cheek-volume-incr')]))
morph('p', T(('nose/nose-point-up', .8), ('nose/nose-curve-concave', .4)), T(('nose/nose-point-down', .8), ('nose/nose-curve-convex', .3)))
morph('u', T(('nose/nose-hump-incr', .9),), T(('nose/nose-hump-decr', .8),))
morph('m', T(('mouth/mouth-scale-horiz-incr', .7),), T(('mouth/mouth-scale-horiz-decr', .7),))
morph('i', T(*[(x, .6) for x in lr('eyes/eye-trans-out')]), T(*[(x, .6) for x in lr('eyes/eye-trans-in')]))
morph('z', T(*[(x, .7) for x in lr('eyes/eye-scale-incr')]), T(*[(x, .6) for x in lr('eyes/eye-scale-decr')]))
morph('q', T(*[(x, .7) for x in lr('eyes/eye-corner1-up')]), T(*[(x, .7) for x in lr('eyes/eye-corner1-down')]))
morph('v', T(*[(x, .8) for x in lr('eyes/eye-height2-decr')], *[(x, .6) for x in lr('eyes/eye-eyefold-down')]), T(*[(x, .5) for x in lr('eyes/eye-height2-incr')]))
morph('g', T(*[(x, .7) for x in lr('eyes/eye-bag-incr')], ('head/head-age-incr', .35)), T(('head/head-age-decr', .35),))
morph('f', T(('head/head-fat-incr', .55),), T(('head/head-fat-decr', .6),))
morph('e', T(*[(x, .8) for x in lr('ears/ear-wing-incr')], *[(x, .4) for x in lr('ears/ear-scale-incr')]), T(*[(x, .8) for x in lr('ears/ear-wing-decr')]))
morph('t', T(('forehead/forehead-scale-vert-incr', .6), ('forehead/forehead-temple-decr', .4)), T(('forehead/forehead-scale-vert-decr', .6)))
morph('w', T(('head/head-scale-horiz-incr', .35),), T(('head/head-scale-horiz-decr', .35),))
morph('s', T(('mouth/mouth-angles-up', .7),), T(('mouth/mouth-angles-down', .7),))
morph('y', T(('neck/neck-scale-horiz-incr', .6), ('neck/neck-back-scale-depth-incr', .5)), T(('neck/neck-scale-horiz-decr', .5),))
def T2(x): return x if isinstance(x[0], tuple) else [x]
mi, md, mdir = [], [], {}; cnt = 0
for k, l in M.items():
    D = np.zeros((len(V), 3))
    for n, w in T2(l): i, d = target(n); D[i] += d * w / 10
    D = D[used]; ix = np.where(np.linalg.norm(D, axis=1) > 6e-5)[0]; mdir[k] = [cnt, len(ix)]; cnt += len(ix); mi.append(ix); md.append(D[ix])
print('morph entries', cnt, 'max', max(np.abs(x).max() for x in md))
# ---- write raw
tri = lambda q: (lambda t: t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])])(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
arrs = dict(vpos=VP[:, used].astype('<f4'), sn=sn, si=si, sw=sw_, off=offA, outp=np.array(outp, '<u2') if len(stencils) < 65536 else np.array(outp, '<u4'), uv=np.array(ouv, '<f4'), mat=om.astype('u1'), sidx=o.astype('u1'), skw=wq.astype('u1'), hairm=np.round(np.clip(hm, 0, 1) * 255).astype('u1'), mi=np.concatenate(mi).astype('<u2'), md=np.round(np.concatenate(md) / .04 * 32767).clip(-32767, 32767).astype('<i2'),
  face=np.concatenate([tri(q) for q in quads]).astype('<u4'), lash=tri(lashq).astype('<u4'), **{f'brow{i}': tri(q).astype('<u4') for i, q in enumerate(browq)}, **{f'hair_{h}': tri(q).astype('<u4') for h, q in zip(HAIRS, hairq)})
np.savez(f'{OUT}/heads.npz', **arrs); json.dump(dict(morphs=mdir, hairs=HAIRS, base=len(used), pos=len(stencils), out=len(outp), nskin=nskin, eyes=[e0, e1], arrays={k: [str(v.dtype), int(v.size)] for k, v in arrs.items()}), open(f'{OUT}/heads.json', 'w'))
for k, v in arrs.items(): v.tofile(f'{OUT}/h_{k}.bin')
print({k: v.shape for k, v in arrs.items()})
