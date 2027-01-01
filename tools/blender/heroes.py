"""Les 33 héros. Chaque fonction construit un Human complet ; HEROES donne l'ordre et la silhouette d'animation."""
from parts import *
from anim import Human

F = 48  # orientation 3/4 vers la droite


def H(name, style, **k):
    if style == 'cast': k.setdefault('main', 'L')  # bâton dans la main éloignée : le visage reste dégagé
    h = Human(name, face=k.pop('face', F), **k); h.style = style; return h


def legs(h, pants, boots, trim=None, plate=None, r=.100, big=1.0):
    for s in 'RL':
        h.add('leg' + s, leg_upper(pants, r)); h.add('shin' + s, leg_lower(pants, boots, trim=trim, plate=plate, r=r * .88, big=big))


def capej(h, *a, **k): h.joint('cape', 'torso', (0, 0, 0)); h.dynamic('cape', cape(*a, **k))


def strap(g, **k): return g.at(**k)


def bowset(h, style, c=None, gem=None, arrowc=None):
    g, Hh = bow(style, c, gem=gem); h.offhand(g.at(rx=90)); fn = bowstring(Hh, arrowc=arrowc); h.joint('string', 'hand' + h.off, (0, 0, 0)); h.j['string']['o'].rotation_euler = (0, 0, 0)
    def f2(p, a, t): f2_g = fn(p, a, t); return f2_g.at(rx=90)
    h.dynamic('string', f2); h.bowfn = fn; return fn


def quiver(h, c=LEATHER, fl='#e8e2d2'):
    g = lathe([(.085, -.22), (.10, -.20), (.11, .22), (.095, .23)], c, seg=14) + ring(.108, .018, GOLD).at(z=.18) + ring(.10, .018, GOLD).at(z=-.14)
    for i in range(5): a = i * 1.3; g += tube([(math.cos(a) * .045, math.sin(a) * .045, .18), (math.cos(a) * .06, math.sin(a) * .06, .38)], .012, wood('#c79a5b'), seg=5, n=2) + slab([(-.035, -.06), (.035, -.06), (.035, .06), (-.035, .06)], .015, Mat(fl)).at(x=math.cos(a) * .06, y=math.sin(a) * .06, z=.37, rz=a * 57)
    h.add('torso', g.at(x=-.10, y=.30, z=.30, ry=-24))


# ------------------------------------------------------------------ GUERRIERS
def brunhart():
    h = H('brunhart', 'smash', w=1.16); sk = '#e8ac7e'
    h.add('head', face(sk, '#4f8fd0', '#9c3f16', 'angry', scar=True), hair('wavy', '#c2521c'), beard('long', '#c2521c'), hat('bearhead', '#7a5636'))
    h.add('torso', torso(skin(sk), 1.16), furcollar('#8a6540', 1.16), belt(DLEATHER, IRON, 1.16), tube([(-.26, -.16, .42), (0, -.285, .26), (.24, -.19, .08)], .034, LEATHER, flat_=.5), ball(.055, .03, .055, IRON).at(x=0, y=-.30, z=.26))
    h.add('hips', skirt(furm('#8a6540'), .05, -.20, .29, .34, folds=13, amp=.03)); legs(h, leather('#5d4030'), furm('#6b4a30'), trim=furm('#a5855c'))
    h.arms(skin(sk), skin(sk), skin(sk), .102, bracer=LEATHER, cuff=furm('#a5855c')); h.both('arm', pauldron('fur', LEATHER, IRON))
    h.mainhand(axe(1.0, metal('#aeb9c9', .5), True, 1.05, trim=IRON)); return h


def ragna():
    h = H('ragna', 'dual', w=1.0); sk = '#f3c39c'
    h.add('head', face(sk, '#39a06a', '#7d2014', 'angry', fem=True, paint='#3a6ad8'), hair('braids', '#a82c1c'), hat('circlet', '#d8453a', IRON))
    h.add('torso', torso(leather('#6b3328')), breast(leather('#8a4630'), IRON), belt(DLEATHER, IRON), furcollar('#d9cbb0', .95))
    h.add('hips', tassets(leather('#7a3a2a'), n=7, L=.17)); legs(h, leather('#43302c'), leather('#5a3526'), trim=furm('#d9cbb0'))
    h.arms(skin(sk), skin(sk), leather('#5a3526'), .084, bracer=IRON); h.both('arm', pauldron('spike', IRON, BRONZE, .9))
    a = axe(.56, metal('#c2ccd8', .5), False, .88, trim=BRONZE); h.mainhand(a); h.offhand(a); return h


