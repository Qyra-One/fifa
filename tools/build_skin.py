#!/usr/bin/env python3
"""Bakes the CC0 photographic skins into game textures. usage: build_skin.py <mh data> <tmp> <ara3d-data/assets> <public/assets>"""
import sys, json, numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
import build_athlete as B
AS, PUB = sys.argv[3] + '/textures/', sys.argv[4]; N = 2048
ld = lambda n: np.asarray(Image.open(AS + n + '.jpg').convert('RGB')).astype(float) / 255
gb = lambda a, r: ndimage.gaussian_filter(a.astype('f4'), r if a.ndim == 2 else (r, r, 0))
# visible skin only: head, arms, hands, lower legs. Everything under the kit is flattened.
m = Image.new('L', (N, N), 0); d = ImageDraw.Draw(m)
for sel in (B.skin_head, B.skin_arm, B.skin_leg):
    for ft in B.FT[sel]: d.polygon([tuple((x * N, (1 - y) * N)) for x, y in B.VT[ft]], fill=255)
hd = Image.new('L', (N, N), 0); dh = ImageDraw.Draw(hd)
for ft in B.FT[B.skin_head]: dh.polygon([tuple((x * N, (1 - y) * N)) for x, y in B.VT[ft]], fill=255)
mask = np.asarray(m.filter(ImageFilter.MaxFilter(9))).astype(float)[..., None] / 255; head = np.asarray(hd.filter(ImageFilter.MaxFilter(5))) > 0
out = {}; stub = []; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); hs = []
for k, pre in (('C', 'caucasian'), ('A', 'african')):
    y, o, h = ld(f'skin_young_{pre}_male_bare'), ld(f'skin_middleage_{pre}_male_bare'), ld(f'skin_young_{pre}_male'); a = y * .55 + o * .45
    cheek = a[1000:1150, 1700:1760].reshape(-1, 3); mean = np.median(cheek, 0); body = a * mask + mean * (1 - mask)
    # even out the baked cavity light a little; keep freckles, veins and redness
    L = body.mean(-1); low = gb(L, 90); body = body * np.clip((mean.mean() / np.maximum(low, .05)), .8, 1.3)[..., None] ** .45
    Image.fromarray((body.clip(0, 1) * 255).astype('u1')).save(f'{PUB}/skin{k}.jpg', quality=86); out[k] = [float(x) for x in lin(np.median(body[1000:1150, 1700:1760].reshape(-1, 3), 0))]
    s = np.clip((y.mean(-1) - h.mean(-1)) / np.maximum(y.mean(-1), .05), 0, 1) * head; stub.append(np.clip(s * (1.9 if k == 'C' else 1.25), 0, 1)); g = (a.mean(-1)); hs.append((g - gb(g, 5)) / mean.mean())
det = np.stack([np.clip(.5 + (hs[0] + hs[1] * .7) * 1.6 * mask[..., 0], 0, 1), np.clip(.5 + (hs[1] - hs[0] * .3) * 1.4 * head - .10 * np.maximum(stub[0], stub[1]) * 0, 0, 1), np.asarray(Image.open(sys.argv[2] + '/hairline.png').convert('L').resize((N, N), Image.BICUBIC)).astype(float) / 255], -1); Image.fromarray((det * 255).astype('u1')).save(f'{PUB}/skindetail.jpg', quality=88)
br = Image.new('L', (1024, 1024)); 
for i, b in enumerate(('009', '012', '008', '004')): br.paste(Image.open(AS + f'eyebrows_eyebrow{b}.png').convert('RGBA').getchannel('A').resize((512, 512), Image.LANCZOS), ((i % 2) * 512, (i // 2) * 512))
la = Image.open(AS + 'eyelashes_eyelashes01.png').convert('RGBA').getchannel('A').resize((1024, 1024), Image.LANCZOS); Image.merge('RGB', (br, la, la)).save(f'{PUB}/facecards.png', optimize=True)
for h in open('tools/hair.txt').read().split():
    try: t = Image.open(AS + f'hair_{h}_dye.png').convert('RGBA'); al = t.getchannel('A')
    except FileNotFoundError: t = Image.open(AS + f'hair_{h}_dye.jpg').convert('RGBA'); al = t.getchannel('A')
    src = AS + f'hair_{h}.png'
    import os
    if os.path.exists(src): al = Image.open(src).convert('RGBA').getchannel('A').resize(t.size)
    a = np.asarray(t.convert('L')).astype(float); A = np.asarray(al).astype(float) / 255; w = A > .3; a = a / max(1, np.median(a[w])) * 128; f = gb(a * w, 6) / np.maximum(gb(w.astype(float), 6), .02); a = np.where(w, a, f)
    print(h, t.size, 'alpha', round(A.mean(), 2)); Image.merge('RGB', (Image.fromarray(a.clip(0, 255).astype('u1')), al, al)).resize((1024, 1024), Image.LANCZOS).save(f'{PUB}/hair_{h}.webp', quality=88)
json.dump(out, open(sys.argv[2] + '/skin.json', 'w')); print(out)
