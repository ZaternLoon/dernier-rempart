"""Kit de modélisation et de rig de Dernier Rempart.

Tout est construit en numpy puis poussé dans Blender : chaque articulation du squelette
porte un maillage (couleur / matière par sommet) et sa coque de contour (encrage).
Convention : le personnage regarde vers -Y, Z vers le haut, sa main droite est en -X.
"""
import bpy, math, os
import numpy as np
from mathutils import Matrix, Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = math.tau


# ------------------------------------------------------------------ couleurs / matières
def hexc(h):
    if not isinstance(h, str):
        return np.array(h, float)
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    return hexc(a) * (1 - t) + hexc(b) * t


def dark(c, t=0.35):
    return mix(c, '#140c1e', t)


def lite(c, t=0.3):
    return mix(c, '#fff6e0', t)


class Mat:
    def __init__(s, color, metal=0, glow=0, gloss=0, fur=0, scale=0, wood=0, ol=1.0, grad=None):
        s.c = hexc(color); s.par = (metal, glow, gloss); s.pat = (fur, scale, wood); s.ol = ol
        s.grad = grad  # (couleur_bas, couleur_haut) le long de z local

    def w(s, **k):
        m = Mat(s.c, *s.par, *s.pat, ol=s.ol, grad=s.grad)
        for a, b in k.items():
            if a == 'color': m.c = hexc(b)
            elif a == 'ol': m.ol = b
            elif a == 'grad': m.grad = b
            else:
                names = dict(metal=('par', 0), glow=('par', 1), gloss=('par', 2), fur=('pat', 0), scale=('pat', 1), wood=('pat', 2))
                g, i = names[a]; l = list(getattr(m, g)); l[i] = b; setattr(m, g, tuple(l))
        return m


def metal(c, g=0.25): return Mat(c, metal=1, gloss=g)
def cloth(c): return Mat(c, fur=0.35)
def skin(c): return Mat(c, gloss=0.05)
def leather(c): return Mat(c, gloss=0.18, fur=0.15)
def furm(c): return Mat(c, fur=0.95)
def wood(c='#7a4d2b'): return Mat(c, wood=0.9)
def glow(c): return Mat(c, glow=1, ol=0.7)
def scales(c): return Mat(c, scale=1, gloss=0.25)
def flat(c): return Mat(c, ol=0)
def M(c):
    return c if isinstance(c, Mat) else Mat(c)


GOLD = metal('#f2b632', .5)
STEEL = metal('#b9c6d6', .4)
IRON = metal('#7d879a', .3)
DARKIRON = metal('#4b4e63', .3)
BRONZE = metal('#c07a3a', .4)
LEATHER = leather('#7b4a2a')
DLEATHER = leather('#4a2c22')
BONE = Mat('#efe3c4', gloss=.15)


# ------------------------------------------------------------------ géométrie
class Geo:
    def __init__(s, v=None, f=None, m=None, smooth=True):
        s.v = np.zeros((0, 3)) if v is None else np.asarray(v, float)
        s.f = [] if f is None else list(f)
        n = len(s.v)
        m = M(m if m is not None else '#888')
        s.col = np.tile(m.c, (n, 1)) if n else np.zeros((0, 3))
        if m.grad is not None and n:
            z = s.v[:, 2]; t = (z - z.min()) / max(1e-6, np.ptp(z))
            s.col = np.outer(1 - t, hexc(m.grad[0])) + np.outer(t, hexc(m.grad[1]))
        s.par = np.tile(m.par, (n, 1)) if n else np.zeros((0, 3))
        s.pat = np.tile(m.pat, (n, 1)) if n else np.zeros((0, 3))
        s.ol = np.full(n, float(m.ol))
        s.sm = [smooth] * len(s.f)

    def copy(s):
        g = Geo(); g.v = s.v.copy(); g.f = list(s.f); g.col = s.col.copy(); g.par = s.par.copy()
        g.pat = s.pat.copy(); g.ol = s.ol.copy(); g.sm = list(s.sm); return g

    def __add__(s, o):
        if o is None: return s
        g = Geo(); n = len(s.v)
        g.v = np.vstack([s.v, o.v]); g.f = s.f + [tuple(i + n for i in q) for q in o.f]
        for a in ('col', 'par', 'pat'): setattr(g, a, np.vstack([getattr(s, a), getattr(o, a)]))
        g.ol = np.concatenate([s.ol, o.ol]); g.sm = s.sm + o.sm
        return g

    __radd__ = lambda s, o: s if o in (0, None) else o + s

    def at(s, x=0, y=0, z=0, rx=0, ry=0, rz=0, sc=1):
        g = s.copy()
        if np.ndim(sc) == 0: sc = (sc, sc, sc)
        g.v = g.v * np.array(sc)
        if np.prod(sc) < 0: g.f = [tuple(reversed(q)) for q in g.f]
        R = np.array(Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ').to_matrix())
        g.v = g.v @ R.T + np.array([x, y, z])
        return g

    def mirx(s): return s.at(sc=(-1, 1, 1))
    def both(s): return s + s.mirx()

    def warp(s, fn):
        g = s.copy(); g.v = np.array([fn(*p) for p in g.v]); return g

    def olw(s, k):
        g = s.copy(); g.ol = g.ol * k; return g

    def paint(s, fn):
        """fn(v)-> (mask, couleur) : repeint des sommets."""
        g = s.copy(); mask, c = fn(g.v); g.col[mask] = hexc(c); return g

    def normals(s):
        n = np.zeros_like(s.v)
        for q in s.f:
            p = s.v[list(q)]
            fn = np.cross(p[1] - p[0], p[2] - p[0]) if len(q) == 3 else np.cross(p[2] - p[0], p[3 % len(q)] - p[1])
            if len(q) > 4:
                fn = sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(q) - 1))
            l = np.linalg.norm(fn)
            if l > 1e-12: n[list(q)] += fn / math.sqrt(l)
        l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1
        return n / l


