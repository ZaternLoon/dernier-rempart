"""Les 33 ennemis de la version 1.1.0. Mêmes rigs et mêmes animations que enemies.py, plus quelques bêtes inédites."""
from enemies import *
from heroes2 import winged, shard, cogwheel

ICE = Mat('#a8ecff', glow=.45, gloss=1)


def E2(name, style, **k): k.setdefault('outline', .030 if k.get('scale', 1) < 1.3 else .034); return E(name, style, **k)
def snout(m, L=.30, r=.17, z=-.12, nose='#2a1820', r2=.10): return tube([(0, -.22, HC + z + .02), (0, -.40, HC + z), (0, -.40 - L * .6, HC + z - .02)], [r * 1.1, r, r2], m, flat_=.85) + ball(r2 * .55, r2 * .45, r2 * .45, Mat(nose, gloss=1)).at(y=-.42 - L * .68, z=HC + z + .02)
def fangs(xs, y, z, L=.10, w=.022): return sum([tuft((x, y, z), (x, y - .01, z - L * .5), (x, y + .01, z - L), w, BONE, flat_=1) for x in xs], None)
def hover(h, lift=.35, amp=.05, prev=None):
    """Le personnage flotte, jambes pendantes."""
    old = h.extra if hasattr(h, 'extra') else None
    def ex(r, o, p, a, t):
        if old: old(r, o, p, a, t)
        o['hips.loc'] = tuple(np.array(o['hips.loc']) + [0, 0, lift + amp * math.sin(TAU * p)])
    h.extra = ex
def veilof(h, c1, c2, lift=.24, L0=.50, fur=.5, gl=0.0, n=11):
    from heroes2 import floating; floating(h, c1, c2, n, lift, L0, fur, gl)
def claws(h, c='#2a2030', L=.20, w=.032):
    for s in 'RL':
        for i in range(3): h.add('hand' + s, tuft(((i - 1) * .05, -.04, 0), ((i - 1) * .07, -.12, -.06), ((i - 1) * .08, -.10, -L), w, c if isinstance(c, Mat) else Mat(c, gloss=.5), flat_=.8))
def spikes(h, joint, pts, m, r=.05, L=.26):
    for x, y, z, rx, ry in pts: h.add(joint, shard(L, r, m).at(rx=rx, ry=ry).at(x=x, y=y, z=z))


# ------------------------------------------------------------------ PETITES TROUPES
def rat():
    sk = '#8a7a80'; m = Mat(sk, fur=.7); pk = Mat('#e8a0a0', gloss=.3); h = E2('rat', 'dual', scale=.74, w=.90, headk=1.08)
    g = skull(m) + snout(m, .32, .165, -.15, '#e07a8a', .085) + eyes('#ffe23a', '#c8281e', rx=.075, rz=.080, slant=16, ez=.03, brow='#4a3a44') + fangs((-.022, .022), -.55, HC - .24, .11, .022)
    for s in (-1, 1): g += ball(.20, .05, .22, m).at(ry=s * 24).at(x=s * .36, y=.05, z=HC + .30) + ball(.14, .03, .16, pk).at(ry=s * 24).at(x=s * .365, y=.005, z=HC + .30) + sum([tube([(s * .06, -.52, HC - .15), (s * .30, -.50, HC - .12 + .07 * j)], .008, Mat('#e8e0d8'), seg=5) for j in (-1, 0, 1)], None)
    h.add('head', g); h.add('torso', torso(cloth('#6a5a3a'), .92), belt(DLEATHER, IRON, .92), scarf('#a83a3a', .9)); h.add('hips', skirt(cloth('#6a5a3a'), .05, -.17, .25, .31, folds=7, amp=.04)); legs(h, m, pk, r=.082); h.arms(m, m, pk, .068, bracer=cloth('#c8b894'))
    d = dagger(.42, metal('#a8887a', .3), '#4a3a2a'); h.mainhand(d); h.offhand(d); h.joint('tail', 'hips', (0, .18, .0)); h.dynamic('tail', lambda p, a, t: tube([(0, 0, 0), (.05, .26, -.16), (.16 + .08 * math.sin(TAU * p), .50, -.10), (.20 + .14 * math.sin(TAU * p + .8), .66, .16)], [.045, .036, .026, .010], pk)); return h


def sporeux():
    h = E2('sporeux', 'slash', scale=.86, w=1.0, headk=1.0); m = Mat('#e4d3b4', gloss=.08); cap = Mat('#8a3f9e', gloss=.45); sp = glow('#9dffb0')
    g = skull(m) + eyes('#ffe23a', '#3a7a2a', brow='#6a4a7a', slant=20, rx=.10, rz=.11, ez=-.03) + maw(.15, -.235, 3)
    c_ = lathe([(.36, .0), (.70, -.02), (.80, .06), (.74, .24), (.56, .42), (.30, .54), (.02, .58)], cap, seg=30) + lathe([(.34, .03), (.69, -.035), (.72, -.01), (.36, .06)], Mat('#f1e2c8', fur=.5), seg=30)
    P = [(.80, .06), (.74, .24), (.56, .42), (.30, .54), (.02, .58)]
    for a, k, r in ((-18, .9, .11), (30, 1.7, .10), (-58, 1.5, .085), (72, .8, .10), (-4, 2.6, .09), (140, 1.5, .10), (-120, 1.3, .10), (-88, .5, .08), (20, .25, .075)):
        i = int(k); u = k - i; R = P[i][0] * (1 - u) + P[i + 1][0] * u; z = P[i][1] * (1 - u) + P[i + 1][1] * u; q = math.radians(a); c_ += ball(r, r, r * .7, sp).at(x=math.sin(q) * R, y=-math.cos(q) * R, z=z)
    g += c_.at(sc=.86).at(rx=-13).at(y=.07, z=HC + .24)
    h.add('head', g); h.add('torso', torso(leather('#6b5236'), 1.0, .05), ring(.25, .05, Mat('#f1e2c8', fur=.5), sy=.85).at(z=.42), belt(DLEATHER, BRONZE, 1.0))
    h.both('arm', lathe([(.03, 0), (.03, .05), (.13, .05), (.09, .12), (.01, .15)], cap, seg=16).at(z=.02))
    h.add('hips', skirt(Mat('#5f7a3a', fur=.5), .05, -.18, .26, .34, folds=8, amp=.03)); legs(h, m, leather('#5a4630'), r=.092); h.arms(m, m, m, .078, bracer=Mat('#5f7a3a', fur=.5)); h.mainhand(club(.66, '#6a5038')); return h


def gnoll():
    c = '#b8863a'; m = Mat(c, fur=.75); dk = Mat('#5a3a24', fur=.8); h = E2('gnoll', 'smash', scale=1.04, w=1.12)
    g = skull(m) + snout(m, .34, .19, -.13, '#1a1018', .12) + eyes('#ffd83a', '#7a1a14', rx=.072, rz=.066, slant=24, ez=.05, brow='#4a2a18', bk=1.4) + fangs((-.08, -.03, .03, .08), -.50, HC - .24, .09)
    for s in (-1, 1): g += tuft((s * .24, .04, HC + .22), (s * .36, .04, HC + .46), (s * .30, .08, HC + .66), .12, m, flat_=.4) + tuft((s * .25, -.02, HC + .26), (s * .34, -.01, HC + .44), (s * .30, .03, HC + .56), .065, Mat('#d88a7a', ol=0), flat_=.3) + ball(.055, .02, .05, dk).at(x=s * .30, y=-.25, z=HC - .02) + ball(.045, .02, .04, dk).at(x=s * .35, y=-.14, z=HC + .12)
    for i in range(7): g += tuft((0, -.28 + .12 * i, HC + .36 - .05 * max(0, i - 2)), (0, -.22 + .15 * i, HC + .58 - .08 * max(0, i - 2)), (0, -.08 + .17 * i, HC + .64 - .13 * max(0, i - 2)), .09, dk, flat_=.5)
    h.add('head', g); h.add('torso', torso(m, 1.12), belt(DLEATHER, BONE, 1.12), furcollar('#5a3a24', 1.08), *[tube([(s * .26, -.20, .42), (0, -.30, .26)], .034, LEATHER, flat_=.5) for s in (-1, 1)], ring(.06, .02, IRON).at(rx=90).at(y=-.31, z=.26)); h.add('hips', tassets(leather('#7a3a2a'), n=7, L=.20, w=1.10)); legs(h, m, dk, r=.10, trim=leather('#7a3a2a')); h.arms(m, m, dk, .098, bracer=leather('#7a3a2a'), cuff=IRON); h.add('armL', pauldron('spike', IRON, BRONZE, 1.02)); h.mainhand(mace(.74, metal('#7d879a', .3), BRONZE).at(sc=1.12)); return h


def momie():
    b = Mat('#e0d0a4', fur=.4); b2 = Mat('#c4ae7c', fur=.4); h = E2('momie', 'claw', scale=1.0, w=1.02)
    g = ball(.405, .385, .41, b2, nu=24).at(z=HC)
    for i, (z, r, t) in enumerate(((-.28, .29, 8), (-.19, .365, -7), (.13, .395, 6), (.21, .365, -9), (.29, .30, 7), (.36, .20, -6))): g += lathe([(r + .012, -.055), (r + .035, 0), (r + .012, .055)], b if i % 2 == 0 else Mat('#ead9b0', fur=.4), sy=.96).at(ry=t, rx=t * .5).at(z=HC + z)
    g += ball(.33, .12, .11, flat('#2a1a1c')).at(y=-.295, z=HC - .03)
    for s in (-1, 1): g += ball(.062, .04, .055, glow('#7affd8')).at(x=s * .135, y=-.395, z=HC - .03, ry=s * -12)
    g += tuft((.20, .30, HC + .20), (.34, .48, HC + .14), (.40, .62, HC - .10), .07, b, flat_=.2); h.add('head', g); h.add('torso', torso(b2, 1.02), *[lathe([(.275, -.045), (.298, 0), (.275, .045)], b if i % 2 else Mat('#ead9b0', fur=.4), sy=.84).at(ry=(-9, 8, -6, 10)[i], z=.08 + .105 * i) for i in range(4)], lathe([(.17, -.03), (.31, .0), (.27, .06), (.15, .07)], GOLD, sy=.9).at(z=.44), ball(.05, .035, .06, Mat('#3ac8d8', gloss=1)).at(y=-.29, z=.38))
    h.add('hips', skirt(Mat('#d8c48c', fur=.4), .05, -.22, .26, .32, folds=6, amp=.05), tabard('#2a6a8a', None, w=1.0, wd=.09, z0=.06, z1=-.30)); legs(h, b2, b, r=.094); h.arms(b2, b, b, .084, cuff=GOLD)
    for s in 'RL': h.add('fore' + s, tuft((.04, .04, -.10), (.10, .14, -.16), (.10, .20, -.34), .05, b, flat_=.2), ring(.085, .020, b2).at(z=-.07, ry=12), ring(.080, .020, b2).at(z=-.14, ry=-10))
    claws(h, '#4a3a34', .13, .026); return h


