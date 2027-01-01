"""Habillage d'interface : champs de distance -> relief -> éclairage peint (or, acier, bois, pierre), rendu en 3× puis réduit.
ui.py <textures> <sortie>   -> un PNG par élément + ui.json (marges 9-slice)"""
import sys, os, json, math
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SS = 3; TAU = math.tau
hx = lambda h: np.array([int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def sst(a, b, x): t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
mixc = lambda a, b, t: hx(a) * (1 - t) + hx(b) * t
L = np.array([-.42, -.72, .62]); L = L / np.linalg.norm(L)
MATS = dict(gold=['#3d1a08', '#8a4a10', '#d48a18', '#f7bf3a', '#ffe68a', '#fffbe0'], steel=['#1c2234', '#46506a', '#8592ac', '#b9c6d8', '#e6eef6', '#ffffff'], bronze=['#2c1008', '#6a3416', '#a8602c', '#d08a48', '#f0bd80', '#fff0d0'],
            wood=['#1c0e08', '#3f2212', '#6b3d1f', '#8a5530', '#b07a48', '#d8a870'], stone=['#1e1c2c', '#45435c', '#6f6d88', '#9896ae', '#c2c2d2', '#ecebf4'],
            rare=['#0a1c4a', '#174a9c', '#2f86e8', '#6fbcff', '#bfe6ff', '#ffffff'], epique=['#24083f', '#5c1e9a', '#9b45e6', '#cf8cff', '#edd0ff', '#ffffff'], mythique=['#3f0614', '#9a1630', '#e83a52', '#ff8290', '#ffd0d0', '#ffffff'], legend=['#4a1a02', '#b0560a', '#ff9a14', '#ffce4a', '#fff0a0', '#ffffff'])


def lut(name, v): c = np.array([hx(h) for h in MATS[name]]); x = np.clip(v, 0, 1) * (len(c) - 1); i = np.minimum(x.astype(int), len(c) - 2); f = sst(.25, .75, x - i)[..., None]; return c[i] * (1 - f) + c[i + 1] * f


_n = {}
def noise(h, w, s, seed=1):
    k = (h, w, s, seed)
    if k not in _n: a = nd.gaussian_filter(np.random.default_rng(seed).normal(size=(h, w)), s, mode='wrap'); _n[k] = a / a.std()
    return _n[k]


class Cv:
    """Toile : coordonnées en px finaux, origine au centre."""
    def __init__(s, w, h): s.w, s.h = w, h; W, H = w * SS, h * SS; y, x = np.mgrid[0:H, 0:W]; s.x = (x + .5) / SS - w / 2; s.y = (y + .5) / SS - h / 2; s.rgb = np.zeros((H, W, 3)); s.a = np.zeros((H, W))
    def put(s, rgb, a):
        a = np.clip(a, 0, 1)[..., None]; A = s.a[..., None]; o = a + A * (1 - a); s.rgb = np.where(o > 1e-4, (np.broadcast_to(rgb, s.rgb.shape) * a + s.rgb * A * (1 - a)) / np.maximum(o, 1e-4), 0); s.a = o[..., 0]; return s
    def fill(s, sd, rgb, al=1.0, soft=.5): return s.put(rgb, sst(soft, -soft, sd) * al)
    def shadow(s, sd, dy=5, blur=6, al=.5): m = nd.gaussian_filter((np.roll(sd, int(dy * SS), 0) < 0).astype(float), blur * SS / 2); return s.put(hx('#0a0612'), m * al)
    def relief(s, sd, w, mat, ink=2.2, rnd=True, gain=1.0, base=.52, n=.035):  # bourrelet sur le bord d'une forme pleine
        if ink: s.fill(sd - ink, hx('#150c1c'))
        t = np.clip(-sd / w, 0, 1); h = (np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) if rnd else t) * w; gy, gx = np.gradient(nd.gaussian_filter(h, SS * .5), 1 / SS); k = np.sqrt(gx ** 2 + gy ** 2 + 1); d = (-gx * L[0] - gy * L[1] + L[2]) / k
        v = base + (d - L[2]) * .78 * gain; sp = np.clip((d - .86) / .14, 0, 1) ** 2 * .35; return s.fill(sd, np.clip(lut(mat, v + sp + n * noise(*sd.shape, 7)), 0, 1))
    def tex(s, sd, im, tint=(1, 1, 1), al=1.0, sc=1.0, off=(0, 0)):
        H, W = sd.shape; h, w = im.shape[:2]; yy = ((np.arange(H) / SS / sc + off[1]) % h).astype(int); xx = ((np.arange(W) / SS / sc + off[0]) % w).astype(int); return s.fill(sd, np.clip(im[yy][:, xx] * np.array(tint), 0, 1), al)
    def inner(s, sd, w, al=.55, c='#07040c', dy=3): m = sst(-w, 0, np.maximum(sd, np.roll(sd, int(dy * SS), 0))) ** 1.4; return s.put(hx(c), m * (sd < 0) * al)
    def save(s, p):
        f = lambda a: a.reshape(s.h, SS, s.w, SS, -1).mean((1, 3)); A = f(s.a); C = f(s.rgb * s.a[..., None]) / np.maximum(A, 1e-4); im = Image.fromarray((np.clip(np.dstack([C, A]), 0, 1) * 255 + .5).astype('u1'), 'RGBA'); im.save(p, optimize=True); return im


def rr(x, y, w, h, r): qx = np.abs(x) - w / 2 + r; qy = np.abs(y) - h / 2 + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def notch(x, y, w, h, c):  # rectangle aux coins concaves (cartouche héraldique)
    d = rr(x, y, w, h, 2); return np.maximum(d, c - np.hypot(np.abs(x) - w / 2, np.abs(y) - h / 2))
def circ(x, y, cx, cy, r): return np.hypot(x - cx, y - cy) - r
def band(sd, a, b): return np.abs(sd + (a + b) / 2) - (b - a) / 2
def curve(x, y, P, R):
    P = np.array(P, float); n = len(P); d = np.full(x.shape, 1e9)
    for i in range(n - 1):
        (x0, y0), (x1, y1) = P[i], P[i + 1]; dx, dy = x1 - x0, y1 - y0; t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - x0 - t * dx, y - y0 - t * dy) - (R[i] * (1 - t) + R[i + 1] * t))
    return d
