"""Effets animés peints par champs de densité : bruit fractal déformé -> rampe de couleurs cel-shading -> flipbook.
fx.py <sortie> [nom...]   -> <nom>.png + <nom>.json (même format d'atlas que les personnages)"""
import sys, os, json, math
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageFilter
TAU = math.tau


# ------------------------------------------------------------------ outils
def sst(a, b, x): t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def grid(w, h): y, x = np.mgrid[0:h, 0:w]; return (x + .5 - w / 2), (y + .5 - h / 2)


class Noise:
    """Bruit de valeur 3D périodique, échantillonné par interpolation cubique."""
    def __init__(s, seed, n=32): s.g = np.random.default_rng(seed).random((n, n, n)).astype('f'); s.n = n; s.g = nd.gaussian_filter(s.g, .55, mode='wrap'); s.g = (s.g - s.g.mean()) / s.g.std() * .22 + .5
    def __call__(s, x, y, z): z = np.full_like(x, z) if np.ndim(z) == 0 else z; return nd.map_coordinates(s.g, [z % s.n, y % s.n, x % s.n], order=1, mode='grid-wrap')
    def fbm(s, x, y, z, o=4):
        v = 0; a = .5; t = 0
        for i in range(o): v = v + a * s(x * 2 ** i + 7 * i, y * 2 ** i + 3 * i, z * 1.5 ** i + i); t += a; a *= .52
        return v / t


def ramp(d, stops, soft=.05):
    """d -> RGBA ; stops = [(seuil, couleur, alpha)] croissants, transitions franches façon peinture."""
    out = np.zeros(d.shape + (4,), 'f'); 
    for k, (th, c, al) in enumerate(stops):
        m = sst(th - soft, th + soft, d)[..., None]; col = np.concatenate([hexc(c), [al]])
        if k == 0: out[..., :3] = col[:3]; out[..., 3:] = m * al
        else: out = out * (1 - m) + col * m * np.where(out[..., 3:] > 0, 1, 1)
    return out


FIRE = [(.16, '#5a1420', .85), (.26, '#b3261a', 1), (.40, '#f0541c', 1), (.56, '#ff9a22', 1), (.72, '#ffd84a', 1), (.88, '#fffbe0', 1)]
ARC = [(.16, '#2a1050', .8), (.27, '#6a24b8', 1), (.42, '#b04cff', 1), (.58, '#ef7bff', 1), (.75, '#ffc4f4', 1), (.9, '#ffffff', 1)]
ICE = [(.16, '#174a8a', .75), (.28, '#2f8fe0', 1), (.44, '#6fd0ff', 1), (.62, '#b8f0ff', 1), (.82, '#ffffff', 1)]
POI = [(.18, '#1c3a14', .7), (.32, '#3f7a1c', .9), (.48, '#7cc42a', .95), (.66, '#c4f04a', 1), (.84, '#f6ffc0', 1)]
HOLY = [(.14, '#c8801a', .55), (.28, '#f5b62c', .85), (.46, '#ffdf6a', 1), (.66, '#fff3b8', 1), (.84, '#ffffff', 1)]
SMOKE = [(.20, '#4a4450', .55), (.34, '#7a7280', .8), (.50, '#a9a0a8', .9), (.68, '#d8d0d2', .95)]
DARK = [(.16, '#0c1a14', .75), (.28, '#145a40', 1), (.44, '#22a86a', 1), (.62, '#7df7a8', 1), (.82, '#eafff0', 1)]
WHITE = [(.14, '#9a9aa8', .6), (.30, '#c8c8d8', .9), (.5, '#ececf4', 1), (.75, '#ffffff', 1)]
ELEC = [(.14, '#2a2a9a', .7), (.28, '#4f7bff', 1), (.46, '#9fd0ff', 1), (.68, '#ffffff', 1)]


def over(a, b):  # b par-dessus a (RGBA droit)
    ab = b[..., 3:]; aa = a[..., 3:]; o = ab + aa * (1 - ab); rgb = (b[..., :3] * ab + a[..., :3] * aa * (1 - ab)) / np.maximum(o, 1e-5); return np.concatenate([rgb, o], -1)


def seg(x, y, x0, y0, x1, y1):  # distance à un segment + abscisse
    dx, dy = x1 - x0, y1 - y0; t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); return np.hypot(x - x0 - t * dx, y - y0 - t * dy), t


def poly(x, y, P):  # distance signée à un polygone (négatif = intérieur)
    d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool); n = len(P)
    for i in range(n):
        (x0, y0), (x1, y1) = P[i], P[(i + 1) % n]; d = np.minimum(d, seg(x, y, x0, y0, x1, y1)[0])
        if y0 != y1: ins ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return np.where(ins, -d, d)


def crystal(x, y, cx, cy, ang, L, w, cols=('#1d5aa8', '#4fb4f0', '#a8ecff', '#ffffff'), a=1.0):
    """Éclat de cristal facetté, encré."""
    c, s = math.cos(ang), math.sin(ang); u = (x - cx) * c + (y - cy) * s; v = -(x - cx) * s + (y - cy) * c
    P = [(0, -w * .55), (L * .22, -w), (L * .70, -w * .62), (L, 0), (L * .70, w * .62), (L * .22, w), (0, w * .55)]; d = poly(u, v, P)
    out = np.zeros(x.shape + (4,), 'f'); body = np.where((v < -w * .12)[..., None], hexc(cols[2]), np.where((v < w * .35)[..., None], hexc(cols[1]), mixc(cols[0], cols[1], .45)))
    hi = (np.abs(v + w * .34 * (1 - u / L)) < w * .10) & (u > L * .1) & (u < L * .8); body = np.where(hi[..., None], hexc(cols[3]), body)
    ink = sst(-2.6, -1.2, d)[..., None]; out[..., :3] = body * (1 - ink) + hexc('#123a70') * ink; out[..., 3] = sst(.8, -.8, d) * a; return out


def mixc(a, b, t): return hexc(a) * (1 - t) + hexc(b) * t


def star4(x, y, cx, cy, r, c='#ffffff', a=1.0):
    u, v = np.abs(x - cx) / r, np.abs(y - cy) / r; d = (u ** .5 + v ** .5); m = sst(1.02, .86, d); g = np.exp(-(u * u + v * v) * 5) * .5
    return np.concatenate([np.broadcast_to(hexc(c), x.shape + (3,)), (np.clip(m + g, 0, 1) * a)[..., None]], -1)


# ------------------------------------------------------------------ effets (chacun : liste d'images RGBA, fps, boucle, mode de fusion)
def explosion(W=340, n=16, pal=FIRE, seed=1, rings=True):
    N = Noise(seed); x, y = grid(W, W); r = np.hypot(x, y) / (W / 2); a = np.arctan2(y, x); fr = []
    for i in range(n):
        t = (i + .6) / n; R = .86 * (1 - (1 - t) ** 3.2); q = N.fbm(x / 42 + 5, y / 42 - t * 1.2, t * 3.0); q2 = N.fbm(x / 20, y / 20 + 9, t * 4)
        rr = r * (1 + .55 * (q - .5)); d = (1 - rr / (R + .03)) * 1.15 + (q - .5) * 1.5 + .15; hole = sst(.28, 1.0, t) * 1.15; d = d - hole * (1.15 - rr / (R + .03) * .55) - (q2 - .45) * hole * 1.6
        d = np.minimum(d, (1.0 - r) * 5); heat = 1 - .45 * t; im = ramp(d * heat + .05, pal)
        sm = ramp((d + .12) * (t > .25) * (1 - sst(.6, 1, t) * .5), SMOKE) if pal is FIRE else im * 0; sm[..., 3] *= .6 * (1 - t); im = over(sm, im)
        if rings:
            w = .035 * (1 - t) + .004; R2 = .97 * (1 - (1 - t) ** 2.2); g = np.exp(-((r - R2) / w) ** 2) * (1 - t) ** 1.2 * .95; im = over(np.concatenate([np.broadcast_to(hexc(pal[-2][1]), x.shape + (3,)), g[..., None]], -1), im)
        for k in range(14):  # braises
            aa = k * 2.399 + seed; rad = (.25 + .72 * (1 - (1 - t) ** 2) * (.6 + .4 * ((k * 37) % 10) / 10)) * W / 2; sz = (5.5 - .25 * (k % 7)) * (1 - t) + .6
            im = over(im, np.concatenate([np.broadcast_to(hexc(pal[-2][1]), x.shape + (3,)), sst(sz, sz * .45, np.hypot(x - math.cos(aa) * rad, y - math.sin(aa) * rad * .95))[..., None]], -1))
        im[..., 3] *= 1 - sst(.82, 1.0, t); fr.append(im)
    return fr, 24, False, 'normal'


