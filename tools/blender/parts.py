"""Garde-robe : têtes, cheveux, casques, armures, armes. Chaque fonction renvoie un Geo en repère local de l'articulation."""
from kit import *

# ================================================================= TÊTE
HR = (0.405, 0.375, 0.40)  # rayons du crâne
HC = 0.385                 # centre du crâne au-dessus du cou


def head_x(z):  # affinage de la mâchoire
    t = max(0, -z / HR[2]); return 1 - 0.20 * t * t + 0.05 * math.exp(-((z / HR[2] + 0.35) / 0.28) ** 2)


def skull(m):
    def d(x, y, z):
        k = head_x(z); return (x * k, y * (0.96 if y < 0 else 1.03), z * (1.0 if z > 0 else 0.97))
    return ball(*HR, m, fn=d, nu=28, nv=18).at(z=HC)


def face_y(x, z):
    k = head_x(z); q = 1 - (x / (HR[0] * k)) ** 2 - (z / HR[2]) ** 2
    return -HR[1] * 0.96 * math.sqrt(max(q, 0.0))


def patch(cx, cz, rx, rz, m, lift=0.006, rot=0, n=18, shape=None):
    """Décalcomanie posée sur le visage (yeux, sourcils, bouche, peintures)."""
    v = []; a0 = math.radians(rot); K = 4
    for k in range(K + 1):
        for i in range(n):
            a = i / n * TAU; r = k / K
            px, pz = (shape(a) if shape else (math.cos(a), math.sin(a)))
            px *= rx * r; pz *= rz * r
            x = cx + px * math.cos(a0) - pz * math.sin(a0); z = cz + px * math.sin(a0) + pz * math.cos(a0)
            v.append((x, face_y(x, z) - lift, z + HC))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(K) for i in range(n)]
    mm = M(m).w(ol=0, gloss=-1); return Geo(v, f, mm)  # gloss -1 = trait de visage protégé (voir facemask.py)


def arcpatch(cx, cz, w, th, bend, m, lift=0.012, rot=0, n=10, taper=True):
    """Arc épais (sourcil, paupière, bouche) ; bend>0 = bombé vers le haut."""
    v = []; a0 = math.radians(rot)
    for i in range(n + 1):
        u = i / n * 2 - 1; t = th * ((1 - 0.75 * u * u) if taper else 1)
        for s in (-1, 1):
            px = u * w; pz = bend * (1 - u * u) + s * t
            x = cx + px * math.cos(a0) - pz * math.sin(a0); z = cz + px * math.sin(a0) + pz * math.cos(a0)
            v.append((x, face_y(x, z) - lift, z + HC))
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
    return Geo(v, f, M(m).w(ol=0, gloss=-1))


def face(sk='#f0b98d', eye='#3f7fd0', brow='#5a3622', mood='calm', fem=False, old=False, glowing=None, mouth=True, scar=False, paint=None, blush=True):
    g = skull(skin(sk))
    for s in (-1, 1):
        g += ball(.07, .05, .10, skin(mix(sk, '#c0503a', .12))).at(x=s * .40, y=.02, z=HC - .05)
    ex, ez = .150, -.035
    rz = .112 if not old else .085; rx = .078 if fem else .072
    if mood == 'angry': rz *= .86
    for s in (-1, 1):
        if glowing:
            g += patch(s * ex, ez, rx * 1.15, rz * .8, glow(mix(glowing, '#000', .25)), .004)
            g += patch(s * ex, ez, rx * .8, rz * .55, glow(glowing), .010)
        else:
            g += patch(s * ex, ez, rx * 1.12, rz * 1.06, flat('#3a2230'), .003)
            g += patch(s * ex, ez, rx, rz, flat('#fdfbf5'), .007)
            g += patch(s * ex - .006, ez - .006, rx * .70, rz * .78, flat(dark(eye, .35)), .011)
            g += patch(s * ex - .006, ez - .026, rx * .55, rz * .50, flat(lite(eye, .25)), .014)
            g += patch(s * ex - .006, ez + .004, rx * .34, rz * .42, flat('#1a1020'), .017)
            g += patch(s * ex - .030, ez + .038, rx * .26, rz * .24, flat('#ffffff'), .021)
            g += arcpatch(s * ex, ez + rz * .80, rx * 1.3, .017 if fem else .013, .028, '#2a1622', .020, rot=s * (-6 if fem else 0))
        tilt = dict(calm=-4, angry=24, sad=-16, happy=-8)[mood]
        g += arcpatch(s * ex, ez + rz + (.055 if mood != 'angry' else .032), .092, .019 if not (old or mood == 'angry') else .027, .020, brow, .026, rot=s * tilt)
        if blush: g += patch(s * .235, -.145, .062, .036, flat(mix(sk, '#ee5a5a', .35)), .004)
    g += ball(.036, .036, .030, skin(mix(sk, '#d86a50', .20)).w(gloss=-1)).at(y=face_y(0, -.11) - .008, z=HC - .11)
    if mouth:
        if mood == 'angry': g += arcpatch(0, -.215, .070, .013, .018, '#7a2f2c', .010)
        elif mood == 'happy':
            g += patch(0, -.205, .068, .046, flat('#8c2f34'), .008, shape=lambda a: (math.cos(a), min(.25, math.sin(a))))
        else: g += arcpatch(.01, -.212, .056, .011, -.016, '#a04a3c', .010)
    if scar: g += arcpatch(.15, -.03, .15, .010, 0, '#b8604e', .024, rot=78, taper=True)
    if paint:
        for s in (-1, 1): g += arcpatch(s * .22, -.13, .085, .018, 0, paint, .009, rot=s * 14)
    return g


# ================================================================= CHEVEUX / BARBES
def haircap(c, front=.14, back=-.35, k=1.07, side=-.05):
    m = Mat(c, fur=.55, gloss=.22)
    def keep(x, y, z):
        lim = front if y < -.25 else (side if y < .25 else back)
        return z > lim
    return ball(HR[0] * k, HR[1] * k * 1.03, HR[2] * k, m, nu=32, nv=20).at(z=HC + .01) if False else shell(HR[0] * k, HR[1] * k * 1.03, HR[2] * k, keep, m, th=.05).at(z=HC + .012)


