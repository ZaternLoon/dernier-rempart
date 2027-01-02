"""Planches d'objets (icônes, équipements, projectiles) : grilles 4×4 de 256 px.
items.py <sortie> planche...  -> <planche>.base.png (1024²) ; les noms sont dans SHEETS."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *

SHD = Mat('#181022', ol=.3)


def wp(g, tilt=38, flip=False, fat=1.5):  # arme posée à plat, épaissie pour rester lisible en icône, présentée en diagonale
    g = g.at(rx=-90).at(sc=(fat, fat, 1)).at(rz=90)
    return (g.mirx() if flip else g).at(ry=tilt)


def bowi(style='long', c=None, gem=None, tilt=28, pull=.15, arrowc=None, arrow=False):
    g, Hh = bow(style, c, gem=gem); f = bowstring(Hh, arrowc=arrowc); f.pull = pull; f.arrow = arrow
    return (g + f(0, 'idle', 0)).at(sc=(1.3, 1.3 if not arrow else 1.15, 1)).at(rz=90).at(ry=tilt)


def pillow(P, th, m, n=8):
    """Forme bombée (coeur...) à partir d'un contour (x, z)."""
    P = np.asarray(P, float); k = len(P); c = P.mean(0); g = None
    for s in (-1, 1):
        f = lambda u, v, s=s: (lambda q: (c[0] + (q[0] - c[0]) * v, s * th * math.sqrt(max(0, 1 - v ** 2.4)), c[1] + (q[1] - c[1]) * v))(P[int(round(u * k)) % k])
        a = grid(k, n, f, m, wrapu=True)
        if s > 0: a.f = [tuple(reversed(q)) for q in a.f]
        g = a + g
    if np.sum((g.v - g.v.mean(0)) * g.normals()) < 0: g.f = [tuple(reversed(q)) for q in g.f]
    return g


def coin(x, y, z, r=.36, rx=68, rz=0, c=GOLD):
    return (lathe([(r * .9, -.05), (r, -.035), (r, .035), (r * .9, .05), (r * .78, .052), (r * .76, .035), (.002, .035)], c, seg=28, soft=False) + slab(star(5, r * .46, r * .2), .03, c).at(rx=90).at(z=.04)).at(rx=rx, rz=rz).at(x, y, z)


def facet(h, r, c, seg=6, low=.45, glowk=.35):
    return lathe([(.002, 0), (r, h * low), (r * .62, h), (.002, h)], Mat(c, glow=glowk, gloss=1), seg=seg, soft=False)


def shard(h, r, c, seg=6, glowk=.4): return lathe([(r * .6, 0), (r, h * .25), (r * .85, h * .68), (.002, h)], Mat(c, glow=glowk, gloss=1), seg=seg, soft=False)


def flask(c, shape='round', cork='#a06a3a'):
    gl = Mat(c, glow=.45, gloss=1)
    body = [(.10, 0), (.34, .06), (.46, .34), (.40, .60), (.17, .78), (.14, 1.0)] if shape == 'round' else [(.34, 0), (.40, .05), (.36, .40), (.18, .78), (.14, 1.0)] if shape == 'cone' else [(.26, 0), (.32, .05), (.32, .62), (.20, .80), (.15, 1.0)]
    g = lathe(body, gl, seg=30) + lathe([(.15, 0), (.20, .03), (.20, .09), (.15, .12)], GOLD, seg=24).at(z=.94) + lathe([(.13, 0), (.15, .18), (.10, .22)], wood(cork), seg=18).at(z=1.04)
    g += ball(.07, .03, .17, flat('#ffffff')).at(x=-.20, y=-.33, z=.45, ry=14) + ball(.05, .02, .05, flat('#ffffff')).at(x=.14, y=-.36, z=.26) + ball(.035, .02, .035, flat('#ffffff')).at(x=.02, y=-.42, z=.50)
    return g


def coins(): return sum([coin(x, y, z, rx=rx, rz=rz) for x, y, z, rx, rz in ((-.42, .1, .0, 12, 20), (.42, .12, .02, 16, -12), (0, .0, .0, 10, 0), (-.22, -.1, .16, 18, 10), (.26, -.12, .17, 14, -14), (0, -.15, .36, 30, 8), (.05, -.35, .74, 78, -12))], None)


def sack(): 
    l = leather('#a8713c'); g = ball(.62, .55, .55, l, fn=lambda x, y, z: (x * (1 - .25 * max(z, 0)), y, z * .95)).at(z=.5) + lathe([(.24, 0), (.20, .10), (.34, .30), (.30, .33)], l).at(z=.92) + ring(.22, .05, leather('#5a3520')).at(z=1.02)
    return g + slab(star(5, .24, .11), .07, GOLD).at(y=-.56, z=.46) + coin(.62, -.30, .12, .24, 20) + coin(.36, -.55, .06, .22, 12) + coin(-.56, -.42, .07, .22, 14)


def gems_():
    a = facet(1.0, .62, '#ff3f7f', 8, .55).at(z=-.1)
    return a + facet(.55, .30, '#4fb6ff', 6, .55).at(x=-.62, y=-.25, z=-.22, ry=-14) + facet(.48, .27, '#6fe06a', 6, .55).at(x=.60, y=-.28, z=-.20, ry=16)


def crystals_():
    c = '#45e0ff'; g = shard(1.35, .26, c).at(z=0)
    for x, h, r, a in ((-.30, .95, .20, -20), (.32, 1.02, .21, 18), (-.52, .58, .15, -38), (.55, .62, .15, 36), (.10, .62, .16, 6)): g += shard(h, r, mix(c, '#8f7bff', .35 * (x > 0))).at(ry=a).at(x=x, y=-.12 * (h < .8))
    return g + sum([ball(.20, .16, .13, Mat('#6a6f8f')).at(x=x, y=-.2, z=.02) for x in (-.5, -.2, .15, .48)], None)


def stardust_():
    g = slab(star(5, .72, .34), .20, Mat('#ffd24a', glow=.5, gloss=1), bevel=.07, puff=.12).at(z=.5, ry=-10)
    for x, z, k in ((-.72, 1.02, .20), (.76, .95, .24), (.66, -.12, .17), (-.70, -.05, .15)): g += slab(star(4, k, k * .36), .06, Mat('#fff3b8', glow=.9), bevel=.02).at(x=x, z=z)
    return g


def heart():
    P = []
    for i in range(48):
        t = i / 48 * TAU; P.append((.66 * math.sin(t) ** 3, (.52 * math.cos(t) - .20 * math.cos(2 * t) - .08 * math.cos(3 * t) - .04 * math.cos(4 * t)) * 1.08))
    return pillow(P, .30, Mat('#f0304a', gloss=1, glow=.15)) + ball(.12, .04, .07, flat('#ffd6dc')).at(x=-.30, y=-.27, z=.24, ry=-30)


def chest(w=None, GOLD=GOLD, em=None):
    w = w or wood('#8a5530'); g = rbox(1.3, .8, .55, w, .05).at(z=.28)
    lid = grid(12, 6, lambda u, v: (-.65 + 1.3 * v, -.40 * math.cos(u * math.pi), .55 + .36 * math.sin(u * math.pi)), w, capa=False) + slab([(-.40, 0), (.40, 0)] + [(.40 * math.cos(a), .36 * math.sin(a)) for a in np.linspace(.3, math.pi - .3, 8)], .05, w).at(rz=90).at(x=-.64, z=.55) + slab([(-.40, 0), (.40, 0)] + [(.40 * math.cos(a), .36 * math.sin(a)) for a in np.linspace(.3, math.pi - .3, 8)], .05, w).at(rz=90).at(x=.64, z=.55)
    g += lid
    for x in (-.52, 0, .52): g += rbox(.13, .86, .60, GOLD, .03).at(x=x, z=.28) + tube([(x, -.43 * math.cos(a), .55 + .39 * math.sin(a)) for a in np.linspace(0, math.pi, 9)], .055, GOLD, seg=8, flat_=1)
    g += rbox(1.38, .88, .09, GOLD, .03).at(z=.56) + rbox(.26, .12, .30, GOLD, .04).at(y=-.45, z=.50) + ball(.045, .03, .045, SHD).at(y=-.52, z=.53) + rbox(.03, .03, .09, SHD, .01).at(y=-.52, z=.47)
    if em: g += slab(star(5, .24, .12), .08, Mat(em, gloss=1, glow=.5), bevel=.03).at(x=0, y=-.50, z=.84)
    return g.at(rz=-22)


def trophy():
    g = lathe([(.34, 0), (.36, .10), (.20, .16), (.09, .28), (.10, .42), (.30, .56), (.44, .86), (.48, 1.18), (.44, 1.20), (.38, 1.12)], GOLD, seg=30) + lathe([(.40, 0), (.42, .05), (.42, .14), (.38, .16)], wood('#5a3520'), soft=False).at(z=-.12)
    for s in (-1, 1): g += tube([(s * .42, 0, 1.06), (s * .78, 0, 1.06), (s * .74, 0, .72), (s * .30, 0, .62)], .055, GOLD)
    return g + slab(star(5, .20, .09), .06, Mat('#ff5a4a', gloss=1)).at(y=-.44, z=.90)


def gear_(c=IRON, n=9, r=.52):
    P = []
    for i in range(n):
        for da, rr in ((-.34, r), (-.22, r * 1.34), (.22, r * 1.34), (.34, r)): a = (i + da) / n * TAU; P.append((rr * math.cos(a), rr * math.sin(a)))
    return slab(P, .22, c, bevel=.05) + ring(.34, .06, GOLD, seg=28).at(rx=90).at(y=-.11) + slab(disc(.28, 24), .30, mix(c.c, '#2a2440', .55)) + ball(.13, .2, .13, GOLD)


def scroll(mark='lines'):
    p = Mat('#f2dfb0', fur=.2); g = rbox(.95, .05, 1.1, p, .02).at(z=.55)
    for z in (0, 1.12): g += tube([(-.55, 0, z), (.55, 0, z)], .105, p, seg=14) + tube([(-.66, 0, z), (.66, 0, z)], .05, wood('#7a4526'), seg=10) + sum([ball(.075, .075, .075, GOLD).at(x=s * .68, z=z) for s in (-1, 1)], None)
    if mark == 'lines': g += sum([rbox(.10, .03, h, flat(c), .01).at(x=-.28 + i * .19, y=-.045, z=.24 + h / 2) for i, (h, c) in enumerate(((.22, '#4f8fe0'), (.38, '#5fb848'), (.30, '#f0a030'), (.58, '#e0483a')))], None) + rbox(.78, .03, .025, flat('#6b4630'), .01).at(y=-.045, z=.22)
    if mark == 'map': g += tube([(-.3, -.04, .3), (-.1, -.04, .5), (.05, -.04, .42), (.2, -.04, .75)], .02, flat('#8a4a2a'), seg=5) + slab(sc2(CROSS, .09), .03, flat('#e0382a')).at(y=-.05, z=.80, x=.24, ry=45) + ball(.13, .03, .09, flat('#6fb04a')).at(x=-.24, y=-.03, z=.80)
    return g


def quill(): return tuft((0, 0, 0), (.05, 0, .5), (.35, 0, 1.0), .14, Mat('#f6f4ff', fur=.4), flat_=.25) + tube([(-.03, 0, -.22), (0, 0, .1), (.10, 0, .5)], .018, Mat('#d9c9a0'), seg=6)