def gargouille():
    sk = '#7a8494'; m = Mat(sk, fur=.3); h = E2('gargouille', 'claw', scale=.96, w=1.10, headk=1.02); h.add('head', demon_head(sk, m, Mat('#59606e', fur=.25), '#ff9a2a', .85)); h.add('torso', torso(m, 1.10), *[tuft((0, .18, .10 + .12 * i), (0, .32, .16 + .12 * i), (0, .36, .26 + .12 * i), .06, Mat('#59606e', fur=.25), flat_=.6) for i in range(4)], *[tube([(s * .02, -.255, .34), (s * .12, -.255, .30), (s * .22, -.18, .34)], [.03, .05, .02], Mat('#8d97a6', fur=.25)) for s in (-1, 1)], tube([(-.24, -.16, .18), (-.08, -.285, .12), (.10, -.28, .20), (.24, -.16, .14)], .010, flat('#3a404c')))
    h.add('hips', skirt(Mat('#59606e', fur=.3), .05, -.16, .26, .31, folds=6, amp=.03)); legs(h, m, Mat('#59606e', fur=.25), r=.10); h.arms(m, m, m, .098); claws(h, '#3a3f4a', .17); h.both('arm', boulder(.13, m, np.random.default_rng(3))); mo = Mat('#7ab04a', fur=.9); h.add('head', ball(.16, .14, .06, mo).at(x=.10, y=.08, z=HC + .37)); h.add('torso', ball(.12, .11, .05, mo).at(x=-.24, y=.06, z=.47))
    winged(h, lambda: wings('bat', '#59606e', '#8d97a6', .98), .12, .18, .34, 4, 18, (26, 20)); hover(h, .42, .06); h.joint('tail', 'hips', (0, .18, .0)); h.dynamic('tail', lambda p, a, t: tube([(0, 0, 0), (.05, .24, -.14), (.12 + .08 * math.sin(TAU * p), .44, -.04), (.08 + .12 * math.sin(TAU * p + .8), .54, .22)], [.06, .05, .035, .02], m)); return h


def harpie():
    sk = '#e8c4a4'; f = '#3f9aa8'; h = E2('harpie', 'claw', scale=.92, w=.90, headk=1.04); m = skin(sk); fe = Mat(f, fur=.7); f2 = Mat('#e0a03a', fur=.6)
    g = skull(m) + eyes('#ffd83a', '#c8481e', rx=.085, rz=.085, slant=22, ez=.0, brow='#1f5a68') + tuft((0, -.36, HC - .06), (0, -.52, HC - .08), (0, -.54, HC - .20), .075, Mat('#f0a82a', gloss=.5), flat_=.9) + hair('swept', '#2f7a8c')
    for i in range(6): a = math.radians(-50 + 20 * i); g += tuft((math.sin(a) * .22, .06, HC + .32), (math.sin(a) * .40, .14, HC + .56), (math.sin(a) * .62, .24, HC + .70), .075, f2 if i % 2 else fe, flat_=.4)
    h.add('head', g); h.add('torso', torso(m, .90), breast(fe, GOLD, .92), furcollar(f, .98), belt(leather('#8a5a34'), GOLD, .92)); h.add('hips', *[tuft((math.sin(a) * .22, -math.cos(a) * .2, .06), (math.sin(a) * .34, -math.cos(a) * .32, -.06), (math.sin(a) * .32, -math.cos(a) * .32, -.28), .12, fe if i % 2 else f2, flat_=.35) for i, a in enumerate(np.linspace(0, TAU, 11)[:-1])])
    yl = Mat('#f0b03a', gloss=.4)
    for s in 'RL':
        h.add('leg' + s, tube([(0, 0, .05), (0, 0, -.22)], [.11, .07], fe)); h.add('shin' + s, tube([(0, 0, .03), (0, 0, -.18)], [.05, .04], yl), *[tuft((x, -.02, -.18), (x * 2.2, -.14, -.19), (x * 2.6, -.20, -.28), .034, yl, flat_=1) for x in (-.05, 0, .05)], tuft((0, .02, -.18), (0, .12, -.18), (0, .16, -.26), .03, yl, flat_=1))
    h.arms(m, fe, yl, .070); claws(h, '#5a3a24', .16); winged(h, lambda: wings('angel', f, '#e0a03a', 1.02), .10, .16, .36, 2, 14, (30, 24)); hover(h, .46, .06); return h


# ------------------------------------------------------------------ BÊTES À CARAPACE
def anneaux(P, r0, r1, m, m2, k, n=11):
    """Queue de scorpion : anneaux à distance égale le long de la courbe, autour d'une tige qui les relie même quand la queue s'étire."""
    P = [np.array(x, float) for x in P]; C = np.array([crom(P, i / 80) for i in range(81)]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    Q = [[float(np.interp(L[-1] * i / (n - 1), L, C[:, c])) for c in range(3)] for i in range(n)]; R = [r0 + (r1 - r0) * i / (n - 1) for i in range(n)]
    g = tube(Q, [r * .72 for r in R], m2, seg=8)
    for i in range(n): g = ball(R[i], R[i], R[i] * k, m2 if i % 2 else m, nu=12, nv=8).at(*Q[i]) + g
    return g


def crust(h, c, c2, eye, tail=None, flat_k=1.0, big=.30):
    """Crabe ou scorpion : carapace, six pattes, deux pinces, queue facultative."""
    f, f2 = Mat(c, gloss=.55), Mat(c2, gloss=.45); h.joint('body', 'root', (0, 0, .50)); h.joint('head', 'body', (0, -.34, .02))
    if tail is None:
        h.add('body', ball(.62, .44, .30, f, nu=28, nv=14), ball(.56, .40, .18, f2).at(z=-.12), *[ball(.08, .07, .05, f2).at(x=x, y=y, z=z) for x, y, z in ((-.28, .05, .26), (.24, .10, .27), (0, .20, .27), (-.10, -.14, .285), (.38, -.08, .22))])
        for i in range(7): a = math.radians(-78 + 26 * i); h.add('body', tuft((math.sin(a) * .56, math.cos(a) * .36, .06), (math.sin(a) * .70, math.cos(a) * .48, .12), (math.sin(a) * .76, math.cos(a) * .54, .24), .07, f2, flat_=.9))
        for s in (-1, 1): h.add('head', tube([(s * .13, .0, .10), (s * .15, -.08, .26), (s * .15, -.10, .34)], .034, f), ball(.095, .085, .095, flat('#fff6e0')).at(x=s * .15, y=-.11, z=.38), ball(.055, .03, .065, glow(eye)).at(x=s * .15, y=-.185, z=.375), ball(.022, .015, .045, flat('#1a0a10')).at(x=s * .15, y=-.215, z=.375), tube([(s * .08, -.17, .50), (s * .16, -.20, .48), (s * .25, -.14, .52)], [.02, .032, .01], f))
        h.add('head', patchy(.14, .05, '#2a1014').at(y=-.10, z=-.06), fangs((-.06, .06), -.12, -.03, .07))
    else:
        for i in range(4): h.add('body', ball(.34 - .03 * i, .17, .20 - .015 * i, f if i % 2 == 0 else f2).at(y=-.24 + .20 * i, z=.02)); 
        h.add('head', ball(.27, .22, .20, f).at(y=-.04, z=.10), *[ball(r, r * .7, r, glow(eye)).at(x=s * x, y=-.235 + abs(x) * .3, z=z) for s in (-1, 1) for x, z, r in ((.08, .18, .066), (.18, .20, .046))], *[tube([(s * .03, -.25, .25), (s * .11, -.25, .285), (s * .21, -.17, .28)], [.02, .032, .01], f2) for s in (-1, 1)], *[tuft((s * .07, -.20, -.04), (s * .09, -.28, -.08), (s * .02, -.30, -.15), .045, f2, flat_=.9) for s in (-1, 1)])
        h.joint('tail', 'body', (0, .42, .06))
        def tl(p, a, t):
            st = h.st.get('tail', 0); w = .03 * math.sin(TAU * p); P = [(0, 0, 0), (w, .34, .20), (w * 2, .40, .66), (w * 2, .16 - .30 * st, .98 - .10 * st), (w * 2, -.20 - .62 * st, .98 - .42 * st)]; g = None
            g = anneaux(P, .15, .09, f2, f, .86)
            e = np.array(P[-1], float); return g + ball(.13, .15, .13, tail).at(*(e + [0, -.05, -.02])) + tuft(e + [0, -.14, 0], e + [0, -.32, -.04], e + [0, -.36, -.26], .07, tail, flat_=1)
        h.dynamic('tail', tl)
    for s, q in ((1, 'L'), (-1, 'R')):
        h.joint('claw' + q, 'body', (s * (.46 if tail is None else .34), -.26 if tail else -.30, .04)); h.joint('pinch' + q, 'claw' + q, (s * .20, -.42, .06)); k = 1.25 if (tail is None and s > 0) else 1.0
        h.add('claw' + q, tube([(0, 0, 0), (s * .18, -.10, .10), (s * .20, -.30, .06)], [.085, .10, .09], f2), ball(.17 * k, .22 * k, .15 * k, f).at(x=s * .20, y=-.46, z=.06), tuft((s * .12, -.60, .04), (s * (.10 - .05), -.80 * k ** .3, .04), (s * .17, -.94 * k ** .5, .05), .105 * k, f, flat_=.9))
        h.add('pinch' + q, tuft((s * .08, -.12, .0), (s * .17, -.30, .01), (s * .05, -.48 * k ** .5, .0), .080 * k, f2, flat_=.9))
    def legsf(p, a, t):
        g = None; st = h.st
        for i in range(6):
            s = 1 if i < 3 else -1; q = i % 3; an = math.radians((-14, 18, 48)[q]); dx, dy = math.cos(an) * s, math.sin(an); oy, oz = st['feet'][i]; bx = .44 if tail is None else .22
            hip = np.array([dx * bx, dy * .24 + .02, -.02]); R = .94 if tail is None else .84; foot = np.array([dx * R, dy * R * .9 + oy, -.49 + oz]); kn = np.array([dx * R * .78, dy * R * .7 + oy * .5, .16 + oz * .6])
            g = tube([hip, hip * .5 + kn * .5 + [0, 0, .05], kn, foot * .7 + kn * .3, foot], [.075, .075, .065, .048, .008], f2, seg=8, n=16) + g
        return g
    h.joint('legs', 'body', (0, 0, 0)); h.dynamic('legs', legsf)
    def fn(an, t):
        s_ = math.sin(TAU * t); F = [(0, 0)] * 6; p = {'body.loc': (0, 0, .014 * s_), 'pinchL': (0, 0, 9 + 9 * s_), 'pinchR': (0, 0, -9 - 9 * s_), 'clawL': (0, 0, 2 * s_), 'clawR': (0, 0, -2 * s_)}; h.st['tail'] = .06 * s_
        if an == 'walk':
            F = []
            for i in range(6):
                u = (t + (0 if i % 2 else .5)) % 1; A = .15
                F.append((-A + 2 * A * u / .55, 0) if u < .55 else (A - 2 * A * (.5 - .5 * math.cos((u - .55) / .45 * math.pi)), .15 * math.sin((u - .55) / .45 * math.pi)))
            p.update({'body.loc': (0, 0, .03 * math.sin(2 * TAU * t)), 'body': (0, 4 * s_, 3 * s_)})
        elif an == 'attack':
            w = bump(t, 0, .30, .46); b = bump(t, .30, .50, .95); h.st['tail'] = -.25 * w + 1.0 * b; p.update({'body.loc': (0, .14 * w - .28 * b, .04 * w), 'body': (-14 * w + 8 * b, 0, 0), 'clawL': (30 * w - 6 * b, 0, -26 * w + 10 * b), 'clawR': (30 * w - 6 * b, 0, 26 * w - 10 * b), 'pinchL': (0, 0, 34 * w - 4), 'pinchR': (0, 0, -34 * w + 4)})
        elif an == 'hit': b = bump(t, 0, .4, 1); p.update({'body.loc': (0, .16 * b, -.06 * b), 'body': (-12 * b, 0, 8 * b)}); F = [(-.10 * b, .05 * b)] * 6
        elif an == 'death': d = ramp(t, .10, .65); q = bump(t, 0, .25, .6); p = {'root': (0, 172 * d, 0), 'root.loc': (0, 0, .96 * d + .20 * q), 'clawL': (0, 0, -20 * d), 'clawR': (0, 0, 20 * d)}; h.st['tail'] = -.2 * d; F = [(0, .12 * d + .10 * d * math.sin(i * 2.2 + t * 9)) for i in range(6)]
        h.st['feet'] = F; return p
    h.fn = fn; return h


def crabe(): return crust(Beast('crabe', face=-26, scale=.88), '#e0603a', '#f4b07a', '#ff3a2a')
def scorpion(): return crust(Beast('scorpion', face=-40, scale=1.0), '#4a3a30', '#8a6a44', '#ff5a2a', tail=Mat('#b8ff3a', glow=.4, gloss=1))


# ------------------------------------------------------------------ QUADRUPÈDES
def sanglier():
    h = wolf_body(Beast('sanglier', scale=1.06), '#6a4a38', '#8a6a50', '#ff8a2a'); f = furm('#6a4a38'); f2 = furm('#8a6a50'); dk = furm('#33221e')
    for j in ('head', 'jaw'): h.geo[j] = None
    h.add('body', ball(.34, .54, .33, f, nu=22).at(y=-.06, z=.02), *[tuft((0, -.54 + .11 * i, .26 + .05 * (2 < i < 7)), (0, -.48 + .11 * i, .48 + .05 * (2 < i < 7)), (0, -.34 + .11 * i, .56), .085, dk, flat_=.45) for i in range(9)])
    h.add('head', ball(.25, .26, .23, f).at(y=-.04, z=.0), tube([(0, -.14, -.03), (0, -.34, -.07), (0, -.48, -.10)], [.19, .145, .125], f, flat_=.95), ball(.125, .045, .10, Mat('#d88a80', gloss=.5)).at(y=-.50, z=-.10), *[ball(.030, .015, .042, flat('#3a1a1c')).at(x=s * .045, y=-.545, z=-.10) for s in (-1, 1)], *[tuft((0, -.14 + .08 * i, .20), (0, -.10 + .08 * i, .36), (0, .0 + .08 * i, .42), .07, dk, flat_=.45) for i in range(3)])
    for s in (-1, 1): h.add('head', tuft((s * .10, -.36, -.16), (s * .24, -.50, -.16), (s * .22, -.56, .10), .052, BONE, flat_=1), tuft((s * .09, -.28, -.15), (s * .20, -.36, -.14), (s * .20, -.40, .0), .036, BONE, flat_=1), tuft((s * .15, .06, .16), (s * .28, .08, .28), (s * .36, .14, .26), .085, f, flat_=.4), ball(.046, .03, .034, glow('#ff8a2a')).at(x=s * .145, y=-.235, z=.075, ry=s * -30), tube([(s * .04, -.27, .10), (s * .13, -.25, .145), (s * .22, -.16, .13)], [.024, .040, .012], dk))
    h.add('jaw', tube([(0, .02, -.06), (0, -.14, -.12), (0, -.26, -.13)], [.11, .09, .06], f2, flat_=.6)); h.dyn['tail'] = []; h.dynamic('tail', lambda p, a, t: tube([(0, 0, .02), (.03, .10, .04), (.05 + .04 * math.sin(TAU * p), .18, -.06), (.03 + .05 * math.sin(TAU * p), .22, -.18)], [.05, .035, .028, .035], f) + tuft((.03, .22, -.16), (.04 + .05 * math.sin(TAU * p), .26, -.26), (.03, .24, -.36), .05, dk)); return h


def manticore():
    h = wolf_body(Beast('manticore', face=-54, scale=1.22, outline=.034), '#c8703a', '#e8b070', '#8fff5a'); mn = furm('#7a2a24'); m2 = furm('#a83a2a')
    for i in range(18): a = i / 18 * TAU; r = .22; h.add('neck', tuft((math.sin(a) * r, -.16, .12 + math.cos(a) * r), (math.sin(a) * .38, -.10, .12 + math.cos(a) * .38), (math.sin(a) * .46, .06, .12 + math.cos(a) * .46), .10, mn if i % 2 else m2, flat_=.5))
    for s in (-1, 1): h.add('head', tube([(s * .10, .02, .17), (s * .20, .10, .30), (s * .22, .26, .36)], [.045, .034, .006], Mat('#33221e', gloss=.5)))
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'body', (k * .16, -.14, .20)); w = wings('bat', '#7a2a24', '#e8703a', 1.12); h.add('wing' + q, w if k > 0 else w.mirx())
    sg = Mat('#b8ff3a', glow=.4, gloss=1); dk = Mat('#5a2a20', gloss=.5); h.dyn['tail'] = []
    def tl(p, a, t):
        st = h.st.get('dard', 0); w = .06 * math.sin(TAU * p); P = [np.array(x, float) for x in ((0, 0, 0), (w, .36, .14), (w * 1.5, .46, .62), (w * 1.5, .20 - .3 * st, .92), (w, -.14 - .5 * st, .88 - .2 * st))]; g = None
        g = anneaux(P, .105, .063, Mat('#8a3a2a', gloss=.5), dk, .9)
        e = P[-1]; return g + ball(.095, .11, .095, sg).at(*e) + tuft(e + [0, -.08, 0], e + [0, -.24, -.02], e + [0, -.28, -.20], .055, sg, flat_=1)
    h.dynamic('tail', tl); old = h.fn
    def fn(an, t):
        p = old(an, t); s_ = math.sin(TAU * t); c = math.cos(TAU * t); A = dict(walk=32, attack=20, hit=8, death=6).get(an, 24)
        if an != 'death': p['body.loc'] = tuple(np.array(p.get('body.loc', (0, 0, 0))) + [0, 0, .34 - .06 * s_])
        h.st['dard'] = bump(t, .28, .50, .95) if an == 'attack' else 0; d = ramp(t, .1, .7) if an == 'death' else 0; p['wingL'] = (0, -A * s_ - 12 + 50 * d, 10 + 8 * c); p['wingR'] = (0, A * s_ + 12 - 50 * d, -10 - 8 * c); return p
    h.fn = fn; h.height = 1.9 * h.scale; return h


