"""Bestiaire : ennemis (tournés vers la gauche) et boss. Main forte = gauche, côté caméra."""
from parts import *
from anim import Human
from heroes import legs, capej, robe, sleeves, bowset, plate

EF = -48


def E(name, style, **k):
    h = Human(name, face=k.pop('face', EF), main=k.pop('main', 'L'), **k); h.style = style; return h


def eyes(c1='#ffe23a', c2='#d8481e', rx=.085, rz=.095, slant=18, ex=.155, ez=-.02, brow='#2f4a1c', bk=1.0):
    g = None
    for s in (-1, 1):
        g = patch(s * ex, ez, rx * 1.14, rz * 1.12, flat('#1c1220'), .004, rot=s * slant) + g
        g += patch(s * ex, ez, rx, rz, flat(c1), .009, rot=s * slant) + patch(s * ex * .96, ez - .008, rx * .42, rz * .56, flat(c2), .013) + patch(s * ex * .96, ez - .008, rx * .20, rz * .40, flat('#160c14'), .016)
        g += patch(s * ex - .028, ez + .035, rx * .24, rz * .2, flat('#fff'), .020) + arcpatch(s * ex, ez + rz * .78, rx * 1.45, .030 * bk, .010, brow, .024, rot=s * (slant + 6), taper=True)
    return g


def maw(w=.15, z=-.215, up=2, down=2, c='#3a1018', tooth='#fdf3d8', bend=-.02):
    g = patch(0, z, w, .042, flat(c), .008); 
    for i in range(up): x = (i - (up - 1) / 2) * w * 1.3 / max(1, up - .2); g += loft([[(x - .024, face_y(x, z) - .014, HC + z + .030), (x + .024, face_y(x, z) - .014, HC + z + .030), (x + .02, face_y(x, z) + .02, HC + z + .03)], [(x - .002, face_y(x, z) - .030, HC + z - .03), (x + .002, face_y(x, z) - .030, HC + z - .03), (x, face_y(x, z) - .02, HC + z - .03)]], Mat(tooth, ol=.3))
    return g


def tusks(k=1.0, x=.12, z=-.25):
    g = None
    for s in (-1, 1): g = tuft((s * x, face_y(x, z) + .0, HC + z), (s * (x + .03), face_y(x, z) - .08, HC + z + .02), (s * (x + .05), face_y(x, z) - .05, HC + z + .17 * k), .042 * k, BONE, flat_=1) + g
    return g


def bigears(m, L=.52, up=.18, inner='#d88a6a'):
    g = None
    for s in (-1, 1):
        g = tuft((s * .36, .02, HC - .02), (s * (.44 + L * .4), .02, HC + .10), (s * (.40 + L), .10, HC + up), .135, m, flat_=.35) + tuft((s * .42, -.045, HC - .01), (s * (.46 + L * .36), -.04, HC + .09), (s * (.40 + L * .78), .04, HC + up * .75), .075, Mat(inner, ol=0), flat_=.3) + g
    return g


def skeletal(h, c=BONE):
    """Corps de squelette : côtes, colonne, os longs."""
    h.add('torso', tube([(0, .03, -.02), (0, .05, .2), (0, .02, .50)], .05, c), ball(.15, .11, .09, c).at(z=-.01))
    for i in range(4): z = .18 + i * .075; r = .20 - .012 * abs(i - 1); h.add('torso', ring(r, .028, c, sy=.78).at(y=-.0, z=z, rx=8))
    h.add('torso', tube([(0, -.155, .15), (0, -.165, .42)], .032, c), tube([(-.25, 0, .41), (0, -.10, .45), (.25, 0, .41)], .034, c))
    for s in 'RL':
        h.add('arm' + s, tube([(0, 0, .02), (0, 0, -.20)], [.055, .035, .05], c, n=6), ball(.06, .06, .06, c)); h.add('fore' + s, tube([(-.02, 0, .0), (-.02, 0, -.19)], .026, c), tube([(.025, 0, .0), (.025, 0, -.19)], .022, c), fist(c, .070))
        h.add('leg' + s, tube([(0, 0, .02), (0, 0, -.20)], [.06, .038, .055], c, n=6)); h.add('shin' + s, tube([(0, 0, .02), (0, 0, -.20)], [.05, .032, .045], c, n=6), ball(.075, .135, .05, c).at(y=-.05, z=-.20))


def skullhead(eye='#ff4a2a', jaw=True, c=BONE):
    g = ball(.385, .365, .355, c, nu=26, nv=16).at(z=HC + .05) + ball(.25, .20, .17, c).at(y=-.16, z=HC - .20)
    for s in (-1, 1):
        g += ball(.10, .07, .115, Mat('#1a0f1c', ol=.25)).at(x=s * .15, y=-.315, z=HC + .0, rz=s * 14) + ball(.045, .04, .045, glow(eye)).at(x=s * .145, y=-.375, z=HC + .0)
        g += tube([(s * .05, -.37, HC + .13), (s * .16, -.375, HC + .145), (s * .28, -.28, HC + .06)], [.03, .045, .02], c)
    g += slab([(-.04, -.04), (.04, -.04), (.0, .055)], .03, Mat('#1a0f1c', ol=.2)).at(y=-.352, z=HC - .11)
    for i in range(6): x = (i - 2.5) * .058; g += rbox(.05, .045, .075, lite(c.c, .3), .014).at(x=x, y=-.345 + abs(i - 2.5) * .018, z=HC - .225)
    return g


# ------------------------------------------------------------------ PETITES TROUPES
def gob_base(name, style, sk='#7fb63a', hat_=None, **k):
    h = E(name, style, scale=k.pop('scale', .78), w=.92, headk=1.12, **k); m = Mat(sk, gloss=.12)
    h.add('head', skull(m), eyes(brow=dark(sk, .55)), maw(.16, -.235, 3), bigears(m), tuft((0, face_y(0, -.07) + .03, HC - .06), (0, -.50, HC - .06), (0, -.58, HC - .20), .075, Mat(mix(sk, '#d8764a', .22), gloss=.2), flat_=.9))
    return h, m


def goblin():
    h, m = gob_base('goblin', 'slash'); h.add('torso', torso(m, .92), belt(LEATHER, IRON, .92), tube([(-.24, -.14, .42), (0, -.25, .25), (.2, -.18, .08)], .034, DLEATHER, flat_=.5)); h.add('hips', skirt(leather('#8a5a34'), .05, -.16, .25, .31, folds=7, amp=.03)); legs(h, m, leather('#5a3a26'), r=.085); h.arms(m, m, m, .070, bracer=LEATHER)
    h.add('head', lathe([(.40, -.05), (.425, 0), (.40, .05)], cloth('#b03a2a'), sy=.96).at(z=HC + .22), tuft((.1, .38, HC + .22), (.1, .52, HC + .2), (.18, .58, HC), .06, cloth('#b03a2a'), flat_=.4)); h.mainhand(club(.60)); return h


def gob_archer():
    h, m = gob_base('gob_archer', 'bow', '#8fae3f'); h.add('head', hat('hood', '#6b5a34', leather('#8a7444'))); h.add('torso', torso(cloth('#7a6a3c'), .92), belt(LEATHER, None, .92)); h.add('hips', skirt(cloth('#7a6a3c'), .05, -.17, .25, .31, folds=7, amp=.03)); legs(h, m, leather('#5a3a26'), r=.085); h.arms(m, m, m, .070, bracer=LEATHER); bowset(h, 'short', wood('#5f4326')); return h


def gob_bomber():
    h, m = gob_base('gob_bomber', 'throw', '#a8b83a'); g = metal('#8a6a4a', .3); h.add('head', dome(leather('#6a3f2a'), 1.12, chin=-.2, half=.62))
    for s in (-1, 1): h.add('head', ring(.10, .03, BRONZE).at(rx=90).at(x=s * .15, y=-.41, z=HC + .24, rz=s * 20), ball(.085, .03, .085, Mat('#8fe0ff', gloss=1, ol=.3)).at(x=s * .15, y=-.41, z=HC + .24, rz=s * 20))
    h.add('torso', torso(leather('#9a5a2c'), .96), belt(DLEATHER, BRONZE, .96)); legs(h, cloth('#4a4a5a'), leather('#5a3a26'), r=.085); h.arms(m, m, leather('#5a3a26'), .072)
    for i in range(3): h.add('torso', tube([(-.12 + .12 * i, .26, .10), (-.12 + .12 * i, .27, .46)], .062, Mat('#c8342a', gloss=.3), n=3), tube([(-.12 + .12 * i, .27, .46), (-.10 + .12 * i, .30, .58)], .012, Mat('#e8d8b0')))
    h.joint('weap', 'hand' + h.main, (0, 0, 0)); h.add('weap', held(ball(.17, .17, .17, Mat('#2e2c3c', gloss=.8)).at(z=.20) + lathe([(.05, 0), (.05, .05)], BRONZE, soft=False).at(z=.35) + tube([(0, 0, .39), (.03, 0, .47), (.0, 0, .54)], .014, Mat('#e8d8b0')) + ball(.05, .05, .05, glow('#ffc83a')).at(z=.56))); return h


