"""Assemblage final : découpe, atlas, WebP. Chaque section est indépendante (lancer plusieurs sections en parallèle).
pack_assets.py <travail> <public/assets> section...   sections : ui icons faces skills units portraits cards bg ground props castle build fx misc"""
import sys, os, json, glob, math
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont
from scipy import ndimage as nd
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
from prep import protect

W, OUT = sys.argv[1], sys.argv[2]
ENVS = dict(prairie=21, automne=3, desert=5, neige=8, marais=4, cendres=6)
HEADS = dict(wolf=(235, 350, 190), slime=(512, 520, 440), bat=(280, 390, 250), spider=(345, 540, 240), drake=(240, 365, 215), arachnea=(370, 490, 250), fenryr=(245, 345, 200), vharaxis=(255, 355, 225),
             crabe=(523, 437, 205), sanglier=(252, 367, 213), feufollet=(427, 715, 245), mimique=(405, 320, 256), oeil=(288, 448, 256), belier=(215, 565, 185), hydre=(320, 330, 245),
             scorpion=(469, 590, 190), manticore=(245, 455, 230), dragon_os=(230, 380, 210), horreur=(405, 427, 262))
BOSS = 'gorrak arachnea fenryr vharaxis necrothus malgorth titanoth'.split()
NAMES = [os.path.basename(f)[:-5] for f in sorted(glob.glob(f'{W}/paint/*.json'))]
HEROES = 'aldric isaure godefroy kenji elwyn gaspard maelys pyra ignis nivea voltar mirabel brunhart ragna koru ombre vipere kage sylvan zahra gromm celeste anselme fauvel auguste seraphine mortis morwen sigrun drakonis artheon astraea odrak'.split()
# Version 1.1.0 : rangée dans ui/icons2, ui/faces2 et ui/skills2. Les premiers atlas ne sont jamais réécrits : leurs images ne perdent rien.
HEROES2 = 'tancrede mahaut hjalmor colin rosaline tarek selenia ondine horace ravenna cendrine bastien neree ushna azhar merle nadja yuki aurel melusine ozwald maiwenn liora corbin clotaire eloise ambroise ossian vespera ailis vaelis zephyrine umbriel'.split()
FOES2 = 'rat sporeux crabe harpie sanglier gnoll momie gargouille naga minotaure feufollet mimique vampire chevalier_givre oeil belier pyromancien hydre scorpion tambour yeti ange_dechu golem_lave rodeur archimage manticore dragon_os bourreau colosse_cristal elementaire cyclope garde_demon horreur'.split()
missing = []


def dst(p): f = f'{OUT}/{p}'; os.makedirs(os.path.dirname(f), exist_ok=True); return f
def webp(im, p, q=88, **k): im.save(dst(p), 'WEBP', quality=q, method=5, alpha_quality=95, **k)
def have(p):
    ok = os.path.exists(f'{W}/{p}')
    if not ok: missing.append(p)
    return ok
def arr(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1'), 'RGBA')
def bleed(a, n=3):
    """Étend les couleurs sous les bords transparents : évite les liserés au filtrage."""
    m = a[..., 3] > .02; i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); b = a.copy(); b[..., :3] = a[..., :3][i[0], i[1]]; return b


def painted(base, paint, keep=3.0):
    """Couleurs peintes, contour et transparence du rendu de base ; visage d'origine fondu dans la peinture si son masque existe."""
    b = arr(base); p = np.array(Image.open(paint).convert('RGB').resize((b.shape[1], b.shape[0]), Image.LANCZOS)); n = base[:-len('.base.png')]
    if os.path.exists(n + '.face.png'): p = protect(n, p)
    p = p.astype(np.float32) / 255
    d = nd.distance_transform_edt(b[..., 3] > .5); k = np.clip((d - 1) / keep, 0, 1)[..., None]; o = b.copy(); o[..., :3] = b[..., :3] * (1 - k) + p * k; return bleed(o)


