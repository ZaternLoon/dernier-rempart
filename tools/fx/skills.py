"""Compose les 66 illustrations de compétences avec les vraies armes, créatures et effets du jeu.
skills.py <travail> [noms…]   ->  skills/<héros>.png"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

JEU = os.environ.get('JEU') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')  # images déjà rangées dans le jeu
W = sys.argv[1]; ONLY = sys.argv[2:]; sys.argv = [sys.argv[0], W, '/dev/null']
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import pack_assets as pa

S = 640
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
CACHE = {}


def rangee(p, n):
    """Image d'un atlas du jeu, pour ce qui n'est plus dans le dossier de travail."""
    f = json.load(open(f'{JEU}/{p}.json'))['frames'][n]['frame']; return Image.open(f'{JEU}/{p}.webp').convert('RGBA').crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def item(n):
    """Objet peint en 256 px."""
    for sh, ns in json.load(open(f'{W}/items/names.json')).items():
        if n in ns:
            p = f'{W}/items/{sh}.paint.png'; a = pa.painted(f'{W}/items/{sh}.base.png', p, 4) if os.path.exists(p) else pa.arr(f'{W}/items/{sh}.base.png')
            r, c = divmod(ns.index(n), 4); return pa.img(a[r * 256:r * 256 + 256, c * 256:c * 256 + 256])
    return rangee('ui/icons', n)


def fx(n, i):
    if not os.path.exists(f'{W}/fx/{n}.json'): return rangee(f'fx/{n}', f'{n}_{i}')
    d = json.load(open(f'{W}/fx/{n}.json')); f = d['frames'].get(f'{n}_{i}') or d['frames'][n if i is None else str(i)]; r = f['frame']; return Image.open(f'{W}/fx/{n}.png').convert('RGBA').crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))


def grain(n):
    if not os.path.exists(f'{W}/fx/particles.json'): return rangee('fx/particles', n)
    r = json.load(open(f'{W}/fx/particles.json'))['frames'][n]['frame']; return Image.open(f'{W}/fx/particles.png').convert('RGBA').crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))


def get(k):
    if k not in CACHE:
        t, n = k.split(':'); n, _, i = n.partition('/')
        im = item(n) if t == 'i' else fx(n, int(i or 0)) if t == 'f' else grain(n) if t == 'g' else pa.img(pa.full(n)) if os.path.exists(f'{W}/paint/{n}.base.png') else rangee(f'units/{n}', f'{i or "idle"}_0'); bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); CACHE[k] = im.crop(bb)
    return CACHE[k]


class Scene:
    def __init__(s, dark, mid, glow, cx=320, cy=320, rays=14, seed=1, sun=None):
        r = np.hypot(xx - cx, yy - cy) / 430; a = np.arctan2(yy - cy, xx - cx); D, M, G = hx(dark), hx(mid), hx(glow)
        rr = np.random.default_rng(seed); w = sum(np.sin(a * k + rr.uniform(0, 6)) * v for k, v in ((rays, .6), (rays * 2 + 1, .4)))
        b = mix(np.broadcast_to(M, (S, S, 3)), D, np.clip(r, 0, 1) ** 1.1); b = mix(b, G, (np.clip(1 - r * 1.25, 0, 1) ** 2) * .95); b = mix(b, G, np.clip(w - .25, 0, .5) * .5 * np.clip(1 - r * .8, 0, 1) * np.clip(r * 4, 0, 1))
        if sun: x, y, q, c = sun; d = np.hypot(xx - x, yy - y); b = mix(b, hx(c), np.clip(1 - (d - q) / 90, 0, 1) ** 2 * .5); b = mix(b, hx(c) * .85 + .15, np.clip((q - d) / 2, 0, 1))
        s.a = b.copy(); s.glow = G

    def put(s, k, x, y, size, rot=0, tint=None, add=False, al=1, halo=0, flip=False, ink=True):
        im = get(k); k_ = size / max(im.size); im = im.resize((max(1, round(im.width * k_)), max(1, round(im.height * k_))), Image.LANCZOS)
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        im = im.rotate(rot, Image.BICUBIC, expand=True); c = Image.new('RGBA', (S, S)); c.paste(im, (round(x - im.width / 2), round(y - im.height / 2))); q = np.asarray(c).astype(np.float32) / 255; m = q[..., 3] * al; col = q[..., :3]
        if tint: L = col.mean(2, keepdims=True); col = np.clip(hx(tint) * (L * 1.5) + np.clip(L - .6, 0, 1) * .9, 0, 1)
        if halo:
            h = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(halo))).astype(np.float32) / 255; s.a = mix(s.a, s.glow * .7 + .3, np.clip(h * 1.5, 0, .92))
        if add: s.a = np.clip(1 - (1 - s.a) * (1 - col * m[..., None]), 0, 1)
        else: s.a = mix(s.a, col, m)
        return s

    def many(s, k, n, size, seed=3, tint=None, add=False, box=(30, 30, 610, 610), rot=True):
        r = np.random.default_rng(seed)
        for _ in range(n):
            while True:  # le sujet central reste dégagé
                x, y = r.uniform(box[0], box[2]), r.uniform(box[1], box[3])
                if math.hypot(x - 320, y - 320) > 205: break
            s.put(k, x, y, size * r.uniform(.6, 1.3), r.uniform(0, 360) if rot else 0, tint, add)
        return s

    def save(s, n):
        r = np.hypot(xx - 320, yy - 320) / 452; a = s.a * (1 - .55 * np.clip(r - .55, 0, 1) ** 1.2)[..., None]; os.makedirs(f'{W}/skills', exist_ok=True); Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{W}/skills/{n}.png')


def volley(s, k, L, size, rot):
    for x, y, z in L: s.put(k, x, y, size * z, rot, halo=16)
    return s


V = [(160, 190, .75), (470, 130, .8), (250, 400, 1.0), (480, 420, .95)]
SC = {
    'aldric': lambda: Scene('#0c1738', '#1f4fa0', '#7fd4ff').put('f:dome', 320, 400, 760, al=.9, add=True).put('i:a_pavois', 320, 320, 440, halo=34).many('g:spark', 9, 70, add=True),
    'isaure': lambda: Scene('#26051a', '#8a1238', '#ff6a8a').put('f:slash_red/3', 320, 320, 620, 20).put('i:w_epee', 320, 320, 470, -8, halo=26).many('g:petal', 12, 74),
    'godefroy': lambda: Scene('#2a0c06', '#a03a14', '#ffd873', rays=18).put('f:shock/4', 320, 480, 600).put('i:a_heaume', 320, 300, 430, halo=36).many('g:stone', 7, 60, box=(40, 430, 600, 600)),
    'kenji': lambda: Scene('#22060c', '#a02a1c', '#ffb25a', sun=(390, 230, 150, '#ff5a3a')).put('f:slash/3', 300, 340, 620, 10).put('i:w_katana', 320, 330, 520, 0, halo=18).many('g:petal', 6, 54),
    'elwyn': lambda: volley(Scene('#04210f', '#1c7a35', '#a8ff7a', 200, 120), 'i:p_arrow', V, 330, -62).many('g:leaf_green', 13, 66),
    'gaspard': lambda: Scene('#10141f', '#44546e', '#ffd28a', 430, 330).put('f:hit/2', 430, 320, 520).put('i:p_bolt', 290, 330, 520, 0, halo=20).many('g:streak', 9, 120, add=True),
    'maelys': lambda: volley(Scene('#071a3a', '#1f6ab8', '#c4f4ff', 200, 120), 'i:p_arrowIce', V, 330, -62).many('g:snow', 11, 70),
    'pyra': lambda: volley(Scene('#2a0808', '#b83a10', '#ffd25a', 200, 120), 'i:p_arrowFire', V, 340, -62).many('g:ember', 14, 44, add=True),
    'ignis': lambda: Scene('#22040a', '#a8280c', '#ffc34a', 360, 420).put('f:explosion/5', 330, 500, 560).put('f:meteor/2', 320, 260, 560, 0, halo=40).many('g:ember', 14, 50, add=True),
    'nivea': lambda: Scene('#06183c', '#1e62b4', '#c9f6ff', 320, 300).put('f:ice/6', 320, 340, 600, halo=30).many('g:snow', 12, 64),
    'voltar': lambda: Scene('#120a36', '#4a2ab8', '#c4b4ff').put('f:lightning/2', 150, 320, 680, 14).put('f:lightning/5', 500, 320, 680, -12).put('u:voltar', 320, 400, 760, 0, halo=32).many('g:spark', 8, 74, add=True),
    'mirabel': lambda: Scene('#16052e', '#6a1fb0', '#f0a8ff').put('f:circle', 320, 320, 610, tint='#e0a0ff', add=True).put('f:arcane/6', 320, 320, 600).put('i:r_orbe', 320, 320, 330, halo=44).many('g:spark', 10, 64, add=True),
    'brunhart': lambda: Scene('#1e1208', '#8a5a2a', '#ffe0a8').put('f:tornado/2', 320, 330, 570).put('i:w_hache', 320, 300, 430, -20, halo=26).many('g:stone', 6, 54),
    'ragna': lambda: Scene('#250404', '#a01414', '#ff9a4a').put('f:flame/3', 320, 300, 620, tint='#ff3a20').put('i:w_hache', 250, 320, 420, 6, halo=22, flip=True).put('i:w_hache', 390, 320, 420, -6, halo=22),
    'koru': lambda: Scene('#200606', '#8a2410', '#ffb040', 320, 470).put('f:cracks', 320, 500, 620).put('f:shock/3', 320, 490, 560).put('i:w_masse', 320, 290, 470, 180, halo=30).put('i:p_rock', 110, 360, 130, 30).put('i:p_rock', 530, 330, 150, 80).put('i:p_rock', 480, 130, 90, 10),
    'ombre': lambda: Scene('#0a0516', '#3a1a6a', '#b07aff').put('f:shadowburst/5', 320, 320, 640, tint='#7a3ae0').put('i:w_dague', 320, 320, 450, 0, halo=26).many('g:wisp', 7, 90, tint='#a05af0'),
    'vipere': lambda: Scene('#07200a', '#2f7a1a', '#c8ff5a').put('f:poison/7', 320, 380, 640).put('i:r_croc', 320, 300, 400, 0, halo=34).many('g:bubble', 11, 74, tint='#b4ff4a'),
    'kage': lambda: Scene('#060a20', '#1c2c6a', '#8ab0ff', 420, 200, sun=(430, 190, 130, '#e8384a')).put('i:p_shuriken', 240, 390, 340, 15, halo=20).put('i:p_shuriken', 480, 330, 210, 50, halo=14).put('i:p_shuriken', 170, 150, 180, 30, halo=14).put('i:p_shuriken', 480, 530, 150, 70, halo=12),
    'sylvan': lambda: Scene('#03201a', '#14705a', '#9affd0').put('u:wolf', 190, 250, 330, tint='#4ae8a8', al=.8, flip=True).put('u:wolf', 460, 260, 330, tint='#4ae8a8', al=.8, flip=True).put('u:wolf', 320, 390, 480, tint='#7affc8', halo=34, flip=True).many('g:leaf_green', 6, 50),
    'zahra': lambda: Scene('#2a0620', '#a02a5a', '#ffc08a').put('f:flame_blue/4', 120, 250, 260).put('f:flame_blue/8', 530, 230, 240).put('u:wolf', 250, 260, 360, tint='#ff8ab0', al=.9).put('u:wolf', 330, 400, 480, tint='#ffa04a', halo=34, flip=True).many('g:ember', 8, 40, add=True),
    'gromm': lambda: Scene('#08142a', '#2a5a8a', '#8ae8ff').put('f:circle', 320, 360, 620, tint='#5ad0ff', add=True).put('u:golem', 320, 350, 580, halo=36, flip=True).many('g:stone', 6, 50),
    'celeste': lambda: Scene('#4a2a08', '#d8942a', '#fff6c8', rays=20).put('f:heal/6', 320, 340, 620).put('i:r_croix', 320, 310, 400, halo=44).many('g:spark', 12, 74, add=True),
    'anselme': lambda: Scene('#2c1a08', '#a86a20', '#fff0b0', 320, 260, rays=18).put('f:buff/6', 320, 300, 600, al=.9).put('i:r_livre', 320, 350, 430, halo=40).many('g:spark', 9, 66, add=True),
    'fauvel': lambda: Scene('#04242c', '#147a80', '#b4fff0').put('i:p_note', 240, 330, 380, 8, halo=30).put('i:p_note', 470, 220, 240, -12, halo=22).put('i:p_note', 480, 480, 200, 14, halo=20).many('g:wisp', 9, 110, tint='#7affe8'),
    'auguste': lambda: Scene('#33200a', '#c88a24', '#fff2b8', 320, 200, rays=20).put('f:holy/5', 320, 330, 640).put('i:p_hammer', 320, 310, 460, 0, halo=40).many('g:spark', 10, 70, add=True),
    'seraphine': lambda: Scene('#2a2050', '#8a7ad8', '#fffbe0', 320, 260, rays=16).put('f:holy/5', 130, 330, 560, al=.9).put('f:holy/7', 510, 330, 560, al=.9).put('f:holy/6', 320, 320, 640).put('i:r_plume', 320, 320, 420, 0, tint='#e8ecff', halo=36).many('g:feather', 10, 74),
    'mortis': lambda: Scene('#08180e', '#1f5a34', '#a8ffb0').put('f:flame_green/3', 170, 360, 480).put('f:flame_green/7', 480, 360, 480).put('u:skeleton', 320, 350, 560, halo=34, flip=True).many('g:bone', 6, 74),
    'morwen': lambda: Scene('#0a0a1e', '#2a3a5a', '#a0ffd0').put('f:orb_soul/1', 140, 180, 230, halo=24).put('f:orb_soul/4', 500, 170, 230, halo=24).put('f:orb_soul/6', 150, 500, 210, halo=24).put('f:orb_soul/2', 500, 490, 220, halo=24).put('i:p_skull', 320, 330, 330, halo=36).many('g:wisp', 8, 100, tint='#8affc0'),
    'sigrun': lambda: Scene('#08143a', '#2a5ac8', '#d0f0ff').put('f:lightning/3', 200, 320, 640).put('f:lightning/5', 470, 320, 640).put('i:p_spear', 320, 320, 560, -40, halo=30).many('g:spark', 8, 74, add=True),
    'drakonis': lambda: Scene('#250505', '#a82a0a', '#ffd05a', 160, 460).put('u:vharaxis', 775, 515, 1500, 0, halo=30).put('f:breath/6', 120, 500, 520, 200).many('g:ember', 12, 46, add=True),
    'artheon': lambda: Scene('#1a0a3a', '#6a2ab8', '#ffe08a', 320, 420, rays=18).put('f:cracks', 320, 530, 600, tint='#ffd060').put('f:shock/3', 320, 510, 520).put('i:w_royale', 320, 300, 540, 180, halo=36).many('g:spark', 9, 70, add=True),
    'astraea': lambda: Scene('#060a2e', '#2a2a9a', '#b4c4ff', 430, 160).put('i:r_lune', 470, 150, 200, 0, halo=24).put('i:p_star', 250, 360, 330, 12, halo=34).put('i:p_star', 490, 430, 200, -14, halo=22).put('i:p_star', 150, 140, 150, 24, halo=18).many('g:spark', 16, 60, add=True),
    'odrak': lambda: Scene('#0a1230', '#3060b0', '#e0f6ff', 320, 240).put('f:lightning/2', 150, 320, 640).put('f:lightning/4', 490, 320, 640).put('i:w_marteau', 320, 330, 480, 0, halo=36).many('g:spark', 8, 76, add=True),
    # ---------------------------------------------------------------- version 1.1.0
    'tancrede': lambda: Scene('#0a1f14', '#2a7a44', '#d8ffb0', 320, 480).put('f:shock/3', 320, 530, 560).put('i:p_spear', 130, 330, 470, 62, halo=18).put('i:p_spear', 510, 330, 470, 28, halo=18).put('i:p_spear', 225, 300, 520, 54, halo=20).put('i:p_spear', 415, 300, 520, 36, halo=20).put('i:p_spear', 320, 280, 560, 45, halo=26).many('g:stone', 6, 54, box=(40, 440, 600, 600)),
    'mahaut': lambda: Scene('#0c1038', '#3448a8', '#fff0a0').put('f:lightning/3', 110, 320, 640, 24).put('f:lightning/5', 530, 320, 640, -24).put('i:a_pavois', 320, 330, 450, 0, tint='#8fb4ff', halo=40).put('f:hit_magic/2', 320, 300, 330, tint='#fff6b0', add=True).many('g:spark', 9, 80, add=True),
    'hjalmor': lambda: Scene('#051436', '#1a58a8', '#d4fbff', 320, 420).put('f:ice/5', 130, 420, 420).put('f:ice/5', 510, 420, 420, flip=True).put('f:ice/6', 320, 360, 600, halo=34).put('i:r_coeurglace', 320, 350, 250, halo=30).many('g:snow', 14, 66),
    'colin': lambda: Scene('#16240c', '#5a7a2a', '#ffe8a0', 320, 360).put('f:hit/2', 320, 300, 520).put('i:p_trap', 170, 480, 300, 8, halo=16).put('i:p_trap', 480, 490, 290, -8, halo=16).put('i:p_trap', 320, 330, 520, 0, halo=32).many('g:leaf_green', 11, 64),
    'rosaline': lambda: Scene('#1c0a1c', '#7a1f5a', '#ffb0d0', 320, 300).put('f:brambles/9', 320, 360, 620, halo=22).put('f:brambles/9', 340, 490, 560, flip=True, halo=14).many('g:petal', 13, 76),
    'tarek': lambda: Scene('#3a200a', '#c08230', '#fff0b8', 320, 250, sun=(470, 150, 90, '#fff2c0')).put('f:tornado/2', 170, 340, 420, tint='#ffd890', al=.9).put('f:tornado/5', 470, 360, 380, tint='#ffd890', al=.9).put('f:tornado/3', 320, 340, 580, tint='#ffe6b0', halo=26).many('g:stone', 7, 50).many('g:streak', 7, 120, seed=5),
    'selenia': lambda: Scene('#0a0c34', '#4a4ab0', '#f0f4ff', 320, 330).put('f:holy/5', 320, 330, 640, tint='#dfe8ff').put('f:circle', 320, 320, 560, tint='#c8d4ff', add=True).put('i:p_arrowMoon', 320, 320, 560, 42, halo=36).many('g:spark', 13, 70, add=True),
    'ondine': lambda: Scene('#04203a', '#1478b0', '#c8fbff', 380, 200).put('f:wave/2', 330, 330, 640, 0, halo=34).many('g:bubble', 12, 64, tint='#b8f4ff'),
    'horace': lambda: Scene('#22140a', '#a06a2a', '#fff0b8').put('i:p_gear', 130, 480, 330, 12).put('i:p_gear', 510, 150, 300, 30).put('i:r_sablier', 320, 320, 470, 0, halo=44).many('g:spark', 9, 66, add=True),
    'ravenna': lambda: Scene('#160a24', '#5a2a8a', '#c8ff90', 320, 250).put('f:poison/5', 320, 230, 560, tint='#b0ff6a', al=.85).put('i:p_cauldron', 320, 370, 440, 0, halo=40).many('g:bubble', 12, 76, tint='#c4ff7a'),
    'cendrine': lambda: Scene('#260505', '#b0300a', '#ffd860', 320, 460).put('f:flame/2', 120, 350, 470).put('f:flame/6', 520, 350, 470).put('f:flame/4', 225, 320, 560).put('f:flame/9', 420, 320, 560).put('f:flame/3', 320, 290, 620, halo=30).many('g:ember', 14, 48, add=True),
    'bastien': lambda: Scene('#1a1206', '#7a5a24', '#fff0b0', 400, 340).put('f:smoke/2', 120, 440, 360, al=.8).put('i:p_log', 340, 320, 470, -14, halo=30).many('g:streak', 6, 120).many('g:leaf_green', 9, 60, seed=8),
    'neree': lambda: Scene('#04182c', '#14608a', '#b8f4ff').put('f:wave/5', 300, 470, 620, al=.9).put('i:p_harpoon', 200, 170, 400, 20, halo=16).put('i:p_harpoon', 450, 260, 400, 14, halo=16).put('i:p_harpoon', 300, 330, 560, 17, halo=30).many('g:bubble', 9, 60, tint='#c8f8ff'),
    'ushna': lambda: Scene('#2a0a06', '#b0401a', '#ffe08a', rays=20).put('f:shock/4', 320, 330, 640).put('f:buff/5', 320, 320, 620, al=.7).put('i:r_cor', 320, 320, 440, 0, halo=40).many('g:ember', 12, 50, add=True),
    'azhar': lambda: Scene('#2a0806', '#c04a10', '#ffe07a').put('f:tornado/3', 320, 330, 620, tint='#ff8a2a', halo=34).put('f:flame/3', 320, 470, 420).put('f:flame/7', 200, 420, 300).put('f:flame/5', 440, 420, 300).many('g:ember', 15, 50, add=True),
    'merle': lambda: Scene('#14102a', '#4a3a7a', '#ffe48a').put('f:slash/3', 320, 320, 620, 24).put('i:w_dague', 300, 320, 420, 0, halo=22).put('i:gold', 500, 180, 190, 12, halo=18).put('i:gold', 130, 470, 210, -14, halo=18).put('i:gold', 490, 490, 160, 30, halo=14).many('g:spark', 9, 62, add=True),
    'nadja': lambda: Scene('#1a0418', '#8a1050', '#ff8ab8').put('f:circle', 320, 320, 600, tint='#ff5a90', add=True).put('f:slash_red/3', 320, 320, 560, -30).put('i:p_skull', 320, 300, 300, 0, tint='#ff9ac0', halo=36).put('i:w_dague', 440, 450, 300, 10, halo=18).many('g:petal', 8, 60),
    'yuki': lambda: Scene('#081838', '#3a78c8', '#f2fdff', 320, 260).put('u:yuki', 150, 420, 620, tint='#9fdcff', al=.7).put('u:yuki', 490, 420, 620, tint='#9fdcff', al=.7).put('u:yuki', 320, 440, 760, halo=36).many('g:snow', 14, 64),
    'aurel': lambda: Scene('#2a1c04', '#c08a14', '#fff6b0', 320, 260, rays=18).put('i:p_bee', 140, 190, 210, 10, halo=12).put('i:p_bee', 490, 150, 230, -6, halo=12).put('i:p_bee', 500, 470, 250, 8, halo=12).put('i:p_bee', 130, 480, 220, -8, halo=12).put('i:p_bee', 310, 320, 400, 4, halo=34).many('g:spark', 8, 56, add=True),
    'melusine': lambda: Scene('#200828', '#8a2a9a', '#ffc0f0').put('f:circle', 320, 330, 620, tint='#ff9ae8', add=True).put('i:p_note', 130, 460, 220, 14, tint='#ffb0e8', halo=16).put('i:p_note', 520, 190, 200, -12, tint='#ffb0e8', halo=16).put('i:heart', 320, 320, 390, 0, halo=42).put('i:p_butterfly', 500, 470, 190, -12, halo=12).put('i:p_butterfly', 140, 170, 190, 14, halo=12).many('g:spark', 8, 60, add=True),
    'ozwald': lambda: Scene('#0c1830', '#2a6a9a', '#d0ffff').put('i:p_gear', 500, 170, 230, 20).put('f:lightning/3', 140, 330, 620, 10).put('f:lightning/5', 510, 340, 600, -12).put('i:p_coil', 320, 340, 540, 0, halo=40).many('g:spark', 10, 74, add=True),
    'maiwenn': lambda: Scene('#2c1206', '#b0602a', '#fff0b0', 320, 300, rays=18).put('f:heal/6', 320, 320, 620, al=.85).put('i:p_cauldron', 320, 360, 450, 0, tint=None, halo=40).put('i:heart', 470, 170, 150, 12, halo=16).put('i:heart', 160, 190, 120, -14, halo=14).many('g:spark', 9, 66, add=True),
    'liora': lambda: Scene('#0a1444', '#2a6ad0', '#d8f6ff', 320, 430, rays=20).put('f:wave/0', 320, 520, 460, al=.55).put('f:buff/6', 320, 330, 620, tint='#8fd0ff', al=.9).put('i:mana', 320, 310, 380, 0, halo=46).many('g:bubble', 8, 60, tint='#a8e0ff').many('g:spark', 7, 70, seed=6, add=True),
    'corbin': lambda: Scene('#101a08', '#4a6a1a', '#dcff8a').put('f:poison/8', 320, 350, 640).put('i:p_flask', 320, 310, 400, 16, halo=36).put('i:p_bat', 130, 170, 210, 10).put('i:p_bat', 510, 190, 190, -10).many('g:bubble', 11, 70, tint='#c8ff5a'),
    'clotaire': lambda: Scene('#2c1e06', '#c89a30', '#fffbd0', 320, 440, rays=22).put('f:circle', 320, 470, 620, tint='#ffe68a', add=True).put('f:holy/6', 320, 310, 640).put('i:r_croix', 320, 330, 380, 0, halo=40).many('g:spark', 11, 70, add=True),
    'eloise': lambda: Scene('#0a1440', '#2f5ac0', '#fff0b0', 320, 240, rays=20).put('f:shock/3', 320, 510, 560).put('i:w_epee', 180, 380, 360, 40, halo=12).put('i:w_epee', 460, 380, 360, -40, flip=True, halo=12).put('i:p_banner', 320, 300, 580, 0, halo=36).many('g:spark', 10, 70, add=True),
    'ambroise': lambda: Scene('#30240a', '#d8a840', '#fffce0', rays=24).put('f:dome', 320, 360, 720, tint='#ffe9a0', add=True).put('f:holy/6', 320, 320, 640, al=.8).put('i:r_soleil', 320, 320, 450, 0, halo=46).many('g:feather', 8, 76),
    'ossian': lambda: Scene('#0c0a20', '#3a2a6a', '#a0ffb8', 320, 440).put('f:flame_green/5', 320, 340, 620, al=.9).put('u:skeleton', 150, 380, 400, al=.9).put('u:skeleton', 490, 380, 400, al=.9, flip=True).put('u:skeleton', 320, 360, 540, halo=34).many('g:bone', 7, 74),
    'vespera': lambda: Scene('#22030e', '#9a0a2a', '#ff9a9a', 320, 240, sun=(440, 170, 110, '#ff5a5a')).put('f:shadowburst/5', 320, 340, 600, tint='#d01a3a').put('i:heart', 320, 330, 360, 0, tint='#ff3a5a', halo=40).put('i:p_bat', 140, 190, 230, 12).put('i:p_bat', 500, 440, 220, -10).put('i:p_bat', 150, 480, 170, 6).many('g:petal', 7, 56, tint='#ff3a5a'),
    'ailis': lambda: Scene('#08182a', '#2a5a7a', '#d0fff4').put('f:shock/5', 320, 340, 640, tint='#9affe8').put('f:shock/3', 320, 340, 470, tint='#c8fff4').put('u:wraith', 320, 320, 520, tint='#a8ffe8', halo=40, flip=True).many('g:wisp', 10, 100, tint='#a8ffe8'),
    'vaelis': lambda: Scene('#2a0c04', '#c85a14', '#ffe89a', 420, 180).put('u:vharaxis', 320, 300, 640, 10, tint='#ffc860', halo=40, flip=True).put('f:flame/3', 170, 530, 260).put('f:flame/7', 470, 530, 260).many('g:ember', 14, 50, add=True),
    'zephyrine': lambda: Scene('#120a38', '#5a4ac0', '#ffd8ff', 320, 300).put('f:circle', 320, 320, 600, tint='#d8b0ff', add=True).put('i:p_butterfly', 320, 320, 430, 0, halo=36).put('i:p_butterfly', 130, 160, 170, 16, halo=12).put('i:p_butterfly', 510, 180, 150, -16, halo=12).put('i:p_butterfly', 480, 500, 180, -10, halo=12).put('i:p_butterfly', 150, 490, 150, 12, halo=12).many('g:spark', 12, 62, add=True),
    'umbriel': lambda: Scene('#06020f', '#2a0c5a', '#c07aff').put('f:vortex/3', 320, 320, 620, halo=40).many('g:stone', 7, 52, tint='#a070ff').many('g:spark', 8, 60, seed=7, add=True),
}
if __name__ == '__main__':
    for n, f in SC.items():
        if not ONLY or n in ONLY: f().save(n)