def skeleton():
    h = E('skeleton', 'shield', scale=.94); skeletal(h); h.add('head', skullhead()); h.add('hips', skirt(cloth('#6a4a5c'), .03, -.20, .18, .25, folds=6, amp=.04)); h.both('arm', pauldron('round', IRON, BRONZE, .78)); h.mainhand(sword(.78, .06, metal('#a8a29a', .3), BRONZE, LEATHER, gw=.14)); h.offhand(shield('round', wood('#7a5232'), IRON, 'boss', .95).at(rx=90)); return h


def skel_archer():
    h = E('skel_archer', 'bow', scale=.94); skeletal(h); h.add('head', skullhead('#4ae0ff'), hat('hood', '#3d4a5c', leather('#5a6a80'))); h.add('hips', skirt(cloth('#3d4a5c'), .03, -.22, .18, .25, folds=6, amp=.04)); bowset(h, 'long', wood('#4a3a3a')); return h


def orc_head(sk, m, hr=None):
    g = skull(m) + ball(.30, .22, .17, m).at(y=-.17, z=HC - .24) + eyes('#ffd23a', '#a8281a', rx=.072, rz=.068, slant=22, ez=.005, brow=dark(sk, .5), bk=1.4) + tusks(1.1, .13, -.24).at(y=-.06) + bigears(m, .22, .10, mix(sk, '#c86a4a', .4))
    g += ball(.075, .07, .055, Mat(mix(sk, '#4a2a1a', .2))).at(y=-.40, z=HC - .09) + tube([(-.12, -.385, HC - .215), (0, -.40, HC - .20), (.12, -.385, HC - .215)], .014, flat('#3a1a18'))
    return g


def orc():
    sk = '#5f9440'; m = Mat(sk, gloss=.12); h = E('orc', 'smash', scale=1.06, w=1.30); h.add('head', orc_head(sk, m), hair('mohawk', '#2a1c20')); h.add('torso', torso(m, 1.30), belt(DLEATHER, BONE, 1.30), tube([(-.34, -.17, .44), (0, -.325, .26), (.30, -.22, .08)], .045, LEATHER, flat_=.5)); h.add('hips', tassets(leather('#7a4a2e'), n=7, L=.20, w=1.25)); legs(h, m, furm('#5a4232'), r=.118, trim=furm('#8a6a4c')); h.arms(m, m, m, .118, bracer=leather('#6a3f28'), cuff=IRON); h.add('arm' + h.main, pauldron('spike', IRON, BRONZE, 1.18) if h.main == 'L' else None); h.mainhand(axe(.84, metal('#98a2b4', .4), False, 1.20, trim=IRON)); return h


def orc_shaman():
    sk = '#6a9a58'; m = Mat(sk, gloss=.12); h = E('orc_shaman', 'cast', scale=1.0, w=1.12, main='R'); h.add('head', orc_head(sk, m), hair('long', '#3a3448'), hat('horns', BONE)); robe(h, '#7a3a5a', BONE, 1.08); h.add('torso', furcollar('#a88a6a', 1.10), belt(DLEATHER, BONE, 1.08)); sleeves(h, '#7a3a5a', BONE, m); h.mainhand(staff('skull', '#ff5adf', wood('#5a4232'), BONE))
    for i in range(7): a = math.radians(-60 + i * 20); h.add('torso', ball(.035, .035, .035, Mat('#e0529a' if i % 2 else '#4fe0c8', gloss=.5)).at(x=math.sin(a) * .25, y=-math.cos(a) * .28, z=.34 - .07 * math.cos(a)))
    return h


def troll():
    sk = '#5b8fa0'; m = Mat(sk, gloss=.1, fur=.15); h = E('troll', 'heavy', scale=1.52, w=1.48, headk=.82, neck=.46, outline=.034); h.add('head', skull(m), ball(.30, .22, .16, m).at(y=-.16, z=HC - .24), eyes('#ffe88a', '#c83a1a', .06, .06, 16, .13, .04, dark(sk, .5), 1.5), tuft((0, -.30, HC + .0), (0, -.56, HC - .02), (0, -.60, HC - .20), .115, Mat(mix(sk, '#c86a7a', .35), gloss=.3), flat_=.9), tusks(1.3, .15, -.24).at(y=-.06), bigears(m, .30, .02, mix(sk, '#c86a7a', .4)), hair('mohawk', '#c8502a'))
    h.add('torso', torso(m, 1.50, belly=.06), belt(DLEATHER, BONE, 1.50, belly=.05), ball(.25, .10, .22, Mat(lite(sk, .28), ol=0)).at(y=-.335, z=.18)); h.add('hips', skirt(furm('#7a5a3c'), .05, -.22, .36, .44, folds=11, amp=.03)); legs(h, m, m, r=.135, big=1.05); h.arms(m, m, m, .140, bracer=leather('#5a3a28'), cuff=furm('#a5855c')); h.mainhand(club(.95, '#6a4a30').at(sc=1.28))
    for i in range(6): h.add('torso', tuft(((-.24 + .1 * i), .22, .46), ((-.26 + .11 * i), .34, .52), ((-.26 + .11 * i), .36, .34), .07, furm('#8a5a3a'))) 
    return h


def dark_knight():
    h = E('dark_knight', 'shield', scale=1.10, w=1.16); m = metal('#4a4560', .5); t = metal('#a8323a', .4); h.add('head', helm('spiked', m, t)); plate(h, m, t, 1.16, k=1.15, pa='spike'); h.add('torso', tabard('#5a1a2a', emblem('diamond', glow('#ff5a3a'), .06), w=1.16, z1=-.30)); h.add('hips', tassets(m, n=7, L=.22, w=1.15)); h.mainhand(sword(.98, .085, metal('#6a6480', .5), t, LEATHER, '#ff3b2f', '#ff5a3a')); h.offhand(shield('kite', metal('#3a3650', .4), t, 'diamond', 1.02, glow('#ff5a3a')).at(rx=90)); capej(h, '#5a1a2a', '#2a0c16', tatter=.14); return h


def demon_head(sk, m, hornc, eye='#ffd83a', k=1.0):
    g = skull(m) + ball(.26, .18, .14, m).at(y=-.19, z=HC - .25) + eyes(eye, '#1a0a10', .085, .070, 26, .15, .0, dark(sk, .6), 1.5) + maw(.17, -.225, 4).at(y=-.055) + bigears(m, .22, .16, mix(sk, '#000', .3))
    for s in (-1, 1): g += tube([(s * .22, -.14, HC + .30), (s * .40 * k, -.22, HC + .44 * k), (s * .46 * k, -.10, HC + .68 * k), (s * .34 * k, .02, HC + .84 * k)], [.105, .09, .055, .006], hornc)
    return g


def imp():
    sk = '#d8453a'; m = Mat(sk, gloss=.25); h = E('imp', 'thrust', scale=.76, w=.90, headk=1.12); h.add('head', demon_head(sk, m, metal('#3a2a38', .3))); h.add('torso', torso(m, .90), ball(.15, .05, .16, Mat('#f0a070', ol=0)).at(y=-.19, z=.22)); h.add('hips', skirt(leather('#3a2030'), .05, -.15, .24, .29, folds=7, amp=.03)); legs(h, m, Mat('#3a2030', gloss=.4), r=.085); h.arms(m, m, m, .070, cuff=GOLD); h.mainhand(spear(.86, metal('#c8a24a', .5), wood('#3a2030'), GOLD, .46, 'trident'))
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'torso', (k * .10, .18, .32)); w = wings('bat', '#8a2420', '#e8703a', .62); h.add('wing' + q, w if k > 0 else w.mirx())
    h.joint('tail', 'hips', (0, .18, .0)); h.dynamic('tail', lambda p, a, t: tube([(0, 0, 0), (.05, .24, -.10), (.10 + .08 * math.sin(TAU * p), .42, .08), (.05 + .12 * math.sin(TAU * p + .8), .50, .32)], [.05, .04, .03, .02], m) + tuft((.05 + .12 * math.sin(TAU * p + .8), .50, .30), (.05 + .12 * math.sin(TAU * p + .8), .52, .40), (.05 + .12 * math.sin(TAU * p + .8), .50, .52), .07, Mat('#3a2030'), flat_=.35))
    def ex(r, o, p, a, t): f = math.sin(TAU * p * (2 if a == 'walk' else 1)) * (24 if a == 'walk' else 10); o['wingL'] = (0, -f - 4, 16); o['wingR'] = (0, f + 4, -16)
    h.extra = ex; return h


