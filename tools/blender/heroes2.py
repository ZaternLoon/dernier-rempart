"""Les 33 héros de la version 1.1.0. Même garde-robe et mêmes animations que heroes.py."""
from heroes import *


def shard(L, r, c): return lathe([(r * .55, 0), (r, L * .28), (r * .8, L * .66), (.002, L)], c, seg=6, soft=False)
def bun(r, c, **k): return ball(r, r, r * .9, c, nu=12, nv=8).at(**k)
def rad(a): return math.radians(a)


def floating(h, c1, c2, n=11, lift=.20, L0=.50, fur=.5, gl=0.0):
    """Pas de jambes : des lambeaux animés, et le corps flotte."""
    h.joint('veil', 'hips', (0, 0, 0)); m1, m2 = Mat(c1, fur=fur, glow=gl), Mat(c2, fur=fur, glow=gl)
    def veil(p, a, t):
        g = None
        for i in range(n):
            b = i / n * TAU; L = L0 + .14 * math.sin(i * 2.3); sw = .07 * math.sin(TAU * p + i * 1.1)
            g = tube([(math.cos(b) * .20, math.sin(b) * .17, .12), (math.cos(b) * .29, math.sin(b) * .25 + .02, -.10), (math.cos(b) * .30 + sw * .5, math.sin(b) * .28 + .10 + sw, -.10 - L * .45), (math.cos(b) * .20 + sw, math.sin(b) * .22 + .26 + sw, -.10 - L * .75)], [.10, .12, .09, .005], m1 if i % 2 else m2, seg=8, flat_=.6) + g
        return g
    h.dynamic('veil', veil)
    def ex(r, o, p, a, t): o['hips.loc'] = tuple(np.array(o['hips.loc']) + [0, 0, lift + .04 * math.sin(TAU * p)])
    h.extra = ex


def winged(h, make, x=.12, y=.20, z=.36, base=6, yaw=18, amp=(20, 8)):
    for q, k in (('L', 1), ('R', -1)):
        h.joint('wing' + q, 'torso', (k * x, y, z)); w = make(); h.add('wing' + q, w if k > 0 else w.mirx())
    def ex(r, o, p, a, t): f = math.sin(TAU * p) * (amp[0] if a in ('special', 'victory', 'walk') else amp[1]); o['wingL'] = (0, -f - base, yaw); o['wingR'] = (0, f + base, -yaw)
    h.extra = ex


def petals(c, n=8, r=.39, z=.20, L=.17, w=.085, tilt=.10):
    """Couronne de pétales ou de feuilles autour de la tête."""
    g = None; cs = c if isinstance(c, (list, tuple)) else (c,)
    for i in range(n):
        a = i / n * TAU; x, y = math.sin(a), -math.cos(a)
        g = tuft((x * r, y * r * .95, HC + z), (x * (r + tilt), y * (r + tilt) * .95, HC + z + L * .6), (x * (r + tilt * .7), y * (r + tilt * .7) * .95, HC + z + L * 1.35), w, Mat(cs[i % len(cs)], gloss=.25), flat_=.4) + g
    return g


def rose(c, r=.085, **k):
    g = ball(r, r, r * .85, Mat(c, gloss=.2), nu=12, nv=8)
    for i in range(5): a = i / 5 * TAU; g += ball(r * .62, r * .5, r * .55, Mat(lite(c, .12 * (i % 2)), gloss=.2), nu=9, nv=6).at(x=math.cos(a) * r * .7, y=-r * .35, z=math.sin(a) * r * .7)
    return g.at(**k)


def scimitar(L=.80, m=None, grip=LEATHER, guard=GOLD, rune=None):
    g = hilt(guard, grip, .12, guard, .16, curved=.05) + blade(L, [.045, .055, .075, .088, .070, 0], .040, m or metal('#e0e8f0', .7), curve=-.20).at(z=.03)
    if rune: g += slab([(-.014, .08), (.014, .08), (.008, L * .55), (-.008, L * .55)], .050, glow(rune).w(ol=0)).at(rz=90, z=.03)
    return held(g)


# ------------------------------------------------------------------ CHEVALIERS
def tancrede():
    h = H('tancrede', 'thrust', w=1.02); sk = '#f4c8a0'; ml = Mat('#9aa4b4', metal=.6, scale=1, gloss=.3); g = '#3f8f4c'
    h.add('head', face(sk, '#5a8a3a', '#8a5a30', 'calm'), dome(ml, 1.16, chin=-.70, half=.60), lathe([(.445, -.03), (.468, 0), (.445, .03)], GOLD, sy=.96).at(z=HC + .17))
    h.add('torso', torso(ml, 1.02), breast(cloth(g), GOLD, 1.0), belt(LEATHER, GOLD, 1.02), tabard(g, emblem('star', Mat('#f4ead0', gloss=.3), .085), w=1.02, z1=-.30), lathe([(.17, -.04), (.30, -.01), (.25, .05), (.14, .06)], ml, sy=.9).at(z=.45))
    h.add('hips', skirt(ml, .05, -.20, .27, .35, folds=10)); legs(h, cloth('#8a7a5a'), LEATHER, trim=IRON, plate=STEEL); h.arms(ml, ml, LEATHER, .088, bracer=STEEL); h.both('arm', pauldron('round', STEEL, GOLD, .92))
    h.mainhand(spear(1.22, STEEL, wood('#8a5a30'), GOLD, .62, 'leaf')); h.offhand(shield('heater', g, metal('#e8dcc0', .4), 'star', 1.22, Mat('#f4ead0', gloss=.3)).at(rx=90)); return h


def mahaut():
    h = H('mahaut', 'shield', w=1.10); sk = '#8a5638'; m = metal('#4a5a8a', .6); y = glow('#ffe14a')
    h.add('head', face(sk, '#ffd23a', '#e8e4f0', 'angry', fem=True, blush=False), hair('bob', '#eceaf6'), hat('circlet', '#ffe14a', GOLD))
    for s in (-1, 1): h.add('head', slab([(0, 0), (.10, .10), (.04, .12), (.16, .30), (-.02, .16), (.05, .14)], .045, GOLD).at(x=s * .40, y=-.04, z=HC + .14, sc=(s, 1, 1)))
    plate(h, m, GOLD, 1.10, k=1.08); h.add('torso', emblem('bolt', y, .10).at(y=-.31, z=.28)); h.add('hips', skirt(cloth('#35306a'), .05, -.24, .28, .39, trim=GOLD, folds=9), tassets(m, GOLD, n=6, L=.16, w=1.10))
    h.mainhand(mace(.62, metal('#6a78b0', .6), GOLD)); h.offhand(shield('tower', metal('#3f4f8c', .5), GOLD, 'bolt', 1.06, y).at(rx=90)); capej(h, '#4a4296', '#232050', trim=GOLD); return h



def hjalmor():
    """Jarl des glaces : Cimier d'éclats de givre, épaules de cristal, grande épée de glace."""
    h = H('hjalmor', 'smash', w=1.16, scale=1.02); sk = '#f0cdb8'; m = metal('#5f83b4', .6); ice = Mat('#8fe8ff', glow=.45, gloss=1); ice2 = Mat('#c8f6ff', glow=.35, gloss=1)
    g = Geo()
    for i, (a, L) in enumerate(((-64, .34), (-38, .48), (-13, .62), (13, .62), (38, .48), (64, .34))): g += shard(L, .075, ice if i % 2 else ice2).at(ry=a).at(x=math.sin(math.radians(a)) * .40, y=.12, z=HC + .12 + math.cos(math.radians(a)) * .30)
    h.add('head', face(sk, '#38b8f0', '#e6eef6', 'angry', old=True), hair('long', '#dfe9f4'), beard('long', '#eaf2fa'), hat('circlet', '#6fd8ff', STEEL), g)
    plate(h, m, STEEL, 1.16, k=1.1); h.add('torso', furcollar('#f4f8ff', 1.16), emblem('star', ice, .10).at(y=-.31, z=.28)); h.add('hips', skirt(cloth('#2f5a94'), .05, -.25, .29, .41, trim=furm('#f4f8ff'), folds=9), tassets(m, STEEL, n=6, L=.17, w=1.14))
    for s in 'RL':
        k = 1 if s == 'L' else -1
        h.add('arm' + s, shard(.30, .07, ice).at(ry=k * 30).at(x=k * .05, z=.06), shard(.22, .055, ice2).at(ry=k * 62).at(x=k * .09, z=.02))
    b = Mat('#9feaff', glow=.5, gloss=1)
    sw = hilt(STEEL, leather('#2f4468'), .26, STEEL, .30) + lathe([(.06, .05), (.125, .22), (.105, .80), (.07, 1.02), (.002, 1.26)], b, seg=6, soft=False, sx=1.0, sy=.45) + shard(.26, .05, ice2).at(ry=34).at(x=.06, z=.24) + shard(.26, .05, ice2).at(ry=-34).at(x=-.06, z=.24)
    h.mainhand(held(sw)); capej(h, '#7fb4e6', '#2f5a94', trim=furm('#f4f8ff')); return h


# ------------------------------------------------------------------ ARCHERS
def colin():
    h = H('colin', 'bow', w=.98); sk = '#f2c296'; o = '#c98a2e'
    cap = lathe([(.44, -.03), (.455, .03), (.40, .17), (.22, .30), (.02, .34)], cloth(o), sy=1.0).at(z=HC + .16, rx=-4) + tuft((0, -.34, HC + .17), (0, -.56, HC + .19), (0, -.72, HC + .25), .17, cloth(o), flat_=.30) + lathe([(.45, -.035), (.468, 0), (.45, .035)], leather('#6b4226')).at(z=HC + .18, rx=-4) + tuft((.38, .05, HC + .20), (.50, .20, HC + .46), (.44, .46, HC + .66), .085, Mat('#d8453a', fur=.5), flat_=.3)
    h.add('head', face(sk, '#4f8a3a', '#8a4a20', 'happy'), hair('short', '#a8552a').at(z=-HC).at(sc=.97).at(z=HC), cap)
    h.add('torso', torso(cloth('#e6d6b0')), breast(leather('#8a5a30'), BRONZE), belt(DLEATHER, BRONZE), scarf('#d8452e')); quiver(h, leather('#7b4a2a'), '#d8453a')
    h.add('hips', skirt(cloth(o), .05, -.18, .27, .34, trim=leather('#8a5a30'), folds=8), rbox(.13, .09, .13, LEATHER, .03).at(x=.24, y=-.14, z=.0)); legs(h, cloth('#6a5a3a'), LEATHER, trim=leather('#a87440'))
    h.arms(cloth('#e6d6b0'), cloth('#e6d6b0'), LEATHER, .078, bracer=leather('#8a5a30')); bowset(h, 'long', wood('#a8683a')); return h