def koru():
    """Champion du volcan : plates d'obsidienne cerclées d'or, auréole de rayons solaires, masse de lave."""
    h = H('koru', 'smash', w=1.18, scale=1.02); sk = '#8f5836'; m = metal('#3d3858', .7); lava = glow('#ff8a2a')
    rays = slab(star(15, .74, .50), .05, GOLD, bevel=.012).at(y=.20, z=HC + .12) + slab(star(15, .60, .43), .055, lava).at(y=.185, z=HC + .12)
    h.add('head', face(sk, '#ffb52e', '#1b1214', 'calm', blush=False), hair('braids', '#2a1a1c'), hat('circlet', '#ff7a1a', GOLD), rays)
    plate(h, m, GOLD, 1.18, k=1.2); h.add('torso', emblem('sun', lava, .11).at(y=-.30, z=.30)); h.add('hips', skirt(cloth('#1f8f8a'), .05, -.25, .29, .41, trim=GOLD, folds=9), tassets(m, GOLD, n=6, L=.17, w=1.14))
    head = ball(.19, .19, .20, metal('#4a3a4a', .6)) + Geo()
    for a in range(6): q = math.radians(a * 60); head += slab([(-.05, 0), (.05, 0), (0, .13)], .05, GOLD).at(rx=90).at(z=.17).at(ry=math.degrees(q))
    head += ring(.175, .022, lava).at(rx=90) + ring(.175, .022, lava)
    h.mainhand(held(tube([(0, 0, -.25), (0, 0, .62)], .036, LEATHER, seg=8) + ball(.055, .055, .055, GOLD).at(z=-.26) + head.at(z=.78) + ring(.06, .02, GOLD).at(z=.58))); capej(h, '#d8622a', '#7a2414', trim=GOLD); return h


# ------------------------------------------------------------------ ARCHERS
def elwyn():
    h = H('elwyn', 'bow'); sk = '#f6cfa6'
    h.add('head', face(sk, '#49b05a', '#b98a3c', 'calm'), hair('long', '#e9c765'), hat('hood', '#2f7d3a', GOLD))
    for s in (-1, 1): h.add('head', tuft((s * .40, .02, HC - .02), (s * .54, .06, HC + .04), (s * .68, .14, HC + .16), .06, skin(sk), flat_=.5))
    h.add('torso', torso(cloth('#3f8f48')), breast(leather('#8a5a30'), GOLD), belt(LEATHER, GOLD), emblem('leaf', GOLD, .07).at(y=-.28, z=.34)); quiver(h)
    h.add('hips', skirt(cloth('#3f8f48'), .05, -.20, .27, .35, trim=GOLD, folds=8)); legs(h, cloth('#c9b48a'), LEATHER, trim=leather('#a87440'))
    h.arms(cloth('#e9dfc4'), cloth('#e9dfc4'), LEATHER, .078, bracer=leather('#8a5a30')); h.both('arm', pauldron('round', leather('#5fa24e'), GOLD, .82)); bowset(h, 'elven'); capej(h, '#256b35', '#184a28', trim=GOLD); return h


def maelys():
    h = H('maelys', 'bow'); sk = '#fbe0cf'
    h.add('head', face(sk, '#3fb4e8', '#a9c6dd', 'calm', fem=True), hair('pony', '#dceaf7'), hat('circlet', '#6fd8ff', STEEL))
    h.add('torso', torso(cloth('#4a86c5')), breast(metal('#cfe3f5', .6), STEEL), belt(leather('#35507c'), STEEL), furcollar('#f4f8ff', 1.0)); quiver(h, leather('#35507c'), '#bfeaff')
    h.add('hips', skirt(cloth('#4a86c5'), .05, -.22, .27, .37, trim=furm('#f4f8ff'), folds=8)); legs(h, cloth('#e6eefa'), leather('#3d5e92'), trim=furm('#f4f8ff'))
    h.arms(cloth('#dfeaf8'), cloth('#dfeaf8'), leather('#3d5e92'), .075, cuff=furm('#f4f8ff')); bowset(h, 'ice', metal('#a9d4f2', .6), '#6fe0ff', Mat('#8fe8ff', glow=.7)); capej(h, '#7fb4e6', '#3d6fae', trim=furm('#f4f8ff')); return h


def gaspard():
    h = H('gaspard', 'crossbow', w=1.1); sk = '#e9b58c'
    h.add('head', face(sk, '#6b5a3a', '#5a3a22', 'angry', old=True), hair('short', '#6b4528'), beard('mustache', '#6b4528'), helm('kettle', STEEL, BRONZE))
    h.add('torso', torso(cloth('#9a3434'), 1.1), breast(leather('#7b4a2a'), BRONZE, 1.1), belt(DLEATHER, BRONZE, 1.1), tube([(.24, -.14, .42), (0, -.30, .27), (-.24, -.17, .10)], .030, DLEATHER, flat_=.5))
    for i in range(3): h.add('torso', rbox(.075, .06, .10, LEATHER, .02).at(x=-.20 + .0 * i, y=-.23 + .0, z=.02) if i == 0 else rbox(.07, .06, .09, LEATHER, .02).at(x=.10 + .09 * (i - 1), y=-.25 + .05 * (i - 1), z=.02))
    h.add('hips', tassets(cloth('#9a3434'), n=6, L=.18, w=1.1)); legs(h, cloth('#5d5a66'), DLEATHER, trim=BRONZE, plate=STEEL)
    h.arms(cloth('#c9b694'), cloth('#c9b694'), LEATHER, .090, bracer=STEEL); h.both('arm', pauldron('layered', STEEL, BRONZE, .95)); h.mainhand(crossbow().at(rx=90)); return h