# ------------------------------------------------------------------ CRÉATURES FLOTTANTES ET OBJETS ANIMÉS
def floater(h, z=.85, A=.07):
    def fn(an, t):
        s_ = math.sin(TAU * t); p = {'body.loc': (0, 0, A * s_), 'body': (3 * s_, 0, 0)}; h.st['k'] = 1.0
        if an == 'walk': p['body'] = (12 + 4 * s_, 0, 4 * s_)
        if an == 'attack': w = bump(t, 0, .30, .46); b = bump(t, .30, .50, .95); p = {'body.loc': (0, .18 * w - .40 * b, .10 * w - .06 * b), 'body': (-20 * w + 22 * b, 0, 0), 'body.sc': (1 - .08 * w + .10 * b,) * 3}; h.st['k'] = 1 + .35 * b
        if an == 'hit': b = bump(t, 0, .4, 1); p = {'body.loc': (0, .18 * b, -.05 * b), 'body': (-22 * b, 0, 14 * b)}
        if an == 'death': d = ramp(t, .05, .85); p = {'body.loc': (0, .06 * d, -(z - .22) * d), 'body': (-30 * d, 40 * d, 20 * d), 'body.sc': (1 + .15 * d, 1 + .15 * d, 1 - .62 * d)}; h.st['k'] = 1 - .7 * d
        return p
    h.fn = fn; return h


def feufollet():
    h = Beast('feufollet', face=-40, scale=.92); h.joint('body', 'root', (0, 0, .74)); m = Mat('#ff9a2a', glow=.75); h.add('body', ball(.30, .29, .31, m), ball(.25, .10, .24, Mat('#ffe48a', glow=.9, ol=0)).at(y=-.215, z=-.02))
    for s in (-1, 1): h.add('body', ball(.070, .04, .105, flat('#4a1014')).at(x=s * .115, y=-.300, z=.03, ry=s * -14), ball(.022, .02, .03, flat('#fff')).at(x=s * .115 - .02, y=-.335, z=.065), tube([(s * .03, -.33, .13), (s * .12, -.315, .18), (s * .20, -.25, .16)], [.016, .026, .008], flat('#4a1014')))
    h.add('body', patchy(.11, .055, '#4a1014').at(y=-.300, z=-.12), *[tuft((x, -.325, -.085), (x, -.33, -.105), (x, -.325, -.15), .018, flat('#fff'), flat_=.6) for x in (-.05, .05)])
    def fl(p, a, t):
        g = None; k = h.st.get('k', 1)
        for i in range(12):
            b = i / 12 * TAU; r = .20 + .04 * (i % 2); w = .06 * math.sin(TAU * p + i * 1.7); L = (.46 + .20 * ((i * 5) % 3) / 2) * k; c = ('#ff5a14', '#ff8a1e', '#ffc23a')[i % 3]
            g = tuft((math.cos(b) * r, math.sin(b) * r + .05, .05), (math.cos(b) * (r + .10) + w, math.sin(b) * (r + .08) + .10, .05 + L * .55), (math.cos(b) * r * .4 + w * 1.5, math.sin(b) * r * .4 + .18, .10 + L), .125, Mat(c, glow=.75), flat_=.8) + g
        for i in range(2): s = 1 if i else -1; g += tuft((s * .24, -.04, -.06), (s * .44, -.10, -.02 + .05 * math.sin(TAU * p + i)), (s * .52, -.14, .14), .085, Mat('#ff8a1e', glow=.75), flat_=.9)
        return g
    h.joint('fl', 'body', (0, 0, 0)); h.dynamic('fl', fl); h.height = 1.5; return floater(h, .74)