def spellbook(c='#5a2f9a', em='star'):
    g = rbox(.95, .30, 1.15, leather(c), .05) + rbox(.90, .24, 1.06, Mat('#f4e9cf'), .03).at(x=.05) + slab(disc(.25, 24), .06, GOLD).at(y=-.16) + slab(disc(.20, 24), .08, Mat(mix(c, '#000', .3))).at(y=-.16) + emblem(em, glow('#ffe27a'), .15).at(y=-.21)
    for x in (-.40, .40):
        for z in (-.50, .50): g += ball(.10, .08, .10, GOLD).at(x=x, y=-.14, z=z)
    return g.at(rz=24, ry=-8)


def anvil():
    g = loft([[(-.34, -.24, 0), (.34, -.24, 0), (.34, .24, 0), (-.34, .24, 0)], [(-.30, -.20, .14), (.30, -.20, .14), (.30, .20, .14), (-.30, .20, .14)], [(-.17, -.14, .26), (.17, -.14, .26), (.17, .14, .26), (-.17, .14, .26)], [(-.17, -.14, .42), (.17, -.14, .42), (.17, .14, .42), (-.17, .14, .42)], [(-.42, -.22, .54), (.42, -.22, .54), (.42, .22, .54), (-.42, .22, .54)], [(-.42, -.22, .76), (.46, -.22, .76), (.46, .22, .76), (-.42, .22, .76)]], IRON)
    g += tube([(.38, 0, .66), (.66, 0, .70), (.95, 0, .78)], [.15, .11, .01], IRON, flat_=.9)
    return g + wp(hammer(.80, STEEL, GOLD, 1.25), -42).at(x=.02, y=-.35, z=.92) + sum([slab(star(4, k, k * .3), .04, glow('#ffd24a')).at(x=x, y=-.5, z=z) for x, z, k in ((-.55, 1.15, .16), (-.70, .86, .10), (-.28, .98, .09))], None)


def house(roofc='#b8402c'):
    g = rbox(.95, .8, .62, Mat('#efdcb4', fur=.3), .03).at(z=.32) + slab([(-.66, 0), (.66, 0), (0, .66)], .98, Mat(roofc, wood=.5), bevel=.04).at(z=.60) + rbox(.18, .18, .42, Mat('#8f8a9a')).at(x=.34, y=.1, z=1.05)
    for x in (-.46, 0, .46): g += rbox(.07, .05, .62, wood('#6b3f22'), .01).at(x=x, y=-.41, z=.32)
    for z in (.04, .58): g += rbox(1.0, .05, .07, wood('#6b3f22'), .01).at(y=-.41, z=z)
    g += rbox(.24, .06, .40, wood('#8a5530'), .02).at(x=-.22, y=-.42, z=.22) + rbox(.22, .05, .20, glow('#ffc24a'), .02).at(x=.23, y=-.42, z=.36) + slab(disc(.11, 14), .06, glow('#ffc24a')).at(y=-.50, z=.82)
    return (g + ball(.95, .7, .12, Mat('#6fb04a', fur=.6))).at(rz=-24)


def sword_shield(): return wp(sword(1.1, .09, STEEL, GOLD, LEATHER, '#3f8cff', gw=.24), 40).at(x=-.30, z=-.35, y=.2) + wp(sword(1.1, .09, STEEL, GOLD, LEATHER, '#3f8cff', gw=.24), -40, True).at(x=.30, z=-.35, y=.3) + shield('heater', '#2f62c8', GOLD, 'sun', 1.45).at(z=.05, y=-.1)


def arrow_(c=STEEL, fl='#e8413a', gl=None, L=1.3, k=1.3):  # flèche vers +X
    g = tube([(-L / 2, 0, 0), (L / 2, 0, 0)], .038 * k, wood('#c79a5b'), seg=8) + loft([[(L / 2 - .05, 0, -.14 * k), (L / 2 - .05, -.05, 0), (L / 2 - .05, 0, .14 * k), (L / 2 - .05, .05, 0)], [(L / 2 + .34 * k, 0, 0)] * 4], M(c))
    for s in (-1, 1): g += slab([(-L / 2 - .10, 0), (-L / 2 + .24, 0), (-L / 2 + .14, s * .15 * k), (-L / 2 - .18, s * .15 * k)], .03, Mat(fl))
    if gl: g += ball(.20 * k, .12, .13 * k, glow(gl)).at(x=L / 2 - .02)
    return g


def quiverful(): return lathe([(.24, 0), (.28, .05), (.32, .95), (.28, .97)], LEATHER, seg=22) + ring(.31, .045, GOLD).at(z=.85) + ring(.275, .045, GOLD).at(z=.15) + slab(star(5, .15, .07), .05, GOLD).at(y=-.31, z=.5) + sum([arrow_(STEEL, c).at(ry=90).at(x=x, y=y, z=.62, ry=a) for x, y, a, c in ((-.15, 0, -9, '#e8413a'), (.0, .08, 0, '#f2b632'), (.15, 0, 9, '#4f8fe0'), (.02, -.1, 3, '#e8413a'))], None)


def tower_ic(c='#a8b0c4', roofc='#2f62c8'):
    g = lathe([(.44, 0), (.40, .10), (.38, .80), (.48, .90), (.48, 1.06)], Mat(c, fur=.3), seg=26, soft=False)
    for i in range(8): a = i / 8 * TAU; g += rbox(.16, .14, .18, Mat(lite(c, .1)), .02).at(y=-.44).at(rz=a * 57.3).at(z=1.12)
    for i in range(7): a = i * 51 % 130 - 65; g += rbox(.20, .05, .10, Mat(mix(c, '#5a5678', .25), ol=.4), .02).at(y=-.385).at(rz=a).at(z=.12 + .10 * i)
    g += lathe([(.40, 0), (.20, .34), (.002, .75)], Mat(roofc, scale=1), seg=24).at(z=1.14) + slab([(-.11, 0), (.11, 0), (.11, .18), (0, .30), (-.11, .18)], .06, glow('#ffc24a')).at(y=-.39, z=.45) + tube([(0, 0, 1.85), (0, 0, 2.15)], .02, GOLD) + slab([(0, 0), (.36, -.08), (0, -.18)], .03, Mat('#e8413a')).at(z=2.12)
    return g


def wallbricks():
    g = None; r = np.random.default_rng(3)
    for k in range(4):
        for i in range(3 + k % 2): w = .44; x = (i - (2 + k % 2) / 2) * .47; g = rbox(w, .34, .24, Mat(mix('#a8b0c4', '#7a6a80', r.uniform(0, .45)), fur=.2), .05).at(x=x, z=.13 + k * .265) + g
    return g + sum([rbox(.28, .36, .24, Mat('#b8bed0'), .05).at(x=x, z=1.19) for x in (-.56, 0, .56)], None)


def cannon():
    g = lathe([(.02, -.30), (.16, -.28), (.27, -.18), (.28, .1), (.22, .75), (.28, .80), (.28, .92), (.18, .94), (.17, .80)], DARKIRON, seg=26).at(ry=62).at(x=-.25, z=.60) + sum([ring(r, .035, GOLD).at(z=z).at(ry=62).at(x=-.25, z=.60) for r, z in ((.28, .0), (.26, .30), (.24, .55))], None)
    g += rbox(.95, .34, .16, wood('#7a4526'), .04).at(x=-.28, z=.30, ry=-10)
    for y in (-.28, .26): g += ring(.28, .055, wood('#8a5530'), seg=24).at(rx=90).at(x=-.05, y=y, z=.30) + sum([tube([(0, 0, 0), (.27 * math.cos(a), 0, .27 * math.sin(a))], .03, wood('#8a5530'), seg=6, n=2).at(x=-.05, y=y, z=.30) for a in np.linspace(0, TAU, 7)[:-1]], None) + ball(.075, .06, .075, GOLD).at(x=-.05, y=y - .03, z=.30)
    return g


def ballista_(): return crossbow().at(rz=90, sc=1.5).at(ry=-14).at(z=.72) + tube([(-.1, 0, .6), (-.45, -.1, 0)], .05, wood('#6b3f22')) + tube([(-.1, 0, .6), (.35, -.1, 0)], .05, wood('#6b3f22')) + rbox(.2, .2, .2, IRON, .04).at(x=-.08, z=.62)


def target(): return sum([slab(disc(r, 32), .10 + i * .03, M(c)).at(y=0) for i, (r, c) in enumerate(((.72, Mat('#e8413a')), (.54, Mat('#fff4e0')), (.36, Mat('#e8413a')), (.17, Mat('#ffd24a'))))], None) + arrow_(k=1.2, L=1.3).at(ry=-28, rz=-30).at(x=-.45, y=-.45, z=.28)


def bust(t, extra=None): return (t + (extra if extra is not None else Geo())).at(sc=1.0)


def armor_(m, trim=GOLD, pa='round', em=None):
    g = torso(m, 1.0) + breast(m, trim) + belt(DLEATHER, trim)
    for s in (-1, 1): p = pauldron(pa, m, trim, 1.15); g += (p if s > 0 else p.mirx()).at(x=s * .33, z=.40)
    if em: g += emblem(em, trim, .09).at(y=-.27, z=.26)
    return g


def tunic(c, trim=None, fur=False, rb=False):
    g = torso(cloth(c), 1.0) + belt(LEATHER, GOLD) + skirt(cloth(c), trim=trim, z1=-.55 if rb else -.34)
    for s in (-1, 1): sl = sleeve(cloth(c), trim); g += (sl if s > 0 else sl.mirx()).at(ry=s * -38).at(x=s * .28, z=.40)
    if fur: g += furcollar()
    return g


def ringj(c, gem, band=GOLD, shape=6): return ring(.44, .085, band, seg=36, sec=12).at(rx=72).at(z=.0) + facet(.42, .25, gem, shape, .5).at(z=.38, y=-.02) + sum([tuft((.24 * math.cos(a), .24 * math.sin(a), .40), (.27 * math.cos(a), .27 * math.sin(a), .55), (.20 * math.cos(a), .20 * math.sin(a), .66), .045, band, flat_=1) for a in np.linspace(.4, TAU + .4, 5)[:-1]], None)


def amulet(gem, kind='gem'):
    g = tube([(.42 * math.sin(a), 0, .62 + .46 * math.cos(a)) for a in np.linspace(-2.75, 2.75, 20)], .042, GOLD, seg=8, n=50) + sum([ball(.055, .055, .055, GOLD).at(x=.42 * math.sin(a), z=.62 + .46 * math.cos(a)) for a in np.linspace(-2.6, 2.6, 15)], None)
    gm = Mat(gem, glow=.5, gloss=1)
    if kind == 'gem': p = slab(star(8, .36, .28), .10, GOLD) + ball(.22, .12, .22, gm).at(y=-.06) + ball(.06, .03, .04, flat('#fff')).at(x=-.07, y=-.17, z=.07)
    elif kind == 'moon': p = emblem('moon', GOLD, .28) + facet(.36, .14, gem, 6).at(z=-.16, x=.10, y=-.08)
    elif kind == 'fang': p = sum([tuft((x, 0, .18 - abs(x) * .2), (x, -.06, -.04), (x * 1.3 + .03, 0, -.34 + abs(x) * .5), .10, BONE, flat_=1) for x in (-.24, 0, .24)], None) + sum([ball(.08, .08, .08, gm).at(x=x, y=-.05, z=.13) for x in (-.12, .12)], None)
    else: p = slab(sc2(CROSS, .30, .36), .10, GOLD) + ball(.11, .09, .11, gm).at(y=-.05)
    return g + p.at(sc=1.35).at(z=-.06, y=-.05)