def atlas(frames, path, width=2048, pad=3, q=90, meta=None, trim=True):
    """frames : {nom: Image RGBA}. Écrit un atlas Phaser (JSON hash)."""
    rec = {}
    for n, im in frames.items():
        bb = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox() if trim else None; bb = bb or (0, 0, *im.size); rec[n] = (im.crop(bb), bb, im.size)
    order = sorted(rec, key=lambda n: (-rec[n][0].height, -rec[n][0].width)); x = y = pad; row = 0; pos = {}
    for n in order:
        w, h = rec[n][0].size
        if x + w + pad > width: x = pad; y += row + pad; row = 0
        pos[n] = (x, y); x += w + pad; row = max(row, h)
    H = y + row + pad; S = Image.new('RGBA', (width, H)); fr = {}
    for n in rec:
        im, bb, sz = rec[n]; S.paste(im, pos[n]); fr[n] = dict(frame=dict(x=pos[n][0], y=pos[n][1], w=im.width, h=im.height), rotated=False, trimmed=bb != (0, 0, *sz), spriteSourceSize=dict(x=bb[0], y=bb[1], w=im.width, h=im.height), sourceSize=dict(w=sz[0], h=sz[1]))
    webp(img(bleed(np.asarray(S).astype(np.float32) / 255)), path + '.webp', q); json.dump(dict(frames=fr, meta=dict(image=os.path.basename(path) + '.webp', size=dict(w=width, h=H), scale='1', **(meta or {}))), open(dst(path + '.json'), 'w'), separators=(',', ':')); print(path, len(fr), (width, H), os.path.getsize(dst(path + '.webp')) // 1024, 'Ko')


def fitsq(a, size, fill=.95):
    im = img(a) if isinstance(a, np.ndarray) else a; bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); im = im.crop(bb); k = size * fill / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS); o = Image.new('RGBA', (size, size)); o.paste(im, ((size - im.width) // 2, (size - im.height) // 2)); return o


# ------------------------------------------------------------------ interface
def ui():
    d = json.load(open(f'{W}/ui/ui.json')); atlas({n: Image.open(f'{W}/ui/{n}.png').convert('RGBA') for n in d}, 'ui/ui', 2048, 4, 94, trim=False); json.dump(d, open(dst('ui/slices.json'), 'w'), separators=(',', ':'))
    v = Image.open(f'{W}/tex_velvet_soft.png').convert('RGB').resize((512, 512), Image.LANCZOS); webp(v, 'ui/tex_velvet.webp', 86); webp(Image.open(f'{W}/gen/tex_wood.png').convert('RGB').resize((512, 512), Image.LANCZOS), 'ui/tex_wood.webp', 82)


def icons():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/blender'); names = json.load(open(f'{W}/items/names.json'))
    icon_atlas({sh: ns for sh, ns in names.items() if not sh.endswith('2')}, 'ui/icons')


def icons2():
    names = json.load(open(f'{W}/items/names.json')); icon_atlas({sh: ns for sh, ns in names.items() if sh.endswith('2')}, 'ui/icons2')


def icon_atlas(names, path):
    fr = {}
    for sh, ns in names.items():
        b, p = f'{W}/items/{sh}.base.png', f'{W}/items/{sh}.paint.png'; a = painted(b, p, 4) if os.path.exists(p) else bleed(arr(b))
        for i, n in enumerate(ns): r, c = divmod(i, 4); fr[n] = fitsq(a[r * 256:r * 256 + 256, c * 256:c * 256 + 256], 168)
    atlas(fr, path, 2048, 3, 90)


# ------------------------------------------------------------------ personnages
def full(n): b, p = f'{W}/paint/{n}.base.png', f'paint/{n}.paint.png'; return painted(b, f'{W}/{p}', 4) if have(p) else bleed(arr(b))


def faces():
    fr = face_frames([n for n in NAMES if not n.startswith('guard') and n not in HEROES2 + FOES2])
    for t in range(6): fr[f'castle{t}'] = fitsq(castle_img(t), 136, .98)
    atlas(fr, 'ui/faces', 2048, 3, 90)


def faces2(): atlas(face_frames(HEROES2 + FOES2), 'ui/faces2', 2048, 3, 90)


def face_frames(names):
    H = json.load(open(f'{W}/heads.json')); fr = {}
    for n in names:
        x, y, r = H.get(n) or HEADS[n]; r *= 1.0 if n in HEADS else 1.24; y += 0 if n in HEADS else r * .02; a = img(full(n)); k = 128 / (2 * r); sz = 136; s = sz / k; im = a.crop((round(x - s / 2), round(y - s / 2), round(x + s / 2), round(y + s / 2))).resize((sz, sz), Image.LANCZOS)
        m = np.asarray(im).astype(np.float32) / 255; yy, xx = np.mgrid[0:sz, 0:sz]; q = np.maximum(np.abs(xx - sz / 2 + .5), np.abs(yy - sz / 2 + .5)); rr = np.hypot(np.maximum(np.abs(xx - sz / 2 + .5) - 46, 0), np.maximum(np.abs(yy - sz / 2 + .5) - 46, 0)); m[..., 3] *= np.clip((22 - rr) / 1.2, 0, 1); fr[n] = img(m)
    return fr


def skills(): skill_atlas(HEROES, 'ui/skills')
def skills2(): skill_atlas(HEROES2, 'ui/skills2')


def skill_atlas(names, path):
    fr = {}; sz = 184; yy, xx = np.mgrid[0:sz, 0:sz]; r = np.hypot(np.maximum(np.abs(xx - sz / 2 + .5) - sz / 2 + 24, 0), np.maximum(np.abs(yy - sz / 2 + .5) - sz / 2 + 24, 0)); al = np.clip((24 - r) / 1.3, 0, 1)
    for n in names:
        if have(f'skills/{n}.png'): a = np.asarray(Image.open(f'{W}/skills/{n}.png').convert('RGB').crop((20, 20, 620, 620)).resize((sz, sz), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))).astype(np.float32) / 255
        else: a = np.ones((sz, sz, 3), np.float32) * np.array([.25, .18, .35])
        fr[n] = img(np.dstack([a, al]))
    atlas(fr, path, 2048, 4, 88, trim=False)


def units():
    for n in NAMES:
        for d in ('atlas', 'atlas_tmp'):
            f = f'{W}/{d}/{n}'
            if os.path.exists(f + '.json') and os.path.exists(f + '.png'):
                if d == 'atlas_tmp': missing.append(f'atlas/{n}')
                o = dst(f'units/{n}.webp')
                if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f + '.png') and os.path.getmtime(o) > os.path.getmtime(f + '.json'): break
                j = json.load(open(f + '.json')); j['meta']['image'] = n + '.webp'; webp(img(bleed(arr(f + '.png'))), f'units/{n}.webp', 88); json.dump(j, open(dst(f'units/{n}.json'), 'w'), separators=(',', ':')); print(n, os.path.getsize(o) // 1024, 'Ko'); break
        else: missing.append(f'atlas/{n}')


def portraits2(): portraits(HEROES2)


def portraits(names=HEROES + ['gorrak', 'vharaxis']):
    for n in names:  # les deux boss servent à l'écran-titre
        im = img(full(n)); bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); im = im.crop(bb); k = min(1, 620 / im.height, 620 / im.width); webp(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), f'portraits/{n}.webp', 88)