def oeil():
    h = Beast('oeil', face=-38, scale=1.06); h.joint('body', 'root', (0, 0, 1.02)); m = Mat('#7a2f6a', gloss=.4, fur=.2); h.add('body', ball(.46, .44, .45, m, nu=28, nv=18), ball(.335, .16, .32, Mat('#fff4ea', gloss=.8)).at(y=-.335, z=.02), ball(.185, .06, .185, glow('#ffb02a')).at(y=-.470, z=.02), ball(.055, .03, .150, flat('#1a0610')).at(y=-.520, z=.02), ball(.038, .02, .038, flat('#fff')).at(x=-.07, y=-.525, z=.10))
    lid = Mat('#5a1f50', gloss=.4); h.add('body', tube([(-.37, -.28, .12), (-.20, -.44, .30), (0, -.49, .345), (.20, -.44, .30), (.37, -.28, .12)], [.04, .085, .095, .085, .04], lid), tube([(-.34, -.32, -.10), (-.18, -.44, -.25), (0, -.475, -.285), (.18, -.44, -.25), (.34, -.32, -.10)], [.03, .055, .06, .055, .03], lid), *[tube([(x * .5, -.49, .02 + z * .5), (x, -.44, .02 + z)], [.006, .010], flat('#d8406a'), seg=5) for x, z in ((-.24, .10), (.25, .06), (-.22, -.12), (.20, -.16))])
    for i in range(7): a = math.radians(-66 + 22 * i); h.add('body', tuft((math.sin(a) * .38, .06, math.cos(a) * .38), (math.sin(a) * .52, .10, math.cos(a) * .54), (math.sin(a) * .56, .18, math.cos(a) * .66), .07, Mat('#3a1a3c', gloss=.5), flat_=.9))
    def tt(p, a, t):
        g = None; k = h.st.get('k', 1)
        for i in range(7): b = i / 7 * TAU; w = .10 * math.sin(TAU * p + i * 1.3); x, y = math.cos(b), math.sin(b); g = tube([(x * .22, y * .22, -.34), (x * .32, y * .30, -.56), (x * .26 + w, y * .26 + .08, -.76 * k ** .2), (x * .34 + w * 1.5, y * .30 + .12, -.94)], [.085, .065, .045, .008], m if i % 2 else Mat('#9a4a80', gloss=.4), seg=9, n=14) + g
        return g
    h.joint('tt', 'body', (0, 0, 0)); h.dynamic('tt', tt); 
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'body', (k * .36, .14, .16)); w = wings('bat', '#3a1a3c', '#c8507a', .72); h.add('wing' + q, w if k > 0 else w.mirx())
    floater(h, 1.02); old = h.fn
    def fn(an, t): p = old(an, t); f = math.sin(TAU * t) * 26; d = ramp(t, .1, .7) if an == 'death' else 0; p['wingL'] = (0, -f - 6 + 50 * d, 8); p['wingR'] = (0, f + 6 - 50 * d, -8); return p
    h.fn = fn; h.height = 2.0; return h


def horreur():
    h = Beast('horreur', face=-40, scale=1.55, outline=.036); h.joint('body', 'root', (0, 0, .96)); m = Mat('#3a2a6a', gloss=.5); m2 = Mat('#5a3f9a', gloss=.5); rng = np.random.default_rng(7)
    h.add('body', boulder(.52, m, rng, (1.05, .92, 1.0)), *[ball(r, r, r, m2).at(x=x, y=y, z=z) for x, y, z, r in ((-.34, .02, .28, .20), (.32, .06, .30, .22), (.02, .10, .46, .20), (-.40, .05, -.14, .17), (.40, .04, -.12, .19))])
    for x, z, r in ((0, .16, .15), (-.25, .24, .09), (.25, .26, .10), (-.16, .40, .065), (.13, .42, .07), (-.36, .05, .06), (.37, .06, .065)): y = -.55 * math.sqrt(max(.05, 1 - (x / .56) ** 2 - (z / .56) ** 2)); h.add('body', ball(r, r * .7, r, flat('#fdf0ff')).at(x=x, y=y, z=z), ball(r * .60, r * .4, r * .62, glow('#ff4ad8' if r > .07 else '#5affd8')).at(x=x, y=y - r * .46, z=z), ball(r * .2, r * .2, r * .44, flat('#12061c')).at(x=x, y=y - r * .80, z=z))
    h.add('body', patchy(.30, .13, '#1a0a24').at(y=-.50, z=-.17), *[tuft((x, -.53, -.17 + .11 * (1 - (x / .34) ** 2)), (x, -.55, -.17 + .05 * (1 - (x / .34) ** 2)), (x * .96, -.53, -.17 - .03), .034, BONE, flat_=.8) for x in (-.21, -.11, 0, .11, .21)], *[tuft((x, -.53, -.17 - .10 * (1 - (x / .34) ** 2)), (x, -.55, -.19), (x * .96, -.53, -.14), .030, BONE, flat_=.8) for x in (-.16, -.05, .06, .16)])
    def tt(p, a, t):
        g = None; k = h.st.get('k', 1)
        for i in range(9):
            b = i / 9 * TAU + .2; w = .12 * math.sin(TAU * p + i * 1.4); x, y = math.cos(b), math.sin(b); R = .62 + .14 * (i % 2); g = tube([(x * .26, y * .24, -.28), (x * R * .8, y * R * .7, -.46), (x * R, y * R * .8 + w * .4, -.80), (x * (R + .24) + w, y * (R + .12), -.86 + .10 * (i % 3) + .2 * (k - 1))], [.125, .10, .066, .010], m if i % 2 else m2, seg=9, n=16) + g
        for s in (-1, 1): w = .12 * math.sin(TAU * p + s); g += tube([(s * .36, .0, .06), (s * .76, -.06, .18 + w), (s * .96, -.20, .50 + w), (s * (.82 - .2 * (k - 1)), -.34 - .6 * (k - 1), .74 + w)], [.12, .095, .065, .010], m2, seg=9, n=16)
        return g
    h.joint('tt', 'body', (0, 0, 0)); h.dynamic('tt', tt); h.height = 1.9 * 1.55; return floater(h, .96, .05)


def mimique():
    h = Beast('mimique', face=-36, scale=.96); w_ = wood('#9a5a2c'); h.joint('body', 'root', (0, 0, 0)); h.joint('lid', 'body', (0, .30, .52)); gl = GOLD
    h.add('body', rbox(.96, .66, .52, w_, .05).at(z=.30), *[rbox(.09, .70, .56, gl, .02).at(x=x, z=.30) for x in (-.40, .40)], rbox(1.0, .70, .07, gl, .02).at(z=.53), rbox(1.0, .70, .07, gl, .02).at(z=.07), rbox(.86, .56, .04, flat('#3a0c1a'), .01).at(z=.56), *[coin_2(.085).at(x=x, y=y, z=.60, rx=rx, ry=ry) for x, y, rx, ry in ((-.20, .05, 30, 10), (.0, .12, -20, 20), (.20, .04, 15, -25), (.10, -.04, 40, 0), (-.10, -.02, 10, 30))])
    h.add('body', *[tuft((x, -.34, .55), (x, -.38, .66), (x, -.33, .78), .050, BONE, flat_=.8) for x in np.linspace(-.38, .38, 7)])
    for s in (-1, 1): h.add('body', *[tuft((s * .34, -.20 + .14 * j, .06), (s * .46, -.30 + .2 * j, .04), (s * .50, -.38 + .28 * j, .0), .06, Mat('#8a3a5a', gloss=.4), flat_=.9) for j in range(3)])
    demi = lambda k: [(.33 * k * math.cos(a), .31 * k * math.sin(a)) for a in np.linspace(0, math.pi, 13)]
    lid = slab(demi(1), .96, w_, bevel=.02).at(rz=90).at(y=-.33) + sum([slab(demi(1.08), .10, gl, bevel=.015).at(rz=90).at(x=x, y=-.33) for x in (-.40, .40)], None) + rbox(1.0, .70, .06, gl, .02).at(y=-.33, z=.0) + sum([tuft((x, -.68, -.02), (x, -.72, -.12), (x, -.66, -.25), .055, BONE, flat_=.8) for x in np.linspace(-.34, .34, 6)], None)
    for s in (-1, 1): lid += ball(.105, .07, .115, flat('#fff6d8')).at(x=s * .20, y=-.655, z=.15) + ball(.055, .04, .070, glow('#ff5a2a')).at(x=s * .19, y=-.712, z=.14) + ball(.018, .02, .045, flat('#1a0610')).at(x=s * .19, y=-.745, z=.14) + tube([(s * .06, -.70, .20), (s * .18, -.705, .28), (s * .33, -.66, .30)], [.025, .04, .012], gl)
    lid += slab([(-.09, -.10), (.09, -.10), (.09, .05), (0, .11), (-.09, .05)], .05, gl, bevel=.015).at(y=-.71, z=.02) ; h.add('lid', lid)
    def tongue(p, a, t): k = h.st.get('o', .3); w = .05 * math.sin(TAU * p); return tube([(0, .0, .58), (w, -.30, .66), (w, -.46 - .24 * k, .56), (w * 2, -.52 - .34 * k, .36 - .05 * k)], [.13, .13, .11, .05], Mat('#e0406a', gloss=.6), seg=10, n=14, flat_=.35)
    h.joint('langue', 'body', (0, 0, 0)); h.dynamic('langue', tongue)
    def fn(an, t):
        s_ = math.sin(TAU * t); o = .34 + .08 * s_; z = y = rx = 0; sq = 1 + .02 * s_
        if an == 'walk': j = max(0, math.sin(TAU * (t - .12))); z = .26 * j; sq = 1 - .14 * bump(t, .0, .06, .18) - .16 * bump(t, .62, .74, .95) + .08 * j; o = .30 + .5 * j; rx = -8 * j
        if an == 'attack': w = bump(t, 0, .28, .44); b = bump(t, .30, .48, .90); z = .20 * b; y = .12 * w - .46 * b; rx = -18 * w + 16 * b; o = .4 + 1.0 * bump(t, .05, .36, .52); sq = 1 - .14 * w
        if an == 'hit': b = bump(t, 0, .4, 1); y = .12 * b; rx = -12 * b; o = .35 + .5 * b
        if an == 'death': d = ramp(t, .1, .7); z = .22 * bump(t, 0, .2, .45); rx = -6 * d; o = .34 + 1.9 * d; sq = 1 - .16 * d
        h.st['o'] = o; return {'body.loc': (0, y, z), 'body': (rx, 0, 0), 'body.sc': (1 + .3 * (1 - sq), 1 + .3 * (1 - sq), sq), 'lid': (-52 * o, 0, 0)}
    h.fn = fn; h.height = 1.3; return h


def coin_2(r): return lathe([(r, -.014), (r, .014), (.002, .016)], GOLD, seg=16, soft=False)