def pyra():
    h = H('pyra', 'bow'); sk = '#d99a68'
    h.add('head', face(sk, '#ff8a1f', '#4a1410', 'angry', fem=True), hair('spiky', '#e8451c'), hat('feather', '#8a1f1a', '#ffb52e'))
    h.add('torso', torso(cloth('#3a2030')), breast(leather('#b8352a'), GOLD), belt(DLEATHER, GOLD), scarf('#ffb52e')); quiver(h, leather('#7a2320'), '#ff9a3c')
    h.add('hips', tassets(leather('#b8352a'), n=6, L=.18)); legs(h, cloth('#3a2030'), leather('#7a2320'), trim=GOLD)
    h.arms(skin(sk), skin(sk), leather('#7a2320'), .078, bracer=GOLD); h.both('arm', pauldron('round', leather('#b8352a'), GOLD, .84)); bowset(h, 'fire', wood('#6b1f1a'), '#ffb52e', Mat('#ff9a2e', glow=.8)); return h


# ------------------------------------------------------------------ MAGES
def robe(h, c, trim, w=1.0, r1=.42, belly=0):
    h.add('hips', skirt(cloth(c), .06, -.41, .27 * w, r1 * w, trim=trim)); h.add('torso', torso(cloth(c), w, belly))
    for s in 'RL': h.add('shin' + s, leg_lower(cloth(c), LEATHER)); h.add('leg' + s, leg_upper(cloth(c), .09))


def sleeves(h, c, trim, glove, r1=.16):
    for s in 'RL': h.add('arm' + s, arm_upper(cloth(c), .088)); h.add('fore' + s, sleeve(cloth(c), trim, r1=r1)); h.add('fore' + s, fist(glove, .076))


def ignis():
    h = H('ignis', 'cast'); sk = '#eab38a'
    h.add('head', face(sk, '#ff7a1a', '#f3f0ea', 'angry', old=True), hair('long', '#f3f0ea'), beard('long', '#f6f3ee'), hat('wizard', '#c2301e', '#ffb52e')); robe(h, '#c2301e', GOLD)
    h.add('torso', belt(LEATHER, GOLD), tabard('#ffb52e', emblem('flame', Mat('#c2301e'), .075), wd=.09, z1=-.36), lathe([(.17, -.03), (.30, .0), (.27, .06), (.15, .07)], cloth('#8a1c16'), sy=.9).at(z=.43)); sleeves(h, '#c2301e', GOLD, skin(sk))
    h.mainhand(staff('orb', '#ff8a2b')); h.joint('fl', 'hand' + h.main, (0, -1.02, 0))
    f = flame('#ff6a14', '#ffe27a', .13, .34); h.dynamic('fl', lambda p, a, t: f(p, a, t).at(rx=90)); return h


def nivea():
    h = H('nivea', 'cast'); sk = '#f7e0dc'
    h.add('head', face(sk, '#38a8f0', '#9fc0e8', 'calm', fem=True), hair('long', '#a9d8f8'), hat('crown', '#888888', metal('#bfe6ff', .7))); robe(h, '#3f79cf', STEEL)
    h.add('torso', belt(metal('#cfe3f5'), STEEL), breast(metal('#dff1ff', .6), STEEL, .93), furcollar('#ffffff', .98)); sleeves(h, '#6aa6ea', furm('#ffffff'), skin(sk)); h.mainhand(staff('crystal', '#7fe4ff', wood('#4a6a9c'), STEEL)); capej(h, '#a9dcff', '#4a86d0', trim=furm('#fff'), flare=.26); return h


def voltar():
    h = H('voltar', 'cast'); sk = '#dfae8c'
    h.add('head', face(sk, '#ffd23a', '#2b2350', 'angry'), hair('spiky', '#f5d64a'), beard('goatee', '#f5d64a'), hat('circlet', '#7fd4ff', GOLD)); robe(h, '#4a2f96', GOLD)
    h.add('torso', belt(LEATHER, GOLD), tabard('#2d1c66', emblem('bolt', glow('#ffe14a'), .085), wd=.12, z1=-.36)); h.both('arm', pauldron('spike', metal('#6a55c8', .5), GOLD, .9)); sleeves(h, '#4a2f96', GOLD, skin(sk)); h.mainhand(staff('bolt', '#ffe14a', wood('#3a2a5a'))); capej(h, '#6a45c0', '#2b1c5a', trim=GOLD); return h


def mirabel():
    h = H('mirabel', 'book'); sk = '#f4cdb0'
    h.add('head', face(sk, '#b05af0', '#5a2a6e', 'happy', fem=True), hair('wavy', '#8a3fb0'), hat('witch', '#4a2a70', '#e0529a')); robe(h, '#6a3a9a', metal('#e0529a', .2))
    h.add('torso', belt(LEATHER, GOLD), breast(cloth('#3d2258'), GOLD, .92), emblem('moon', GOLD, .06).at(y=-.28, z=.33)); sleeves(h, '#6a3a9a', metal('#e0529a', .2), skin(sk)); h.offhand(book('#8a2f5a', '#e08bff').at(rx=90).at(z=-.10)); return h