def rosaline():
    h = H('rosaline', 'bow', w=.95); sk = '#b87a52'; lf = Mat('#5a9a3a', gloss=.2); pk = '#f0588a'
    g = Geo()
    for i, a in enumerate((-64, -30, 4, 38, 70)): g += rose(pk if i % 2 else '#ff8ab0', .088).at(x=math.sin(rad(a)) * .40, y=-math.cos(rad(a)) * .38, z=HC + .25 + .03 * (i % 2))
    h.add('head', face(sk, '#4fc05a', '#5a2a30', 'calm', fem=True), hair('wavy', '#8a2a4a'), petals(('#5a9a3a', '#3f7a2e'), 14, .40, .17, .11, .06, .07), g)
    h.add('torso', torso(cloth('#3f7a3a'), .95), breast(leather('#4f8a3f'), metal('#e8a0b8', .4), .93), belt(wood('#6a4a2a'), None, .95)); quiver(h, leather('#4a6a30'), '#ff8ab0')
    h.add('hips', skirt(cloth('#e0527e'), .05, -.26, .26, .40, trim=lf, folds=10, amp=.03), tassets(lf, n=7, L=.15, w=.96)); legs(h, cloth('#3f6a34'), leather('#4f3a24'), trim=lf)
    h.arms(skin(sk), skin(sk), leather('#4f8a3f'), .074, bracer=leather('#4f8a3f')); h.both('arm', tuft((.0, 0, .10), (.14, -.02, .18), (.27, -.02, .06), .13, lf, flat_=.35) + tuft((.0, .05, .08), (.12, .12, .14), (.22, .18, .0), .10, Mat('#3f7a2e', gloss=.2), flat_=.35)); bowset(h, 'elven', wood('#5a7a30'), pk, Mat('#9aff5a', glow=.6)); return h


def tarek():
    h = H('tarek', 'bow', w=1.02); sk = '#a8703f'; b = '#2f4fa0'
    h.add('head', face(sk, '#d8a23a', '#1f1620', 'angry', blush=False), beard('goatee', '#1f1620'), hat('turban', b), tuft((.28, .22, HC + .15), (.42, .40, HC - .05), (.38, .52, HC - .46), .13, cloth(b), flat_=.35), tuft((.18, .32, HC + .15), (.28, .52, HC - .08), (.22, .62, HC - .36), .11, cloth('#4468c0'), flat_=.35))
    h.add('torso', torso(cloth('#ead8b0'), 1.02), breast(leather('#a86a34'), GOLD, .98), belt(cloth('#c8402e'), None, 1.04), belt(cloth('#c8402e'), None, 1.03, z=.12), scarf(b), tube([(.24, -.14, .42), (0, -.30, .27), (-.24, -.17, .10)], .030, DLEATHER, flat_=.5)); quiver(h, leather('#a86a34'), '#4468c0')
    h.add('hips', skirt(cloth('#ead8b0'), .05, -.32, .27, .41, trim=GOLD, folds=9)); legs(h, cloth('#d8c090'), leather('#8a5430'), trim=GOLD)
    h.arms(cloth('#ead8b0'), cloth('#ead8b0'), skin(sk), .082, bracer=leather('#a86a34'), cuff=GOLD); h.both('arm', pauldron('round', leather('#a86a34'), GOLD, .82)); bowset(h, 'short', wood('#4a2a1c'), '#ffb52e'); capej(h, b, '#1c2f66', w=.22, flare=.16, L=.66, trim=GOLD); return h


def selenia():
    h = H('selenia', 'bow', w=.96, scale=1.03); sk = '#f0dcec'; m = metal('#dfeaf6', .8); moon = Mat('#e6f6ff', glow=.5, gloss=1)
    cres = [(math.cos(rad(a)) * .74, math.sin(rad(a)) * .74) for a in range(-205, 26, 10)] + [(math.cos(rad(a)) * .60, math.sin(rad(a)) * .58 + .13) for a in range(14, -195, -10)]
    h.add('head', face(sk, '#7ab8ff', '#b8c4e0', 'calm', fem=True), hair('bob', '#f4f6ff'), hat('circlet', '#9fdcff', metal('#dfeaf6', .7)), slab(cres, .05, moon, bevel=.014).at(y=.24, z=HC + .10))
    h.add('torso', torso(cloth('#26406e'), .96), breast(m, metal('#9fc4ee', .6), .95), belt(metal('#9fc4ee', .6), STEEL, .96), emblem('moon', moon, .075).at(y=-.28, z=.33)); quiver(h, leather('#26406e'), '#cfeaff')
    h.add('hips', skirt(cloth('#f2f6ff'), .05, -.32, .26, .41, trim=metal('#9fc4ee', .6), folds=9), tassets(m, n=5, L=.14, w=.95)); legs(h, cloth('#26406e'), m, trim=metal('#9fc4ee', .6), plate=m)
    h.arms(cloth('#26406e'), cloth('#26406e'), m, .076, bracer=m); h.both('arm', pauldron('layered', m, metal('#9fc4ee', .6), .88)); bowset(h, 'ice', metal('#cfe0f6', .8), '#9fdcff', Mat('#bff2ff', glow=.8)); capej(h, '#f2f6ff', '#4a78b8', flare=.28, L=.84, trim=metal('#9fc4ee', .5)); return h


# ------------------------------------------------------------------ MAGES
def coral(c, **k):
    g = None
    for s in (-1, 1):
        g = tube([(s * .18, -.20, HC + .28), (s * .26, -.18, HC + .46), (s * .24, -.14, HC + .66)], [.045, .036, .016], c, seg=8) + tube([(s * .24, -.18, HC + .42), (s * .38, -.16, HC + .50), (s * .42, -.14, HC + .60)], [.034, .028, .014], c, seg=8) + tube([(s * .25, -.17, HC + .50), (s * .15, -.16, HC + .58), (s * .13, -.15, HC + .68)], [.028, .022, .012], c, seg=8) + g
        g += tube([(s * .36, -.02, HC + .22), (s * .52, .0, HC + .36), (s * .56, .02, HC + .52)], [.042, .034, .014], c, seg=8)
    return g


def ondine():
    h = H('ondine', 'cast', w=.95); sk = '#c4e8dc'; fin = Mat('#3fc0c8', gloss=.5); pearl = Mat('#f6fbff', gloss=1, glow=.15); co = Mat('#ff7a66', gloss=.35)
    h.add('head', face(sk, '#1f9ad0', '#2a8a9a', 'calm', fem=True), hair('wavy', '#2aa8b0'), hat('circlet', '#bff6ff', metal('#8fe0e0', .6)), coral(co))
    for s in (-1, 1): h.add('head', *[tuft((s * .38, .02, HC - .02 + .05 * j), (s * .52, .05, HC + .04 + .08 * j), (s * .66, .12, HC - .06 + .16 * j), .07, fin, flat_=.3) for j in range(3)])
    robe(h, '#2f8fc0', Mat('#e6fbff', fur=.4), .95, .45); h.add('torso', belt(metal('#8fe0e0', .6), None, .95), breast(Mat('#5fd0c8', gloss=.5, scale=1), metal('#e6fbff', .5), .92), *[ball(.034, .034, .034, pearl).at(x=math.sin(rad(a)) * .21, y=-math.cos(rad(a)) * .23, z=.44 - .05 * math.cos(rad(a))) for a in range(-60, 61, 20)])
    h.add('hips', tassets(Mat('#5fd0c8', gloss=.5, scale=1), n=8, L=.14, w=.96)); sleeves(h, '#5fc0dc', Mat('#e6fbff', fur=.4), skin(sk), .20)
    g = tube([(0, 0, -.72), (0, .01, -.1), (0, 0, .78)], [.030, .034, .036], wood('#3a7a8a'), seg=9) + ball(.15, .15, .15, pearl).at(z=1.0)
    for i in range(5): a = i / 5 * TAU; x, y = math.cos(a), math.sin(a); g += tube([(x * .03, y * .03, .78), (x * .20, y * .20, .90), (x * .21, y * .21, 1.06), (x * .12, y * .12, 1.20)], [.03, .034, .026, .010], co, seg=7)
    h.mainhand(held(g)); capej(h, '#8fe4ea', '#2f7ab0', flare=.28, trim=Mat('#e6fbff', fur=.4)); return h


def cogwheel(r, c, n=9, th=.05):
    P = []
    for i in range(n):
        for da, k in ((-.34, 1), (-.20, 1.32), (.20, 1.32), (.34, 1)): a = (i + da) / n * TAU; P.append((r * k * math.cos(a), r * k * math.sin(a)))
    return slab(P, th, c, bevel=.01) + slab(disc(r * .45, 16), th * 1.3, DARKIRON)