def belier():
    h = Beast('belier', face=-60, scale=1.30, outline=.034); w_ = wood('#8a5a34'); w2 = wood('#6a4026'); h.joint('body', 'root', (0, 0, .0)); h.joint('ram', 'body', (0, 0, .74))
    wh = lathe([(.02, -.06), (.28, -.05), (.30, 0), (.28, .05), (.02, .06)], w2, seg=22, soft=False) + ring(.29, .035, IRON, seg=22) + lathe([(.02, -.09), (.09, -.08), (.09, .08), (.02, .09)], IRON, seg=12, soft=False) + sum([rbox(.05, .50, .13, w_, .01).at(rz=a) for a in (0, 60, 120)], None)
    for i, (x, y) in enumerate(((-.42, -.46), (.42, -.46), (-.42, .46), (.42, .46))): h.joint(f'wheel{i}', 'body', (x, y, .30)); h.add(f'wheel{i}', wh.at(ry=90))
    h.add('body', *[rbox(.10, 1.36, .12, w_, .02).at(x=x, z=.38) for x in (-.30, .30)], *[rbox(.72, .11, .11, w_, .02).at(y=y, z=.40) for y in (-.56, 0, .56)], *[tube([(x, y, .40), (x * .9, y, 1.14)], .050, w2) for x in (-.30, .30) for y in (-.50, .50)], tube([(0, -.66, 1.40), (0, .66, 1.40)], .050, w2))
    hide = leather('#a8553a')
    for s in (-1, 1): h.add('body', slab([(-.68, -.02), (.68, -.02), (.66, .50), (-.66, .50)], .05, hide, bevel=.015).at(rz=90).at(ry=s * -48).at(x=s * .40, z=1.06), *[slab([(-.15, 0), (.15, 0), (.0, -.16)], .035, Mat('#c8b894', fur=.6), bevel=.01).at(rz=90).at(ry=s * -20).at(x=s * .42, y=y, z=1.06) for y in (-.50, -.17, .17, .50)])
    h.add('body', *[tuft((0, y, 1.42), (0, y, 1.56), (0, y - .02, 1.70), .05, IRON, flat_=1) for y in (-.60, -.2, .2, .60)], skull(BONE).at(sc=.30).at(y=-.66, z=1.16), *[tube([(s * .30, y, 1.02), (s * .10, y, .80)], .014, Mat('#c8a86a'), seg=6) for s in (-1, 1) for y in (-.40, .40)])
    st = metal('#8a94a6', .5); h.add('ram', tube([(0, .74, 0), (0, -.62, 0)], [.145, .165], w_, seg=14), *[ring(.17, .028, IRON).at(rx=90).at(y=y) for y in (-.50, -.16, .20, .54)], ball(.20, .22, .20, st).at(y=-.76), ball(.13, .15, .12, st).at(y=-.94, z=-.04))
    for s in (-1, 1): h.add('ram', tube([(s * .14, -.72, .10), (s * .34, -.64, .16), (s * .40, -.74, -.04), (s * .30, -.90, -.10), (s * .22, -.88, .02)], [.085, .075, .060, .040, .010], metal('#d8b46a', .5), n=18), ball(.030, .02, .030, glow('#ff5a2a')).at(x=s * .085, y=-.93, z=.05))
    def fn(an, t):
        s_ = math.sin(TAU * t); p = {'ram.loc': (0, .03 * s_, 0)}
        if an == 'walk': r = 60 * t; p.update({f'wheel{i}': (r, 0, 0) for i in range(4)}); p['body.loc'] = (0, 0, .018 * abs(math.sin(2 * TAU * t))); p['body'] = (1.2 * s_, 1.5 * s_, 0); p['ram.loc'] = (0, .05 * s_, 0)
        if an == 'attack': w = bump(t, 0, .34, .46); b = bump(t, .36, .50, .92); p = {'ram.loc': (0, .36 * w - .46 * b, .03 * w), 'body.loc': (0, .04 * w - .10 * b, 0), 'body': (-3 * w + 4 * b, 0, 0)}
        if an == 'hit': b = bump(t, 0, .4, 1); p = {'body.loc': (0, .08 * b, 0), 'body': (-4 * b, 5 * b, 0), 'ram.loc': (0, .1 * b, 0)}
        if an == 'death': d = ramp(t, .1, .8); q = bump(t, 0, .2, .5); p = {'body': (6 * d, 24 * d, 0), 'body.loc': (0, 0, .05 * q - .06 * d), 'wheel0': (40 * d, 0, 0), 'wheel0.loc': (-.34 * d, -.20 * d, -.10 * d), 'wheel1.loc': (.10 * d, -.24 * d, .02 * d), 'ram': (16 * d, 0, 10 * d), 'ram.loc': (0, -.16 * d, -.30 * d)}
        return p
    h.fn = fn; h.height = 1.7 * 1.30; return h


# ------------------------------------------------------------------ GRANDES TROUPES
def naga():
    sk = '#3f9a7a'; m = Mat(sk, scale=1, gloss=.4); be = Mat('#d8e8a0', gloss=.3); h = E2('naga', 'cast', scale=1.06, w=1.0, main='R')
    hood_ = Geo()
    for s in (-1, 1): hood_ += slab([(0, -.34), (s * .30, -.16), (s * .50, .16), (s * .44, .42), (s * .18, .52), (0, .46)][::s], .09, m, bevel=.03).at(y=.14, z=HC - .05) + slab([(s * .10, -.10), (s * .30, .0), (s * .36, .22), (s * .22, .30), (s * .10, .20)][::s], .03, be, bevel=.01).at(y=.075, z=HC - .05)
    h.add('head', skull(m), hood_, eyes('#ffe23a', '#c8481e', rx=.085, rz=.085, slant=24, ez=.0, brow='#1f5a48', bk=1.2), maw(.15, -.225, 2), hat('circlet', '#3fe0ff', GOLD), *[tuft((0, -.34 + .1 * i, HC + .36), (0, -.26 + .12 * i, HC + .50), (0, -.14 + .13 * i, HC + .50), .05, Mat('#ffb04a', gloss=.3), flat_=.4) for i in range(4)])
    h.add('torso', torso(m, 1.0), ball(.20, .06, .24, be).at(y=-.20, z=.20), lathe([(.17, -.05), (.32, -.01), (.28, .05), (.15, .07)], GOLD, sy=.88).at(z=.44), belt(GOLD, None, 1.02)); h.arms(m, m, m, .084, bracer=GOLD, cuff=GOLD); claws(h, '#1f4a3c', .13, .024); h.mainhand(staff('orb', '#3fe0ff', wood('#3a6a6a'), GOLD))
    h.joint('queue', 'hips', (0, 0, 0))
    def tl(p, a, t):
        w = .05 * math.sin(TAU * p); P = [(0, 0, .12), (0, .02, -.16), (.02, -.10, -.40), (.30 + w, .06, -.46), (.34, .40, -.47), (.0 - w, .56, -.47), (-.34, .44, -.47), (-.52 - w, .62, -.44), (-.46 - w * 2, .84, -.30)]; P = [np.array(x, float) for x in P]
        return tube(P, [.225, .215, .205, .185, .155, .125, .095, .060, .010], m, seg=16, n=46) + tube([q + np.array([0, -.10 if i < 3 else -.03, 0]) for i, q in enumerate(P[:4])], [.15, .15, .13, .05], be, seg=12, n=18)
    h.dynamic('queue', tl); return h


def minotaure():
    sk = '#7a4a32'; m = Mat(sk, fur=.6); dk = Mat('#4a2a20', fur=.8); h = E2('minotaure', 'heavy', scale=1.42, w=1.44, headk=.88, neck=.48)
    g = skull(m) + tube([(0, -.24, HC - .12), (0, -.42, HC - .20), (0, -.52, HC - .24)], [.22, .19, .165], m, flat_=.85) + ball(.15, .06, .11, Mat('#d8a088', gloss=.5)).at(y=-.60, z=HC - .22) + sum([ball(.035, .02, .028, flat('#3a1a18')).at(x=s * .07, y=-.655, z=HC - .21) for s in (-1, 1)], None) + ring(.075, .020, GOLD).at(rx=90).at(y=-.655, z=HC - .31) + eyes('#ff9a2a', '#a8141a', rx=.070, rz=.066, slant=26, ez=.06, brow='#33181a', bk=1.5)
    for s in (-1, 1): g += tube([(s * .28, .0, HC + .22), (s * .56, -.06, HC + .28), (s * .70, -.14, HC + .48), (s * .62, -.16, HC + .74)], [.105, .09, .06, .008], BONE, n=18) + tuft((s * .36, .06, HC + .08), (s * .56, .10, HC + .04), (s * .68, .14, HC - .08), .10, m, flat_=.4)
    g += sum([tuft((x, -.24, HC + .36), (x * 1.2, -.38, HC + .36), (x * 1.3, -.42, HC + .20), .07, dk, flat_=.5) for x in (-.12, 0, .12)], None); h.add('head', g)
    h.add('torso', torso(m, 1.44, belly=.02), furcollar('#4a2a20', 1.45), belt(DLEATHER, GOLD, 1.44), *[tube([(s * .34, -.20, .42), (0, -.38, .26)], .045, leather('#8a2f24'), flat_=.5) for s in (-1, 1)], ball(.08, .04, .08, GOLD).at(y=-.39, z=.26)); h.add('hips', tassets(leather('#8a2f24'), GOLD, n=8, L=.24, w=1.40)); legs(h, dk, dk, r=.125, big=1.0); h.arms(m, m, m, .132, bracer=metal('#a8743a', .4), cuff=GOLD); h.add('armL', pauldron('spike', metal('#8a94a6', .4), GOLD, 1.35)); h.mainhand(axe(1.16, metal('#aab4c4', .5), True, 1.45, wood('#5a3a26'), GOLD)); return h


def vampire():
    sk = '#d8d4e4'; h = E2('vampire', 'claw', scale=1.06, w=1.02); rd = '#a8142a'; bk = '#2a2034'
    h.add('head', face(sk, '#ff2a3a', '#1a1424', 'angry', blush=False), hair('swept', '#1f1a2c'), *[tuft((x, face_y(x, -.205) - .004, HC - .205), (x, face_y(x, -.24) - .010, HC - .245), (x, face_y(x, -.27), HC - .285), .017, BONE, flat_=1) for x in (-.045, .045)], *[tuft((s * .36, .0, HC - .02), (s * .52, .04, HC + .06), (s * .62, .10, HC + .20), .07, skin(sk), flat_=.5) for s in (-1, 1)])
    h.add('torso', torso(cloth('#f0ecf4'), 1.02), breast(cloth(rd), GOLD, 1.02), belt(DLEATHER, GOLD, 1.02), ball(.05, .03, .06, Mat('#ff2a3a', glow=.5, gloss=1)).at(y=-.30, z=.42), *[tuft((s * .16, .10, .48), (s * .42, .12, .70), (s * .52, .06, .98), .17, cloth(bk), flat_=.25) for s in (-1, 1)], *[tuft((s * .12, .16, .48), (s * .22, .22, .76), (s * .24, .18, 1.02), .15, cloth(rd), flat_=.25) for s in (-1, 1)])
    h.add('hips', skirt(cloth(bk), .05, -.30, .27, .36, trim=Mat(rd), folds=8)); legs(h, cloth(bk), leather('#1a1420'), trim=GOLD); h.arms(cloth(bk), cloth(bk), skin(sk), .084, cuff=cloth('#f0ecf4')); claws(h, '#3a1420', .15, .024); capej(h, bk, rd, w=.34, flare=.34, L=.86, tatter=.12); return h


def chevalier_givre():
    m = metal('#7fa4cc', .6); t = metal('#dff2ff', .7); ge = glow('#8ff4ff'); h = E2('chevalier_givre', 'shield', scale=1.12, w=1.16); h.add('head', helm('great', m, t)); plate(h, m, t, 1.16, k=1.12, pa='round'); h.add('torso', tabard('#2a4a80', emblem('diamond', ge, .06), w=1.16, z1=-.30)); h.add('hips', tassets(m, t, n=7, L=.20, w=1.15), skirt(cloth('#2a4a80'), .05, -.22, .28, .36, folds=8))
    for i, a in enumerate((-44, -20, 4, 28)): h.add('head', shard((.30, .42, .36, .24)[i], .07, ICE).at(rx=-20, ry=a).at(x=math.sin(math.radians(a)) * .26, y=.06, z=HC + .34))
    for s, q in ((1, 'L'), (-1, 'R')): h.add('arm' + q, *[shard(L, .06, ICE).at(ry=s * b).at(x=s * .06, z=.08) for L, b in ((.36, 20), (.30, 52), (.22, 84))])
    bl = slab([(-.11, 0), (.11, 0), (.13, .30), (.07, .36), (.12, .56), (.0, .94), (-.10, .58), (-.14, .34), (-.08, .28)], .07, Mat('#a8e8ff', glow=.35, gloss=1), bevel=.025).at(rz=90)
    h.mainhand(held(tube([(0, 0, -.20), (0, 0, .10)], .034, LEATHER) + slab([(-.18, -.03), (.18, -.03), (.22, .05), (-.22, .05)], .07, t, bevel=.02).at(rz=90).at(z=.10) + bl.at(z=.13) + ball(.05, .05, .05, ge).at(z=-.22))); h.offhand(shield('kite', metal('#4a6a9a', .5), t, 'diamond', 1.02, ge).at(rx=90)); capej(h, '#2a4a80', '#16284c', tatter=.14, trim=furm('#e8f4ff')); return h


