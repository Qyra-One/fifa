"""Delivery stage: takes flat synthetic reads and performs them.

Real commentators climb about an octave when a goal goes in. The raw reads do not, so this lifts pitch, widens
the melody, adds vocal effort (brightness, drive, a little formant rise) and sets the level by how excited the line is.

python voice.py <raw dir of float32 24 kHz> <out dir> <manifest.json> [part parts]
"""
import json, os, subprocess, sys
import numpy as np
import parselmouth
from parselmouth.praat import call

SR = 24000
# style: median pitch as a multiple of the calm read, melody width, tape-speed share of the lift, loudness, brightness dB, drive
PLAN = {
    'calm': dict(up=1.00, wide=1.12, tape=1.000, lufs=-19.0, tilt=2.0, drive=1.0),
    'up': dict(up=1.28, wide=1.18, tape=1.030, lufs=-16.5, tilt=4.0, drive=1.6),
    'shout': dict(up=1.66, wide=1.15, tape=1.060, lufs=-14.0, tilt=6.5, drive=2.6),
}
BASE = {'L': 132.0, 'A': 117.0}


def stretch(l):
    """how far the middle of the line is drawn out"""
    if l['cat'] == 'goalroar': return 2.1
    if l['cat'].startswith('nmgoal') and l['id'].endswith('_0'): return 1.45
    return 1.12 if l['style'] == 'shout' else 1


def perform(x, style, who, k=1):
    P = PLAN[style]
    s = parselmouth.Sound(x.astype(np.float64), SR)
    man = call(s, 'To Manipulation', 0.01, 70, 420)
    tier = call(man, 'Extract pitch tier')
    n = call(tier, 'Get number of points')
    if n > 3:
        t = np.array([call(tier, 'Get time from index', i + 1) for i in range(n)])
        f = np.array([call(tier, 'Get value at index', i + 1) for i in range(n)])
        st = 12 * np.log2(f / np.median(f))
        st = np.clip(st, -7, 7)                                    # octave slips in the pitch track
        rel = (t - t[0]) / max(t[-1] - t[0], .2)
        goal = BASE[who] * P['up'] / P['tape']
        shape = 0
        if style == 'shout': shape = 2.2 * np.sin(np.pi * np.clip(rel * .9 + .08, 0, 1)) - .6      # climbs, holds, only just falls
        elif style == 'up': shape = 1.2 * np.sin(np.pi * np.clip(rel * .8 + .1, 0, 1)) - .4
        hz = goal * 2 ** ((st * P['wide'] + shape) / 12)
        hz = np.clip(hz, 70, 400 if style == 'shout' else 330)
        call(tier, 'Remove points between', 0, s.duration + 1)
        for a, b in zip(t, hz): call(tier, 'Add point', float(a), float(b))
        call([tier, man], 'Replace pitch tier')
        if k > 1:
            d = call('Create DurationTier', 'd', 0, s.duration)
            for at, v in ((0, 1), (.18, 1), (.38, k), (.8, k), (.97, 1), (1, 1)): call(d, 'Add point', at * s.duration, v)
            call([d, man], 'Replace duration tier')
        x = call(man, 'Get resynthesis (overlap-add)').values[0]
    return x.astype(np.float32), P


def main():
    raw, out, man = sys.argv[1:4]
    part, parts = (int(v) for v in (sys.argv[4:6] or (0, 1)))
    os.makedirs(out, exist_ok=True)
    for k, l in enumerate(json.load(open(man))):
        if k % parts != part: continue
        src, dst = f"{raw}/{l['id']}.f32", f"{out}/{l['id']}.mp3"
        if os.path.exists(dst) or not os.path.exists(src): continue
        x, P = perform(np.fromfile(src, np.float32), l['style'], l['v'], stretch(l))
        g = P['drive']
        fx = [f"asetrate={round(SR * P['tape'])}", f'aresample={SR}',
              'silenceremove=start_periods=1:start_threshold=-46dB', 'areverse', 'silenceremove=start_periods=1:start_threshold=-46dB', 'areverse',
              'highpass=f=90', f"equalizer=f=2600:t=q:w=0.9:g={P['tilt']}", 'equalizer=f=320:t=q:w=1.2:g=-1.5',
              f'acompressor=threshold=-22dB:ratio={2.5 + g}:attack=5:release=90:makeup={1.6 + g * .5}',
              *([f'volume={g * .8:.2f}', 'asoftclip=type=tanh'] if g > 1 else []),
              'apad=pad_dur=0.03']
        pre = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', ','.join(fx), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                             input=x.tobytes(), capture_output=True, check=True).stdout
        y = np.frombuffer(pre, np.float32).copy()
        w = SR // 20; e = np.array([np.mean(y[i:i + w] ** 2) for i in range(0, max(1, len(y) - w), w)]); e = e[e > e.max() * .02]
        y *= 10 ** ((P['lufs'] + 1.0) / 20) / max(np.sqrt(e.mean()), 1e-4)        # speech level, silence ignored
        pk = np.abs(y).max(); y = np.tanh(y * 1.05) if pk > .85 else y
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', dst], input=y.astype(np.float32).tobytes(), check=True)
    print('done', part)


if __name__ == '__main__': main()