def bootp(c=LEATHER, trim=GOLD):
    def b(): return tube([(0, .05, .9), (0, .03, .5), (0, .02, .12)], [.22, .18, .17], c, seg=14) + tube([(0, .10, .10), (0, -.15, .11), (0, -.42, .08)], [.16, .18, .13], c, seg=12, flat_=.8) + ring(.225, .05, trim).at(y=.05, z=.88) + ring(.19, .03, trim).at(y=.03, z=.45) + rbox(.30, .74, .07, Mat('#2e1c18'), .03).at(y=-.14, z=-.02)
    return b().at(rz=58).at(x=-.10, y=.1) + b().at(rz=58).at(x=.36, y=-.35, z=-.10)


def glove(c=STEEL, trim=GOLD): return tube([(0, 0, 0), (0, 0, .5)], [.30, .20], c, seg=18) + ring(.30, .05, trim).at(z=.02) + ring(.21, .04, trim).at(z=.48) + rbox(.44, .22, .36, c, .09).at(z=.72) + sum([tube([(x, 0, .84), (x, -.05, 1.05), (x * 1.05, -.12, 1.2)], [.062, .058, .05], c, seg=9) for x in (-.16, -.05, .06, .17)], None) + tube([(.20, -.03, .62), (.34, -.08, .78), (.33, -.14, .95)], [.07, .065, .05], c, seg=9)


def hornw(c='#e8d7b0'): return tube([(.62, 0, .72), (.30, 0, .30), (-.15, 0, .12), (-.52, 0, .36), (-.66, 0, .74)], [.27, .20, .135, .08, .035], Mat(c, gloss=.4), seg=18) + ring(.27, .05, GOLD).at(ry=36).at(x=.62, z=.72) + ring(.17, .045, GOLD).at(ry=68).at(x=.08, z=.19) + ring(.09, .035, GOLD).at(ry=-62).at(x=-.50, z=.34) + tube([(.1, -.1, .05), (-.05, -.15, -.22), (-.4, -.1, .15)], .025, leather('#8a2f28'), seg=6)


def skullic(eye='#ff5a3a', crownc=None):
    g = ball(.46, .44, .44, BONE).at(z=.55) + rbox(.42, .38, .30, BONE, .08).at(y=-.06, z=.16) + tuft((-.0, -.42, .46), (0, -.46, .40), (0, -.44, .32), .05, SHD)
    for s in (-1, 1): g += ball(.13, .08, .14, SHD).at(x=s * .18, y=-.38, z=.52) + ball(.05, .05, .05, glow(eye)).at(x=s * .18, y=-.47, z=.53)
    for x in (-.13, -.045, .045, .13): g += rbox(.07, .05, .12, Mat('#fff8e4'), .02).at(x=x, y=-.26, z=.07)
    return g + (hat('crown', crownc).at(sc=.95).at(z=.28) if crownc else Geo())


def crossed(a, b, t=40): return a(t).at(x=-.28, y=.1, z=-.3) + b(-t).at(x=.28, y=-.05, z=-.3)


def padlock(): return ring(.28, .075, STEEL, seg=26).at(rx=90).at(z=.62, sc=(1, 1, 1.25)) + rbox(.95, .32, .76, GOLD, .10).at(z=.22) + slab(disc(.11, 18), .06, SHD).at(y=-.17, z=.30) + slab([(-.05, -.20), (.05, -.20), (.03, .05), (-.03, .05)], .06, SHD).at(y=-.17, z=.24)


def hourglass(): return lathe([(.34, 0), (.36, .25), (.07, .52), (.36, .80), (.34, 1.05)], Mat('#bfe6f5', gloss=1, glow=.15), seg=26) + lathe([(.30, .02), (.28, .18), (.02, .34)], glow('#ffc24a')).at(y=-.14) + sum([lathe([(.46, 0), (.48, .05), (.46, .12)], GOLD, soft=False).at(z=z) for z in (-.10, 1.04)], None) + sum([tube([(x, -.18, 0), (x, -.18, 1.05)], .04, GOLD) for x in (-.42, .42)], None)


def flagic(c='#e8413a'): return tube([(-.42, 0, -.1), (-.42, 0, 1.5)], .045, wood('#7a4526')) + ball(.08, .08, .08, GOLD).at(x=-.42, z=1.52) + grid(14, 8, lambda u, v: (-.42 + 1.05 * u, -.10 * math.sin(u * 7), 1.42 - .72 * v - .05 * math.sin(u * 6) - (.18 * (1 - abs(2 * v - 1)) if u > .99 else 0) * 0), cloth(c)) + grid(14, 8, lambda u, v: (-.42 + 1.05 * (1 - u), -.10 * math.sin((1 - u) * 7) + .02, 1.42 - .72 * v - .05 * math.sin((1 - u) * 6)), cloth(c)) + skullic('#2a1620').at(sc=.36).at(x=.10, y=-.16, z=.86)


def bolt_(c='#ffe14a', k=1.0): return slab(sc2([(-.10, .9), (.34, .9), (.10, .28), (.40, .28), (-.24, -.9), (-.04, -.05), (-.36, -.05)], k), .20, Mat(c, glow=.55, gloss=1), bevel=.06)


def bombic(): return ball(.52, .52, .52, DARKIRON) + lathe([(.17, 0), (.17, .14)], GOLD, soft=False).at(z=.46, ry=14) + tube([(.1, 0, .6), (.2, 0, .82), (.42, 0, .84)], .035, Mat('#c79a5b')) + slab(star(8, .22, .10), .06, glow('#ffb02a')).at(x=.45, z=.86) + ball(.11, .04, .08, flat('#c9d2ea')).at(x=-.22, y=-.44, z=.26) + skullic('#ff5a3a').at(sc=.42).at(x=.05, y=-.45, z=-.25)