def cards():
    for c in 'guerrier archer mage chevalier assassin invocateur guerisseur paladin necromancien legendaire'.split():
        if have(f'gen/card_{c}.png'): webp(Image.open(f'{W}/gen/card_{c}.png').convert('RGB').resize((480, 611), Image.LANCZOS), f'cards/{c}.webp', 82)


# ------------------------------------------------------------------ décors
def big(p, w):
    """Version agrandie par Real-ESRGAN si elle existe, sinon Lanczos + accentuation."""
    f = f'{W}/up/{os.path.basename(p)}'; im = Image.open(f if os.path.exists(f) else f'{W}/{p}').convert('RGB'); 
    if not os.path.exists(f): missing.append('up/' + os.path.basename(p))
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); return im if os.path.exists(f) else im.filter(ImageFilter.UnsharpMask(1.6, 70, 2))


def bg():
    for e, s in ENVS.items(): im = big(f'gen/bg_{e}_{s}.png', 1920); webp(im, f'bg/{e}.webp', 84); webp(im.resize((640, 366), Image.LANCZOS), f'bg/th_{e}.webp', 80)
    if have('gen/title.png'): webp(big('gen/title.png', 1920), 'bg/title.webp', 86)
    else: webp(big('gen/bg_prairie_34.png', 1920), 'bg/title.webp', 84)
    webp(big('gen/map.png' if have('gen/map.png') else 'gen/bg_prairie_34.png', 1600), 'bg/map.webp', 84)