def hair(style, c):
    m = Mat(c, fur=.55, gloss=.25); ml = Mat(lite(c, .12), fur=.55, gloss=.25)
    g = None; R = HR[0]
    def T(az, el, l, drop, w, mm=m, out=.1, az2=None):
        a = math.radians(az); e = math.radians(el); a2 = math.radians(az if az2 is None else az2)
        p0 = np.array([math.sin(a) * math.cos(e) * R * .98, -math.cos(a) * math.cos(e) * R * .95, HC + math.sin(e) * R])
        d = np.array([math.sin(a2) * math.cos(e), -math.cos(a2) * math.cos(e), 0])
        p1 = p0 + d * (out + l * .35) + np.array([0, 0, .04]); p2 = p0 + d * (out) + np.array([math.sin(a2) * l * .3, -math.cos(a2) * l * .3, -drop])
        return tuft(p0, p1, p2, w, mm)
    if style in ('short', 'spiky', 'long', 'pony', 'wavy', 'braids', 'bob', 'swept'):
        g = haircap(c, front=.34, back=-.30 if style == 'short' else -.55, side=-.02)
    if style == 'short':
        for az, l in ((-58, .2), (-32, .24), (-6, .2), (20, .24), (46, .2)): g += T(az, 42, l, .16, .105, ml, .06, az2=az + 24)
        for az in (90, -90): g += T(az, 5, .1, .24, .09)
        for az in (140, 180, -140): g += T(az, 0, .1, .26, .12)
    elif style == 'spiky':
        for el, k in ((68, 5), (38, 8), (8, 7)):
            for i in range(k):
                az = i / k * 360 + el
                if el < 30 and (az % 360 < 65 or az % 360 > 295): continue
                a = math.radians(az); e = math.radians(el + 10)
                p0 = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)]) * R * .88 + np.array([0, 0, HC])
                d = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e) + .35, math.sin(e) * .9 + .15]); d /= np.linalg.norm(d)
                g += tuft(p0, p0 + d * .22, p0 + d * .40 + np.array([0, .05, .03]), .115, ml if i % 2 else m)
        for az in (-48, -18, 14, 42): g += T(az, 44, .16, .14, .09, ml, .07, az2=az - 14)
    elif style in ('long', 'wavy', 'pony', 'braids', 'swept'):
        for az, az2 in ((-52, -70), (-26, -52), (4, -24), (28, 52), (52, 74)): g += T(az, 46, .22, .24, .115, ml, .05, az2=az2)
        if style in ('long', 'wavy', 'swept'):
            L = .62
            for i, az in enumerate((74, 98, 124, 150, 180, 210, 236, 262, 286)):
                a = math.radians(az); x, y = math.sin(a), -math.cos(a); k = .95 if style != 'wavy' else 1.05
                pts = [(x * R * .9, y * R * .9, HC + .10), (x * R * 1.08 * k, y * R * 1.10 * k, HC - .18), (x * R * (1.0 if i % 2 else 1.15), y * R * 1.05 + .03, HC - .42), (x * R * .98, y * R * 1.1 + .06, HC - L - (.10 if 120 < az < 240 else 0))]
                g += tube(pts, [.10, .125, .10, .012], ml if i % 2 else m, flat_=.6, seg=8)
        if style == 'pony':
            for az in (78, -78): g += T(az, 10, .08, .36, .07)
            g += ball(.07, .06, .06, GOLD).at(y=.40, z=HC + .20)
            for dx in (-.06, .0, .06): g += tube([(dx, .38, HC + .20), (dx * 2, .62, HC + .24), (dx * 2.4, .72, HC - .05), (dx * 1.5, .60, HC - .42)], [.06, .115, .10, .012], ml if dx else m, seg=8)
        if style == 'braids':
            for s in (-1, 1):
                P = [(s * .37, -.06, HC - .05), (s * .44, -.14, HC - .28), (s * .36, -.24, HC - .52)]
                for i in range(7):
                    p = crom(P, i / 6); g += ball(.070 - .004 * i, .062, .062, ml if i % 2 else m).at(*p)
                g += ball(.05, .05, .035, GOLD).at(*crom(P, 1.0)) + tuft(P[2], np.array(P[2]) + [0, 0, -.06], np.array(P[2]) + [0, .01, -.14], .05, m)
    elif style == 'bob':
        for az, az2 in ((-50, -60), (-26, -34), (0, -6), (26, 30), (50, 60)): g += T(az, 50, .12, .25, .13, ml, .03, az2=az2)
        for i, az in enumerate((70, 95, 120, 150, 180, 210, 240, 265, 290)):
            a = math.radians(az); x, y = math.sin(a), -math.cos(a)
            g += tube([(x * R * .9, y * R * .9, HC + .1), (x * R * 1.12, y * R * 1.12, HC - .12), (x * R * 1.0, y * R * 1.0, HC - .34)], [.11, .13, .03], ml if i % 2 else m, flat_=.6, seg=8)
    elif style == 'mohawk':
        for i in range(8):
            a = math.radians(-50 + i * 27); y, z = -math.cos(a + math.pi / 2 - 1.2) * 0, 0
            b = math.radians(20 + i * 23); p0 = np.array([0, -math.cos(b) * R * .88, HC + math.sin(b) * R * .88]); d = np.array([0, -math.cos(b) + .25, math.sin(b) + .1])
            g = tuft(p0, p0 + d * .2, p0 + d * .36 + np.array([0, .08, 0]), .12, ml if i % 2 else m, flat_=.6) + g
    elif style == 'topknot':
        g = haircap(c, front=.42, back=-.40, side=.05) + ball(.09, .09, .08, m).at(y=.10, z=HC + .45) + tuft((0, .10, HC + .48), (0, .14, HC + .66), (0, .28, HC + .62), .075, ml) + ball(.055, .055, .035, mix('#b02a2a', '#000', 0)).at(y=.10, z=HC + .42)
    elif style == 'tonsure':
        g = shell(HR[0] * 1.07, HR[1] * 1.09, HR[2] * 1.06, lambda x, y, z: -.42 < z < .22 and y > -.45, m, th=.05).at(z=HC)
        for i in range(12):
            az = 72 + i * 19.6; g = T(az, 10, .03, .17, .085, ml if i % 2 else m, .03) + g
    return g


def beard(style, c):
    m = Mat(c, fur=.6, gloss=.15); ml = Mat(lite(c, .12), fur=.6, gloss=.15); g = None
    def t(az, el, L, w, mm, dy=0.0, dx=0.0):
        a = math.radians(az); e = math.radians(el); k = head_x(math.sin(e) * HR[2])
        p0 = np.array([math.sin(a) * math.cos(e) * HR[0] * k * .97, -math.cos(a) * math.cos(e) * HR[1] * .95, HC + math.sin(e) * HR[2]])
        return tuft(p0, p0 + np.array([dx * .3, -.07, -L * .4]), p0 + np.array([dx, -.02 + dy, -L]), w, mm)
    if style in ('full', 'long', 'huge'):
        L = dict(full=.24, long=.46, huge=.62)[style]
        for i, az in enumerate((-78, -56, -36, -17, 0, 17, 36, 56, 78)):
            k = 1 - abs(az) / 130; g = t(az, -24 if abs(az) > 50 else -36, L * k + .06, .105, ml if i % 2 else m, dx=-.10 * np.sign(az) * (abs(az) / 60)) + g
        for s in (-1, 1): g += tuft((s * .01, face_y(0, -.15) - .02, HC - .15), (s * .10, face_y(.1, -.16) - .07, HC - .15), (s * .20, face_y(.18, -.2) - .02, HC - .25), .058, ml)
    elif style == 'goatee':
        g = t(0, -48, .22, .085, m) + t(-10, -46, .14, .06, ml) + t(10, -46, .14, .06, ml)
        for s in (-1, 1): g += tuft((s * .01, face_y(0, -.15) - .015, HC - .155), (s * .08, face_y(.08, -.16) - .05, HC - .155), (s * .16, face_y(.15, -.2) - .02, HC - .20), .034, ml)
    elif style == 'mustache':
        for s in (-1, 1): g = tuft((s * .005, face_y(0, -.15) - .02, HC - .15), (s * .12, face_y(.1, -.16) - .08, HC - .19), (s * .25, face_y(.18, -.16) - .05, HC - .09), .060, m) + g
    elif style == 'stubble':
        g = None
    return g


# ================================================================= COIFFES
def dome(m, k=1.12, low=.02, face_open=True, chin=-.55, half=.52, th=.05, tall=1.0):
    """Casque/capuche : coque autour du crâne avec ouverture pour le visage."""
    def keep(x, y, z):
        if z > .36: return True
        if y < 0 and abs(x) < half: return False
        return z > (chin if True else low)
    return shell(HR[0] * k, HR[1] * k * 1.02, HR[2] * k * tall, keep, m, th=th).at(z=HC + .01)