def explosion_arcane(): return explosion(340, 16, ARC, 5)
def explosion_shadow(): return explosion(300, 14, DARK, 9)


def ice_burst(W=340, H=300, n=14):
    x, y = grid(W, H); r = np.random.default_rng(4); S = [(a, r.uniform(.62, 1.0), r.uniform(13, 22)) for a in np.linspace(-math.pi * .93, -math.pi * .07, 11)]; r.shuffle(S); fr = []; N = Noise(3)
    for i in range(n):
        t = (i + .8) / n; g = 1 - (1 - min(1, t / .32)) ** 3; fade = 1 - sst(.68, 1, t); im = ramp((1 - np.hypot(x / (W * .5), (y - H * .30) / (H * .24))) * (.5 + N.fbm(x / 30, y / 30, t * 2)) * g * .9, ICE); im[..., 3] *= .55 * fade
        for a, l, w in S: L = l * H * .78 * g * (1 - .12 * sst(.6, 1, t)); im = over(im, crystal(x, y, math.cos(a) * 18, H * .36, a, max(L, 4), w * (.5 + .5 * g), a=fade))
        for k in range(16): aa = -math.pi * (k + .5) / 16; d = g * W * (.20 + .28 * ((k * 7) % 5) / 5) + t * 26; im = over(im, star4(x, y, math.cos(aa) * d, H * .30 + math.sin(aa) * d, 11 * (1 - t) + 1, '#eaffff', fade))
        fr.append(im)
    return fr, 20, False, 'normal'


def bolt_path(r, x0, y0, x1, y1, amp, k=6):
    P = [(x0, y0), (x1, y1)]
    for _ in range(k):
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]): dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); o = r.normal() * amp * L; Q += [((a[0] + b[0]) / 2 - dy / L * o, (a[1] + b[1]) / 2 + dx / L * o), b]
        P = Q
    return np.array(P)


def dist_path(shape, P, wf=None):
    im = np.zeros(shape, bool); h, w = shape
    for a, b in zip(P[:-1], P[1:]):
        n = int(np.hypot(*(b - a)) * 2) + 2; q = np.linspace(a, b, n); q = q[(q[:, 0] >= 0) & (q[:, 0] < w) & (q[:, 1] >= 0) & (q[:, 1] < h)].astype(int); im[q[:, 1], q[:, 0]] = 1
    return nd.distance_transform_edt(~im) if im.any() else np.full(shape, 1e3)


def lightning(W=240, H=760, n=8):
    r = np.random.default_rng(11); fr = []; x, y = np.mgrid[0:H, 0:W][::-1]
    for i in range(n):
        t = i / (n - 1); P = bolt_path(r, W * .5 + r.uniform(-36, 36), 0, W / 2, H - 46, .075); P[:, 0] = np.clip(P[:, 0], 14 + P[:, 1] * 0, W - 15); d = dist_path((H, W), P); k = (1.25 if i in (0, 2) else 1) * (1 - t) ** .7
        v = np.clip(1 - d / (13 * k + 1), 0, 1) ** .8 + .30 * np.exp(-d / 26) * k
        for b in range(4): s = P[r.integers(8, len(P) - 8)]; e = (s[0] + r.uniform(-95, 95), s[1] + r.uniform(60, 190)); d2 = dist_path((H, W), bolt_path(r, *s, *e, .14, 5)); v = np.maximum(v, np.clip(1 - d2 / (6 * k + .5), 0, 1) * .9 + .14 * np.exp(-d2 / 16) * k)
        g = np.hypot((x - W / 2) / 110, (y - (H - 42)) / 34); v = np.maximum(v, np.clip(1 - g, 0, 1) * 1.15 * k); im = ramp(v, ELEC); im[..., 3] *= 1 if i < n - 2 else .6; fr.append(im)
    return fr, 22, False, 'screen'


def chain(W=320, H=84, n=6):
    r = np.random.default_rng(5); fr = []
    for i in range(n):
        v = np.zeros((H, W))
        for k, w in ((0, 9), (1, 5), (2, 4)): P = bolt_path(r, 0, H / 2, W - 1, H / 2, .055 + .025 * k, 6); P[:, 1] = H / 2 + (H / 2 - 12) * np.tanh((P[:, 1] - H / 2) / (H / 2 - 12)); d = dist_path((H, W), P); v = np.maximum(v, np.clip(1 - d / w, 0, 1) + .25 * np.exp(-d / 14))
        fr.append(ramp(v, ELEC))
    return fr, 24, True, 'screen'


def holy_beam(W=260, H=760, n=14):
    N = Noise(8); x, y = np.mgrid[0:H, 0:W][::-1]; u = (x - W / 2) / (W / 2); v = y / H; fr = []
    for i in range(n):
        t = (i + .5) / n; w = .62 * sst(0, .18, t) * (1 - sst(.55, 1, t)) + .02; q = N.fbm(x / 26., y / 120. - t * 5, t * 2); d = (1 - np.abs(u) / (w * (1 + .10 * np.sin(v * 9 + t * 8)))) * .95 + (q - .5) * .7
        fade = sst(.0, .42, v); b = np.clip(1 - np.hypot(u / (w * 1.5 + .05), (v - .945) / .05), 0, 1) * 1.3; d = np.minimum(np.maximum(d, b), (1 - np.abs(u)) * 4); d *= sst(1.0, .965, v) ; im = ramp(d, HOLY)
        g = np.exp(-(u / (w * 1.25 + .05)) ** 2 * 2) * .32 * sst(1, .93, v) * sst(0, .1, v); im = over(np.concatenate([np.broadcast_to(hexc('#ffd766'), x.shape + (3,)), g[..., None]], -1), im); im[..., 3] *= fade
        for k in range(16): yy = H * ((.95 - t * 1.1 * (.5 + (k % 5) / 6) - k * .13) % 1); im = over(im, star4(x, y, W / 2 + math.sin(k * 2.4 + t * 3) * w * W * .6, yy, 15 * (1 - t) + 3, '#ffffff', (1 - sst(.7, 1, t)) * min(1, yy / 80)))
        fr.append(im)
    return fr, 20, False, 'normal'