def ground():
    for e in ENVS:
        b, p = f'{W}/ground/{e}.base.png', f'ground/{e}.paint.png'; a = painted(b, f'{W}/{p}', 6) if have(p) else bleed(arr(b)); im = img(a); f = f'{W}/up/ground_{e}.png'; w = 1920
        if os.path.exists(f): r = np.asarray(Image.open(f).convert('RGB').resize((w, round(im.height * w / im.width)), Image.LANCZOS)).astype(np.float32) / 255; al = np.asarray(im.getchannel('A').resize((w, r.shape[0]), Image.LANCZOS)).astype(np.float32) / 255; im = img(np.dstack([r, al]))
        else: missing.append('up/ground_' + e); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        q = arr(im) if not isinstance(im, Image.Image) else np.asarray(im).astype(np.float32) / 255
        if e != 'neige':  # reste de ciel pâle laissé par la peinture au-dessus de la crête
            pale = q[..., :3].min(2) > .66; lab, _ = nd.label(pale | (q[..., 3] < .05)); sky = lab == lab[0, 0]; sky = nd.binary_dilation(sky, iterations=2) & (np.arange(len(q))[:, None] < len(q) * .5); q[..., 3] *= 1 - nd.gaussian_filter(sky.astype(np.float32), .8); q = bleed(q)
        if e == 'marais': k = np.array([.70, .70, .86], np.float32); g = q[..., :3].mean(2, keepdims=True); q[..., :3] = np.clip((q[..., :3] * .78 + g * .22) * k, 0, 1)
        webp(img(q), f'bg/ground_{e}.webp', 84)