# ------------------------------------------------------------------ CHEVALIERS
def plate(h, m, trim, w=1.0, boots=None, k=1.0, pa='layered'):
    h.add('torso', torso(m, w), breast(m, trim, w), belt(LEATHER, trim, w)); h.arms(m, m, m, .090 * (1 + (w - 1) * .5), bracer=m, cuff=trim); h.both('arm', pauldron(pa, m, trim, k)); legs(h, m, boots or m, trim=trim, plate=m, r=.104)


def aldric():
    h = H('aldric', 'shield'); h.add('head', face('#f2c298', '#3f7fd0', '#6b4226', 'calm'), helm('knight', STEEL, GOLD, '#2f62c8')); plate(h, STEEL, GOLD); h.add('torso', tabard('#2f62c8', emblem('cross', GOLD, .07), z1=-.26)); h.add('hips', tassets(STEEL, n=6, L=.16))
    h.mainhand(sword(.90, .07, gem='#3f8cff')); h.offhand(shield('kite', '#2f62c8', GOLD, 'cross').at(rx=90)); capej(h, '#2f62c8', '#1d3d80', trim=GOLD); return h


def isaure():
    h = H('isaure', 'slash', w=.95); m = metal('#f0c3b4', .6); h.add('head', face('#fbd9bd', '#3fa08a', '#c99a3c', 'calm', fem=True), hair('pony', '#f0cf6a'), hat('circlet', '#e0526a', GOLD)); plate(h, m, GOLD, .95, k=.9)
    h.add('hips', skirt(cloth('#b0324a'), .05, -.24, .26, .38, trim=GOLD, folds=8)); h.add('torso', emblem('star', GOLD, .06).at(y=-.27, z=.34)); h.mainhand(sword(1.0, .045, metal('#eef3fa', .8), GOLD, LEATHER, '#e0526a', gw=.14)); capej(h, '#c23a54', '#7a2036', trim=GOLD); return h


def godefroy():
    h = H('godefroy', 'shield', w=1.18); m = metal('#9aa6ba', .4); h.add('head', helm('great', m, BRONZE, '#b0342a')); plate(h, m, BRONZE, 1.18, k=1.12); h.add('torso', tabard('#9a2f28', emblem('sun', GOLD, .07), w=1.18, z1=-.28)); h.add('hips', tassets(m, n=7, L=.19, w=1.15))
    h.mainhand(mace(.60, m, BRONZE)); h.offhand(shield('tower', '#9a2f28', m, 'sun', 1.08).at(rx=90)); return h


def kenji():
    h = H('kenji', 'smash', w=1.02); m = Mat('#a8262c', gloss=.5); d = Mat('#2b2638', gloss=.4); h.add('head', face('#f0c49a', '#3a2a22', '#1d1620', 'angry'), beard('goatee', '#1d1620'), helm('kabuto', m, GOLD)); h.add('torso', torso(cloth('#2b2638')), breast(m, GOLD), belt(cloth('#e8dfc8'), None))
    for z in (.16, .24, .32): h.add('torso', lathe([(.295, -.012), (.312, 0), (.295, .012)], GOLD, sy=.84).at(z=z))
    h.add('hips', tassets(m, n=7, L=.22), tassets(d, n=7, L=.12)); legs(h, cloth('#3a3550'), d, trim=GOLD, plate=m, r=.112); h.arms(cloth('#3a3550'), cloth('#3a3550'), d, .088, bracer=m)
    for k in (0, 1, 2): h.both('arm', rbox(.22, .27, .085, m, .03).at(x=.06 + .02 * k, z=.02 - .085 * k, ry=18 + 6 * k) + rbox(.225, .275, .018, GOLD, .008).at(x=.075 + .02 * k, z=-.025 - .085 * k, ry=18 + 6 * k))
    h.mainhand(katana(1.08)); return h


# ------------------------------------------------------------------ ASSASSINS
def ombre():
    h = H('ombre', 'dual', w=.95); h.add('head', face('#e6b892', '#b05af0', '#1d1620', 'angry'), hat('hood', '#2b2440', leather('#5a3f8a')), hat('mask', '#3a2c5c')); h.add('torso', torso(leather('#2e2744')), breast(leather('#3d3458'), metal('#8a7ab8'), .95), belt(DLEATHER, metal('#8a7ab8')), scarf('#7a3fc0'))
    h.add('hips', tassets(leather('#2e2744'), n=6, L=.20)); legs(h, cloth('#26203a'), leather('#3d3458'), trim=metal('#8a7ab8')); h.arms(cloth('#2e2744'), cloth('#2e2744'), DLEATHER, .078, bracer=leather('#5a3f8a')); h.both('arm', pauldron('round', leather('#3d3458'), metal('#8a7ab8'), .8))
    d = dagger(.52, metal('#c8d0e4', .7), poison='#b46bff'); h.mainhand(d); h.offhand(d); capej(h, '#7a3fc0', '#3d2068', w=.14, flare=.10, L=.72, tatter=.10, wind=1.3); return h