def helm(style, m=STEEL, trim=GOLD, plume=None):
    g = None
    if style == 'knight':      # armet à visière relevée
        g = dome(m, 1.13, chin=-.62, half=.60)
        g += tube([(-.30, -.345, HC + .18), (0, -.475, HC + .20), (.30, -.345, HC + .18)], .034, trim)
        g += tube([(0, -.47, HC + .20), (0, -.34, HC + .42), (0, 0, HC + .50), (0, .33, HC + .36), (0, .45, HC + .02)], .032, trim)
        for s in (-1, 1): g += ball(.075, .075, .075, trim).at(x=s * .455, y=-.03, z=HC + .08)
        for s in (-1, 1): g += tube([(s * .30, -.345, HC + .17), (s * .34, -.315, HC - .05), (s * .27, -.31, HC - .26)], .028, trim)
    elif style == 'great':     # heaume fermé
        g = lathe([(.385, .0), (.43, .10), (.45, .42), (.42, .66), (.27, .82), (.03, .88)], m, sy=.97)
        g += slab(sc2(CROSS, .075, .25), .05, trim).at(y=-.445, z=.42)
        for s in (-1, 1): g += slab([(-.115, -.026), (.115, -.026), (.115, .026), (-.115, .026)], .03, Mat('#181022', ol=.3)).at(x=s * .19, y=-.415, z=.46, rz=s * 26)
        for z in (.18, .12):
            for a in (-34, -22, 22, 34): g += ball(.016, .016, .016, Mat('#181022', ol=0)).at(x=math.sin(math.radians(a)) * .445, y=-math.cos(math.radians(a)) * .435, z=z + .06)
        g += lathe([(.455, -.03), (.475, 0), (.455, .03)], trim, sy=.97).at(z=.63) + lathe([(.40, -.02), (.425, .01), (.41, .04)], trim, sy=.97).at(z=.05)
    elif style == 'viking':
        g = dome(m, 1.14, chin=-.10, half=.62)
        g += lathe([(.455, -.035), (.48, 0), (.455, .035)], trim, sy=.96).at(z=HC + .15)
        g += tube([(0, -.46, HC + .15), (0, -.33, HC + .42), (0, 0, HC + .50), (0, .42, HC + .15)], .030, trim)
        g += slab([(-.035, -.16), (.035, -.16), (.05, .08), (-.05, .08)], .035, trim).at(y=-.455, z=HC + .07)
    elif style == 'kettle':
        g = lathe([(.66, .0), (.655, .035), (.44, .10), (.42, .22), (.30, .36), (.03, .42)], m, sy=.97).at(z=HC + .10)
        g += lathe([(.43, -.02), (.455, .02), (.43, .05)], trim, sy=.97).at(z=HC + .24)
    elif style == 'kabuto':
        g = dome(m, 1.13, chin=.16, half=.1)
        for i, z in enumerate((.10, .0, -.10)):
            g += shell(.48 + .045 * i, .47 + .05 * i, .20, lambda x, y, zz: (y > -.15) and -.6 < zz < .25, trim if i == 1 else m, th=.035).at(z=HC + z - .04)
        cres = [(math.cos(math.radians(a)) * .30, math.sin(math.radians(a)) * .30) for a in range(-160, -19, 14)] + [(math.cos(math.radians(a)) * .22, math.sin(math.radians(a)) * .24 + .05) for a in range(-28, -153, -14)]
        g += slab(cres, .03, GOLD).at(y=-.46, z=HC + .56) + ball(.065, .05, .065, GOLD).at(y=-.455, z=HC + .24)
    elif style == 'winged':
        g = dome(m, 1.12, chin=-.45, half=.60)
        g += tube([(-.36, -.30, HC + .17), (0, -.47, HC + .25), (.36, -.30, HC + .17)], .036, trim)
        for s in (-1, 1):
            for i, (L, a) in enumerate(((.44, 34), (.36, 54), (.27, 74))):
                g += tuft((s * .44, .03, HC + .08 - i * .05), (s * .56, .10, HC + .20 - i * .07), (s * (.56 + .10 * i), .22 + .05 * i, HC + .10 + L - .06 * i), .085, Mat('#fbf7ee', fur=.3), flat_=.35)
            g += ball(.07, .06, .07, trim).at(x=s * .45, y=-.02, z=HC + .06)
    elif style == 'spiked':    # chevalier noir
        g = lathe([(.37, .0), (.43, .12), (.45, .42), (.40, .66), (.22, .84), (.02, .98)], m, sy=.98)
        for s in (-1, 1):
            g += tube([(s * .36, -.05, .62), (s * .56, -.02, .78), (s * .58, .0, 1.10)], [.085, .07, .006], m)
            g += slab([(-.13, .04), (-.02, -.045), (.14, .01), (.12, .05)], .03, glow('#ff3b2f')).at(x=s * .17, y=-.425, z=.42, rz=s * 24, sc=(s, 1, 1))
        g += slab([(-.03, -.30), (.03, -.30), (.06, .30), (0, .42), (-.06, .30)], .05, trim).at(y=-.44, z=.34)
    if plume:
        pm = Mat(plume, fur=.5); pl = Mat(lite(plume, .18), fur=.5)
        for i in range(6):
            a = i / 5; y = -.12 + .62 * a
            g += tuft((0, -.10 + .36 * a, HC + .46 - .14 * a * a), (0, y, HC + .82 - .22 * a), (0, y + .26, HC + .66 - .55 * a), .095, pl if i % 2 else pm)
    return g