def cutwhite(path, base=None, thr=.085):
    """Détourage d'une planche peinte sur fond blanc : le fond est la zone claire reliée au bord ; un trou enfermé n'est percé que si le gabarit y est vide."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32) / 255; q = a[a.min(2) > .86]; c = np.median(q, 0) if len(q) > 5000 else np.ones(3, np.float32)
    d = np.abs(a - c).max(2); lab, n = nd.label(d < thr); e = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}; area = np.bincount(lab.ravel()); empty = None
    if base: b = np.asarray(Image.open(base).convert('RGB')).astype(np.float32) / 255; empty = nd.mean((b.min(2) > .97).astype(np.float32), lab, np.arange(n + 1))
    bg = np.isin(lab, [k for k in range(1, n + 1) if k in e or (area[k] > 14 and (not base or empty[k] > .5))]); near = nd.binary_dilation(bg, iterations=3); fg = nd.minimum_filter(a.mean(2), 5)
    al = np.where(bg, 0, np.where(near, np.clip((c.mean() - a.mean(2)) / np.maximum(c.mean() - fg, .12), 0, 1), 1)); k = al[..., None]; rgb = np.where(k > .05, (a - c * (1 - k)) / np.maximum(k, .2), a); return bleed(np.dstack([np.clip(rgb, 0, 1), al]))


def cutneutral(path):
    """Détourage d'un objet seul sur fond neutre (blanc, gris ou halo) : remplissage depuis les bords à travers les teintes claires sans couleur."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32) / 255; g = nd.gaussian_filter(a, (.8, .8, 0)); q = (g.max(2) - g.min(2) < .085) & (g.min(2) > .58) | (g.max(2) - g.min(2) < .20) & (g.min(2) > .78); lab, n = nd.label(q); e = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); bg = np.isin(lab, e[e > 0]); c = np.median(a[bg], 0)
    area = np.bincount(lab.ravel(), minlength=n + 1); d = nd.mean(np.abs(a - c).max(2), lab, np.arange(n + 1)); hole = (area > 24) & (area < 700) & (np.asarray(d) < .05); hole[0] = False; m = nd.binary_opening(~(bg | hole[lab]), iterations=1); L, k = nd.label(m); m = L == 1 + np.argmax(nd.sum(m, L, np.arange(1, k + 1)))
    al = np.clip(nd.gaussian_filter(nd.binary_erosion(m, iterations=1).astype(np.float32), .9) * 1.5 - .2, 0, 1); i = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=3), return_distances=False, return_indices=True); rgb = np.where((al < .98)[..., None], a[i[0], i[1]], a); return np.dstack([rgb, al])


