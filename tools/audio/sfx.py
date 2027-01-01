"""Effets sonores entièrement synthétisés (bruit filtré, modulation, cordes pincées, formants) + quelques phrases orchestrales.
sfx.py <sortie> [nom...]"""
import sys, zlib
from midi import *
from scipy import signal as sg

T = lambda d: np.arange(int(d * SR)) / SR
R = lambda: np.random.default_rng(SEED)
SEED = 1


def nz(d, k=0): return np.random.default_rng(SEED + k).normal(size=int(d * SR))
def env(d, a=.003, p=3.0, hold=0): t = T(d); e = np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a - hold) * p / max(1e-3, d - hold)); n = min(len(e), int(.01 * SR)); e[-n:] *= np.linspace(1, 0, n); return e
def filt(x, lo=None, hi=None, o=2):
    if lo and hi: s = sg.butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = sg.butter(o, lo, 'high', fs=SR, output='sos')
    else: s = sg.butter(o, hi, 'low', fs=SR, output='sos')
    return sg.sosfilt(s, x)
def sweep(x, f0, f1, q=2.0, kind='band', pw=1.0):  # filtre balayé par blocs
    n = len(x); B = 256; y = np.zeros(n); zi = None; 
    for i in range(0, n, B):
        k = (i / n) ** pw; f = f0 * (f1 / f0) ** k; f = min(f, SR * .45); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
        b = [al, 0, -al] if kind == 'band' else ([(1 - c) / 2, 1 - c, (1 - c) / 2] if kind == 'low' else [(1 + c) / 2, -(1 + c), (1 + c) / 2]); a = [1 + al, -2 * c, 1 - al]; zi = np.zeros(2) if zi is None else zi
        y[i:i + B], zi = sg.lfilter(np.array(b) / a[0], np.array(a) / a[0], x[i:i + B], zi=zi)
    return y
def tone(f, d, shape='sin', vib=0, vr=6):  # f : constante ou tableau
    t = T(d); f = np.asarray(f, float); f = np.interp(np.linspace(0, 1, len(t)), np.linspace(0, 1, len(f)), f) if f.ndim else np.full(len(t), float(f)); f = f * (1 + vib * np.sin(2 * np.pi * vr * t)); ph = np.cumsum(f) / SR
    return np.sin(2 * np.pi * ph) if shape == 'sin' else 2 * (ph % 1) - 1 if shape == 'saw' else np.sign(np.sin(2 * np.pi * ph)) if shape == 'sq' else 2 * np.abs(2 * (ph % 1) - 1) - 1
def gl(a, b, d, p=1): return a * (b / a) ** (np.linspace(0, 1, int(d * SR)) ** p)
def mix(*L):
    n = max(int(o * SR) + len(x) for o, x in L); y = np.zeros(n)
    for o, x in L: i = int(o * SR); y[i:i + len(x)] += x
    return y
def verb(x, d=.8, w=.25, hi=5000): n = int(d * SR); ir = filt(nz(d, 9), 200, hi) * np.exp(-np.linspace(0, 6.5, n)); ir /= np.sqrt((ir ** 2).sum()); y = sg.fftconvolve(np.concatenate([x, np.zeros(n)]), ir)[:len(x) + n]; z = np.concatenate([x, np.zeros(n)]); return z + y * w
def metal(f, d, k=(1, 2.76, 5.4, 8.93, 11.34), p=5): t = T(d); return sum(np.sin(2 * np.pi * f * q * t + i) * np.exp(-t * p * (1 + i * .7)) / (1 + i * .6) for i, q in enumerate(k))
def pluck(f, d, br=.5):
    n = int(SR / f); b = filt(nz(n / SR, 3)[:n] if n > 30 else np.random.default_rng(3).normal(size=n), hi=3000 + 9000 * br); y = np.zeros(int(d * SR)); y[:n] = b
    a = np.zeros(n + 2); a[0] = 1; a[n] = -.498; a[n + 1] = -.498; return sg.lfilter([1], a, y)
def voice(f, d, F=((700, 1.), (1200, .6), (2600, .25)), rough=.3):
    s = tone(f, d, 'saw') * (1 + rough * filt(nz(d, 4), hi=70) * 4) + nz(d, 5) * .10 * rough * 3; return sum(g * filt(s, c * .82, c * 1.18) for c, g in F)
sat = lambda x, k=2: np.tanh(x * k) / np.tanh(k)
def gm(prog, text, bpm=120, vol=100, drum=None):
    s = Song(bpm, 1)
    for p, tx, v in (prog if isinstance(prog, list) else [(prog, text, vol)]): s.line(s.inst(p, 110, 64, 80), 0, tx, v)
    for k, pat, v in drum or []: s.hits(s.inst(48, 110, 64, 60, drum=True) if 9 not in s.ev else 9, 0, pat, k, .25, v)
    x = s.render(.8).mean(1); i = np.nonzero(np.abs(x) > .002)[0]; x = x[i[0]:i[-1]]; n = min(len(x), int(.25 * SR)); x[-n:] *= np.linspace(1, 0, n); return x