def hat(style, c='#5a3fa8', band='#f2b632'):
    m = c if isinstance(c, Mat) else Mat(c, fur=.35); b = M(band) if isinstance(band, Mat) else metal(band, .4)
    if style == 'wizard':
        g = lathe([(.74, .0), (.735, .028), (.46, .075), (.40, .14)], m, sy=.95).at(z=HC + .15, rx=-5)
        P = [(0, 0, HC + .22), (0, .02, HC + .46), (.0, .07, HC + .70), (.0, .20, HC + .90), (.0, .38, HC + .93)]
        g += tube(P, [.405, .29, .18, .10, .012], m, seg=22, n=18)
        g += lathe([(.405, -.045), (.425, 0), (.395, .05)], b, sy=.97).at(z=HC + .265, rx=-4) + slab([(-.085, -.075), (.085, -.075), (.085, .075), (-.085, .075)], .05, GOLD).at(y=-.42, z=HC + .30)
        return g
    if style == 'witch':
        g = lathe([(.84, .01), (.82, .04), (.46, .07), (.40, .14)], m, sy=.92).at(z=HC + .17, rx=-6)
        P = [(0, 0, HC + .24), (0, .03, HC + .48), (.04, .10, HC + .74), (.10, .26, HC + .84), (.14, .36, HC + .72)]
        g += tube(P, [.40, .27, .17, .10, .012], m, seg=22, n=18) + lathe([(.405, -.05), (.42, 0), (.385, .05)], b, sy=.97).at(z=HC + .28, rx=-4)
        g += slab(star(5, .11, .05), .04, GOLD).at(y=-.42, z=HC + .31)
        return g
    if style == 'hood':
        g = dome(m, 1.20, chin=-.80, half=.66, th=.07, tall=1.06)
        g += tuft((0, .20, HC + .34), (0, .46, HC + .46), (0, .66, HC + .14), .20, m, flat_=.9)
        arc = [(.30, -.345, HC - .30), (.335, -.37, HC - .05), (.27, -.415, HC + .17), (0, -.475, HC + .27), (-.27, -.415, HC + .17), (-.335, -.37, HC - .05), (-.30, -.345, HC - .30)]
        return g + tube(arc, .036, M(lite(c, .22) if not isinstance(band, Mat) else band))
    if style == 'beret':
        g = ball(.50, .48, .16, m, nu=24).at(x=.05, y=.02, z=HC + .33, ry=12) + lathe([(.40, -.04), (.42, 0), (.40, .04)], b, sy=.95).at(z=HC + .22)
        for i in range(3): g += tuft((.34, -.16 + .05 * i, HC + .36), (.52, .05, HC + .74 - .08 * i), (.50, .46, HC + .62 - .14 * i), .075, Mat('#ffffff' if i % 2 else band, fur=.5), flat_=.35)
        return g
    if style == 'mitre':
        P = [(-.24, 0), (.24, 0), (.30, .25), (.20, .42), (0, .62), (-.20, .42), (-.30, .25)]
        g = slab(P, .36, m, bevel=.07, smooth=True).at(z=HC + .22) + slab(sc2(CROSS, .09, .15), .04, b).at(y=-.21, z=HC + .46)
        return g + lathe([(.40, -.05), (.425, 0), (.40, .05)], b, sy=.96).at(z=HC + .22)
    if style == 'crown':
        g = lathe([(.395, -.05), (.42, -.02), (.42, .06), (.405, .08)], b, sy=.96).at(z=HC + .20)
        for i in range(8):
            a = i / 8 * TAU; x, y = math.sin(a) * .41, -math.cos(a) * .395
            g += loft([[(x + math.cos(a) * s * .075 * k, y + math.sin(a) * s * .075 * k, HC + .26 + .22 * (1 - k)) for s in (-1, 1)] + [(x * .93 + math.cos(a) * s * .075 * k, y * .93 + math.sin(a) * s * .075 * k, HC + .26 + .22 * (1 - k)) for s in (1, -1)] for k in (1, .55, .06)], b)
            g += ball(.035, .035, .035, b if i % 2 else Mat('#e0304a', gloss=1)).at(x, y, HC + .49)
            if i % 2 == 0: g += ball(.04, .03, .04, Mat('#3f8cff' if i % 4 else '#e0304a', gloss=1)).at(x * 1.03, y * 1.03, HC + .225)
        return g
    if style == 'circlet':
        g = lathe([(.415, -.025), (.435, 0), (.415, .025)], b, sy=.96).at(z=HC + .165, rx=4)
        return g + ball(.055, .035, .075, Mat(c, gloss=1, glow=.45)).at(y=-.435, z=HC + .20)
    if style == 'turban':
        g = None
        for i in range(4): g = ring(.33 - .045 * i, .115, Mat(lite(c, .1) if i % 2 else c, fur=.3), sy=.97).at(z=HC + .20 + .095 * i, rx=(-9 if i % 2 else 8)) + g
        return g + ball(.17, .17, .14, m).at(z=HC + .50) + ball(.06, .04, .08, Mat('#35d0c8', gloss=1)).at(y=-.47, z=HC + .30) + tuft((0, -.44, HC + .36), (0, -.46, HC + .66), (.06, -.24, HC + .78), .07, Mat('#fff', fur=.4), flat_=.4)
    if style == 'bearhead':
        f = furm(c); g = dome(f, 1.24, chin=-.50, half=.60, th=.08)
        g += ball(.22, .24, .15, furm(lite(c, .12))).at(y=-.42, z=HC + .36, rx=12) + ball(.07, .05, .05, Mat('#1c1218', gloss=.8)).at(y=-.66, z=HC + .40)
        for s in (-1, 1):
            g += ball(.12, .07, .12, f).at(x=s * .32, y=.02, z=HC + .50) + ball(.06, .05, .06, Mat('#b07a62')).at(x=s * .32, y=-.03, z=HC + .50)
            g += ball(.035, .03, .035, Mat('#ffcc33', glow=.6)).at(x=s * .17, y=-.42, z=HC + .48)
            for k in (.06, .15): g += tuft((s * k, -.58 + k * .5, HC + .27), (s * k, -.60 + k * .5, HC + .22), (s * k, -.58 + k * .5, HC + .14), .03, BONE)
        return g
    if style == 'antlers':
        w = wood('#8a6a44'); g = None
        for s in (-1, 1):
            g = tube([(s * .24, .0, HC + .32), (s * .42, .02, HC + .56), (s * .46, .04, HC + .92)], [.055, .045, .008], w) + g
            g += tube([(s * .40, .02, HC + .54), (s * .60, -.04, HC + .68), (s * .66, -.04, HC + .86)], [.042, .034, .006], w) + tube([(s * .45, .03, HC + .72), (s * .32, .0, HC + .84), (s * .30, .0, HC + .96)], [.034, .026, .005], w)
        for i in range(11):
            a = math.radians(-110 + i * 22); x, y = math.sin(a), -math.cos(a)
            g += tuft((x * .40, y * .39, HC + .16), (x * .52, y * .50, HC + .22), (x * .50, y * .50, HC + .33), .06, Mat('#6fae3c' if i % 2 else '#4f8a2e', gloss=.2), flat_=.3)
        return g
    if style == 'horns':
        g = None; hm = m
        for s in (-1, 1): g = tube([(s * .28, -.06, HC + .28), (s * .46, -.08, HC + .44), (s * .48, .0, HC + .68), (s * .36, .04, HC + .84)], [.095, .085, .055, .006], hm) + g
        return g
    if style == 'skullmask':
        g = ball(.36, .20, .33, BONE, nu=22).at(y=-.24, z=HC + .05)
        for s in (-1, 1): g += ball(.085, .05, .095, Mat('#1a1020', ol=.2)).at(x=s * .145, y=-.405, z=HC - .01) + ball(.035, .03, .035, glow(band)).at(x=s * .145, y=-.45, z=HC - .01)
        g += slab([(-.03, -.03), (.03, -.03), (0, .05)], .03, Mat('#1a1020', ol=.2)).at(y=-.435, z=HC - .13)
        for i in range(5): g += rbox(.05, .04, .08, BONE, .015).at(x=(i - 2) * .058, y=-.385 + abs(i - 2) * .012, z=HC - .26)
        return g
    if style == 'foxmask':
        w = Mat('#fbf4ea', gloss=.3); r = Mat(c, gloss=.3)
        g = ball(.31, .16, .27, w, nu=22).at(y=-.27, z=HC + .0) + tuft((0, -.38, HC - .05), (0, -.50, HC - .09), (0, -.58, HC - .12), .12, w, flat_=.8) + ball(.03, .03, .025, Mat('#1a1020', gloss=1)).at(y=-.585, z=HC - .115)
        for s in (-1, 1):
            g += loft([[(s * .10, -.26, HC + .22), (s * .34, -.16, HC + .16), (s * .22, -.10, HC + .20)], [(s * .255, -.20, HC + .55), (s * .262, -.198, HC + .55), (s * .26, -.19, HC + .55)]], r)
            g += slab([(-.10, -.01), (0, -.035), (.10, .045), (0, .02)], .03, Mat('#1a1020', ol=.2)).at(x=s * .14, y=-.425, z=HC + .03, rz=s * 16, sc=(s, 1, 1))
            g += slab([(-.05, -.015), (.05, 0), (-.05, .015)], .02, r.w(ol=.2)).at(x=s * .20, y=-.395, z=HC - .09, rz=s * 30, sc=(-s, 1, 1))
        return g
    if style == 'dragonhelm':
        s_ = scales(c); g = dome(s_, 1.15, chin=-.55, half=.60)
        g += tuft((0, -.34, HC + .30), (0, -.56, HC + .34), (0, -.66, HC + .18), .17, s_, flat_=.7)
        for s in (-1, 1):
            g += tube([(s * .26, .0, HC + .36), (s * .38, .20, HC + .58), (s * .34, .48, HC + .72)], [.08, .06, .005], BONE) + tube([(s * .38, .05, HC + .12), (s * .54, .22, HC + .18), (s * .56, .40, HC + .30)], [.06, .045, .005], BONE)
            g += ball(.04, .03, .03, glow('#ffb52e')).at(x=s * .145, y=-.455, z=HC + .36)
        for i in range(4): g += tuft((0, -.12 + i * .16, HC + .46 - .03 * i * i), (0, -.05 + i * .17, HC + .60 - .03 * i * i), (0, .06 + i * .17, HC + .64 - .05 * i * i), .07, Mat('#ff8a2b'), flat_=.35)
        return g
    if style == 'halo':
        return ring(.34, .028, glow('#ffe58a'), seg=30).at(y=.04, z=HC + .62, rx=24)
    if style == 'mask':   # bas de visage d'assassin
        def keep(x, y, z): return y < .35 and -.95 < z < -.18
        g = shell(HR[0] * 1.06, HR[1] * 1.06, HR[2] * 1.05, keep, m, th=.03, fn=lambda x, y, z: (x * head_x(z), y, z)).at(z=HC)
        return g
    if style == 'feather':
        g = lathe([(.415, -.03), (.44, 0), (.415, .03)], m, sy=.96).at(z=HC + .17)
        for i, (x, L) in enumerate(((.38, .52), (.34, .42))): g += tuft((x, .10 + .08 * i, HC + .18), (x + .08, .22, HC + .40), (x + .05, .42, HC + .20 + L), .075, Mat(band, fur=.5), flat_=.3)
        return g
    raise KeyError(style)


# ================================================================= CORPS
def torso(m, w=1.0, belly=0.0, h=.52):
    """Buste (repère : bassin en z=0, cou en z=h)."""
    p = [(.16, -.06), (.245 + belly * .6, .02), (.255 + belly, .14), (.275 + belly * .5, .30), (.255, .42), (.13, .50), (.10, .54)]
    return lathe([(r * w, z * h / .52) for r, z in p], m, sy=.80 if w < 1.2 else .86, seg=28)


def belt(c=LEATHER, buckle=GOLD, w=1.0, z=.06, belly=0):
    r = (.262 + belly * .8) * w; g = lathe([(r, -.045), (r + .022, -.02), (r + .022, .03), (r, .05)], c, sy=.84).at(z=z)
    if buckle: g += slab([(-.07, -.055), (.07, -.055), (.07, .055), (-.07, .055)], .04, buckle).at(y=-(r + .02) * .84 - .01, z=z) + slab([(-.035, -.022), (.035, -.022), (.035, .022), (-.035, .022)], .02, DLEATHER.w(ol=.3)).at(y=-(r + .02) * .84 - .035, z=z)
    return g


def breast(m, trim=GOLD, w=1.0, h=.52):
    g = lathe([(r * w, z) for r, z in ((.24, .08), (.275, .14), (.305, .28), (.285, .40), (.16, .48))], m, sy=.84, seg=28)
    g += lathe([(.158 * w, -.02), (.185 * w, .01), (.155 * w, .05)], trim, sy=.86).at(z=.475)
    g += tube([(0, -.235 * w, .10), (0, -.268 * w, .26), (0, -.235 * w, .42)], .016, trim)
    return g


def skirt(m, z0=.06, z1=-.40, r0=.27, r1=.40, w=1.0, trim=None, folds=9, amp=.022, seg=54, open_front=False):
    """Robe / jupe (repère bassin)."""
    def s(u, t):
        a = u * TAU; r = (r0 + (r1 - r0) * t ** .85) * w; r += amp * t * math.cos(folds * a)
        return (r * math.cos(a), r * math.sin(a) * .88, z0 + (z1 - z0) * t)
    g = grid(seg, 7, s, m, wrapu=True, capa=True, capb=True); g.f = [tuple(reversed(q)) for q in g.f]
    if trim:
        def s2(u, t):
            a = u * TAU; r = r1 * w + amp * math.cos(folds * a) + .014 * math.sin(t * math.pi) + .006
            return (r * math.cos(a), r * math.sin(a) * .88, z1 - .004 + .062 * t)
        g += grid(seg, 3, s2, trim, wrapu=True)
    return g