def vipere():
    h = H('vipere', 'dual', w=.93); h.add('head', face('#cfa27a', '#8fe03a', '#1b3a24', 'angry', fem=True), hair('bob', '#1f4a34'), hat('mask', '#3f8a3a')); s = scales('#4f9a3c'); h.add('torso', torso(s), breast(leather('#2c4a30'), GOLD, .93), belt(DLEATHER, GOLD))
    h.add('hips', tassets(s, n=7, L=.17)); legs(h, leather('#2c4a30'), leather('#24382a'), trim=GOLD); h.arms(skin('#cfa27a'), skin('#cfa27a'), leather('#2c4a30'), .074, bracer=s); h.both('arm', pauldron('spike', s, GOLD, .78)); d = dagger(.50, metal('#bfe0a8', .6), c='#24382a', poison='#9dff3a'); h.mainhand(d); h.offhand(d); return h


def kage():
    h = H('kage', 'throw', w=.95); c = '#26324a'; h.add('head', face('#f0c49a', '#d83a3a', '#1d1620', 'angry'), hat('hood', c, cloth('#33456a')), hat('mask', c), lathe([(.43, -.04), (.455, 0), (.43, .04)], cloth('#c22f2f'), sy=.96).at(z=HC + .14), slab([(-.11, -.045), (.11, -.045), (.11, .045), (-.11, .045)], .03, STEEL).at(y=-.455, z=HC + .145))
    h.add('torso', torso(cloth(c)), belt(cloth('#c22f2f'), None), tube([(-.22, -.16, .46), (.02, -.27, .24), (.14, -.24, .08)], .026, cloth('#33456a'), flat_=.5), tube([(.22, -.16, .46), (-.02, -.275, .24), (-.14, -.24, .08)], .026, cloth('#33456a'), flat_=.5)); legs(h, cloth(c), cloth('#33456a'), trim=cloth('#c22f2f')); h.add('hips', skirt(cloth(c), .05, -.14, .27, .32))
    h.arms(cloth(c), cloth(c), cloth('#33456a'), .078, bracer=STEEL); h.both('arm', pauldron('round', STEEL, cloth('#c22f2f'), .75)); h.joint('weap', 'hand' + h.main, (0, 0, 0)); h.add('weap', shuriken()); h.add('torso', katana(.78).at(rx=-90).at(ry=38, x=.24, y=.28, z=.52, rx=180)); capej(h, '#c22f2f', '#7a1c1c', w=.10, flare=.08, L=.66, wind=1.5, tatter=.08); return h


# ------------------------------------------------------------------ INVOCATEURS
def sylvan():
    h = H('sylvan', 'cast'); h.add('head', face('#d8a67a', '#7ac03a', '#5a4a2a', 'calm', old=True), hair('long', '#8a7448'), beard('huge', '#9a8454'), hat('antlers')); robe(h, '#4f7a3a', Mat('#8ac04a', fur=.5)); h.add('torso', belt(wood(), None), furcollar('#8a7a4a', 1.05))
    for i in range(8): a = math.radians(-80 + i * 23); h.add('torso', tuft((math.sin(a) * .26, -math.cos(a) * .24, .44), (math.sin(a) * .36, -math.cos(a) * .34, .40), (math.sin(a) * .36, -math.cos(a) * .36, .26), .07, Mat('#7ab83e' if i % 2 else '#5a962e', gloss=.2), flat_=.3))
    sleeves(h, '#5d4a30', Mat('#8ac04a', fur=.5), skin('#d8a67a')); h.mainhand(staff('branch', '#b6ff5a')); return h


def zahra():
    h = H('zahra', 'book', w=.95); h.add('head', face('#f4cfb0', '#ff7a5a', '#c2472a', 'calm', fem=True), hair('long', '#f4f0ea'), hat('foxmask', '#e0532a').at(z=-HC).at(sc=.62, rx=-14, rz=-62, x=-.20, y=-.02, z=HC + .22)); robe(h, '#f4ece0', Mat('#e0532a'), .95); h.add('torso', belt(cloth('#e0532a'), None, z=.10), tabard('#e0532a', None, wd=.10, z1=-.36, z0=.06), lathe([(.16, -.03), (.25, .0), (.15, .07)], cloth('#e0532a'), sy=.9).at(z=.43)); sleeves(h, '#f4ece0', Mat('#e0532a'), skin('#f4cfb0'), .21)
    for s in (-1, 1):
        h.add('head', tuft((s * .24, .06, HC + .30), (s * .32, .04, HC + .48), (s * .26, .04, HC + .66), .12, Mat('#f4f0ea', fur=.5), flat_=.5));
    h.offhand(orb('#6fd8ff', .11).at(z=-.14)); h.joint('tail', 'hips', (0, .22, 0))
    def tail(p, a, t):
        g = None
        for i in range(3): x = (i - 1) * .30; w = .06 * math.sin(TAU * p + i); g = tube([(0, 0, 0), (x * .6, .30, .02 + .06 * i), (x * 1.3 + w, .46, .34), (x * 1.6 + w * 1.6, .40, .66)], [.06, .13, .15, .01], Mat('#fbf6ee', fur=.7, grad=('#fbf6ee', '#ff8a4a')), seg=9) + g
        return g
    h.dynamic('tail', tail); return h