def grid(nu, nv, fn, m, wrapu=False, capa=False, capb=False, smooth=True):
    """fn(u, v) -> (x, y, z), u et v dans [0,1]."""
    v = []; cu = nu if wrapu else nu + 1
    for j in range(nv + 1):
        for i in range(cu):
            v.append(fn(i / nu, j / nv))
    f = []
    for j in range(nv):
        for i in range(nu):
            a = j * cu + i; b = j * cu + (i + 1) % cu
            f.append((a, b, b + cu, a + cu))
    g = Geo(v, f, m, smooth)
    if capa: g.f.append(tuple(reversed(range(cu)))); g.sm.append(smooth)
    if capb: g.f.append(tuple(nv * cu + i for i in range(cu))); g.sm.append(smooth)
    return g


def ball(rx, ry=None, rz=None, m='#888', fn=None, nu=20, nv=12):
    ry = rx if ry is None else ry; rz = rx if rz is None else rz
    def s(u, w):
        a = u * TAU; b = -math.pi / 2 + w * math.pi
        b = max(-math.pi / 2 + 0.02, min(math.pi / 2 - 0.02, b))
        p = (rx * math.cos(b) * math.cos(a), ry * math.cos(b) * math.sin(a), rz * math.sin(b))
        return fn(*p) if fn else p
    return grid(nu, nv, s, m, wrapu=True, capa=True, capb=True)


def crom(pts, t):
    """Catmull-Rom sur une liste de points, t dans [0,1]."""
    p = np.asarray(pts, float); n = len(p) - 1
    x = min(max(t, 0), 1) * n; i = min(int(x), n - 1); u = x - i
    a = p[max(i - 1, 0)]; b = p[i]; c = p[i + 1]; d = p[min(i + 2, n)]
    return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u ** 3)


def lathe(prof, m, seg=26, n=None, sx=1, sy=1, soft=True, caps=True):
    """Révolution d'un profil [(r, z), ...] de bas en haut."""
    k = len(prof) - 1
    n = n or (k * 4 if soft else k)
    def s(u, w):
        r, z = crom(prof, w) if soft else (lambda x: (np.array(prof[min(int(x), k - 1)]) * (1 - (x - min(int(x), k - 1))) + np.array(prof[min(int(x), k - 1) + 1]) * (x - min(int(x), k - 1))))(w * k)
        r = max(r, 0.002); a = u * TAU
        return (r * math.cos(a) * sx, r * math.sin(a) * sy, z)
    return grid(seg, n, s, m, wrapu=True, capa=caps, capb=caps)


