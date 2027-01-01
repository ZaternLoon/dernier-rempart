"""Musiques originales de Dernier Rempart. music.py <sortie> [morceau...]
Chaque boucle est jouée deux fois et l'on garde le second passage : la réverbération de la fin retombe sur le début."""
import sys
from midi import *

STR, TREM, PIZZ, HARP, TIMP, CHOIR, TPT, TBN, HORN, BRASS, FLUTE, PICC, SHAKU, LUTE, DULC, SITAR, ORGAN, CELLO, BASS, BELLS, TAIKO, OBOE, CLAR, MUSICB = 48, 44, 45, 46, 47, 52, 56, 57, 60, 61, 73, 72, 77, 24, 15, 104, 19, 42, 43, 14, 116, 68, 71, 10


def pad(s, c, t, prog, beats, v=60, oct=0, voices=3):
    last = None
    for ch in prog.split():
        r, q = chord(ch); ns = [r + 12 * oct + i for i in q[:voices]]
        if last: ns = [min((n + 12 * k for k in (-1, 0, 1)), key=lambda p: abs(p - sum(last) / len(last))) for n in ns]
        for n in ns: s.n(c, t, beats, n, v)
        last = ns; t += beats
    return t


def theme():
    s = Song(98); fl = s.inst(FLUTE, 92, 72, 85); ob = s.inst(OBOE, 70, 54, 80); hn = s.inst(HORN, 88, 46, 90); st = s.inst(STR, 62, 64, 90); hp = s.inst(HARP, 92, 84, 70); lu = s.inst(LUTE, 74, 40, 50); ba = s.inst(BASS, 84, 64, 50); tm = s.inst(TIMP, 70, 60, 80); ch = s.inst(CHOIR, 46, 70, 100); dr = s.inst(0, 60, 64, 60, drum=True)
    A = 'Dm C Bb C Dm F Gm A'; B = 'F C Dm Bb F C A Dm'
    mA = 'D5:1 F5:.5 E5:.5 D5:1 | E5:1.5 C5:.5 G4:1 | D5:1 F5:1 Bb4:1 | E5:2 D5:.5 E5:.5 | F5:1 A5:.5 G5:.5 F5:1 | C6:1.5 A5:.5 F5:1 | Bb5:1 A5:.5 G5:.5 D5:1 | E5:1 C#5:1 A4:1'
    mB = 'A5:1.5 G5:.5 F5:1 | G5:1.5 F5:.5 E5:1 | F5:1 E5:.5 D5:.5 A4:1 | D5:2 C5:.5 D5:.5 | F5:1 A5:1 C6:1 | Bb5:.5 A5:.5 G5:1 E5:1 | A5:1.5 G5:.5 E5:.5 C#5:.5 | D5:3'
    cA = 'A4:3 | G4:3 | F4:2 D4:1 | G4:3 | A4:3 | A4:2 C5:1 | D5:2 Bb4:1 | A4:2 G4:1'
    for lap in range(2):
        for sec, (P, M) in enumerate(((A, mA), (B, mB), (A, mA), (B, mB))):
            t0 = lap * 96 + sec * 24; full = sec >= 2
            s.line(hn if sec == 2 else fl, t0, M, 86 if sec != 2 else 92, -12 if sec == 2 else 0)
            if sec == 2: s.line(fl, t0, cA, 62, 12)
            if sec in (1, 3): s.line(ob, t0, 'C5:3 | C5:3 | A4:3 | F4:3 | A4:3 | G4:3 | G4:3 | F4:3', 62)
            if sec == 3: s.line(hn, t0, M, 78, -12)
            pad(s, st, t0, P, 3, 54 + 14 * full)
            if full: pad(s, ch, t0, P, 3, 52, 1)
            for i, c in enumerate(P.split()):
                r, q = chord(c); t = t0 + 3 * i; s.n(ba, t, 2.6, r - 12, 82); arp = [r, r + q[1], r + q[2], r + 12, r + q[2], r + q[1]]
                for k, p in enumerate(arp): s.n(hp, t + k * .5, 1.4, p + 12, 66 - (k % 2) * 10)
                if sec: 
                    for k in (1, 2): [s.n(lu, t + k + j * .018, .8, r + 12 + x, 58) for j, x in enumerate(q)]
                if full: s.n(tm, t, 1, 38 if c in ('Dm', 'Bb', 'F') else 45, 62); s.hits(dr, t, 'x.-.o.-.o.-.', 54, .25, 46)
                if full and i == 7: s.n(dr, t, 2, 49, 50)
    return s, 96