def horace():
    h = H('horace', 'cast', w=1.06); sk = '#f0c4a4'; c = '#7a2f4a'; glass = Mat('#cfeaf6', gloss=1, glow=.2)
    tophat = lathe([(.66, .0), (.65, .035), (.42, .05), (.40, .30), (.43, .56), (.40, .59), (.02, .59)], cloth('#4a2438'), sy=.96, soft=False).at(z=HC + .20, rx=-5) + lathe([(.415, -.05), (.43, 0), (.415, .05)], GOLD, sy=.96).at(z=HC + .32, rx=-5) + cogwheel(.13, GOLD).at(y=-.47, z=HC + .44, x=-.06)
    h.add('head', face(sk, '#5a7ab0', '#f0eee8', 'calm', old=True), hair('short', '#eceae4'), beard('mustache', '#f4f2ec'), beard('goatee', '#f4f2ec'), ring(.115, .018, GOLD).at(rx=90).at(x=.15, y=-.385, z=HC - .03), tophat)
    robe(h, c, GOLD, 1.06); h.add('torso', belt(LEATHER, GOLD, 1.06), breast(cloth('#c8a24a'), GOLD, .98), lathe([(.17, -.03), (.30, .0), (.27, .07), (.15, .09)], cloth('#5a2036'), sy=.9).at(z=.43), slab(disc(.085, 22), .035, Mat('#fff6e0', gloss=.5)).at(y=-.305, z=.25), ring(.088, .018, GOLD).at(rx=90).at(y=-.31, z=.25), rbox(.012, .02, .06, DARKIRON, .004).at(y=-.335, z=.275), rbox(.045, .02, .012, DARKIRON, .004).at(x=.02, y=-.335, z=.25)); sleeves(h, c, GOLD, skin(sk))
    g = tube([(0, 0, -.72), (0, 0, .70)], [.032, .034], wood('#4a2a1c'), seg=9) + lathe([(.13, 0), (.15, .03), (.13, .06)], GOLD).at(z=.70) + lathe([(.12, 0), (.13, .08), (.03, .18), (.13, .28), (.12, .36)], glass, seg=20).at(z=.76) + lathe([(.10, .0), (.10, .05), (.01, .13)], glow('#ffc24a')).at(z=.78) + lathe([(.05, .0), (.02, .05)], glow('#ffc24a')).at(z=.98) + lathe([(.13, 0), (.15, .03), (.10, .07), (.02, .12)], GOLD).at(z=1.12)
    for i in range(3): a = i / 3 * TAU + .5; g += tube([(math.cos(a) * .135, math.sin(a) * .135, .74), (math.cos(a) * .135, math.sin(a) * .135, 1.14)], .016, GOLD, seg=6)
    h.mainhand(held(g)); h.joint('gears', 'torso', (0, .0, .50))
    def orbit(p, a, t):
        q = None
        for i in range(3): b = TAU / 4 + TAU * (i / 3) + TAU * p / 3; q = cogwheel(.075 + .02 * (i == 1), GOLD if i % 2 else BRONZE, 8, .03).at(ry=360 * p / 8).at(x=math.cos(b) * .72, y=math.sin(b) * .46, z=.10 + .09 * math.sin(b * 2), rz=-F * .3) + q
        return q
    h.dynamic('gears', orbit); capej(h, '#8a3a54', '#3a1626', trim=GOLD, flare=.16); return h


def ravenna():
    h = H('ravenna', 'cast', w=.98); sk = '#e0bc94'; c = '#3f5a3a'; fr = Mat('#7ac83a', gloss=.6)
    frog = ball(.13, .12, .09, fr) + ball(.09, .09, .05, Mat('#d8f09a', gloss=.4)).at(y=-.05, z=-.03)
    for s in (-1, 1): frog += ball(.045, .045, .05, fr).at(x=s * .07, y=-.04, z=.09) + ball(.026, .018, .028, flat('#ffd23a')).at(x=s * .07, y=-.082, z=.10) + ball(.011, .01, .022, flat('#1a1020')).at(x=s * .07, y=-.098, z=.10) + ball(.05, .08, .035, fr).at(x=s * .12, y=-.03, z=-.05)
    h.add('head', face(sk, '#8fd83a', '#2a1a3a', 'happy', fem=True), hair('braids', '#3a2450'), hat('witch', '#4a6a3a', '#9a5ac0'), frog.at(x=-.34, y=-.34, z=HC + .29, rz=-20))
    robe(h, c, Mat('#8ab04a', fur=.5), .98); h.add('torso', belt(LEATHER, BRONZE, .98), breast(cloth('#5a3a72'), BRONZE, .93), furcollar('#7a8a4a', .95), tube([(.06, -.30, .05), (.08, -.34, -.08)], .014, LEATHER), ball(.065, .065, .075, Mat('#b46bff', glow=.5, gloss=1)).at(x=.09, y=-.34, z=-.14)); sleeves(h, c, Mat('#8ab04a', fur=.5), skin(sk), .19)
    h.mainhand(staff('branch', '#c07aff', wood('#4a3a2a'))); capej(h, '#5a3a72', '#2a1a3a', tatter=.10, flare=.22); return h


def cendrine():
    h = H('cendrine', 'book', w=.94); sk = '#9a5c36'; r = '#d8402a'
    h.add('head', face(sk, '#ffae2a', '#3a1410', 'calm', fem=True), hair('pony', '#ff7a2a'), hat('circlet', '#ffd23a', GOLD), *[ball(.045, .045, .06, GOLD).at(x=s * .41, y=-.02, z=HC - .17) for s in (-1, 1)])
    h.add('torso', torso(skin(sk), .94), lathe([(.235, .22), (.275, .27), (.285, .34), (.24, .42), (.16, .46)], cloth(r), sy=.84), lathe([(.240, .205), (.262, .225), (.245, .25)], GOLD, sy=.84), belt(GOLD, None, .96, z=.03), lathe([(.15, -.02), (.20, .0), (.16, .04)], GOLD, sy=.9).at(z=.47))
    h.add('hips', skirt(cloth(r), .05, -.40, .26, .48, trim=Mat('#ffb52e', glow=.3), folds=12, amp=.035), *[slab([(-.045, -.10), (0, -.15), (.045, -.10), (.05, 0), (-.05, 0)], .03, GOLD).at(y=-.27, z=.05).at(rz=i / 10 * 360) for i in range(10)])
    for s in 'RL': h.add('leg' + s, leg_upper(skin(sk), .088)); h.add('shin' + s, leg_lower(skin(sk), leather('#8a2a1c'), trim=GOLD, r=.078))
    h.arms(skin(sk), skin(sk), skin(sk), .070, bracer=GOLD, cuff=GOLD); h.both('arm', ring(.085, .022, GOLD).at(z=-.10))
    for s in 'RL':
        h.joint('feu' + s, 'hand' + s, (0, -.05, -.12)); f = flame('#ff5a14', '#ffe27a', .11, .30, seed=(0 if s == 'L' else 2)); h.dynamic('feu' + s, lambda p, a, t, f=f: f(p, a, t))
    h.joint('echarpe', 'torso', (0, 0, 0))
    def sc(p, a, t):
        g = None
        for s in (-1, 1): w = .06 * math.sin(TAU * p + s); g = tube([(s * .22, .16, .40), (s * .42, .34, .34 + w), (s * .62, .40, .10 + w), (s * .74 + w, .46, -.16)], [.03, .075, .085, .006], cloth('#ff9a3a'), seg=7, flat_=.25) + g
        return g
    h.dynamic('echarpe', sc); return h


# ------------------------------------------------------------------ GUERRIERS
def bastien():
    h = H('bastien', 'smash', w=1.20); sk = '#f0b48c'; wl = Mat('#3a5a8a', fur=.8)
    h.add('head', face(sk, '#5a8a4a', '#7a3a1a', 'happy'), beard('full', '#a8502a'), hair('short', '#a8502a').at(z=-HC).at(sc=.94).at(z=HC), dome(wl, 1.24, chin=.18, half=.05), lathe([(.475, -.06), (.505, 0), (.475, .06)], Mat('#e8dcc4', fur=.9), sy=.97).at(z=HC + .16), ball(.10, .10, .10, Mat('#e8dcc4', fur=.95)).at(z=HC + .54))
    sh = Mat('#c23a30', fur=.4); h.add('torso', torso(sh, 1.20), *[lathe([(.318, -.014), (.326, 0), (.318, .014)], Mat('#6a1a20', fur=.3), sy=.86).at(z=z) for z in (.16, .26, .36)], *[tube([(s * .17, -.20, .46), (s * .16, -.315, .26), (s * .15, -.28, .06)], .030, LEATHER, flat_=.5) for s in (-1, 1)], belt(DLEATHER, GOLD, 1.20))
    h.add('hips', skirt(leather('#8a5a34'), .05, -.17, .30, .36, folds=7)); legs(h, cloth('#4a5a7a'), leather('#6b4226'), trim=furm('#d8c8a8'), r=.108)
    h.arms(sh, skin(sk), LEATHER, .104, cuff=sh); h.mainhand(axe(1.04, metal('#c2ccd8', .5), False, 1.42, wood('#a8683a'), IRON)); return h


def neree():
    h = H('neree', 'smash', w=1.04); sk = '#e8b48e'; t = '#1f6a78'
    hatb = Mat('#24405a', fur=.35); tri = lathe([(.42, -.02), (.44, .05), (.36, .24), (.02, .30)], hatb).at(z=HC + .20)
    for a in (0, 120, 240): tri += slab([(-.50, .0), (.50, .0), (.34, .24), (0, .30), (-.34, .24)], .05, hatb, bevel=.015).at(rx=16).at(y=.30 if a == 0 else .30, z=HC + .20).at(rz=a) + tube([(-.50, .31, HC + .205), (-.34, .25, HC + .43), (0, .225, HC + .49), (.34, .25, HC + .43), (.50, .31, HC + .205)], .022, GOLD, seg=6).at(rz=a)
    h.add('head', face(sk, '#2aa8b8', '#1a1a2a', 'angry', fem=True, scar=True), hair('wavy', '#26263c'), tri.at(rz=180).at(z=-HC - .2).at(sc=.98).at(z=HC + .2), tuft((.30, .10, HC + .36), (.46, .26, HC + .66), (.34, .60, HC + .70), .10, Mat('#f4f0e6', fur=.5), flat_=.3))
    h.add('torso', torso(cloth('#f4ecd8'), 1.02), breast(cloth(t), GOLD, 1.02), belt(cloth('#c8402e'), None, 1.06), belt(LEATHER, GOLD, 1.07, z=.12), tube([(-.24, -.15, .42), (0, -.31, .27), (.24, -.19, .10)], .032, LEATHER, flat_=.5))
    h.add('hips', skirt(cloth(t), .05, -.28, .28, .40, trim=GOLD, folds=8)); legs(h, cloth('#e8dcc0'), leather('#3a2a2a'), trim=leather('#8a5a34'), big=1.06); h.arms(cloth(t), cloth(t), LEATHER, .086, cuff=GOLD); h.both('arm', pauldron('round', metal('#5a8a9a', .5), GOLD, .92))
    ic = metal('#7fa4b8', .5); g = tube([(0, 0, -.28), (0, 0, .92)], .040, ic, seg=9) + ring(.10, .032, ic).at(ry=90).at(z=-.36) + tube([(0, -.20, .0), (0, .20, .0)], .034, wood('#6b4226'), seg=8) + ball(.07, .07, .08, ic).at(z=.96)
    g += tube([(0, -.42, .58), (0, -.33, .82), (0, 0, .95), (0, .33, .82), (0, .42, .58)], [.03, .055, .065, .055, .03], ic, seg=9)
    for s in (-1, 1): g += slab([(-.13, 0), (.13, 0), (.02, .26), (-.02, .26)], .05, ic, bevel=.015).at(rz=90).at(rx=s * 26).at(y=s * .40, z=.50)
    h.mainhand(held(g)); capej(h, '#2a8090', '#123a4a', w=.24, flare=.16, L=.68, trim=GOLD); return h


