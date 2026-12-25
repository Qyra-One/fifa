#!/usr/bin/env python3
"""Builds the original Floodlight XI athletes from the CC0 MakeHuman base mesh.

usage: build_athlete.py <makehuman/data dir> <out dir>
Produces raw arrays that tools/pack_athlete.mjs turns into the shipped binary.
"""
import sys, os, json
import numpy as np
from collections import defaultdict
from PIL import Image, ImageFilter

MH, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)

# ---------------------------------------------------------------- load base
V, VT, faces, fuv, fgrp = [], [], [], [], []
g = ''
for line in open(f'{MH}/3dobjs/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] in 'go': g = p[1]
    elif p[0] == 'f':
        c = [q.split('/') for q in p[1:]]
        faces.append([int(q[0]) - 1 for q in c]); fuv.append([int(q[1]) - 1 for q in c]); fgrp.append(g)
V = np.array(V); VT = np.array(VT); fgrp = np.array(fgrp)
F = np.array([f if len(f) == 4 else f + [f[-1]] for f in faces]); FT = np.array([f if len(f) == 4 else f + [f[-1]] for f in fuv])

_cache = {}
def target(name):
    if name not in _cache:
        idx, d = [], []
        for l in open(f'{MH}/targets/{name}.target'):
            if l[0] == '#' or not l.strip(): continue
            q = l.split(); idx.append(int(q[0])); d.append([float(x) for x in q[1:4]])
        _cache[name] = (np.array(idx, int), np.array(d).reshape(-1, 3))
    return _cache[name]

def build(race, muscle, weight, height, ideal, face):
    P = V.copy()
    def add(n, w):
        if abs(w) < 1e-4: return
        i, d = target(n); P[i] += d * w
    for r, w in race.items(): add(f'macrodetails/{r}-male-young', w)
    mus = {'averagemuscle': max(0, 1 - abs(muscle)), 'maxmuscle': max(0, muscle), 'minmuscle': max(0, -muscle)}
    wei = {'averageweight': max(0, 1 - abs(weight)), 'maxweight': max(0, weight), 'minweight': max(0, -weight)}
    for m, mw in mus.items():
        for w, ww in wei.items():
            c = mw * ww
            add(f'macrodetails/universal-male-young-{m}-{w}', c)
            add(f'macrodetails/height/male-young-{m}-{w}-' + ('maxheight' if height > 0 else 'minheight'), c * abs(height))
            add(f'macrodetails/proportions/male-young-{m}-{w}-idealproportions', c * ideal)
    for n, w in face.items():
        if n.startswith('*'):
            for s in 'lr':
                a, b = n[1:].split('/'); add(f'{a}/{s}-{b}', w)
        else: add(n, w)
    return P / 10.0

VARIANTS = [
 dict(race=dict(caucasian=.5, african=.25, asian=.25), muscle=.35, weight=-.25, height=.15, ideal=.6, face={}),
 dict(race=dict(african=1), muscle=.45, weight=-.45, height=.35, ideal=.7, face={'head/head-oval':.5,'chin/chin-prominent-incr':.3,'nose/nose-width2-incr':.35}),
 dict(race=dict(caucasian=1), muscle=.4, weight=-.3, height=.2, ideal=.6, face={'head/head-rectangular':.6,'chin/chin-width-incr':.4,'nose/nose-hump-incr':.35,'*cheek/cheek-bones-incr':.5}),
 dict(race=dict(caucasian=.7, african=.3), muscle=.55, weight=-.1, height=.1, ideal=.6, face={'head/head-square':.5,'chin/chin-prominent-incr':.5,'mouth/mouth-scale-horiz-incr':.3}),
 dict(race=dict(african=.75, caucasian=.25), muscle=.6, weight=-.15, height=.25, ideal=.6, face={'head/head-round':.3,'nose/nose-scale-horiz-incr':.3,'chin/chin-jaw-drop-incr':.35}),
 dict(race=dict(caucasian=.6, asian=.4), muscle=.25, weight=-.4, height=0.0, ideal=.6, face={'head/head-diamond':.5,'nose/nose-point-up':.4,'*cheek/cheek-volume-decr':.5}),
 dict(race=dict(caucasian=.9, asian=.1), muscle=.3, weight=-.45, height=.3, ideal=.7, face={'head/head-oval':.7,'nose/nose-greek-incr':.4,'chin/chin-triangle':.4,'*cheek/cheek-inner-decr':.4}),
 dict(race=dict(african=.5, caucasian=.3, asian=.2), muscle=.45, weight=-.2, height=-.05, ideal=.6, face={'head/head-triangular':.4,'nose/nose-curve-concave':.35,'mouth/mouth-upperlip-volume-incr':.4}),
]
for v in VARIANTS:                       # a leaner footballer's midsection and calm brow
    v['face'].setdefault('head/head-fat-decr', .45)
    v['face'].setdefault('head/head-age-decr', .1)
    v['face'].setdefault('measure/measure-shoulder-dist-decr', .55); v['face'].setdefault('torso/torso-vshape-decr', .3); v['face'].setdefault('head/head-scale-vert-incr', .12)

# ---------------------------------------------------------------- skeleton
rig = json.load(open(f'{MH}/rigs/default.mhskel')); W = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
par = {k: v['parent'] for k, v in rig['bones'].items()}
BONES = ['pelvis','spine1','spine2','chest','neck','head','jaw'] + [b + s for s in ('L','R') for b in
         ('clav','uarm','farm','hand','fingA','fingB','thigh','shin','foot','toes')]
PARENT = {'pelvis':None,'spine1':'pelvis','spine2':'spine1','chest':'spine2','neck':'chest','head':'neck','jaw':'head'}
for s in 'LR':
    PARENT.update({f'clav{s}':'chest',f'uarm{s}':f'clav{s}',f'farm{s}':f'uarm{s}',f'hand{s}':f'farm{s}',f'fingA{s}':f'hand{s}',f'fingB{s}':f'fingA{s}',
                   f'thigh{s}':'pelvis',f'shin{s}':f'thigh{s}',f'foot{s}':f'shin{s}',f'toes{s}':f'foot{s}'})
BI = {b: i for i, b in enumerate(BONES)}
direct = {'root':'pelvis','pelvis.L':'pelvis','pelvis.R':'pelvis','spine05':'spine1','spine04':'spine1','spine03':'spine2','spine02':'chest','spine01':'chest',
          'neck01':'neck','neck02':'neck','neck03':'neck','head':'head','jaw':'jaw'}
for s in 'LR':
    direct.update({f'clavicle.{s}':'clav'+s,f'shoulder01.{s}':'clav'+s,f'upperarm01.{s}':'uarm'+s,f'upperarm02.{s}':'uarm'+s,f'lowerarm01.{s}':'farm'+s,f'lowerarm02.{s}':'farm'+s,
      f'wrist.{s}':'hand'+s,f'upperleg01.{s}':'thigh'+s,f'upperleg02.{s}':'thigh'+s,f'lowerleg01.{s}':'shin'+s,f'lowerleg02.{s}':'shin'+s,f'foot.{s}':'foot'+s})
    for f in range(2, 6): direct[f'finger{f}-1.{s}'] = 'fingA'+s; direct[f'finger{f}-2.{s}'] = 'fingB'+s
    for t in range(1, 6): direct[f'toe{t}-1.{s}'] = 'toes'+s
def reduce_bone(b):
    while b not in direct: b = par[b]
    return direct[b]
SW = np.zeros((len(V), len(BONES)))
for b, l in W.items():
    r = BI[reduce_bone(b)]
    for i, w in l: SW[i, r] += w
s_ = SW.sum(1, keepdims=True); s_[s_ == 0] = 1; SW /= s_

def joints(P):
    J = {k: P[v].mean(0) for k, v in rig['joints'].items()}
    h = lambda b: J[b + '____head']
    out = {'spine1': h('spine05'), 'spine2': h('spine03'), 'chest': h('spine02'), 'neck': h('neck01'), 'head': h('head'), 'jaw': h('jaw')}
    for s in 'LR':
        out.update({'clav'+s: h('clavicle.'+s), 'uarm'+s: h('upperarm01.'+s), 'farm'+s: h('lowerarm01.'+s), 'hand'+s: h('wrist.'+s),
          'fingA'+s: np.mean([h(f'finger{f}-1.{s}') for f in range(2, 6)], 0), 'fingB'+s: np.mean([h(f'finger{f}-2.{s}') for f in range(2, 6)], 0),
          'thigh'+s: h('upperleg01.'+s), 'shin'+s: h('lowerleg01.'+s), 'foot'+s: h('foot.'+s), 'toes'+s: h('toe3-1.'+s)})
    out['pelvis'] = (out['thighL'] + out['thighR']) / 2 + np.array([0, .035, -.005])
    return np.array([out[b] for b in BONES])

def loop_smooth(Q, Fq, it=12):
    nb = defaultdict(set); cnt = defaultdict(int)
    for f in Fq:
        for a, b in zip(f, np.roll(f, -1)):
            if a != b: cnt[(min(a, b), max(a, b))] += 1
    for (a, b), c in cnt.items():
        if c == 1: nb[a].add(b); nb[b].add(a)
    k = list(nb); n = [list(nb[i]) for i in k]
    for _ in range(it): Q[k] += .5 * (np.array([Q[j].mean(0) for j in n]) - Q[k])
    return Q

def vnormals(P, Fq):
    n = np.cross(P[Fq[:, 2]] - P[Fq[:, 0]], P[Fq[:, 3]] - P[Fq[:, 1]])
    N = np.zeros_like(P)
    for k in range(4): np.add.at(N, Fq[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def adjacency(Fq):
    A = defaultdict(set)
    for f in Fq:
        for a, b in zip(f, np.roll(f, -1)):
            if a != b: A[a].add(b); A[b].add(a)
    return A

# ---------------------------------------------------------------- regions, decided on variant 0
P0 = build(**VARIANTS[0]); 
def grounded(P):
    P = P.copy(); body = np.unique(F[fgrp == 'body']); P[:, 1] -= P[body, 1].min()
    return P * (1.80 / P[body, 1].max())
P0 = grounded(P0); J0 = joints(P0); jp = {b: J0[i] for b, i in BI.items()}
bodyF = np.where(fgrp == 'body')[0]
C = P0[F].mean(1)
FW = SW[F].mean(1)                         # per-face reduced weights
def grp(names): return FW[:, [BI[n] for n in names]].sum(1)
armw = {s: grp([b+s for b in ('uarm','farm','hand','fingA','fingB')]) for s in 'LR'}
legw = {s: grp([b+s for b in ('thigh','shin','foot','toes')]) for s in 'LR'}
torso = grp(['pelvis','spine1','spine2','chest','clavL','clavR','neck'])
headw = grp(['head','jaw'])
def along(P, a, b, X):
    d = P[BI[b]] - P[BI[a]]; return ((X - P[BI[a]]) @ d) / (d @ d)
t_arm = np.where(C[:, 0] > 0, along(J0, 'uarmL', 'farmL', C), along(J0, 'uarmR', 'farmR', C))
t_thigh = np.where(C[:, 0] > 0, along(J0, 'thighL', 'shinL', C), along(J0, 'thighR', 'shinR', C))
t_shin = np.where(C[:, 0] > 0, along(J0, 'shinL', 'footL', C), along(J0, 'shinR', 'footR', C))
isarm = np.maximum(armw['L'], armw['R']) > .5
isleg = np.maximum(legw['L'], legw['R']) > .5
SLEEVE, HEM_Y = .70, jp['thighL'][1] - .015
# collar: tilted plane around the neck
neckc = jp['neck']; cn = np.array([0, .88, .47]); cn /= np.linalg.norm(cn)
collar_d = (C - (neckc + np.array([0, .035, 0]))) @ cn
isB = fgrp == 'body'
ishead = isB & (headw + FW[:, BI['neck']] > .5)
arm_sel = isarm & (np.abs(C[:, 0]) > np.abs(jp['uarmL'][0]) * .8)
jersey = isB & ((arm_sel & (t_arm < SLEEVE)) | (~arm_sel & ~(headw > .5) & (collar_d < 0) & (C[:, 1] > HEM_Y)))
SHORT = .66
shorts = isB & ~arm_sel & (C[:, 1] < HEM_Y + .13) & ((t_thigh < SHORT) | (C[:, 1] > HEM_Y - .02)) & (C[:, 1] > jp['shinL'][1])
SOCK = .14
socks = isB & isleg & (t_shin > SOCK) & (t_shin < 1.02) & (C[:, 1] > .055)
skin_head = isB & ((headw > .5) | (~arm_sel & (collar_d > -.045) & (C[:, 1] > jp['chest'][1]) & (np.abs(C[:, 0]) < .13)))
skin_arm = isB & arm_sel & (t_arm > SLEEVE - .28)
skin_leg = isB & isleg & (t_thigh > SHORT - .22) & (t_shin < SOCK + .06)
print({k: int(v.sum()) for k, v in dict(jersey=jersey, shorts=shorts, socks=socks, head=skin_head, arm=skin_arm, leg=skin_leg).items()})

ears = np.unique(np.concatenate([target(f'ears/{s}-ear-scale-incr')[0] for s in 'lr']))

# ---------------------------------------------------------------- garments
def smooth(P, idx, A, it, lam=.5, fixed=None):
    Q = P.copy(); nb = [np.fromiter(A[i], int) for i in idx]
    for _ in range(it):
        m = np.array([Q[n].mean(0) for n in nb]); Q[idx] += lam * (m - Q[idx])
    return Q

def boundary(Fq):
    cnt = defaultdict(int)
    for f in Fq:
        for a, b in zip(f, np.roll(f, -1)):
            if a != b: cnt[(min(a, b), max(a, b))] += 1
    return {k for e, c in cnt.items() if c == 1 for k in e}

GF = {'jersey': F[jersey], 'shorts': F[shorts], 'socks': F[socks]}
GI = {k: np.unique(v) for k, v in GF.items()}
GA = {k: adjacency(v) for k, v in GF.items()}
GB = {k: np.array(sorted(boundary(v))) for k, v in GF.items()}

def frame_param(P, J, side, a, b, X):
    A0, B0 = J[BI[a+side]], J[BI[b+side]]; d = B0 - A0; L = np.linalg.norm(d); d = d / L
    t = (X - A0) @ d; r = X - A0 - t[:, None] * d
    return t / L, r, d, A0, L

def drape_leg(P, Q, J, idx, side):
    """keep fabric hanging outward from the glutes / quads so the leg opening is loose"""
    sel = idx[(P[idx, 0] > 0) == (side == 'L')]
    t, r, d, A0, L = frame_param(P, J, side, 'thigh', 'shin', Q[sel])
    R = np.linalg.norm(r, axis=1); u = r / np.maximum(R[:, None], 1e-6)
    ang = np.arctan2(u[:, 0], u[:, 2]); bins = ((ang + np.pi) / (2*np.pi) * 28).astype(int) % 28
    want = R.copy()
    for k in range(28):
        m = np.where((bins == k) | (bins == (k+1) % 28) | (bins == (k-1) % 28))[0]; m = m[np.argsort(t[m])]
        cur = 0; lt = 0
        for i in m:
            if t[i] < .12: continue
            cur = max(R[i], cur - .10 * (t[i] - lt) * L); lt = t[i]; want[i] = max(want[i], cur)
    grow = np.clip((t - .15) / .5, 0, 1) * .012
    inner = (np.sign(P[sel, 0]) * u[:, 0] < -.55)
    want = np.where(inner, np.minimum(want, R + .010), want + grow)
    Q[sel] = Q[sel] + u * (want - R)[:, None]
    Q[sel, 0] = np.where((side == 'L') & (t > .02), np.maximum(Q[sel, 0], .004), np.where((side == 'R') & (t > .02), np.minimum(Q[sel, 0], -.004), Q[sel, 0]))
    return Q

def drape_torso(P, Q, J, idx, hem, armmask):
    sel = idx[~armmask]
    ax = (J[BI['spine1']] + J[BI['chest']]) / 2
    r = Q[sel] - np.array([0, 0, ax[2]]); r[:, 1] = 0; R = np.linalg.norm(r, axis=1); u = r / np.maximum(R[:, None], 1e-6)
    y = Q[sel, 1]; ang = np.arctan2(u[:, 0], u[:, 2]); nb = 36; bins = ((ang + np.pi) / (2*np.pi) * nb).astype(int) % nb
    top = J[BI['chest']][1] + .10; want = R.copy()
    for k in range(nb):
        m = np.where((bins == k) | (bins == (k+1) % nb) | (bins == (k-1) % nb))[0]; m = m[np.argsort(-y[m])]
        cur = 0; ly = top
        for i in m:
            if y[i] > top: continue
            cur = max(R[i], cur - .16 * (ly - y[i])); ly = y[i]; want[i] = max(want[i], cur)
    lateral = np.abs(u[:, 0]) > .8
    want = np.where(lateral, R + (want - R) * .7, want)
    k = np.clip((top - y) / .12, 0, 1)
    Q[sel] += u * ((want - R) * k)[:, None]
    return Q

def hem_relax(Q, kind):
    '''even out the first rings next to an opening so hems hang cleanly'''
    B0 = Q[GB[kind]].copy(); A = GA[kind]; bs = set(GB[kind]); ring = {b for a in bs for b in A[a]} - bs; ring2 = {b for a in ring for b in A[a]} - bs - ring
    for r in (ring, ring2):
        r = np.array(sorted(r))
        for _ in range(4): Q[r] += .5 * (np.array([Q[list(A[i])].mean(0) for i in r]) - Q[r])
    return Q

def garments(P, J):
    N = vnormals(P, F[isB]); out = {}
    # jersey
    i = GI['jersey']; Q = smooth(P, i, GA['jersey'], 14)
    ta = np.where(P[i, 0] > 0, along(J, 'uarmL', 'farmL', P[i]), along(J, 'uarmR', 'farmR', P[i]))
    am = (SW[i][:, [BI[b+s] for s in 'LR' for b in ('uarm','farm')]].sum(1) > .5) & (np.abs(P[i, 0]) > abs(J[BI['uarmL']][0]) * .8)
    off = np.where(am, .009 + .012 * np.clip((ta - .1) / .6, 0, 1), .010 + .017 * np.clip((J[BI['thighL']][1] + .13 - P[i, 1]) / .09, 0, 1))
    d = np.einsum('ij,ij->i', Q[i] - P[i], N[i]); Q[i] += N[i] * np.maximum(0, off - d)[:, None]
    Q = drape_torso(P, Q, J, i, None, am)
    Q2 = smooth(Q, i, GA['jersey'], 4, .4); d = np.einsum('ij,ij->i', Q2[i] - P[i], N[i]); Q2[i] += N[i] * np.maximum(0, np.where(am, .006, off - .003) - d)[:, None]; Q = Q2
    b = GB['jersey']; hem = b[P[b, 1] < J[BI['spine2']][1] - .03]; hy = J[BI['thighL']][1] - .035
    Q[i, 1] = np.maximum(Q[i, 1], hy); Q[hem, 1] = hy
    for s, sg in (('L', 1), ('R', -1)):
        a0 = J[BI['uarm'+s]]; dd = J[BI['farm'+s]] - a0; L = np.linalg.norm(dd); dd = dd / L
        bb = b[(np.sign(P[b, 0]) == sg) & (((P[b] - a0) @ dd) / L > SLEEVE - .2) & (P[b, 1] > J[BI['pelvis']][1] + .05)]
        ii = i[am & (np.sign(P[i, 0]) == sg)]; tt = (Q[ii] - a0) @ dd; Q[ii] += np.outer(np.minimum(0, SLEEVE * L + .012 - tt), dd)
        tt = (Q[bb] - a0) @ dd; Q[bb] += np.outer(SLEEVE * L + .012 - tt, dd)
    out['jersey'] = hem_relax(Q, 'jersey')
    # shorts
    i = GI['shorts']; Q = smooth(P, i, GA['shorts'], 10); off = .009
    d = np.einsum('ij,ij->i', Q[i] - P[i], N[i]); Q[i] += N[i] * np.maximum(0, off - d)[:, None]
    for s in 'LR': Q = drape_leg(P, Q, J, i, s)
    Q = smooth(Q, i, GA['shorts'], 2, .35)
    tuck = np.clip((P[i, 1] - (J[BI['thighL']][1] - .02)) / .05, 0, 1); Q[i] -= N[i] * (tuck * .007)[:, None]
    b = GB['shorts']
    for s, sg in (('L', 1), ('R', -1)):
        a0 = J[BI['thigh'+s]]; dd = J[BI['shin'+s]] - a0; L = np.linalg.norm(dd); dd = dd / L
        bb = b[(np.sign(P[b, 0]) == sg) & (((P[b] - a0) @ dd) / L > .35)]
        ii = i[np.sign(P[i, 0]) == sg]; tt = (Q[ii] - a0) @ dd; Q[ii] += np.outer(np.minimum(0, SHORT * L + .035 - tt), dd)
        tt = (Q[bb] - a0) @ dd; Q[bb] += np.outer(SHORT * L + .035 - tt, dd)
    out['shorts'] = hem_relax(Q, 'shorts')
    # socks
    i = GI['socks']; Q = smooth(P, i, GA['socks'], 5); d = np.einsum('ij,ij->i', Q[i] - P[i], N[i])
    ts = np.where(P[i, 0] > 0, along(J, 'shinL', 'footL', P[i]), along(J, 'shinR', 'footR', P[i]))
    guard = np.clip(N[i][:, 2], 0, 1) * np.exp(-((ts - .5) / .22) ** 2) * .005
    Q[i] += N[i] * (np.maximum(0, .0045 - d) + guard)[:, None]
    b = GB['socks']
    for s, sg in (('L', 1), ('R', -1)):
        a0 = J[BI['shin'+s]]; dd = J[BI['foot'+s]] - a0; L = np.linalg.norm(dd); dd = dd / L
        bb = b[(np.sign(P[b, 0]) == sg) & (((P[b] - a0) @ dd) / L < .4)]
        ii = i[np.sign(P[i, 0]) == sg]; tt = (Q[ii] - a0) @ dd; Q[ii] += np.outer(np.maximum(0, SOCK * L - .006 - tt), dd)
        tt = (Q[bb] - a0) @ dd; Q[bb] += np.outer(SOCK * L - .006 - tt, dd)
    out['socks'] = hem_relax(Q, 'socks')
    return out

# ---------------------------------------------------------------- shared topology assembly
MAT = dict(head=0, jersey=1, shorts=2, socks=3, boots=4, eyes=5, hair=6, teeth=7, hand=8, arm=9, leg=10)
class Part:
    pass
parts = []
def add_skin(sel, mat):
    """skin / eyes: split on MakeHuman uv seams"""
    key = {}; vi = []; uv = []; q = []
    for f, ft in zip(F[sel], FT[sel]):
        r = []
        for a, t in zip(f, ft):
            k = (a, t)
            if k not in key: key[k] = len(vi); vi.append(a); uv.append(VT[t])
            r.append(key[k])
        q.append(r)
    p = Part(); p.src = 'body'; p.vi = np.array(vi); p.uv = np.array(uv); p.q = np.array(q); p.mat = mat; parts.append(p); return p
add_skin(skin_head & ~skin_arm, 'head')
hand = skin_arm & (FW[:, [BI[b+s] for s in 'LR' for b in ('hand','fingA','fingB')]].sum(1) > .35)
add_skin(skin_arm & ~hand, 'arm'); add_skin(hand, 'hand'); add_skin(skin_leg & ~skin_arm, 'leg')
add_skin(np.isin(fgrp, ['helper-upper-teeth', 'helper-lower-teeth']), 'teeth')
eyeF = np.isin(fgrp, ['helper-l-eye', 'helper-r-eye']); add_skin(eyeF, 'eyes')

# kit atlas:  torso v .27-1 | sleeves L u0-.24, R u.25-.49 | shorts u.5-1 v.13-.25 | socks u.5-1 v0-.12
_t = P0[np.unique(F[jersey & ~arm_sel])]; ZC = (np.percentile(_t[:, 2], 98) + np.percentile(_t[:, 2], 2)) / 2
def kit_uv(kind, P, J, f):
    X = P[f]; c = X.mean(0)
    if kind == 'jersey':
        s = 'L' if c[0] > 0 else 'R'; t = along(J, 'uarm'+s, 'farm'+s, c[None])[0]
        w = SW[f][:, [BI['uarm'+s], BI['farm'+s]]].sum(1).mean()
        if w > .5 and abs(c[0]) > abs(J[BI['uarmL']][0]) * .8:
            tt, r, d, A0, L = frame_param(P, J, s, 'uarm', 'farm', X)
            ang = np.arctan2(r[:, 2], r @ np.cross(d, [0, 0, 1.]))        # seam under the arm
            return ang, tt / (SLEEVE + .06), 'sl'+s
        return np.arctan2(X[:, 0] / .19, (X[:, 2] - ZC) / .125), (X[:, 1] - (J[BI['thighL']][1] - .03)) / (J[BI['neck']][1] + .07 - J[BI['thighL']][1] + .03), 'torso'
    s = 'L' if c[0] > 0 else 'R'; a, b = ('thigh', 'shin') if kind == 'shorts' else ('shin', 'foot')
    tt, r, d, A0, L = frame_param(P, J, s, a, b, X)
    ang = np.arctan2(r[:, 0] * (1 if s == 'L' else -1), r[:, 2])
    return ang, tt, kind + s
def add_cloth(kind, P, J):
    key = {}; vi = []; uv = []; q = []
    for f in GF[kind]:
        ang, v, reg = kit_uv(kind, P, J, f)
        ang = np.array(ang)
        if reg == 'torso': ang = np.where(ang < -np.pi/2, ang + 2*np.pi, ang)     # seam under the right arm
        if ang.max() - ang.min() > np.pi: ang = np.where(ang > np.pi, ang - 2*np.pi, ang) if reg == 'torso' else np.where(ang < 0, ang + 2*np.pi, ang)
        u = ang / (2*np.pi)               # 0 = front, .25 = player's left, .5 = back
        if reg == 'torso': uu = u + .25; uvv = np.stack([uu, .27 + .73 * np.clip(v, 0, 1)], 1); wrap = 1
        elif reg.startswith('sl'): uvv = np.stack([(0.0 if reg == 'slL' else .25) + .24 * (np.clip(u + .5, 0, 1.4) % 1.0001), .005 + .235 * np.clip(1 - v, 0, 1)], 1)
        elif kind == 'shorts': uvv = np.stack([(.5 if reg[-1] == 'L' else .75) + .245 * np.clip((u + .5), 0, 1), .13 + .115 * np.clip(1 - v / .75, 0, 1)], 1)
        else: uvv = np.stack([(.5 if reg[-1] == 'L' else .75) + .245 * np.clip((u + .5), 0, 1), .005 + .11 * np.clip(1 - v, 0, 1)], 1)
        r = []
        for a, t in zip(f, uvv):
            k = (a, round(t[0], 3), round(t[1], 3))
            if k not in key: key[k] = len(vi); vi.append(a); uv.append(t)
            r.append(key[k])
        q.append(r)
    p = Part(); p.src = kind; p.vi = np.array(vi); p.uv = np.array(uv); p.q = np.array(q); p.mat = kind; parts.append(p)
    # folded hem: a short inner lip so openings read as fabric with thickness
    b = set(boundary(GF[kind]).__iter__()); lip = {}; lq = []
    base = len(p.vi); ext_vi = []; ext_uv = []; first = {}
    for k, i in key.items(): first.setdefault(k[0], i)
    cnt = defaultdict(int)
    for f in GF[kind]:
        for a, c in zip(f, np.roll(f, -1)):
            if a != c: cnt[(min(a, c), max(a, c))] += 1
    for f, qq in zip(GF[kind], p.q):
        for (a, c), (ia, ic) in zip(zip(f, np.roll(f, -1)), zip(qq, np.roll(qq, -1))):
            if a != c and cnt[(min(a, c), max(a, c))] == 1:
                for x, ix in ((a, ia), (c, ic)):
                    if x not in lip: lip[x] = base + len(ext_vi); ext_vi.append(x); ext_uv.append(p.uv[ix])
                lq.append([ic, ia, lip[a], lip[c]])
    p.lip0 = base; p.vi = np.concatenate([p.vi, np.array(ext_vi, int)]); p.uv = np.concatenate([p.uv, np.array(ext_uv)]); p.q = np.concatenate([p.q, np.array(lq)])
    p.lipset = np.array(ext_vi, int)
for k in ('jersey', 'shorts', 'socks'): add_cloth(k, P0, J0)

# lip offset direction: away from the opening, i.e. toward the garment interior
def lip_positions(kind, Q, J, vi):
    X = Q[vi].copy(); nbr = GA[kind]; bset = set(GB[kind])
    for n, a in enumerate(vi):
        inn = [b for b in nbr[a] if b not in bset] or list(nbr[a])
        X[n] = X[n] + (Q[inn].mean(0) - X[n]) * .55
    c = {}
    for n, a in enumerate(vi):
        if kind == 'jersey' and abs(X[n, 0]) > .23: s = 'L' if X[n, 0] > 0 else 'R'; ax = ('uarm'+s, 'farm'+s)
        elif kind == 'jersey': ax = ('spine1', 'neck')
        elif kind == 'shorts' and X[n, 1] > J[BI['thighL']][1]: ax = ('pelvis', 'spine1')
        else: s = 'L' if X[n, 0] > 0 else 'R'; ax = ('thigh'+s, 'shin'+s) if kind == 'shorts' else ('shin'+s, 'foot'+s)
        A0, B0 = J[BI[ax[0]]], J[BI[ax[1]]]; d = (B0 - A0) / np.linalg.norm(B0 - A0); r = X[n] - A0; r = r - (r @ d) * d
        X[n] -= r * (.016 / max(np.linalg.norm(r), .03))
    return X

# ---------------------------------------------------------------- boots (original lofted design)
SEC = np.array([[0.00,.20,.050,.020],[0.035,.34,.085,.006],[0.10,.41,.108,0],[0.20,.44,.116,0],[0.30,.455,.112,0],[0.40,.465,.094,0],[0.50,.485,.077,0],[0.60,.515,.064,0],
                [0.70,.535,.055,0],[0.80,.52,.047,.002],[0.88,.46,.040,.004],[0.94,.36,.033,.007],[0.98,.22,.026,.010],[1.0,.07,.020,.013]])
RING = 16
def boot(P, J, s):
    foot = np.unique(F[isB & (FW[:, [BI['foot'+s], BI['toes'+s]]].sum(1) > .6)]); X = P[foot]; X = X[X[:, 1] < .09]
    z0, z1 = X[:, 2].min() - .008, X[:, 2].max() + .010; L = z1 - z0; w = (np.percentile(X[:, 0], 99) - np.percentile(X[:, 0], 1)) + .014
    ank = J[BI['foot'+s]][0]; toe = np.median(X[X[:, 2] > z0 + .75 * L][:, 0]); sg = 1 if s == 'L' else -1
    pts, uv, wt = [], [], []
    for si, (t, hw, h, sole) in enumerate(SEC):
        cx = ank + (toe - ank) * np.clip((t - .2) / .6, 0, 1); hw = hw * w * .96
        for k in range(RING):
            a = 2*np.pi * k / RING; c, sn = np.cos(a), np.sin(a)
            x = np.sign(c) * abs(c) ** .75 * hw
            y = sole + (h - sole) * (.5 + .5 * sn) if sn > 0 else sole + (h - sole) * .5 * (1 - abs(sn) ** .55)
            if sn > 0: x *= (1 - .42 * sn ** 2 * np.clip((h - .05) / .06, 0, 1)); 
            if sn < -.2: x *= .93
            if t > .3 and t < .62 and sn < .2: x -= sg * .10 * hw * np.sin((t - .3) / .32 * np.pi) * (c * sg < 0) * np.sign(-1)   # arch
            pts.append([cx + x, y + .004, z0 + t * L]); uv.append([k / RING, t]); wt.append(np.clip((t - .66) / .12, 0, 1))
    n = len(SEC)
    for t, zz, y in ((0, z0 - .002, .045), (1, z1 + .001, .022)): pts.append([ank if t == 0 else toe, y, zz]); uv.append([.5, t]); wt.append(t)
    q = []
    for i in range(n - 1):
        for k in range(RING):
            k2 = (k + 1) % RING; q.append([i*RING+k, i*RING+k2, (i+1)*RING+k2, (i+1)*RING+k])
    for k in range(RING):
        k2 = (k+1) % RING; q.append([n*RING, k2, k, k]); q.append([n*RING+1, (n-1)*RING+k, (n-1)*RING+k2, (n-1)*RING+k2])
    pts = np.array(pts)
    # studs
    studs = [(.08,.25),(.08,-.25),(.2,.27),(.2,-.27),(.62,.33),(.62,-.33),(.74,.33),(.74,-.33),(.85,.0),(.68,0)]
    wt = list(wt); uv = list(uv); P2 = list(pts)
    for t, xx in studs:
        cx = ank + (toe - ank) * np.clip((t - .2) / .6, 0, 1); b0 = len(P2)
        for lay, (yy, rr) in enumerate(((.012, .0065), (-.006, .0045))):
            for k in range(5):
                a = 2*np.pi*k/5; P2.append([cx + xx * w + rr*np.cos(a), yy, z0 + t*L + rr*np.sin(a)]); uv.append([.9, 2.]); wt.append(np.clip((t - .66) / .12, 0, 1))
        for k in range(5): k2 = (k+1) % 5; q.append([b0+k, b0+5+k, b0+5+k2, b0+k2])
        q.append([b0+5, b0+6, b0+7, b0+8]); q.append([b0+5, b0+8, b0+9, b0+9])
    return np.array(P2), np.array(uv), np.array(wt), np.array(q)
for s in 'LR':
    p = Part(); X, p.uv, p.wt, p.q = boot(P0, J0, s); p.src = 'boot'+s; p.mat = 'boots'; p.vi = None; p.n = len(X); parts.append(p)

# ---------------------------------------------------------------- uv-space face masks
def head_frame(P, J):
    eL, eR = [P[np.unique(F[fgrp == f'helper-{s}-eye'])].mean(0) for s in 'lr']
    return eL, eR
eL, eR = head_frame(P0, J0)
SZ = 1024
def raster(sel, attr):
    img = np.zeros((SZ, SZ, attr.shape[1])); cov = np.zeros((SZ, SZ), bool)
    for f, ft in zip(F[sel], FT[sel]):
        for tri in ((0, 1, 2), (0, 2, 3)):
            a = VT[ft[list(tri)]] * SZ; a[:, 1] = SZ - a[:, 1]; A = attr[f[list(tri)]]
            x0, y0 = np.floor(a.min(0)).astype(int) - 1; x1, y1 = np.ceil(a.max(0)).astype(int) + 1
            xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, SZ)), np.arange(max(y0, 0), min(y1, SZ)))
            d = (a[1,1]-a[2,1])*(a[0,0]-a[2,0]) + (a[2,0]-a[1,0])*(a[0,1]-a[2,1])
            if abs(d) < 1e-9: continue
            px, py = xs + .5, ys + .5
            l0 = ((a[1,1]-a[2,1])*(px-a[2,0]) + (a[2,0]-a[1,0])*(py-a[2,1])) / d; l1 = ((a[2,1]-a[0,1])*(px-a[2,0]) + (a[0,0]-a[2,0])*(py-a[2,1])) / d; l2 = 1-l0-l1
            m = (l0 >= -.06) & (l1 >= -.06) & (l2 >= -.06)
            v = l0[..., None]*A[0] + l1[..., None]*A[1] + l2[..., None]*A[2]
            img[ys[m], xs[m]] = v[m]; cov[ys[m], xs[m]] = True
    return img, cov