def gromm():
    h = H('gromm', 'smash', w=1.30, legk=.72); h.add('head', face('#e0a078', '#6a8ab0', '#8a8f9a', 'angry', old=True), beard('huge', '#a9afba'), helm('viking', BRONZE, GOLD)); h.add('head', *[tube([(s * .40, -.02, HC + .16), (s * .62, -.04, HC + .22), (s * .66, -.04, HC + .46)], [.085, .065, .006], BONE) for s in (-1, 1)])
    plate(h, metal('#8a7a6a', .3), GOLD, 1.30, DLEATHER, 1.10, 'round'); h.add('torso', ball(.07, .04, .07, glow('#4fe0ff')).at(y=-.34, z=.30), ring(.085, .02, GOLD).at(rx=90).at(y=-.345, z=.30)); h.add('hips', tassets(leather('#7a4a28'), n=7, L=.16, w=1.25)); h.mainhand(hammer(.80, metal('#8c97a8', .3), GOLD, 1.18, '#4fe0ff')); return h


# ------------------------------------------------------------------ GUÉRISSEURS / SOUTIEN
def celeste():
    h = H('celeste', 'cast'); h.add('head', face('#fbdcc4', '#4f9ae0', '#c9a45a', 'happy', fem=True), hair('long', '#f6dc8a'), hat('halo'), hat('circlet', '#ffe58a', GOLD)); robe(h, '#fbf6ea', GOLD); h.add('torso', belt(GOLD, None), tabard('#6fb4e8', emblem('sun', GOLD, .075), wd=.10, z1=-.36)); sleeves(h, '#fbf6ea', GOLD, skin('#fbdcc4'), .19); h.mainhand(staff('halo', '#fff0a8', metal('#e8dcc0', .4))); capej(h, '#ffffff', '#a8cdf0', trim=GOLD); return h


def anselme():
    h = H('anselme', 'book', w=1.12); h.add('head', face('#eab890', '#6b4a2a', '#6b4528', 'happy'), hair('tonsure', '#7a5030'), beard('full', '#7a5030')); robe(h, '#8a5f38', wood('#5a3a20'), 1.12, belly=.05); h.add('torso', belt(Mat('#e6d3a4', fur=.5), None, 1.12, belly=.05), lathe([(.18, -.04), (.33, .0), (.28, .09), (.15, .10)], cloth('#7a5230'), sy=.9).at(z=.42), tube([(.06, -.32, .05), (.08, -.35, -.10), (.07, -.36, -.28)], .024, Mat('#e6d3a4', fur=.5)), slab(sc2(CROSS, .06, .09), .03, GOLD).at(y=-.33, z=.27)); sleeves(h, '#8a5f38', None, skin('#eab890')); h.offhand(book('#2f6a8a', '#7fe08a').at(rx=90).at(z=-.10)); return h


def fauvel():
    h = H('fauvel', 'lute'); h.add('head', face('#f4cca4', '#3fa08a', '#8a3f1e', 'happy'), hair('bob', '#b5542a'), beard('goatee', '#b5542a'), hat('beret', '#2f8a7a', '#ffcf3a')); h.add('torso', torso(cloth('#2f8a7a')), breast(cloth('#e0b23a'), GOLD, .93), belt(LEATHER, GOLD), lathe([(.16, -.02), (.28, .0), (.25, .05), (.14, .06)], cloth('#f6f0e2'), sy=.9).at(z=.44)); h.add('hips', skirt(cloth('#2f8a7a'), .05, -.18, .27, .34, trim=GOLD, folds=10)); legs(h, cloth('#8a3f5a'), LEATHER, trim=GOLD)
    h.arms(cloth('#e0b23a'), cloth('#2f8a7a'), skin('#f4cca4'), .084, cuff=cloth('#f6f0e2')); h.add('torso', lute().at(ry=-62, x=-.06, y=-.36, z=.18, rx=0, sc=.98)); capej(h, '#8a3f5a', '#5a2438', w=.24, flare=.12, L=.60, trim=GOLD); return h


# ------------------------------------------------------------------ PALADINS
def auguste():
    h = H('auguste', 'smash', w=1.14); m = metal('#f4c24a', .6); h.add('head', face('#f0c098', '#4f7fc0', '#e6dcc4', 'calm', old=True), beard('full', '#efe6d0'), helm('knight', m, metal('#fff3cf', .6), '#ffffff')); plate(h, m, metal('#fff3cf', .6), 1.14, k=1.12); h.add('torso', tabard('#fbf6ea', emblem('sun', GOLD, .08), w=1.14, z1=-.30)); h.add('hips', tassets(m, n=6, L=.18, w=1.12)); h.mainhand(hammer(.92, metal('#e8edf5', .5), GOLD, 1.12, '#ffe58a')); capej(h, '#fbf6ea', '#c9a45a', trim=GOLD); return h