def heal(W=260, H=320, n=16, col=('#1f8a3a', '#5fe06a', '#d4ffb8'), seed=3):
    x, y = grid(W, H); fr = []; r = np.random.default_rng(seed); C = [(r.uniform(-.38, .38) * W, r.uniform(.05, .42) * H, r.uniform(11, 22), r.uniform(0, .45)) for _ in range(13)]
    for i in range(n):
        t = (i + .5) / n; im = np.zeros((H, W, 4), 'f'); R = (.16 + .36 * t) * W; d = np.abs(np.hypot(x, (y - H * .36) * 3.1) - R); g = (np.clip(1 - d / 13, 0, 1) + .35 * np.exp(-d / 20)) * (1 - t); im = ramp(g, [(.12, col[0], .5), (.3, col[1], .95), (.7, col[2], 1)])
        gl = np.exp(-((x / (W * .30)) ** 2) * 1.6) * sst(H * .42, H * .10, y) * sst(-H * .5, H * .25, y) * .42 * math.sin(math.pi * t); im = over(np.concatenate([np.broadcast_to(hexc(col[1]), x.shape + (3,)), gl[..., None]], -1), im)
        for cx, cy, s, dl in C:
            q = (t - dl) / .55
            if not 0 < q < 1: continue
            yy = cy - q * H * .62; k = s * math.sin(math.pi * min(1, q * 1.4 + .12)); u, v = np.abs(x - cx), np.abs(y - yy); P = np.minimum(np.maximum(u - k * .30, v - k), np.maximum(u - k, v - k * .30))
            lay = np.zeros((H, W, 4), 'f'); ink = sst(-.5, 1.2, P)[..., None]; c = np.where((y < yy)[..., None], hexc(col[2]), hexc(col[1])); lay[..., :3] = c * (1 - ink) + hexc(col[0]) * ink; lay[..., 3] = sst(3.2, 1.8, P) * (1 - sst(.75, 1, q)); im = over(im, lay)
        fr.append(im)
    return fr, 16, False, 'normal'


def buff(): return heal(260, 320, 16, ('#a86a10', '#ffc63a', '#fff6c4'), 8)


def poison(W=420, H=280, n=16):
    N = Noise(12); x, y = grid(W, H); B = [(math.cos(k * 2.4) * W * .30 * ((k * 5 % 9) / 9 + .2), (k % 4 - 1) * 26 + 20, 50 + (k * 7) % 26) for k in range(12)]; fr = []
    for i in range(n):
        t = i / n; d = np.zeros((H, W))
        for k, (bx, by, br) in enumerate(B): p = TAU * (t + k / 12); d = np.maximum(d, 1 - np.hypot(x - bx - 9 * math.cos(p), (y - by - 7 * math.sin(p)) * 1.25) / (br * (1 + .12 * math.sin(p * 1))))
        q = N.fbm(x / 34 + 1.2 * math.cos(TAU * t), y / 34 + 1.2 * math.sin(TAU * t), 2.); im = ramp(np.sqrt(np.clip(d, 0, 1)) * (.42 + q * .95) * sst(H * .5, H * .36, y), POI, .06); im[..., 3] *= .82
        for k in range(8):
            q_ = (t + k / 8) % 1; bx = math.sin(k * 3.7) * W * .33; by = H * .22 - q_ * H * .55; s = 4 + (k % 3) * 3; rr = np.hypot(x - bx, y - by); ring = sst(s + 1.5, s, rr) - sst(s - 1.8, s - 3, rr) * .75; im = over(im, np.concatenate([np.broadcast_to(hexc('#e2ff7a'), x.shape + (3,)), (ring * math.sin(math.pi * q_))[..., None]], -1))
        fr.append(im)
    return fr, 12, True, 'normal'


def slash(W=320, n=7, pal=WHITE):
    x, y = grid(W, W); fr = []; N = Noise(2)
    for i in range(n):
        t = (i + 1) / n; a1 = -2.25 + 3.5 * sst(0, .62, t); a0 = -2.25 + 3.5 * sst(.18, 1.02, t); a = np.arctan2(y, x + 34); r = np.hypot(x + 34, y * 1.08); s = np.clip((a - a0) / (a1 - a0 + 1e-3), 0, 1); ins = (a > a0) & (a < a1)
        w = 74 * np.sin(np.pi * s ** 1.6) ** .9 * (1 - .35 * t) + .5; R = W * .41; e = (r - (R - w)) / (w + 1e-3); d = np.where(ins & (e > 0) & (r < R + 5), np.clip(e, 0, 1) ** 1.25 * (.55 + .6 * s), 0) * sst(R + 5, R + 1, r)
        d = d * (.78 + .5 * N.fbm(r / 9, a * 2.2, 1)) ; fr.append(ramp(d, pal, .05))
    return fr, 26, False, 'normal'


def slash_red(): return slash(320, 7, [(.14, '#5a0a18', .7), (.30, '#c81e2e', .95), (.5, '#ff6a4a', 1), (.75, '#ffe6c8', 1)])


def hit(W=170, n=6, c0='#ff8a1a', c1='#ffe27a'):
    x, y = grid(W, W); a = np.arctan2(y, x); r = np.hypot(x, y) / (W / 2); fr = []
    for i in range(n):
        t = (i + .7) / n; R = (.30 + .62 * (1 - (1 - t) ** 2)); sp = np.abs(((a * 7 / TAU + .13) % 1) - .5) * 2; sp2 = np.abs(((a * 7 / TAU + .63) % 1) - .5) * 2; L = np.maximum(sp ** 3.2, .62 * sp2 ** 3.2); d = 1 - r / (R * (.26 + .80 * L) + 1e-3); d = np.minimum(d, 1) ; inner = sst(.72, 1.05, t) * 1.1; d2 = np.where(r < inner * R * .9, -1, d)
        im = ramp(d2, [(.03, c0, 1), (.20, c1, 1), (.42, '#ffffff', 1)], .03); im[..., 3] *= 1 - sst(.8, 1.1, t); fr.append(im)
    return fr, 26, False, 'normal'


def hit_ice(): return hit(170, 6, '#2f8fe0', '#b8f0ff')
def hit_magic(): return hit(170, 6, '#8a2ad8', '#f2a8ff')


def smoke(W=220, n=11):
    N = Noise(21); x, y = grid(W, W); B = [(math.cos(k * 1.9) * (.15 + .25 * (k % 3) / 2), math.sin(k * 2.7) * .16, .24 + .08 * (k % 3)) for k in range(9)]; fr = []
    for i in range(n):
        t = (i + .5) / n; d = np.zeros((W, W)); k2 = .48 + .50 * (1 - (1 - t) ** 2)
        for bx, by, br in B: d = np.maximum(d, 1 - np.hypot(x / (W / 2) - bx * k2 * 1.5, y / (W / 2) - by * k2 * 1.3 + .22 * t) / (br * k2 * 1.05))
        q = N.fbm(x / 26, y / 26 + t * 2, t * 2); im = ramp(np.sqrt(np.clip(d, 0, 1)) * (.55 + .75 * q) - sst(.35, 1, t) * (1.05 - q) * .9, SMOKE, .05); lit = np.clip((-y / (W / 2)) * .35 + .12, -.1, .25); im[..., :3] = np.clip(im[..., :3] + lit[..., None] * .5, 0, 1); im[..., 3] *= .9 * (1 - sst(.75, 1, t)); fr.append(im)
    return fr, 18, False, 'normal'


def flame(W=130, H=200, n=12, pal=FIRE, seed=6):
    N = Noise(seed); x, y = np.mgrid[0:H, 0:W][::-1]; u = (x + .5 - W / 2) / (W / 2); v = 1 - (y + .5) / H; fr = []
    for i in range(n):
        t = i / n; f = lambda s: N.fbm(x / 20. + 3 * s, y / 24. + t * 32 * 1.0 * (1 if s == 0 else 1), 4. + s)  # défile d'une période entière
        q = nd.map_coordinates(N.g, [np.full(x.shape, 4.), (y / 22. + t * 8) % 32, (x / 22.) % 32], order=1, mode='grid-wrap'); q2 = nd.map_coordinates(N.g, [np.full(x.shape, 9.), (y / 11. + t * 16) % 32, (x / 11.) % 32], order=1, mode='grid-wrap'); q = .62 * q + .38 * q2
        q1 = nd.map_coordinates(N.g, [np.full(x.shape, 9.), (y / 22. + t * 8 + 32 * 0) % 32, (x / 22.) % 32], order=1, mode='grid-wrap'); sway = (q1 - .5) * v * .7
        w = .62 * np.sin(np.clip(v * 1.05 + .16, 0, 1.15) / 1.15 * np.pi) ** .8 * (1 - v * .45); d = (1 - np.abs(u + sway) / (w + .02)) * .95 + (q - .5) * (.7 + 1.2 * v) - v * .32 + .08; d = np.minimum(np.minimum(d, (v - .10 * u * u / .25) * 8), (1 - np.abs(u)) * 5); fr.append(ramp(d, pal, .05))
    return fr, 14, True, 'normal'


