"""Gabarits de décor : neuf silhouettes bien séparées par territoire (et sept nuages), peintes ensuite en img2img.
props_layout.py <travail> <file>   -> props/<env>.base.png et la file de peinture 066_props.json"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw
S, Q = sys.argv[1:3]; N = 1024; K = 2; os.makedirs(S + '/props', exist_ok=True)
INK = (24, 16, 32)


class Pen:
    def __init__(s, seed, bg): s.im = Image.new('RGB', (N * K, N * K), bg); s.d = ImageDraw.Draw(s.im); s.r = np.random.default_rng(seed); s.ox = s.oy = 0
    def at(s, x, y): s.ox, s.oy = x, y; return s
    def poly(s, P, c, w=5): P = [((s.ox + x) * K, (s.oy + y) * K) for x, y in P]; s.d.polygon(P, fill=c); s.d.line(P + [P[0], P[1]], fill=INK, width=w * K, joint='curve') if w else 0
    def blob(s, x, y, rx, ry, c, n=26, j=.08, w=5, pt=0): s.poly([(x + rx * k * math.cos(a), y + ry * k * math.sin(a)) for i in range(n) for a, k in [(i / n * 2 * math.pi, 1 + s.r.uniform(-j, j) + (pt if i % 2 else 0))]], c, w)
    def tone(s, x, y, rx, ry, c): s.blob(x, y, rx, ry, c, 18, .1, 0)


def mix(c, k): return tuple(int(max(0, min(255, v * k))) for v in c)
def grass(p, x, y, w, c, h=34, n=9):
    for i in range(n): u = x - w / 2 + w * i / (n - 1); t = p.r.uniform(-12, 12); p.poly([(u - 6, y), (u + t, y - h * p.r.uniform(.6, 1.1)), (u + 6, y)], c, 2)
def rock(p, x, y, r, c, top=None):
    p.poly([(x - r, y), (x - r * .92, y - r * .5), (x - r * .45, y - r * .98), (x + r * .25, y - r * 1.05), (x + r * .8, y - r * .6), (x + r, y)], c); p.poly([(x - r * .45, y - r * .98), (x + r * .25, y - r * 1.05), (x + r * .1, y - r * .55), (x - r * .5, y - r * .5)], mix(c, 1.25), 2); p.poly([(x + r * .1, y - r * .55), (x + r * .25, y - r * 1.05), (x + r * .8, y - r * .6), (x + r, y), (x + r * .3, y)], mix(c, .7), 2)
    if top: p.blob(x - r * .1, y - r * .98, r * .55, r * .16, top, 18, .14, 3)
def trunk(p, x, y, h, w, c, tw=.5): p.poly([(x - w, y), (x - w * .55, y - h * .25), (x - w * tw, y - h), (x + w * tw, y - h), (x + w * .5, y - h * .25), (x + w * 1.05, y)], c); p.poly([(x + w * .1, y - 4), (x + w * .15, y - h + 4), (x + w * tw - 4, y - h + 4), (x + w * .45, y - h * .25), (x + w * .8, y - 4)], mix(c, .7), 0)
def tree(p, x, y, h, bark, leaf):
    trunk(p, x, y, h * .5, h * .11, bark)
    for dx, dy, r in ((-.24, .55, .2), (.25, .54, .2), (-.02, .74, .27), (0, .5, .18)): p.blob(x + dx * h, y - dy * h, r * h, r * h * .85, leaf, 22, .09)
    p.tone(x - .07 * h, y - .82 * h, .16 * h, .1 * h, mix(leaf, 1.25)); p.tone(x + .2 * h, y - .46 * h, .14 * h, .07 * h, mix(leaf, .72))
def fir(p, x, y, h, leaf, snow):
    trunk(p, x, y, h * .2, h * .06, (110, 74, 50))
    for k, (b, t, w) in enumerate(((.12, .52, .33), (.36, .76, .26), (.58, 1, .18))): p.poly([(x - w * h, y - b * h), (x - w * h * .4, y - (b + .1) * h), (x, y - t * h), (x + w * h * .4, y - (b + .1) * h), (x + w * h, y - b * h), (x + w * h * .3, y - (b - .04) * h), (x - w * h * .3, y - (b - .04) * h)], leaf); p.poly([(x - w * h * .55, y - (b + .12) * h), (x, y - t * h), (x + w * h * .5, y - (b + .13) * h), (x + w * h * .12, y - (b + .19) * h), (x - w * h * .2, y - (b + .1) * h)], snow, 2)
def dead(p, x, y, h, c):
    trunk(p, x, y, h * .6, h * .1, c, .45)
    for a, l, w in ((-58, .46, 11), (-25, .5, 12), (18, .48, 12), (52, .42, 10)):
        a = math.radians(a); bx, by = x, y - h * .55; ex, ey = bx + l * h * math.sin(a), by - l * h * math.cos(a) * .9; p.poly([(bx - w, by), (ex, ey), (bx + w, by)], c, 4); mx, my = (bx + ex) / 2, (by + ey) / 2; p.poly([(mx - 5, my), (mx + .16 * h * math.sin(a + .9), my - .16 * h * math.cos(a + .9)), (mx + 5, my)], c, 3)
def stump(p, x, y, r, c, top): p.poly([(x - r * 1.15, y), (x - r * .8, y - r * .3), (x - r * .75, y - r * .95), (x + r * .75, y - r * .95), (x + r * .8, y - r * .3), (x + r * 1.15, y)], c); p.blob(x, y - r * .95, r * .76, r * .24, top, 24, .02); p.blob(x, y - r * .95, r * .4, r * .12, mix(top, .8), 20, .02, 2)
def column(p, x, y, h, c, top=None):
    p.poly([(x - 52, y), (x - 52, y - 26), (x + 52, y - 26), (x + 52, y)], c); p.poly([(x - 36, y - 26), (x - 33, y - h), (x - 12, y - h - 22), (x + 6, y - h + 8), (x + 33, y - h - 30), (x + 36, y - 26)], c); p.poly([(x + 10, y - 30), (x + 10, y - h + 10), (x + 32, y - h - 22), (x + 34, y - 30)], mix(c, .72), 0)
    for k in (-16, 2): p.d.line([((p.ox + x + k) * K, (p.oy + y - 34) * K), ((p.ox + x + k) * K, (p.oy + y - h + 16) * K)], fill=mix(c, .6), width=4 * K)
    if top: p.blob(x - 6, y - h - 6, 34, 12, top, 16, .15, 3)
def log(p, x, y, w, c, top): p.poly([(x - w, y - 8), (x - w, y - 62), (x + w * .9, y - 62), (x + w * .9, y - 8)], c); p.blob(x + w * .9, y - 35, 20, 28, top, 20, .03); p.blob(x + w * .9, y - 35, 9, 13, mix(top, .75), 16, .03, 2); p.poly([(x - w * .2, y - 60), (x - w * .35, y - 96), (x - w * .2, y - 100), (x, y - 60)], c)
def crystal(p, x, y, h, c, n=5):
    for i in sorted(range(n), key=lambda i: -abs(i - n // 2)): a = (i - n // 2) * .34; l = h * (1 - .22 * abs(i - n // 2)); w = 20; d = np.array([math.sin(a), -math.cos(a)]); t = np.array([math.cos(a), math.sin(a)]); b = np.array([x + (i - n // 2) * 22, y]); q = lambda u, v: tuple(b + t * u + d * v); p.poly([q(-w * .7, 0), q(-w, l * .7), q(0, l), q(w, l * .7), q(w * .7, 0)], c, 4); p.poly([q(0, 2), q(0, l - 4), q(w - 3, l * .7), q(w * .6, 2)], mix(c, .72), 0)
def mush(p, x, y, h, cap, stem): p.poly([(x - h * .12, y), (x - h * .08, y - h * .6), (x + h * .08, y - h * .6), (x + h * .14, y)], stem, 4); p.poly([(x + h * .48 * math.cos(a), y - h * .5 - h * .5 * max(0, math.sin(a)) + 3 * math.sin(9 * a)) for a in np.linspace(math.pi, 0, 18)], cap); [p.blob(x + u * h, y - v * h, h * .07, h * .055, mix(cap, 1.6), 12, .03, 0) for u, v in ((-.2, .68), (.05, .84), (.24, .66))]
def tomb(p, x, y, h, c, a=0): R = lambda u, v: (x + u * math.cos(a) + v * math.sin(a), y - v * math.cos(a) + u * math.sin(a)); w = h * .36; p.poly([R(-w, 0), R(-w, h * .65)] + [R(w * math.cos(t), h * .65 + w * math.sin(t)) for t in np.linspace(math.pi, 0, 12)] + [R(w, 0)], c); p.poly([R(-5, h * .35), R(-5, h * .8), R(5, h * .8), R(5, h * .35)], mix(c, .6), 0); p.poly([R(-20, h * .62), R(-20, h * .7), R(20, h * .7), R(20, h * .62)], mix(c, .6), 0)
def skull(p, x, y, r, c, horn=None):
    if horn: [p.poly([(x + s * r * .6, y - r * 1.1), (x + s * r * 1.7, y - r * 1.5), (x + s * r * 1.9, y - r * 2.1), (x + s * r * 1.2, y - r * 1.85), (x + s * r * .4, y - r * 1.5)], horn, 4) for s in (-1, 1)]
    p.blob(x, y - r, r, r * .85, c, 24, .03); p.poly([(x - r * .55, y - r * .5), (x - r * .45, y), (x + r * .45, y), (x + r * .55, y - r * .5)], c, 4); [p.blob(x + s * r * .4, y - r * .95, r * .24, r * .27, INK, 14, .03, 0) for s in (-1, 1)]; p.poly([(x - 6, y - r * .5), (x, y - r * .7), (x + 6, y - r * .5)], INK, 0)
def cactus(p, x, y, h, c):
    for s, b, t in ((-1, .35, .72), (1, .25, .6)): p.poly([(x, y - b * h), (x + s * .3 * h, y - b * h), (x + s * .34 * h, y - t * h), (x + s * .27 * h, y - (t + .05) * h), (x + s * .19 * h, y - t * h), (x + s * .17 * h, y - (b + .12) * h), (x, y - (b + .12) * h)], c)
    p.poly([(x - .1 * h, y), (x - .12 * h, y - .85 * h), (x, y - h), (x + .12 * h, y - .85 * h), (x + .1 * h, y)], c); [p.d.line([((p.ox + x + k) * K, (p.oy + y - 8) * K), ((p.ox + x + k) * K, (p.oy + y - .88 * h) * K)], fill=mix(c, .65), width=3 * K) for k in (-12, 8)]
def pumpkin(p, x, y, r, c): [p.blob(x + u * r, y - r * .7, r * w, r * .7, k, 24, .02, 4) for u, w, k in ((-.6, .5, mix(c, .85)), (.6, .5, mix(c, .75)), (0, .5, c))]; p.poly([(x - 7, y - r * 1.3), (x - 2, y - r * 1.7), (x + 12, y - r * 1.65), (x + 8, y - r * 1.3)], (96, 120, 50), 4)
def spikes(p, x, y, h, c, glow): [p.poly([(x + u - w, y), (x + u + t - 4, y - h * k), (x + u + t + 5, y - h * k + 6), (x + u + w, y)], c) for u, w, t, k in ((-58, 30, -18, .62), (56, 30, 20, .7), (0, 38, 4, 1))]; [p.poly([(x + u, y - 10), (x + u + 7, y - h * .25), (x + u - 3, y - h * .4), (x + u + 12, y - h * .28), (x + u + 9, y - 10)], glow, 0) for u in (-56, -6, 50)]
def pot(p, x, y, h, c): p.poly([(x - h * .2, y), (x - h * .42, y - h * .5), (x - h * .18, y - h * .82), (x - h * .24, y - h), (x + h * .24, y - h), (x + h * .18, y - h * .82), (x + h * .42, y - h * .5), (x + h * .2, y)], c); p.poly([(x - h * .4, y - h * .56), (x - h * .4, y - h * .44), (x + h * .4, y - h * .44), (x + h * .4, y - h * .56)], mix(c, .6), 0)
def ribs(p, x, y, h, c): [p.poly([(x + k * 40 - 8, y), (x + k * 40 - 34, y - h * (.9 - .12 * abs(k))), (x + k * 40 + 10, y - h * (1 - .12 * abs(k))), (x + k * 40 - 12, y - h * (.8 - .1 * abs(k))), (x + k * 40 + 10, y)], c, 4) for k in (-2, -1, 0, 1, 2)]
def bush(p, x, y, r, c, dot=None):
    for dx, dy, k in ((-.6, .4, .5), (.6, .4, .5), (0, .65, .62)): p.blob(x + dx * r, y - dy * r, k * r, k * r * .85, c, 24, .1)
    p.poly([(x - r, y - 6), (x - r * .6, y - r * .4), (x + r * .6, y - r * .4), (x + r, y - 6), (x, y + 2)], mix(c, .85), 0); p.tone(x - .1 * r, y - .95 * r, .34 * r, .16 * r, mix(c, 1.25))
    if dot: [p.blob(x + p.r.uniform(-.8, .8) * r, y - p.r.uniform(.2, .95) * r, 10, 9, dot, 10, .1, 2) for _ in range(9)]


C = [(170 + 342 * i, y) for y in (318, 656, 992) for i in range(3)]; G = (150, 148, 158)
E = dict(
 prairie=[lambda p: tree(p, 0, 0, 290, (134, 92, 58), (112, 196, 60)), lambda p: bush(p, 0, 0, 110, (96, 180, 56), (255, 180, 210)), lambda p: (column(p, 0, 0, 210, (206, 204, 196), (112, 180, 70)), grass(p, 0, 0, 150, (96, 180, 56))), lambda p: (rock(p, 0, 0, 120, G, (120, 190, 70)), grass(p, 0, 0, 220, (96, 180, 56))), lambda p: (stump(p, 0, 0, 96, (140, 98, 62), (226, 190, 130)), grass(p, 0, 0, 220, (96, 180, 56))), lambda p: log(p, 0, 0, 120, (134, 92, 58), (226, 190, 130)),
          lambda p: (rock(p, -50, 0, 70, G), rock(p, 46, 0, 92, mix(G, 1.08), (120, 190, 70))), lambda p: (grass(p, 0, 0, 200, (96, 180, 56), 110, 13), [p.blob(u, v, 20, 18, c, 12, .15, 3) for u, v, c in ((-70, -96, (255, 210, 70)), (0, -124, (255, 120, 150)), (66, -90, (255, 240, 240)))]), lambda p: bush(p, 0, 0, 90, (120, 200, 70))],
 automne=[lambda p: tree(p, 0, 0, 290, (118, 78, 52), (240, 120, 36)), lambda p: tree(p, 0, 0, 220, (118, 78, 52), (206, 56, 40)), lambda p: bush(p, 0, 0, 105, (232, 142, 40), (200, 50, 40)), lambda p: (rock(p, 0, 0, 120, G, (232, 142, 40)), ), lambda p: (log(p, 0, 0, 120, (118, 78, 52), (226, 180, 120)), mush(p, -70, -56, 60, (214, 60, 44), (244, 230, 206))), lambda p: (pumpkin(p, -40, 0, 70, (246, 138, 32)), pumpkin(p, 66, 0, 46, (250, 160, 50))),
          lambda p: stump(p, 0, 0, 96, (118, 78, 52), (226, 180, 120)), lambda p: column(p, 0, 0, 200, (190, 182, 170), (232, 142, 40)), lambda p: (mush(p, -44, 0, 120, (214, 60, 44), (244, 230, 206)), mush(p, 50, 0, 84, (230, 110, 40), (244, 230, 206)))],
 desert=[lambda p: cactus(p, 0, 0, 280, (84, 160, 84)), lambda p: column(p, 0, 0, 230, (228, 188, 128)), lambda p: rock(p, 0, 0, 120, (214, 150, 92)), lambda p: skull(p, 0, 0, 78, (244, 232, 206), (226, 204, 160)), lambda p: (pot(p, -56, 0, 130, (196, 104, 62)), pot(p, 54, 0, 92, (78, 140, 160))), lambda p: (rock(p, -46, 0, 76, (228, 168, 104)), rock(p, 52, 0, 92, (206, 140, 84))),
         lambda p: [p.poly([(-12, 0), (100 * math.sin(a) - 8, -40 - 110 * math.cos(a)), (16 * math.sin(a) + 12, -6)], (126, 184, 110), 4) for a in (-1.2, 1.2, -.75, .75, -.3, .3, 0)], lambda p: dead(p, 0, 0, 200, (168, 122, 84)), lambda p: cactus(p, 0, 0, 170, (110, 176, 84))],
 neige=[lambda p: fir(p, 0, 0, 300, (60, 128, 128), (240, 248, 255)), lambda p: fir(p, 0, 0, 220, (70, 120, 150), (240, 248, 255)), lambda p: crystal(p, 0, 0, 220, (130, 216, 250)), lambda p: rock(p, 0, 0, 120, (132, 146, 178), (244, 250, 255)), lambda p: stump(p, 0, 0, 96, (118, 90, 84), (244, 250, 255)), lambda p: crystal(p, 0, 0, 140, (160, 200, 255), 3),
        lambda p: bush(p, 0, 0, 95, (206, 228, 246), (214, 60, 70)), lambda p: column(p, 0, 0, 200, (176, 194, 224), (244, 250, 255)), lambda p: (rock(p, -48, 0, 74, (140, 152, 184), (244, 250, 255)), rock(p, 50, 0, 94, (124, 138, 172), (244, 250, 255)))],
 marais=[lambda p: dead(p, 0, 0, 300, (96, 78, 104)), lambda p: (mush(p, -46, 0, 190, (160, 84, 214), (214, 200, 220)), mush(p, 60, 0, 110, (190, 110, 240), (214, 200, 220))), lambda p: tomb(p, 0, 0, 190, (138, 138, 158), .12), lambda p: (tomb(p, -46, 0, 140, (120, 122, 146), -.16), tomb(p, 62, 0, 108, (146, 144, 160), .1)), lambda p: stump(p, 0, 0, 96, (92, 84, 72), (150, 156, 104)), lambda p: (skull(p, -50, 0, 48, (222, 220, 196)), skull(p, 50, 0, 52, (206, 206, 180)), skull(p, 0, -60, 46, (232, 230, 206))),
         lambda p: bush(p, 0, 0, 100, (100, 120, 64), (200, 110, 240)), lambda p: rock(p, 0, 0, 115, (110, 108, 128), (130, 160, 70)), lambda p: (mush(p, -60, 0, 90, (90, 200, 170), (220, 226, 214)), mush(p, 10, 0, 130, (110, 220, 190), (220, 226, 214)), mush(p, 74, 0, 76, (90, 200, 170), (220, 226, 214)))],
 cendres=[lambda p: spikes(p, 0, 0, 290, (62, 54, 72), (255, 130, 30)), lambda p: dead(p, 0, 0, 280, (64, 52, 56)), lambda p: crystal(p, 0, 0, 200, (255, 120, 50)), lambda p: (rock(p, 0, 0, 120, (80, 70, 86)), p.poly([(-50, -6), (-30, -50), (-44, -84), (-22, -52), (10, -40), (-20, -40), (-34, -6)], (255, 140, 36), 0)), lambda p: ribs(p, 0, 0, 170, (226, 210, 184)), lambda p: column(p, 0, 0, 220, (84, 74, 92)),
          lambda p: skull(p, 0, 0, 76, (226, 210, 184), (90, 76, 84)), lambda p: spikes(p, 0, 0, 180, (72, 62, 80), (255, 130, 30)), lambda p: (rock(p, -48, 0, 74, (76, 66, 82)), rock(p, 50, 0, 94, (92, 80, 96)))])
D = dict(
 prairie="round green oak tree, green bush with pink flowers, broken white marble column with moss, grey boulder with moss, tree stump, fallen log, rocks, wild flowers",
 automne="orange maple tree, red maple tree, orange bush with berries, mossy boulder, fallen log with red mushroom, pumpkins, tree stump, ancient stone column, red mushrooms",
 desert="saguaro cactus, broken sandstone egyptian column with carvings, orange sandstone boulder, bull skull with horns, painted clay pots, desert rocks, agave plant, dry dead tree, small cactus",
 neige="snowy fir trees, glowing blue ice crystals, snow covered boulders, snow covered tree stump, frosted bush with red berries, frozen stone column with snow",
 marais="creepy twisted dead tree, giant purple glowing mushrooms, old cracked gravestones, rotten stump with fungus, pile of skulls, thorny swamp bush with purple flowers, mossy rock, teal glowing mushrooms",
 cendres="black obsidian spikes with glowing lava cracks, burnt dead tree with embers, orange fire crystals, black volcanic rock with lava, dragon rib bones, ruined black pillar, horned demon skull")
FOOT = dict(prairie=(96, 176, 52), automne=(206, 120, 40), desert=(232, 190, 120), neige=(232, 242, 255), marais=(104, 124, 60), cendres=(92, 76, 88))


def organic(im, seed):
    """Bords irréguliers et matière : la peinture accroche le relief au lieu de remplir un aplat."""
    from scipy import ndimage as nd
    r = np.random.default_rng(seed); a = np.asarray(im).astype(np.float32); H, W = a.shape[:2]; f = lambda s: (lambda q: q / q.std())(nd.gaussian_filter(r.normal(size=(H, W)), s)); y, x = np.mgrid[0:H, 0:W]
    dx, dy = f(7) * 3.2 + f(22) * 4, f(7) * 3.2 + f(22) * 3; a = np.dstack([nd.map_coordinates(a[..., c], [y + dy, x + dx], order=1, mode='nearest') for c in range(3)]); obj = (a.min(2) < 245)[..., None]
    t = 1 + .11 * f(3) + .10 * f(9) + .07 * f(24); return Image.fromarray(np.clip(np.where(obj, a * t[..., None] + f(4)[..., None] * 9, a), 0, 255).astype('u1'))


jobs = []
for k, L in E.items():
    p = Pen(3, (255, 255, 255))
    for i, ((x, y), f) in enumerate(zip(C, L)):
        f(p.at(x, y)); c = FOOT[k]; grass(p, 0, 4, 190, c, 30, 12); [p.blob(u, 2, 13, 9, mix(c, .8) if k in ('desert', 'neige') else (140, 136, 146), 10, .15, 3) for u in (-84, -50, 76)]
    organic(p.im.resize((N, N), Image.LANCZOS), 7).save(f'{S}/props/{k}.base.png')
    jobs.append(dict(out=f'props/{k}.p2.png', init=f'props/{k}.base.png', bg='#ffffff', strength=.84, steps=28, cfg=7, seed=9, w=N, h=N, prompt=f"set of nine separate fantasy game environment props, {D[k]}, small plants and pebbles around each base, each object isolated on plain white background, 2d side view, hand painted, highly detailed, stylized cartoon, bold clean dark ink outline, cel shading, vibrant colors, professional mobile game art assets", neg="photo, photorealistic, blurry, text, watermark, character, people, face, landscape, ground plane, frame, border, overlapping, drop shadow, grey background"))


def clouds(size=1024, seed=3):
    """Cumulus en volume : chou-fleur de sphères, éclairé d'en haut à gauche, teintes étagées sur fond bleu uni."""
    from scipy import ndimage as nd
    r = np.random.default_rng(seed); Y, X = np.mgrid[0:size, 0:size].astype(np.float32); out = np.ones((size, size, 3), np.float32) * np.array((58, 120, 214), np.float32)
    for cx, cy, w in ((255, 190, 195), (765, 185, 190), (215, 445, 165), (715, 470, 235), (262, 715, 215), (790, 730, 165), (560, 980, 205)):
        h = w * r.uniform(.50, .62); top = r.uniform(-.35, .35); z = np.full((size, size), -1e9, np.float32); B = []
        for u in np.linspace(-.86, .86, 9):
            e = max(.16, 1 - abs(u - top) ** 1.5 * 1.25); q = h * (.24 + .26 * e) * r.uniform(.85, 1.15); B.append((cx + u * w, cy - q * .8 - h * .42 * e * r.uniform(.4, 1), q, 0)); B.append((cx + u * w * .96, cy - q * .45, q * .8, q * .5))
        for x, y, q, d in list(B):
            for _ in range(7): a = r.uniform(-np.pi, 0); k = r.uniform(.28, .5); B.append((x + np.cos(a) * q * .74, y + np.sin(a) * q * .74, q * k, d + q * .55))
        for x, y, q, d in B: z = np.maximum(z, np.where((X - x) ** 2 + (Y - y) ** 2 < q * q, d + np.sqrt(np.maximum(0, q * q - (X - x) ** 2 - (Y - y) ** 2)), -1e9))
        m = (z > -1e8) & (Y < cy + 3 * np.sin(X / 23)); zz = nd.gaussian_filter(np.where(m, z, 0), 2.2); gy, gx = np.gradient(zz); n = np.sqrt(gx ** 2 + gy ** 2 + 1)
        li = np.clip((-gx * .42 - gy * -.0 + gy * .78 + .50) / n * 1.05, -1, 1) - .34 * np.clip((Y - cy + h * .55) / (h * .55), 0, 1); v = nd.gaussian_filter(li, 1.5)
        st = lambda a, b: np.clip((v - a) / (b - a), 0, 1)[..., None]
        c = np.array((150, 184, 232.)) * (1 - st(-.22, -.06)) + np.array((196, 219, 248.)) * st(-.22, -.06); c = c * (1 - st(.10, .24)) + np.array((234, 243, 255.)) * st(.10, .24); c = c * (1 - st(.40, .55)) + 255. * st(.40, .55)
        k = np.clip(nd.gaussian_filter(m.astype(np.float32), 1.2) * 1.6 - .3, 0, 1)[..., None]; out = out * (1 - k) + c * k
    return Image.fromarray(np.clip(out, 0, 255).astype('u1'))


clouds().save(f'{S}/props/clouds.base.png')
jobs.append(dict(out='props/clouds.p2.png', init='props/clouds.base.png', bg='#3a78d6', strength=.62, steps=26, cfg=6.5, seed=5, w=N, h=N, prompt="set of seven separate big fluffy cumulus clouds, puffy volumetric cauliflower shapes, white tops, soft pale blue shadows underneath, plain flat saturated blue background, hand painted, stylized cartoon, highly detailed, professional mobile game art assets", neg="photo, photorealistic, text, watermark, landscape, ground, sun, frame, black outline, face, flat vector icon, simple shape"))
json.dump(jobs, open(Q + '/066_props.json', 'w')); print(len(jobs), 'gabarits')