def pyromancien():
    c = '#8a2418'; h = E2('pyromancien', 'cast', scale=1.02, w=1.02, main='R'); dk = Mat('#2a1014'); fi = Mat('#ffb02a', glow=.8)
    h.add('head', skull(dk), hat('hood', c, GOLD), *[ball(.075, .05, .050, glow('#ffc23a')).at(x=s * .145, y=-.355, z=HC - .01, ry=s * -22) for s in (-1, 1)], *[tuft((x, -.33, HC - .20), (x * 1.1, -.38, HC - .18), (x * 1.1, -.36, HC - .13), .03, glow('#ff8a1e'), flat_=.8) for x in (-.10, -.03, .04, .11)])
    robe(h, c, GOLD, 1.04); h.add('torso', belt(LEATHER, GOLD, 1.04), tabard('#e0702a', emblem('flame', fi, .10), wd=.14, z1=-.40), furcollar('#3a1a1c', 1.02)); sleeves(h, c, GOLD, skin('#b8785a'), .20); h.both('arm', pauldron('spike', metal('#6a3a34', .4), GOLD, .98))
    h.mainhand(held(tube([(0, 0, -.72), (0, 0, .74)], [.032, .036], wood('#3a2024'), seg=9) + lathe([(.05, 0), (.15, .10), (.18, .22), (.15, .24)], DARKIRON, seg=10, soft=False).at(z=.72) + sum([tuft((math.cos(a) * .16, math.sin(a) * .16, .90), (math.cos(a) * .26, math.sin(a) * .26, 1.02), (math.cos(a) * .18, math.sin(a) * .18, 1.20), .04, DARKIRON, flat_=.8) for a in np.linspace(0, TAU, 5)[:-1]], None)))
    h.joint('feu', 'hand' + h.main, (0, 0, 0)); f = flame('#ff5a14', '#ffe27a', .17, .46, seed=5); h.dynamic('feu', lambda p, a, t: held(f(p, a, t).at(z=.92))); h.joint('feub', 'hand' + h.off, (0, -.06, -.14)); f2 = flame('#ff7a1a', '#ffe27a', .10, .26, seed=7); h.dynamic('feub', lambda p, a, t: f2(p, a, t)); return h


def tambour():
    sk = '#8a9a48'; m = Mat(sk, gloss=.12); h = E2('tambour', 'dual', scale=1.12, w=1.32); h.add('head', orc_head(sk, m), hair('topknot', '#33201c'), *[arcpatch(s * .22, -.10, .09, .020, 0, '#c82a24', .010, rot=s * 16) for s in (-1, 1)]); h.add('torso', torso(m, 1.32), furcollar('#7a5a3c', 1.30), *[tube([(s * .30, .0, .50), (s * .26, -.26, .30), (s * .24, -.38, .12)], .035, LEATHER, flat_=.5) for s in (-1, 1)]); h.add('hips', tassets(leather('#8a3a2a'), BONE, n=8, L=.20, w=1.30)); legs(h, m, furm('#5a4232'), r=.118, trim=furm('#8a6a4c')); h.arms(m, m, m, .112, bracer=leather('#8a3a2a'), cuff=BONE); h.both('arm', pauldron('round', IRON, BRONZE, 1.10))
    dr = lathe([(.33, -.02), (.37, .06), (.37, .30), (.33, .38)], Mat('#b83a2a', wood=.6), seg=26, soft=False) + lathe([(.335, 0), (.02, .02)], Mat('#f4e2bc', fur=.1), seg=26).at(z=.38) + ring(.365, .032, GOLD).at(z=.35) + ring(.365, .032, GOLD).at(z=.0) + sum([tuft((math.cos(a) * .37, math.sin(a) * .37, .28), (math.cos(a) * .40, math.sin(a) * .40, .18), (math.cos(a) * .37, math.sin(a) * .37, .06), .035, BONE, flat_=.8) for a in np.linspace(0, TAU, 9)[:-1]], None) + skull(BONE).at(sc=.24).at(y=-.40, z=.10)
    h.add('torso', dr.at(rx=12).at(y=-.50, z=-.16)); ml = held(tube([(0, 0, -.16), (0, 0, .36)], .030, wood('#6a4026'), seg=8) + ball(.115, .115, .125, Mat('#e8d4a8', fur=.6)).at(z=.42) + ring(.08, .022, cloth('#b03a2a')).at(z=.33)); h.mainhand(ml); h.offhand(ml); return h


def yeti():
    fu = Mat('#eef6ff', fur=.95); f2 = Mat('#b8d4ee', fur=.95); sk = '#6a9ac8'; m = Mat(sk, gloss=.2); h = E2('yeti', 'claw', scale=1.46, w=1.50, headk=.88, neck=.46)
    g = ball(.47, .44, .46, fu, nu=26).at(z=HC) + ball(.33, .15, .29, m).at(y=-.33, z=HC - .05) + eyes('#fff2a0', '#1a6ad8', rx=.066, rz=.070, slant=20, ez=.03, brow='#dfeefa', bk=2.0).at(y=-.125) + maw(.17, -.20, 0, c='#1f2a5a').at(y=-.14) + tusks(1.0, .11, -.22).at(y=-.14) + ball(.07, .05, .045, Mat('#3a5a8a', gloss=.6)).at(y=-.52, z=HC - .06)
    for s in (-1, 1): g += tube([(s * .28, -.02, HC + .30), (s * .50, -.06, HC + .42), (s * .54, -.14, HC + .66), (s * .42, -.16, HC + .80)], [.095, .08, .05, .006], Mat('#4a5a7a', gloss=.4))
    for i in range(12): a = i / 12 * TAU; g += tuft((math.sin(a) * .40, .02, HC + math.cos(a) * .40), (math.sin(a) * .52, .02, HC + math.cos(a) * .52), (math.sin(a) * .58, .06, HC + math.cos(a) * .54 - .10), .11, fu if i % 2 else f2, flat_=.5)
    h.add('head', g); h.add('torso', lathe([(.20, -.10), (.40, .0), (.46, .18), (.44, .36), (.28, .52)], fu, sy=.84), ball(.24, .10, .24, Mat('#cfe4f6', fur=.9)).at(y=-.34, z=.18), *[tuft((math.sin(a) * .40, -math.cos(a) * .33, z), (math.sin(a) * .48, -math.cos(a) * .40, z - .08), (math.sin(a) * .46, -math.cos(a) * .38, z - .22), .11, f2 if i % 2 else fu, flat_=.4) for i, a in enumerate(np.linspace(0, TAU, 13)[:-1]) for z in (.42, .14)])
    for s in 'RL':
        h.add('arm' + s, tube([(0, 0, .06), (0, 0, -.24)], [.17, .15], fu), *[tuft((math.sin(a) * .12, -math.cos(a) * .12, .0), (math.sin(a) * .20, -math.cos(a) * .20, -.10), (math.sin(a) * .18, -math.cos(a) * .18, -.24), .08, f2 if i % 2 else fu, flat_=.5) for i, a in enumerate(np.linspace(0, TAU, 7)[:-1])]); h.add('fore' + s, tube([(0, 0, .04), (0, 0, -.22)], [.14, .15], fu), fist(m, .135)); h.add('leg' + s, tube([(0, 0, .06), (0, 0, -.20)], [.18, .15], fu)); h.add('shin' + s, tube([(0, 0, .03), (0, 0, -.14)], [.15, .16], fu), ball(.15, .22, .08, m).at(y=-.06, z=-.18))
    claws(h, ICE, .20, .038)
    for x, r_ in ((-.26, -30), (-.10, -14), (.10, 14), (.26, 30)): h.add('torso', shard(.36, .07, ICE).at(rx=-34, ry=r_).at(x=x, y=.20, z=.44))
    return h


def ange_dechu():
    sk = '#c8b8d8'; m = metal('#4a3f5c', .6); t = metal('#b83a4a', .5); h = E2('ange_dechu', 'slash', scale=1.08, w=1.06); ge = glow('#ff4a5a')
    h.add('head', face(sk, '#ff4a5a', '#f0e8f8', 'angry', blush=False), hair('long', '#efe8f6'), ring(.27, .030, Mat('#8a2438', gloss=.6)).at(rx=-14).at(y=.04, z=HC + .58), *[shard(.13, .035, ge).at(x=math.cos(a) * .27, y=math.sin(a) * .26 + .04, z=HC + .57) for a in (0.4, 2.0, 3.6, 5.2)])
    plate(h, m, t, 1.06, k=1.05, pa='layered'); h.add('torso', emblem('cross', ge, .085).at(ry=180).at(y=-.30, z=.30)); h.add('hips', skirt(cloth('#3a2c4c'), .05, -.32, .27, .40, trim=t, folds=9, amp=.03), tassets(m, t, n=6, L=.18, w=1.06)); h.mainhand(sword(1.0, .085, metal('#8a7a9a', .6), t, LEATHER, '#ff4a5a', '#ff4a5a', gw=.20))
    winged(h, lambda: wings('angel', '#3a2f4a', '#8a3a5a', 1.18), .12, .20, .36, 4, 16, (26, 20)); hover(h, .46, .06); return h


def golem_lave():
    h = E2('golem_lave', 'claw', scale=1.36, w=1.55, neck=.56); golem_kit(h, '#54424a', '#ff8a2a', moss=False, seed=21); la = glow('#ff7a1a'); rng = np.random.default_rng(8)
    for i in range(7): a = rng.uniform(-2.2, 2.2); z = rng.uniform(.12, .56); h.add('torso', tube([(math.sin(a) * .44, -math.cos(a) * .35, z), (math.sin(a + .2) * .47, -math.cos(a + .2) * .37, z - .09), (math.sin(a + .1) * .45, -math.cos(a + .1) * .36, z - .20)], .022, la.w(ol=0)))
    for x, y, z, L in ((-.26, .10, .60, .30), (-.06, .14, .66, .40), (.16, .12, .64, .34), (.32, .08, .56, .26)): h.add('torso', lathe([(.07, 0), (.12, .06), (.09, .18), (.05, L)], Mat('#3a2c34', fur=.3), seg=8, soft=False).at(rx=-16, ry=x * 50).at(x=x, y=y, z=z), ball(.05, .05, .03, la).at(rx=-16, ry=x * 50).at(x=x + math.sin(math.radians(x * 50)) * L, y=y + .27 * L, z=z + L * .95))
    h.joint('fl', 'head', (0, .02, .40)); f = flame('#ff5a14', '#ffd86a', .20, .36, seed=9); h.dynamic('fl', lambda p, a, t: f(p, a, t)); return h