def cultist():
    h = E('cultist', 'book', scale=.98); h.add('head', skull(Mat('#1c1428')), hat('hood', '#3a2a5c', GOLD)); [h.add('head', ball(.055, .04, .04, glow('#ff5adf')).at(x=s * .14, y=-.36, z=HC - .02, rz=s * 14, ry=s * -16)) for s in (-1, 1)]; robe(h, '#3a2a5c', GOLD); h.add('torso', belt(cloth('#a8324a'), None), tabard('#a8324a', emblem('moon', GOLD, .07), wd=.11, z1=-.36)); sleeves(h, '#3a2a5c', GOLD, skin('#a89ac0'), .19); h.offhand(book('#5a1a3a', '#ff7adf').at(rx=90).at(z=-.10)); h.joint('orb', 'hand' + h.main, (0, 0, -.20)); h.add('orb', ball(.085, .085, .085, Mat('#ff5adf', glow=.9))); return h


def wraith():
    """Spectre : pas de jambes, lambeaux animés."""
    h = E('wraith', 'claw', scale=1.05); c = '#5fd8d0'; h.add('head', skull(Mat('#12303a', glow=.0)), hat('hood', '#2f8a94', Mat('#a8fff0', glow=.5))); [h.add('head', ball(.075, .05, .060, glow('#eaffff')).at(x=s * .145, y=-.35, z=HC - .01, ry=s * -20)) for s in (-1, 1)]; h.add('head', ball(.07, .04, .10, glow('#b8fff4')).at(y=-.34, z=HC - .21))
    h.add('torso', torso(cloth('#2f8a94')), furcollar('#4fb4b8', 1.0)); sleeves(h, '#2f8a94', Mat('#a8fff0', glow=.5), Mat('#c8fff4', glow=.5), .20)
    for s in 'RL':
        for i in range(3): h.add('hand' + s, tuft(((i - 1) * .05, -.04, 0), ((i - 1) * .07, -.12, -.06), ((i - 1) * .08, -.10, -.20), .030, Mat('#d8fff8', glow=.4), flat_=.8))
    h.joint('veil', 'hips', (0, 0, 0))
    def veil(p, a, t):
        g = None
        for i in range(11):
            b = i / 11 * TAU; L = .50 + .14 * math.sin(i * 2.3); sw = .07 * math.sin(TAU * p + i * 1.1)
            g = tube([(math.cos(b) * .20, math.sin(b) * .17, .12), (math.cos(b) * .29, math.sin(b) * .25 + .02, -.10), (math.cos(b) * .30 + sw * .5, math.sin(b) * .28 + .10 + sw, -.10 - L * .45), (math.cos(b) * .20 + sw, math.sin(b) * .22 + .26 + sw, -.10 - L * .75)], [.10, .12, .09, .005], Mat('#2f8a94' if i % 2 else '#47a8ac', fur=.5), seg=8, flat_=.6) + g
        return g
    h.dynamic('veil', veil)
    def ex(r, o, p, a, t): o['hips.loc'] = tuple(np.array(o['hips.loc']) + [0, 0, .24 + .05 * math.sin(TAU * p)])
    h.extra = ex; return h


def rockskin(rng, c, n=1): return Mat(mix(c, '#3a3848', rng.uniform(0, .22)) if rng.random() < .6 else lite(c, .12), fur=.25)


def boulder(r, m, rng, s=(1, 1, 1)):
    ph = rng.uniform(0, 9, 6)
    def f(x, y, z):
        d = np.array([x, y, z]); d = d / (np.linalg.norm(d) + 1e-9); k = 1 + .13 * math.sin(d[0] * 4.2 + ph[0]) * math.cos(d[1] * 3.7 + ph[1]) + .10 * math.sin(d[2] * 5 + ph[2]) + .05 * math.sin(d[0] * 9 + ph[3])
        q = d * k; m_ = np.max(np.abs(q)); q = q / (m_ ** .45); return tuple(q * r)
    g = ball(1, 1, 1, m, fn=f, nu=16, nv=10); g.v = g.v * np.array(s); return g


def golem_kit(h, c, gl, moss=True, k=1.0, seed=3):
    rng = np.random.default_rng(seed); R = lambda r, s=(1, 1, 1): boulder(r, rockskin(rng, c), rng, s)
    h.add('torso', R(.40, (1.18, .84, .92)).at(z=.30), R(.24, (1.2, .9, .7)).at(z=.0), R(.17).at(x=-.33, y=.10, z=.50), R(.15).at(x=.30, y=.14, z=.54)); h.add('torso', slab([(-.02, -.16), (.05, -.05), (.14, -.02), (.05, .04), (.02, .16), (-.05, .05), (-.14, .03), (-.05, -.04)], .06, glow(gl)).at(y=-.345, z=.32))
    h.add('head', R(.27, (1.12, .96, .92)).at(z=.22), R(.15, (1.5, .9, .5)).at(y=-.14, z=.36), R(.19, (1.1, .8, .5)).at(y=-.10, z=.06)); [h.add('head', ball(.060, .05, .045, glow(gl)).at(x=s * .12, y=-.265, z=.225)) for s in (-1, 1)]
    for s in 'RL':
        h.add('arm' + s, R(.20, (1.05, 1, 1)).at(z=.02), R(.13, (1, 1, 1.25)).at(z=-.15)); h.add('fore' + s, R(.16, (1, 1, 1.2)).at(z=-.08), R(.20, (1.05, 1.05, 1)).at(z=-.27)); h.add('leg' + s, R(.16, (1, 1, 1.2)).at(z=-.08)); h.add('shin' + s, R(.15, (1, 1, 1.1)).at(z=-.06), R(.18, (1.05, 1.3, .62)).at(y=-.04, z=-.17))
        h.add('fore' + s, tube([(-.10, -.13, -.16), (.0, -.20, -.22), (.05, -.18, -.33)], .016, glow(gl).w(ol=0)))
    if moss:
        mm = Mat('#7ab04a', fur=.9)
        for x, y, z, r in ((-.30, .06, .62, .13), (.10, .05, .66, .15), (.30, .10, .66, .11)): h.add('torso', ball(r, r, r * .42, mm).at(x, y, z))
        h.add('head', ball(.17, .15, .07, mm).at(y=.0, z=.46))


def golem():
    h = E('golem', 'heavy', scale=1.34, w=1.55, neck=.56, outline=.034); golem_kit(h, '#9a948c', '#5fe8ff'); h.style = 'claw'; return h


def treant():
    h = E('treant', 'claw', scale=1.36, w=1.25, neck=.60, outline=.034); b = wood('#7a5636'); rng = np.random.default_rng(5); lf = lambda: Mat(['#5f9a34', '#7ab83e', '#4f8a2e', '#93c44a'][rng.integers(4)], fur=.5)
    h.add('torso', lathe([(.25, -.14), (.27, .0), (.24, .16), (.29, .34), (.30, .48), (.24, .60)], b, seg=18).warp(lambda x, y, z: (x * (1 + .10 * math.sin(7 * math.atan2(y, x) + z * 3)), y * (1 + .10 * math.sin(7 * math.atan2(y, x) + z * 3)), z)))
    h.add('head', lathe([(.24, -.08), (.28, .08), (.27, .26), (.20, .38)], b, seg=18)); [h.add('head', ball(.075, .05, .06, glow('#ffd83a')).at(x=s * .12, y=-.245, z=.16, ry=s * -22), tube([(s * .03, -.29, .22), (s * .12, -.31, .27), (s * .22, -.22, .25)], [.03, .04, .01], b)) for s in (-1, 1)]; h.add('head', patchy(.13, .055, '#2a1810').at(y=-.285, z=.02), tuft((0, -.26, .14), (0, -.44, .12), (.02, -.50, .04), .05, b))
    for i in range(20): a = rng.uniform(0, TAU); r = rng.uniform(.05, .36); h.add('head', ball(.17, .16, .14, lf(), nu=12, nv=8).at(x=math.cos(a) * r, y=math.sin(a) * r * .9 + .03, z=.46 + .24 * (1 - r / .36) + rng.uniform(-.04, .06)))
    for s in 'RL':
        h.add('arm' + s, tube([(0, 0, .04), (0, 0, -.22)], [.105, .085], b)); h.add('fore' + s, tube([(0, 0, .03), (0, 0, -.25)], [.085, .10, .08], b)); h.add('leg' + s, tube([(0, 0, .05), (0, 0, -.22)], [.13, .11], b)); h.add('shin' + s, tube([(0, 0, .03), (0, 0, -.19)], [.11, .13], b))
        for i in range(4): a = (i - 1.5) * .8; h.add('hand' + s, tuft((math.sin(a) * .05, -.01, .02), (math.sin(a) * .12, -.06, -.10), (math.sin(a) * .13, -.12, -.20), .042, b, flat_=.9)); h.add('shin' + s, tuft((math.sin(a * 1.3) * .08, -math.cos(a * 1.3) * .08, -.16), (math.sin(a * 1.3) * .18, -math.cos(a * 1.3) * .2, -.17), (math.sin(a * 1.3) * .26, -math.cos(a * 1.3) * .28, -.23), .055, b, flat_=.9))
        for i in range(4): h.add('arm' + s, ball(.11, .11, .09, lf(), nu=10, nv=7).at(x=rng.uniform(-.08, .08), y=rng.uniform(-.08, .08), z=.05 + .03 * i))
    return h