def seraphine():
    h = H('seraphine', 'slash', w=.95); m = metal('#f4f6fb', .7); h.add('head', face('#fbdcc4', '#e0a82a', '#b98a3c', 'calm', fem=True), hair('long', '#fff2c4'), hat('halo'), helm('winged', m, GOLD).at(sc=.99)); plate(h, m, GOLD, .95, k=.88); h.add('hips', skirt(cloth('#ffffff'), .05, -.30, .26, .40, trim=GOLD, folds=8)); h.mainhand(sword(1.0, .06, metal('#fff3cf', .8), GOLD, LEATHER, '#ffe58a', '#fff0a8'))
    for s, k in (('L', 1), ('R', -1)): h.joint('wing' + s, 'torso', (k * .10, .20, .34)); h.add('wing' + s, wings('angel', k=.95) if k > 0 else wings('angel', k=.95).mirx())
    def ex(r, o, p, a, t): f = math.sin(TAU * p) * (18 if a in ('special', 'victory', 'walk') else 8); o['wingL'] = (0, -f - 4, 14); o['wingR'] = (0, f + 4, -14)
    h.extra = ex; return h


# ------------------------------------------------------------------ NÉCROMANCIENS
def mortis():
    h = H('mortis', 'cast'); h.add('head', skull(Mat('#2a2236')), hat('hood', '#2b2638', leather('#4a6a4a')), hat('skullmask', '#000', '#7dff6a')); robe(h, '#2b2638', Mat('#4f9a4a', glow=.25)); h.add('torso', belt(BONE, None), furcollar('#3d3650', 1.0)); [h.add('torso', tube([(-.17, -.20, .36 - i * .075), (0, -.285, .33 - i * .075), (.17, -.20, .36 - i * .075)], .020, BONE)) for i in range(3)]; sleeves(h, '#2b2638', Mat('#4f9a4a', glow=.25), BONE); h.both('arm', pauldron('spike', BONE, DARKIRON, .9)); h.mainhand(scythe(1.02, glowc='#7dff6a')); capej(h, '#3a3350', '#1c1728', tatter=.16, flare=.26); return h


def morwen():
    h = H('morwen', 'cast', w=.95); h.add('head', face('#c9d8d2', '#4fffb0', '#2a3a3a', 'angry', fem=True, glowing='#7dffc8', blush=False), hair('long', '#22323a'), hat('crown', '#888888', DARKIRON)); robe(h, '#1f4a46', metal('#6ad0a8', .3), .95); h.add('torso', belt(DARKIRON, None), breast(DARKIRON, metal('#6ad0a8', .3), .92)); h.both('arm', pauldron('spike', DARKIRON, metal('#6ad0a8', .3), .85)); sleeves(h, '#1f4a46', metal('#6ad0a8', .3), skin('#c9d8d2'), .19); h.mainhand(staff('skull', '#7dffc8', wood('#2a2a33'), DARKIRON)); capej(h, '#2a6a60', '#12302e', tatter=.14, flare=.24); return h


# ------------------------------------------------------------------ LÉGENDAIRES
def artheon():
    h = H('artheon', 'smash', w=1.14, scale=1.06); m = metal('#d8dfea', .7); h.add('head', face('#f2c298', '#3f8cff', '#c98a3a', 'calm'), hair('long', '#d8a23e'), beard('full', '#d8a23e'), hat('crown', '#888888', GOLD)); plate(h, m, GOLD, 1.14, k=1.15); h.add('torso', tabard('#7a1f3a', emblem('sun', GOLD, .09), w=1.14, z1=-.30), furcollar('#fbf7ee', 1.16)); h.add('hips', tassets(m, GOLD, n=6, L=.20, w=1.12)); h.mainhand(greatsword(1.22, metal('#dff0ff', .8), GOLD, '#3fb8ff', '#8fe4ff')); capej(h, '#9a1f38', '#fbf7ee', w=.34, flare=.26, L=.86, trim=furm('#fbf7ee')); return h


def drakonis():
    h = H('drakonis', 'thrust', w=1.12, scale=1.06); s = scales('#b0302a'); h.add('head', face('#d8a67a', '#ffb52e', '#2a1620', 'angry'), hat('dragonhelm', '#b0302a')); h.add('torso', torso(s, 1.12), breast(metal('#3a3040', .5), GOLD, 1.12), belt(DLEATHER, GOLD, 1.12)); h.arms(s, s, metal('#3a3040', .4), .094, bracer=metal('#3a3040', .5), cuff=GOLD); h.both('arm', pauldron('spike', s, GOLD, 1.12)); h.add('hips', tassets(s, n=7, L=.22, w=1.1)); legs(h, s, metal('#3a3040', .4), trim=GOLD, plate=s, r=.104); h.mainhand(spear(1.20, metal('#ffcf7a', .6), wood('#3a2030'), GOLD, .62, 'halberd', '#ff8a2b'))
    for q, k in (('L', 1), ('R', -1)): h.joint('wing' + q, 'torso', (k * .12, .20, .36)); w_ = wings('bat', '#7a1f1c', '#e0662e', .82); h.add('wing' + q, w_ if k > 0 else w_.mirx())
    def ex(r, o, p, a, t): f = math.sin(TAU * p) * (20 if a in ('special', 'victory', 'walk') else 8); o['wingL'] = (0, -f - 6, 20); o['wingR'] = (0, f + 6, -20)
    h.extra = ex; return h