def flame_blue(): return flame(130, 200, 12, [(.16, '#102a6a', .8), (.27, '#1f5fd0', 1), (.42, '#39a8ff', 1), (.6, '#8fe8ff', 1), (.8, '#ffffff', 1)], 6)
def flame_green(): return flame(130, 200, 12, DARK, 6)


def fireball(W=230, H=110, n=8, pal=FIRE, seed=14):
    N = Noise(seed); x, y = np.mgrid[0:H, 0:W][::-1]; cx = W - 54; u = (x - cx) / 46.; v = (y + .5 - H / 2) / 46.; fr = []
    for i in range(n):
        t = i / n; q = nd.map_coordinates(N.g, [np.full(x.shape, 3.), (y / 15.) % 32, (x / 20. + t * 8) % 32], order=1, mode='grid-wrap'); q2 = nd.map_coordinates(N.g, [np.full(x.shape, 7.), (y / 8.) % 32, (x / 10. + t * 16) % 32], order=1, mode='grid-wrap'); q = .6 * q + .4 * q2
        tail = np.clip(-u / 3.5, 0, 1); rad = np.where(u > 0, np.hypot(u, v), np.abs(v) / (1 - tail * .80 + 1e-3) + tail * .78); d = (1 - rad) * 1.35 + (q - .5) * (.45 + 2.0 * tail) ; d = np.minimum(d, (1 - np.abs(v) * 46 / (H / 2)) * 5); d *= sst(0, 24, x); fr.append(ramp(d, pal, .05))
    return fr, 16, True, 'normal'


def meteor(W=340, H=190, n=8):
    """Roche en fusion encrée, entourée de sa traîne de feu."""
    N = Noise(23); r = np.random.default_rng(8); x, y = np.mgrid[0:H, 0:W][::-1]; cx, cy, R = W * .72, H / 2, 60.; u = (x - cx) / 76.; v = (y + .5 - cy) / 76.; fr = []
    ang = np.arctan2(y - cy, x - cx); rr = np.hypot(x - cx, y - cy); edge = R * (1 + .07 * np.sin(3 * ang + 1) + .05 * np.sin(5 * ang + 2) + .03 * np.sin(9 * ang)); m = sst(1.2, -1.2, rr - edge); ink = sst(1.2, -1.2, rr - edge - 4.5)
    P = np.array([(cx + R * 1.1 * math.sqrt(k) * math.cos(a), cy + R * 1.1 * math.sqrt(k) * math.sin(a)) for k, a in zip(r.uniform(0, 1, 15), r.uniform(0, 6.283, 15))]); D = np.sort(np.hypot(x[..., None] - P[:, 0], y[..., None] - P[:, 1]), 2); I = np.argmin(np.hypot(x[..., None] - P[:, 0], y[..., None] - P[:, 1]), 2); gap = D[..., 1] - D[..., 0]
    tone = (.78 + .44 * r.random(15))[I] * (1.12 - .5 * np.clip((x - cx + y - cy) / (2.2 * R) + .3, 0, 1)); rock = hexc('#6a4038')[None, None] * tone[..., None]; bev = sst(11, 5, gap)[..., None] * .35; rock = rock * (1 - bev)
    for i in range(n):
        t = i / n; q = nd.map_coordinates(N.g, [np.full(x.shape, 3.), (y / 20.) % 32, (x / 28. + t * 8) % 32], order=1, mode='grid-wrap'); q2 = nd.map_coordinates(N.g, [np.full(x.shape, 7.), (y / 10.) % 32, (x / 14. + t * 16) % 32], order=1, mode='grid-wrap'); q = .6 * q + .4 * q2
        tail = np.clip(-u / 3.0, 0, 1); rad = np.where(u > 0, np.hypot(u, v), np.abs(v) / (1 - tail * .8 + 1e-3) + tail * .78); d = (1 - rad) * 1.2 + (q - .5) * (.6 + 2. * tail); d = np.minimum(d, (1 - np.abs(v) * 76 / (H / 2)) * 5) * sst(0, 30, x); d = np.minimum(d, .62); o = ramp(d, FIRE, .05)
        g = (.75 + .25 * math.sin(t * 6.283)); cr = sst(5.5, 1.5, gap)[..., None]; hot = sst(2.6, .4, gap)[..., None]; c = rock * (1 - cr) + hexc('#ff6a14') * cr; c = c * (1 - hot * g) + hexc('#fff0a0') * hot * g; c = c + hexc('#ff8a2a') * (sst(14, 0, gap)[..., None] * .22 * g)
        a = o[..., 3:] * (1 - ink[..., None]) + ink[..., None]; b = o[..., :3] * (1 - ink[..., None]) + hexc('#1a0c12') * ink[..., None]; b = b * (1 - m[..., None]) + np.clip(c, 0, 1) * m[..., None]; fr.append(np.dstack([b, a]))
    return fr, 16, True, 'normal'


def orb_arcane(): return fireball(190, 100, 8, ARC, 15)
def orb_holy(): return fireball(190, 100, 8, HOLY, 16)
def orb_soul(): return fireball(190, 100, 8, DARK, 17)
def orb_spirit(): return fireball(190, 100, 8, [(.16, '#123a8a', .8), (.27, '#2f7be8', 1), (.42, '#5fc4ff', 1), (.6, '#c4f2ff', 1), (.8, '#ffffff', 1)], 18)
def orb_spark(): return fireball(190, 100, 8, [(.16, '#4a2ab0', .8), (.27, '#7a5bff', 1), (.42, '#ffe14a', 1), (.6, '#fff5a8', 1), (.8, '#ffffff', 1)], 19)


def breath(W=900, H=300, n=10):
    N = Noise(31); x, y = np.mgrid[0:H, 0:W][::-1]; u = x / W; v = (y + .5 - H / 2) / (H / 2); fr = []
    for i in range(n):
        t = i / n; q = nd.map_coordinates(N.g, [np.full(x.shape, 3.), (y / 34.) % 32, (x / 48. - t * 8) % 32], order=1, mode='grid-wrap'); q2 = nd.map_coordinates(N.g, [np.full(x.shape, 7.), (y / 17.) % 32, (x / 24. - t * 16) % 32], order=1, mode='grid-wrap'); q = .6 * q + .4 * q2
        w = .10 + .78 * sst(-.1, .95, u); d = (1 - np.abs(v + (q2 - .5) * .25 * u) / w) * (1.15 - .42 * u) + (q - .5) * (.5 + 1.5 * u) - sst(.72, 1.0, u) * .9; d = np.minimum(d, (1 - np.abs(v)) * 5); fr.append(ramp(d, FIRE, .05))
    return fr, 16, True, 'normal'


def shock(W=640, H=170, n=10):
    N = Noise(41); x, y = grid(W, H); r = np.hypot(x / (W / 2), y / (H / 2)); a = np.arctan2(y, x); fr = []
    for i in range(n):
        t = (i + .6) / n; R = .95 * (1 - (1 - t) ** 2.4); w = .20 * (1 - t) + .02; q = N.fbm(np.cos(a) * 5 + 9, np.sin(a) * 5 + 9, t * 2); d = 1 - np.abs(r - R * (.92 + .16 * q)) / w; d = np.clip(d, 0, 1) * (1 - t * .7) * (r < .995); im = ramp(d * 1.1, [(.12, '#7a5a3a', .6), (.32, '#c9a06a', .9), (.58, '#f2dcae', 1), (.85, '#ffffff', 1)], .06); im[..., 3] *= 1 - sst(.7, 1, t); fr.append(im)
    return fr, 20, False, 'normal'