def orcfem(sk, eye, brow):
    g = face(sk, eye, brow, 'angry', fem=True, blush=False)
    for s in (-1, 1): g += tuft((s * .36, .0, HC - .02), (s * .54, .04, HC + .04), (s * .70, .12, HC + .14), .09, skin(sk), flat_=.5) + tuft((s * .085, face_y(.085, -.22) + .0, HC - .22), (s * .10, face_y(.1, -.22) - .05, HC - .20), (s * .11, face_y(.1, -.2) - .03, HC - .11), .026, BONE, flat_=1)
    return g


def ushna():
    h = H('ushna', 'dual', w=1.14); sk = '#7fae5a'; b = glow('#8fd0ff')
    h.add('head', orcfem(sk, '#8fd8ff', '#1f1a2a'), hair('mohawk', '#3a4ac0'), *[arcpatch(s * .24, -.12, .09, .018, 0, '#3f6ae0', .010, rot=s * 16) for s in (-1, 1)], *[ring(.05, .014, GOLD).at(rx=90).at(x=s * .56, y=.03, z=HC - .05) for s in (-1, 1)])
    h.add('torso', torso(skin(sk), 1.12), breast(leather('#5a3a6a'), BONE, 1.08), belt(DLEATHER, BONE, 1.14), furcollar('#c8b894', 1.06))
    h.add('hips', tassets(leather('#5a3a6a'), n=7, L=.20, w=1.1)); legs(h, skin(sk), furm('#8a6a4c'), trim=furm('#c8b894'), r=.104); h.arms(skin(sk), skin(sk), leather('#5a3a26'), .098, bracer=leather('#5a3a6a'), cuff=BONE); h.add('armL', pauldron('spike', IRON, BRONZE, 1.05))
    dr = lathe([(.40, -.02), (.42, .02), (.42, .46), (.40, .50)], wood('#a8482e'), seg=26, soft=False) + lathe([(.40, 0), (.02, .02)], Mat('#f4e6c4', fur=.1), seg=26).at(z=.50) + lathe([(.02, 0), (.40, -.01)], Mat('#f4e6c4', fur=.1), seg=26).at(z=-.03) + ring(.425, .03, GOLD).at(z=.02) + ring(.425, .03, GOLD).at(z=.46) + emblem('bolt', b, .16).at(rx=90).at(z=.55)
    for i in range(10): a = i / 10 * TAU; dr += tube([(math.cos(a) * .43, math.sin(a) * .43, .04), (math.cos(a + .3) * .43, math.sin(a + .3) * .43, .44)], .010, Mat('#f4e6c4'), seg=5)
    h.add('torso', dr.at(sc=.86).at(ry=-52).at(x=.10, y=.44, z=.34))
    ml = held(tube([(0, 0, -.18), (0, 0, .46)], .028, wood('#8a5a30'), seg=8) + ball(.12, .12, .13, Mat('#e8dcc0', fur=.8)).at(z=.54) + ring(.10, .022, cloth('#3a4ac0')).at(z=.44)); h.mainhand(ml); h.offhand(ml); return h


def azhar():
    h = H('azhar', 'dual', w=1.18, scale=1.04); sk = '#e0703a'; m = skin(sk)
    h.add('head', face(sk, '#ffe14a', '#3a0f14', 'angry', blush=False), hair('topknot', '#3a1420'), beard('goatee', '#3a1420'), hat('circlet', '#3fe0ff', GOLD), *[tuft((s * .36, .0, HC - .02), (s * .52, .04, HC + .06), (s * .64, .10, HC + .20), .075, m, flat_=.5) for s in (-1, 1)], *[ring(.055, .016, GOLD).at(rx=90).at(x=s * .42, y=-.02, z=HC - .18) for s in (-1, 1)])
    h.add('torso', torso(m, 1.18), lathe([(.17, -.05), (.33, -.01), (.30, .05), (.15, .08)], GOLD, sy=.88).at(z=.43), ball(.06, .04, .07, Mat('#3fe0ff', glow=.5, gloss=1)).at(y=-.30, z=.36), belt(cloth('#8a1f3a'), GOLD, 1.18), belt(cloth('#8a1f3a'), None, 1.16, z=.0), *[tube([(s * .24, -.22, .40), (s * .16, -.28, .24), (s * .12, -.28, .10)], .018, GOLD) for s in (-1, 1)])
    h.arms(m, m, m, .106, bracer=GOLD, cuff=GOLD); h.both('arm', ring(.115, .03, GOLD).at(z=-.08)); h.both('arm', pauldron('round', GOLD, metal('#8a1f3a', .4), .95)); w = scimitar(.66, metal('#ffd890', .7), LEATHER, GOLD, '#ff7a2a'); h.mainhand(w); h.offhand(w)
    floating(h, '#ff8a2a', '#d8341c', 11, .22, .54, .2, .55); return h


# ------------------------------------------------------------------ ASSASSINS
def merle():
    h = H('merle', 'dual', w=.94); sk = '#f6ccaa'
    h.add('head', face(sk, '#3fa0d8', '#7a4a24', 'happy', fem=True), hair('bob', '#9a5f30'), ball(.50, .47, .17, Mat('#5a6a86', fur=.5), nu=24).at(x=.03, y=.04, z=HC + .33, ry=8) + tuft((0, -.30, HC + .27), (0, -.50, HC + .29), (0, -.62, HC + .23), .24, Mat('#4a5872', fur=.5), flat_=.25) + ball(.05, .05, .04, Mat('#4a5872')).at(x=.05, y=.03, z=HC + .51))
    h.add('torso', torso(cloth('#e8dcc4'), .94), *[lathe([(.266, -.016), (.274, 0), (.266, .016)], cloth('#c23a3a'), sy=.82).at(z=z) for z in (.17, .25, .33)], lathe([(.262, .05), (.285, .14), (.27, .22)], leather('#6b4a34'), sy=.84), belt(DLEATHER, GOLD, .96), scarf('#e0a82a'))
    h.add('torso', (ball(.34, .28, .32, leather('#b08850')) + lathe([(.13, 0), (.10, .07), (.17, .18), (.14, .20)], leather('#b08850')).at(z=.24) + ring(.11, .03, leather('#6b4226')).at(z=.31) + slab(star(5, .13, .06), .05, GOLD).at(y=.26, z=.02)).at(x=-.16, y=.42, z=.28))
    for i in range(3): h.add('torso', coin_(.075).at(x=-.16 + .09 * (i - 1), y=.40 - .05 * i, z=.76 + .02 * (i == 1), rx=60, rz=30 * i))
    h.add('hips', tassets(leather('#6b4a34'), n=6, L=.16, w=.96), ball(.085, .075, .09, leather('#b08850')).at(x=.24, y=-.17, z=-.02)); legs(h, cloth('#4a5872'), leather('#6b4226'), trim=leather('#b08850')); h.arms(cloth('#e8dcc4'), cloth('#e8dcc4'), DLEATHER, .076, bracer=leather('#6b4a34'))
    d = dagger(.48, metal('#dfe8f0', .7), '#8a3a2a'); h.mainhand(d); h.offhand(d); return h


def coin_(r): return lathe([(r, -.012), (r, .012), (.002, .014)], GOLD, seg=16, soft=False)


def nadja():
    h = H('nadja', 'dual', w=.93); sk = '#c08a5c'; c = Mat('#4a2a5a', gloss=.5); am = Mat('#ffb02a', glow=.4, gloss=1)
    h.add('head', face(sk, '#ffc02a', '#1f1426', 'angry', fem=True), hair('swept', '#33203f').at(z=-HC).at(sc=.98).at(z=HC), hat('circlet', '#ffb02a', GOLD), *[arcpatch(s * .22, -.13, .08, .016, 0, '#8a2ad8', .010, rot=s * 14) for s in (-1, 1)])
    P = [(0, .36, HC + .16), (0, .66, HC + .34), (0, .74, HC + .70), (0, .48, HC + .98), (0, .12, HC + .98)]; g = Geo()
    for i in range(10):
        p = crom(P, i / 9); r = .115 - .0055 * i; g += ball(r, r, r * .88, c if i % 2 == 0 else Mat('#6a3f80', gloss=.5), nu=12, nv=8).at(*p)
    g += ball(.10, .11, .10, am).at(x=0, y=.06, z=HC + .97) + tuft((0, .02, HC + .97), (0, -.16, HC + .94), (0, -.22, HC + .76), .062, am, flat_=1)
    h.add('head', g)
    h.add('torso', torso(c, .93), breast(leather('#3a2246'), GOLD, .93), belt(DLEATHER, GOLD, .95), emblem('diamond', am, .06).at(y=-.28, z=.33)); h.add('hips', tassets(c, GOLD, n=7, L=.18, w=.95)); legs(h, leather('#3a2246'), leather('#2a1a34'), trim=GOLD)
    h.arms(skin(sk), skin(sk), leather('#2a1a34'), .074, bracer=c, cuff=GOLD); h.both('arm', pauldron('spike', c, GOLD, .84)); d = dagger(.56, metal('#ffe0a0', .6), '#2a1a34', poison='#c8ff3a'); h.mainhand(d); h.offhand(d); return h