def patchy(w, hh, c): return slab([(math.cos(a) * w, math.sin(a) * hh + .02 * math.cos(a * 5)) for a in np.linspace(0, TAU, 17)[:-1]], .03, Mat(c, ol=.2))


# ------------------------------------------------------------------ BÊTES (rigs dédiés)
class Beast(Rig):
    """Rig libre : s.fn(anim, t) -> pose ; les parties souples lisent s.st (état courant)."""
    def __init__(s, name, face=-58, scale=1.0, outline=.030, anims=None):
        super().__init__(name, face, scale, outline); s.st = {}; s.style = None; s.table = anims or dict(idle=(6, True), walk=(8, True), attack=(8, False), hit=(3, False), death=(7, False))
        s.height = 1.4 * scale

    def build(s):
        s.st = dict(an='idle', t=0); s.fn('idle', 0.0); super().build()

    def show(s, an, t):
        s.st = dict(an=an, t=t); p = s.fn(an, t); s.pose(p, t, an, t)


def bump(t, a, b, c):  # 0 -> 1 -> 0 lissé entre a, b, c
    if t <= a or t >= c: return 0.0
    u = (t - a) / (b - a) if t < b else (c - t) / (c - b); return u * u * (3 - 2 * u)


def ramp(t, a, b): u = min(1, max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u)


def legtube(hip, foot, bend, L, r, m, paw=None, seg=9):
    """Patte souple à deux segments + extrémité, cinématique inverse."""
    h, f = np.array(hip, float), np.array(foot, float); d = f - h; D = np.linalg.norm(d); D = min(D, L * .995); u = d / np.linalg.norm(d); f = h + u * D
    b = np.array(bend, float); b -= u * (b @ u); b /= np.linalg.norm(b) + 1e-9; k = math.sqrt(max((L / 2) ** 2 - (D / 2) ** 2, 0)); K = (h + f) / 2 + b * k
    g = tube([h, h * .45 + K * .55, K, K * .45 + f * .55, f], [r[0], r[0] * .95, r[1], r[1] * .8, r[2]], m, seg=seg, n=14)
    return g + paw.at(*f) if paw is not None else g


def eyeball(c, r=.05, dirx=0): return ball(r, r * .8, r * .85, glow(c))


def wolf_body(h, c, c2, eye, k=1.0, armor=None):
    f = furm(c); f2 = furm(c2); h.joint('body', 'root', (0, 0, .62)); h.joint('neck', 'body', (0, -.44, .10)); h.joint('head', 'neck', (0, -.26, .22)); h.joint('jaw', 'head', (0, -.10, -.07))
    h.add('body', tube([(0, .52, .0), (0, .30, .03), (0, -.05, .0), (0, -.35, .05), (0, -.52, .07)], [.14, .215, .21, .285, .20], f, seg=18, n=16), ball(.19, .30, .14, f2).at(y=-.18, z=-.10))
    rng = np.random.default_rng(2)
    for i in range(26):  # crinière
        a = rng.uniform(-1.9, 1.9); y = rng.uniform(-.56, -.10); r = .25; p = np.array([math.sin(a) * r, y, math.cos(a) * r * .9 + .05]); d = np.array([math.sin(a) * .5, .75, math.cos(a) * .6]); L = rng.uniform(.18, .30)
        h.add('body', tuft(p, p + d * L * .5 + [0, 0, .03], p + d * L, .075, f if i % 3 else f2, flat_=.5))
    for i in range(7): y = -.05 + i * .085; h.add('body', tuft((0, y, .20), (0, y + .08, .28), (0, y + .18, .25), .055, furm(dark(c, .25)), flat_=.5))
    h.add('neck', tube([(0, .12, -.06), (0, -.10, .08), (0, -.26, .20)], [.23, .20, .165], f, seg=14))
    for i in range(10): a = i / 10 * TAU; h.add('neck', tuft((math.sin(a) * .17, -.10, .07 + math.cos(a) * .16), (math.sin(a) * .28, .02, .06 + math.cos(a) * .25), (math.sin(a) * .30, .16, .0 + math.cos(a) * .24), .075, f2 if i % 2 else f, flat_=.5))
    h.add('head', ball(.205, .215, .18, f).at(y=-.03, z=.03), tube([(0, -.14, -.0), (0, -.30, -.02), (0, -.44, -.03)], [.125, .095, .062], f, flat_=.85), ball(.045, .04, .036, Mat('#16101a', gloss=1)).at(y=-.475, z=.005))
    for s in (-1, 1):
        h.add('head', tuft((s * .11, .04, .15), (s * .17, .06, .28), (s * .16, .10, .42), .078, f, flat_=.5), tuft((s * .115, .01, .17), (s * .165, .03, .27), (s * .155, .07, .36), .042, Mat('#c87a7a', ol=0), flat_=.4), tuft((s * .15, -.02, -.02), (s * .25, .08, -.05), (s * .26, .20, -.14), .07, f2, flat_=.5))
        h.add('head', ball(.042, .03, .030, glow(eye)).at(x=s * .105, y=-.195, z=.075, ry=s * -26), tube([(s * .03, -.23, .10), (s * .10, -.215, .135), (s * .17, -.13, .13)], [.022, .034, .012], furm(dark(c, .3))))
        for j in range(3): h.add('head', tuft((s * (.075 - .012 * j), -.20 - .09 * j, -.055), (s * (.078 - .012 * j), -.205 - .09 * j, -.09), (s * (.07 - .012 * j), -.20 - .09 * j, -.14 - (.03 if j == 2 else 0)), .019, BONE, flat_=1))
    h.add('jaw', tube([(0, .03, .0), (0, -.14, -.03), (0, -.28, -.02)], [.085, .07, .035], f2, flat_=.6), ball(.045, .12, .02, Mat('#c84a5a', ol=.3)).at(y=-.14, z=.025)); [h.add('jaw', tuft((s * .035, -.25, .0), (s * .037, -.25, .03), (s * .034, -.245, .08), .015, BONE, flat_=1)) for s in (-1, 1)]
    paw = ball(.085, .12, .055, f2, nu=12, nv=8).at(y=-.04, z=.02) + sum([tuft((x, -.13, .02), (x, -.18, .025), (x, -.20, -.01), .018, DARKIRON, flat_=1) for x in (-.045, 0, .045)], None)
    def legsf(p, a, t):
        g = None; st = h.st; L = .70
        for i, (x, y0) in enumerate(((.155, -.36), (-.155, -.36), (.15, .44), (-.15, .44))):
            fy, fz = st['feet'][i]; by = (0, .9, .1) if i < 2 else (0, -.9, .2)
            g = legtube((x, y0, -.05), (x * 1.08, y0 + fy, -.60 + fz), (0, 1, 0) if i < 2 else (0, -1, 0), L * (1.0 if i < 2 else 1.04), (.125 if i >= 2 else .11, .075, .062), f, paw) + g
        return g
    h.joint('legs', 'body', (0, 0, 0)); h.dynamic('legs', legsf); h.joint('tail', 'body', (0, .50, .06))
    def tail(p, a, t): w = math.sin(TAU * p); return tube([(0, 0, 0), (.04 * w, .22, .06), (.10 * w, .42, -.02 + .05 * w), (.14 * w, .62, .02 + .1 * w)], [.06, .12, .13, .008], Mat(c, fur=.95, grad=None), seg=10)
    h.dynamic('tail', tail)
    def fn(an, t):
        p = {}; F = [(0, 0)] * 4; s_ = math.sin(TAU * t)
        if an == 'idle': p = {'body.loc': (0, 0, .008 * s_), 'neck': (-4 + 3 * s_, 0, 0), 'head': (6 - 2 * s_, 0, 0), 'jaw': (10 + 4 * s_, 0, 0)}
        elif an == 'walk':  # galop
            F = [];
            for i, o in enumerate((.0, .12, .52, .64)):
                u = (t + o) % 1; A = .30
                if u < .42: F.append((-A + 2 * A * u / .42, 0))
                else: q = (u - .42) / .58; F.append((A - 2 * A * (.5 - .5 * math.cos(q * math.pi)), .20 * math.sin(q * math.pi)))
            p = {'body.loc': (0, 0, .05 * math.sin(TAU * t + .8)), 'body': (7 * math.sin(TAU * t + 2.2), 0, 0), 'neck': (-7 * math.sin(TAU * t + 1.8), 0, 0), 'head': (4 * s_, 0, 0), 'jaw': (14, 0, 0)}
        elif an in ('attack', 'special'):
            w = bump(t, 0, .28, .44); b = bump(t, .30, .48, .95); j = bump(t, .12, .36, .50)
            p = {'body.loc': (0, .16 * w - .42 * b, -.08 * w + .12 * b), 'body': (9 * w - 15 * b, 0, 0), 'neck': (-16 * w + 24 * b, 0, 0), 'head': (-10 * w + 6 * b, 0, 0), 'jaw': (8 + 42 * j, 0, 0)}; F = [(-.34 * b + .0 * w - .16 * w + .42 * b * .3, .22 * b), (-.38 * b - .16 * w, .16 * b), (-.16 * w + .40 * b, -.08 * 0), (-.16 * w + .40 * b, 0)]
            if an == 'special': hw = bump(t, .05, .45, .95); F = [(0, 0)] * 4; p = {'body.loc': (0, .05 * hw, 0), 'body': (-6 * hw, 0, 0), 'neck': (-34 * hw, 0, 0), 'head': (-26 * hw, 0, 0), 'jaw': (8 + 26 * hw + 4 * math.sin(40 * t) * hw, 0, 0)}
        elif an == 'hit': b = bump(t, 0, .4, 1); p = {'body.loc': (0, .14 * b, -.03 * b), 'body': (-9 * b, 0, 7 * b), 'neck': (-14 * b, 0, -16 * b), 'jaw': (26 * b, 0, 0)}; F = [(-.14 * b, .05 * b), (-.10 * b, 0), (-.14 * b, 0), (-.14 * b, 0)]
        elif an == 'death': d = ramp(t, .12, .72); q = bump(t, 0, .2, .5); p = {'root': (0, -80 * d * (1 if h.face < 0 else -1), 0), 'root.loc': (.0, 0, .20 * d + .10 * q), 'body': (-10 * q, 0, 0), 'neck': (-22 * d, 0, 0), 'head': (-14 * d, 0, 0), 'jaw': (26 * d, 0, 0)}; F = [(-.10 * d, .12 * d), (-.22 * d, .05 * d), (.18 * d, .10 * d), (.08 * d, .05 * d)]
        h.st['feet'] = F; return p
    h.fn = fn; return h