def battle1():
    s = Song(134, 2); sp = s.inst(STR, 80, 50, 50); ce = s.inst(CELLO, 88, 72, 50); hn = s.inst(HORN, 100, 48, 75); tp = s.inst(TPT, 78, 76, 75); fl = s.inst(PICC, 62, 84, 70); ch = s.inst(CHOIR, 58, 64, 90); ba = s.inst(BASS, 90, 64, 40); ta = s.inst(TAIKO, 112, 60, 60); tb = s.inst(TBN, 74, 40, 70); dr = s.inst(48, 84, 64, 55, drum=True)
    A = 'Dm Dm Bb C Dm Dm Bb A'; B = 'F C Gm Dm Bb C Dm A'
    mA = 'D5!:1.5 D5:.5 F5:1 E5:1 | D5:1 A4:2 A4:1 | D5!:1.5 F5:.5 Bb5:1 A5:1 | G5:3 E5:1 | F5!:1.5 F5:.5 A5:1 G5:1 | F5:1 D5:2 A4:1 | Bb4:1 D5:1 F5:1 G5:1 | E5:2 C#5:1 A4:1'
    mB = 'A5!:2 F5:1 C5:1 | G5:2 E5:1 C5:1 | D5:1 G5:1 Bb5:1 A5:1 | A5:2 F5:2 | F5!:1.5 G5:.5 F5:1 D5:1 | E5:1.5 F5:.5 G5:1 C6:1 | A5:3 F5:.5 G5:.5 | A5:2 E5:1 C#5:1'
    for lap in range(2):
        for sec, (P, M) in enumerate(((A, None), (A, mA), (B, mB), (A, mA))):
            t0 = lap * 128 + sec * 32
            if M: s.line(hn, t0, M, 98, -12)
            if sec >= 2: s.line(tp, t0, M, 84)
            if sec == 2: s.line(fl, t0, M, 64, 12)
            if sec in (0, 3): s.line(tb, t0, ' '.join(f'-:{2} {x}:{1} {x}:{1}' for x in ['D3', 'D3', 'Bb2', 'C3', 'D3', 'D3', 'Bb2', 'A2']), 78)
            if sec >= 2: pad(s, ch, t0, P, 4, 66, 1)
            for i, c in enumerate(P.split()):
                r, q = chord(c); t = t0 + 4 * i; o = [0, 0, q[2], 0, q[1], 0, q[2], 12]
                for k, x in enumerate(o): s.n(sp, t + k * .5, .30, r + 12 + x, 88 - (k % 2) * 18); s.n(ce, t + k * .5, .34, r - (12 if k % 4 else 0), 84 - (k % 2) * 16)
                s.n(ba, t, 1.8, r - 12, 96); s.n(ba, t + 2, 1.6, r - 12, 84)
                s.hits(ta, t, 'X..x..x.X..x.xx.', 40, .25, 92)
                if sec: s.hits(dr, t, 'x.oox.o-x.oox-oo', 38, .25, 62); s.hits(dr, t, 'x.......x.......', 36, .25, 96)
                if i in (0, 4): s.n(dr, t, 3, 49, 84 if sec else 60)
                if i == 7: s.hits(dr, t + 2, 'xxxxXXXX', 38, .25, 74); s.hits(ta, t + 2, 'x.x.XXXX', 45, .25, 100)
    return s, 128