def yuki():
    h = H('yuki', 'throw', w=.94); sk = '#fbe6dc'; w_ = '#f4f8ff'; b = '#4a9ad8'
    fox = Mat('#fbfdff', fur=.5)
    h.add('head', face(sk, '#5ac0ff', '#8aa4c8', 'calm', fem=True), hair('bob', '#eaf2ff'), lathe([(.43, -.04), (.455, 0), (.43, .04)], cloth(b), sy=.96).at(z=HC + .15), slab([(-.11, -.045), (.11, -.045), (.11, .045), (-.11, .045)], .03, STEEL).at(y=-.455, z=HC + .155), emblem('star', Mat('#bff2ff', glow=.5), .03).at(y=-.475, z=HC + .155), tuft((.30, .32, HC + .12), (.50, .50, HC + .06), (.62, .66, HC - .20), .09, cloth(b), flat_=.25), tuft((.24, .36, HC + .12), (.36, .60, HC - .04), (.40, .74, HC - .36), .09, cloth(b), flat_=.25), petals(('#dff6ff',), 5, .40, .22, .05, .035, .02).at(x=0))
    h.add('torso', torso(cloth(w_), .94), tube([(-.20, -.17, .47), (.0, -.275, .28), (.16, -.24, .10)], .034, cloth(b), flat_=.4), tube([(.20, -.17, .47), (.02, -.265, .32)], .034, cloth(b), flat_=.4), belt(cloth(b), None, 1.0, z=.10), belt(cloth('#2f6fb0'), None, .98, z=.05), ball(.10, .07, .09, cloth(b)).at(y=.28, z=.10), furcollar('#ffffff', .90))
    h.add('hips', skirt(cloth(w_), .05, -.24, .26, .38, trim=cloth(b), folds=8)); legs(h, cloth('#dfeaf8'), cloth('#3a78b8'), trim=furm('#ffffff'))
    for s in 'RL': h.add('arm' + s, arm_upper(cloth(w_), .080)); h.add('fore' + s, sleeve(cloth(w_), cloth(b), r1=.18)); h.add('fore' + s, fist(skin(sk), .072))
    f = Geo(); n = 9
    for i in range(n): a = rad(-64 + i * 128 / (n - 1)); f += slab([(-.012, .06), (.012, .06), (.055, .46), (0, .50), (-.055, .46)], .022, Mat('#e6f6ff' if i % 2 else '#7fc8f4', gloss=.5), bevel=.006).at(ry=math.degrees(a))
    f += ball(.05, .04, .05, GOLD); h.joint('weap', 'hand' + h.main, (0, 0, 0)); h.add('weap', held(f.at(rz=90))); h.add('torso', katana(.74, '#dff6ff').at(rx=-90).at(ry=-38, x=-.24, y=.28, z=.52, rx=180)); return h


# ------------------------------------------------------------------ INVOCATEURS
def bee(**k):
    g = ball(.075, .10, .07, Mat('#ffc62a', fur=.4), nu=12, nv=8) + ring(.066, .020, Mat('#3a2418')).at(rx=90).at(y=.01) + ring(.052, .018, Mat('#3a2418')).at(rx=90).at(y=.06) + ball(.05, .045, .05, Mat('#3a2418')).at(y=-.09)
    for s in (-1, 1): g += ball(.075, .05, .012, Mat('#eafaff', glow=.3, gloss=1)).at(x=s * .07, y=.01, z=.085, ry=s * -28)
    return g.at(**k)


def aurel():
    h = H('aurel', 'cast', w=1.16); sk = '#f2c094'; st = Mat('#e8c46a', fur=.7, wood=.4); wh = '#f6efdc'
    hatg = lathe([(.78, -.03), (.77, .01), (.46, .06), (.42, .12), (.38, .28), (.22, .36), (.02, .38)], st, sy=.96).at(z=HC + .17, rx=-6) + lathe([(.42, -.04), (.44, 0), (.415, .05)], cloth('#c8702a')).at(z=HC + .30, rx=-5)
    h.add('head', face(sk, '#8a5a2a', '#b8702a', 'happy'), hair('short', '#c8803a').at(z=-HC).at(sc=.95).at(z=HC), beard('full', '#c8803a'), hatg, bee(x=.30, y=-.40, z=HC + .30, rz=40))
    h.add('torso', torso(cloth(wh), 1.16, .03), tabard('#f0b02a', None, w=1.16, wd=.16, z0=.34, z1=-.30), *[tube([(s * .17, -.18, .47), (s * .16, -.30, .33)], .028, leather('#a86a34'), flat_=.5) for s in (-1, 1)], belt(leather('#a86a34'), GOLD, 1.18, belly=.03), scarf('#c8702a', 1.05), slab(star(6, .07, .060), .03, Mat('#c8702a')).at(y=-.34, z=.22))
    h.add('hips', skirt(cloth(wh), .05, -.24, .29, .37, trim=Mat('#f0b02a'), folds=7)); legs(h, cloth('#b8a47a'), leather('#8a5a34'), trim=leather('#a86a34'), r=.104); h.arms(cloth(wh), cloth(wh), leather('#c89a5a'), .092, cuff=leather('#a86a34'))
    hv = None
    for i, r in enumerate((.17, .20, .20, .175, .13, .07)): hv = ring(r * .78, .062, Mat(lite('#d8a040', .1 * (i % 2)), fur=.6, wood=.5)).at(z=.07 * i) + hv if hv is not None else ring(r * .78, .062, Mat('#d8a040', fur=.6, wood=.5))
    g = tube([(0, 0, -.72), (0, 0, .74)], [.030, .036], wood('#7a5232'), seg=9) + lathe([(.10, 0), (.22, .03), (.20, .07)], wood('#7a5232')).at(z=.72) + hv.at(z=.82) + ball(.12, .12, .36, Mat('#d8a040', fur=.6)).at(z=.98) + ball(.055, .04, .055, Mat('#2a1810')).at(y=-.19, z=.90, x=0) + ball(.055, .04, .055, Mat('#2a1810')).at(x=.19, z=.90)
    h.mainhand(held(g)); h.joint('abeilles', 'torso', (0, .0, .55))
    def ab(p, a, t):
        q = None
        for i in range(4): b = TAU / 8 + TAU * (i / 4) + TAU * p / 4; q = bee().at(rz=math.degrees(b) + 180).at(x=math.cos(b) * (.80 + .08 * (i % 2)), y=math.sin(b) * .50, z=.14 + .14 * math.sin(b * 2 + i) + .10 * (i % 2)) + q
        return q
    h.dynamic('abeilles', ab); return h


def melusine():
    h = H('melusine', 'book', w=.95); sk = '#b0784c'; c = '#1f7a6a'; sn = Mat('#7fd03a', scale=1, gloss=.4); sb = Mat('#f4e6a0', gloss=.3)
    h.add('head', face(sk, '#3fe08a', '#1a1a2a', 'calm', fem=True), hair('long', '#2a2246'), hat('circlet', '#3fe08a', GOLD), *[tuft((s * .30, -.20, HC + .26), (s * .42, -.10, HC + .40), (s * .46, .10, HC + .50), .05, GOLD, flat_=.5) for s in (-1, 1)], *[ball(.04, .04, .07, GOLD).at(x=s * .41, y=-.02, z=HC - .18) for s in (-1, 1)])
    h.add('torso', torso(skin(sk), .94), lathe([(.24, .20), (.28, .27), (.285, .36), (.22, .44), (.15, .48)], cloth('#8a2f6a'), sy=.84), lathe([(.245, .185), (.268, .205), (.25, .23)], GOLD, sy=.84), belt(GOLD, None, .97, z=.03), ball(.055, .04, .065, Mat('#3fe08a', glow=.5, gloss=1)).at(y=-.27, z=.05))
    h.add('hips', skirt(cloth(c), .05, -.41, .26, .44, trim=GOLD, folds=11, amp=.03))
    for s in 'RL': h.add('leg' + s, leg_upper(cloth(c), .088)); h.add('shin' + s, leg_lower(cloth(c), leather('#8a5a34'), trim=GOLD))
    h.arms(skin(sk), skin(sk), skin(sk), .070, bracer=GOLD, cuff=GOLD); h.both('arm', ring(.084, .020, GOLD).at(z=-.09))
    h.mainhand(held(tube([(0, 0, -.20), (0, 0, .36)], [.026, .034], wood('#c8863a'), seg=8) + lathe([(.034, 0), (.075, .08), (.07, .09)], GOLD).at(z=.34) + sum([ball(.012, .012, .012, DARKIRON).at(x=.03, z=.02 + .06 * i) for i in range(4)], None)))
    h.joint('serpent', 'torso', (0, 0, 0))
    def snake(p, a, t):
        w = .05 * math.sin(TAU * p); w2 = .05 * math.sin(TAU * p + 1.2); P = [(.34, .30, .02), (-.20, .34, .30), (-.36, .02, .46), (-.44, .16, .66), (-.62 + w, .18, .86), (-.58 + w2, .04, 1.16), (-.62 + w, -.14, 1.26)]
        g = tube(P, [.02, .07, .085, .085, .080, .075, .07], sn, seg=12, n=44); e = np.array(P[-1])
        g += ball(.115, .15, .085, sn).at(*(e + [0, -.06, .0])) + ball(.10, .12, .05, sb).at(*(e + [0, -.06, -.04])) + ball(.15, .05, .16, sn).at(*(e + [0, .05, -.10]))
        for s in (-1, 1): g += ball(.030, .022, .030, glow('#ffd23a')).at(*(e + [s * .065, -.135, .045])) + ball(.010, .01, .022, flat('#1a1020')).at(*(e + [s * .067, -.158, .045]))
        return g + tube([tuple(e + [0, -.20, -.02]), tuple(e + [0, -.30, -.01]), tuple(e + [.03, -.36, .02])], .010, Mat('#e0304a'), seg=5)
    h.dynamic('serpent', snake); return h


def ozwald():
    h = H('ozwald', 'cast', w=1.10, legk=.90); sk = '#eeb890'; br = metal('#c8863a', .5); sp = glow('#9fe0ff')
    h.add('head', face(sk, '#4f8fd0', '#e8e6ee', 'happy', old=True), hair('spiky', '#eeecf4'), beard('mustache', '#eeecf4'), lathe([(.435, -.035), (.455, 0), (.435, .035)], leather('#5a3526'), sy=.97).at(z=HC + .18))
    for s in (-1, 1): h.add('head', ring(.11, .032, br).at(rx=90).at(x=s * .135, y=-.44, z=HC + .22, rz=s * 16), ball(.095, .03, .095, Mat('#8fe8ff', gloss=1, glow=.35)).at(x=s * .135, y=-.44, z=HC + .22, rz=s * 16))
    h.add('torso', torso(cloth('#e4d8bc'), 1.10), tabard('#8a5432', None, w=1.10, wd=.17, z0=.42, z1=-.28), belt(DLEATHER, br, 1.12), cogwheel(.07, br, 8, .03).at(y=-.335, z=.27), scarf('#3a68b0', 1.0))
    for s in (-1, 1):
        c_ = tube([(0, 0, 0), (0, 0, .62)], .030, DARKIRON, seg=8) + ball(.085, .085, .085, sp).at(z=.68)
        for i in range(6): c_ += ring(.085 - .006 * i, .022, br).at(z=.10 + .085 * i)
        h.add('torso', c_.at(ry=s * 20).at(x=s * .20, y=.30, z=.28))
    h.add('torso', rbox(.44, .20, .36, leather('#6b4226'), .05).at(y=.30, z=.24)); h.add('hips', skirt(leather('#8a5432'), .05, -.20, .28, .35, folds=6), rbox(.11, .08, .13, LEATHER, .02).at(x=-.25, y=-.14, z=.0)); legs(h, cloth('#4a5470'), leather('#5a3526'), trim=br, r=.104)
    h.arms(cloth('#e4d8bc'), cloth('#e4d8bc'), leather('#5a3526'), .088, bracer=br)
    g = tube([(0, 0, -.72), (0, 0, .78)], [.032, .036], DARKIRON, seg=9) + sum([ring(.075 + .012 * i, .024, br).at(z=.58 + .075 * i) for i in range(5)], None) + lathe([(.05, 0), (.15, .05), (.15, .09), (.05, .12)], br).at(z=.95) + ball(.14, .14, .14, Mat('#bff0ff', glow=.9, gloss=1)).at(z=1.16)
    for i in range(3): a = i / 3 * TAU; g += tube([(math.cos(a) * .12, math.sin(a) * .12, 1.0), (math.cos(a) * .22, math.sin(a) * .22, 1.14), (math.cos(a) * .12, math.sin(a) * .12, 1.32)], [.022, .024, .008], br, seg=6)
    h.mainhand(held(g)); return h