def poly(x, y, P):
    d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool); n = len(P)
    for i in range(n):
        (x0, y0), (x1, y1) = P[i], P[(i + 1) % n]; dx, dy = x1 - x0, y1 - y0; t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - x0 - t * dx, y - y0 - t * dy))
        if y0 != y1: ins ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return np.where(ins, -d, d)
def spiral(cx, cy, r0, r1, a0, a1, n=26): return [(cx + (r0 + (r1 - r0) * i / n) * math.cos(a0 + (a1 - a0) * i / n), cy + (r0 + (r1 - r0) * i / n) * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def gem(c, cx, cy, r, mat, cut=8):
    a = np.arctan2(c.y - cy, c.x - cx); q = np.hypot(c.x - cx, c.y - cy); k = math.pi / cut; sd = q * np.cos((a + k) % (2 * k) - k) - r; c.fill(sd - 2, hx('#150c1c')); f = np.floor((a + k) / (2 * k)); sh = .45 - .30 * np.sin(f * 2 * k) - .10 * np.cos(f * 2 * k); sh = np.where(q * np.cos((a + k) % (2 * k) - k) < r * .52, .66 - (c.y - cy) / r * .22, sh); c.fill(sd, lut(mat, sh)); return c.fill(circ(c.x, c.y, cx - r * .32, cy - r * .36, r * .15), np.ones(3), .95)


OUT = {}; D = ''
def save(c, n, m=None): c.save(f'{D}/{n}.png'); OUT[n] = dict(w=c.w, h=c.h, slice=m)


def frames(T):
    # --- cadre de fenêtre (centre ajouré, posé sur une texture répétée)
    c = Cv(360, 360); sd = notch(c.x, c.y, 330, 330, 22); c.shadow(np.maximum(sd, -(sd + 46)), 7, 9, .6); ring = np.maximum(sd, -(sd + 40)); c.fill(ring - 2.5, hx('#150c1c')); c.tex(ring, T['wood'], (1.05, .95, .92)); c.put(hx('#0c0610'), sst(-26, -40, sd) * (sd > -40) * .65)
    c.relief(band(sd, 0, 13), 6.5, 'gold'); c.relief(band(sd, 34, 41), 3.5, 'gold', 1.8); m = np.clip(1 - (-sd - 41) / 16, 0, 1) * (sd < -41); c.put(hx('#050308'), m ** 2 * .6); save(c, 'win_frame', [90, 90, 90, 90])
    # --- ornement de coin (à retourner pour les quatre coins)
    c = Cv(150, 150); X, Y = c.x + 75, c.y + 75; S = []
    for fl in (0, 1):
        f = (lambda P: [(q, p) for p, q in P]) if fl else (lambda P: P); S += [curve(X, Y, f([(30, 30), (52, 20), (80, 17), (104, 22)] + spiral(108, 35, 13, 3, -1.2, 3.9)), [8, 7.5, 6.5, 5.5] + list(np.linspace(5, 2.4, 27))), curve(X, Y, f([(48, 34), (64, 44), (80, 42)] + spiral(80, 52, 10, 2, -1.4, 2.6)), [6, 5.5, 4.6] + list(np.linspace(4.2, 2, 27)))]
    sd = np.minimum.reduce(S); sd = np.minimum(sd, poly(X, Y, [(14, 30), (30, 14), (50, 34), (34, 50)])); c.shadow(sd, 4, 5, .6); c.relief(sd, 6, 'gold'); gem(c, 30 - 75, 30 - 75, 13, 'rare', 8); save(c, 'win_corner')
    # --- médaillon haut de fenêtre
    c = Cv(190, 96); S = [curve(c.x, c.y, [(s * 20, 6), (s * 48, -4), (s * 70, 6)] + [(s * p, q) for p, q in spiral(70, 16, 10, 2, -1.5, 3.2)], [9, 7, 5] + list(np.linspace(4.5, 2, 27))) for s in (-1, 1)]; sd = np.minimum.reduce(S + [circ(c.x, c.y, 0, 2, 30)]); c.shadow(sd, 4, 5, .6); c.relief(sd, 7, 'gold'); gem(c, 0, 2, 20, 'mythique', 8); save(c, 'win_crest')
    # --- encadrés
    c = Cv(120, 120); sd = rr(c.x, c.y, 112, 112, 16); c.fill(sd, hx('#0d0a1a'), .74); c.inner(sd, 20, .7, dy=5); c.put(hx('#8fa0d8'), np.exp(-((sd + 1.6) / 1.1) ** 2) * (c.y > 0) * .28); c.relief(band(sd, 0, 4), 2, 'bronze', 1.4); save(c, 'inset', [36, 36, 36, 36])
    c = Cv(120, 120); sd = rr(c.x, c.y, 110, 110, 18); c.shadow(sd, 4, 6, .5); c.tex(sd, T['velvet'], (.92, .95, 1.15)); g = (c.y + 55) / 110; c.put(hx('#9fb4ff'), (1 - g) * .10 * (sd < 0)); c.put(hx('#06040e'), g * .34 * (sd < 0)); c.relief(band(sd, 0, 6), 3, 'gold', 2); save(c, 'plate', [38, 38, 38, 38])
    c = Cv(260, 260); nz = noise(780, 780, 14, 4) * 1.6 + noise(780, 780, 4, 5) * .7; sd = rr(c.x, c.y, 244, 244, 12) + nz; c.shadow(sd, 5, 7, .5); c.fill(sd - 1.8, hx('#3a2012')); c.tex(sd, T['parch'], (1.02, 1.0, .96)); c.put(hx('#7a4618'), np.exp(-np.clip(-sd, 0, 99) / 13) * .75 * (sd < 0)); save(c, 'parch', [56, 56, 56, 56])
    c = Cv(140, 90); sd = rr(c.x, c.y, 130, 78, 18); c.shadow(sd, 4, 6, .5); c.fill(sd, hx('#140e22'), .93); c.relief(band(sd, 0, 4.5), 2.2, 'gold', 1.6); save(c, 'tooltip', [34, 34, 34, 34])
    # --- compteur de ressource
    c = Cv(200, 64); sd = rr(c.x, c.y, 190, 50, 25); c.shadow(sd, 4, 5, .5); c.fill(sd, hx('#120c1e'), .9); c.inner(sd, 16, .7, dy=4); c.relief(band(sd, 0, 5.5), 2.7, 'gold', 2); save(c, 'pill', [44, 44, 30, 30])
    # --- barre supérieure / dock
    c = Cv(512, 150); sd = rr(c.x, c.y - 8, 560, 150, 10); sd = np.maximum(sd, -(c.y + 60)); c.shadow(sd, -6, 9, .55); c.tex(sd, T['wood'], (.95, .88, .9)); c.put(hx('#0a0510'), np.clip((c.y + 40) / 110, 0, 1) * .55 * (sd < 0)); c.relief(np.abs(c.y + 54) - 6, 6, 'gold'); c.relief(np.abs(c.y + 38) - 2, 2, 'gold', 1.3); save(c, 'dock')


BT = dict(green=('#1f5a1c', '#3f9a2a', '#74d048', '#c6ff8a'), gold=('#8a4a0a', '#d98a14', '#ffc23a', '#fff0a0'), blue=('#14306e', '#2a62c0', '#55a2f4', '#bfe6ff'), red=('#6a1016', '#b82428', '#ee5a48', '#ffc0a0'), grey=('#2c2c3a', '#565668', '#8a8a9c', '#c8c8d6'), purple=('#3a1266', '#7030b8', '#ad66f0', '#ebccff'))


def buttons(T):
    for n, (d, m, l, h) in BT.items():
        c = Cv(200, 100); o = rr(c.x, c.y, 190, 86, 24); c.shadow(o, 5, 6, .6); c.relief(o, 7, 'gold' if n != 'grey' else 'steel', 2.4); b = rr(c.x, c.y, 174, 70, 18); c.fill(b + 0 - 1.6, hx('#150c1c')); g = (c.y + 35) / 70; col = np.where((g < .5)[..., None], hx(l) * (1 - g * 2)[..., None] + hx(m) * (g * 2)[..., None], hx(m) * (2 - g * 2)[..., None] + hx(d) * (g * 2 - 1)[..., None]); c.fill(b, np.clip(col + .012 * noise(*b.shape, 9)[..., None], 0, 1))
        gl = rr(c.x, c.y + 17, 158, 26, 12); c.put(hx(h), sst(1, -3, gl) * .42 * np.clip(1.15 - (c.y + 30) / 30, 0, 1)); c.put(hx(h), np.exp(-((b + 2.2) / 1.2) ** 2) * (c.y < 4) * .75); c.put(hx('#0c0410'), np.exp(-((b + 2.4) / 2.2) ** 2) * (c.y > 12) * .5); save(c, 'btn_' + n, [44, 44, 42, 42])
    for n, (d, m, l, h) in BT.items():
        c = Cv(124, 124); r = np.hypot(c.x, c.y); c.shadow(r - 55, 5, 6, .6); c.relief(r - 55, 8, 'gold' if n != 'grey' else 'steel', 2.4); c.fill(r - 44.5, hx('#150c1c')); g = np.clip((c.y + 43) / 86, 0, 1)[..., None]; c.fill(r - 43, np.where(g < .5, hx(l) * (1 - 2 * g) + hx(m) * 2 * g, hx(m) * (2 - 2 * g) + hx(d) * (2 * g - 1)) * .92); e = (c.x / 33) ** 2 + ((c.y + 22) / 17) ** 2; c.put(hx(h), sst(1.05, .5, e) * .38); c.put(hx(h), np.exp(-((r - 40.5) / 1.3) ** 2) * (c.y < 0) * .6)
        for k in range(8): a = k * TAU / 8 + TAU / 16; q = circ(c.x, c.y, math.cos(a) * 50, math.sin(a) * 50, 2.6); c.relief(q, 2.6, 'gold' if n != 'grey' else 'steel', 1.0, base=.62)
        save(c, 'round_' + n)
    for n, on in (('tab_on', 1), ('tab_off', 0)):
        c = Cv(180, 84); sd = rr(c.x, c.y + 0 + 12, 168, 96, 20); sd = np.maximum(sd, c.y - 41); c.shadow(sd, 3, 5, .4); c.tex(sd, T['velvet'] if on else T['wood'], (1.5, 1.5, 1.9) if on else (.62, .56, .6), off=(0, 0) if on else (0, 255)); c.put(hx('#ffd98a' if on else '#000000'), np.clip(-(c.y) / 42, 0, 1) * (.22 if on else .1) * (sd < 0)); c.relief(np.maximum(band(sd, 0, 7), c.y - 41), 3.5, 'gold' if on else 'bronze', 2); save(c, n, [40, 40, 40, 20])


RAR = dict(commun='steel', rare='rare', epique='epique', legendaire='legend', mythique='mythique')
BGR = dict(commun=('#56607a', '#232838'), rare=('#2f6fc4', '#0e2350'), epique=('#7a38c0', '#260c48'), legendaire=('#d07a18', '#4a1c06'), mythique=('#c42a48', '#3c0616'))


def rarity(T):
    for n, m in RAR.items():
        a, b = BGR[n]; k = list(RAR).index(n)
        c = Cv(140, 140); sd = notch(c.x, c.y, 126, 126, 9) if k > 1 else rr(c.x, c.y, 126, 126, 14); c.shadow(sd, 4, 5, .55); q = np.hypot(c.x, c.y + 8) / 92; c.fill(sd - 1, hx(a) * np.clip(1 - q, 0, 1)[..., None] + hx(b) * np.clip(q, 0, 1)[..., None]); ang = np.arctan2(c.y + 8, c.x); c.put(hx('#ffffff'), (np.abs(((ang * 10 / TAU) % 1) - .5) < .22) * np.clip(1 - q, 0, 1) * (.05 + .03 * k) * (sd < 0)); c.inner(sd + 8, 16, .55); c.relief(band(sd, 0, 9), 4.5, m, 2.2)
        if k > 2: 
            for sx in (-1, 1):
                for sy in (-1, 1): c.relief(circ(c.x, c.y, sx * 57, sy * 57, 7), 7, 'gold', 1.6)
        if k: gem(c, 0, -62 + 2, 6 + k, m, 6 if k < 3 else 8)
        save(c, 'slot_' + n, [46, 46, 46, 46])
        # cadre de carte de héros : fenêtre ajourée
        c = Cv(260, 340); sd = notch(c.x, c.y, 244, 324, 16) if k > 1 else rr(c.x, c.y, 244, 324, 18); ring = np.maximum(sd, -(sd + 15)); c.shadow(ring, 5, 7, .6); c.relief(band(sd, 0, 15), 7, m, 2.6); c.relief(band(sd, 12, 17), 2.5, 'gold', 1.5); mm = np.clip(1 - (-sd - 17) / 22, 0, 1) * (sd < -17); c.put(hx('#06040c'), mm ** 2 * .55)
        pl = np.maximum(sd + 17, 84 - c.y); c.fill(pl, hx('#120c1e'), .86); c.relief(np.maximum(np.abs(c.y - 84) - 3, sd + 16), 3, 'gold', 1.5)
        for sx in (-1, 1):
            if k > 1: c.relief(curve(c.x, c.y, [(sx * 112, -152), (sx * 92, -150), (sx * 74, -144)] + [(sx * p, q) for p, q in spiral(74, -136, 8, 2, -1.6, 3)], [8, 6, 4.5] + list(np.linspace(4, 2, 27))), 5, 'gold', 1.8)
        if k: gem(c, 0, -152, 9 + 1.5 * k, m, 6 if k < 3 else 8)
        save(c, 'card_' + n, [60, 60, 60, 96])
        c = Cv(44, 44); gem(c, 0, 0, 16, m, 6 if k < 3 else 8); save(c, 'gem_' + n)


def bars(T):
    c = Cv(180, 52); o = rr(c.x, c.y, 172, 42, 21); c.shadow(o, 3, 4, .5); hole = rr(c.x, c.y, 156, 26, 13); c.a *= sst(-1, 1, hole); c.relief(np.maximum(o, -hole), 5, 'gold', 2.2); c.put(hx('#08050e'), sst(.5, -.5, hole) * .30 * sst(0, -10, hole + 6) * 0); save(c, 'bar_frame', [30, 30, 24, 24])
    c = Cv(160, 160); o = rr(c.x, c.y, 150, 150, 12); hole = rr(c.x, c.y, 124, 124, 7); c.inner(hole, 10, .75); m = np.maximum(o, -hole); c.relief(m, 7, 'gold', 2.0); save(c, 'pic_frame', [34, 34, 34, 34])
    c = Cv(180, 52); hole = rr(c.x, c.y, 160, 30, 15); c.fill(hole, hx('#100a1a'), .94); c.inner(hole, 12, .8); save(c, 'bar_back', [30, 30, 24, 24])
    for n, (d, m, l, h) in dict(red=('#7a0f1a', '#d22a34', '#ff6a5a', '#ffd0c0'), green=('#1c5a1a', '#45ae2e', '#8ee85a', '#e4ffb8'), blue=('#15357a', '#2f74dc', '#6fc0ff', '#d4f2ff'), gold=('#8a4a0a', '#e49a1c', '#ffd450', '#fff6c0'), purple=('#3f1470', '#8a3ad8', '#c98aff', '#f4dcff')).items():
        c = Cv(72, 30); b = rr(c.x, c.y, 72, 28, 12); g = np.clip((c.y + 14) / 28, 0, 1)[..., None]; c.fill(b, np.where(g < .45, hx(l) * (1 - g / .45) + hx(m) * g / .45, hx(m) * (1 - (g - .45) / .55) + hx(d) * (g - .45) / .55)); c.put(hx(h), sst(.5, -1.5, rr(c.x, c.y + 6.5, 58, 7, 3.5)) * .62); save(c, 'fill_' + n, [14, 14, 14, 14])
    for n, (d, m, l, h) in dict(hp_red=('#7a0f1a', '#e0323a', '#ff7a68', '#ffd8c8'), hp_green=('#1c5a1a', '#4cc032', '#9cf064', '#e8ffc4'), hp_blue=('#15357a', '#3a84ec', '#82ccff', '#def6ff')).items():
        c = Cv(64, 10); g = np.clip((c.y + 5) / 10, 0, 1)[..., None]; c.fill(c.y * 0 - 1, np.where(g < .4, hx(l) * (1 - g / .4) + hx(m) * g / .4, hx(m) * (1 - (g - .4) / .6) + hx(d) * (g - .4) / .6)); c.put(hx(h), (np.abs(c.y + 2.6) < 1) * .55); save(c, n)
    c = Cv(84, 20); o = rr(c.x, c.y, 80, 16, 6); c.fill(o, hx('#150c1c'), .96); c.relief(band(o, 0, 2.6), 1.3, 'bronze', .8); save(c, 'hp_back', [14, 14, 8, 8])
    for n, mt, (d, m, l) in (('ribbon_red', 'gold', ('#5a0c14', '#b0202c', '#e8503e')), ('ribbon_blue', 'gold', ('#10265a', '#2450a4', '#4d8ae4')), ('ribbon_gold', 'bronze', ('#7a3e08', '#d08a18', '#ffcf58'))):
        c = Cv(460, 110)
        for s in (-1, 1): X = c.x * s; t = poly(X, c.y, [(140, -18), (222, -18), (200, 12), (222, 44), (140, 44)]); c.shadow(t, 4, 5, .5); c.fill(t - 2.2, hx('#150c1c')); c.fill(t, mixc(d, m, .35)); c.fill(np.maximum(band(t, 4, 7), 0 * t - 1), mixc(d, l, .55), .8); f = poly(X, c.y, [(140, 30), (172, 30), (172, 44)]); f = poly(X, c.y, [(150, 30), (176, 30), (150, 46)]); c.fill(f, hx(d) * .5)
        body = np.maximum(rr(c.x, c.y + 6, 354, 64, 6), -1e9); c.shadow(body, 5, 6, .55); c.fill(body - 2.4, hx('#150c1c')); g = np.clip((c.y + 38) / 64, 0, 1)[..., None]; c.fill(body, hx(l) * (1 - g) + hx(m) * g); c.put(hx(d), np.clip((c.y - 6) / 24, 0, 1) * .6 * (body < 0)); c.put(hx('#ffffff'), sst(1, -3, rr(c.x, c.y + 24, 338, 16, 8)) * .16); c.relief(band(body, 5, 9), 2, mt, 1.2)
        save(c, n, [170, 170, 50, 50])
    # jauge de réglage, cases, badge de niveau, point de notification, podium
    c = Cv(56, 56); c.shadow(np.hypot(c.x, c.y) - 22, 4, 4, .5); c.relief(np.hypot(c.x, c.y) - 22, 10, 'gold', 2.2); gem(c, 0, 0, 10, 'rare', 8); save(c, 'knob')
    for n, on in (('check_on', 1), ('check_off', 0)):
        c = Cv(64, 64); o = rr(c.x, c.y, 54, 54, 12); c.shadow(o, 3, 4, .5); c.relief(o, 6, 'gold', 2); i = rr(c.x, c.y, 40, 40, 7); c.fill(i, hx('#120c1e')); c.inner(i, 10, .7)
        if on: c.relief(curve(c.x, c.y, [(-15, 0), (-4, 12), (18, -18)], [5, 6, 4.5]), 5, 'gold', 2, base=.62)
        save(c, n)
    for n, mt, cc in (('badge_blue', 'gold', ('#4d8ae4', '#14306e')), ('badge_red', 'gold', ('#ee5a48', '#6a1016')), ('badge_grey', 'steel', ('#8a8a9c', '#2c2c3a'))):
        c = Cv(72, 80); o = poly(c.x, c.y, [(-30, -32), (0, -36), (30, -32), (30, 8), (18, 26), (0, 36), (-18, 26), (-30, 8)]) - 1; c.shadow(o, 3, 4, .5); c.relief(o, 5, mt, 2.2); i = o + 7; c.fill(i - 1, hx('#150c1c')); g = np.clip((c.y + 30) / 60, 0, 1)[..., None]; c.fill(i, hx(cc[0]) * (1 - g) + hx(cc[1]) * g); c.put(np.ones(3), (i < -2) * (c.x + c.y < -10) * .14); save(c, n)
    c = Cv(40, 40); c.relief(np.hypot(c.x, c.y) - 15, 9, 'mythique', 2.2, base=.45); c.fill(np.minimum(rr(c.x, c.y + 3, 4.5, 12, 2), circ(c.x, c.y, 0, 7, 2.6)), np.ones(3)); save(c, 'dot')
    c = Cv(300, 84); e = np.hypot(c.x / 140, (c.y - 2) / 30) - 1; e2 = np.hypot(c.x / 140, (c.y - 14) / 30) - 1; c.shadow(e2 * 30, 4, 8, .6); body = np.minimum(np.minimum(e, e2), np.maximum(np.abs(c.x) - 140, np.abs(c.y - 8) - 6)) * 30; c.fill(body - 2, hx('#150c1c')); c.fill(body, lut('gold', .30 + .25 * np.cos(c.x / 140 * 3))); c.fill(e * 30, lut('gold', .62 + .2 * np.cos(c.x / 60 + 1))); i = (np.hypot(c.x / 126, (c.y - 2) / 25) - 1) * 25; c.fill(i, hx('#243058')); c.inner(i, 14, .6); save(c, 'podium')
    # curseur de ciblage et flèche de sélection d'emplacement
    c = Cv(96, 110); o = poly(c.x, c.y, [(-34, -44), (34, -44), (34, -2), (0, 44), (-34, -2)]) - 3; c.shadow(o, 4, 5, .5); c.relief(o, 7, 'gold', 2.4); i = o + 9; c.fill(i - 1, hx('#150c1c')); g = np.clip((c.y + 40) / 80, 0, 1)[..., None]; c.fill(i, hx('#9cf064') * (1 - g) + hx('#1f5a1c') * g); c.relief(np.minimum(rr(c.x, c.y + 14, 9, 36, 3), rr(c.x, c.y + 14, 36, 9, 3)), 4, 'gold', 1.8, base=.7); save(c, 'pin')


if __name__ == '__main__':
    tx = {k: np.array(Image.open(f'{sys.argv[1]}/tex_{k}.png').convert('RGB').resize((512, 512), Image.LANCZOS)) / 255. for k in ('wood', 'parch', 'stone', 'velvet')}; D = sys.argv[2]; os.makedirs(D, exist_ok=True)
    # velours : motif fondu dans un bleu nuit, pour rester lisible derrière les textes
    tx['velvet'] = np.array([.100, .125, .270]) * (1 - .15) + tx['velvet'] * .15 + (tx['wood'].mean(2, keepdims=True) - tx['wood'].mean()) * .05
    Image.fromarray((np.clip(tx['velvet'], 0, 1) * 255).astype('uint8')).save(f'{D}/../tex_velvet_soft.png')
    for f in (frames, buttons, rarity, bars): f(tx)
    json.dump(OUT, open(f'{D}/ui.json', 'w'), indent=0); print(len(OUT), 'elements')