S = dict(
    click=lambda: mix((0, filt(nz(.05), 900, 5000) * env(.05, .001, 7) * .5), (0, tone(gl(880, 420, .07), .07) * env(.07, .001, 6)), (.012, metal(1400, .09, p=40) * .12)),
    close=lambda: mix((0, tone(gl(520, 240, .09), .09) * env(.09, .001, 5)), (0, filt(nz(.07), 400, 2500) * env(.07, .001, 6) * .5)),
    deny=lambda: mix((0, tone(170, .11, 'tri') * env(.11, .004, 3)), (.11, tone(128, .16, 'tri') * env(.16, .004, 3))),
    buy=lambda: verb(mix((0, metal(1850, .3, p=14) * .6), (.05, metal(2450, .35, p=12) * .7), (.11, metal(3100, .4, p=11) * .5), (0, filt(nz(.05), 2000, 9000) * env(.05) * .3)), .35, .15),
    coin=lambda: mix((0, metal(2250, .22, p=18) * .6), (.045, metal(3000, .32, p=13))),
    levelup=lambda: gm([(9, 'C6:.25 E6:.25 G6:.25 C7:1', 104), (46, 'C5:.25 E5:.25 G5:.25 C6:1', 96), (48, 'C5+E5+G5:1.8', 54)], '', 150),
    chest=lambda: verb(mix((0, sweep(nz(.34), 260, 900, 5) * env(.34, .08, 2) * 1.6), (.0, tone(gl(90, 150, .3), .3, 'saw') * env(.3, .1, 2) * .10), (.30, filt(nz(.12), 120, 900) * env(.12) * 1.2), *[(.36 + i * .05, metal(f, .5, p=9) * .35) for i, f in enumerate((1568, 1976, 2349, 3136, 3951))]), .7, .3),
    merge=lambda: verb(mix((0, metal(620, .7, p=6) * .9), (0, filt(nz(.06), 1500, 8000) * env(.06) * .8), (.16, metal(930, .8, p=5) * .6), (.2, tone(gl(300, 1400, .5), .5) * env(.5, .3, 2) * .35)), .8, .3),
    equip=lambda: mix((0, filt(nz(.10), 800, 5200) * env(.10, .01, 4) * .8), (.05, metal(1250, .22, p=18) * .6), (.03, tone(gl(190, 90, .12), .12) * env(.12) * .8)),
    recruit=lambda: gm([(60, 'G4:.5 C5:.5 E5:.5 G5:1.5', 112), (56, '-:1.5 C5+E5:1.5', 84), (48, 'C4+G4:3', 70)], '', 132, drum=[(38, 'xx.xx.X.', 70), (49, '......X.', 84)]),
    bow=lambda: mix((0, pluck(150, .14, .6) * env(.14, .001, 4) * 1.2), (.005, sweep(nz(.16), 4200, 1300, 3) * env(.16, .01, 4) * .9)),
    bow2=lambda: mix((0, pluck(105, .16, .4) * env(.16, .001, 4) * 1.3), (.005, sweep(nz(.2), 2800, 800, 3) * env(.2, .01, 4) * .8)),
    arrowhit=lambda: mix((0, filt(nz(.05), 500, 3200) * env(.05, .0008, 6)), (0, tone(gl(260, 120, .08), .08) * env(.08, .001, 5) * .9)),
    sword=lambda: mix((0, sweep(nz(.16), 1200, 6000, 2.5) * env(.16, .05, 3) * .8), (.09, metal(1720, .4, (1, 1.47, 2.32, 3.1, 4.8), 12) * .5), (.09, filt(nz(.05), 2500, 9000) * env(.05) * .7)),
    sword2=lambda: mix((0, sweep(nz(.14), 1600, 7000, 3) * env(.14, .04, 3)), (.07, metal(2350, .25, (1, 1.47, 2.32, 3.1), 17) * .35)),
    hammer=lambda: mix((0, tone(gl(150, 46, .28), .28) * env(.28, .001, 4) * 1.3), (0, filt(nz(.14), 90, 1600) * env(.14, .001, 5)), (.005, metal(340, .3, p=14) * .35)),
    bite=lambda: mix((0, filt(nz(.05), 700, 4500) * env(.05, .002, 5)), (.05, filt(nz(.07, 2), 300, 2600) * env(.07, .002, 5) * 1.2), (0, voice(gl(190, 90, .16), .16, rough=.8) * env(.16, .01, 3) * 1.4)),
    fire=lambda: verb(mix((0, sweep(nz(.6), 300, 1500, .8, pw=.5) * env(.6, .07, 3.4) * 1.3), (0, filt(nz(.6, 2), hi=260) * env(.6, .03, 3.4) * 1.2), (.02, filt(nz(.5, 3) * (np.random.default_rng(2).random(int(.5 * SR)) > .996), 900, 7000) * 5 * env(.5))), .4, .12),
    explosion=lambda: verb(sat(mix((0, tone(gl(130, 30, .8), .8) * env(.8, .002, 4.2) * 1.5), (0, sweep(nz(1.0), 3200, 160, .7, 'low', .5) * env(1.0, .002, 4.6) * 1.5), (.04, filt(nz(.7, 5) * (np.random.default_rng(4).random(int(.7 * SR)) > .994), 300, 5000) * 3 * env(.7))), 1.8), .9, .25, 2600),
    ice=lambda: verb(mix((0, filt(nz(.09), 3000, 11000) * env(.09, .001, 5) * .7), *[(.012 * i + .03 * (i % 3), metal(f, .42, (1, 2.1, 3.3), 12) * .3) for i, f in enumerate((2093, 2637, 3322, 3951, 4699, 5588))]), .7, .3, 9000),
    thunder=lambda: verb(sat(mix((0, filt(nz(.08), 1200, 12000) * env(.08, .0006, 5) * 2), (.02, sweep(nz(1.1), 5000, 110, .7, 'low', .35) * env(1.1, .002, 3.6) * (1 + .7 * filt(nz(1.1, 6), hi=18) * 9) * 1.3), (0, tone(gl(90, 34, .7), .7) * env(.7, .002, 3))), 1.7), 1.1, .3, 2400),
    arcane=lambda: verb(mix((0, tone(gl(320, 980, .5), .5, vib=.03, vr=17) * env(.5, .12, 3) * .6), (.03, tone(gl(482, 1480, .5), .5, vib=.03, vr=13) * env(.5, .12, 3) * .4), (.0, sweep(nz(.5), 900, 5000, 5) * env(.5, .15, 3) * .6), (.28, metal(1318, .6, p=7) * .25)), .8, .35),
    holy=lambda: gm([(52, 'C5+G5+E6:1.4', 100), (14, 'C6:1.4', 84), (9, 'G6:.12 C7:.12 E7:1', 74)], '', 120),
    heal=lambda: gm([(46, 'F5:.12 A5:.12 C6:.12 F6:.12 A6:.12 C7:1', 96), (52, 'F5+C6:1.5', 66), (9, '-:.36 F6:.2 C7:1', 58)], '', 120),
    dark=lambda: verb(mix((0, tone(gl(210, 62, .7), .7, 'saw', .02, 9) * env(.7, .05, 3) * .30), (0, sweep(nz(.7), 1400, 220, 2.5) * env(.7, .08, 3)), (.05, voice(gl(120, 74, .6), .6, ((340, 1.), (760, .6)), .7) * env(.6, .1, 3) * 1.6)), .9, .35, 2600),
    poison=lambda: verb(mix(*[(.045 * i, tone(gl(180 + 53 * (i * 7 % 5), 420 + 90 * (i * 3 % 4), .09), .09) * env(.09, .01, 4) * .8) for i in range(9)], (0, sweep(nz(.6), 1900, 600, 1.3) * env(.6, .1, 3) * .6)), .4, .2),
    wind=lambda: sweep(nz(.5), 380, 2600, 1.6, pw=.8) * env(.5, .18, 3.4),
    wing=lambda: mix((0, sweep(nz(.2), 900, 260, 1.5) * env(.2, .06, 3)), (.24, sweep(nz(.22, 2), 1000, 240, 1.5) * env(.22, .07, 3))),
    summon=lambda: verb(mix((0, tone(gl(98, 196, .9), .9, 'tri', .01) * env(.9, .35, 2.4) * .8), (0, tone(gl(147, 294, .9), .9, 'tri', .01) * env(.9, .35, 2.4) * .6), (0, sweep(nz(.9), 300, 3400, 3) * env(.9, .5, 2.4) * .7), (.55, metal(784, .7, p=6) * .35)), .9, .35),
    cannon=lambda: verb(sat(mix((0, tone(gl(170, 38, .5), .5) * env(.5, .001, 4.6) * 1.7), (0, sweep(nz(.5), 4500, 200, .7, 'low', .4) * env(.5, .001, 5) * 1.6)), 2), .8, .22, 2400),
    ballista=lambda: mix((0, pluck(74, .3, .4) * env(.3, .001, 4) * 1.5), (0, filt(nz(.05), 200, 2400) * env(.05)), (.02, sweep(nz(.26), 3200, 700, 2.5) * env(.26, .02, 4) * .9)),
    quake=lambda: verb(sat(mix((0, tone(gl(78, 28, 1.1), 1.1) * env(1.1, .002, 3) * 1.6), (0, filt(nz(1.1), hi=240) * env(1.1, .01, 3) * (1 + 6 * filt(nz(1.1, 3), hi=14)) * 2), *[(.1 + .07 * i, filt(nz(.07, i), 250, 1900) * env(.07) * .8) for i in range(8)]), 1.5), .8, .2, 1800),
    roar=lambda: verb(sat(voice(np.concatenate([gl(95, 150, .2), gl(150, 62, .6)]), .8, ((420, 1.), (900, .8), (1900, .4), (2900, .2)), 1.1) * env(.8, .09, 2.6) * 4, 2), .7, .25, 3000),
    bossroar=lambda: verb(sat(mix((0, voice(np.concatenate([gl(60, 104, .35), gl(104, 38, 1.15)]), 1.5, ((300, 1.), (680, .9), (1500, .5), (2500, .25)), 1.3) * env(1.5, .16, 2.2) * 4), (0, filt(nz(1.5, 7), 60, 420) * env(1.5, .2, 2.2) * .8), (0, tone(gl(52, 30, 1.5), 1.5) * env(1.5, .1, 2.2) * .7)), 2), 1.3, .35, 2600),
    goblin=lambda: voice(np.concatenate([gl(330, 520, .09), gl(520, 250, .17)]), .26, ((820, 1.), (1650, .8), (3000, .35)), .7) * env(.26, .012, 3) * 3,
    skeleton=lambda: mix(*[(.028 * i + .01 * (i * 7 % 3), filt(tone(1250 - 90 * (i * 5 % 7), .035, 'tri') + nz(.035, i) * .25, 500, 5000) * env(.035, .001, 5) * (1 - i * .07)) for i in range(10)]),
    splat=lambda: mix((0, sweep(nz(.24), 1700, 240, 1.3) * env(.24, .004, 4)), (.02, tone(gl(300, 85, .16), .16) * env(.16, .004, 4)), (.10, tone(gl(200, 420, .07), .07) * env(.07) * .5)),
    wallhit=lambda: mix((0, tone(gl(120, 52, .2), .2) * env(.2, .001, 4) * 1.3), (0, filt(nz(.18), 140, 1500) * env(.18, .001, 5)), *[(.05 + .035 * i, filt(nz(.03, i + 2), 900, 4200) * env(.03) * .35) for i in range(5)]),
    horn=lambda: gm([(60, 'D4:.5 A4:2', 116), (57, 'D3:.5 D4:2', 100), (60, '-:.5 D4:2', 96)], '', 110),
    victory=lambda: gm([(56, 'D5:.33 D5:.33 D5:.34 A5:1 F#5:.5 A5:1.7', 104), (60, 'F#4:1 A4+D5:1.5 A4+D5:1.7', 104), (57, 'D3:1 A3:1.5 D3+A3:1.7', 98), (48, '-:1 D4+F#4+A4:3.2', 74)], '', 126, drum=[(38, 'xxx.X...x.X.....', 76), (49, '....X.....X.....', 88), (36, 'x...X.....X.....', 100)]),
    defeat=lambda: gm([(60, 'A4:1 F4:1 D4:1 C#4:2.4', 92), (48, 'D4+F4:2 Bb3+D4:1 A3+C#4:2.4', 88), (42, 'D3:2 Bb2:1 A2:2.4', 96), (47, 'D2:3 A2:1', 100)], '', 84),
    star=lambda: verb(mix(*[(i * .035, metal(f, .4, (1, 2.0, 3.01), 9) * .4) for i, f in enumerate((1760, 2217, 2637, 3520))]), .6, .35, 9000),
    lute=lambda: gm([(24, 'D4+A4+D5+F#5:.5 E5:.25 F#5:.25 A5:1', 108), (105, 'D5:.5 -:.5 D5:1', 60)], '', 132),
    page=lambda: mix((0, sweep(nz(.13), 2400, 6500, 1.2) * env(.13, .04, 3) * .8), (.08, filt(nz(.05, 3), 1500, 6000) * env(.05) * .4)),
)
if __name__ == '__main__':
    for n in sys.argv[2:] or list(S):
        globals()['SEED'] = zlib.crc32(n.encode()) % 9999; x = S[n](); assert np.isfinite(x).all(), n; x = filt(x, 28); write(x.astype(np.float32), f'{sys.argv[1]}/{n}.mp3', '80k', .9); print(n, round(len(x) / SR, 2), end='  ', flush=True)
    print()