def cracks(W=560, H=150, n=1):
    r = np.random.default_rng(6); v = np.zeros((H, W)); ly, lx = np.mgrid[0:H, 0:W]
    for k in range(13):
        a = k / 13 * TAU + r.uniform(-.2, .2); L = r.uniform(.6, .98); P = bolt_path(r, W / 2, H / 2, W / 2 + math.cos(a) * L * W / 2, H / 2 + math.sin(a) * L * H / 2, .10, 5); d = dist_path((H, W), P); q = np.hypot((lx - W / 2) / (W / 2), (ly - H / 2) / (H / 2)); v = np.maximum(v, np.clip(1 - d / (1.2 + 7 * (1 - q)), 0, 1) * (q < L))
    return [ramp(v, [(.14, '#1c1016', .75), (.45, '#ff6a1a', 1), (.8, '#ffe08a', 1)], .08)], 1, False, 'normal'


def tornado(W=340, H=400, n=8):
    x, y = np.mgrid[0:H, 0:W][::-1]; v = y / H; fr = []
    for i in range(n):
        t = i / n; im = np.zeros((H, W, 4), 'f')
        for k in range(7):
            f = (k + .5) / 7; cy = H * (.10 + .80 * f); R = W * (.46 * (1 - f) ** .8 + .10); cx = W / 2 + 12 * math.sin(TAU * (t + f * 1.3)); u = (x - cx) / R; w = (y - cy) / (R * .30 + 8); r = np.hypot(u, w); a = np.arctan2(w, u); s = ((a / TAU - t + k * .37) % 1); th = .22 * np.sin(np.pi * s) ** .7 + .015; d = np.clip(1 - np.abs(r - .86) / th, 0, 1) * (.35 + .75 * s); front = w > 0; d = d * np.where(front, 1, .62); im = over(im, ramp(d, [(.14, '#6a5a4a', .35), (.3, '#b8a88a', .7), (.52, '#efe2c4', .95), (.78, '#ffffff', 1)], .06))
        fr.append(im)
    return fr, 20, True, 'normal'


def circle(W=520):
    """Cercle magique gravé, blanc (teinté en jeu)."""
    x, y = grid(W, W); r = np.hypot(x, y) / (W / 2); a = np.arctan2(y, x); v = np.zeros((W, W))
    for R, w in ((.94, .012), (.88, .006), (.66, .010), (.61, .005), (.30, .008)): v = np.maximum(v, sst(w + .006, w, np.abs(r - R)))
    for n, R, rot in ((3, .64, .52), (3, .64, .52 + math.pi), (4, .30, 0)):
        P = [(math.cos(rot + k * TAU / n) * R * W / 2, math.sin(rot + k * TAU / n) * R * W / 2) for k in range(n)]
        for p, q in zip(P, P[1:] + P[:1]): v = np.maximum(v, sst(2.6, 1.2, seg(x, y, *p, *q)[0]))
    g = np.random.default_rng(3)
    for k in range(18):  # runes
        aa = k / 18 * TAU; cx, cy = math.cos(aa) * .77 * W / 2, math.sin(aa) * .77 * W / 2; c, s = math.cos(aa + math.pi / 2), math.sin(aa + math.pi / 2); pts = [(-6, -10), (6, -10), (-6, 0), (6, 0), (-6, 10), (6, 10), (0, -10), (0, 10)]; 
        for _ in range(3): i, j = g.choice(8, 2, replace=False); p, q = pts[i], pts[j]; v = np.maximum(v, sst(2.3, 1.1, seg(x, y, cx + p[0] * c - p[1] * s, cy + p[0] * s + p[1] * c, cx + q[0] * c - q[1] * s, cy + q[0] * s + q[1] * c)[0]))
    for k in range(6): aa = k / 6 * TAU + .52; v = np.maximum(v, sst(13, 11, np.hypot(x - math.cos(aa) * .64 * W / 2, y - math.sin(aa) * .64 * W / 2)) * .9)
    gl = nd.gaussian_filter(v, 7) * 1.1; al = np.clip(v + gl, 0, 1); return [np.concatenate([np.ones((W, W, 3)), al[..., None]], -1)], 1, False, 'add'


def web(W=300):
    x, y = grid(W, W); v = np.zeros((W, W)); n = 11; A = [k / n * TAU + .1 * math.sin(k * 5) for k in range(n)]
    for a in A: v = np.maximum(v, sst(2.6, 1.0, seg(x, y, 0, 0, math.cos(a) * W * .49, math.sin(a) * W * .49)[0]))
    for R in (.10, .19, .29, .39, .47):
        for p, q in zip(A, A[1:] + [A[0] + TAU]):
            m = (p + q) / 2; P0 = np.array([math.cos(p), math.sin(p)]) * R * W; P2 = np.array([math.cos(q), math.sin(q)]) * R * W; P1 = np.array([math.cos(m), math.sin(m)]) * R * W * .78; pr = P0
            for k in range(1, 6): u = k / 5; c = P0 * (1 - u) ** 2 + 2 * P1 * u * (1 - u) + P2 * u * u; v = np.maximum(v, sst(2.2, .8, seg(x, y, *pr, *c)[0])); pr = c
    sh = nd.gaussian_filter(v, 2.2); rgb = np.ones((W, W, 3)) * hexc('#f4f2ff'); im = np.concatenate([rgb, v[..., None]], -1); return [over(np.concatenate([np.broadcast_to(hexc('#4a3a5a'), (W, W, 3)), np.clip(sh * .9, 0, .7)[..., None]], -1), im)], 1, False, 'normal'


def dome(W=640, H=420):
    x, y = np.mgrid[0:H, 0:W][::-1]; u = (x - W / 2) / (W / 2 - 8); v = (H - 8 - y) / (H - 20); r = np.hypot(u, v); N = Noise(9); rim = np.clip(1 - np.abs(r - .965) / .05, 0, 1); fre = np.clip(r, 0, 1) ** 5 * .5; q = N.fbm(x / 46., y / 46., 1); hx, hy = x / 34., y / 34. * 1.1547; row = np.floor(hy); cx = np.abs(((hx + .5 * (row % 2)) % 1) - .5); hexa = sst(.44, .5, cx) * .25
    al = (rim + fre + hexa * r ** 2 + (q - .45) * .25) * (r < 1.01) * (v > 0); sp = np.exp(-(((u + .45) / .22) ** 2 + ((v - .66) / .10) ** 2)) * .6; al = np.clip(al + sp, 0, 1); rgb = np.ones((H, W, 3)) * (hexc('#8fd0ff') * (1 - rim[..., None]) + rim[..., None]); return [np.concatenate([rgb, al[..., None]], -1)], 1, False, 'add'