def rodeur():
    h = E2('rodeur', 'dual', scale=1.04, w=1.0); c = '#3a3460'; ge = glow('#c86aff'); h.add('head', skull(Mat('#140e22')), hat('hood', c, Mat('#8a6ad8')), *[ball(.080, .05, .042, ge).at(x=s * .145, y=-.355, z=HC - .01, ry=s * -26) for s in (-1, 1)], lathe([(.36, -.10), (.39, 0), (.34, .08)], cloth('#5a3f9a'), sy=.98).at(z=HC - .24))
    h.add('torso', torso(cloth(c), 1.0), breast(leather('#4a3a6a'), metal('#8a8ab0', .4), 1.0), belt(DLEATHER, metal('#8a8ab0', .4), 1.0), tube([(-.24, -.15, .42), (0, -.30, .27), (.24, -.18, .10)], .032, DLEATHER, flat_=.5)); h.arms(cloth(c), cloth(c), leather('#2a2240'), .082, bracer=leather('#4a3a6a')); h.both('arm', pauldron('spike', metal('#5a5480', .5), metal('#8a8ab0', .4), .95)); d = held(hilt(metal('#8a8ab0', .4), DLEATHER, .12, ge, .14) + blade(.62, [.05, .062, .07, .05, 0], .035, metal('#8a7ac0', .7), curve=.16).at(z=.03) + slab([(-.012, .06), (.012, .06), (.006, .46), (-.006, .46)], .046, ge.w(ol=0)).at(rz=90, z=.03)); h.mainhand(d); h.offhand(d)
    veilof(h, c, '#55469a', .26, .52); capej(h, c, '#8a5ad8', tatter=.16, flare=.26, L=.72); return h


def archimage():
    c = '#33407a'; h = E2('archimage', 'cast', scale=1.08, w=1.04, main='R'); sk = '#a8b0c8'; ge = Mat('#ff6ad8', glow=.8, gloss=1)
    h.add('head', face(sk, '#ff6ad8', '#e8e4f4', 'angry', old=True, glowing=None, blush=False), beard('long', '#dcd8ec'), hair('long', '#dcd8ec'), hat('wizard', c, metal('#d8a84a', .5))); robe(h, c, GOLD, 1.06); h.add('torso', belt(GOLD, None, 1.06), breast(cloth('#5a2f7a'), GOLD, 1.0), ball(.06, .04, .07, ge).at(y=-.33, z=.06)); h.add('hips', tabard('#5a2f7a', emblem('star', ge, .08), w=1.1, wd=.13, z0=.05, z1=-.40)); sleeves(h, c, GOLD, skin(sk), .22); h.both('arm', pauldron('layered', cloth('#5a2f7a'), GOLD, 1.0)); h.mainhand(staff('crystal', '#ff6ad8', wood('#2a2440'), GOLD, 1.05)); capej(h, '#5a2f7a', '#1c1436', trim=GOLD, tatter=.08, flare=.28)
    h.joint('runes', 'torso', (0, 0, .30)); bk = book('#8a2f5a', '#ff9af0')
    def orb_(p, a, t):
        g = None
        for i in range(3): b = TAU / 4 + TAU * i / 3 + TAU * p / 3; x, y, z = math.cos(b) * .84, math.sin(b) * .50, .18 + .12 * math.sin(b * 2); g = slab(star(4, .10, .040), .035, ge).at(rz=48).at(x=x, y=y, z=z) + ring(.12, .012, ge.w(ol=.3)).at(rx=90, rz=48).at(x=x, y=y, z=z) + g
        return g
    h.dynamic('runes', orb_); return h


def dragon_os():
    h = dragon_body(Beast('dragon_os', face=-60, scale=.98, outline=.034), '#d8d0ba', '#8a8494', '#6a4a9a', '#b46bff', '#b46bff', bony=True)
    for i in range(5):
        y = -.34 + i * .17
        for s in (-1, 1): h.add('body', tube([(s * .06, y, .30), (s * .32, y - .02, .14), (s * .33, y - .05, -.10), (s * .12, y - .07, -.25)], [.030, .038, .034, .018], BONE, seg=8, n=12))
    for s in (-1, 1): h.add('head', ball(.075, .05, .062, flat('#1a1024')).at(x=s * .13, y=-.150, z=.10, ry=s * -28), ball(.040, .035, .036, glow('#c88aff')).at(x=s * .145, y=-.188, z=.10))
    h.add('body', ball(.13, .13, .13, Mat('#b46bff', glow=.9)).at(y=-.30, z=-.04)); return h


def bourreau():
    sk = '#c88a6a'; m = Mat(sk, gloss=.12); bk = '#3a2c34'; h = E2('bourreau', 'heavy', scale=1.32, w=1.48, headk=.86, neck=.47)
    g = ball(.43, .41, .43, cloth(bk), nu=24).at(z=HC) + lathe([(.42, -.10), (.50, -.20), (.56, -.30), (.52, -.30)], cloth(bk), sy=.92).at(z=HC - .18) + tuft((0, .0, HC + .36), (.04, .10, HC + .54), (.10, .24, HC + .58), .12, cloth(bk), flat_=.9)
    for s in (-1, 1): g += ball(.105, .05, .075, flat('#140c14')).at(x=s * .145, y=-.375, z=HC + .02, ry=s * -16) + ball(.055, .03, .050, glow('#ffce3a')).at(x=s * .145, y=-.415, z=HC + .02)
    g += sum([tube([(x - .03, -.405, HC - .17), (x + .03, -.40, HC - .23)], .010, flat('#8a6a5a'), seg=5) for x in (-.12, -.04, .04, .12)], None); h.add('head', g)
    h.add('torso', torso(m, 1.48, belly=.05), belt(DLEATHER, IRON, 1.48, belly=.05), *[tube([(s * .38, -.14, .46), (0, -.40, .24), (-s * .34, -.24, .08)], .046, leather('#5a2a24'), flat_=.5) for s in (-1, 1)], ring(.085, .028, IRON).at(rx=90).at(y=-.425, z=.25)); h.add('hips', skirt(leather('#5a2a24'), .05, -.30, .34, .44, trim=IRON, folds=9), *[ring(.045, .016, IRON).at(rx=90, ry=40 * (i % 2)).at(x=-.34 - .02 * i, y=-.14, z=-.02 - .07 * i) for i in range(4)]); legs(h, cloth(bk), leather('#3a2420'), r=.128, trim=IRON); h.arms(m, m, leather('#3a2420'), .136, bracer=IRON, cuff=leather('#5a2a24')); h.add('armR', pauldron('spike', IRON, BRONZE, 1.35))
    st = metal('#98a2b4', .5); h.mainhand(held(tube([(0, 0, -.40), (0, 0, 1.10)], .042, wood('#4a2c20'), seg=9) + slab([(-.05, -.12), (.10, -.14), (.44, -.36), (.52, -.10), (.50, .14), (.40, .36), (.10, .16), (-.05, .12), (-.20, .10), (-.34, .0), (-.20, -.10)], .09, st, bevel=.03).at(rz=-90).at(z=.90) + ball(.065, .065, .07, IRON).at(z=-.42) + ring(.062, .022, IRON).at(z=.74) + ring(.062, .022, IRON).at(z=1.06))); return h


def colosse_cristal():
    h = E2('colosse_cristal', 'claw', scale=1.50, w=1.55, neck=.56, outline=.036); golem_kit(h, '#6a6a9a', '#8ff4ff', moss=False, seed=33); cr = Mat('#7ae4ff', glow=.35, gloss=1); c2 = Mat('#c88aff', glow=.35, gloss=1)
    for x, y, z, rx, ry, L, r, k in ((-.30, .10, .56, -18, -34, .52, .12, 0), (-.10, .14, .62, -14, -12, .70, .14, 1), (.14, .14, .60, -12, 10, .60, .13, 0), (.34, .10, .54, -16, 36, .46, .11, 1), (.0, .28, .40, -56, 0, .44, .12, 0)): h.add('torso', shard(L, r, c2 if k else cr).at(rx=rx, ry=ry).at(x=x, y=y, z=z))
    h.add('head', *[shard(L, .07, cr if i % 2 else c2).at(rx=-10, ry=a).at(x=math.sin(math.radians(a)) * .18, y=.02, z=.40) for i, (a, L) in enumerate(((-40, .26), (-14, .36), (14, .32), (40, .24)))])
    for s, q in ((1, 'L'), (-1, 'R')): h.add('arm' + q, *[shard(L, .08, c2 if j else cr).at(ry=s * b).at(x=s * .10, z=.08) for j, (L, b) in enumerate(((.38, 24), (.32, 62)))]); h.add('fore' + q, *[shard(.24, .065, cr).at(ry=s * b).at(x=s * .12, z=-.14) for b in (60, 104)]); h.add('hand' + q, *[shard(.20, .050, cr).at(rx=150, ry=a).at(x=a * .003, y=-.10, z=-.06) for a in (-28, 0, 28)])
    return h


def elementaire():
    h = E2('elementaire', 'claw', scale=1.14, w=1.14); cl = Mat('#7a8ac0', fur=.8); c2 = Mat('#a8b8e8', fur=.8); ge = glow('#ffe96a'); el = glow('#9fe8ff')
    g = ball(.38, .36, .35, cl, nu=24).at(z=HC) + sum([ball(r, r * .9, r * .8, c2 if i % 2 else cl).at(x=x, y=y, z=HC + z) for i, (x, y, z, r) in enumerate(((-.26, .05, .24, .18), (.0, .04, .34, .22), (.26, .05, .24, .18), (-.34, .08, -.02, .15), (.34, .08, -.02, .15), (.08, .26, .20, .20), (-.14, .26, .08, .18)))], None)
    for s in (-1, 1): g += ball(.095, .05, .070, ge).at(x=s * .145, y=-.335, z=HC + .0, ry=s * -24) + slab([(0, 0), (.10, .12), (.05, .13), (.17, .34), (-.03, .18), (.03, .16)], .04, ge).at(sc=(s, 1, 1)).at(x=s * .26, y=-.02, z=HC + .36)
    g += patchy(.13, .055, '#1a2250').at(y=-.345, z=HC - .18); h.add('head', g)
    h.add('torso', *[ball(r, r * .85, r * .8, c2 if i % 2 else cl).at(x=x, y=y, z=z) for i, (x, y, z, r) in enumerate(((0, 0, .26, .33), (-.24, .0, .40, .20), (.24, .0, .40, .20), (0, -.10, .10, .25), (.12, .14, .20, .24), (-.12, .14, .18, .22)))], emblem('bolt', ge, .14).at(y=-.34, z=.26))
    for s in 'RL': h.add('arm' + s, ball(.17, .16, .16, c2), ball(.12, .12, .14, cl).at(z=-.14)); h.add('fore' + s, ball(.13, .13, .15, c2).at(z=-.06), ball(.155, .15, .145, cl).at(z=-.25), ring(.15, .020, el).at(z=-.14, ry=16))
    claws(h, '#ffe96a', .14, .030); h.joint('vent', 'hips', (0, 0, 0))
    def vent(p, a, t):
        g = None
        for i in range(6): r = .34 - .048 * i; b = TAU * p + i * .9; g = ring(r, .055 - .005 * i, c2 if i % 2 else cl, sec=7).at(rx=8 * math.sin(b), ry=8 * math.cos(b)).at(x=.05 * math.cos(b), y=.05 * math.sin(b), z=.06 - .105 * i) + g
        for i in range(3): b = TAU * p + i * TAU / 3; g += slab([(0, 0), (.06, .09), (.03, .10), (.10, .24), (-.02, .13), (.02, .12)], .025, ge).at(rz=48).at(x=.40 * math.cos(b), y=.34 * math.sin(b), z=-.30 + .1 * i)
        return g
    h.dynamic('vent', vent)
    def ex(r, o, p, a, t): o['hips.loc'] = tuple(np.array(o['hips.loc']) + [0, 0, .34 + .05 * math.sin(TAU * p)])
    h.extra = ex; return h