def battle2():
    s = Song(116, 3); du = s.inst(DULC, 88, 44, 65); si = s.inst(SITAR, 78, 84, 60); sh = s.inst(SHAKU, 92, 70, 90); st = s.inst(STR, 66, 58, 90); ba = s.inst(BASS, 92, 64, 40); ta = s.inst(TAIKO, 100, 60, 60); pz = s.inst(PIZZ, 82, 90, 50); hn = s.inst(HORN, 84, 44, 85); dr = s.inst(0, 82, 64, 60, drum=True)
    A = 'E5 E5 F E5 E5 Dm F E5'; B = 'Am G F E Am Dm F E'
    mA = 'E5!:1 F5:.5 G#5:.5 A5:2 | G#5:1 F5:1 E5:2 | F5:1 A5:1 C6:1 B5:.5 A5:.5 | G#5:3 -:1 | B5!:1.5 A5:.5 G#5:1 F5:1 | F5:1 E5:.5 D5:.5 A4:2 | C5:1 D5:.5 F5:.5 A5:1 F5:1 | E5:4'
    mB = 'A4:1 C5:1 E5:2 | D5:1.5 C5:.5 B4:2 | C5:1 A4:1 F5:1.5 E5:.5 | E5:2 G#5:2 | A5!:1.5 B5:.5 C6:1 A5:1 | F5:1.5 E5:.5 D5:2 | C5:.5 D5:.5 F5:1 A5:1 F5:1 | G#5:2 B5:1 E5:1'
    for lap in range(2):
        for sec, (P, M) in enumerate(((A, None), (A, mA), (B, mB), (A, mA))):
            t0 = lap * 128 + sec * 32
            if M: s.line(sh if sec != 2 else hn, t0, M, 92, 0 if sec != 2 else -12)
            if sec == 2: s.line(sh, t0, M, 60, 0)
            if sec == 3: s.line(si, t0, M, 76, -12)
            pad(s, st, t0, P, 4, 58, 0)
            for i, c in enumerate(P.split()):
                r, q = chord(c); t = t0 + 4 * i; q = q if len(q) > 2 else (0, 7, 12); o = [0, 12, q[1], 12, q[2], 12, q[1], 0, 12, q[1], 0, q[2], 12, 13 if 'E' in c else 14, 12, q[1]]
                for k, x in enumerate(o):
                    if k % 2 == 0 or sec: s.n(du, t + k * .25, .4, r + 12 + x, 78 - (k % 4 > 0) * 16)
                for k in (0, 1.5, 3): s.n(pz, t + k, .3, r + 12, 80); s.n(ba, t + k, .9, r - 12, 92)
                s.hits(ta, t, 'X..x..x...X.x...', 43, .25, 88); s.hits(dr, t, '..x...x...x...xx', 54, .25, 56); s.hits(dr, t, 'x.-o--x.-o-x.-oo', 64, .25, 64); s.hits(dr, t, 'X......x..X.....', 41, .25, 76)
                if i == 7: s.hits(ta, t + 2, 'x.xxX.XX', 47, .25, 96)
                if i == 0: s.n(dr, t, 3, 49, 60)
    return s, 128


def battle3():
    s = Song(124, 4); og = s.inst(ORGAN, 58, 64, 90); ce = s.inst(CELLO, 96, 74, 60); sp = s.inst(STR, 78, 50, 60); ch = s.inst(CHOIR, 84, 64, 100); be = s.inst(BELLS, 84, 40, 100); hn = s.inst(HORN, 96, 48, 80); tb = s.inst(TBN, 88, 78, 70); ta = s.inst(TAIKO, 110, 60, 60); ba = s.inst(BASS, 92, 64, 40); dr = s.inst(48, 82, 64, 60, drum=True)
    A = 'Cm Ab Fm G Cm Ab Db G'; B = 'Fm Cm Db Ab Fm Eb Db G'
    mA = 'C5!:2 G4:1 C5:1 | Eb5:3 D5:.5 C5:.5 | C5:1.5 Ab4:.5 F4:1 Ab4:1 | G4:3 B4:1 | C5!:1.5 D5:.5 Eb5:1 G5:1 | Ab5:2 G5:1 Eb5:1 | F5:1.5 Eb5:.5 Db5:1 F5:1 | D5:2 B4:1 G4:1'
    mB = 'F5!:2 Ab5:1 G5:1 | G5:1 Eb5:3 | F5:1.5 Eb5:.5 Db5:1 F5:1 | Eb5:3 C5:1 | F5:1 G5:1 Ab5:1 C6:1 | Bb5:2 G5:1 Eb5:1 | F5:1 Db5:1 Ab4:1 Db5:1 | D5:2 G5:2'
    for lap in range(2):
        for sec, (P, M) in enumerate(((A, None), (A, mA), (B, mB), (A, mA))):
            t0 = lap * 128 + sec * 32
            if M: s.line(hn, t0, M, 96, -12)
            if sec >= 2: s.line(ch, t0, M, 88)
            else: pad(s, ch, t0, P, 4, 62, 1)
            if sec == 3: s.line(tb, t0, M, 78, -24)
            pad(s, og, t0, P, 4, 58, 0)
            for i, c in enumerate(P.split()):
                r, q = chord(c); t = t0 + 4 * i; o = [0, q[1], q[2], q[1], 12, q[2], q[1], q[2]]
                for k, x in enumerate(o * 2):
                    if sec or k % 2 == 0: s.n(sp, t + k * .25, .22, r + 12 + x, 80 - (k % 4 > 0) * 18)
                for k in range(8): s.n(ce, t + k * .5, .4, r - 12 + (0, 0, 7, 0, 0, 0, 7, 12)[k], 92 - (k % 2) * 16)
                s.n(ba, t, 3.6, r - 12, 92)
                if i % 2 == 0: s.n(be, t, 4, r + 12, 80)
                s.hits(ta, t, 'X.....x.X...x.x.', 38, .25, 98)
                if sec: s.hits(dr, t, 'x...o.-.x..oo.--', 38, .25, 58); s.hits(dr, t, 'X.......X..x....', 36, .25, 98)
                if i in (0, 4): s.n(dr, t, 3, 49, 76)
                if i == 7: s.hits(ta, t + 2, 'xxx.XXXX', 43, .25, 102)
    return s, 128