def flag(W=150, H=100, n=10, c='#2f62c8', trim='#f2b632', sym='star', seed=0):
    """Fanion flottant : ondulation progressive, plis ombrés, galon et emblème brodés, encrage."""
    SS = 2; w, h = W * SS, H * SS; fr = []; ys, xs = np.mgrid[0:h, 0:w]
    for i in range(n):
        t = i / n; im = np.zeros((h, w, 4), 'f'); u = (xs - 6 * SS) / (w - 18 * SS); ph = u * 7.5 - TAU * t; off = np.sin(ph) * 7.5 * SS * np.clip(u, 0, 1) ** .8 + 5 * SS * u; sh = np.cos(ph) * np.clip(u, 0, 1) ** .6; top = 12 * SS + off; hh = (H - 34) * SS * (1 - .10 * u); v = (ys - top) / hh
        tail = 1 - .24 * (1 - np.abs(2 * v - 1)); d = np.minimum(np.minimum(v, 1 - v) * hh, np.minimum(u, tail - u) * (w - 18 * SS)); ins = d > 0; base = np.broadcast_to(hexc(c), (h, w, 3)).copy(); ed = (d > 5 * SS) & (d < 8.5 * SS); base[ed] = hexc(trim)
        ex, ey = (u - .40) * (w - 18 * SS) / SS / 16, (v - .5) * hh / SS / 16
        if sym == 'star': a = np.arctan2(ey, ex) + math.pi / 2; rr = np.hypot(ex, ey); k = np.abs(((a * 5 / TAU) % 1) - .5) * 2; e = rr < .40 + .60 * k
        elif sym == 'sun': a = np.arctan2(ey, ex); rr = np.hypot(ex, ey); k = np.abs(((a * 8 / TAU) % 1) - .5) * 2; e = (rr < .62) | (rr < .62 + .5 * k ** 1.5)
        else: e = (np.abs(ex) < .24) & (np.abs(ey) < 1) | (np.abs(ey + .15) < .24) & (np.abs(ex) < .8)
        base[e & (d > 9 * SS)] = hexc(trim); lum = 1 + .28 * np.where(sh > .25, .9, np.where(sh < -.35, -1.25, 0)) ; base = np.clip(base * lum[..., None], 0, 1); ink = d < 2.6 * SS; base[ink] = hexc('#1a1226'); im[..., :3] = base; im[..., 3] = ins
        fr.append(np.stack([nd.zoom(im[..., k] * (im[..., 3] if k < 3 else 1), .5, order=1) for k in range(4)], -1)); q = fr[-1]; q[..., :3] /= np.maximum(q[..., 3:], 1e-3)
    return fr, 12, True, 'normal'


FL = dict(flag0=('#4a8a4a', '#e8ddc8', 'cross'), flag1=('#2f62c8', '#f2c04a', 'star'), flag2=('#2f62c8', '#f2c04a', 'sun'), flag3=('#c2262e', '#f2c04a', 'sun'), flag4=('#6a3ab8', '#ffd66a', 'star'), flag5=('#f4ecdc', '#f2a81a', 'sun'))


def val(v, a): return np.concatenate([np.repeat(np.clip(v, 0, 1)[..., None], 3, -1), np.clip(a, 0, 1)[..., None]], -1)  # image grise à teinter


def gouttelette(x, y):
    """Larme : ventre rond, pointe en haut, reflet et bord sombre."""
    t = np.clip((y + 26) / 34, 0, 1); w = 15 * np.where(y < 8, t ** 1.5, np.sqrt(np.clip(1 - ((y - 8) / 15) ** 2, 0, 1))); d = np.where((y > -26) & (y < 23), w - np.abs(x), -5)
    v = .74 + .20 * np.clip(-(x + y - 6) / 24, -1, 1); v = np.maximum(v, sst(5.5, 3.2, np.hypot((x + 5) * 1.3, y - 4))); return val(np.where(d < 2.6, v * .42, v), sst(-.5, .8, d))


def volute(x, y, r):
    """Volute de fumée enroulée : spirale qui s'amincit, cœur clair."""
    a = np.arctan2(y, x); best = np.zeros_like(x)
    for k in range(3):
        th = a + TAU * k; rs = .085 * (th + math.pi) ; w = .15 * np.clip(1.15 - rs, .1, 1); best = np.maximum(best, np.exp(-((r - rs) / w) ** 2) * sst(.95, .62, rs) * (rs > .02))
    core = np.exp(-(r / .24) ** 2); m = np.maximum(best, core); return val(.55 + .45 * np.maximum(best ** 2, core), np.clip(m * 1.15, 0, 1) * sst(1, .82, r))


def bulle(x, y, r):
    """Bulle translucide : liseré net, reflets."""
    rim = np.clip(1 - np.abs(r - .68) / .13, 0, 1); v = .62 + .38 * rim; hl = np.maximum(sst(8, 5, np.hypot(x + 8, (y + 9) * 1.2)), sst(3.6, 2, np.hypot(x - 8, y - 9))); return val(np.maximum(v, hl), np.maximum(np.maximum(rim, hl), .42 * (r < .70)))


# ------------------------------------------------------------------ particules : une planche de petites images peintes
def particles():
    S = 64; x, y = grid(S, S); r = np.hypot(x, y) / (S / 2); P = {}; one = lambda c, a: np.concatenate([np.broadcast_to(hexc(c), (S, S, 3)), np.clip(a, 0, 1)[..., None]], -1)
    P['glow'] = one('#ffffff', np.clip(1 - r, 0, 1) ** 2); P['spark'] = one('#ffffff', np.clip(star4(x, y, 0, 0, 30)[..., 3], 0, 1)); P['dot'] = one('#ffffff', sst(.52, .40, r) + .35 * np.exp(-(r * 2) ** 2))
    P['ember'] = ramp(1 - r * 1.35, FIRE); P['streak'] = one('#ffffff', np.clip(1 - np.abs(y) / (3.6 * (1 - np.abs(x) / 32) + .1), 0, 1) * (np.abs(x) < 31))
    def leaf(c, c2, w=.42):
        u = (x * .8 + y * .6) / 27; v = (-x * .6 + y * .8) / 27; W_ = w * np.sin(np.clip((u + 1) / 2, 0, 1) * math.pi) ** .8; d = (W_ - np.abs(v)) * 27; d = np.where(np.abs(u) < 1, d, -5); col = np.where((v > 0)[..., None], hexc(c), hexc(c2)); col = np.where((np.abs(v) < .045)[..., None], hexc(c) * .6, col); ink = sst(3.2, 1.6, d)[..., None]; return np.concatenate([col * (1 - ink) + hexc(c2) * .35 * ink, sst(-.4, .8, d)[..., None]], -1)
    P['leaf_green'] = leaf('#9ad84a', '#5fa832'); P['leaf_orange'] = leaf('#ffb03a', '#e0701c'); P['leaf_red'] = leaf('#f0603a', '#b8321f'); P['petal'] = leaf('#ffc4dc', '#f08ab4', .6); P['feather'] = leaf('#ffffff', '#dfe4f4', .30)
    sn = np.zeros((S, S))
    for k in range(6): a = k * TAU / 6; sn = np.maximum(sn, sst(3.4, 1.8, seg(x, y, 0, 0, math.cos(a) * 26, math.sin(a) * 26)[0])); [sn := np.maximum(sn, sst(2.8, 1.4, seg(x, y, math.cos(a) * 15, math.sin(a) * 15, math.cos(a + s) * 25, math.sin(a + s) * 25)[0])) for s in (-.42, .42)]
    P['snow'] = one('#eaf8ff', sn + .3 * np.exp(-(r * 2.2) ** 2)); P['flake'] = one('#ffffff', sst(.34, .2, r)); N = Noise(5); q = N.fbm(x / 18, y / 18, 1); P['puff'] = ramp(np.sqrt(np.clip(1 - r * 1.05, 0, 1)) * (.55 + .7 * q), SMOKE); P['ash'] = one('#6a5a62', (q * 1.6 - r * 1.1 > .25) * 1.0)
    P['shard'] = crystal(x, y, -26, 0, 0, 52, 11); rk = np.random.default_rng(2); A = np.sort(rk.uniform(0, TAU, 8)); Q = [(math.cos(a) * 24 * rk.uniform(.7, 1.1), math.sin(a) * 20 * rk.uniform(.7, 1.1)) for a in A]; d = -poly(x, y, Q)
    for nm, c in (('stone', '#a29cb0'), ('wood', '#a8713c')): col = np.where((y * .8 + x * .5 < -2)[..., None], np.clip(hexc(c) * 1.28, 0, 1), np.where((y > 7)[..., None], hexc(c) * .68, hexc(c))); ink = sst(3.6, 2, d)[..., None]; P[nm] = np.concatenate([col * (1 - ink) + hexc('#1a1226') * ink, sst(-.4, .8, d)[..., None]], -1)
    P['bone'] = one('#efe3c4', np.maximum(np.maximum(sst(6, 4.5, seg(x, y, -17, 0, 17, 0)[0]), sst(9, 7.5, np.minimum(np.hypot(np.abs(x) - 20, y - 6), np.hypot(np.abs(x) - 20, y + 6)))), 0)); P['drop'] = gouttelette(x, y); P['wisp'] = volute(x, y, r); P['bubble'] = bulle(x, y, r); P['ring'] = one('#ffffff', np.clip(1 - np.abs(r - .84) / .10, 0, 1)); P['ray'] = one('#ffffff', np.clip(1 - np.abs(x) / (4 + 24 * (y / S + .5)), 0, 1) ** 1.3 * sst(32, -14, y)); P['shadow'] = one('#0c0814', np.clip(1 - np.hypot(x / 31, y / 31), 0, 1) ** .75 * .62); P['zzz'] = one('#ffffff', 0 * x); del P['zzz']
    return P