# ------------------------------------------------------------------ GUERISSEURS
def maiwenn():
    h = H('maiwenn', 'smash', w=1.16); sk = '#f6c4a2'
    h.add('head', face(sk, '#8a5a2a', '#b85a24', 'happy', fem=True), hair('bob', '#d8702a'), hat('beret', '#f8f4ea'), lathe([(.43, -.05), (.455, 0), (.43, .05)], cloth('#f8f4ea'), sy=.96).at(z=HC + .20))
    h.add('torso', torso(cloth('#4f9a6a'), 1.16, .03), tabard('#fbf6ea', emblem('flame', Mat('#f0702a'), .085), w=1.17, wd=.19, z0=.36, z1=-.36), belt(cloth('#c8402e'), None, 1.18, belly=.03), scarf('#c8402e', 1.0))
    h.add('hips', skirt(cloth('#4f9a6a'), .05, -.38, .30, .44, trim=Mat('#fbf6ea'), folds=10), rbox(.10, .08, .13, LEATHER, .02).at(x=.30, y=-.10)); legs(h, cloth('#8a5a3a'), leather('#6b4226')); h.arms(cloth('#4f9a6a'), skin(sk), skin(sk), .092, cuff=cloth('#fbf6ea'))
    sp = tube([(0, 0, -.30), (0, 0, .62)], .034, wood('#b8783c'), seg=9) + ball(.15, .085, .18, wood('#c88a48')).at(z=.74) + ball(.10, .05, .13, wood('#8a5a30')).at(y=-.055, z=.74); h.mainhand(held(sp))
    po = lathe([(.02, -.16), (.16, -.14), (.22, -.02), (.20, .10), (.23, .13), (.20, .15)], DARKIRON, seg=24) + lathe([(.19, 0), (.02, .03)], Mat('#f0a02a', gloss=.6), seg=20).at(z=.11) + ball(.05, .05, .04, Mat('#d8452e', gloss=.5)).at(x=.06, z=.14) + ball(.045, .045, .04, Mat('#7ac04a', gloss=.4)).at(x=-.07, y=-.03, z=.14) + tube([(-.21, 0, .12), (-.18, 0, .30), (0, 0, .37), (.18, 0, .30), (.21, 0, .12)], .018, IRON, seg=7)
    h.offhand(po.at(y=-.10, z=-.14)); return h


def liora():
    h = H('liora', 'cast', w=.95); sk = '#7a4a30'; au = Mat('#ffb05a', glow=.5, gloss=.6); g = None
    for i, L in enumerate((.26, .34, .42, .34, .26)): a = rad(-52 + 26 * i); g = blade(L, [.05, .035, 0], .03, GOLD if i % 2 else au).at(ry=math.degrees(a)).at(x=math.sin(a) * .40, y=.12, z=HC + .10 + math.cos(a) * .36) + g
    h.add('head', face(sk, '#ffb02a', '#fff0d8', 'happy', fem=True), hair('wavy', '#ffe2b0'), hat('circlet', '#ff8a5a', GOLD), g)
    robe(h, '#fff4e4', GOLD, .95); h.add('torso', breast(cloth('#f08a5a'), GOLD, .93), belt(GOLD, None, .97), emblem('sun', au, .07).at(y=-.285, z=.33)); h.add('hips', tassets(cloth('#f08a5a'), GOLD, n=6, L=.24, w=.98)); sleeves(h, '#ffd0a0', GOLD, skin(sk), .20)
    h.mainhand(staff('halo', '#ffc86a', wood('#f4e8d0'))); capej(h, '#f08a5a', '#a83a4a', trim=GOLD, flare=.26); return h


def corbin():
    h = H('corbin', 'cast', w=.99); dk = '#3a3446'; bn = Mat('#eae4d4', gloss=.35)
    mask = ball(.425, .40, .42, Mat('#4a4258', fur=.2), nu=26, nv=16).at(z=HC) + ball(.36, .20, .33, bn).at(y=-.24, z=HC - .03) + lathe([(.155, 0), (.135, .12), (.085, .30), (.03, .46), (.004, .50)], metal('#d8dee8', .7), seg=16).at(rx=104).at(y=-.38, z=HC - .10)
    for s in (-1, 1): mask += ring(.105, .028, BRONZE).at(rx=90).at(rz=s * 24).at(x=s * .165, y=-.405, z=HC + .05) + ball(.090, .035, .090, Mat('#a8ff6a', glow=.55, gloss=1)).at(rz=s * 24).at(x=s * .165, y=-.40, z=HC + .05) + ball(.020, .010, .032, flat('#163014')).at(x=s * .168, y=-.440, z=HC + .05)
    hatg = lathe([(.66, -.01), (.65, .025), (.43, .05), (.41, .12), (.38, .24), (.20, .33), (.02, .35)], cloth(dk), sy=.96).at(z=HC + .20, rx=-5) + lathe([(.415, -.04), (.435, 0), (.41, .05)], cloth('#5f8a3a')).at(z=HC + .33, rx=-5) + tuft((.36, .10, HC + .36), (.50, .26, HC + .56), (.44, .48, HC + .70), .08, Mat('#26222e', fur=.5), flat_=.3)
    h.add('head', mask, hatg); robe(h, dk, Mat('#5f8a3a', fur=.3), .99); h.add('torso', belt(LEATHER, BRONZE, 1.0), tube([(.24, -.14, .42), (0, -.31, .26), (-.24, -.18, .08)], .030, LEATHER, flat_=.5), *[lathe([(.02, 0), (.036, .02), (.036, .09), (.018, .11), (.022, .13)], Mat(c, glow=.35, gloss=1), seg=10).at(x=x, y=-.325, z=z) for x, z, c in ((.11, .25, '#8aff5a'), (.0, .19, '#ff9a4a'), (-.11, .13, '#7ad8ff'))]); sleeves(h, dk, Mat('#5f8a3a', fur=.3), leather('#5a4632'), .19)
    lan = tube([(0, 0, -.72), (0, 0, .96), (0, -.10, 1.10), (0, -.24, 1.08)], [.032, .034, .030, .022], wood('#4a3a34'), seg=9) + tube([(0, -.24, 1.08), (0, -.24, .98)], .010, IRON) + lathe([(.02, .0), (.10, -.03), (.08, -.06)], BRONZE, seg=12).at(y=-.24, z=.98) + lathe([(.085, 0), (.095, .09), (.085, .18)], Mat('#c8ff8a', glow=.7, gloss=1), seg=12).at(y=-.24, z=.74) + lathe([(.02, 0), (.10, .01), (.10, .035)], BRONZE, seg=12).at(y=-.24, z=.71)
    h.mainhand(held(lan)); capej(h, '#4a4258', '#23202e', tatter=.05, flare=.16); return h


# ------------------------------------------------------------------ PALADINS
def clotaire():
    h = H('clotaire', 'smash', w=1.14); sk = '#8a5a3c'; m = metal('#c8a878', .5); cr = '#a82a2a'
    h.add('head', face(sk, '#ffb04a', '#2a1a18', 'calm'), beard('full', '#33221e'), dome(m, 1.15, chin=.16, half=.05), lathe([(.45, -.04), (.475, 0), (.45, .04)], GOLD, sy=.97).at(z=HC + .15))
    for i in range(5): h.add('head', tuft((0, -.26 + .15 * i, HC + .44 - .03 * abs(i - 1.5)), (0, -.26 + .17 * i, HC + .60), (0, -.18 + .20 * i, HC + .72 - .05 * i), .085, Mat('#ff7a2a', fur=.5, glow=.15), flat_=.6))
    plate(h, m, GOLD, 1.14, boots=m, k=1.10, pa='round'); h.add('torso', tabard(cr, emblem('flame', Mat('#ffc04a', glow=.3), .10), w=1.15, wd=.16)); h.add('hips', skirt(cloth(cr), .05, -.24, .29, .38, trim=GOLD, folds=8), tassets(m, GOLD, n=6, L=.15, w=1.14))
    g = tube([(0, 0, -.34), (0, 0, .58)], .038, wood('#5a3522'), seg=9) + lathe([(.05, 0), (.10, .04), (.17, .22), (.19, .25)], DARKIRON, seg=14).at(z=.56) + sum([ring(.19, .018, GOLD).at(z=.80)], None) + ball(.15, .15, .09, Mat('#ff8a1a', glow=.8)).at(z=.82) + ball(.06, .06, .07, GOLD).at(z=-.36)
    for i in range(5): a = i / 5 * TAU; g += tuft((math.cos(a) * .18, math.sin(a) * .18, .78), (math.cos(a) * .22, math.sin(a) * .22, .88), (math.cos(a) * .16, math.sin(a) * .16, .98), .035, GOLD, flat_=.6)
    h.mainhand(held(g)); h.joint('braise', 'hand' + h.main, (0, 0, 0)); f = flame('#ff6a14', '#ffe68a', .15, .44, seed=3); h.dynamic('braise', lambda p, a, t: held(f(p, a, t).at(z=.80))); capej(h, cr, '#4a1018', trim=GOLD); return h