def parts(o, minarea=2200, gap=6, inside=False):
    m = nd.binary_dilation(o[..., 3] > .3, iterations=gap); lab, n = nd.label(m); r = []
    for i, sl in enumerate(nd.find_objects(lab)):
        q = o[sl].copy(); q[..., 3] *= lab[sl] == i + 1
        if inside and (sl[0].start <= gap + 1 or sl[1].start <= gap + 1 or sl[0].stop >= o.shape[0] - gap - 1 or sl[1].stop >= o.shape[1] - gap - 1): continue
        if (q[..., 3] > .5).sum() > minarea: r.append(((sl[0].start // 200, sl[1].start), q))
    return [q for _, q in sorted(r, key=lambda t: t[0])]


SKIP = dict(prairie=(7,), cendres=(6,))  # cases de la planche écartées après contrôle visuel


def props():
    """Les éléments trop étroits, coupés par le bord de la planche ou minuscules sont écartés."""
    for e in ENVS:
        fr = {}
        if have(f'props/{e}.p2.png'):
            o = cutwhite(f'{W}/props/{e}.p2.png', f'{W}/props/{e}.base.png' if e == 'neige' else None)
            for c in SKIP.get(e, ()): o[(0, 345, 685)[c // 3]:(345, 685, 1024)[c // 3], c % 3 * 341:c % 3 * 341 + 342, 3] = 0
            if e == 'cendres': o[..., 3] *= 1 - np.clip((o[..., :3].min(2) - .80) / .08, 0, 1)
            if e == 'cendres':  # socles de sable trop clairs pour un sol de basalte : rabattus vers la cendre
                v = o[..., :3].max(2); t = np.clip((.50 - (v - o[..., :3].min(2)) / np.maximum(v, .01)) / .14, 0, 1) * np.clip((v - .36) / .2, 0, 1); Y = np.arange(1024)[:, None]; t *= np.max([np.clip((Y - q + 62) / 14, 0, 1) * (Y < q + 14) for q in (326, 664, 1000)], 0); o[..., :3] = o[..., :3] * (1 - t[..., None] * .62) + t[..., None] * np.array((.03, .02, .05))
            L = parts(o, 3200, 3)
            for i, q in enumerate(L):
                h, w = q.shape[:2]; k = min(1, 300 / max(h, w))
                if max(h, w) > 480: continue
                fr[f'{e}_{i}'] = img(q).resize((round(w * k), round(h * k)), Image.LANCZOS)
        if not fr: fr[f'{e}_0'] = Image.new('RGBA', (8, 8))
        atlas(fr, f'bg/props_{e}', 1024, 3, 88)
    fr = {}
    if have('props/clouds.p2.png'):
        a = np.asarray(Image.open(f'{W}/props/clouds.p2.png').convert('RGB')).astype(np.float32) / 255; c = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)]), 0); al = np.clip((a[..., 0] - c[0] - .06) / max(.2, .8 - c[0]), 0, 1); al = nd.gaussian_filter(al, .7); k = al[..., None]; rgb = np.clip((a - c * (1 - k)) / np.maximum(k, .25), 0, 1); rgb = rgb * .75 + .25; o = bleed(np.dstack([rgb, al]))
        for i, q in enumerate(parts(o, 5000, 8)): fr[f'cloud_{i}'] = img(q)
    if not fr: fr['cloud_0'] = Image.new('RGBA', (8, 8))
    atlas(fr, 'bg/clouds', 1024, 4, 84)


def build():
    for b in 'ferme caserne marche mine cristal academie forge observatoire'.split():
        if have(f'gen/b_{b}.png'): o = img(cutneutral(f'{W}/gen/b_{b}.png')); webp(fitsq(o, 340, .99), f'build/{b}.webp', 88)
        else: webp(Image.new('RGBA', (8, 8)), f'build/{b}.webp')


# ------------------------------------------------------------------ château
def castle_img(t, d=''):
    b, p = f'{W}/castle/castle{t}{d}.base.png', f'castle/castle{t}{d}.paint.png'; return painted(b, f'{W}/{p}', 3) if os.path.exists(f'{W}/{p}') else bleed(arr(b))  # peinture facultative


def cracks(a, mask, seed):
    """Lézardes ramifiées, éclats et suie, uniquement sur la maçonnerie."""
    H, Wd = mask.shape; rng = np.random.default_rng(seed); K = 2; L = Image.new('L', (Wd * K, H * K)); D = ImageDraw.Draw(L); ys, xs = np.nonzero(mask)
    def run(x, y, ang, w, n):
        for _ in range(n):
            s = rng.uniform(7, 15); ang += rng.normal(0, .55); nx, ny = x + math.cos(ang) * s, y + math.sin(ang) * s; D.line([(x * K, y * K), (nx * K, ny * K)], fill=255, width=max(1, round(w * K)))
            if rng.random() < .24 and w > 1.1: run(nx, ny, ang + rng.choice([-1, 1]) * rng.uniform(.6, 1.1), w * .6, n // 2)
            x, y = nx, ny; w *= .9
    for _ in range(26): i = rng.integers(len(ys)); run(xs[i], ys[i], rng.uniform(.9, 2.2), rng.uniform(2.2, 4.4), rng.integers(6, 13))
    c = np.asarray(L.resize((Wd, H), Image.LANCZOS)).astype(np.float32) / 255 * mask; hi = np.clip(np.roll(c, (2, 2), (0, 1)) - c, 0, 1) * mask; n = nd.gaussian_filter(rng.normal(size=(H, Wd)), 34); n /= n.std(); soot = np.clip(n - .35, 0, 1) * .62 * (a[..., 3] > .5); o = a.copy(); o[..., :3] *= 1 - soot[..., None] * np.array([.80, .84, .80]); o[..., :3] = o[..., :3] * (1 - c[..., None] * .92) + np.array([.07, .04, .09]) * c[..., None] * .92; o[..., :3] += hi[..., None] * .22; return np.clip(o, 0, 1)


def castle():
    J = []
    for t in range(6):
        j = json.load(open(f'{W}/castle/castle{t}.json')); J.append(j); m = np.asarray(Image.open(f'{W}/castle/castle{t}.mask.png'))[..., 0]
        for d in ('', 'd'):
            a = castle_img(t, d)
            if d: a = cracks(a, nd.binary_erosion(a[..., 3] > .6, iterations=2) & (m == 5), 40 + t)
            webp(img(a), f'castle/castle{t}{d}.webp', 90); md = np.asarray(Image.open(f'{W}/castle/castle{t}{d}.mask.png'))[..., 0]; f = (md == 10).astype(np.float32); f = np.clip(nd.gaussian_filter(nd.binary_closing(f > .5, iterations=1).astype(np.float32), .7) * 1.5 - .1, 0, 1); q = a.copy(); q[..., 3] *= f; webp(img(q), f'castle/castle{t}{d}f.webp', 90)
    json.dump(J, open(dst('castle/castle.json'), 'w'), separators=(',', ':')); print('castle ok', np.unique(m)[:20])


def fx():
    for f in sorted(glob.glob(f'{W}/fx/*.png')):
        n = os.path.basename(f)[:-4]; j = json.load(open(f[:-4] + '.json')); j['meta']['image'] = n + '.webp'; webp(img(bleed(arr(f))), f'fx/{n}.webp', 86); json.dump(j, open(dst(f'fx/{n}.json'), 'w'), separators=(',', ':'))


# ------------------------------------------------------------------ police de dégâts, logo, icône
def misc():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F = ImageFont.truetype(f'{root}/public/fonts/LilitaOne.ttf', 92); ch = '0123456789+-,.!%KMdBTQai Esquivée'; ch = ''.join(dict.fromkeys(ch)); g = {}; x = y = 2; row = 0; S = Image.new('RGBA', (1024, 420)); asc, desc = F.getmetrics(); lines = []; sz = 48; k = sz / 92
    for c in ch:
        w = F.getlength(c); im = Image.new('L', (int(w) + 40, asc + desc + 40)); ImageDraw.Draw(im).text((20, 20), c, 255, F); m = np.asarray(im).astype(np.float32) / 255; d = nd.distance_transform_edt(m < .5); o = np.clip(9.5 - d, 0, 1); yy = np.linspace(0, 1, m.shape[0])[:, None]; rgb = np.zeros((*m.shape, 3)) + np.array([.10, .055, .12]); f = np.clip(1.06 - yy * .30, 0, 1)[..., None]; rgb = rgb * (1 - m[..., None]) + np.broadcast_to(f, (*m.shape, 1)) * m[..., None]
        sh = np.roll(o, 7, 0); al = np.maximum(o, sh * .85); i2 = img(np.dstack([rgb, al])).resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); bb = i2.getbbox() or (0, 0, 2, 2); i2 = i2.crop(bb)
        if x + i2.width + 3 > 1024: x = 2; y += row + 3; row = 0
        S.paste(i2, (x, y)); lines.append(f'char id={ord(c)} x={x} y={y} width={i2.width} height={i2.height} xoffset={round(bb[0] - 20 * k)} yoffset={round(bb[1] - 20 * k)} xadvance={round(w * k + 2)} page=0 chnl=15'); x += i2.width + 3; row = max(row, i2.height)
    S = S.crop((0, 0, 1024, y + row + 4)); S.save(dst('ui/num.png'), optimize=True)
    open(dst('ui/num.fnt'), 'w').write(f'<?xml version="1.0"?><font><info face="num" size="{sz}"/><common lineHeight="{round((asc + desc) * k)}" base="{round(asc * k)}" scaleW="1024" scaleH="{S.height}" pages="1" packed="0"/><pages><page id="0" file="num.png"/></pages><chars count="{len(lines)}">' + ''.join('<' + ' '.join([l.split(' ')[0]] + [f'{a.split("=")[0]}="{a.split("=")[1]}"' for a in l.split(' ')[1:]]) + '/>' for l in lines) + '</chars></font>')
    if have('ui/logo.png'): webp(Image.open(f'{W}/ui_logo/logo.png') if os.path.exists(f'{W}/ui_logo/logo.png') else Image.open(f'{W}/ui/logo.png'), 'ui/logo.webp', 92)


for s in sys.argv[3:]: globals()[s]()
if missing: print('EN ATTENTE :', ' '.join(sorted(set(missing)))[:1500])