def wolf(): return wolf_body(Beast('wolf', scale=.98), '#7d8796', '#d8dce4', '#ffcf3a')


def spider_body(h, c, c2, eye, mark, k=1.0, crown=False, n=7):
    f = Mat(c, fur=.6, gloss=.2); f2 = Mat(c2, fur=.5, gloss=.2); h.joint('body', 'root', (0, 0, .50)); h.joint('abd', 'body', (0, .16, .06)); h.joint('head', 'body', (0, -.26, .0))
    h.add('body', ball(.27, .30, .19, f, nu=22)); h.add('abd', ball(.46, .52, .42, f, nu=26, nv=16).at(y=.44, z=.18, rx=-14)); rng = np.random.default_rng(6)
    h.add('abd', slab([(-.13, .20), (.13, .20), (.03, 0), (.13, -.20), (-.13, -.20), (-.03, 0)], .05, glow(mark)).at(rx=-66).at(y=.18, z=.56)); [h.add('abd', ball(.07, .09, .04, glow(mark)).at(x=s * .30, y=.34 + .22 * i, z=.44 - .06 * i, ry=s * 40)) for s in (-1, 1) for i in range(2)]
    for i in range(46): a = rng.uniform(0, TAU); b = rng.uniform(-.2, 1.3); d = np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)]); p = d * [.45, .51, .41] + [0, .44, .18]; h.add('abd', tuft(p * 1.0, p + d * .05, p + d * .11 + [0, .04, 0], .022, f2 if i % 2 else f, flat_=1, seg=6, n=5))
    h.add('head', ball(.205, .19, .165, f).at(y=-.06, z=.02))
    for x, z, r in ((.065, .07, .058), (.15, .09, .042), (.05, .155, .034), (.125, .155, .028)): [h.add('head', ball(r, r * .8, r, glow(eye)).at(x=s * x, y=-.215 + abs(x) * .35, z=z)) for s in (-1, 1)]
    for s, q in ((1, 'L'), (-1, 'R')): h.joint('fang' + q, 'head', (s * .07, -.20, -.04)); h.add('fang' + q, tuft((0, 0, .03), (s * .02, -.10, -.03), (s * -.02, -.09, -.20), .055, f2, flat_=1), tuft((0, -.085, -.10), (0, -.09, -.16), (s * -.02, -.07, -.25), .030, Mat('#f4e8d0', gloss=.8), flat_=1))
    if crown:
        for i in range(7): a = math.radians(-66 + i * 22); h.add('head', tuft((math.sin(a) * .15, .02 - math.cos(a) * .10, .13), (math.sin(a) * .26, .02 - math.cos(a) * .10, .28), (math.sin(a) * .34, .08, .44 + .10 * math.cos(a)), .042, GOLD, flat_=.9)); 
        h.add('head', ball(.05, .04, .06, Mat('#ff3a6a', glow=.6, gloss=1)).at(y=-.14, z=.24))
    def legsf(p, a, t):
        g = None; st = h.st
        for i in range(8):
            s = 1 if i < 4 else -1; q = i % 4; an = math.radians((-56, -18, 22, 58)[q]); dx, dy = math.cos(an) * s, math.sin(an); R = .98 if q in (0, 3) else .90
            oy, oz = st['feet'][i]; hip = np.array([dx * .20, dy * .22, .02]); foot = np.array([dx * R, dy * R + oy, -.49 + oz]); kn = np.array([dx * R * .56, dy * R * .56 + oy * .5, .40 + oz * .6]); an_ = np.array([dx * R * .90, dy * R * .90 + oy * .9, -.08 + oz])
            g = tube([hip, hip * .5 + kn * .5 + [0, 0, .06], kn, an_, foot], [.055, .060, .052, .036, .008], Mat(c, fur=.5), seg=8, n=18) + ball(.062, .062, .062, f2, nu=8, nv=6).at(*kn) + g
        return g
    h.joint('legs', 'body', (0, 0, 0)); h.dynamic('legs', legsf)
    def fn(an, t):
        s_ = math.sin(TAU * t); F = [(0, 0)] * 8; p = {'abd': (2.5 * s_, 0, 0), 'body.loc': (0, 0, .012 * s_), 'fangL': (4 * s_, 0, 0), 'fangR': (-4 * s_, 0, 0)}
        if an == 'walk':
            F = []
            for i in range(8):
                u = (t + (0 if (i % 4 + (i // 4)) % 2 else .5)) % 1; A = .17
                F.append((-A + 2 * A * u / .55, 0) if u < .55 else (A - 2 * A * (.5 - .5 * math.cos((u - .55) / .45 * math.pi)), .17 * math.sin((u - .55) / .45 * math.pi)))
            p.update({'body.loc': (0, 0, .025 * math.sin(2 * TAU * t)), 'body': (0, 2.5 * s_, 2 * s_)})
        elif an in ('attack', 'special'):
            w = bump(t, 0, .30, .46); b = bump(t, .30, .50, .95); p.update({'body.loc': (0, .14 * w - .26 * b, .05 * w - .05 * b), 'body': (-24 * w + 13 * b, 0, 0), 'fangL': (-44 * w + 10 * b, 0, -14 * w), 'fangR': (-44 * w + 10 * b, 0, 14 * w), 'abd': (-8 * w, 0, 0)}); F = [(-.10 * w - .20 * b, .55 * w if i % 4 == 0 else .0) for i in range(8)]
            if an == 'special': w = bump(t, .05, .45, .98); F = [(0, .62 * w if i % 4 == 0 else .0) for i in range(8)]; p.update({'body.loc': (0, 0, .08 * w), 'body': (-20 * w, 0, 0), 'abd': (64 * w + 4 * math.sin(50 * t) * w, 0, 0), 'fangL': (-40 * w, 0, 0), 'fangR': (-40 * w, 0, 0)})
        elif an == 'hit': b = bump(t, 0, .4, 1); p.update({'body.loc': (0, .16 * b, -.06 * b), 'body': (-12 * b, 0, 8 * b)}); F = [(-.10 * b, .05 * b)] * 8
        elif an == 'death':
            d = ramp(t, .10, .65); q = bump(t, 0, .25, .6); p = {'root': (0, 172 * d, 0), 'root.loc': (0, 0, (.98) * d + .20 * q), 'fangL': (-20 * d, 0, 0), 'fangR': (-20 * d, 0, 0)}; h.st['curl'] = d; F = [(0, .12 * d + .10 * d * math.sin(i * 2.2 + t * 9)) for i in range(8)]
        h.st['feet'] = F; return p
    h.fn = fn; return h


def spider(): return spider_body(Beast('spider', face=-52, scale=.84), '#4a3a56', '#8a6a9a', '#ff4a3a', '#ff6a3a')


def bat():
    h = Beast('bat', face=-46, scale=.92); f = furm('#5a4470'); f2 = furm('#8a6aa8'); h.joint('body', 'root', (0, 0, .62)); h.joint('head', 'body', (0, -.06, .18)); h.joint('jaw', 'head', (0, -.16, -.03))
    h.add('body', ball(.21, .19, .25, f), ball(.14, .10, .17, f2).at(y=-.11, z=-.02)); h.add('head', ball(.225, .20, .19, f).at(z=.06), ball(.10, .07, .06, f2).at(y=-.18, z=.03), ball(.03, .03, .025, Mat('#16101a', gloss=1)).at(y=-.25, z=.05))
    for s in (-1, 1): h.add('head', tuft((s * .11, .02, .20), (s * .24, .04, .36), (s * .24, .08, .58), .115, f, flat_=.4), tuft((s * .12, -.02, .22), (s * .225, .0, .35), (s * .225, .04, .50), .065, Mat('#e08a9a', ol=0), flat_=.3), ball(.055, .035, .050, glow('#ff4a3a')).at(x=s * .095, y=-.175, z=.11, ry=s * -18), tuft((s * .05, -.20, .0), (s * .05, -.21, -.04), (s * .05, -.20, -.11), .022, BONE, flat_=1)); h.add('body', tube([(s * .07, -.02, -.20), (s * .08, -.06, -.30), (s * .08, -.12, -.33)], [.03, .024, .008], DARKIRON))
    h.add('jaw', ball(.07, .07, .028, f2).at(y=-.03, z=-.02))
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'body', (k * .13, .06, .08)); w = wings('bat', '#4a3460', '#a85a9a', .92); h.add('wing' + q, w if k > 0 else w.mirx())
    def fn(an, t):
        s_ = math.sin(TAU * t); c = math.cos(TAU * t); A = dict(idle=30, walk=40, attack=34, hit=10, death=10)[an]; fl = A * s_; p = {'body.loc': (0, 0, -.07 * s_), 'body': (10, 0, 0), 'wingL': (0, -fl - 8, 8 + 10 * c), 'wingR': (0, fl + 8, -8 - 10 * c), 'jaw': (10, 0, 0)}
        if an == 'attack': w = bump(t, 0, .3, .46); b = bump(t, .3, .5, .95); p.update({'body.loc': (0, .18 * w - .40 * b, .12 * w - .12 * b), 'body': (-24 * w + 34 * b, 0, 0), 'head': (-10 * w + 0 * b, 0, 0), 'jaw': (42 * w + 10, 0, 0), 'wingL': (0, -42 * w + 26 * b, 10), 'wingR': (0, 42 * w - 26 * b, -10)})
        if an == 'hit': b = bump(t, 0, .4, 1); p.update({'body.loc': (0, .2 * b, -.06 * b), 'body': (-34 * b, 0, 20 * b), 'wingL': (0, 30 * b, 0), 'wingR': (0, -30 * b, 0)})
        if an == 'death': d = ramp(t, .05, .75); p.update({'body.loc': (0, .1 * d, -.40 * d), 'root': (0, 0, 0), 'body': (-96 * d, 30 * math.sin(t * 7) * (1 - d), 40 * d), 'wingL': (0, 46 * d + 20 * math.sin(t * 20) * (1 - d), 20 * d), 'wingR': (0, -46 * d - 20 * math.sin(t * 20) * (1 - d), -20 * d), 'jaw': (30, 0, 0)})
        return p
    h.fn = fn; return h


def slime():
    h = Beast('slime', face=-34, scale=.90); m = Mat('#57c86a', gloss=.9); h.joint('body', 'root', (0, 0, 0)); rng = np.random.default_rng(8)
    def blob(sq, wob, p):
        def f(x, y, z):
            u = (z + 1) / 2; n = math.hypot(x, y) + 1e-9; r = .55 * max(0, 1 - u ** 2.5) ** .5 * min(1, u * 5 + .25) ** .5 * (1 + wob * .035 * math.sin(6 * math.atan2(y, x) + TAU * p))
            k = (1 + .55 * (1 - sq)) ** .6; return (x / n * r * k, y / n * r * k * .92, .74 * u * sq)
        return f
    def body(p, a, t): return ball(1, 1, 1, m, fn=blob(h.st.get('sq', 1), 1, p), nu=28, nv=16)
    h.dynamic('body', body); h.joint('face', 'body', (0, 0, 0))
    for s in (-1, 1): h.add('face', ball(.085, .05, .115, Mat('#173a24', ol=0, gloss=1)).at(x=s * .17, y=-.425, z=.38, rz=s * 20), ball(.03, .02, .035, flat('#fff')).at(x=s * .17 - .03, y=-.475, z=.42), tube([(s * .07, -.48, .50), (s * .18, -.445, .54), (s * .27, -.37, .50)], [.012, .024, .008], Mat('#173a24', ol=0)))
    h.add('face', patchy(.12, .05, '#173a24').at(y=-.475, z=.22)); [h.add('face', tuft((s * .05, -.485, .25), (s * .05, -.49, .23), (s * .05, -.485, .175), .018, Mat('#fff', ol=0), flat_=.6)) for s in (-1, 1)]
    for i in range(6): a = i * 1.05 + .5; h.add('face', lathe([(.03, 0), (.065, .10), (.045, .20), (.002, .30)], Mat('#b6ffc4', glow=.45, gloss=1), seg=6, soft=False).at(rx=rng.uniform(-28, 28), ry=rng.uniform(-28, 28)).at(x=math.cos(a) * .20, y=.05 + math.sin(a) * .16, z=.60))
    def fn(an, t):
        s_ = math.sin(TAU * t); sq = 1 + .05 * s_; z = 0; y = 0; rx = 0
        if an == 'walk': j = max(0, math.sin(TAU * (t - .15))); sq = 1 - .22 * bump((t + .0) % 1, .0, .08, .20) - .26 * bump(t, .62, .74, .95) + .16 * j; z = .30 * j
        if an == 'attack': w = bump(t, 0, .28, .42); b = bump(t, .30, .50, .90); sq = 1 - .34 * w + .22 * b; z = .22 * b; y = .08 * w - .45 * b; rx = 14 * b
        if an == 'hit': b = bump(t, 0, .4, 1); sq = 1 - .25 * b; y = .12 * b; rx = -10 * b
        if an == 'death': sq = 1 - .90 * ramp(t, .1, .9); 
        h.st['sq'] = sq; return {'body.loc': (0, y, z), 'body': (rx, 0, 0), 'face.sc': (1 + .25 * (1 - sq), 1 + .25 * (1 - sq), max(sq, .12))}
    h.fn = fn; return h


def dragon_body(h, c, c2, mem, eye='#ffd83a', fire='#ff9a2e', big=False, bony=False):
    s_ = scales(c) if not bony else Mat(c, gloss=.2); bl = Mat(c2, gloss=.2); h.joint('body', 'root', (0, 0, .95)); h.joint('head', 'body', (0, -.9, .6)); h.joint('jaw', 'head', (0, -.10, -.06)); h.joint('neckj', 'body', (0, 0, 0)); h.joint('tail', 'body', (0, 0, 0))
    h.add('body', tube([(0, .50, -.06), (0, .22, .0), (0, -.12, .03), (0, -.42, .12)], [.17, .30, .345, .22], s_, seg=20, n=16), tube([(0, .38, -.16), (0, .10, -.19), (0, -.20, -.15), (0, -.40, -.01)], [.12, .21, .23, .15], bl, seg=14, n=12))
    for i in range(5): h.add('body', tuft((0, -.34 + i * .18, .26 + .07 * (i in (1, 2))), (0, -.28 + i * .18, .42), (0, -.16 + i * .18, .46), .075, Mat(mem, gloss=.3), flat_=.3))
    # tête
    h.add('head', ball(.21, .23, .165, s_).at(y=-.02, z=.04), tube([(0, -.14, .03), (0, -.32, .0), (0, -.50, -.01)], [.15, .115, .085], s_, flat_=.78), ball(.10, .07, .05, s_).at(y=-.50, z=.045))
    for s in (-1, 1):
        h.add('head', tube([(s * .10, .08, .16), (s * .20, .26, .30), (s * .18, .50, .36), (s * .10, .66, .48)], [.065, .055, .036, .005], BONE), tube([(s * .17, .06, .04), (s * .30, .20, .07), (s * .34, .34, .16)], [.05, .036, .005], BONE), ball(.045, .035, .034, glow(eye)).at(x=s * .135, y=-.165, z=.10, ry=s * -28), tube([(s * .05, -.24, .125), (s * .135, -.20, .165), (s * .21, -.06, .16)], [.025, .042, .015], s_), ball(.018, .03, .014, Mat('#1a0a10', ol=0)).at(x=s * .045, y=-.555, z=.065))
        for j in range(5): h.add('head', tuft((s * (.105 - .012 * j), -.18 - .08 * j, -.045), (s * (.107 - .012 * j), -.18 - .08 * j, -.08), (s * (.10 - .012 * j), -.18 - .08 * j, -.13 - .02 * (j == 4)), .020, BONE, flat_=1)); h.add('head', tuft((s * .16, .10 + .0 * j, -.02 - .03 * j), (s * .28, .18, -.04 - .06 * j), (s * .30, .30, -.05 - .09 * j), .035, Mat(mem), flat_=.4)) if j < 3 else None
    h.add('jaw', tube([(0, .05, .0), (0, -.18, -.045), (0, -.38, -.03)], [.11, .088, .05], bl, flat_=.6), ball(.055, .17, .02, Mat('#c83a4a', ol=.3)).at(y=-.18, z=.01)); [h.add('jaw', tuft((s * .055, -.14 - .10 * j, -.01), (s * .057, -.14 - .10 * j, .03), (s * .05, -.14 - .10 * j, .07), .016, BONE, flat_=1)) for s in (-1, 1) for j in range(3)]
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'body', (k * .17, -.10, .24)); w = wings('bat', c, mem, 1.55 if big else 1.25); h.add('wing' + q, w if k > 0 else w.mirx())
    def neckpts():
        H = h.st.get('hd', np.array([0, -.9, .6])); a = np.array([0, -.34, .10]); return [a, a + [0, -.20, .12], a * .45 + H * .55 + [0, -.02, .10], H + [0, .14, .02]]
    def neck(p, a, t):
        P = neckpts(); g = tube(P, [.215, .175, .145, .135], s_, seg=16, n=18); Q = [np.array(x) + [0, -.055, -.075] for x in P]; g += tube(Q, [.15, .125, .10, .09], bl, seg=12, n=18)
        for i in range(5): x = crom(P, .14 + i * .18); g += tuft(x + [0, .05, .11], x + [0, .12, .21], x + [0, .20, .21], .05, Mat(mem, gloss=.3), flat_=.3)
        return g
    h.dynamic('neckj', neck)
    def tail(p, a, t):
        w = lambda d: .10 * math.sin(TAU * p - d); P = [(0, .42, -.06), (w(.3) * .4, .78, -.14), (w(1.0), 1.10, -.10 + w(1.5) * .6), (w(1.8) * 1.5, 1.38, .10 + w(2.2)), (w(2.4) * 1.8, 1.52, .38 + w(2.9))]; g = tube(P, [.18, .135, .09, .05, .02], s_, seg=14, n=22)
        for i in range(5): x = crom(P, .12 + i * .16); g += tuft(x + [0, 0, .10 - .012 * i], x + [0, .05, .19 - .014 * i], x + [0, .14, .20 - .014 * i], .046, Mat(mem, gloss=.3), flat_=.3)
        e = np.array(P[-1]); return g + tuft(e + [0, -.03, -.04], e + [0, .06, .10], e + [0, .04, .28], .10, Mat(mem, gloss=.3), flat_=.3)
    h.dynamic('tail', tail)
    claw = lambda: sum([tuft((x, -.04, -.02), (x * 1.3, -.11, -.04), (x * 1.3, -.12, -.12), .026, DARKIRON, flat_=1) for x in (-.05, 0, .05)], None)
    def lg(p, a, t):
        g = None; sw = .04 * math.sin(TAU * p); ext = h.st.get('claw', 0)
        for s in (-1, 1):
            for (y, L, r, fy) in ((-.24, .50, .085, -.16), (.30, .60, .115, .06)):
                ft = np.array([s * .24, y + fy + sw - ext * (.34 if y < 0 else .05), -.48 - .06 * (y > 0) + ext * (.18 if y < 0 else 0)]); g = tube([(s * .20, y, -.10), (s * .29, y + (.10 if y < 0 else -.14), -.26), ft], [r, r * .8, r * .5], s_, seg=10, n=10) + ball(.07, .09, .05, s_, nu=10, nv=7).at(*ft) + claw().at(*ft) + g
        return g
    h.joint('legs', 'body', (0, 0, 0)); h.dynamic('legs', lg); h.joint('fire', 'head', (0, -.54, -.04)); h.height = 2.2 * h.scale
    if big: h.table = dict(h.table, special=(10, False))
    def fn(an, t):
        s1 = math.sin(TAU * t); c1 = math.cos(TAU * t); A = 30; H = np.array([0, -.86, .56]); H = H + [0, .02 * c1, .04 * s1]; hr = (8 + 3 * s1, 0, 0); jaw = 8; cl = 0; fl = A * s1; p = {'body.loc': (0, 0, -.09 * s1), 'body': (-4, 0, 0)}
        if an == 'attack': w = bump(t, 0, .30, .46); b = bump(t, .32, .52, .96); H = H + np.array([0, .42, .22]) * w + np.array([0, -.34, -.34]) * b; hr = (-26 * w + 22 * b, 0, 0); jaw = 8 + 34 * bump(t, .15, .44, .9); p['body'] = (-12 * w + 8 * b, 0, 0); cl = b
        if an == 'special': w = bump(t, 0, .28, .46); b = ramp(t, .34, .48) * (1 - ramp(t, .86, 1)); H = H + np.array([0, .46, .30]) * w + np.array([0, -.28, -.20]) * b; hr = (-34 * w + 20 * b, 0, 8 * math.sin(9 * t) * b); jaw = 8 + 40 * b; p['body'] = (-16 * w + 6 * b, 0, 0); fl = A * math.sin(TAU * 2 * t)
        if an == 'hit': b = bump(t, 0, .4, 1); H = H + np.array([0, .30, .12]) * b; hr = (-26 * b, 0, 18 * b); jaw = 8 + 26 * b; p['body'] = (-10 * b, 0, 0); p['body.loc'] = (0, .18 * b, -.04 * b)
        if an == 'death': d = ramp(t, .15, .85); H = H + np.array([0, .06, -.72]) * d + np.array([0, .3, .25]) * bump(t, 0, .2, .5); hr = (-30 * bump(t, 0, .2, .5) + 10 * d, 0, 20 * d); jaw = 8 + 30 * (1 - d); p = {'body.loc': (0, .05 * d, -.52 * d), 'body': (8 * d, 16 * d, 0)}; fl = 34 * d + 24 * math.sin(t * 18) * (1 - d)
        h.st.update(hd=H, claw=cl); p.update({'head.loc': tuple(H - np.array([0, -.9, .6])), 'head': hr, 'jaw': (jaw, 0, 0), 'wingL': (0, -fl - 10, 10 + 8 * c1), 'wingR': (0, fl + 10, -10 - 8 * c1)}); return p
    h.fn = fn; return h


def drake(): return dragon_body(Beast('drake', face=-60, scale=.78), '#3f8fb8', '#e8dcae', '#ff9a4a')


ENEMIES = [goblin, gob_archer, gob_bomber, wolf, skeleton, skel_archer, slime, bat, spider, orc, orc_shaman, imp, cultist, wraith, dark_knight, drake, troll, golem, treant]


# ------------------------------------------------------------------ BOSS
def gorrak():
    sk = '#4f8a3a'; m = Mat(sk, gloss=.14); h = E('gorrak', 'smash', scale=2.30, w=1.50, headk=.95, neck=.48, outline=.040); h.add('head', orc_head(sk, m), hat('crown', '#888888', GOLD), beard('full', '#3a2420'), ring(.06, .016, GOLD).at(y=-.47, z=HC - .13)); h.add('torso', torso(m, 1.52, belly=.07), belt(DLEATHER, GOLD, 1.52, belly=.06), furcollar('#8a5a3a', 1.55), tube([(-.38, -.20, .44), (0, -.40, .24), (.34, -.26, .06)], .050, LEATHER, flat_=.5), ball(.075, .04, .075, Mat('#e0304a', gloss=1)).at(y=-.42, z=.25), ring(.085, .02, GOLD).at(rx=90).at(y=-.425, z=.25)); h.add('hips', tassets(metal('#8a6a3a', .4), GOLD, n=8, L=.24, w=1.45), tabard('#8a1f2a', emblem('diamond', GOLD, .07), w=1.45, z0=.05, z1=-.32)); legs(h, m, furm('#5a4232'), r=.135, trim=furm('#a5855c')); h.arms(m, m, m, .140, bracer=metal('#b08a3a', .4), cuff=GOLD); h.both('arm', pauldron('spike', metal('#8a6a3a', .4), GOLD, 1.45)); h.mainhand(hammer(.92, metal('#7d879a', .3), GOLD, 1.75, '#ff6a2a')); capej(h, '#8a1f2a', '#3a0c14', w=.42, flare=.26, L=.80, trim=furm('#a5855c'), tatter=.1); return h


def arachnea(): h = spider_body(Beast('arachnea', face=-50, scale=2.35, outline=.040), '#5a2a5c', '#b04a9a', '#8fff5a', '#8fff5a', crown=True); h.table = dict(h.table, special=(10, False)); return h


def vharaxis(): return dragon_body(Beast('vharaxis', face=-58, scale=1.95, outline=.040), '#a8262a', '#f0c88a', '#ff8a2e', big=True)


def fenryr():
    h = wolf_body(Beast('fenryr', face=-56, scale=2.15, outline=.040), '#6a8fc0', '#eaf6ff', '#7ff0ff'); rng = np.random.default_rng(9); ice = Mat('#a8ecff', glow=.45, gloss=1)
    for i in range(13): y = -.48 + i * .075; x = rng.uniform(-.14, .14); h.add('body', lathe([(.03, 0), (.062, .10), (.04, .24), (.002, .40)], ice, seg=6, soft=False).at(rx=rng.uniform(-40, -8), ry=x * 130).at(x=x, y=y, z=.20))
    for s in (-1, 1): h.add('head', lathe([(.03, 0), (.045, .09), (.002, .28)], ice, seg=6, soft=False).at(rx=-50, ry=s * 24).at(x=s * .07, y=.08, z=.16))
    h.table = dict(h.table, special=(10, False)); return h


def malgorth():
    sk = '#8a2230'; m = Mat(sk, gloss=.25); dk = metal('#3a2c3c', .5); h = E('malgorth', 'smash', scale=2.35, w=1.42, headk=.86, neck=.50, outline=.040); h.add('head', demon_head(sk, m, metal('#2a1c28', .5), '#ffb52e', 1.35), ball(.055, .035, .08, glow('#ffb52e')).at(y=-.37, z=HC + .20)); h.add('torso', torso(m, 1.44), breast(dk, metal('#d87a2e', .5), 1.36), belt(DLEATHER, GOLD, 1.44), slab(star(6, .11, .05), .05, glow('#ff8a2b')).at(y=-.36, z=.27)); h.add('hips', tassets(dk, n=8, L=.24, w=1.4), skirt(cloth('#3a1020'), .04, -.28, .34, .42, folds=9, amp=.03)); legs(h, m, dk, trim=metal('#d87a2e', .5), plate=dk, r=.128); h.arms(m, m, m, .132, bracer=dk, cuff=metal('#d87a2e', .5)); h.both('arm', pauldron('spike', dk, metal('#d87a2e', .5), 1.42))
    h.mainhand(sword(1.20, .12, metal('#4a2c34', .4), metal('#d87a2e', .5), LEATHER, '#ffb52e', '#ffb52e', gw=.26)); h.joint('bf', 'hand' + h.main, (0, -.35, 0)); fs = [flame('#ff5a14', '#ffd86a', .12, .34, n=2, seed=i) for i in range(4)]
    def fl(p, a, t):
        g = None
        for i, f in enumerate(fs): g = f(p + i * .23, a, t).at(rx=40).at(y=-.10 - .22 * i, z=.06) + g
        return g
    h.dynamic('bf', fl)
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'torso', (k * .16, .22, .36)); w = wings('bat', '#3a1420', '#c8402a', 1.18); h.add('wing' + q, w if k > 0 else w.mirx())
    def ex(r, o, p, a, t): f = math.sin(TAU * p) * (18 if a in ('special', 'walk') else 8); o['wingL'] = (0, -f - 6, 22); o['wingR'] = (0, f + 6, -22)
    h.extra = ex; return h


def necrothus():
    h = E('necrothus', 'cast', scale=2.15, w=1.22, main='R', outline=.040); h.add('head', skullhead('#7dff6a'), hat('crown', '#888888', metal('#8a7ab8', .5)), tuft((0, -.34, HC - .24), (0, -.44, HC - .42), (0, -.34, HC - .74), .10, Mat('#dfe6e0', fur=.6)), *[tuft((s * .10, -.33, HC - .24), (s * .14, -.40, HC - .40), (s * .12, -.33, HC - .60), .07, Mat('#c8d2cc', fur=.6)) for s in (-1, 1)]); robe(h, '#33245c', GOLD, 1.16); h.add('torso', furcollar('#5a4a80', 1.22), breast(metal('#4a3c70', .5), GOLD, 1.12), ball(.07, .045, .07, glow('#7dff6a')).at(y=-.33, z=.30), ring(.085, .02, GOLD).at(rx=90).at(y=-.33, z=.30)); h.both('arm', pauldron('spike', metal('#4a3c70', .5), GOLD, 1.25)); sleeves(h, '#33245c', GOLD, BONE, .22); h.mainhand(staff('skull', '#7dff6a', wood('#2a2038'), GOLD, 1.05)); capej(h, '#4a2f7a', '#1c1236', w=.38, flare=.34, L=.84, trim=GOLD, tatter=.12)
    h.joint('souls', 'torso', (0, 0, .30))
    def so(p, a, t):
        g = None
        for i in range(3): b = TAU * (i / 3) + TAU * p / 3; c = np.array([math.cos(b) * .80, math.sin(b) * .55, .1 + .12 * math.sin(b * 2)]); g = ball(.07, .07, .07, glow('#b6ff9a'), nu=10, nv=7).at(*c) + tuft(c, c + [-.10 * math.sin(b), .1 * math.cos(b) * .7, .04], c + [.22 * math.sin(b), -.22 * math.cos(b) * .7, .08], .05, glow('#7dff6a')) + g
        return g
    h.dynamic('souls', so); return h


def titanoth():
    h = E('titanoth', 'claw', scale=2.55, w=1.62, neck=.56, outline=.042); golem_kit(h, '#7a6a78', '#ff7a2e', moss=False, seed=12); rng = np.random.default_rng(4)
    for i in range(9): x = rng.uniform(-.40, .40); h.add('torso', lathe([(.05, 0), (.095, .12), (.07, .28), (.002, .46)], Mat('#ffb05a', glow=.5, gloss=1), seg=6, soft=False).at(rx=rng.uniform(-40, 5), ry=x * 80).at(x=x, y=.18, z=.50 - .2 * abs(x)))
    for s in (-1, 1): h.add('head', tube([(s * .22, .0, .34), (s * .40, .02, .46), (s * .42, .0, .70)], [.09, .07, .008], Mat('#5a4c5c', fur=.2)))
    for s in 'RL': h.add('arm' + s, *[lathe([(.03, 0), (.06, .08), (.002, .26)], Mat('#ffb05a', glow=.5, gloss=1), seg=6, soft=False).at(ry=(40 if s == 'L' else -40) + 20 * i).at(x=(.10 if s == 'L' else -.10), z=.10) for i in (-1, 1)])
    return h


BOSSES = [gorrak, arachnea, fenryr, vharaxis, necrothus, malgorth, titanoth]
