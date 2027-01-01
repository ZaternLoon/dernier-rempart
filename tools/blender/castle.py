"""Château évolutif : 6 paliers construits pierre par pierre avec le même kit que les personnages.
castle.py <dossier> tier...  -> castle<t>.base.png, .mask.png (rambardes), .json (positions des emplacements)"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
from parts import emblem, CROSS, sc2

PPU = 88; W, H = 832, 1216           # toile de peinture ; 1 unité = 88 px dans le jeu
FLOOR = 1.98; COL = 1.86


def stones(x0, x1, z0, z1, y, c, rng, bw=.62, bh=.34, skip=None, jut=.03, missing=0.0):
    """Appareil de pierres irrégulières sur une façade."""
    g = Geo(); z = z0; r = 0
    while z < z1 - .02:
        h = min(bh * rng.uniform(.85, 1.15), z1 - z); x = x0 - (bw / 2 if r % 2 else 0)
        while x < x1 - .02:
            w = bw * rng.uniform(.75, 1.3); a, b = max(x, x0), min(x + w, x1)
            if b - a > .10 and not (skip and skip((a + b) / 2, z + h / 2, (b - a) / 2, h / 2)) and rng.random() >= missing:
                k = mix(c, '#3b3550', rng.uniform(0, .20)) if rng.random() < .5 else mix(c, '#fff2d8', rng.uniform(0, .18))
                g += rbox(b - a - .022, .22, h - .022, Mat(k), .045, 2).at((a + b) / 2, y - rng.uniform(0, jut), z + h / 2)
            x += w
        z += h; r += 1
    return g


def wallbox(x0, x1, z0, z1, y0, y1, c): return rbox(x1 - x0, y1 - y0, z1 - z0, Mat(dark(c, .45)), .02, 1).at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)


def arch_open(cx, z0, w, h):
    return lambda x, z, hw, hh: abs(x - cx) < w / 2 + hw * .55 and z0 - .05 < z + hh * .2 < z0 + h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - max(0, abs(x - cx) - hw * .4) ** 2)) + hh * .1


def voussoirs(cx, z0, w, h, y, m, n=9):
    """Encadrement d'arche : piédroits et claveaux."""
    g = Geo(); R = w / 2 + .07; zc = z0 + h - w / 2
    for i in range(n):
        a = math.pi * (i + .5) / n; g += rbox(.20 if i != n // 2 else .28, .20, .26 if i != n // 2 else .36, m, .04, 2).at(rx=0, ry=90 - math.degrees(a)).at(cx + math.cos(a) * R, y, zc + math.sin(a) * R)
    k = int((h - w / 2) / .30)
    for s in (-1, 1):
        for i in range(k): g += rbox(.20 + .05 * (i % 2), .20, .285, m, .04, 2).at(cx + s * R, y, z0 + .15 + i * (h - w / 2) / k)
    return g


def merlons(x0, x1, z, y, c, rng, n, h=.42, th=.34, cap=None, miss=()):
    g = Geo(); w = (x1 - x0) / (2 * n - 1)
    for i in range(n):
        if i in miss: continue
        x = x0 + w * (2 * i + .5); g += rbox(w * 1.02, th, h, Mat(mix(c, '#fff2d8', rng.uniform(0, .15))), .05, 2).at(x, y, z + h / 2)
        if cap: g += rbox(w * 1.16, th * 1.15, .09, cap, .03, 2).at(x, y, z + h + .02)
    return g


def corbels(x0, x1, z, y, c, n):
    g = rbox(x1 - x0 + .16, .62, .17, Mat(lite(c, .12)), .05, 2).at((x0 + x1) / 2, y - .12, z)
    for i in range(n): g += rbox(.20, .40, .24, Mat(dark(c, .08)), .05, 2).at(x0 + (i + .5) * (x1 - x0) / n, y - .12, z - .18)
    return g


def roof(x, z, r, h, c, trim, tiles=7, y=.2, flag=True):
    g = Geo()
    for i in range(tiles):   # rangs d'ardoises évasés
        a = i / tiles; b = (i + 1) / tiles; ra = r * (1 - a) ** 1.12 + .03; rb = r * (1 - b) ** 1.12
        def s(u, v, ra=ra, rb=rb, a=a, b=b, i=i):
            t = u * TAU; rr = (ra + .05) * (1 - v) + rb * v; rr *= 1 + .03 * abs(math.sin(t * (9 - i * .7) + i)); return (math.cos(t) * rr, math.sin(t) * rr, h * (a + (b - a) * v) - .05 * (1 - v) * abs(math.sin(t * (9 - i * .7) + i)))
        g += grid(36, 2, s, Mat(mix(c, '#1a1030', .14) if i % 2 else c, gloss=.15), wrapu=True, capa=True).at(x, y, z)
    g += lathe([(r * 1.02, -.07), (r * 1.06, .0), (r * .98, .05)], trim, seg=26).at(x, y, z) + ball(.09, .09, .13, trim).at(x, y, z + h + .02)
    return g


def tower(x, z0, z1, r, c, rng, trim, cap=None, y=.25, window=True, wc='#ffd27a'):
    g = Geo(); z = z0; k = 0
    while z < z1 - .05:
        h = .34; n = 9
        for i in range(n):
            a = (i + .5 * (k % 2)) / n * TAU
            if math.sin(a) > .35: continue
            q = mix(c, '#3b3550', rng.uniform(0, .18)) if rng.random() < .5 else mix(c, '#fff2d8', rng.uniform(0, .18)); w = TAU * r / n * .97
            g += rbox(w, .18, h - .022, Mat(q), .045, 2).at(y=-r + .05 - rng.uniform(0, .025)).at(rz=math.degrees(a) + 90).at(x, y, z + h / 2)
        z += h; k += 1
    g += lathe([(r * .98, z0), (r * .98, z1)], Mat(dark(c, .4)), soft=False).at(x, y)
    g += lathe([(r * 1.0, -.22), (r * 1.20, -.04), (r * 1.24, .08), (r * 1.16, .12)], Mat(lite(c, .14)), seg=26).at(x, y, z1)
    if window:
        zz = z1 - .85; g += slab([(-.13, -.26), (.13, -.26), (.13, .12), (.07, .24), (0, .28), (-.07, .24), (-.13, .12)], .10, Mat(wc, glow=.4)).at(x, y - r - .03, zz) + slab([(-.2, -.32), (.2, -.32), (.2, .14), (.1, .32), (0, .37), (-.1, .32), (-.2, .14)], .08, Mat(lite(c, .18))).at(x, y - r + .0, zz)
        g += rbox(.03, .06, .5, DARKIRON, .01, 1).at(x, y - r - .09, zz) + rbox(.26, .06, .03, DARKIRON, .01, 1).at(x, y - r - .09, zz + .02)
    if cap == 'merlon':
        for i in range(9):
            a = i / 9 * TAU; g += rbox(.20, .18, .30, Mat(lite(c, .10)), .04, 2).at(y=-r * 1.12).at(rz=math.degrees(a)).at(x, y, z1 + .26)
    return g


def banner(x, z, y, c, emb, trim=GOLD, w=.52, L=1.25):
    P = [(-w / 2, 0), (w / 2, 0), (w / 2, -L), (0, -L + .22), (-w / 2, -L)]
    g = slab(P, .04, Mat(c, fur=.4)).at(x, y, z) + tube([(-w / 2 - .1, 0, 0), (w / 2 + .1, 0, 0)], .035, trim, n=2).at(x, y - .01, z + .02)
    for s in (-1, 1): g += ball(.05, .05, .05, trim).at(x + s * (w / 2 + .11), y - .01, z + .02)
    g += tube([(-w / 2 + .05, 0, -.03), (-w / 2 + .05, 0, -L + .1)], .014, trim, n=2).at(x, y - .035, z) + tube([(w / 2 - .05, 0, -.03), (w / 2 - .05, 0, -L + .1)], .014, trim, n=2).at(x, y - .035, z)
    return g + emblem(emb, trim, .12).at(x, y - .04, z - .48)


def gate(x, z0, w, h, y, m, c, portcullis=True):
    g = slab([(-w / 2, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, math.pi, 12)], .08, Mat('#171222')).at(x, y + .12, z0)
    for i in range(6): xx = -w / 2 + w * (i + .5) / 6; hh = h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - xx * xx)); g += rbox(w / 6 - .015, .10, hh - .02, wood(mix('#8a5a34', '#4a2e1e', (i * 37 % 10) / 14)), .02, 2).at(x + xx, y + .04, z0 + hh / 2)
    for z in (.35, h * .62): g += rbox(w - .04, .05, .11, DARKIRON, .02, 2).at(x, y - .03, z0 + z) + sum([ball(.035, .03, .035, IRON).at(x + xx, y - .06, z0 + z) for xx in np.linspace(-w / 2 + .1, w / 2 - .1, 5)], None)
    return g + ring(.09, .022, GOLD).at(rx=90).at(x + .12, y - .08, z0 + h * .45) + voussoirs(x, z0, w, h, y - .05, m, 9)