# ------------------------------------------------------------------ version 1.1.0
WATER = [(.14, '#0f3f7a', .8), (.26, '#1f74c8', .95), (.46, '#45b0f0', 1), (.66, '#9fe6ff', 1), (.84, '#ffffff', 1)]


def bez(p0, c0, c1, p1, n=14):
    u = np.linspace(0, 1, n)[:, None]; p0, c0, c1, p1 = (np.array(q, 'f') for q in (p0, c0, c1, p1)); return [tuple(q) for q in (1 - u) ** 3 * p0 + 3 * u * (1 - u) ** 2 * c0 + 3 * u * u * (1 - u) * c1 + u ** 3 * p1]


def wave(W=560, H=380, n=8):
    """Grande vague qui déferle vers la droite : dos bombé, crête qui s'enroule, creux sombre, écume."""
    y, x = np.mgrid[0:H, 0:W].astype('f'); fr = []; flat = lambda c, al: np.concatenate([np.broadcast_to(hexc(c), x.shape + (3,)), al[..., None]], -1); R = np.random.default_rng(12); F = [(R.uniform(-.5, .5), R.uniform(0, 1)) for _ in range(40)]
    for i in range(n):
        t = i / n; b = 6 * math.sin(TAU * t); q = lambda a, c: (a * W, c * H + b * (1 - c))
        dos = bez(q(0, 1), q(.26, .99), q(.33, .14), q(.58, .09), 28); cre = bez(q(.58, .09), q(.78, .04), q(.95, .17), q(.93, .43), 28); creux = bez(q(.93, .43), q(.88, .27), q(.72, .25), q(.67, .46), 20); bas = bez(q(.67, .46), q(.62, .68), q(.71, .92), q(.93, 1), 20); d = poly(x, y, dos + cre[1:] + creux[1:] + bas[1:]); g = np.clip((y / H - .06 - .10 * np.sin(x / W * 5)) / .94, 0, 1)[..., None]
        col = np.where(g < .5, hexc('#49bcf2') * (1 - g * 2) + hexc('#2b8fe0') * g * 2, hexc('#2b8fe0') * (2 - g * 2) + hexc('#1b62ba') * (g * 2 - 1)); im = np.concatenate([col, sst(.8, -.8, d)[..., None]], -1)
        ins = poly(x, y, creux + bas[1:] + bez(q(.93, 1), q(.60, .98), q(.50, .66), q(.56, .44))[1:] + bez(q(.56, .44), q(.62, .24), q(.80, .20), q(.93, .43))[1:]); im = over(im, flat('#175199', sst(1, -1, np.maximum(ins, d)) * .92))  # creux à l'ombre
        for k in range(6):  # filets d'eau qui montent le long du dos puis s'enroulent
            e = .05 + .075 * k; L = bez((W * (.06 + e * .9), H), (W * (.30 + e * .55), H * .96), (W * (.37 + e * .5), H * (.20 + e * .75) + b), (W * (.59 + e * .18), H * (.13 + e * .72) + b), 26)
            if k < 3: L += bez(L[-1], (W * .76, H * (.07 + e) + b), (W * (.90 - e * .2), H * (.20 + e * .6) + b), (W * (.915 - e * .12), H * .37 + b), 20)[1:]
            m = np.full((H, W), 1e9); al = np.zeros((H, W))
            for j, ((ax, ay), (bx, by)) in enumerate(zip(L[:-1], L[1:])): u = j / (len(L) - 1); dd, _ = seg(x, y, ax, ay, bx, by); v = dd - (1.5 + 4.2 * math.sin(math.pi * min(1, u * 1.05)) * (1 - .09 * k)); al = np.where(v < m, .5 + .5 * math.sin(TAU * (u * 2 - t + k * .37)), al); m = np.minimum(m, v)
            im = over(im, flat('#9fe6ff' if k % 2 else '#d8f6ff', sst(.8, -.8, np.maximum(m, d + 4)) * (.30 + .60 * al)))
        im = over(im, flat('#0f2f6a', sst(.8, -.8, d) * sst(-4.6, -3.2, d) * sst(3, 9, H - y)))
        P = [dos[int(j)] for j in np.linspace(19, 27, 6)] + [cre[int(j)] for j in np.linspace(2, 27, 12)]; fo = np.full((H, W), 1e9)  # écume de la crête
        for j, (cx, cy) in enumerate(P): w = (.34 + .66 * j / (len(P) - 1)) * 26 * (1 + .16 * math.sin(TAU * (t + F[j][1]))); fo = np.minimum(fo, np.hypot(x - cx - F[j][0] * 9, y - cy - 2 + F[j][0] * 8) - w)
        for j in range(9): cx = W * (.68 + .035 * j); w = (15 + 9 * math.sin(math.pi * (j + 1) / 10)) * (1 + .18 * math.sin(TAU * (t + F[j + 20][1]))); fo = np.minimum(fo, np.hypot(x - cx, (y - H + 10) * 1.1) - w)
        sh = np.full((H, W), 1e9)
        for j, (cx, cy) in enumerate(P): sh = np.minimum(sh, np.hypot(x - cx - F[j][0] * 9 + 5, y - cy + 6 + F[j][0] * 8) - (.34 + .66 * j / (len(P) - 1)) * 22)
        c = np.where((sh < 0)[..., None] | (y > H * .9)[..., None], hexc('#ffffff'), hexc('#c4ecfb')); ink = sst(-3.6, -2.2, fo)[..., None]; im = over(im, np.concatenate([c * (1 - ink) + hexc('#2a6fb4') * ink, sst(.8, -.8, fo)[..., None]], -1))
        for j in range(16):  # gouttes projetées vers l'avant
            p = (F[j][1] + t) % 1; cx, cy = P[6 + j % 10]; X = cx + 14 + p * (34 + 40 * (F[j][0] + .5)); Y = cy - 26 * p + 74 * p * p - 10; r = (3.5 + 5 * (j % 3) / 2) * (1 - p * .7); e = np.hypot(x - X, y - Y) - r; im = over(im, np.concatenate([np.where((e < -2)[..., None], hexc('#f4fdff'), hexc('#3f9ad8')), sst(.8, -.8, e)[..., None]], -1))
        fr.append(im)
    return fr, 16, True, 'normal'


VOID = [(.14, '#1a0a3a', .75), (.28, '#4a1f9a', .95), (.46, '#8a3cf0', 1), (.64, '#e07aff', 1), (.82, '#fff0ff', 1)]