def eloise():
    h = H('eloise', 'thrust', w=1.0); sk = '#f8d4b4'; m = metal('#eef2f8', .8); b = '#2f5fd0'
    h.add('head', face(sk, '#3f7ae0', '#c89a3a', 'happy', fem=True), hair('pony', '#f4cc5a'), hat('circlet', '#5a9aff', GOLD), *[slab([(0, 0), (.16, .12), (.24, .28), (.09, .22), (.02, .12)], .03, m, bevel=.01).at(rz=90).at(x=s * .41, y=-.02, z=HC + .10) for s in (-1, 1)])
    plate(h, m, GOLD, 1.0, k=1.05); h.add('torso', tabard(b, emblem('sun', GOLD, .085), w=1.02, wd=.15)); h.add('hips', skirt(cloth(b), .05, -.30, .27, .40, trim=GOLD, folds=9), tassets(m, GOLD, n=6, L=.14, w=1.0))
    g = tube([(0, 0, -.60), (0, 0, 1.22)], [.030, .030], wood('#8a5a30'), seg=9) + blade(.22, [.05, .07, .04, 0], .035, GOLD).at(z=1.22) + ball(.05, .05, .05, GOLD).at(z=1.22); h.mainhand(held(g)); h.joint('etendard', 'hand' + h.main, (0, 0, 0))
    def flagg(p, a, t):
        def s(u, v): w = .07 * math.sin(TAU * p + u * 5.0) * u; return (w, .03 + u * .66, 1.16 - v * (.56 - .10 * u) - .05 * u + (.10 * u * (1 - abs(2 * v - 1)) * 0))
        c = grid(12, 6, s, Mat(b, fur=.15, ol=.8)); q = c.copy(); q.v = q.v + np.array([.02, 0, 0]); q.f = [tuple(reversed(x)) for x in q.f]; e = emblem('sun', GOLD, .15).at(rz=-90).at(x=-.02 + .03 * math.sin(TAU * p + 1.6), y=.34, z=.90); e2 = emblem('sun', GOLD, .15).at(rz=90).at(x=.04 + .03 * math.sin(TAU * p + 1.6), y=.34, z=.90)
        bord = tube([s(i / 10, 0) for i in range(11)] + [s(1, j / 6) for j in range(1, 7)] + [s(1 - i / 10, 1) for i in range(1, 11)], .022, GOLD, seg=6); return held(c + q + e + e2 + bord)
    h.dynamic('etendard', flagg); h.offhand(shield('round', m, GOLD, 'sun', .92, GOLD).at(rx=90)); return h


def ambroise():
    h = H('ambroise', 'heavy', w=1.20, scale=1.05); sk = '#f0c8a4'; m = metal('#f4e6b8', .7); al = glow('#fff0b0')
    h.add('head', face(sk, '#5aa8ff', '#f4efe2', 'angry', glowing=None, blush=False), helm('winged', m, GOLD), hat('halo', '#ffe9a0'))
    plate(h, m, metal('#fffaf0', .6), 1.20, k=1.22); h.add('torso', emblem('cross', al, .10).at(y=-.31, z=.28)); h.add('hips', skirt(cloth('#fff8ea'), .05, -.30, .30, .43, trim=GOLD, folds=9), tassets(m, GOLD, n=6, L=.18, w=1.18))
    st = metal('#dfe6ee', .6); g = tube([(0, 0, -.26), (0, 0, .30)], .040, leather('#4a2c22'), seg=9) + ball(.07, .07, .07, GOLD).at(z=-.30) + slab([(-.30, -.05), (.30, -.05), (.36, .06), (.12, .05), (-.12, .05), (-.36, .06)], .09, GOLD, bevel=.02).at(rz=90).at(z=.32) + blade(1.16, [.13, .145, .15, .14, .10, 0], .055, st).at(z=.34) + slab([(-.022, .05), (.022, .05), (.014, .92), (-.014, .92)], .070, al.w(ol=0)).at(rz=90, z=.34)
    h.mainhand(held(g)); winged(h, lambda: wings('angel', '#ffffff', '#ffd98a', 1.22), .13, .22, .36, 4, 16, (22, 8)); return h


# ------------------------------------------------------------------ NECROMANCIENS
def ossian():
    h = H('ossian', 'smash', w=1.08, scale=1.0); sk = '#a8b8a0'; c = '#4a4658'
    tophat = lathe([(.58, .0), (.57, .03), (.40, .05), (.37, .34), (.39, .50), (.36, .52), (.02, .52)], Mat('#33303e', fur=.3), sy=.96, soft=False).at(z=HC + .20, rx=-6, ry=6) + lathe([(.395, -.05), (.41, 0), (.395, .05)], cloth('#6a3fae'), sy=.96).at(z=HC + .30, rx=-6, ry=6)
    h.add('head', face(sk, '#b07aff', '#3a3440', 'calm', blush=False), hair('long', '#565064').at(z=-HC).at(sc=.97).at(z=HC), tophat)
    h.add('torso', torso(cloth('#d8d2c4'), 1.06), breast(cloth(c), BRONZE, 1.06), belt(DLEATHER, BRONZE, 1.08), scarf('#6a3fae', 1.0), skull(BONE).at(sc=.30).at(x=.22, y=-.28, z=-.02)); h.add('hips', skirt(cloth(c), .05, -.36, .28, .44, trim=Mat('#6a3fae'), folds=8, amp=.03)); legs(h, cloth('#3a3646'), leather('#4a3a34'), trim=BRONZE); h.arms(cloth(c), cloth(c), leather('#5a4636'), .088, cuff=cloth('#6a3fae'))
    sh = metal('#a8b2c0', .4); g = tube([(0, 0, -.34), (0, 0, .78)], .032, wood('#7a5636'), seg=9) + tube([(0, -.11, -.36), (0, .11, -.36)], .030, wood('#7a5636'), seg=8) + tube([(0, 0, .70), (0, 0, .86)], .050, sh, seg=9) + slab([(-.17, .0), (.17, .0), (.18, .22), (.10, .38), (0, .44), (-.10, .38), (-.18, .22)], .045, sh, bevel=.016).at(rz=90).at(z=.84) + slab([(-.014, .02), (.014, .02), (.008, .34), (-.008, .34)], .062, glow('#a070ff').w(ol=0)).at(rz=90).at(z=.84)
    h.mainhand(held(g)); h.add('hips', lathe([(.07, 0), (.085, .08), (.07, .16)], Mat('#c8a0ff', glow=.7, gloss=1), seg=12).at(x=-.30, y=-.16, z=-.16) + lathe([(.02, 0), (.09, .02), (.03, .07)], BRONZE, seg=12).at(x=-.30, y=-.16, z=0)); capej(h, '#3f3b4e', '#1f1c2a', tatter=.09, w=.26, flare=.16); return h


def vespera():
    h = H('vespera', 'book', w=.96, scale=1.03); sk = '#f4dfe4'; c = '#8a1028'; bk = '#33202e'
    g = Geo()
    for s in (-1, 1): g += tuft((s * .16, .10, .50), (s * .40, .14, .74), (s * .50, .10, .98), .17, cloth(c), flat_=.25) + tuft((s * .10, .16, .50), (s * .22, .24, .78), (s * .26, .22, 1.02), .16, cloth(c), flat_=.25)
    h.add('head', face(sk, '#ff3040', '#3a2030', 'calm', fem=True, blush=False), hair('bun' if False else 'swept', '#3a1a2c'), *[tuft((s * .34, .0, HC - .02), (s * .48, .04, HC + .05), (s * .56, .10, HC + .18), .06, skin(sk), flat_=.5) for s in (-1, 1)], hat('circlet', '#ff3040', GOLD), *[slab([(-.03, 0), (.03, 0), (0, .12)], .025, metal('#8a1028', .5)).at(x=x, y=-.40, z=HC + .20) for x in (-.10, .10)])
    h.add('torso', torso(cloth(bk), .96), breast(cloth(c), GOLD, .95), belt(GOLD, None, .97), g, ball(.045, .03, .055, Mat('#ff3040', glow=.5, gloss=1)).at(y=-.285, z=.38))
    h.add('hips', skirt(cloth(bk), .05, -.42, .26, .47, trim=Mat('#a8203a', fur=.3), folds=12, amp=.035), tassets(cloth(c), GOLD, n=6, L=.28, w=.98))
    for s in 'RL': h.add('leg' + s, leg_upper(cloth(bk), .088)); h.add('shin' + s, leg_lower(cloth(bk), leather('#2a1620')))
    h.arms(cloth(c), skin(sk), leather(bk), .074, bracer=leather(bk), cuff=GOLD)
    cu = lathe([(.02, -.16), (.10, -.15), (.03, -.12), (.03, .0), (.12, .06), (.14, .20), (.125, .21)], GOLD, seg=18) + lathe([(.125, 0), (.02, .02)], Mat('#e0102a', glow=.35, gloss=1), seg=16).at(z=.18); h.mainhand(held(cu.at(sc=1.1).at(z=.05)))
    h.joint('sang', 'hand' + h.off, (0, -.05, -.16)); h.dynamic('sang', lambda p, a, t: ball(.10, .10, .10, Mat('#e0102a', glow=.5, gloss=1)).at(z=-.06 + .02 * math.sin(TAU * p)) + sum([ball(.028, .028, .034, Mat('#ff4a5a', glow=.5, gloss=1)).at(x=.17 * math.cos(TAU * (p + i / 3)), y=.17 * math.sin(TAU * (p + i / 3)), z=-.06) for i in range(3)], None))
    capej(h, bk, '#c0182e', trim=None, flare=.34, L=.88, tatter=.10); return h


def ailis():
    h = H('ailis', 'book', w=.92, scale=1.04); sk = '#cfeaf0'; c, c2 = '#8fd0dc', '#4a8aa8'
    h.add('head', face(sk, '#5af0ff', '#7ab0c0', 'sad', fem=True, blush=False), hair('long', '#eafcff'), hat('circlet', '#9ff4ff', metal('#b8d8e0', .6)), *[tuft((s * .30, .20, HC + .25), (s * .56, .44, HC + .38), (s * .74, .62, HC + .18), .11, Mat('#eafcff', fur=.5), flat_=.4) for s in (-1, 1)], *[tuft((s * .20, .34, HC + .10), (s * .40, .64, HC + .10), (s * .50, .82, HC - .18), .12, Mat('#cdf2fa', fur=.5), flat_=.4) for s in (-1, 1)])
    h.add('torso', torso(cloth('#dff4f8'), .92), breast(cloth(c), metal('#b8d8e0', .6), .90), belt(cloth(c2), None, .95), lathe([(.17, -.03), (.28, .0), (.24, .06), (.14, .07)], Mat('#f4feff', fur=.6), sy=.9).at(z=.45), emblem('moon', Mat('#9ff4ff', glow=.6), .06).at(y=-.28, z=.33)); sleeves(h, '#c4eaf2', Mat('#f4feff', fur=.5), skin(sk), .21)
    floating(h, '#dff6fa', c, 12, .24, .60, .6, .15); h.joint('feux', 'torso', (0, 0, .5))
    def wisps(p, a, t):
        q = None
        for i in range(3): b = TAU / 4 + TAU * i / 3 + TAU * p / 3; x, y, z = math.cos(b) * .74, math.sin(b) * .46, .05 + .10 * math.sin(b * 2 + i); q = ball(.065, .065, .065, Mat('#8ff6ff', glow=.9)).at(x=x, y=y, z=z) + tuft((x, y, z), (x - .05, y + .06, z + .12), (x - .02, y + .10, z + .24), .05, Mat('#c8fbff', glow=.8), flat_=.7) + q
        return q
    h.dynamic('feux', wisps); return h