def tube(pts, rad, m, seg=10, n=None, flat_=1.0, up=(0, 0, 1), caps=True):
    """Tube le long d'une courbe ; rad = rayon(s). flat_ aplatit la section."""
    pts = np.asarray(pts, float); n = n or max(4, (len(pts) - 1) * 5)
    rad = np.atleast_1d(np.asarray(rad, float))
    P = np.array([crom(pts, i / n) for i in range(n + 1)])
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    upv = np.array(up, float)
    if abs(T[0] @ upv) > 0.95: upv = np.array([0, 1, 0.0]) if abs(T[0][1]) < .9 else np.array([1.0, 0, 0])
    A = np.cross(T[0], upv); A /= np.linalg.norm(A)
    v = []
    for i in range(n + 1):
        A = A - T[i] * (A @ T[i]); A /= np.linalg.norm(A) + 1e-9
        B = np.cross(T[i], A)
        r = float(crom(rad[:, None], i / n)[0]) if len(rad) > 1 else float(rad[0])
        r = max(r, 0.0015)
        for k in range(seg):
            a = k / seg * TAU
            v.append(P[i] + A * math.cos(a) * r + B * math.sin(a) * r * flat_)
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(n) for i in range(seg)]
    if caps: f += [tuple(reversed(range(seg))), tuple(n * seg + i for i in range(seg))]
    return Geo(v, f, m)


def tuft(p0, p1, p2, w, m, flat_=0.55, seg=8, n=8):
    p0, p1, p2 = map(lambda p: np.array(p, float), (p0, p1, p2))
    P = [p0 * (1 - t) ** 2 + 2 * p1 * t * (1 - t) + p2 * t * t for t in np.linspace(0, 1, 6)]
    R = [w * .72, w, w * .92, w * .68, w * .36, w * .03]
    return tube(P, R, m, seg=seg, n=n, flat_=flat_)


def rbox(x, y, z, m, b=0.03, k=3):
    """Boîte à arêtes arrondies (super-ellipsoïde discret)."""
    hx, hy, hz = x / 2, y / 2, z / 2; b = min(b, hx * .98, hy * .98, hz * .98)
    N = 6 * k
    g = ball(1, 1, 1, m, nu=4 * (k + 1), nv=2 * (k + 1))
    d = g.v / np.linalg.norm(g.v, axis=1, keepdims=True)
    # projette la sphère sur le cube puis arrondit
    c = np.sign(d) * np.array([hx - b, hy - b, hz - b])
    g.v = c * np.minimum(1, np.abs(d) * 3.2) + d * b
    return g