def tassets(m, trim=None, w=1.0, n=6, L=.20):
    g = None
    for i in range(n):
        a = (i + .5) / n * TAU; x, y = math.sin(a), -math.cos(a)
        p = slab([(-.10, -L), (0, -L - .05), (.10, -L), (.115, .0), (-.115, .0)], .035, m).at(rx=-14).at(y=-.262 * w * .95, z=.06).at(rz=math.degrees(a))
        g = p + g
    return g


def tabard(c, emblem=None, ec=GOLD, w=1.0, z0=.44, z1=-.34, wd=.15):
    m = cloth(c)
    def s(u, t):
        z = z0 + (z1 - z0) * t; x = (u * 2 - 1) * (wd + .04 * t); ry = .30 * w if z > .05 else .30 * w + .05 * (-z)
        return (x, -ry * .86 * math.sqrt(max(0, 1 - (x / (.42 * w)) ** 2)) - .012, z)
    g = grid(6, 12, s, m); b = g.copy(); b.v[:, 1] += .02; b.f = [tuple(reversed(q)) for q in b.f]
    g = g + b
    if emblem: g += emblem.at(y=-.30 * w * .86 - .03, z=.27)
    return g


def emblem(kind, c=GOLD, k=.085):
    if kind == 'cross': return slab(sc2(CROSS, k, k * 1.3), .03, c)
    if kind == 'star': return slab(star(5, k * 1.25, k * .55), .03, c)
    if kind == 'sun': return slab(star(8, k * 1.35, k * .75), .03, c)
    if kind == 'diamond': return slab([(0, -k * 1.4), (k * .9, 0), (0, k * 1.4), (-k * .9, 0)], .03, c)
    if kind == 'moon': return slab([(math.cos(math.radians(a)) * k * 1.2, math.sin(math.radians(a)) * k * 1.2) for a in range(60, 301, 20)] + [(math.cos(math.radians(a)) * k + k * .45, math.sin(math.radians(a)) * k * .95) for a in range(280, 79, -20)], .03, c)
    if kind == 'leaf': return slab([(0, -k * 1.4), (k * .7, -k * .2), (k * .5, k * .7), (0, k * 1.5), (-k * .5, k * .7), (-k * .7, -k * .2)], .03, c)
    if kind == 'flame': return slab([(-.02, -k * 1.2), (k * .8, -k * .6), (k * .7, k * .2), (k * .25, k * .0), (k * .1, k * 1.5), (-k * .5, k * .5), (-k * .9, -k * .4)], .03, c)
    if kind == 'bolt': return slab([(-k * .1, -k * 1.5), (k * .9, k * .25), (k * .15, k * .2), (k * .5, k * 1.4), (-k * .7, -k * .1), (k * .05, -k * .1)], .03, c)


def furcollar(c='#e8ddc8', w=1.0, n=13, z=.47, r=.24):
    g = None
    for i in range(n):
        a = i / n * TAU; x, y = math.sin(a) * r * w, -math.cos(a) * r * .9 * w
        g = ball(.105, .095, .088, furm(lite(c, .1) if i % 2 else c), nu=10, nv=7).at(x, y, z - .02 * (y < 0)) + g
    return g


def scarf(c, w=1.0, tail=True):
    m = cloth(c); g = ring(.20 * w, .075, m, sy=.92).at(z=.50, rx=6) + ring(.215 * w, .06, Mat(lite(c, .1), fur=.35), sy=.92).at(z=.455, rx=-4)
    return g


def pauldron(style='round', m=STEEL, trim=GOLD, k=1.0):
    """Repère épaule, côté +X ; miroir pour l'autre."""
    g = shell(.185 * k, .185 * k, .165 * k, lambda x, y, z: z > -.15, m, th=.03).at(x=.02, z=.0, ry=18)
    g += ring(.175 * k, .022, trim, sy=1).at(x=.012, z=-.02, ry=18)
    if style == 'layered': g += shell(.165 * k, .165 * k, .15 * k, lambda x, y, z: z > -.35, m, th=.03).at(x=.05, z=-.085, ry=26) + ring(.158 * k, .018, trim).at(x=.036, z=-.13, ry=26)
    if style == 'spike':
        for a, r in ((28, 0), (62, 0)): g += tuft((math.sin(math.radians(a)) * .15 * k, 0, math.cos(math.radians(a)) * .14 * k), (math.sin(math.radians(a)) * .25 * k, 0, math.cos(math.radians(a)) * .24 * k), (math.sin(math.radians(a)) * .34 * k, 0, math.cos(math.radians(a)) * .36 * k), .065, BONE, flat_=1)
    if style == 'fur':
        for i in range(9):
            a = i / 9 * TAU; g += tuft((math.sin(a) * .11 * k, math.cos(a) * .11 * k, .05), (math.sin(a) * .23 * k, math.cos(a) * .22 * k, .03), (math.sin(a) * .23 * k, math.cos(a) * .22 * k, -.10), .065, furm('#cbb697' if i % 2 else '#a98f6c'))
    if style == 'wing':
        for i in range(3): g += tuft((.08, .02, .10 - .04 * i), (.22, .10, .18 - .05 * i), (.34 - .03 * i, .22, .34 - .12 * i), .065, trim, flat_=.35)
    return g


def arm_upper(m, r=.085, L=.20): return tube([(0, 0, .02), (0, 0, -L * .5), (0, 0, -L - .01)], [r, r * 1.04, r * .9], m, seg=12)


def arm_fore(m, glove, r=.080, L=.19, cuff=None, hand=True, bracer=None):
    g = tube([(0, 0, .02), (0, 0, -L * .5), (0, 0, -L)], [r * .92, r, r * .88], m, seg=12)
    if bracer is not None: g += lathe([(r * 1.0, -L * .98), (r * 1.28, -L * .85), (r * 1.22, -L * .3), (r * 1.05, -L * .12)], bracer, seg=14)
    if cuff is not None: g += ring(r * 1.08, .026, cuff).at(z=-L * .92)
    if hand: g += fist(glove, r)
    return g


def sleeve(m, trim=None, r0=.085, r1=.165, L=.21):
    g = lathe([(r1 * .6, -L + .02), (r1, -L), (r1 * .98, -L + .03), (r0 * 1.12, -L * .35), (r0, .03)], m, seg=18)
    if trim: g += ring(r1 * 1.0, .022, trim).at(z=-L + .01)
    return g


def fist(m, r=.08, L=.19):
    g = ball(r * 1.15, r * 1.12, r * 1.08, m, nu=14, nv=9).at(z=-L - .065)
    for i in range(3): g += ball(r * .42, r * .5, r * .36, m, nu=8, nv=6).at(x=(-.5 + i * .5) * r * .95, y=-r * .82, z=-L - .07)
    return g + ball(r * .38, r * .52, r * .38, m, nu=8, nv=6).at(x=r * .2, y=-r * .8, z=-L - .005)


def leg_upper(m, r=.105, L=.20): return tube([(0, 0, .03), (0, 0, -L * .5), (0, 0, -L - .02)], [r * 1.08, r, r * .86], m, seg=12)


def leg_lower(m, boot, L=.24, r=.090, trim=None, plate=None, big=1.0):
    """Tibia + botte ; semelle en z = -L."""
    b = M(boot); rr = r * big
    g = tube([(0, 0, .02), (0, 0, -L * .35)], [r * .95, r], m, seg=12)
    g += lathe([(rr * 1.02, -L + .015), (rr * 1.06, -L + .09), (rr * 1.0, -L * .5), (rr * 1.18, -L * .22)], b, seg=16)
    g += ball(rr * 1.10, .165 * big, .088 * big, b, fn=lambda x, y, z: (x, y, max(z, -.052 * big)), nu=18, nv=12).at(y=-.065 * big, z=-L + .055 * big)
    g += ball(rr * 1.14, .172 * big, .03, DLEATHER, nu=16, nv=6).at(y=-.064 * big, z=-L + .012)
    if trim is not None: g += ring(rr * 1.14, .024, trim).at(z=-L * .22)
    if plate is not None:
        g += shell(rr * 1.25, rr * 1.25, .13, lambda x, y, z: y < .1, plate, th=.025).at(z=-L * .45) + ball(.07, .05, .07, plate).at(y=-rr * .95, z=-.01)
    return g