lip = np.zeros(len(V))
for n in ('mouth-upperlip-volume-incr', 'mouth-lowerlip-volume-incr'):
    i, d = target('mouth/' + n); m = np.linalg.norm(d, axis=1); lip[i] = np.maximum(lip[i], m / m.max())
N0 = vnormals(P0, F[isB])
at = np.concatenate([P0, N0, lip[:, None]], 1)
img, cov = raster(isB & (headw + FW[:, BI['neck']] > .3), at)
X, Nn, L_ = img[..., :3], img[..., 3:6], img[..., 6]
S = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
noise = lambda s, k: np.asarray(Image.fromarray((np.random.default_rng(k).random((max(SZ//s,2),)*2)*255).astype('uint8')).resize((SZ, SZ), Image.BICUBIC)) / 255.
eye = (eL + eR) / 2; ex = abs(eL[0]); ey, ez = eye[1], eye[2]
mouth_i = np.where(lip > .5)[0]; mc = P0[mouth_i].mean(0); chin_y = P0[np.unique(F[skin_head])][:, 1]
ax = np.abs(X[..., 0]); dy = X[..., 1] - ey
# brows
t = (ax - (ex - .019)) / .047; arch = .0150 + .0065 * np.sin(np.clip(t, 0, 1) ** .8 * np.pi * .75); th = .0052 * (1 - .55 * np.clip(t, 0, 1))
brow = S(1.25, .55, np.abs(dy - arch) / th) * S(-.06, .06, t) * S(1.05, .85, t) * (X[..., 2] > ez - .01)
brow *= .55 + .45 * noise(2, 1)
# beard area: jaw, chin, moustache
C0 = np.array([0, ey, ez - .085])
BX, BY, BZ = ax, X[..., 1] - mc[1], X[..., 2] - ez
b_up = np.interp(BX, [0, .020, .030, .042, .055, .066, .075], [.006, .006, .008, .016, .028, .050, .075])      # cheek line
b_back = S(-.088, -.078, BZ + .10 * np.minimum(0, BY + .02)); b_neck = S(-.072, -.036, BY - .7 * np.maximum(0, -.050 - BZ))
b_side = S(.030, .046, BY); b_burn = 1 - b_side * S(-.056, -.068, BZ) * 0 - b_side * S(-.066, -.056, BZ)       # narrows into the sideburn
b_jaw = S(.012, -.012, BY - b_up) * b_back * b_neck * np.clip(b_burn, 0, 1)
b_mou = S(.032, .024, BX) * S(.0245 - .10 * BX, .0185 - .10 * BX, BY) * S(-.004, .003, BY) * S(-.03, -.01, BZ) * (1 - .45 * np.exp(-(BX / .0028) ** 2))
b_cor = S(.012, .006, np.abs(BX - .031)) * S(.014, .006, BY) * S(-.03, -.012, BY) * S(-.03, -.01, BZ)
b_soul = 1 - .75 * np.exp(-(((BX - .014) / .008) ** 2 + ((BY + .019) / .006) ** 2))
beard = np.maximum(np.maximum(b_jaw * b_soul, b_mou), b_cor * .85); beard *= 1 - S(.12, .35, L_)
beard *= (.62 + .38 * S(-.010, -.040, BY)) * (.92 + .16 * noise(9, 8))
# scalp / hairline
HC = np.array([0, ey + .012, ez - .092]); axis = np.array([0, np.sin(np.radians(56)), -np.cos(np.radians(56))])
def scalp(Xp):
    # natural hairline: rounded forehead edge, temple corner, sideburn in front of the ear, nape behind it
    x, y, z = np.abs(Xp[..., 0]), Xp[..., 1] - ey, Xp[..., 2] - ez
    zf = np.interp(y, [-.030, -.012, .006, .022, .040, .054, .064, .078], [-.082, -.076, -.068, -.060, -.050, -.036, -.012, .06])
    yl = np.interp(z, [-.200, -.145, -.115, -.098, -.088, -.060], [-.078, -.074, -.056, -.034, -.030, -.030])
    return S(zf + .005, zf - .006, z) * S(yl - .004, yl + .007, y) * S(.066, .058, x * 0)
hairm = scalp(X)
ear_img = np.zeros(len(V)); ear_img[ears] = 1
eimg, _ = raster(isB & (headw > .3), ear_img[:, None]); hairm *= 1 - S(.3, .8, eimg[..., 0])
lipm = S(.18, .5, L_)
def save(ch, name, blur=1.0):
    im = np.stack([np.clip(c, 0, 1) * cov for c in ch], -1); im = Image.fromarray((im * 255).astype('uint8'))
    im.filter(ImageFilter.GaussianBlur(blur)).save(f'{OUT}/{name}.png')
ear_w = np.zeros(len(V))
for sd_ in 'lr': i_, d_ = target(f'ears/{sd_}-ear-wing-incr'); ear_w[i_] = np.maximum(ear_w[i_], np.linalg.norm(d_, axis=1))
ear_w /= ear_w.max(); erim, _ = raster(isB & (headw > .3), ear_w[:, None]); earM = S(.10, .25, erim[..., 0])
beard *= 1 - earM
save([lipm, brow, beard], 'facemask', .8)
# natural hairline for the close-up heads, one value per texel
hx, hy, hz = ax + 0, X[..., 1] - ey, X[..., 2] - ez; wob = (noise(14, 11) - .5) * .007
hf = np.interp(hy, [-.040, -.020, 0, .015, .028, .038, .048, .056, .062, .068, .09], [-.074, -.070, -.062, -.052, -.038, -.032, -.032, -.025, -.010, .03, .08])
hl = np.interp(hz, [-.210, -.165, -.135, -.120, -.112, -.082, -.077, -.050], [-.080, -.078, -.060, -.020, .012, .014, -.026, -.030])
hline = S(.006, -.006, hz - hf + wob) * S(-.007, .007, hy - hl + wob) * (1 - earM); save([hline, hline, hline], 'hairline', .6)
# neutral skin detail: pores, blotches, warm nose/cheeks/ears
warm = np.exp(-(((ax - .032) / .02) ** 2 + ((X[..., 1] - (ey - .035)) / .02) ** 2)) + np.exp(-((ax / .013) ** 2 + ((X[..., 1] - (ey - .038)) / .015) ** 2)) + S(.3, .8, eimg[..., 0])
fine = noise(1, 3) * .5 + noise(3, 4) * .3 + noise(12, 5) * .2; blot = noise(40, 6)
socket = np.exp(-(((ax - ex) / .02) ** 2 + ((dy + .002) / .011) ** 2)) * .8
full = Image.fromarray((np.stack([.5 + (fine - .5) * .22 + (blot - .5) * .16, np.clip(warm * cov, 0, 1), np.clip(socket * cov, 0, 1)], -1).clip(0, 1) * 255).astype('uint8'))
full.save(f'{OUT}/skindetail.png')

# ---------------------------------------------------------------- hair: scalp patch, replicated as fur shells by the packer
hm_v = scalp(P0); hm_v[ears] = 0
hairF = skin_head & (hm_v[F].max(1) > .01) & ~np.isin(F, ears).any(1)
p = add_skin(hairF, 'hair'); mix = [{int(a): 1.} for a in p.vi]; huv = [tuple(u) for u in p.uv]; hq = [list(q) for q in p.q]
for _ in range(1):
    mid = {}; nq = []
    def m2(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid:
            d = defaultdict(float)
            for x in k:
                for kk, w in mix[x].items(): d[kk] += w / 2
            mid[k] = len(mix); mix.append(dict(d)); huv.append(tuple((np.array(huv[a]) + np.array(huv[b])) / 2))
        return mid[k]
    for q in hq:
        a, b, c, d = q; ab, bc, cd, da = m2(a, b), m2(b, c), m2(c, d), m2(d, a); m = m2(ab, cd); nq += [[a, ab, m, da], [ab, b, bc, m], [m, bc, c, cd], [da, m, cd, d]]
    hq = nq
MIX = np.zeros((len(mix), len(V)), 'f4')
for i, d in enumerate(mix):
    for k, w in d.items(): MIX[i, k] = w
col = np.unique(np.nonzero(MIX)[1]); MIX = MIX[:, col]; p.mix = (col, MIX); p.uv = np.array(huv); p.q = np.array(hq); p.vi = np.zeros(len(mix), int)
p.hairm = scalp(MIX @ P0[col])

# ---------------------------------------------------------------- emit
allq, uv, mat, sidx, sw, hairw, rest = [], [], [], [], [], [], []
off = 0; ranges = []
for p in parts:
    n = p.n if p.vi is None else len(p.vi)
    allq.append(p.q + off); uv.append(p.uv); mat.append(np.full(n, MAT[p.mat]))
    if p.vi is None:
        w = np.zeros((n, len(BONES))); s = p.src[-1]; w[:, BI['foot'+s]] = 1 - p.wt; w[:, BI['toes'+s]] = p.wt
    else:
        w = SW[p.vi].copy() if p.mat != 'hair' else p.mix[1] @ SW[p.mix[0]]
        if p.mat == 'eyes': w[:] = 0; w[:, BI['head']] = 1
        if p.mat == 'teeth': 
            up = np.isin(p.vi, np.unique(F[fgrp == 'helper-upper-teeth'])); w[:] = 0; w[up, BI['head']] = 1; w[~up, BI['jaw']] = 1
        if p.mat == 'jersey':   # the tail of the shirt follows hips more than thighs
            for s in 'LR': m = w[:, BI['thigh'+s]] * .75; w[:, BI['pelvis']] += m; w[:, BI['thigh'+s]] -= m
        if p.mat == 'socks':
            for s in 'LR': m = w[:, BI['toes'+s]]; w[:, BI['foot'+s]] += m; w[:, BI['toes'+s]] = 0
    o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww /= ww.sum(1, keepdims=True); sidx.append(o); sw.append(ww)
    hairw.append(p.hairm if p.mat == 'hair' else (hm_v[p.vi] if p.mat == 'head' else np.zeros(n)))
    ranges.append([p.mat, off, n]); off += n
Q = np.concatenate(allq); tris = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); tris = tris[(tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])]
uv = np.concatenate(uv).astype('f4'); mat = np.concatenate(mat).astype('f4')
print('verts', off, 'tris', len(tris), ranges)
allpos, alljoint = [], []
for vi, spec in enumerate(VARIANTS):
    P = grounded(build(**spec)); J = joints(P); G = garments(P, J); chunks = []
    for p in parts:
        if p.mat == 'hair': chunks.append(p.mix[1] @ P[p.mix[0]])
        elif p.src in ('body',): chunks.append(P[p.vi])
        elif p.src in G:
            X = G[p.src][p.vi].copy(); X[p.lip0:] = lip_positions(p.src, G[p.src], J, p.lipset); chunks.append(X)
        else: chunks.append(boot(P, J, p.src[-1])[0])
        if p.mat == 'eyes' :
            for s, sg in (('l', 1), ('r', -1)):
                m = np.sign(chunks[-1][:, 0]) == sg; c = chunks[-1][m]; ctr = (c.max(0) + c.min(0)) / 2; R = (c.max(0) - c.min(0))[0] / 2
                k = np.where(m)[0] + sum(len(c_) for c_ in chunks[:-1])
                if vi == 0: uv[k] = np.stack([(c[:, 0] - ctr[0]) / R, (c[:, 1] - ctr[1]) / R], 1); 
    allpos.append(np.concatenate(chunks)); alljoint.append(J)
POS = np.stack(allpos).astype('f4')
POS.tofile(f'{OUT}/pos.f32'); uv.tofile(f'{OUT}/uv.f32'); mat.tofile(f'{OUT}/mat.f32'); np.concatenate(hairw).astype('f4').tofile(f'{OUT}/hair.f32')
np.concatenate(sidx).astype('u1').tofile(f'{OUT}/sidx.u8'); np.concatenate(sw).astype('f4').tofile(f'{OUT}/sw.f32'); tris.astype('u4').tofile(f'{OUT}/tris.u32')
json.dump(dict(bones=BONES, parent=[-1 if PARENT[b] is None else BI[PARENT[b]] for b in BONES], joints=np.stack(alljoint).round(5).tolist(), nv=off, variants=len(VARIANTS), ranges=ranges, mat=MAT), open(f'{OUT}/meta.json', 'w'))
for b in ('pelvis','spine1','spine2','chest','neck','head','uarmL','farmL','handL','thighL','shinL','footL','toesL'): print(b, alljoint[0][BI[b]].round(3))