def vortex(W=440, n=12):
    """Trou noir : disque qui tourne, bras lumineux, cœur noir cerclé de lumière."""
    N = Noise(23); x, y = grid(W, W); r = np.hypot(x, y) / (W / 2); a = np.arctan2(y, x); fr = []
    for i in range(n):
        t = i / n; tw = a + 5.2 * (1 - r) ** 1.3; arms = .5 + .5 * np.cos(3 * tw - TAU * t); q = N.fbm(np.cos(tw - TAU * t / 3) * 2.6 * r + 4, np.sin(tw - TAU * t / 3) * 2.6 * r + 4, r * 3); d = (arms * .62 + q * .62) * sst(1.0, .55, r) * sst(.17, .30, r)
        im = ramp(d, VOID, .06); im = over(np.concatenate([np.broadcast_to(hexc('#12062a'), x.shape + (3,)), (sst(.98, .30, r) * .55)[..., None]], -1), im); core = sst(.262, .245, r); im = over(im, np.concatenate([np.broadcast_to(hexc('#08020f'), x.shape + (3,)), core[..., None]], -1)); g = np.exp(-((r - .27) / .022) ** 2); im = over(im, np.concatenate([np.broadcast_to(hexc('#ffe2ff'), x.shape + (3,)), np.clip(g, 0, 1)[..., None]], -1))
        for k in range(12): p = (k * .618 + t) % 1; rr = (.96 - .70 * p) * W / 2; aa = k * 2.399 - 3.0 * p; im = over(im, star4(x, y, math.cos(aa) * rr, math.sin(aa) * rr, 13 * math.sin(math.pi * p) + 2, '#ffffff', .95))
        fr.append(im)
    return fr, 16, True, 'normal'


def brambles(W=560, H=230, n=10):
    """Ronces qui jaillissent du sol puis restent en place : tiges arquées, épines, roses."""
    R = np.random.default_rng(31); y, x = np.mgrid[0:H, 0:W].astype('f'); S = []
    for k in range(12): x0 = W * (.10 + .80 * (k + .5) / 12) + R.uniform(-14, 14); s = R.choice([-1, 1]) if 2 < k < 9 else (1 if k < 6 else -1); S.append((x0, R.uniform(90, 190), R.uniform(.40, .95) * H, s, R.uniform(0, .35), R.uniform(9, 14)))
    fr = []
    for i in range(n):
        t = (i + 1) / n; im = np.zeros((H, W, 4), 'f')
        for x0, span, h, s, dl, w in sorted(S, key=lambda q: -q[2]):
            g = 1 - (1 - np.clip((t - dl) / (1 - dl), 0, 1)) ** 2
            if g < .04: continue
            U = np.linspace(0, g, 15); P = [(x0 + s * span * u - s * 12 * math.sin(u * 7), H - 6 - h * .92 * math.sin(u * math.pi * .86)) for u in U]; dm = np.full((H, W), 1e9); sh = np.zeros((H, W))
            for (ax, ay), (bx, by), u in zip(P[:-1], P[1:], U): dd, _ = seg(x, y, ax, ay, bx, by); ww = w * (1 - .72 * u); v = dd - ww; L = math.hypot(bx - ax, by - ay) + 1e-6; nx, ny = (by - ay) / L, (ax - bx) / L; o = -1 if nx * .5 + ny * .85 > 0 else 1; sh = np.where(v < dm, -o * ((x - ax) * nx + (y - ay) * ny) / ww, sh); dm = np.minimum(dm, v)
            for m in range(2, 14, 2):
                (ax, ay), (bx, by) = P[m - 1], P[m]; L = math.hypot(bx - ax, by - ay) + 1e-6; nx, ny = -(by - ay) / L, (bx - ax) / L; o = 1 if m % 4 else -1; ww = w * (1 - .72 * U[m]); dm = np.minimum(dm, poly(x, y, [(bx - (bx - ax) / L * 6, by - (by - ay) / L * 6), (bx + o * nx * (ww + 13) + 4 * (bx - ax) / L, by + o * ny * (ww + 13) + 4 * (by - ay) / L), (bx + (bx - ax) / L * 6, by + (by - ay) / L * 6)]))
            col = np.where((sh < -.25)[..., None], hexc('#8cc84e'), np.where((sh < .30)[..., None], hexc('#4f9238'), hexc('#2c5f2e'))); ink = sst(-3.2, -1.6, dm)[..., None]; im = over(im, np.concatenate([col * (1 - ink) + hexc('#16301a') * ink, sst(.7, -.7, dm)[..., None]], -1))
            if g > .8:
                cx, cy = P[-1]; z = 17 * sst(.8, 1, g); rr = np.hypot(x - cx, y - cy); aa = np.arctan2(y - cy, x - cx); dr = rr - z * (1 + .10 * np.cos(5 * aa)); sp = (rr / max(z, 1) * 2.4 + aa / TAU) % 1; col = np.where((sp < .3)[..., None], hexc('#b81f54'), np.where((y < cy - 2)[..., None], hexc('#ff7aa8'), hexc('#ea3f78'))); ink = sst(-3, -1.4, dr)[..., None]; im = over(im, np.concatenate([col * (1 - ink) + hexc('#4a0a24') * ink, sst(.7, -.7, dr)[..., None]], -1))
        fr.append(im)
    return fr, 18, False, 'normal'



ALL = dict(explosion=explosion, arcane=explosion_arcane, shadowburst=explosion_shadow, ice=ice_burst, lightning=lightning, chain=chain, holy=holy_beam, heal=heal, buff=buff, poison=poison, slash=slash, slash_red=slash_red, hit=hit, hit_ice=hit_ice, hit_magic=hit_magic, smoke=smoke, flame=flame, flame_blue=flame_blue, flame_green=flame_green,
           fireball=fireball, meteor=meteor, orb_arcane=orb_arcane, orb_holy=orb_holy, orb_soul=orb_soul, orb_spirit=orb_spirit, orb_spark=orb_spark, breath=breath, shock=shock, cracks=cracks, tornado=tornado, circle=circle, web=web, dome=dome, wave=wave, vortex=vortex, brambles=brambles, **{k: (lambda a=a: flag(c=a[0], trim=a[1], sym=a[2])) for k, a in FL.items()}, particles=particles)


def pil(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1'), 'RGBA')


def pack(imgs, width, pad=2):
    order = sorted(range(len(imgs)), key=lambda i: -imgs[i].height); pos = {}; x = y = pad; row = 0
    for i in order:
        w, h = imgs[i].size
        if x + w + pad > width: x = pad; y += row + pad; row = 0
        pos[i] = (x, y); x += w + pad; row = max(row, h)
    return pos, (width, y + row + pad)


def make(name, out):
    r = ALL[name](); 
    if isinstance(r, dict): names = list(r); fr = [pil(v) for v in r.values()]; fps, loop, blend = 1, False, 'normal'
    else: fl, fps, loop, blend = r; fr = [pil(v) for v in fl]; names = [f'{name}_{i}' for i in range(len(fr))]
    W, H = fr[0].size; ims = []; bbs = []
    for im in fr: bb = im.getchannel('A').point(lambda v: 255 if v > 5 else 0).getbbox() or (0, 0, 2, 2); bbs.append(bb); ims.append(im.crop(bb))
    area = sum((i.width + 2) * (i.height + 2) for i in ims); mw = max(i.width for i in ims) + 4; width = next((w for w in (256, 512, 1024, 2048) if w >= mw and area < w * w * 1.25), 2048); pos, size = pack(ims, width); S = Image.new('RGBA', size); F = {}
    for k, n in enumerate(names): x, y = pos[k]; S.paste(ims[k], (x, y)); w, h = ims[k].size; F[n] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False, trimmed=True, spriteSourceSize=dict(x=bbs[k][0], y=bbs[k][1], w=w, h=h), sourceSize=dict(w=W, h=H))
    S.save(f'{out}/{name}.png', optimize=True); json.dump(dict(frames=F, meta=dict(image=f'{name}.png', format='RGBA8888', size=dict(w=size[0], h=size[1]), scale='1', fps=fps, loop=loop, blend=blend, count=len(fr))), open(f'{out}/{name}.json', 'w'), separators=(',', ':')); print(name, len(fr), (W, H), size, flush=True)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for n in (sys.argv[2:] or ALL): make(n, sys.argv[1])