# ================================================================= CAPE dynamique
def cape(c, lin=None, w=.30, L=.80, flare=.20, trim=None, y0=.20, z0=.44, tatter=0, wind=1.0):
    m = cloth(c); ml = cloth(lin or dark(c, .4)); tr = M(trim) if trim is not None else None
    U, V = 14, 12
    def fn(phase, anim, t):
        gust = dict(idle=.55, walk=1.2, attack=1.4, special=1.9, hit=1.0, death=.5, victory=1.0).get(anim, .6) * wind
        def P(u, v, off):
            x = (u * 2 - 1) * (w + flare * v)
            wave = math.sin(TAU * (phase - v * .85) + u * 2.2) * .050 * v * gust + math.cos(u * 9) * .022 * v
            lift = .16 * gust * v * v
            y = y0 + .05 + .10 * v + wave + lift - .11 * (2 * u - 1) ** 2 * (1 - v * .6)
            z = z0 - L * v * (1 - .05 * gust) + .05 * gust * v * v
            if tatter: z += tatter * abs(math.sin(u * 13.0)) * v ** 6
            return (x, y + off, z)
        a = grid(U, V, lambda u, v: P(u, v, 0), ml); a.f = [tuple(reversed(q)) for q in a.f]
        b = grid(U, V, lambda u, v: P(u, v, .03), m)
        if tr is not None:
            k = np.array([i for i in range(len(b.v)) if i // (U + 1) >= V - 1]); b.col[k] = tr.c; b.par[k] = tr.par
        b = b + a; n = (U + 1) * (V + 1); e = []
        for i in range(U): e.append((V * (U + 1) + i, V * (U + 1) + i + 1, n + V * (U + 1) + i + 1, n + V * (U + 1) + i))
        for j in range(V):
            e.append((j * (U + 1), (j + 1) * (U + 1), n + (j + 1) * (U + 1), n + j * (U + 1))); e.append(((j + 1) * (U + 1) + U, j * (U + 1) + U, n + j * (U + 1) + U, n + (j + 1) * (U + 1) + U))
        b.f += e; b.sm += [True] * len(e)
        return b
    return fn


def flame(c1='#ff7a1a', c2='#ffe27a', r=.12, h=.34, z0=0.0, n=3, seed=0):
    """Flamme animée (articulation quelconque)."""
    def fn(phase, anim, t):
        g = None
        for i in range(n):
            a = i / n * TAU + seed; ph = TAU * (phase + i * .31)
            dx, dy = math.sin(a) * r * .45, math.cos(a) * r * .45; hh = h * (1 - .22 * (i > 0) + .16 * math.sin(ph * 2 + i))
            P = [(dx, dy, z0), (dx * 1.5 + .03 * math.sin(ph), dy * 1.5, z0 + hh * .35), (dx + .05 * math.sin(ph + 1), dy, z0 + hh * .7), (dx * .5 + .07 * math.sin(ph + 2), dy * .5, z0 + hh)]
            g = tube(P, [r * .55, r * .85, r * .42, .004], glow(mix(c1, c2, .25 * i)), seg=9, n=8) + g
        return g + ball(r * .55, r * .55, r * .6, glow(c2).w(ol=0), nu=10, nv=7).at(z=z0 + r * .5)
    return fn


# ================================================================= ARMES (repère main : tenue le long de -Y quand le bras pend, lame vers -Y)
def held(g):  # bâtit l'arme le long de +Z puis la couche vers l'avant (-Y)
    return g.at(rx=90)


def hilt(guard=GOLD, grip=LEATHER, w=.17, pom=GOLD, L=.20, curved=0):
    g = tube([(0, 0, -L), (0, 0, .02)], .030, grip, seg=8) + ball(.048, .048, .048, pom).at(z=-L - .02)
    P = [(0, -w, .035 - curved), (0, -w * .5, .02), (0, 0, .025), (0, w * .5, .02), (0, w, .035 - curved)]
    return g + tube(P, [.030, .034, .038, .034, .030], guard, seg=8) + ball(.032, .032, .032, pom).at(y=-w, z=.035 - curved) + ball(.032, .032, .032, pom).at(y=w, z=.035 - curved)


def sword(L=.95, w=.065, m=STEEL, guard=GOLD, grip=LEATHER, gem=None, rune=None, gw=.17, curved=0):
    g = hilt(guard, grip, gw, curved=curved) + blade(L, [w * .9, w, w, w * .96, w * .8, 0], .05, m).at(z=.05)
    if gem: g += ball(.040, .035, .045, Mat(gem, gloss=1, glow=.4)).at(x=-.03, z=.025) + ball(.040, .035, .045, Mat(gem, gloss=1, glow=.4)).at(x=.03, z=.025)
    if rune: g += slab([(-.012, 0), (.012, 0), (.008, L * .7), (-.008, L * .7)], .058, glow(rune).w(ol=0)).at(rz=90, z=.10)
    return held(g)


def greatsword(L=1.25, m=STEEL, guard=GOLD, gem='#3f8cff', rune=None, w=.10):
    return sword(L, w, m, guard, LEATHER, gem, rune, gw=.25)


def katana(L=1.0, c='#d8e2ee'):
    g = tube([(0, 0, -.26), (0, 0, .0)], .030, Mat('#2b2140', fur=.6), seg=8) + lathe([(.02, -.014), (.085, 0), (.02, .014)], GOLD)
    return held(g + blade(L, [.042, .042, .040, .038, .030, 0], .034, metal(c, .8), curve=-.16).at(z=.02))


def dagger(L=.46, m=STEEL, c='#5a2f6e', poison=None):
    g = hilt(metal('#6b6f86'), leather(c), .09, metal('#6b6f86'), .13) + blade(L, [.05, .062, .052, .035, 0], .036, m, curve=.10).at(z=.03)
    if poison: g += slab([(-.014, 0), (.014, 0), (.004, L * .75), (-.004, L * .75)], .045, glow(poison).w(ol=0)).at(rz=90, z=.06)
    return held(g)


def axehead(m, s=1.0, edge=None):
    P = [(0, -.10), (.10, -.13), (.24, -.27), (.34, -.16), (.37, 0), (.34, .16), (.24, .27), (.10, .13), (0, .10)]
    g = slab(sc2(P, s), .07 * s, m, bevel=.025);
    return g


def axe(L=.80, head=STEEL, double=False, s=1.0, shaft=wood('#6b4226'), trim=GOLD):
    g = tube([(0, 0, -.25), (0, 0, L)], .034, shaft, seg=8) + ball(.045, .045, .045, trim).at(z=-.26)
    h = axehead(head, s).at(rz=-90).at(z=L - .16); g += h
    g += (axehead(head, s).at(rz=90).at(z=L - .16) if double else slab(sc2([(0, -.07), (.16, 0), (0, .07)], s), .05, head).at(rz=90).at(z=L - .16))
    return held(g + lathe([(.05, -.12), (.06, 0), (.05, .12)], trim, seg=12).at(z=L - .16) + ball(.05, .05, .07, trim).at(z=L + .02))


def hammer(L=.85, m=STEEL, trim=GOLD, s=1.0, rune=None):
    g = tube([(0, 0, -.25), (0, 0, L)], .036, LEATHER, seg=8) + ball(.05, .05, .05, trim).at(z=-.26)
    hd = rbox(.24 * s, .46 * s, .25 * s, m, .05) + rbox(.27 * s, .07 * s, .28 * s, trim, .03).at(y=-.17 * s) + rbox(.27 * s, .07 * s, .28 * s, trim, .03).at(y=.17 * s)
    if rune: hd += slab(star(4, .10 * s, .04 * s), .26 * s, glow(rune).w(ol=.2)).at(rz=90) + Geo()
    return held(g + hd.at(z=L + .02) + ball(.06, .06, .08, trim).at(z=L + .18 * s))


def mace(L=.60, m=STEEL, trim=GOLD):
    g = tube([(0, 0, -.20), (0, 0, L)], .032, LEATHER, seg=8) + ball(.045, .045, .045, trim).at(z=-.21) + ball(.115, .115, .125, m).at(z=L + .03)
    for i in range(6): g += slab([(.08, -.10), (.19, 0), (.08, .10)], .035, trim).at(rz=i * 60, z=L + .03)
    return held(g + ball(.05, .05, .07, trim).at(z=L + .16))


def club(L=.62, c='#7a5232', spikes=True):
    g = tube([(0, 0, -.16), (0, 0, .15), (0, 0, L * .7), (0, 0, L), (0, 0, L + .06)], [.035, .045, .105, .125, .05], wood(c), seg=12)
    if spikes:
        for i in range(8):
            a = i * 2.4; z = L * .55 + .05 * i; g += tuft((math.cos(a) * .09, math.sin(a) * .09, z), (math.cos(a) * .14, math.sin(a) * .14, z), (math.cos(a) * .20, math.sin(a) * .20, z + .01), .032, metal('#9aa3b2'), flat_=1)
    return held(g)


def spear(L=1.15, m=STEEL, shaft=wood('#6b4226'), trim=GOLD, back=.65, kind='leaf', glowc=None):
    g = tube([(0, 0, -back), (0, 0, L - .3)], .028, shaft, seg=8) + ball(.04, .04, .05, trim).at(z=-back)
    if kind == 'leaf': g += blade(.40, [.03, .085, .075, .045, 0], .05, m).at(z=L - .32)
    if kind == 'halberd': g += blade(.38, [.03, .05, .045, .03, 0], .045, m).at(z=L - .30) + axehead(m, .78).at(rz=-90).at(z=L - .38) + slab([(0, -.05), (.20, .02), (0, .06)], .04, m).at(rz=90).at(z=L - .36)
    if kind == 'trident':
        for y in (-.13, 0, .13): g += tube([(0, y * .4, L - .34), (0, y, L - .22), (0, y, L - .08)], .022, m, seg=8) + blade(.17, [.045, .03, 0], .035, m).at(y=y, z=L - .10)
    if glowc: g += blade(.34, [.01, .035, .03, .015, 0], .06, glow(glowc).w(ol=0)).at(z=L - .28)
    return held(g + lathe([(.03, -.06), (.05, 0), (.03, .06)], trim, seg=12).at(z=L - .34))


def scythe(L=1.05, m=metal('#8f9bb5', .5), shaft=wood('#3a2a33'), glowc=None):
    g = tube([(0, 0, -.60), (0, .03, .1), (0, 0, L)], .030, shaft, seg=8)
    P = [(0, .0), (-.20, .11), (-.44, .10), (-.66, -.04), (-.80, -.26), (-.60, -.10), (-.40, -.04), (-.18, -.05), (0, -.10)]
    g += slab(P, .05, m, bevel=.02).at(rz=90).at(z=L - .02) + ball(.06, .06, .06, metal('#6a5a86')).at(z=L - .03)
    if glowc: g += slab([(-.10, -.02), (-.40, .0), (-.66, -.12), (-.42, .03), (-.18, .03)], .062, glow(glowc).w(ol=0)).at(rz=90).at(z=L - .02)
    return held(g)


def staff(kind='orb', c='#ff7a1a', shaft=wood('#6b4226'), trim=GOLD, L=.95, back=.72):
    g = tube([(0, 0, -back), (0, .01, -.1), (0, 0, L - .14)], [.030, .034, .036], shaft, seg=9) + ball(.042, .042, .05, trim).at(z=-back)
    z = L
    if kind == 'orb':
        g += ball(.125, .125, .125, Mat(c, glow=.75, gloss=1)).at(z=z + .05)
        for i in range(4):
            a = i / 4 * TAU; x, y = math.cos(a), math.sin(a); g += tube([(x * .03, y * .03, z - .15), (x * .15, y * .15, z - .03), (x * .14, y * .14, z + .12), (x * .06, y * .06, z + .22)], [.030, .032, .026, .006], trim, seg=7)
    elif kind == 'crystal':
        for dx, dy, h, r, rx, ry in ((0, 0, .36, .095, 0, 0), (.08, 0, .22, .06, 0, 24), (-.08, 0, .22, .06, 0, -24), (0, .08, .20, .055, -24, 0), (0, -.08, .20, .055, 24, 0)):
            g += lathe([(r * .55, 0), (r, h * .3), (r * .8, h * .65), (.002, h)], Mat(c, glow=.45, gloss=1), seg=6, soft=False).at(rx=rx, ry=ry).at(x=dx * .5, y=dy * .5, z=z - .10)
        g += lathe([(.04, -.05), (.09, 0), (.05, .05)], trim, seg=14).at(z=z - .12)
    elif kind == 'skull':
        sk = ball(.125, .125, .12, BONE, nu=16).at(z=z + .05) + rbox(.13, .12, .08, BONE, .025).at(y=-.02, z=z - .06)
        for s in (-1, 1): sk += ball(.034, .03, .038, glow(c)).at(x=s * .05, y=-.11, z=z + .04)
        for s in (-1, 1): sk += tube([(s * .08, 0, z + .10), (s * .19, 0, z + .18), (s * .17, 0, z + .32)], [.035, .028, .004], DARKIRON, seg=7)
        g += sk.at(rz=0)
    elif kind == 'branch':
        for a, l in ((0, .30), (2.1, .26), (4.2, .24)):
            x, y = math.cos(a), math.sin(a); g += tube([(0, 0, z - .2), (x * .13, y * .13, z - .02), (x * .11, y * .11, z + l * .7), (x * .02, y * .02, z + l)], [.036, .030, .022, .006], shaft, seg=7)
        g += ball(.085, .085, .10, Mat(c, glow=.8)).at(z=z + .05)
        for i in range(5): a = i * 1.3; g += tuft((math.cos(a) * .10, math.sin(a) * .10, z - .05 + .05 * i), (math.cos(a) * .19, math.sin(a) * .19, z + .05 * i), (math.cos(a) * .24, math.sin(a) * .24, z + .06 * i - .04), .04, Mat('#6fae3c', gloss=.2), flat_=.3)
    elif kind == 'halo':
        g += ring(.17, .028, trim, seg=24).at(rx=90).at(z=z + .08) + slab(star(8, .10, .05), .05, glow(c)).at(z=z + .08, rz=0) + tuft((0, 0, z + .24), (0, 0, z + .32), (0, 0, z + .40), .035, trim, flat_=1)
        for s in (-1, 1): g += tuft((s * .15, 0, z + .0), (s * .28, 0, z + .08), (s * .36, 0, z + .28), .055, Mat('#fff', fur=.4), flat_=.35)
    elif kind == 'moon':
        g += emblem('moon', GOLD, .15).at(z=z + .06) + ball(.07, .07, .07, glow(c)).at(x=.06, z=z + .06)
    elif kind == 'bolt':
        for s in (-1, 1): g += tube([(s * .03, 0, z - .15), (s * .17, 0, z - .02), (s * .15, 0, z + .20), (s * .05, 0, z + .30)], [.030, .036, .026, .005], trim, seg=7)
        g += emblem('bolt', glow(c), .13).at(z=z + .07)
    return held(g)


def bow(style='long', c=None, string='#f4ecd8', gem=None):
    """Arc tenu main gauche : l'arc est dans le plan YZ local une fois le bras tendu. Renvoie Geo (sans la corde)."""
    m = c or wood('#8a5a2e'); H = .62 if style != 'short' else .48
    P = [(0, .20, -H), (0, .03, -H * .82), (0, -.06, -H * .38), (0, .0, 0), (0, -.06, H * .38), (0, .03, H * .82), (0, .20, H)]
    g = tube(P, [.010, .026, .040, .036, .040, .026, .010], m, seg=9, n=30, flat_=.8) + tube([(0, 0, -.09), (0, 0, .09)], .044, LEATHER, seg=10)
    if style == 'elven':
        for s in (-1, 1): g += tuft((0, .02, s * H * .80), (0, -.13, s * H * .86), (0, -.16, s * H * 1.1), .035, GOLD, flat_=.5) + tuft((0, -.06, s * H * .35), (0, -.17, s * H * .42), (0, -.18, s * H * .62), .035, Mat('#6fae3c'), flat_=.5)
    if style in ('ice', 'fire'):
        col = '#8fe4ff' if style == 'ice' else '#ff8a2b'
        for s in (-1, 1):
            for k in (.35, .62, .85): g += tuft((0, -.05 + .05 * k, s * H * k), (0, -.16, s * H * (k + .05)), (0, -.22, s * H * (k + .22)), .045, Mat(col, glow=.5, gloss=1), flat_=.6)
    if gem: g += ball(.05, .05, .06, Mat(gem, glow=.5, gloss=1)).at(y=-.05)
    return g, H


def bowstring(H, c='#f4ecd8', arrowc=None):
    """Corde + flèche dynamiques : t d'armement lu dans fn.pull (0..1)."""
    st = Mat(c, ol=.15); sh = wood('#c79a5b')
    def fn(phase, anim, t):
        k = fn.pull; y = .18 + .42 * k
        g = tube([(0, .20, -H), (0, (.20 + y) / 2, -H / 2), (0, y, 0)], .008, st, seg=5, n=4) + tube([(0, y, 0), (0, (.20 + y) / 2, H / 2), (0, .20, H)], .008, st, seg=5, n=4)
        v = 1 if fn.arrow else .0001
        a = tube([(0, y, 0), (0, y - .78, 0)], .013, sh, seg=6, n=3) + loft([[(-.03, y - .76, 0), (0, y - .76, .035), (.03, y - .76, 0), (0, y - .76, -.035)], [(0, y - .92, 0)] * 4], M(arrowc or STEEL)) + slab([(-.02, -.045), (.02, -.045), (.02, .045), (-.02, .045)], .14, Mat('#e8e2d2' if not arrowc else lite(arrowc.c, .3))).at(y=y - .07)
        c0 = np.array([0, y - .4, 0]); a.v = (c0 if fn.arrow else c0 * 0) + (a.v - c0) * v  # flèche absente : rétractée dans la poignée
        return g + a
    fn.pull = 0.0; fn.arrow = True
    return fn


def crossbow():
    g = rbox(.09, .78, .10, wood('#7a4a28'), .03).at(y=-.22) + rbox(.11, .14, .13, STEEL, .03).at(y=-.56) + rbox(.075, .20, .15, wood('#5a3520'), .03).at(y=.22, z=-.05)
    g += tube([(-.46, -.30, .03), (-.26, -.50, .03), (0, -.56, .03), (.26, -.50, .03), (.46, -.30, .03)], [.016, .034, .042, .034, .016], STEEL, seg=8, n=16)
    g += tube([(-.45, -.30, .05), (0, -.10, .065), (.45, -.30, .05)], .008, Mat('#f4ecd8', ol=.2), seg=5)
    g += tube([(0, -.10, .075), (0, -.66, .075)], .014, wood('#c79a5b'), seg=6) + loft([[(-.032, -.66, .075), (0, -.66, .107), (.032, -.66, .075), (0, -.66, .043)], [(0, -.82, .075)] * 4], STEEL)
    return g


def shield(style='kite', c='#3566b8', trim=GOLD, emb='cross', k=1.0, ec=GOLD):
    """Bouclier face à -Y, centré sur la main."""
    if style == 'kite': P = [(0, -.52), (.20, -.28), (.31, .02), (.32, .26), (.17, .33), (0, .36), (-.17, .33), (-.32, .26), (-.31, .02), (-.20, -.28)]
    elif style == 'tower': P = [(0, -.60), (.24, -.50), (.36, -.34), (.36, .36), (.22, .46), (0, .50), (-.22, .46), (-.36, .36), (-.36, -.34), (-.24, -.50)]
    elif style == 'heater': P = [(0, -.38), (.18, -.20), (.27, .02), (.27, .25), (0, .29), (-.27, .25), (-.27, .02), (-.18, -.20)]
    else: P = disc(.33, 22)
    P = sc2(P, k)
    def curve(g): return g.warp(lambda x, y, z: (x, y + .45 * x * x + .10 * z * z, z))
    g = slab(P, .07, trim, bevel=.02, smooth=False, puff=0)
    inn = slab([(x * .84, z * .86) for x, z in P], .10, M(c) if isinstance(c, Mat) else Mat(c, gloss=.25), bevel=.02, puff=.03)
    g = curve(g + inn)
    if emb:
        e = emblem(emb, ec, .13 * k) if emb != 'boss' else ball(.11 * k, .07 * k, .11 * k, trim)
        g += e.at(y=-.085 if emb != 'boss' else -.06)
    if style == 'round':
        for i in range(8): a = i / 8 * TAU; g += ball(.022, .022, .022, trim).at(x=math.cos(a) * .285 * k, y=-.03 + .03, z=math.sin(a) * .285 * k)
    return g.at(y=-.12)


def book(c='#7a2f8f', glowc='#c78bff', open_=True):
    if open_:
        g = None
        for s in (-1, 1): g = rbox(.26, .32, .035, leather(c), .012).at(x=s * .13, ry=s * -16, z=.02) + rbox(.235, .29, .045, Mat('#f4e9cf'), .012).at(x=s * .125, ry=s * -16, z=.055) + g
        for s in (-1, 1):
            for i in range(3): g += rbox(.15, .018, .008, flat(mix(glowc, '#3a1a50', .3)), .003).at(x=s * .13, y=-.07 + i * .06, z=.082, ry=s * -16)
        return g.at(rx=28)
    return rbox(.26, .09, .34, leather(c), .03) + rbox(.24, .075, .31, Mat('#f4e9cf'), .02).at(x=.02) + emblem('star', GOLD, .07).at(y=-.055)


def orb(c, r=.12): return ball(r, r, r, Mat(c, glow=.8, gloss=1)) + ball(r * .5, r * .5, r * .5, flat('#fff')).at(x=-r * .35, y=-r * .6, z=r * .35)


def shuriken(c=metal('#9fb0c8', .6)): return held(slab(star(4, .22, .065), .04, c, bevel=.012).at(rz=90) + ball(.045, .045, .045, DARKIRON))


def lute():
    w = wood('#b9733a'); g = ball(.21, .11, .27, w, nu=20).at(z=-.12) + slab([(x * .19, z * .25) for x, z in disc(1, 18)], .05, Mat('#e7b877', wood=.5)).at(y=-.085, z=-.12) + slab(disc(.06, 14), .03, Mat('#2a1620', ol=.3)).at(y=-.12, z=-.06)
    g += rbox(.07, .05, .46, wood('#6b3f22'), .015).at(y=-.05, z=.34) + rbox(.10, .05, .14, wood('#4a2a18'), .015).at(y=-.03, z=.60, rx=-18)
    for i in range(3): g += tube([(-.02 + i * .02, -.125, -.26), (-.02 + i * .02, -.085, .56)], .004, flat('#fff6da'), seg=4, n=3)
    return g


def wings(kind='angel', c='#ffffff', c2=None, k=1.0):
    """Aile droite/gauche à poser sur des articulations wingR/wingL (côté +X)."""
    if kind == 'angel':
        g = None
        for r, (n, L, w, z, mm) in enumerate(((8, .80, .125, .0, c), (7, .56, .11, .05, lite(c2 or '#ffe9b0', .5)), (5, .36, .10, .10, c2 or '#ffe9b0'))):
            for i in range(n):
                t = i / (n - 1); a = math.radians(62 - 118 * t); l = L * (1 - .36 * t) * k
                p0 = np.array([.06 + .24 * (1 - t) * .9, .03 * r * -1, .06 + .22 * (1 - t) + z * .4]) * k; d = np.array([math.cos(a), .12, math.sin(a)])
                g = tuft(p0, p0 + d * l * .5 + np.array([0, .02, .04]), p0 + d * l, w * k, Mat(mm, fur=.35), flat_=.28) + g
        return g + tube([(0, 0, 0), (.16 * k, 0, .20 * k), (.36 * k, .02, .34 * k)], [.05, .055, .02], Mat(c, fur=.3))
    if kind == 'bat':
        bone = [(0, 0, 0), (.30 * k, .04, .36 * k), (.52 * k, .06, .46 * k)]
        tips = [(1.05 * k, .14, .30 * k), (.96 * k, .15, -.12 * k), (.66 * k, .14, -.40 * k), (.26 * k, .10, -.38 * k)]
        m = Mat(c2 or c); g = tube(bone, [.05, .045, .04], M(c)); w = bone[1]
        for t in tips: g += tube([w, tuple((np.array(w) + t) / 2 + np.array([0, -.02, .06 * k])), t], [.034, .026, .006], M(c), seg=7)
        ring_ = [bone[2]] + tips + [(0, .06, -.20 * k)]
        for a, b in zip(ring_[:-1], ring_[1:]):
            A = np.array(a, float); B = np.array(b, float); W = np.array(w, float)
            mid = (A + B) / 2 * .80 + W * .20
            def s(u, v, A=A, B=B, W=W, mid=mid):
                e = A * (1 - u) ** 2 + 2 * mid * u * (1 - u) + B * u * u; return tuple(W * (1 - v) + e * v + np.array([0, .04 * math.sin(v * math.pi), 0]))
            p = grid(6, 5, s, m.w(ol=.6)); q = p.copy(); q.v = q.v + np.array([0, .018, 0]); q.f = [tuple(reversed(x)) for x in q.f]; g += p + q
        return g + tuft(w, np.array(w) + [0, 0, .08 * k], np.array(w) + [.02, .0, .18 * k], .035, BONE, flat_=1)