def boulder(c='#8a8496', hot=None):
    r = np.random.default_rng(4); d = r.normal(size=(9, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    def f(x, y, z):
        p = np.array([x, y, z]); k = 1.0
        for q in d: k = min(k, .86 / max(1e-3, float(p @ q) / .55) if p @ q > .40 else 1.0)
        return tuple(p * k)
    g = ball(.55, .55, .55, Mat(c, fur=.25), fn=f, nu=24, nv=16)
    if hot: g += sum([tube([(.5 * math.cos(a), -.45, .5 * math.sin(a)), (.2 * math.cos(a + .5), -.56, .2 * math.sin(a + .5)), (0, -.56, .05)], [.02, .045, .02], glow(hot), seg=6) for a in (.4, 1.9, 3.4, 4.9)], None)
    return g


def noteic(c='#46e0c0'): return ball(.24, .14, .18, Mat(c, glow=.5, gloss=1)).at(x=-.30, z=-.45, ry=-20) + ball(.24, .14, .18, Mat(c, glow=.5, gloss=1)).at(x=.38, z=-.30, ry=-20) + rbox(.09, .09, 1.0, Mat(c, glow=.4), .03).at(x=-.10, z=.05) + rbox(.09, .09, 1.0, Mat(c, glow=.4), .03).at(x=.58, z=.20) + slab([(-.14, .42), (.62, .58), (.62, .82), (-.14, .66)], .12, Mat(c, glow=.4))


def leafic(c='#7bd04a'): return grid(12, 10, lambda u, v: (-.75 + 1.5 * u, -.10 * math.sin(v * math.pi), (v - .5) * .9 * math.sin(u * math.pi) ** .7), Mat(c, glow=.25)) + tube([(-.95, -.08, -.05), (0, -.13, 0), (.7, -.08, 0)], .03, Mat('#dff5a0'), seg=6)


def glyph(P, c='#fff1cf', th=.2): return slab(P, th, Mat(c, gloss=.3), bevel=.055)


ARW = [(-.62, -.24), (.02, -.24), (.02, -.62), (.66, 0), (.02, .62), (.02, .24), (-.62, .24)]
TRI = [(-.42, -.62), (.62, 0), (-.42, .62)]
X2 = [(-.62, -.40), (-.40, -.62), (0, -.22), (.40, -.62), (.62, -.40), (.22, 0), (.62, .40), (.40, .62), (0, .22), (-.40, .62), (-.62, .40), (-.22, 0)]
CHK = [(-.66, .02), (-.44, .24), (-.14, -.06), (.44, .54), (.68, .30), (-.14, -.54)]
PLUS = [(-.19, -.64), (.19, -.64), (.19, -.19), (.64, -.19), (.64, .19), (.19, .19), (.19, .64), (-.19, .64), (-.19, .19), (-.64, .19), (-.64, -.19), (-.19, -.19)]


def spk(on=True):
    g = glyph([(-.70, -.22), (-.42, -.22), (-.06, -.56), (-.06, .56), (-.42, .22), (-.70, .22)])
    if on: g += sum([tube([(.10 + r * .8 * math.cos(a) * .9, 0, r * math.sin(a)) for a in np.linspace(-.85, .85, 9)], .06, Mat('#fff1cf', gloss=.3)) for r in (.30, .55)], None)
    else: g += glyph(sc2(X2, .42, dx=.42), '#ff8a7a')
    return g


def auto_():
    g = tube([(.52 * math.cos(a), 0, .52 * math.sin(a)) for a in np.linspace(.5, 5.0, 22)], .095, Mat('#fff1cf', gloss=.3), n=40)
    a = .42; return g + glyph(sc2([(-.34, -.18), (.34, -.18), (0, .36)], 1)).at(ry=-20).at(x=.50, z=.12) + bolt_('#ffe14a', .42)


def person(): return ball(.27, .15, .28, Mat('#fff1cf', gloss=.3)).at(z=.38) + slab([(-.52, -.60), (.52, -.60), (.46, -.15), (.22, .04), (-.22, .04), (-.46, -.15)], .2, Mat('#fff1cf', gloss=.3), bevel=.055)


SHEETS = dict(
 res=[('gold', coins), ('gems', gems_), ('crystals', crystals_), ('stardust', stardust_), ('mana', lambda: flask('#3f7bff')), ('heart', heart), ('xp', lambda: slab(star(5, .74, .36), .22, Mat('#ffcf3a', gloss=1, glow=.2), bevel=.08, puff=.12)), ('chest', chest),
      ('trophy', trophy), ('gear', gear_), ('stats', lambda: scroll() + quill().at(x=.50, y=-.2, z=.35)), ('book', spellbook), ('anvil', anvil), ('arms', sword_shield), ('house', house), ('helmet', lambda: helm('knight', STEEL, GOLD, '#d8342e').at(rz=34))],
 cls=[('cls_guerrier', lambda: wp(axe(1.0, STEEL, True, 1.15), 34)), ('cls_archer', lambda: bowi('elven', gem='#6fe06a', tilt=-38, pull=.8, arrow=True)), ('cls_mage', lambda: wp(staff('orb', '#ff7a1a', L=.7, back=.45), 32).at(sc=1.1)), ('cls_chevalier', lambda: shield('kite', '#2f62c8', GOLD, 'sun', 1.3)),
      ('cls_assassin', lambda: crossed(lambda t: wp(dagger(.75, STEEL, '#5a2f6e', '#b46bff'), t), lambda t: wp(dagger(.75, STEEL, '#5a2f6e', '#b46bff'), t, True))), ('cls_invocateur', lambda: spellbook('#1f7a6a', 'moon') + shard(.5, .12, '#5affd0').at(x=.45, y=-.4, z=.45, ry=20)), ('cls_guerisseur', lambda: slab(sc2(PLUS, 1.0), .28, Mat('#fff8ec', gloss=.8), bevel=.08) + ball(.15, .12, .15, Mat('#ff4a5a', glow=.3, gloss=1)).at(y=-.14)), ('cls_paladin', lambda: wp(hammer(1.0, GOLD, Mat('#fff4e0', gloss=.6), 1.5, '#fff0a8'), 34)),
      ('cls_necromancien', lambda: skullic('#6fff5a')), ('cls_legendaire', lambda: hat('crown', '#c22a4a').at(sc=1.2).at(z=-.5)), ('lock', padlock), ('hourglass', hourglass), ('map', lambda: scroll('map')), ('horn', hornw), ('wave', flagic), ('boss', lambda: skullic('#ff3a2a', '#c22a4a'))],
 upg=[('up_arrow', lambda: arrow_(STEEL, '#e8413a', k=1.7, L=1.5).at(ry=-45)), ('up_rate', quiverful), ('up_archer', lambda: hat('hood', '#3566b8').at(rz=30, sc=1.1).at(x=-.2, z=.1) + bowi('long', wood('#a8502e'), tilt=-10, pull=.3, arrow=True).at(x=.25, y=-.55, z=.3, sc=1.1)), ('up_tower', tower_ic), ('up_wall', wallbricks), ('up_manaflask', lambda: flask('#3fb0ff', 'cone')), ('up_regen', lambda: flask('#58d84a', 'tall')), ('up_sack', sack),
      ('up_cannon', cannon), ('up_ballista', ballista_), ('up_crit', target), ('up_hero', lambda: crossed(lambda t: wp(sword(1.2, .10, STEEL, GOLD, LEATHER, '#e8413a', gw=.26), t), lambda t: wp(sword(1.2, .10, STEEL, GOLD, LEATHER, '#e8413a', gw=.26), t, True))), ('up_plate', lambda: armor_(STEEL, GOLD, 'layered', 'sun')), ('up_bolt', bolt_), ('up_bomb', bombic), ('up_tome', lambda: spellbook('#a82c3a', 'sun'))],
 wpn=[('w_epee', lambda: wp(sword(1.15, .09, IRON, BRONZE, LEATHER, gw=.22))), ('w_hache', lambda: wp(axe(.95, IRON, False, 1.25))), ('w_arc', lambda: bowi('long')), ('w_baton', lambda: wp(staff('branch', '#9dff6a', L=.7, back=.5)).at(sc=1.15)), ('w_dague', lambda: wp(dagger(.85, STEEL, '#7a3a2a')).at(sc=1.1)), ('w_marteau', lambda: wp(hammer(.95, STEEL, GOLD, 1.5, '#4fb6ff'))), ('w_lance', lambda: wp(spear(1.0, STEEL, back=.45))), ('w_katana', lambda: wp(katana(1.15))),
      ('w_masse', lambda: wp(mace(.80)).at(sc=1.2)), ('w_arbalete', lambda: crossbow().at(rx=-90).at(ry=32, sc=1.2)), ('w_givre', lambda: wp(staff('crystal', '#6fd8ff', L=.7, back=.5)).at(sc=1.15)), ('w_foudre', lambda: wp(staff('bolt', '#ffe14a', L=.7, back=.5)).at(sc=1.15)), ('w_faux', lambda: wp(scythe(.95, glowc='#6fff5a'))), ('w_arcfeu', lambda: bowi('fire', gem='#ff5a2a')), ('w_royale', lambda: wp(sword(1.25, .12, metal('#ffe9a8', .8), GOLD, LEATHER, '#ff3f7f', '#fff3c0', gw=.28))), ('w_dragon', lambda: wp(axe(.95, metal('#e0503a', .7), True, 1.25, trim=GOLD)))],
 arm=[('a_tunique', lambda: tunic('#7a8f4a', '#d8c48a')), ('a_cuir', lambda: armor_(LEATHER, BRONZE)), ('a_fer', lambda: armor_(IRON, STEEL)), ('a_acier', lambda: armor_(STEEL, GOLD, 'layered')), ('a_robe', lambda: tunic('#4a3aa0', '#f2b632', rb=True)), ('a_fourrure', lambda: tunic('#8a4a3a', None, True)), ('a_noire', lambda: armor_(metal('#3f3a58', .6), metal('#b46bff', .6), 'spike')), ('a_or', lambda: armor_(GOLD, Mat('#fff4e0', gloss=.7), 'wing', 'sun')),
      ('a_dragon', lambda: armor_(scales('#c2342a'), GOLD, 'spike')), ('a_casque', lambda: helm('kettle', IRON, BRONZE).at(rx=8, rz=20)), ('a_heaume', lambda: helm('great', STEEL, GOLD).at(rz=28)), ('a_viking', lambda: (helm('viking', IRON, GOLD) + hat('horns', '#e8d7b0')).at(rz=26)), ('a_bouclier', lambda: shield('round', '#a8402c', IRON, 'boss', 1.5)), ('a_pavois', lambda: shield('tower', '#2f62c8', GOLD, 'cross', 1.15)), ('a_gants', glove), ('a_bottes', bootp)],
 rel=[('r_anneau', lambda: ringj(0, '#ff3f4f')), ('r_anneau2', lambda: ringj(0, '#4fb6ff', STEEL, 4)), ('r_anneau3', lambda: ringj(0, '#6fe06a', GOLD, 8)), ('r_anneau4', lambda: ringj(0, '#b46bff', metal('#4b4e63', .6), 5)), ('r_amulette', lambda: amulet('#ff5a3a')), ('r_lune', lambda: amulet('#8fe4ff', 'moon')), ('r_croc', lambda: amulet('#6fe06a', 'fang')), ('r_croix', lambda: amulet('#4fb6ff', 'cross')),
      ('r_orbe', lambda: orb('#b46bff', .5) + lathe([(.42, 0), (.30, .16), (.34, .24)], GOLD).at(z=-.68)), ('r_cor', hornw), ('r_livre', lambda: spellbook('#1f5a8a', 'bolt')), ('r_potion', lambda: flask('#ff4a6a')), ('r_couronne', lambda: hat('crown', '#3f6fd8').at(sc=1.2).at(z=-.5)), ('r_plume', lambda: tuft((-.5, 0, -.7), (-.35, 0, .1), (.55, 0, .75), .30, Mat('#ffb02a', fur=.5, glow=.2), flat_=.2) + tube([(-.6, -.05, -.95), (-.45, -.06, -.3), (.0, -.06, .35)], .025, Mat('#fff3c0'))), ('r_coeur', lambda: heart().at(sc=.9) + sum([tuft((.5 * math.cos(a), -.05, .5 * math.sin(a)), (.66 * math.cos(a), -.12, .66 * math.sin(a)), (.80 * math.cos(a + .2), 0, .80 * math.sin(a + .2)), .09, GOLD) for a in (-.3, .5, 2.6, 3.4, 4.2, 5.2)], None)), ('r_etoile', stardust_)],
 glyph=[('g_play', lambda: glyph(TRI)), ('g_pause', lambda: glyph([(-.52, -.6), (-.16, -.6), (-.16, .6), (-.52, .6)]) + glyph([(.16, -.6), (.52, -.6), (.52, .6), (.16, .6)])), ('g_fast', lambda: glyph(sc2(TRI, .85, dx=-.34)) + glyph(sc2(TRI, .85, dx=.40)).at(y=-.05)), ('g_auto', auto_), ('g_sound', spk), ('g_mute', lambda: spk(False)), ('g_music', lambda: noteic('#fff1cf')), ('g_close', lambda: glyph(X2)),
        ('g_check', lambda: glyph(CHK, '#d8ffb0')), ('g_plus', lambda: glyph(PLUS)), ('g_right', lambda: glyph(ARW)), ('g_up', lambda: glyph(ARW, '#b8ff8a').at(ry=-90)), ('g_full', lambda: sum([glyph([(.14, .62), (.62, .62), (.62, .14), (.40, .14), (.40, .40), (.14, .40)]).at(ry=a) for a in (0, 90, 180, 270)], None)), ('g_person', person), ('g_swap', lambda: glyph(sc2(ARW, .72, .62, dz=.34)) + glyph(sc2(ARW, .72, .62, dz=-.34)).at(z=0).mirx()), ('g_home', lambda: glyph([(-.70, 0), (0, .66), (.70, 0), (.48, 0), (.48, -.58), (.14, -.58), (.14, -.16), (-.14, -.16), (-.14, -.58), (-.48, -.58), (-.48, 0)]))],
 proj=[('p_arrow', arrow_), ('p_arrowFire', lambda: arrow_(Mat('#ff8a2b', glow=.6), '#ff5a2a', '#ffc24a')), ('p_arrowIce', lambda: arrow_(Mat('#bff2ff', glow=.4, gloss=1), '#6fb8ff', None)), ('p_bolt', lambda: arrow_(DARKIRON, '#a83a30', L=1.1, k=1.7)), ('p_iceShard', lambda: shard(1.5, .28, '#7fe0ff').at(z=-.75).at(ry=90)), ('p_leaf', leafic), ('p_skull', lambda: skullic('#6fff5a').at(z=-.4, rz=50)), ('p_star', lambda: slab(star(5, .72, .34), .22, Mat('#ffe27a', glow=.6, gloss=1), bevel=.08, puff=.1)),
       ('p_note', noteic), ('p_shuriken', lambda: slab(star(4, .78, .22), .12, metal('#9fb0c8', .7), bevel=.04) + ring(.17, .05, DARKIRON).at(rx=90)), ('p_rock', boulder), ('p_bomb', bombic), ('p_cannonball', lambda: ball(.45, .45, .45, DARKIRON) + ball(.10, .04, .07, flat('#c9d2ea')).at(x=-.18, y=-.38, z=.22)), ('p_meteor', lambda: boulder('#4a3038', '#ffb02a').at(sc=1.2)), ('p_spear', lambda: spear(1.0, metal('#dff2ff', .8), Mat('#3f6fb8'), GOLD, .7, glowc='#9fe8ff').at(rz=90)), ('p_hammer', lambda: wp(hammer(.75, GOLD, Mat('#fff4e0', gloss=.6), 1.5, '#fff0a8'), 180))],
 deco=[('d_torch', lambda: tube([(0, 0, -.55), (0, 0, .25)], [.05, .075], wood('#7a4526')) + lathe([(.07, .16), (.19, .24), (.25, .46), (.21, .47), (.16, .30)], DARKIRON, seg=16) + ring(.245, .035, GOLD).at(z=.45) + ring(.075, .03, GOLD).at(z=-.40) + ball(.17, .17, .10, Mat('#ff9a2e', glow=1)).at(z=.44)), ('d_pole', lambda: tube([(0, 0, -.95), (0, 0, .85)], .035, wood('#8a5530')) + ball(.085, .085, .085, GOLD).at(z=.92) + shard(.24, .05, '#ffd66a').at(z=.96) + ring(.055, .025, GOLD).at(z=.70) + ring(.055, .025, GOLD).at(z=.16)), ('chest_royal', lambda: chest(Mat('#2f62c8', gloss=.5), GOLD, '#ffe07a')), ('chest_astral', lambda: chest(Mat('#6a2fb0', gloss=.5), metal('#ffd27a', .9), '#8ff4ff'))],
)


# ------------------------------------------------------------------ version 1.1.0
def trident():
    g = tube([(0, 0, -.75), (0, 0, .55)], .036, wood('#35507c'), seg=9) + ball(.055, .055, .055, GOLD).at(z=-.77) + ring(.05, .022, GOLD).at(z=.50)
    m = metal('#7fd0d8', .6); g += tube([(-.20, 0, .78), (-.17, 0, .60), (0, 0, .55), (.17, 0, .60), (.20, 0, .78)], .034, m, seg=8)
    for x, L in ((-.20, .30), (0, .48), (.20, .30)): g += lathe([(.035, 0), (.060, .05), (.04, L * .6), (.002, L)], m, seg=8).at(x=x, z=.74 if x else .58)
    return g + ball(.06, .06, .06, Mat('#45e0ff', glow=.6, gloss=1)).at(y=-.03, z=.60)


def coeurglace(): return shard(.95, .30, '#8fe8ff').at(z=-.35) + sum([shard(.55, .17, '#c8f6ff').at(ry=a).at(x=a * .008, z=-.30) for a in (-48, 48)], None) + lathe([(.34, -.06), (.44, 0), (.36, .08)], GOLD, seg=26).at(z=-.36) + lathe([(.20, 0), (.34, .16), (.10, .20)], GOLD, seg=26).at(z=-.56)


def spikeball(r, m, L=.14, n=14):
    g = ball(r, r, r, m); k = (1 + 5 ** .5) / 2
    for i in range(n): z = 1 - 2 * (i + .5) / n; a = TAU * i / k; q = math.sqrt(1 - z * z); d = np.array([q * math.cos(a), q * math.sin(a), z]); g += tuft(d * r * .85, d * (r + L * .5), d * (r + L), r * .26, STEEL, flat_=1, seg=7)
    return g


def fleau():
    g = tube([(-.62, 0, -.78), (.06, 0, .10)], .075, wood('#7a4526'), seg=11) + sum([ring(.088, .030, GOLD).at(ry=40).at(x=x, z=z) for x, z in ((-.56, -.70), (-.28, -.34), (.04, .07))], None) + ball(.10, .10, .10, GOLD).at(x=-.66, z=-.82)
    for i, (x, z) in enumerate(((.16, .24), (.28, .36), (.40, .46), (.51, .46))): g += ring(.085, .030, IRON).at(rx=90 if i % 2 else 50, ry=-40).at(x=x, z=z)
    return g + spikeball(.34, metal('#8a94a6', .5), .19, 16).at(x=.60, z=.02)


def scim(): return sword(.05, .08, STEEL, GOLD, LEATHER, '#ff8a2a', gw=.20) + blade(1.05, [.07, .09, .12, .14, .11, 0], .05, metal('#e6ecf4', .8), curve=-.30).at(z=.03) + slab([(-.018, .08), (.018, .08), (.01, .60), (-.01, .60)], .06, glow('#ffb04a').w(ol=0)).at(rz=90, z=.03)
def javelots(): return sum([wp(spear(.78, STEEL, wood(c), GOLD, .62), t).at(x=x, y=y) for t, x, y, c in ((18, .18, .18, '#a8602e'), (36, .0, 0, '#8a4a26'), (54, -.14, -.18, '#a8602e'))], None) + ring(.17, .055, cloth('#c8402e')).at(ry=36).at(y=-.16, x=-.18, z=-.20, sc=1.15)


def fouet():
    P = [(.58 * math.cos(a) * (1 - .05 * k), -.05 * k, .05 + .46 * math.sin(a) * (1 - .05 * k)) for k in range(3) for a in np.linspace(.2, TAU + .2, 18)[:-1]]
    g = tube(P + [(.66, -.16, .30), (.86, -.18, .62), (.66, -.18, .88)], [.060] * 40 + [.045, .03, .012], leather('#a8452c'), seg=9, n=130)
    return g + tube([(-.85, -.22, -.80), (-.30, -.22, -.34)], .088, leather('#5a2f22'), seg=11) + sum([ring(.10, .034, GOLD).at(ry=50).at(x=x, y=-.22, z=z) for x, z in ((-.80, -.76), (-.34, -.37), (-.57, -.57))], None) + ball(.11, .11, .11, Mat('#ff5a3a', glow=.4, gloss=1)).at(x=-.90, y=-.22, z=-.84)


def serpe():
    A = np.linspace(-1.75, 2.9, 26); R = [.040 + .085 * math.sin(math.pi * min(1, .12 + u * .88)) ** .8 * (1 - .35 * u) if u < .98 else .006 for u in np.linspace(0, 1, 26)]
    g = tube([((.46 + r * .0) * math.cos(a), 0, .46 + .46 * math.sin(a)) for a, r in zip(A, R)], R, metal('#ffd66a', .8), seg=12, flat_=.35, n=70) + tube([(-.09, 0, .0), (-.09, 0, -.78)], .080, wood('#6a4a2a'), seg=11) + sum([ring(.095, .032, GOLD).at(x=-.09, z=z) for z in (-.02, -.40, -.74)], None) + ball(.095, .095, .09, GOLD).at(x=-.09, z=-.82)
    return (g + tuft((-.09, -.06, -.08), (-.34, -.10, .0), (-.52, -.08, -.20), .13, Mat('#7ad04a', gloss=.3), flat_=.3) + tuft((-.09, -.06, -.10), (-.30, -.12, -.22), (-.36, -.10, -.44), .11, Mat('#4fa83a', gloss=.3), flat_=.3)).at(ry=34)


def lanterne():
    g = tube([(.16 * math.cos(a), 0, .16 * math.sin(a) + 1.16) for a in np.linspace(-.5, math.pi + .5, 12)], .035, GOLD, seg=8) + lathe([(.02, .36), (.10, .30), (.36, .12), (.40, .0)], metal('#3f5a8a', .5), seg=8, soft=False).at(z=.72) + lathe([(.40, 0), (.42, .05), (.40, .10)], GOLD, seg=8, soft=False).at(z=.66) + lathe([(.30, 0), (.33, .32), (.30, .66)], Mat('#fff0a0', glow=.55, gloss=1), seg=8, soft=False).at(z=.02)
    for i in range(8): a = (i + .5) / 8 * TAU; g += tube([(.35 * math.cos(a), .35 * math.sin(a), 0), (.35 * math.cos(a), .35 * math.sin(a), .68)], .030, GOLD, seg=6)
    return g + lathe([(.36, 0), (.42, .05), (.42, .14), (.30, .18)], metal('#3f5a8a', .5), seg=8, soft=False).at(z=-.14) + slab(star(4, .22, .07), .05, Mat('#ffffff', glow=1)).at(y=-.40, z=.34) + sum([slab(star(4, k, k * .32), .04, glow('#ffe27a')).at(x=x, y=-.3, z=z) for x, z, k in ((-.62, .74, .14), (.64, .20, .17), (.56, .98, .10))], None)


def ancre():
    m = metal('#7fa4b8', .5); g = tube([(0, 0, -.55), (0, 0, .62)], .085, m, seg=11) + ring(.17, .055, m).at(rx=90).at(z=.80) + tube([(-.42, 0, .40), (.42, 0, .40)], .070, wood('#7a4526'), seg=10) + sum([ball(.10, .10, .10, GOLD).at(x=s * .44, z=.40) for s in (-1, 1)], None)
    g += tube([(-.68, 0, -.12), (-.54, 0, -.48), (0, 0, -.72), (.54, 0, -.48), (.68, 0, -.12)], [.05, .10, .125, .10, .05], m, seg=11)
    for s in (-1, 1): g += slab([(-.24, 0), (.24, 0), (.03, .36), (-.03, .36)], .10, m, bevel=.03).at(ry=s * 24).at(x=s * .66, z=-.20)
    return (g + tube([(.10, -.14, .62), (.28, -.16, .20), (-.14, -.18, -.10), (.16, -.18, -.44), (.42, -.16, -.74)], .045, Mat('#d8b070', fur=.5), seg=8, n=36)).at(ry=-16)


def eventail():
    g = Geo(); n = 11
    for i in range(n): a = -66 + 132 * i / (n - 1); g += slab([(-.03, .12), (.03, .12), (.135, .98), (0, 1.06), (-.135, .98)], .045, Mat('#e8f6ff' if i % 2 else '#7fc0f0', gloss=.6), bevel=.012).at(ry=a) + slab([(-.02, .05), (.02, .05), (.03, .62), (-.03, .62)], .07, GOLD, bevel=.01).at(ry=a) + tuft((math.sin(math.radians(a)) * 1.0, 0, math.cos(math.radians(a)) * 1.0), (math.sin(math.radians(a)) * 1.08, -.02, math.cos(math.radians(a)) * 1.08), (math.sin(math.radians(a)) * 1.18, 0, math.cos(math.radians(a)) * 1.18), .05, STEEL, flat_=.6)
    return g + ball(.13, .08, .13, GOLD).at(y=-.03, z=.06) + ball(.06, .05, .06, Mat('#ff4a7a', glow=.4, gloss=1)).at(y=-.10, z=.06) + tube([(0, -.04, -.04), (.08, -.06, -.24), (-.02, -.06, -.40)], .022, cloth('#e0406a'), seg=6) + tuft((-.02, -.06, -.38), (-.03, -.06, -.52), (-.02, -.06, -.66), .09, cloth('#e0406a'), flat_=.8)


def aiguille(): return sword(.05, .09, STEEL, GOLD, leather('#3a4a8a'), '#8ff4ff', gw=.0) + cog_(.30).at(rx=90, z=.0).at(rx=-90).at(rz=90).at(z=.06) + slab([(-.05, .10), (.05, .10), (.085, .42), (.028, .50), (.028, .96), (.10, 1.02), (0, 1.36), (-.10, 1.02), (-.028, .96), (-.028, .50), (-.085, .42)], .07, metal('#6fa8ff', .8), bevel=.02).at(rz=90)


def cog_(r, c=GOLD, n=10, th=.12):
    P = []
    for i in range(n):
        for da, k in ((-.34, 1), (-.20, 1.28), (.20, 1.28), (.34, 1)): a = (i + da) / n * TAU; P.append((r * k * math.cos(a), r * k * math.sin(a)))
    return slab(P, th, c, bevel=.02) + slab(disc(r * .5, 18), th * 1.4, Mat('#8ff4ff', glow=.5, gloss=1))


def lamevide(): return sword(.05, .12, metal('#4a3a8a', .6), metal('#8a6ad8', .6), LEATHER, '#ff6ad8', gw=.30) + slab([(-.12, .08), (.12, .08), (.16, .40), (.08, .48), (.15, .66), (.10, .92), (.0, 1.34), (-.13, .98), (-.07, .74), (-.16, .58), (-.10, .36)], .10, Mat('#3a2a7a', metal=.5, gloss=.8), bevel=.03).at(rz=90) + slab([(-.03, .12), (.03, .12), (.045, .5), (.02, 1.06), (-.02, 1.06), (-.045, .5)], .14, glow('#c87aff').w(ol=.3)).at(rz=90)


def mailles():
    m = Mat('#9aa4b8', metal=.7, scale=1, gloss=.4); g = torso(m, 1.0) + skirt(m, z1=-.36, trim=GOLD) + belt(LEATHER, GOLD) + lathe([(.17, -.05), (.31, -.01), (.27, .06), (.15, .08)], m, sy=.9).at(z=.43)
    for s in (-1, 1): sl = sleeve(m, GOLD); g += (sl if s > 0 else sl.mirx()).at(ry=s * -38).at(x=s * .28, z=.40)
    return g


def cape_ic(c='#3f7a4a', li='#c8e07a'):
    g = Geo()
    for s in (1, -1): g += grid(20, 10, lambda u, v, s=s: ((u - .5) * (.52 + .95 * v) + .04 * math.sin(v * 5), -.16 * math.cos((u - .5) * math.pi) * (1 - .3 * v) + .05 * math.sin(u * 26) * v + (.03 if s < 0 else 0), .62 - 1.35 * v - .10 * math.cos((u - .5) * 6) * v), cloth(c if s > 0 else li)) if s > 0 else Geo()
    b = grid(20, 10, lambda u, v: ((.5 - u) * (.52 + .95 * v) + .04 * math.sin(v * 5), -.16 * math.cos((.5 - u) * math.pi) * (1 - .3 * v) + .05 * math.sin((1 - u) * 26) * v + .035, .62 - 1.35 * v - .10 * math.cos((.5 - u) * 6) * v), cloth(li))
    return g + b + lathe([(.20, -.10), (.34, -.03), (.33, .06), (.22, .16)], furm('#e8dcc0'), sy=.8).at(z=.66) + ball(.09, .06, .09, GOLD).at(y=-.28, z=.60) + ball(.05, .04, .05, Mat('#4ae07a', glow=.4, gloss=1)).at(y=-.34, z=.60) + sum([slab(disc(.0 + .07, 14), .03, Mat('#f0c84a')).at(x=x, y=-.24, z=z) for x, z in ()], None) if False else g + b + lathe([(.20, -.10), (.34, -.03), (.33, .06), (.22, .16)], furm('#e8dcc0'), sy=.8).at(z=.66) + ball(.09, .06, .09, GOLD).at(y=-.30, z=.60) + ball(.05, .04, .05, Mat('#4ae07a', glow=.4, gloss=1)).at(y=-.36, z=.60) + tube([((u - .5) * 1.47 + .04 * math.sin(5), -.112 * math.cos((u - .5) * math.pi) + .05 * math.sin(u * 26) - .02, -.73 - .10 * math.cos((u - .5) * 6)) for u in np.linspace(0, 1, 24)], .035, GOLD, seg=6, n=60)


def ceinture(): return lathe([(.60, -.15), (.64, -.12), (.64, .12), (.60, .15)], leather('#8a4a2c'), seg=36, sy=.62).at(rx=18) + sum([lathe([(.645, -.02), (.665, 0), (.645, .02)], GOLD, seg=36, sy=.62).at(z=z).at(rx=18) for z in (-.12, .12)], None) + slab([(-.30, -.20), (-.20, -.30), (.20, -.30), (.30, -.20), (.30, .20), (.20, .30), (-.20, .30), (-.30, .20)], .12, GOLD, bevel=.03).at(y=-.48, z=-.14) + emblem('bolt', Mat('#8fe8ff', glow=.7, gloss=1), .20).at(y=-.57, z=-.14) + sum([ball(.05, .05, .05, GOLD).at(x=x, y=-.62 * math.sqrt(1 - (x / .70) ** 2) * .72, z=-.10 + .12 * abs(x)) for x in (-.56, -.42, .42, .56)], None) + tube([(.5, -.28, -.10), (.60, -.34, -.36), (.56, -.34, -.66)], [.07, .075, .06], leather('#8a4a2c'), flat_=.35, seg=10)


def kimono(c='#f2f6ff', b='#3f8ad0'):
    g = torso(cloth(c), 1.0) + skirt(cloth(c), trim=cloth(b), z1=-.50) + belt(cloth(b), None, 1.06) + belt(cloth(b), None, 1.05, z=.12)
    for s in (-1, 1): sl = sleeve(cloth(c), cloth(b), r1=.24); g += (sl if s > 0 else sl.mirx()).at(ry=s * -44).at(x=s * .27, z=.40) + tube([(s * .20, -.10, .50), (s * .10, -.24, .36), (-s * .06, -.265, .16)], .038, cloth(b), flat_=.4)
    for x, z in ((-.16, -.22), (.12, -.34), (.20, -.14)): g += slab(star(6, .065, .025), .03, cloth(b)).at(x=x, y=-.36, z=z)
    return g


def masque(): 
    m = Mat('#c8303a', gloss=.6); g = ball(.50, .34, .56, m, nu=28, nv=18) + tuft((0, -.30, .06), (0, -.48, .0), (0, -.50, -.10), .14, m, flat_=1) + patchy_((.30, .13), '#2a0a12').at(y=-.34, z=-.28) + sum([tuft((x, -.35, -.20), (x, -.42, -.22), (x, -.38, -.34), .045, BONE, flat_=1) for x in (-.16, -.06, .06, .16)], None) + sum([tuft((s * .20, -.33, -.36), (s * .24, -.43, -.30), (s * .24, -.40, -.10), .055, BONE, flat_=1) for s in (-1, 1)], None)
    for s in (-1, 1): g += ball(.13, .05, .085, flat('#1a0a10')).at(x=s * .20, y=-.32, z=.14, ry=s * 16) + ball(.05, .03, .05, glow('#ffd23a')).at(x=s * .19, y=-.36, z=.14) + tube([(s * .04, -.37, .20), (s * .20, -.37, .32), (s * .38, -.27, .34)], [.04, .07, .02], GOLD) + tube([(s * .24, -.10, .46), (s * .42, -.16, .66), (s * .44, -.14, .94)], [.10, .085, .008], BONE)
    return g.at(rz=-16)


def patchy_(r, c): return slab([(math.cos(a) * r[0], math.sin(a) * r[1]) for a in np.linspace(0, TAU, 19)[:-1]], .04, Mat(c, ol=.3))
def epauliere(): return (pauldron('spike', metal('#6a7488', .5), GOLD, 2.0)).at(x=-.10, z=.05) + (pauldron('round', metal('#6a7488', .5), GOLD, 1.35)).mirx().at(x=.30, y=-.46, z=-.42) + tube([(-.16, -.20, .05), (.0, -.46, -.10), (.22, -.62, -.30)], .050, LEATHER, flat_=.5)
def tablier():
    l = leather('#a8603a'); g = slab([(-.24, .78), (.24, .78), (.30, .40), (.52, .28), (.50, -.62), (.40, -.72), (-.40, -.72), (-.50, -.62), (-.52, .28), (-.30, .40)], .10, l, bevel=.03) + tube([(-.22, 0, .76), (-.16, .10, 1.02), (0, .12, 1.10), (.16, .10, 1.02), (.22, 0, .76)], .040, LEATHER, flat_=.6) + sum([tube([(s * .50, 0, .18), (s * .70, .08, .06), (s * .82, .04, -.14)], .036, LEATHER, flat_=.6) for s in (-1, 1)], None)
    g += rbox(.62, .07, .36, leather('#8a4a2c'), .03).at(y=-.07, z=-.22) + sum([ball(.030, .03, .030, GOLD).at(x=x, y=-.115, z=z) for x in (-.27, 0, .27) for z in (-.07, -.37)], None) + wp(hammer(.34, STEEL, None, .62), 12).at(x=-.16, y=-.12, z=-.06) + tube([(.14, -.10, -.20), (.18, -.12, .16)], .030, IRON, seg=8) + ring(.07, .028, IRON).at(rx=90).at(x=.19, y=-.12, z=.22)
    return (g + emblem('flame', Mat('#ffb04a', glow=.4), .16).at(y=-.07, z=.42)).at(rz=-14)


def bouclierb(): return shield('round', '#3f79cf', metal('#cfe3f5', .6), 'star', 1.5) + sum([shard(.34, .10, '#8fe8ff').at(ry=a).at(x=math.sin(math.radians(a)) * .36, z=math.cos(math.radians(a)) * .36, y=.06) for a in range(0, 360, 45)], None)
def diademe(): return ring(.60, .050, GOLD, seg=40).at(rx=10) + sum([tuft((math.sin(a) * .60, -math.cos(a) * .58, .02), (math.sin(a) * .63, -math.cos(a) * .62, h_ * .55), (math.sin(a) * .60, -math.cos(a) * .58, h_), .060, GOLD, flat_=.6) + ball(r, r * .8, r * 1.2, Mat(c, glow=.45, gloss=1)).at(x=math.sin(a) * .62, y=-math.cos(a) * .63, z=.10) for a, h_, r, c in ((-1.0, .34, .050, '#ff8ad0'), (-.52, .50, .060, '#b46bff'), (0, .74, .10, '#7ae0ff'), (.52, .50, .060, '#b46bff'), (1.0, .34, .050, '#ff8ad0'))], None) + tube([(-.55, -.22, -.06), (-.30, -.52, -.20), (0, -.62, -.24), (.30, -.52, -.20), (.55, -.22, -.06)], .018, GOLD, seg=6) + ball(.055, .04, .08, Mat('#7ae0ff', glow=.45, gloss=1)).at(y=-.63, z=-.33)
def astral():
    m = metal('#3a3f9a', .7); t = metal('#ffe08a', .8); g = armor_(m, t, 'wing', None) + slab(star(5, .17, .08), .05, Mat('#fff0a0', glow=.9)).at(y=-.30, z=.30)
    for x, z, k in ((-.20, .14, .05), (.18, .12, .06), (.02, .06, .045), (-.16, .42, .04), (.20, .44, .05)): g += slab(star(4, k, k * .35), .03, Mat('#cfe4ff', glow=.9)).at(x=x, y=-.285, z=z)
    return g + skirt(cloth('#2a2c78'), z1=-.34, trim=t)


def trefle():
    g = tube([(.02, .02, -.10), (.10, 0, -.50), (-.02, 0, -.92)], [.045, .050, .060], Mat('#3f8a2e'), seg=8)
    for i in range(4):
        P = [(.40 * math.sin(t) ** 3 * 1.05, (.30 * math.cos(t) - .12 * math.cos(2 * t) - .05 * math.cos(3 * t)) + .40) for t in np.linspace(0, TAU, 33)[:-1]]
        g += (pillow(P, .11, Mat('#4fc83f', gloss=.5, glow=.1)) + tube([(0, -.10, .08), (0, -.13, .48)], .016, Mat('#b8f08a', ol=0), seg=5)).at(ry=45 + 90 * i)
    return g + ball(.07, .09, .07, GOLD).at(y=-.06) + slab(star(4, .15, .05), .04, glow('#fff6b0')).at(x=.42, y=-.2, z=.46)


def boussole(): return lathe([(.62, -.10), (.68, -.04), (.68, .06), (.60, .12)], GOLD, seg=36, soft=False).at(rx=90) + slab(disc(.57, 36), .10, Mat('#f6ecd0', fur=.1)).at(y=-.09) + sum([rbox(.035, .03, .11, flat('#5a3a28'), .008).at(z=.46).at(ry=a).at(y=-.16) for a in range(0, 360, 45)], None) + slab([(-.085, 0), (0, .46), (.085, 0)], .05, Mat('#e0303a', gloss=.6), bevel=.012).at(ry=28).at(y=-.18) + slab([(-.085, 0), (.085, 0), (0, -.46)], .05, metal('#5a78b0', .6), bevel=.012).at(ry=28).at(y=-.18) + ball(.07, .05, .07, GOLD).at(y=-.21) + ring(.12, .04, GOLD).at(rx=90).at(z=.82) + lathe([(.07, 0), (.07, .10)], GOLD, soft=False).at(z=.64)
def clochette(): return lathe([(.05, .82), (.20, .80), (.30, .62), (.36, .30), (.44, .08), (.56, -.02), (.54, -.08)], metal('#ffcf5a', .8), seg=34) + lathe([(.50, -.02), (.02, -.01)], flat('#5a3410')).at(z=-.05) + ball(.13, .13, .13, BRONZE).at(z=-.16, y=-.06) + lathe([(.375, -.03), (.40, 0), (.375, .03)], metal('#e08a2a', .6), seg=34).at(z=.28) + tube([(.15 * math.cos(a), 0, .15 * math.sin(a) + .92) for a in np.linspace(-.3, math.pi + .3, 12)], .04, GOLD, seg=8) + tuft((-.05, -.05, .86), (-.34, -.10, 1.0), (-.52, -.10, .80), .12, cloth('#4f8fe0'), flat_=.3) + tuft((.05, -.05, .86), (.34, -.10, 1.0), (.52, -.10, .80), .12, cloth('#4f8fe0'), flat_=.3) + slab(star(5, .14, .06), .04, Mat('#fff6d0', glow=.5)).at(y=-.40, z=.44)
def sablierb(): return lathe([(.34, 0), (.36, .25), (.07, .52), (.36, .80), (.34, 1.05)], Mat('#d8c8ff', gloss=1, glow=.25), seg=26) + lathe([(.30, .02), (.28, .18), (.02, .36)], glow('#8ff4ff')).at(y=-.14) + sum([lathe([(.46, 0), (.50, .05), (.46, .12)], metal('#8a6ad8', .7), soft=False, seg=6).at(z=z) for z in (-.10, 1.04)], None) + sum([tube([(x, -.18, 0), (x * 1.1, -.20, .52), (x, -.18, 1.05)], .045, metal('#8a6ad8', .7)) for x in (-.42, .42)], None) + cog_(.16, GOLD, 8, .06).at(y=-.34, z=.52) + ball(.07, .07, .07, Mat('#8ff4ff', glow=.5, gloss=1)).at(z=1.24)
def scarabee():
    b = metal('#2aa8a0', .8); g = ball(.38, .22, .46, b).at(z=-.06) + ball(.30, .20, .17, metal('#3f6ad8', .8)).at(z=.42, y=-.02) + ball(.17, .14, .12, b).at(z=.60, y=-.02) + tube([(0, -.23, .26), (0, -.25, -.08), (0, -.18, -.50)], .016, GOLD, seg=6) + ball(.10, .06, .10, Mat('#ff8a2a', glow=.5, gloss=1)).at(z=.84) + ring(.12, .030, GOLD).at(rx=90).at(z=.84)
    for s in (-1, 1):
        for i, (z, L) in enumerate(((.30, .40), (.02, .46), (-.26, .42))): g += tube([(s * .30, -.02, z), (s * (.34 + L * .5), -.06, z + .14 - .12 * i), (s * (.34 + L * .8), -.04, z - .06 - .10 * i)], [.05, .04, .018], GOLD, seg=8)
        g += tube([(s * .10, -.04, .66), (s * .20, -.06, .78), (s * .12, -.06, .86)], [.035, .03, .02], GOLD) + slab([(0, 0), (.24, .20), (.66, .26), (.58, .06), (.64, -.10), (.28, -.16)], .035, Mat('#f0c84a', gloss=.5), bevel=.01).at(sc=(s, 1, 1)).at(x=s * .24, y=.16, z=.10)
    return g


def masquer():
    g = pillow([(-.62, .22), (-.40, .36), (-.14, .28), (0, .20), (.14, .28), (.40, .36), (.62, .22), (.60, -.06), (.44, -.26), (.20, -.24), (0, -.08), (-.20, -.24), (-.44, -.26), (-.60, -.06)], .16, Mat('#4a2a7a', gloss=.6)) + sum([tuft((x, .02, .24), (x * 1.3, .0, .60), (x * 1.9, .0, .92 - abs(x) * .4), .14, Mat(c, fur=.4), flat_=.3) for x, c in ((-.34, '#3fb0a8'), (-.17, '#e0508a'), (0, '#ffc23a'), (.17, '#e0508a'), (.34, '#3fb0a8'))], None)
    for s in (-1, 1): g += slab([(-.17, .0), (-.06, .10), (.12, .10), (.20, .02), (.08, -.09), (-.10, -.09)], .05, flat('#140a20')).at(sc=(s, 1, 1)).at(x=s * .29, y=-.155, z=.05) + tube([(s * .10, -.17, .04), (s * .24, -.19, .18), (s * .42, -.17, .18), (s * .52, -.14, .06), (s * .38, -.17, -.07), (s * .20, -.18, -.06), (s * .10, -.17, .04)], .022, GOLD, seg=6)
    return (g + ball(.07, .05, .09, Mat('#ff4a7a', glow=.5, gloss=1)).at(y=-.18, z=.22)).at(ry=-8)


def des():
    def d(c, pips): return rbox(.60, .60, .60, Mat(c, gloss=.7), .09) + sum([ball(.060, .02, .060, flat('#fff8e0')).at(x=x, y=-.30, z=z) for x, z in pips[0]], None) + sum([ball(.060, .060, .02, flat('#fff8e0')).at(x=x, y=y, z=.30) for x, y in pips[1]], None) + sum([ball(.02, .060, .060, flat('#fff8e0')).at(x=.30, y=y, z=z) for y, z in pips[2]], None)
    k = .16; F5 = [(-k, -k), (k, k), (-k, k), (k, -k), (0, 0)]; F6 = [(-k, -k), (-k, 0), (-k, k), (k, -k), (k, 0), (k, k)]; F3 = [(-k, -k), (0, 0), (k, k)]
    return d('#d8303f', (F5, F6, F3)).at(rz=-36, rx=20).at(x=-.34, z=.0) + d('#3a5ad0', (F6, F3, F5)).at(rz=-20, rx=24, ry=16).at(x=.44, y=-.30, z=.36)


def oeuf():
    m = Mat('#d8482e', scale=1, gloss=.6); g = ball(.44, .42, .58, m, fn=lambda x, y, z: (x * (1 - .18 * max(z, 0)), y * (1 - .18 * max(z, 0)), z), nu=30, nv=20).at(z=.10) + tube([(-.22, -.36, .36), (-.06, -.42, .20), (-.14, -.43, .02), (.04, -.42, -.14)], [.01, .028, .024, .008], glow('#ffd23a'), seg=6) + tube([(-.06, -.42, .20), (.12, -.40, .28)], [.022, .006], glow('#ffd23a'), seg=6)
    for i in range(9): a = i / 9 * TAU; g += tuft((.42 * math.cos(a), .40 * math.sin(a), -.44), (.60 * math.cos(a + .2), .56 * math.sin(a + .2), -.30), (.50 * math.cos(a + .5), .48 * math.sin(a + .5), -.06), .08, GOLD, flat_=.6)
    return g + lathe([(.30, -.54), (.50, -.46), (.52, -.36), (.36, -.30)], metal('#b8863a', .5), seg=26)


def larme(): return lathe([(.02, .66), (.07, .46), (.22, .14), (.34, -.14), (.32, -.40), (.18, -.56), (.01, -.60)], Mat('#6fe0ff', glow=.35, gloss=1), seg=30) + ball(.055, .02, .15, flat('#ffffff')).at(x=-.16, y=-.26, z=-.10, ry=12) + sum([tuft((s * .05, .02, .58), (s * .34, .0, .52), (s * .56, .0, .16), .10, GOLD, flat_=.3) + tuft((s * .16, .06, -.56), (s * .44, .0, -.46), (s * .58, .0, -.10), .10, GOLD, flat_=.3) for s in (-1, 1)], None) + ring(.09, .032, GOLD).at(rx=90).at(z=.76) + ball(.09, .09, .07, GOLD).at(z=-.64)
def soleil(): return sum([tuft((.40 * math.cos(a), 0, .40 * math.sin(a)), (.62 * math.cos(a + .10), -.03, .62 * math.sin(a + .10)), ((.92 if i % 2 == 0 else .74) * math.cos(a + .02), 0, (.92 if i % 2 == 0 else .74) * math.sin(a + .02)), .12 if i % 2 == 0 else .09, GOLD if i % 2 == 0 else Mat('#ff8a2a', gloss=.6), flat_=.5) for i, a in enumerate(np.linspace(0, TAU, 17)[:-1])], None) + ring(.43, .060, GOLD, seg=36).at(rx=90) + ball(.38, .20, .38, Mat('#ffc23a', glow=.6, gloss=1)).at(y=-.04) + slab(star(8, .26, .15), .05, Mat('#fff8d0', glow=.9)).at(y=-.23) + ball(.08, .05, .08, Mat('#ff5a2a', glow=.5, gloss=1)).at(y=-.27)


SHEETS['wpn2'] = [('w_fleau', fleau), ('w_cimeterre', lambda: wp(scim())), ('w_javelots', javelots), ('w_trident', lambda: wp(trident().at(rz=90).at(sc=1.1))), ('w_fouet', fouet), ('w_serpe', serpe), ('w_lanterne', lanterne), ('w_ancre', ancre), ('w_eventail', lambda: eventail().at(ry=14)), ('w_aiguille', lambda: wp(aiguille())), ('w_vide', lambda: wp(lamevide()))]
SHEETS['arm2'] = [('a_mailles', mailles), ('a_cape', cape_ic), ('a_ceinture', ceinture), ('a_kimono', kimono), ('a_casqueaile', lambda: helm('winged', metal('#3f5a94', .6), GOLD).at(rz=26)), ('a_masque', masque), ('a_epaulieres', epauliere), ('a_tablier', tablier), ('a_givre', bouclierb), ('a_diademe', diademe), ('a_constellation', astral)]
SHEETS['rel2'] = [('r_trefle', trefle), ('r_boussole', lambda: boussole().at(ry=-10)), ('r_clochette', lambda: clochette().at(ry=12)), ('r_sablier', sablierb), ('r_scarabee', scarabee), ('r_masque', masquer), ('r_des', des), ('r_oeuf', oeuf), ('r_coeurglace', coeurglace), ('r_larme', larme), ('r_soleil', soleil)]


# accessoires des sorts : même format que les icônes de tir
def piege():
    m = metal('#7d8698', .5); g = ring(.60, .055, m, seg=34).at(rz=0, sc=(1, .62, 1)).at(rx=16)
    for s in (-1, 1):
        for i in range(8): a = math.radians(20 + 20 * i); x, y = .60 * math.cos(a), s * .37 * math.sin(a); g += tuft((x, y, .02 - y * .25), (x * .97, y * .92, .18 - y * .3), (x * .90, y * .70, .36 - y * .3), .072, STEEL, flat_=.6, seg=7)
    return g + slab(disc(.20, 20), .07, Mat('#c8342e', gloss=.5)).at(rx=-74).at(z=-.02) + sum([tube([(s * .60, 0, 0), (s * .82, 0, -.02)], .06, m) + ring(.11, .035, m).at(rx=90).at(x=s * .92, z=-.03) for s in (-1, 1)], None)


def rondin():
    b = wood('#6a3f22'); e = Mat('#e0b070', gloss=.2); g = lathe([(.62, -.30), (.66, -.22), (.64, .0), (.67, .22), (.62, .30)], b, seg=30).at(rx=90) + sum([ring(r, .018, Mat('#a86f3a', ol=.3), seg=30).at(rx=90).at(y=-.315) for r in (.16, .30, .44)], None) + slab(disc(.57, 30), .04, e).at(y=-.30) + ball(.05, .03, .05, Mat('#a86f3a')).at(y=-.32)
    return g + sum([slab([(-.02, 0), (.02, 0), (.008, .30), (-.008, .30)], .03, Mat('#a86f3a', ol=.3)).at(ry=a).at(y=-.325) for a in (20, 130, 250)], None) + ball(.20, .10, .12, Mat('#6fae3a', fur=.5)).at(x=-.36, y=-.22, z=.52)


def harpon():
    m = metal('#8fb4c8', .6); return tube([(-1.0, 0, 0), (.42, 0, 0)], .050, wood('#8a5530'), seg=9) + ring(.065, .03, GOLD).at(ry=90).at(x=.40) + slab([(.42, -.09), (.62, -.24), (.50, -.05), (.98, 0), (.50, .05), (.62, .24), (.42, .09)], .09, m, bevel=.02) + sum([ring(.07, .026, Mat('#d8b070', fur=.5)).at(ry=90).at(x=x) for x in (-.94, -.86, -.78)], None) + tube([(-.98, 0, 0), (-1.10, -.02, -.16), (-.98, -.04, -.30), (-.82, -.02, -.24)], .032, Mat('#d8b070', fur=.5), seg=7)


def bobine():
    c = metal('#d0783a', .7); g = lathe([(.44, -.62), (.48, -.54), (.40, -.46), (.22, -.42)], metal('#4a5270', .6), seg=20, soft=False) + lathe([(.17, -.44), (.15, .44)], metal('#4a5270', .6), seg=16) + sum([ring(.20 - .008 * i, .045, c).at(z=-.34 + .10 * i) for i in range(8)], None) + ring(.27, .085, GOLD, seg=28).at(z=.50) + ball(.20, .20, .20, Mat('#9fe8ff', glow=.8, gloss=1)).at(z=.68)
    return g + sum([bolt_('#ffe14a', .24).at(ry=a).at(x=x, y=-.15, z=z) for a, x, z in ((-50, -.44, .70), (40, .46, .62), (8, .10, 1.06))], None)


def etendard(): return tube([(0, 0, -1.05), (0, 0, .95)], .045, wood('#8a5530')) + ball(.09, .09, .09, GOLD).at(z=1.0) + shard(.26, .06, '#ffd66a').at(z=1.04) + tube([(-.46, -.02, .78), (.46, -.02, .78)], .036, GOLD) + slab([(-.42, .78), (.42, .78), (.42, -.26), (.0, -.52), (-.42, -.26)], .05, cloth('#3a62c8'), bevel=.012).at(y=-.05) + slab([(-.34, .70), (.34, .70), (.34, -.21), (0, -.42), (-.34, -.21)], .03, cloth('#f4f0e4'), bevel=.01).at(y=-.085) + emblem('crown', GOLD, .26).at(y=-.12, z=.26) if False else tube([(0, 0, -1.05), (0, 0, .95)], .045, wood('#8a5530')) + ball(.09, .09, .09, GOLD).at(z=1.0) + shard(.26, .06, '#ffd66a').at(z=1.04) + tube([(-.46, -.02, .78), (.46, -.02, .78)], .036, GOLD) + slab([(-.42, .78), (.42, .78), (.42, -.26), (.0, -.52), (-.42, -.26)], .05, cloth('#3a62c8'), bevel=.012).at(y=-.05) + emblem('sun', GOLD, .30).at(y=-.10, z=.22) + tube([(-.42, -.085, .74), (-.42, -.085, -.26), (0, -.085, -.52), (.42, -.085, -.26), (.42, -.085, .74)], .026, GOLD, seg=6)


def abeille():
    y = Mat('#ffc62e', fur=.4); k = Mat('#3a2418', fur=.3); g = ball(.40, .30, .30, y) + sum([ring(.27 - .05 * abs(i - .5) , .065, k).at(ry=90).at(x=-.06 + .20 * (i - .5) - .08) for i in (0, 1)], None) + ball(.24, .23, .23, y).at(x=.42, z=.05) + ball(.065, .05, .08, flat('#1a1008')).at(x=.54, y=-.19, z=.09) + ball(.022, .02, .025, flat('#fff')).at(x=.55, y=-.235, z=.12) + tuft((-.34, 0, 0), (-.48, 0, -.02), (-.64, 0, -.05), .09, k)
    for s, z in ((-1, .50), (1, .44)): g += ball(.17, .03, .32, Mat('#dff4ff', gloss=1, glow=.2), nu=14).at(ry=-24 - s * 16).at(x=-.10 - s * .10, y=-.06 * s, z=z)
    return g + sum([tube([(.50, s * .05, .24), (.62, s * .08, .40), (.72, s * .08, .42)], .018, k, seg=6) for s in (-1, 1)], None)


def bulle(): return ball(.50, .50, .50, Mat('#4fb8f0', glow=.35, gloss=1)) + sum([tuft((-.30, y, z), (-.62, y * 1.2, z * 1.3), (-1.0, y, z * 1.1), .17, Mat('#7fd8ff', glow=.3, gloss=1), flat_=.7) for y, z in ((0, .18), (0, -.18), (-.2, 0))], None) + ball(.12, .04, .17, flat('#ffffff')).at(x=.14, y=-.44, z=.20, ry=-30) + ball(.08, .08, .08, Mat('#bff0ff', glow=.5, gloss=1)).at(x=.30, y=-.3, z=.52) + ball(.055, .055, .055, Mat('#bff0ff', glow=.5, gloss=1)).at(x=.06, y=-.3, z=.66)
def flocon(): return sum([slab([(-.045, .0), (.045, .0), (.075, .56), (0, .86), (-.075, .56)], .11, Mat('#c8f2ff', glow=.35, gloss=1), bevel=.02).at(ry=60 * i) + sum([slab([(-.03, 0), (.03, 0), (.012, .26), (-.012, .26)], .08, Mat('#8fdcff', glow=.35, gloss=1), bevel=.01).at(ry=s * 52).at(z=.40).at(ry=60 * i) for s in (-1, 1)], None) for i in range(6)], None) + slab(star(6, .20, .15), .15, Mat('#ffffff', glow=.6)) + ring(.24, .04, STEEL).at(rx=90)
def fiole(): return flask('#9be04a', 'round').at(ry=-28)
def chauve():
    k = Mat('#5a1f3f', fur=.4); g = ball(.22, .19, .24, k) + sum([tuft((s * .10, 0, .16), (s * .16, -.02, .32), (s * .17, 0, .44), .075, k) + ball(.045, .03, .05, glow('#ff4a5a')).at(x=s * .085, y=-.18, z=.06) + tuft((s * .05, -.17, -.06), (s * .05, -.20, -.12), (s * .05, -.19, -.18), .022, BONE) for s in (-1, 1)], None)
    for s in (-1, 1): g += slab([(.08, .10), (.42, .46), (.98, .34), (.86, .08), (.70, .14), (.58, -.12), (.42, .02), (.26, -.18), (.08, -.10)], .05, Mat('#a8305a', gloss=.3), bevel=.012).at(sc=(s, 1, 1)).at(y=.04) + tube([(s * .08, .0, .10), (s * .42, -.01, .46), (s * .98, -.01, .34)], [.035, .035, .012], k, seg=7)
    return g


def papillon():
    g = tube([(0, 0, .30), (0, -.04, 0), (0, 0, -.38)], [.05, .075, .02], Mat('#5a2f6e', gloss=.5), seg=9) + sum([tube([(s * .02, -.02, .30), (s * .12, -.04, .52), (s * .22, -.04, .56)], .014, Mat('#5a2f6e'), seg=5) for s in (-1, 1)], None)
    for s in (-1, 1): g += pillow([(.04, .06), (.20, .50), (.58, .66), (.80, .46), (.66, .14), (.30, .0)], .06, Mat('#ff9ae8', glow=.35, gloss=.8)).at(sc=(s, 1, 1)) + pillow([(.04, .0), (.34, -.04), (.56, -.24), (.46, -.52), (.22, -.48), (.07, -.16)], .06, Mat('#b88aff', glow=.35, gloss=.8)).at(sc=(s, 1, 1)) + ball(.10, .03, .12, Mat('#fff2b0', glow=.6)).at(x=s * .54, y=-.06, z=.42) + ball(.06, .03, .07, Mat('#fff2b0', glow=.6)).at(x=s * .36, y=-.06, z=-.28)
    return g


def marmite():
    k = metal('#4a4f60', .5); g = ball(.60, .56, .48, k, fn=lambda x, y, z: (x, y, min(z, .24)), nu=30).at(z=-.06) + ring(.56, .065, k, seg=34).at(z=.20, sc=(1, .94, 1)) + slab(disc(.52, 30), .05, Mat('#f08a2e', glow=.25, gloss=.8)).at(rx=-90).at(z=.19) + sum([ball(r, r, r * .7, Mat(c, gloss=.6)).at(x=x, y=y, z=.24) for x, y, r, c in ((-.22, -.10, .11, '#ffd24a'), (.16, -.20, .10, '#e8402e'), (.06, .10, .12, '#7ac84a'), (.30, .08, .08, '#ffd24a'))], None)
    return g + sum([ring(.13, .04, GOLD).at(rx=90, rz=90).at(x=s * .62, z=.06) for s in (-1, 1)], None) + sum([tube([(x, y, -.40), (x * 1.2, y * 1.2, -.66)], [.07, .05], k) for x, y in ((-.34, -.2), (.34, -.2), (0, .3))], None) + tube([(.20, 0, .20), (.40, .02, .62), (.56, .04, .96)], .042, wood('#a8602e')) + sum([tube([(x, -.1, .34), (x + .07, -.1, .50), (x - .05, -.1, .66), (x + .04, -.1, .84)], [.03, .045, .04, .005], Mat('#fff4e0', glow=.5, ol=.3), seg=7) for x in (-.24, .0)], None)


SHEETS['proj2'] = [('p_trap', piege), ('p_log', rondin), ('p_harpoon', harpon), ('p_coil', bobine), ('p_gear', lambda: cog_(.44, GOLD, 10, .20)), ('p_banner', etendard), ('p_bee', abeille), ('p_bubble', bulle), ('p_flake', flocon), ('p_flask', fiole), ('p_bat', chauve), ('p_butterfly', papillon),
    ('p_arrowThorn', lambda: arrow_(Mat('#a8e05a', glow=.4, gloss=.8), '#e0508a', '#7ad04a')), ('p_arrowMoon', lambda: arrow_(Mat('#dfe8ff', glow=.55, gloss=1), '#8a9aff', '#cfe0ff')), ('p_cauldron', marmite), ('p_thorn', lambda: tuft((-.85, 0, 0), (0, 0, .05), (.95, 0, 0), .17, Mat('#c8506a', gloss=.6), flat_=.8) + sum([ring(.15 - .03 * i, .03, Mat('#7a2a4a')).at(ry=90).at(x=-.5 + .32 * i, z=.02) for i in range(3)], None))]


def sheet(name, out):
    sc = reset(); camera(1024, 1024, 100, base=5.12, tilt=6); sc.cycles.samples = 28; R = Rig(name, 0, 1, .030)
    a = math.radians(6)
    for i, (n, fn) in enumerate(SHEETS[name]):
        g = fn(); v = g.v; h = v[:, 2] * math.cos(a) + v[:, 1] * math.sin(a); lo = np.array([v[:, 0].min(), h.min()]); hi = np.array([v[:, 0].max(), h.max()]); k = 2.16 / max(hi - lo); c = (lo + hi) / 2 * k
        x = -3.84 + 2.56 * (i % 4); z = 3.84 - 2.56 * (i // 4); R.add('root', g.at(sc=k).at(x=x - c[0], z=(z - c[1]) / math.cos(a)))
    R.build(); R.pose({}); render(f'{out}/{name}.base.png')


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for n in sys.argv[2:]: sheet(n, sys.argv[1]); print('ok', n, flush=True)