def boss():
    s = Song(154, 5); tr = s.inst(TREM, 76, 50, 70); ce = s.inst(CELLO, 100, 74, 50); br = s.inst(BRASS, 98, 60, 75); hn = s.inst(HORN, 100, 44, 80); tb = s.inst(TBN, 98, 80, 70); ch = s.inst(CHOIR, 88, 64, 100); ta = s.inst(TAIKO, 118, 60, 55); tm = s.inst(TIMP, 108, 64, 70); tp = s.inst(TPT, 82, 76, 70); ba = s.inst(BASS, 96, 64, 40); dr = s.inst(48, 92, 64, 55, drum=True)
    A = 'Em Em F Em Em C F B'; B = 'Am Em C B Am F Em B'
    mA = 'E4!:1.5 E4:.5 G4:1 F#4:1 | E4:2 B3:2 | F4!:1.5 F4:.5 A4:1 C5:1 | B4:3 G4:1 | E5!:1.5 D5:.5 B4:1 G4:1 | C5:1 B4:1 G4:1 E4:1 | F4:1 A4:1 C5:1 F5:1 | D#5:2 B4:2'
    mB = 'A4!:1 C5:1 E5:2 | E5:1 D5:.5 B4:.5 G4:2 | C5:1 E5:1 G5:1 E5:1 | F#5:3 D#5:1 | E5!:1 A5:1.5 G5:.5 E5:1 | F5:1 C5:1 A4:1 F5:1 | E5:1.5 F#5:.5 G5:1 B5:1 | B5:4'
    for lap in range(2):
        for sec, (P, M) in enumerate(((A, None), (A, mA), (B, mB), (A, mA), (B, mB))):
            t0 = lap * 160 + sec * 32
            if M: s.line(hn, t0, M, 104); s.line(tb, t0, M, 90, -12)
            if sec in (2, 4): s.line(tp, t0, M, 88)
            if sec != 1: pad(s, ch, t0, P, 4, 84, 1)
            pad(s, tr, t0, P, 4, 70, 1)
            for i, c in enumerate(P.split()):
                r, q = chord(c); t = t0 + 4 * i
                for k, x in enumerate((0, 0, 1 if c == 'Em' else 7, 0, 0, 12, 7, 0)): s.n(ce, t + k * .5, .34, r - 12 + x, 98 - (k % 2) * 16)
                for k in (0, .75, 1.5, 3): [s.n(br, t + k, .4, r + x, 94) for x in (0, 7, 12)] if sec in (0, 3) and i % 2 == 0 else None
                s.n(ba, t, 1.8, r - 12, 100); s.n(ba, t + 2, 1.8, r - 12, 92); s.n(tm, t, 1, r - 12 if r - 12 >= 36 else r, 100)
                s.hits(ta, t, 'X.xxX.x.X.xxX.xx', 38, .25, 96); s.hits(dr, t, 'X...x...X...x.x.', 36, .25, 104); s.hits(dr, t, '....X..-....X.--', 40, .25, 78)
                if i % 4 == 0: s.n(dr, t, 3, 49 if i else 57, 92)
                if i == 7: s.hits(tm, t + 2, 'xxxxXXXX', 47, .25, 98); s.hits(dr, t + 2, 'xxxxXXXX', 38, .25, 84)
    return s, 160


if __name__ == '__main__':
    for n in sys.argv[2:] or ['theme', 'battle1', 'battle2', 'battle3', 'boss']:
        s, beats = globals()[n](); L = round(beats * 60 / s.bpm * SR); x = s.render(); y = x[L:2 * L]; k = np.percentile(np.abs(y), 99.7); y = np.tanh(y / k * .62) ; write(y, f'{sys.argv[1]}/{n}.mp3', '112k', .86); print(n, round(L / SR, 1), 's', 'rms', round(float(np.sqrt((y ** 2).mean())), 3), flush=True)