# ------------------------------------------------------------------ LEGENDAIRES
def vaelis():
    h = H('vaelis', 'cast', w=1.04, scale=1.05); sk = '#e0a884'; c = '#8a2430'; sc = Mat('#d84a2a', scale=1, gloss=.45, metal=.2)
    dr = Geo(); drg = Mat('#e85a2a', scale=1, gloss=.4)
    dr += ball(.13, .19, .13, drg) + ball(.11, .13, .10, drg).at(y=-.21, z=.11) + ball(.07, .09, .055, drg).at(y=-.33, z=.09) + ball(.09, .15, .07, Mat('#ffd890', gloss=.2)).at(y=-.04, z=-.06) + tube([(0, .14, 0), (.04, .34, .04), (.12, .46, .16), (.10, .50, .28)], [.07, .05, .03, .006], drg, seg=8)
    for s in (-1, 1): dr += ball(.028, .020, .030, glow('#ffe24a')).at(x=s * .065, y=-.31, z=.155) + tuft((s * .05, -.16, .19), (s * .08, -.06, .27), (s * .09, .04, .30), .025, BONE, flat_=1) + slab([(0, 0), (.16, .20), (.34, .22), (.28, .08), (.32, -.02), (.14, .0)], .018, Mat('#ffae5a', gloss=.3)).at(x=.0).at(rz=40).at(y=.0, z=.07).at(sc=(s, 1, 1)).at(x=s * .09)
    h.add('head', face(sk, '#ff8a2a', '#f0e8e0', 'calm', old=True, blush=False), hair('long', '#f4ece4'), beard('goatee', '#f4ece4'), hat('circlet', '#ff7a2a', GOLD), *[tuft((s * .24, -.20, HC + .28), (s * .40, -.06, HC + .48), (s * .44, .16, HC + .66), .075, Mat('#3a2a2a', gloss=.4), flat_=1) for s in (-1, 1)])
    robe(h, c, GOLD, 1.04); h.add('torso', breast(sc, GOLD, 1.0), belt(GOLD, None, 1.05), ball(.05, .04, .06, Mat('#ffb04a', glow=.6, gloss=1)).at(y=-.31, z=.34)); h.add('hips', tassets(sc, GOLD, n=7, L=.20, w=1.05)); sleeves(h, c, GOLD, skin(sk), .19); h.both('arm', pauldron('layered', sc, GOLD, .98))
    h.add('torso', dr.at(sc=1.05).at(rz=-14).at(x=-.40, y=-.02, z=.66))
    g = tube([(0, 0, -.72), (0, .01, 0), (0, 0, .84)], [.032, .036, .040], wood('#4a2a24'), seg=9) + ball(.14, .14, .14, Mat('#ff8a2a', glow=.8, gloss=1)).at(z=1.08)
    for i in range(4): a = i / 4 * TAU + .4; g += tuft((math.cos(a) * .05, math.sin(a) * .05, .80), (math.cos(a) * .22, math.sin(a) * .22, 1.0), (math.cos(a) * .10, math.sin(a) * .10, 1.26), .05, GOLD, flat_=.8)
    h.mainhand(held(g)); capej(h, c, '#3a0f1a', trim=GOLD, flare=.28, L=.86); return h


def zephyrine():
    h = H('zephyrine', 'cast', w=.92, scale=1.03); sk = '#fbe0e8'; pk = Mat('#ff8ad0', gloss=.3); mt = '#7ae0c0'
    h.add('head', face(sk, '#c05aff', '#d87ab0', 'happy', fem=True), hair('wavy', '#ffb0dc'), petals(('#b46bff', '#ff8ad0', '#ffd0f0'), 9, .36, .26, .26, .085, .12), ball(.06, .05, .07, Mat('#fff0a0', glow=.7, gloss=1)).at(y=-.42, z=HC + .25), *[tuft((s * .36, .0, HC - .02), (s * .56, .05, HC + .08), (s * .70, .14, HC + .24), .065, skin(sk), flat_=.5) for s in (-1, 1)])
    h.add('torso', torso(cloth('#c88af0'), .92), breast(cloth('#9a5ae0'), GOLD, .90), belt(GOLD, None, .94), lathe([(.16, -.03), (.27, .0), (.24, .05), (.14, .06)], pk, sy=.9).at(z=.45))
    h.add('hips', skirt(cloth('#ffc8ec'), .05, -.34, .25, .42, trim=GOLD, folds=12, amp=.04))
    for i in range(8): a = i / 8 * TAU; h.add('hips', tuft((math.sin(a) * .22, -math.cos(a) * .20, .06), (math.sin(a) * .40, -math.cos(a) * .37, -.02), (math.sin(a) * .46, -math.cos(a) * .44, -.26), .15, Mat('#b46bff' if i % 2 else '#ff8ad0', gloss=.3), flat_=.30))
    for s in 'RL': h.add('leg' + s, leg_upper(cloth('#f0d8ff'), .084)); h.add('shin' + s, leg_lower(cloth('#f0d8ff'), cloth('#9a5ae0'), trim=GOLD, r=.076))
    h.arms(skin(sk), cloth('#e0b8ff'), skin(sk), .068, cuff=GOLD); h.both('arm', ball(.12, .12, .10, pk).at(z=.0))
    g = tube([(0, 0, -.62), (0, .02, 0), (0, 0, .80)], [.022, .026, .028], GOLD, seg=8) + slab(star(5, .24, .10), .07, Mat('#fff0a0', glow=.6, gloss=1), bevel=.02).at(rz=90).at(z=1.0) + ring(.29, .020, GOLD).at(ry=90).at(z=1.0)
    for s in (-1, 1): g += tuft((0, s * .05, .74), (0, s * .20, .72), (0, s * .30, .84), .07, Mat(mt, gloss=.3), flat_=.3)
    h.mainhand(held(g))
    def fw():
        m1, m2 = Mat('#e6c8ff', glow=.35, gloss=1), Mat('#a8f4e6', glow=.35, gloss=1); q = None
        for P, mm in (([(0, 0), (.22, .34), (.58, .66), (.92, .70), (.98, .46), (.74, .18), (.36, .0)], m1), ([(0, .02), (.34, -.04), (.70, -.16), (.76, -.38), (.52, -.50), (.22, -.30)], m2)): q = slab(P, .018, mm, bevel=.006) + tube([(0, -.015, 0)] + [(x * .97, -.015, z * .97) for x, z in P[1:]] + [(0, -.015, 0)], .018, GOLD, seg=6) + q
        return q
    winged(h, fw, .08, .20, .30, 2, 20, (24, 12)); return h


def umbriel():
    h = H('umbriel', 'heavy', w=1.14, scale=1.08); m = metal('#4a4284', .6); v = glow('#b06aff'); st = Mat('#fff0c0', glow=.9)
    hm = ball(.43, .405, .425, m, nu=26, nv=16).at(z=HC) + ball(.335, .16, .30, flat('#120a26')).at(y=-.27, z=HC - .03)
    for s in (-1, 1): hm += ball(.085, .04, .060, glow('#ffd86a')).at(rx=0, ry=s * 18).at(x=s * .145, y=-.415, z=HC + .01) + tuft((s * .30, .0, HC + .24), (s * .52, .02, HC + .48), (s * .34, .02, HC + .86), .095, m, flat_=.8) + tuft((s * .40, .02, HC - .05), (s * .58, .06, HC - .06), (s * .66, .08, HC + .16), .06, m, flat_=.8)
    hm += ring(.27, .030, metal('#8a6ad8', .6)).at(rx=90).at(y=.10, z=HC + .62) + ball(.20, .07, .20, flat('#0c0618')).at(y=.10, z=HC + .62) + ring(.20, .018, v).at(rx=90).at(y=.06, z=HC + .62)
    h.add('head', hm); plate(h, m, metal('#8a6ad8', .6), 1.14, k=1.20, pa='spike'); h.add('torso', ball(.085, .05, .085, flat('#0c0618')).at(y=-.31, z=.28), ring(.09, .020, v).at(rx=90).at(y=-.325, z=.28))
    h.add('hips', skirt(cloth('#241c44'), .05, -.34, .29, .44, trim=metal('#8a6ad8', .6), folds=9), tassets(m, metal('#8a6ad8', .6), n=6, L=.18, w=1.14))
    b = metal('#2a2448', .8); g = tube([(0, 0, -.28), (0, 0, .26)], .040, leather('#1a1428'), seg=9) + slab(star(4, .09, .045), .06, st).at(rz=90).at(z=-.32) + slab([(-.26, .10), (-.34, -.04), (-.12, .0), (.12, .0), (.34, -.04), (.26, .10)], .08, metal('#8a6ad8', .6), bevel=.02).at(rz=90).at(z=.28) + blade(1.14, [.12, .10, .15, .11, .13, 0], .050, b, curve=.05).at(z=.32) + slab([(-.026, .05), (.026, .05), (.014, .95), (-.014, .95)], .066, v.w(ol=0)).at(rz=90, z=.32)
    h.mainhand(held(g)); h.joint('etoiles', 'torso', (0, 0, .30))
    def stars(p, a, t):
        q = None
        for i in range(5): b_ = TAU / 4 + TAU * i / 5 + TAU * p / 5; q = slab(star(4, .075 + .02 * (i % 2), .026), .03, st if i % 2 else v).at(rz=-F * .5).at(x=math.cos(b_) * .86, y=math.sin(b_) * .50, z=.20 + .24 * math.sin(b_ + 1)) + q
        return q
    h.dynamic('etoiles', stars); capej(h, '#2a2250', '#6a3ae0', flare=.34, L=.90, tatter=.12); return h