def astraea():
    h = H('astraea', 'cast', w=.95, scale=1.04); h.add('head', face('#d9c2f0', '#ffe27a', '#4a3a9a', 'calm', fem=True), hair('wavy', '#4a3fb8'), hat('circlet', '#ffe27a', GOLD)); robe(h, '#2b2a78', GOLD, .95, .46); h.add('torso', belt(GOLD, None), breast(metal('#f4d27a', .6), GOLD, .92), emblem('star', glow('#fff6c4'), .07).at(y=-.27, z=.34)); sleeves(h, '#3d3aa0', GOLD, skin('#d9c2f0'), .22)
    rng = np.random.default_rng(4)
    for i in range(26): a = rng.uniform(0, TAU); z = rng.uniform(-.36, 0); r = .27 + .17 * (-z / .41); h.add('hips', ball(.014, .014, .014, flat('#fff6c4').w(glow=1), nu=6, nv=4).at(x=math.cos(a) * (r + .012), y=math.sin(a) * (r + .012) * .88, z=z))
    h.mainhand(staff('moon', '#fff0a8', metal('#c8b8f0', .5))); capej(h, '#3d3aa0', '#1a1850', flare=.30, trim=GOLD); h.joint('stars', 'torso', (0, .0, .55))
    def st(p, a, t):
        g = None
        for i in range(4): b = TAU * (p / 2 * 0 + i / 4) + TAU * p / 4; g = slab(star(4, .075, .025), .02, glow('#fff0a8')).at(x=math.cos(b) * .72, y=math.sin(b) * .50, z=.12 + .10 * math.sin(b * 2 + i), rz=-F) + g
        return g
    h.dynamic('stars', st); return h


def odrak():
    h = H('odrak', 'smash', w=1.28, scale=1.08); sk = '#e0a884'; h.add('head', face(sk, '#7fd4ff', '#e8ecf4', 'angry', old=True, glowing='#9fe4ff'), hair('wavy', '#e8ecf4'), beard('huge', '#e8ecf4'), helm('winged', metal('#8fb0e0', .6), GOLD)); h.add('torso', torso(skin(sk), 1.28), breast(metal('#4a6ab0', .5), GOLD, 1.22), belt(LEATHER, GOLD, 1.28), emblem('bolt', glow('#fff0a8'), .10).at(y=-.355, z=.28)); h.add('hips', tassets(metal('#4a6ab0', .5), n=7, L=.22, w=1.25)); legs(h, cloth('#3a3550'), metal('#4a6ab0', .5), trim=GOLD, plate=metal('#8fb0e0', .6), r=.112); h.arms(skin(sk), skin(sk), LEATHER, .116, bracer=metal('#4a6ab0', .5), cuff=GOLD); h.both('arm', pauldron('layered', metal('#4a6ab0', .5), GOLD, 1.18)); h.mainhand(hammer(.84, metal('#a9b8d0', .6), GOLD, 1.34, '#9fe4ff')); capej(h, '#2f4a9a', '#1a2858', w=.36, flare=.24, trim=GOLD); return h


def sigrun():
    h = H('sigrun', 'thrust', w=1.0, scale=1.03); m = metal('#dfe6f0', .6); h.add('head', face('#f8d2b0', '#4fb0d8', '#d8a84a', 'angry', fem=True), hair('braids', '#f2cf6e'), helm('winged', m, GOLD)); plate(h, m, GOLD, 1.0, k=.95); h.add('hips', skirt(cloth('#2f5a8a'), .05, -.22, .27, .36, trim=furm('#e8ddc8'), folds=9)); h.add('torso', furcollar('#e8ddc8', .98)); h.mainhand(spear(1.20, metal('#eaf2ff', .8), wood('#5a3a28'), GOLD, .62, 'leaf', '#8fe4ff')); h.offhand(shield('round', '#2f5a8a', GOLD, 'boss', 1.05).at(rx=90)); capej(h, '#2f5a8a', '#1a3354', trim=furm('#e8ddc8')); return h


HEROES = [brunhart, ragna, koru, elwyn, maelys, gaspard, pyra, ignis, nivea, voltar, mirabel, aldric, isaure, godefroy, kenji, ombre, vipere, kage, sylvan, zahra, gromm,
          celeste, anselme, fauvel, auguste, seraphine, mortis, morwen, artheon, drakonis, astraea, odrak, sigrun]