TIERS = [
 dict(floors=1, c='#a89a86', roof='#9a5a38', trim=BRONZE, ban='#8a3a2a', wood=True, emb='leaf'),
 dict(floors=2, c='#b0a290', roof='#3f6fb0', trim=BRONZE, ban='#2f62c8', emb='cross'),
 dict(floors=3, c='#b9ae9f', roof='#3566b8', trim=GOLD, ban='#2f62c8', emb='cross', towers=1),
 dict(floors=3, c='#c4bcb4', roof='#8a2f4a', trim=GOLD, ban='#a8263a', emb='sun', towers=2),
 dict(floors=3, c='#d8d4d8', roof='#5a3fa8', trim=GOLD, ban='#6a3fb8', emb='star', towers=2, gems='#b98aff'),
 dict(floors=3, c='#f0e8dc', roof='#d8982e', trim=metal('#ffd24a', .7), ban='#fbf4e4', emb='sun', towers=2, gems='#6fe4ff', royal=True),
]


def castle(t, damaged=False):
    """Renvoie (murs, rambardes, emplacements). Façade dans le plan y≈0, sol en z=0, axe du château en x=0."""
    T = TIERS[t]; rng = np.random.default_rng(40 + t); c = T['c']; n = T['floors']; trim = T['trim']; X = COL * 1.5 + .12; g = Geo(); fr = Geo(); slots = []; ar = Mat(lite(c, .22)); base = 1.16
    miss = .05 if damaged else 0
    top = base + n * FLOOR + .06
    openings = [(cx, base + .12 + k * FLOOR, 1.46, 1.74) for k in range(n) for cx in (-COL, 0, COL)]
    tests = [arch_open(*o) for o in openings] + [arch_open(0, 0, .92, .98)]
    sk = lambda x, z, hw, hh: any(f(x, z, hw, hh) for f in tests)
    g += stones(-X, X, 0, top, 0, c, rng, skip=sk, missing=miss) + wallbox(-X + .05, X - .05, .0, top, .55, .75, c)
    # soubassement taluté
    for s in (-1, 1):
        for i in range(4): w = .58 - i * .09; g += rbox(w, .5, .27, Mat(mix(c, '#3b3550', .12 + .05 * (i % 2))), .06, 2).at(s * (X - .02 + w / 2 - .28), -.06, .135 + i * .26)
    g += gate(0, .02, .92, .98, -.02, ar, c)
    for cx, z0, w, h in openings:   # alcôves : fond sombre chaud, sol, arche
        P = [(-w / 2, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, math.pi, 12)]
        g += slab(P, .06, Mat('#4a3a48', grad=('#6a4a44', '#2a2236'))).at(cx, .42, z0); g += voussoirs(cx, z0, w, h, -.07, ar, 9)
        for q in range(5): g += rbox(rng.uniform(.2, .34), .03, .13, Mat('#5a4654', ol=.3), .03, 1).at(cx + rng.uniform(-.45, .45), .385, z0 + rng.uniform(.5, 1.3))
        slots.append((cx, z0 - .04))
    for k in range(n):              # balcons
        z = base + k * FLOOR; g += corbels(-X, X, z, -.10, c, 9)
        for cx in (-COL, 0, COL):   # rambarde basse devant les pieds des héros
            if T.get('wood'): fr += rbox(1.5, .09, .09, wood('#8a5a34'), .03, 2).at(cx, -.46, z + .40) + sum([rbox(.09, .09, .36, wood('#7a4d2b'), .03, 2).at(cx + d, -.46, z + .22) for d in (-.68, -.34, 0, .34, .68)], None)
            else:
                fr += rbox(1.56, .15, .10, ar, .04, 2).at(cx, -.46, z + .40)
                for d in (-.62, -.31, 0, .31, .62): fr += lathe([(.07, 0), (.045, .05), (.075, .14), (.045, .24), (.065, .28)], Mat(lite(c, .1)), seg=10).at(cx + d, -.46, z + .08)
                if t >= 3: fr += ball(.05, .05, .05, trim).at(cx - .62, -.56, z + .40) + ball(.05, .05, .05, trim).at(cx + .62, -.56, z + .40)
    for k in range(n):
        for s in (-1, 1): g += banner(s * COL / 2, base + k * FLOOR + 1.62, -.30, T['ban'], T['emb'], trim, .40, 1.0) if (t >= 1) else Geo()
    # couronnement : chemin de ronde des archers
    g += corbels(-X - .05, X + .05, top + .02, -.06, c, 11); g += stones(-X - .12, X + .12, top + .10, top + .32, -.14, lite(c, .05), rng, .5, .22)
    fr += merlons(-X - .14, X + .14, top + .32, -.20, lite(c, .10), rng, 7, .40, .30, trim if t >= 4 else None, miss=(2, 5) if damaged else ())
    deck = top + .34
    # donjon et tours derrière le chemin de ronde
    hx = dict(enumerate([1.25, 1.35, 1.35, 1.45, 1.5, 1.55]))[t]; dz = deck + [1.05, 1.1, .95, 1.0, 1.05, 1.15][t]
    bk = stones(-hx, hx, deck - .2, dz, .95, mix(c, '#5a5678', .18), rng, .5, .32, skip=arch_open(0, deck - .2, .7, .98), missing=miss) + wallbox(-hx, hx, deck - .2, dz, 1.1, 1.3, c)
    bk += slab([(-.36, 0), (.36, 0)] + [(math.cos(a) * .36, .62 + math.sin(a) * .36) for a in np.linspace(0, math.pi, 10)], .05, Mat('#ffb850', glow=.45)).at(0, 1.02, deck - .2)
    bk += corbels(-hx, hx, dz, .9, mix(c, '#5a5678', .12), 6)
    if T.get('wood'):
        P = [(-hx - .25, 0), (hx + .25, 0), (0, 1.15)]; bk += slab(P, .5, Mat(T['roof'], wood=.6), bevel=.04).at(0, .85, dz + .06)
        for i in range(5): u = i / 5; bk += tube([(-(hx + .28) * (1 - u), .56, dz + .10 + 1.15 * u), ((hx + .28) * (1 - u), .56, dz + .10 + 1.15 * u)], .030, wood('#6b3f22'), n=2)
    else:
        bk += merlons(-hx - .05, hx + .05, dz + .08, .86, mix(c, '#5a5678', .10), rng, 5, .30, .26); rr = .95 + .05 * t; bk += tower(0, dz - .1, dz + .30, .78, mix(c, '#5a5678', .10), rng, trim, None, 1.25, False) if t >= 2 else Geo(); bk += roof(0, dz + (.36 if t >= 2 else .25), rr, 1.05 + .06 * t, T['roof'], trim, y=1.25)
    tw = T.get('towers', 0)
    for s in (-1, 1):
        if tw or t == 1:
            r = .52 + .06 * tw; zt = deck + [.0, .50, .72, .85, .95, 1.05][t]; bk += tower(s * (X - .22), deck - .3, zt, r, mix(c, '#5a5678', .06), rng, trim, None, .9); bk += roof(s * (X - .22), zt + .12, r * 1.25, 1.0 + .10 * tw + .03 * t, T['roof'], trim, y=.9, tiles=6)
        if tw > 1:  # tourelles d'angle sur la façade
            for k in range(3): z = base + k * FLOOR; g += tower(s * (X + .10), z - .15, z + FLOOR - .25, .30, lite(c, .06), rng, trim, None, .02, k == 1)
    if T.get('gems'):
        gm = Mat(T['gems'], glow=.65, gloss=1)
        for k in range(n + 1): g += ball(.10, .08, .13, gm).at(-COL / 2, -.50, base + k * FLOOR + .02) + ball(.10, .08, .13, gm).at(COL / 2, -.50, base + k * FLOOR + .02) + ring(.13, .025, trim, seg=16).at(rx=90).at(-COL / 2, -.46, base + k * FLOOR + .02) + ring(.13, .025, trim, seg=16).at(rx=90).at(COL / 2, -.46, base + k * FLOOR + .02)
        bk += lathe([(.08, 0), (.17, .2), (.13, .45), (.002, .75)], gm, seg=6, soft=False).at(0, 1.25, dz + 1.45 + .06 * t)
    if T.get('royal'):
        for cx in (-COL, 0, COL): g += emblem('sun', trim, .13).at(cx, -.30, top - .16)
        for s in (-1, 1): bk += slab(star(8, .26, .13), .06, glow('#fff0b0')).at(s * (X - .22), .9, deck + 2.52)
    fz = [1.05 + 1.22, 1.1 + .25 + 1.13, .95 + .36 + 1.20, 1.0 + .36 + 1.26, 1.05 + 1.95, 1.15 + 2.15][t]; sz = zt + .12 + 1.0 + .10 * tw + .03 * t + .1 if t else 0
    flags = [(0, deck + fz)] + ([(s * (X - .22), sz + (.4 if t == 5 else 0)) for s in (-1, 1)] if t >= 1 else [])
    return bk + g, fr, dict(slots=slots, deck=deck, flags=flags, X=X, top=top, torches=[(s * .88, 1.05) for s in (-1, 1)], windows=[(0, deck + .3)])


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for a in sys.argv[2:]:
        dmg = a.endswith('d'); t = int(a.rstrip('d')); sc = kit.reset(); g, fr, info = castle(t, dmg); R = Rig('castle', 0, 1, .030); R.joint('front', 'root', (0, 0, 0)); R.add('root', g); R.add('front', fr); R.build(); R.pose({})
        k = 1.28 if t < 4 else 1.17; kit.camera(W, H, PPU * k, base=.25, tilt=7); sc.cycles.samples = 24; kit.set_mode(0.0); nm = f'{out}/castle{a}'; kit.render(nm + '.base.png')
        lo, hi = kit.bounds(R); print(a, 'hauteur', round(float(hi[1]), 2), 'largeur', round(float(hi[0] - lo[0]), 2), flush=True)
        kit.bind_rest(R, W, H, PPU * k); kit.set_mode(1.0); sc.cycles.samples = 1; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01; sc.render.film_transparent = False; kit.render(nm + '.mask.png')
        ca = math.cos(math.radians(7)); sa = math.sin(math.radians(7)); P = lambda x, z, y=0: [round(W / 2 + x * PPU * k, 1), round(H - (.25 + z * ca + y * sa) * PPU * k, 1)]
        json.dump(dict(k=k, w=W, h=H, ground=P(0, 0), slots=[P(x, z, .0) for x, z in info['slots']], deck=P(0, info['deck'], .2), deckHalf=info['X'] * PPU * k, flags=[P(x, z, 1.0) for x, z in info['flags']], torches=[P(x, z, -.3) for x, z in info['torches']]), open(nm + '.json', 'w'))