def cyclope():
    sk = '#c8a06a'; m = Mat(sk, gloss=.12); h = E2('cyclope', 'throw', scale=1.60, w=1.46, headk=.86, neck=.46, outline=.036)
    g = skull(m) + ball(.30, .22, .17, m).at(y=-.16, z=HC - .24) + ball(.185, .10, .175, flat('#fff6e8')).at(y=-.355, z=HC + .05) + ball(.095, .05, .100, glow('#4ac86a')).at(y=-.435, z=HC + .045) + ball(.040, .03, .055, flat('#10140c')).at(y=-.475, z=HC + .045) + ball(.028, .02, .028, flat('#fff')).at(x=-.045, y=-.475, z=HC + .10) + tube([(-.24, -.33, HC + .22), (0, -.45, HC + .215), (.24, -.33, HC + .25)], [.03, .065, .03], Mat('#7a4a2a', fur=.5)) + tusks(.72, .15, -.24).at(y=-.06) + tube([(-.13, -.385, HC - .215), (0, -.405, HC - .20), (.13, -.385, HC - .215)], .015, flat('#4a2418')) + bigears(m, .18, .04, '#d88a6a') + tuft((0, -.26, HC + .36), (0, -.38, HC + .52), (0, -.34, HC + .76), .095, BONE, flat_=1)
    h.add('head', g); h.add('torso', torso(m, 1.48, belly=.06), belt(DLEATHER, BONE, 1.48, belly=.05), tube([(-.38, -.18, .46), (0, -.42, .24), (.34, -.26, .06)], .070, furm('#7a5236'), flat_=.5)); h.add('hips', skirt(furm('#7a5236'), .05, -.26, .36, .44, folds=10, amp=.04)); legs(h, m, m, r=.135, big=1.05, trim=furm('#a87a4c')); h.arms(m, m, m, .142, bracer=leather('#5a3a28'), cuff=BONE); rng = np.random.default_rng(11)
    h.joint('weap', 'hand' + h.main, (0, 0, 0)); h.add('weap', boulder(.19, Mat('#8d8a90', fur=.3), rng, (1.05, 1, .95)).at(y=-.06, z=-.20), ball(.09, .09, .04, Mat('#7ab04a', fur=.9)).at(y=-.06, z=-.02)); return h


def garde_demon():
    sk = '#a82f2a'; m = Mat(sk, gloss=.25); dk = metal('#4a3540', .5); t = metal('#e0902e', .5); ge = glow('#ffb52e'); h = E2('garde_demon', 'thrust', scale=1.28, w=1.28, headk=.90, neck=.50)
    h.add('head', demon_head(sk, m, metal('#33222e', .5), '#ffc23a', 1.0), lathe([(.42, -.04), (.45, 0), (.42, .05)], t, sy=.96).at(z=HC + .22), slab([(-.07, -.10), (.07, -.10), (.10, .10), (0, .22), (-.10, .10)], .05, t, bevel=.015).at(y=-.43, z=HC + .25), ball(.035, .03, .05, ge).at(y=-.465, z=HC + .27))
    plate(h, dk, t, 1.28, k=1.26, pa='spike'); h.add('torso', tabard('#8a1f1a', emblem('flame', ge, .09), w=1.28, wd=.16, z1=-.34)); h.add('hips', tassets(dk, t, n=7, L=.22, w=1.26), skirt(cloth('#4a1418'), .05, -.28, .31, .41, folds=9)); h.mainhand(spear(1.28, metal('#7a5a64', .5), wood('#33181c'), t, .68, 'halberd', '#ffb52e')); h.offhand(shield('tower', dk, t, 'flame', 1.06, ge).at(rx=90)); capej(h, '#8a1f1a', '#33080c', w=.34, flare=.24, tatter=.12)
    h.joint('tail', 'hips', (0, .20, .0)); h.dynamic('tail', lambda p, a, t: tube([(0, 0, 0), (.16, .24, -.20), (.34 + .08 * math.sin(TAU * p), .44, -.10), (.40 + .12 * math.sin(TAU * p + .8), .56, .18)], [.07, .055, .04, .025], m) + tuft((.40 + .12 * math.sin(TAU * p + .8), .56, .16), (.40 + .12 * math.sin(TAU * p + .8), .58, .28), (.40 + .12 * math.sin(TAU * p + .8), .56, .42), .09, metal('#33222e', .5), flat_=.35)); return h


def hydre():
    """Trois cous sur un même corps, chaque tête mord à son tour."""
    h = Beast('hydre', face=-56, scale=1.06, outline=.034); s_ = Mat('#3f8a5a', scale=1, gloss=.35); bl = Mat('#d8dc9a', gloss=.3); mem = Mat('#e8a03a', gloss=.3); h.joint('body', 'root', (0, 0, .62)); h.joint('cous', 'body', (0, 0, 0)); h.joint('tail', 'body', (0, 0, 0)); h.joint('legs', 'body', (0, 0, 0))
    h.add('body', tube([(0, .52, -.06), (0, .22, .04), (0, -.16, .06), (0, -.44, .12)], [.20, .37, .41, .28], s_, seg=20, n=16), tube([(0, .36, -.20), (0, .06, -.24), (0, -.24, -.18), (0, -.44, -.02)], [.14, .24, .27, .18], bl, seg=14, n=12), *[tuft((0, -.30 + i * .17, .36 + .05 * (i in (1, 2))), (0, -.24 + i * .17, .54), (0, -.10 + i * .17, .56), .085, mem, flat_=.3) for i in range(5)])
    def headg(j):
        g = ball(.17, .19, .135, s_).at(y=-.02, z=.03) + tube([(0, -.10, .03), (0, -.26, .01), (0, -.40, .0)], [.125, .10, .075], s_, flat_=.75) + tube([(0, .02, -.02), (0, -.16, -.06 - .10 * j), (0, -.33, -.06 - .22 * j)], [.09, .075, .045], bl, flat_=.55)
        for s in (-1, 1): g += ball(.040, .032, .034, glow('#ffd83a')).at(x=s * .112, y=-.135, z=.085, ry=s * -28) + tube([(s * .04, -.20, .105), (s * .11, -.165, .140), (s * .17, -.05, .13)], [.02, .034, .012], s_) + tuft((s * .10, .06, .10), (s * .18, .20, .18), (s * .18, .34, .16), .045, mem, flat_=.5) + tuft((s * .045, -.37, -.02), (s * .046, -.38, -.07), (s * .04, -.37, -.13), .020, BONE, flat_=1) + tuft((s * .075, -.24, -.03), (s * .078, -.24, -.07), (s * .07, -.24, -.11), .016, BONE, flat_=1)
        return g
    N = ((-.17, -.34, .10, -.44, -.62, .74), (.0, -.38, .16, .0, -.50, 1.10), (.17, -.34, .10, .44, -.66, .66))
    def necks(p, a, t):
        g = None; st = h.st
        for i, (x, y, z, hx_, hy, hz) in enumerate(N):
            q = TAU * (p + i / 3); b = st.get('bite', (0, 0, 0))[i]; dn = st.get('dn', 0); H = np.array([hx_ * (1 - .4 * b) + .04 * math.sin(q), hy + .05 * math.cos(q) - .46 * b, hz + .05 * math.sin(q) - .30 * b - (hz - .0) * .86 * dn]); A = np.array([x, y, z]); M_ = A * .45 + H * .55 + np.array([x * .8, .16 * (1 - b), .12]); P = [A, A + [x * .5, -.14, .18], M_, H + [0, .12, .0]]
            g = tube(P, [.155, .135, .115, .105], s_, seg=14, n=16) + tube([w + np.array([0, -.05, -.05]) for w in P], [.105, .09, .078, .07], bl, seg=10, n=16) + sum([tuft(crom(P, .2 + .2 * k) + [0, .05, .07], crom(P, .2 + .2 * k) + [0, .12, .14], crom(P, .2 + .2 * k) + [0, .19, .12], .04, mem, flat_=.3) for k in range(4)], None) + headg(.25 + .9 * st.get('jaw', (0, 0, 0))[i]).at(rx=6 + 16 * b + 30 * dn, rz=(-16, 0, 16)[i] * (1 - b)).at(*H) + g
        return g
    h.dynamic('cous', necks)
    def tail(p, a, t): w = lambda d: .10 * math.sin(TAU * p - d); return tube([(0, .46, -.06), (w(.3) * .4, .84, -.26), (w(1.0), 1.16, -.36), (w(1.8) * 1.5, 1.44, -.22), (w(2.4) * 1.8, 1.58, .04)], [.20, .15, .10, .06, .008], s_, seg=14, n=22)
    h.dynamic('tail', tail)
    def lg(p, a, t):
        g = None; st = h.st
        for i, (x, y) in enumerate(((.30, -.28), (-.30, -.28), (.30, .32), (-.30, .32))):
            oy, oz = st['feet'][i]; ft = np.array([x * 1.18, y - .04 + oy, -.55 + oz]); g = tube([(x * .8, y, .0), (x * 1.25, y + (.10 if i < 2 else -.10), -.26), ft], [.15, .125, .095], s_, seg=11, n=10) + ball(.12, .16, .07, s_, nu=12, nv=7).at(*(ft + [0, -.04, 0])) + sum([tuft(ft + [c * .07, -.16, .01], ft + [c * .08, -.23, .0], ft + [c * .08, -.25, -.05], .028, DARKIRON, flat_=1) for c in (-1, 0, 1)], None) + g
        return g
    h.dynamic('legs', lg)
    def fn(an, t):
        sn = math.sin(TAU * t); F = [(0, 0)] * 4; p = {'body.loc': (0, 0, .012 * sn)}; h.st.update(bite=(0, 0, 0), jaw=(.2 + .15 * sn,) * 3, dn=0)
        if an == 'walk':
            F = []
            for i, o in enumerate((0, .5, .5, 0)): u = (t + o) % 1; A = .16; F.append((-A + 2 * A * u / .6, 0) if u < .6 else (A - 2 * A * (.5 - .5 * math.cos((u - .6) / .4 * math.pi)), .13 * math.sin((u - .6) / .4 * math.pi)))
            p = {'body.loc': (0, 0, .025 * math.sin(2 * TAU * t)), 'body': (0, 2.5 * sn, 2 * sn)}
        if an == 'attack': B = [bump(t, .06 + .16 * i, .30 + .16 * i, .62 + .16 * i) for i in (1, 0, 2)]; h.st.update(bite=tuple(B), jaw=tuple(min(1, 1.6 * bump(t, .0 + .16 * i, .24 + .16 * i, .46 + .16 * i)) for i in (1, 0, 2))); p = {'body.loc': (0, -.08 * bump(t, .1, .5, .95), 0), 'body': (4 * bump(t, .1, .5, .95), 0, 0)}
        if an == 'hit': b = bump(t, 0, .4, 1); p = {'body.loc': (0, .14 * b, -.04 * b), 'body': (-9 * b, 0, 6 * b)}; h.st['jaw'] = (b, b, b)
        if an == 'death': d = ramp(t, .10, .80); p = {'body.loc': (0, 0, -.28 * d), 'body': (6 * d, 14 * d, 0)}; h.st.update(dn=d, jaw=(1 - d,) * 3); F = [(0, .28 * d)] * 4
        h.st['feet'] = F; return p
    h.fn = fn; h.height = 1.9 * 1.06; return h


ENEMIES2 = [rat, sporeux, crabe, harpie, sanglier, gnoll, momie, gargouille, naga, minotaure, feufollet, mimique, vampire, chevalier_givre, oeil, belier, pyromancien, hydre, scorpion, tambour, yeti, ange_dechu, golem_lave, rodeur, archimage, manticore, dragon_os, bourreau, colosse_cristal, elementaire, cyclope, garde_demon, horreur]