def slab(poly, th, m, bevel=0.02, smooth=False, puff=0):
    """Extrude un polygone (x,z) sur une épaisseur y, avec chanfrein. Polygone anti-horaire vu de -Y."""
    P = np.asarray(poly, float); n = len(P)
    c = P.mean(0)
    e = np.roll(P, -1, 0) - P; nn = np.stack([e[:, 1], -e[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    vn = nn + np.roll(nn, 1, 0); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    inn = P - vn * bevel
    h = th / 2
    rings = [(inn, -h), (P, -h + bevel), (P, h - bevel), (inn, h)]
    v = [(p[0], y, p[1]) for R, y in rings for p in R]
    f = []
    for j in range(3):
        for i in range(n):
            a = j * n + i; b = j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    ca = len(v); v.append((c[0], -h - puff, c[1])); cb = len(v); v.append((c[0], h + puff, c[1]))
    for i in range(n):
        f.append((ca, (i + 1) % n, i)); f.append((cb, 3 * n + i, 3 * n + (i + 1) % n))
    g = Geo(v, f, m, smooth)
    # orientation vers l'extérieur
    if signed(P) < 0: g.f = [tuple(reversed(q)) for q in g.f]
    return g


def signed(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)


def loft(secs, m, smooth=False, caps=True):
    """Relie des sections (listes de points 3D de même taille)."""
    k = len(secs[0]); v = [p for s in secs for p in s]
    f = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(len(secs) - 1) for i in range(k)]
    if caps: f += [tuple(reversed(range(k))), tuple((len(secs) - 1) * k + i for i in range(k))]
    g = Geo(v, f, m, smooth)
    c = g.v.mean(0); n = g.normals()
    if np.sum((g.v - c) * n) < 0: g.f = [tuple(reversed(q)) for q in g.f]
    return g


def blade(L, ws, th, m, edge=None, curve=0.0, n=10):
    """Lame le long de +Z, largeur en Y (le tranchant regarde l'avant), arête centrale. ws = largeurs."""
    secs = []; secE = []
    for i in range(n + 1):
        t = i / n; w = max(float(crom(np.array(ws, float)[:, None], t)[0]), 0.004); z = L * t; h = th * (1 - 0.75 * t ** 4) / 2
        oy = -curve * t * t
        secs.append([(0, oy - w, z), (h, oy, z), (0, oy + w, z), (-h, oy, z)])
        secE.append([(0, oy - w * 1.0, z), (h * .55, oy - w * .55, z), (-h * .55, oy - w * .55, z)])
    g = loft(secs, m)
    return g


def ring(R, r, m, seg=26, sec=8, sx=1, sy=1):
    def s(u, w):
        a = u * TAU; b = w * TAU
        return ((R + r * math.cos(b)) * math.cos(a) * sx, (R + r * math.cos(b)) * math.sin(a) * sy, r * math.sin(b))
    return grid(seg, sec, s, m, wrapu=True)


def shell(rx, ry, rz, keep, m, th=0.03, nu=36, nv=22, fn=None):
    """Coque d'ellipsoïde épaisse ; keep(x,y,z normalisés)->bool choisit les facettes conservées."""
    o = ball(rx, ry, rz, m, nu=nu, nv=nv, fn=fn); i = ball(rx - th, ry - th, rz - th, m, nu=nu, nv=nv, fn=fn)
    R = np.array([rx, ry, rz]); d = o.v / R
    base = ball(1, 1, 1, m, nu=nu, nv=nv)
    kf = [j for j, q in enumerate(o.f) if keep(*base.v[list(q)].mean(0))]
    fo = [o.f[j] for j in kf]; n = len(o.v)
    edges = {}
    for q in fo:
        for a, b in zip(q, q[1:] + q[:1]): edges[(a, b)] = 1
    f = list(fo) + [tuple(reversed([k + n for k in q])) for q in fo]
    for (a, b) in edges:
        if (b, a) not in edges: f.append((b, a, a + n, b + n))
    g = o + i; g.f = f; g.sm = [True] * len(f)
    return clean(g)


def clean(g):
    used = sorted({i for q in g.f for i in q}); mp = {o: n for n, o in enumerate(used)}
    h = g.copy(); idx = np.array(used, int)
    h.v = g.v[idx]; h.col = g.col[idx]; h.par = g.par[idx]; h.pat = g.pat[idx]; h.ol = g.ol[idx]
    h.f = [tuple(mp[i] for i in q) for q in g.f]
    return h


def star(n, R, r, rot=90):
    return [((R if i % 2 == 0 else r) * math.cos(math.radians(rot + i * 180 / n)), (R if i % 2 == 0 else r) * math.sin(math.radians(rot + i * 180 / n))) for i in range(2 * n)]


def disc(r, n=16): return [(r * math.cos(i / n * TAU), r * math.sin(i / n * TAU)) for i in range(n)]


CROSS = [(-.3, -1), (.3, -1), (.3, -.3), (1, -.3), (1, .3), (.3, .3), (.3, 1), (-.3, 1), (-.3, .3), (-1, .3), (-1, -.3), (-.3, -.3)]


def sc2(P, k, kz=None, dx=0, dz=0): return [(x * k + dx, z * (kz or k) + dz) for x, z in P]


# ------------------------------------------------------------------ rig
class Rig:
    def __init__(s, name, face=50, scale=1.0, outline=0.030):
        s.name = name; s.face = face; s.scale = scale; s.outline = outline
        s.j = {}; s.geo = {}; s.dyn = {}; s.height = 2.0
        s.joint('root', None, (0, 0, 0))

    def joint(s, name, parent, pos):
        o = bpy.data.objects.new('J_' + name, None); bpy.context.scene.collection.objects.link(o)
        o.rotation_mode = 'XYZ'
        if parent: o.parent = s.j[parent]['o']
        o.location = pos
        s.j[name] = dict(o=o, pos=Vector(pos), parent=parent); s.geo[name] = None
        return s

    def add(s, joint, *geos):
        for g in geos:
            if g is not None: s.geo[joint] = g if s.geo[joint] is None else s.geo[joint] + g
        return s

    def dynamic(s, joint, fn):
        """fn(phase, anim, t) -> Geo à topologie constante, reconstruit à chaque frame (capes, flammes)."""
        s.dyn.setdefault(joint, []).append(fn)

    def build(s):
        s.parts = []
        for k, g in s.geo.items():
            if g is not None: s._mesh(k, g)
        s.dynobj = []
        for k, fns in s.dyn.items():
            for fn in fns:
                s.dynobj.append((fn,) + s._mesh(k, fn(0.0, 'idle', 0.0)))
        r = s.j['root']['o']; r.rotation_euler = (0, 0, math.radians(s.face)); r.scale = (s.scale,) * 3

    def _mesh(s, joint, g):
        me = to_mesh(g, 'G_' + joint); me.materials.append(mats()[0])
        o = bpy.data.objects.new('G_' + joint, me); bpy.context.scene.collection.objects.link(o); o.parent = s.j[joint]['o']
        h = hull(g, s.outline / s.scale); mh = to_mesh(h, 'O_' + joint); mh.materials.append(mats()[1])
        oh = bpy.data.objects.new('O_' + joint, mh); bpy.context.scene.collection.objects.link(oh); oh.parent = s.j[joint]['o']
        s.parts.append((o, oh))
        for a in ('visible_shadow', 'visible_diffuse', 'visible_glossy', 'visible_transmission'): setattr(oh, a, False)
        return o, oh

    def pose(s, p, phase=0.0, anim='idle', t=0.0):
        for k, J in s.j.items():
            o = J['o']; r = p.get(k, (0, 0, 0)); l = p.get(k + '.loc', (0, 0, 0)); sc = p.get(k + '.sc', 1)
            rz = s.face if k == 'root' else 0
            o.rotation_euler = (math.radians(r[0]), math.radians(r[1]), math.radians(r[2] + rz))
            o.location = J['pos'] + Vector(l)
            b = s.scale if k == 'root' else 1
            o.scale = tuple(b * x for x in (sc if np.ndim(sc) else (sc,) * 3))
        for fn, o, oh in s.dynobj:
            g = fn(phase, anim, t)
            o.data.vertices.foreach_set('co', g.v.ravel().astype('f')); o.data.update()
            oh.data.vertices.foreach_set('co', hull(g, s.outline / s.scale, True).v.ravel().astype('f')); oh.data.update()


def set_mode(mode, paint='', ids=''):
    for m in mats():
        n = next(x for x in m.node_tree.nodes if x.type == 'SCRIPT'); n.inputs['Mode'].default_value = mode
        if 'PaintTex' in n.inputs and paint: n.inputs['PaintTex'].default_value = paint; n.inputs['IdTex'].default_value = ids


def cam_axes():
    cam = bpy.context.scene.camera; R = cam.matrix_world.to_3x3(); return np.array(R.col[0]), np.array(R.col[1]), -np.array(R.col[2]), np.array(cam.matrix_world.translation)


def bounds(rig):
    """Boîte englobante écran (unités monde) de la pose courante, contours compris."""
    bpy.context.view_layer.update(); r, u, f, c = cam_axes(); lo = np.array([1e9, 1e9]); hi = -lo
    for o, oh in rig.parts:
        n = len(oh.data.vertices); v = np.empty(n * 3, 'f'); oh.data.vertices.foreach_get('co', v); M_ = np.array(oh.matrix_world); w = v.reshape(-1, 3) @ M_[:3, :3].T + M_[:3, 3]
        q = np.stack([w @ r, w @ u], 1); lo = np.minimum(lo, q.min(0)); hi = np.maximum(hi, q.max(0))
    return lo, hi


def bind_rest(rig, W, H, ppu, depth_range=12.0):
    """Mémorise, pour chaque sommet, sa position écran / orientation / profondeur dans la pose courante (repos)."""
    bpy.context.view_layer.update(); r, u, f, c = cam_axes()
    for i, (o, oh) in enumerate(rig.parts):
        me = o.data; n = len(me.vertices); v = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', v); nn = np.empty(n * 3, 'f'); me.vertices.foreach_get('normal', nn)
        M_ = np.array(o.matrix_world); w = v.reshape(-1, 3) @ M_[:3, :3].T + M_[:3, 3]; N = nn.reshape(-1, 3) @ np.linalg.inv(M_[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        d = w - c; puv = np.stack([(d @ r) * ppu / W + .5, .5 - (d @ u) * ppu / H, -(N @ f)], 1); pid = np.stack([np.full(n, (i + 1) * 5.0), (d @ f - 20) / depth_range + .5, np.zeros(n)], 1)
        me.attributes['Puv'].data.foreach_set('vector', puv.ravel().astype('f')); me.attributes['Pid'].data.foreach_set('vector', pid.ravel().astype('f')); me.update()


def hull(g, th, keep_topology=False):
    n = g.normals(); h = g.copy()
    h.v = g.v + n * (th * g.ol)[:, None]
    ok = [q for q in g.f if min(g.ol[list(q)]) > 0]
    h.f = [tuple(reversed(q)) for q in ok]; h.sm = [True] * len(h.f)
    return h if keep_topology else h


def to_mesh(g, name):
    me = bpy.data.meshes.new(name)
    me.from_pydata(g.v.tolist(), [], [list(q) for q in g.f]); me.update()
    me.polygons.foreach_set('use_smooth', g.sm[:len(me.polygons)])
    for n, a in (('Col', g.col), ('Par', g.par), ('Pat', g.pat), ('Rest', g.v), ('Puv', g.v * 0), ('Pid', g.v * 0)):
        at = me.attributes.new(n, 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', a.ravel().astype('f'))
    return me


_m = None


def osl_node(nt, fname, ins, outs):
    """La roue PyPI de bpy n'embarque pas `oslquery` : on compile via _cycles et on déclare les sockets nous-mêmes."""
    import _cycles, hashlib, tempfile
    oso = os.path.join(tempfile.gettempdir(), f'dr_{os.getpid()}_{fname}.oso')
    if not _cycles.osl_compile(os.path.join(HERE, fname), oso): raise RuntimeError('OSL : ' + fname)
    code = open(oso).read(); os.remove(oso)
    n = nt.nodes.new('ShaderNodeScript'); n.mode = 'INTERNAL'
    for k, v in ins.items():
        i = n.inputs.new('NodeSocketVector' if v == 'attr' else 'NodeSocketString' if isinstance(v, str) else 'NodeSocketFloat', k, identifier=k)
        if v == 'attr':
            a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = k; nt.links.new(a.outputs['Vector'], i)
        else: i.default_value = v
    for k, t in outs.items(): n.outputs.new(t, k, identifier=k)
    n.bytecode = code; n.bytecode_hash = hashlib.md5(code.encode()).hexdigest()
    return n


def mats():
    global _m
    if _m: return _m
    out = []
    for nm, f, ins in (('npr', 'npr.osl', dict(AO=1.0, Col='attr', Par='attr', Pat='attr', Rest='attr', Puv='attr', Pid='attr', Mode=0.0, PaintTex='', IdTex='', Height=2.0, HitFlash=0.0)), ('ink', 'ink.osl', dict(Col='attr', Par='attr', Mode=0.0, Tint=.2))):
        m = bpy.data.materials.new(nm)
        if m.node_tree is None: m.use_nodes = True
        nt = m.node_tree; nt.nodes.clear()
        o = nt.nodes.new('ShaderNodeOutputMaterial'); s = osl_node(nt, f, ins, dict(Out='NodeSocketShader'))
        nt.links.new(s.outputs['Out'], o.inputs[0])
        if nm == 'npr':
            a = nt.nodes.new('ShaderNodeAmbientOcclusion'); a.samples = 3; a.inputs['Distance'].default_value = 0.42
            nt.links.new(a.outputs['AO'], s.inputs['AO'])
        out.append(m)
    _m = out; return out


# ------------------------------------------------------------------ scène / rendu
def reset():
    global _m
    bpy.ops.wm.read_factory_settings(use_empty=True); _m = None
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.shading_system = True; c.samples = 24; c.use_adaptive_sampling = False; c.use_denoising = False
    c.max_bounces = 0; c.transparent_max_bounces = 24; c.pixel_filter_type = 'BLACKMAN_HARRIS'; c.filter_width = 1.25
    sc.render.film_transparent = True; sc.render.use_persistent_data = True
    sc.render.dither_intensity = 0; sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 10
    sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('BTHREADS', '4'))
    w = bpy.data.worlds.new('w'); sc.world = w
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    return sc


def camera(w, h, ppu, base=0.3, tilt=9, cx=0.0):
    """Cadre ortho w×h px ; ppu = pixels par unité ; le point (cx,0,0) tombe à `base` unités du bas."""
    sc = bpy.context.scene; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    cam = sc.camera; cam.data.ortho_scale = max(w, h) / ppu
    a = math.radians(tilt); d = 20; up = Vector((0, math.sin(a), math.cos(a)))
    ctr = Vector((cx, 0, 0)) + up * (h / ppu / 2 - base)
    cam.location = ctr + Vector((0, -math.cos(a), math.sin(a))) * d
    cam.rotation_euler = (math.radians(90 - tilt), 0, 0); cam.data.clip_end = 100


def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)


def compile_osl(): mats()
