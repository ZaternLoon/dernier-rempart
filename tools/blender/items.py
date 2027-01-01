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
