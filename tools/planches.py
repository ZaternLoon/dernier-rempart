"""Planches de référence tirées des fichiers du jeu. planches.py <public/assets> <sortie> [heros ennemis animations chateau decors interface effets]"""
import sys, json, os, re
from PIL import Image, ImageDraw, ImageFont
A, OUT = sys.argv[1:3]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(OUT, exist_ok=True)
F = lambda s, f='LilitaOne.ttf': ImageFont.truetype(f'{ROOT}/public/fonts/{f}', s); NUIT, VEL, OR, CREME, LILAS = '#120d22', '#1c1a44', '#f0b63a', '#fff3cf', '#c9bcd8'
src = open(f'{ROOT}/src/data/heroes.ts').read(); foe = open(f'{ROOT}/src/data/enemies.ts').read(); env = open(f'{ROOT}/src/data/environments.ts').read()
RC = dict(commun='#c9d2e0', rare='#5ab4ff', epique='#b46bff', legendaire='#ffb02a', mythique='#ff4a6a'); un = lambda s: s.replace('’', '’')
HEROES = [(m[0], un(m[1]), m[2], m[3]) for m in re.findall(r"id: '(\w+)',\s*name: '([^']+)',.*?cls: '(\w+)',.*?rarity: '(\w+)'", src, re.S)]
FOES = [(a, un(b)) for a, b in re.findall(r"id: '(\w+)',\s*name: '([^']+)'", foe)]; ENV = [(a, un(b)) for a, b in re.findall(r"id: '(\w+)',\s*name: '([^']+)'", env)]


CL = dict(guerisseur='guérisseur', necromancien='nécromancien', legendaire='légendaire')


def load(p): return Image.open(f'{A}/{p}').convert('RGBA')
def atlas(p): return load(p + '.webp'), json.load(open(f'{A}/{p}.json'))
def frame(at, k):
    im, j = at; f = j['frames'][k]; r, s, z = f['frame'], f['spriteSourceSize'], f['sourceSize']; o = Image.new('RGBA', (z['w'], z['h'])); o.paste(im.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])), (s['x'], s['y'])); return o
def fit(im, w, h, up=1.0): bb = im.getbbox() or (0, 0, 1, 1); im = im.crop(bb); k = min(w / im.width, h / im.height, up); return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)


class Board:
    def __init__(s, title, cols, cw, ch, n, note=''): s.c, s.cw, s.ch = cols, cw, ch; rows = -(-n // cols); s.im = Image.new('RGBA', (cols * cw + 60, rows * ch + 130), NUIT); s.d = ImageDraw.Draw(s.im); s.d.text((30, 26), title, OR, F(42, 'CinzelDecorative-Black.ttf')); s.d.text((s.im.width - 30, 48), note, LILAS, F(20), anchor='ra'); s.i = 0
    def cell(s, im, name, sub='', col=CREME, base=True):
        x, y = 30 + s.i % s.c * s.cw, 100 + s.i // s.c * s.ch; s.i += 1; s.d.rounded_rectangle((x + 5, y + 5, x + s.cw - 5, y + s.ch - 5), 14, VEL); q = fit(im, s.cw - 30, s.ch - (78 if sub else 56)); s.im.alpha_composite(q, (x + (s.cw - q.width) // 2, y + s.ch - (66 if sub else 44) - q.height if base else y + 15))
        s.d.text((x + s.cw / 2, y + s.ch - (42 if sub else 26)), name, col, F(20), anchor='mm'); s.d.text((x + s.cw / 2, y + s.ch - 20), sub, LILAS, F(15), anchor='mm') if sub else 0
    def save(s, n): s.im.convert('RGB').save(f'{OUT}/{n}.jpg', quality=90); print(n, s.im.size)


def heros():
    b = Board('Héros', 11, 210, 330, len(HEROES), 'illustrations de présentation, couleur du nom = rareté')
    for i, n, c, r in HEROES: b.cell(load(f'portraits/{i}.webp'), n, CL.get(c, c), RC[r])
    b.save('heros')
def ennemis():
    b = Board('Ennemis et boss', 9, 240, 300, len(FOES), 'sprites de combat')
    for i, n in FOES: b.cell(frame(atlas('units/' + i), 'idle_0'), n)
    b.save('ennemis')
def animations():
    L = ['aldric', 'elwyn', 'nivea', 'brunhart', 'goblin', 'dark_knight', 'gorrak', 'vharaxis']; K = [('idle', 0), ('walk', 2), ('attack', 2), ('attack', 4), ('special', 5), ('hit', 1), ('death', 2), ('death', 5), ('victory', 2)]; T = ['attente', 'marche', 'anticipation', 'impact', 'spéciale', 'touché', 'chute', 'mort', 'victoire']
    b = Board('Animations', len(K), 230, 230, len(K) * len(L), 'une ligne par personnage, pieds alignés')
    for n in L:
        at = atlas('units/' + n); z = list(at[1]['frames'].values())[0]['sourceSize']
        for (k, i), t in zip(K, T): x, y = 30 + b.i % b.c * b.cw, 100 + b.i // b.c * b.ch; b.i += 1; b.d.rounded_rectangle((x + 3, y + 3, x + b.cw - 3, y + b.ch - 3), 10, VEL); q = frame(at, f'{k}_{i}') if f'{k}_{i}' in at[1]['frames'] else None; s = (b.ch - 34) / z['h']; b.im.alpha_composite(q.resize((round(z['w'] * s), round(z['h'] * s)), Image.LANCZOS).crop((max(0, round((z['w'] * s - b.cw + 6) / 2)), 0, round(z['w'] * s) - max(0, round((z['w'] * s - b.cw + 6) / 2)), round(z['h'] * s))), (x + max(3, round((b.cw - z['w'] * s) / 2)), y + 4)) if q else b.d.text((x + b.cw / 2, y + b.ch / 2), 'sans objet', '#5a5480', F(16), anchor='mm'); b.d.text((x + b.cw / 2, y + b.ch - 18), t, LILAS, F(15), anchor='mm')
    b.save('animations')
def chateau():
    b = Board('Château', 6, 340, 540, 12, 'six paliers, intacts puis endommagés')
    for d in ('', 'd'):
        for t in range(6): b.cell(load(f'castle/castle{t}{d}.webp'), f'Palier {t + 1}', 'endommagé' if d else 'intact')
    b.save('chateau')
def decors():
    b = Board('Territoires', 2, 900, 620, 6, 'arrière-plan, terrain et éléments')
    for e, n in ENV:
        g = load(f'bg/{e}.webp'); g = g.resize((1600, round(g.height * 1600 / g.width))); g = g.crop((0, 0, 1600, 900)); q = load(f'bg/ground_{e}.webp'); q = q.resize((1600, round(q.height * 1600 / q.width))); g.alpha_composite(q.crop((0, 0, 1600, min(q.height, 400))), (0, 900 - min(q.height, 400))); at = atlas('bg/props_' + e); x = 40
        for k in list(at[1]['frames'])[:7]: p = frame(at, k); p = fit(p, 210, 210, .8); g.alpha_composite(p, (x, 700 - p.height)) if x + p.width < 1600 else 0; x += p.width + 30
        b.cell(g, n, '')
    b.save('territoires')
def interface():
    for k, t, cw in (('ui', 'Interface', 150), ('icons', 'Objets et ressources', 120), ('skills', 'Compétences', 150), ('faces', 'Visages', 120)):
        L = [(at, n) for at in (atlas('ui/' + q) for q in (k, k + '2') if os.path.exists(f'{A}/ui/{q}.json')) for n in at[1]['frames']]; b = Board(t, 14 if cw > 130 else 16, cw, cw + 14, len(L))
        for at, n in L: b.cell(frame(at, n), n if len(n) < 15 else n[:14] + '…')
        b.save(dict(ui='interface', icons='objets', skills='competences', faces='visages')[k])
def effets():
    L = sorted(f[:-5] for f in os.listdir(f'{A}/fx') if f.endswith('.json') and not f.startswith(('flag', 'part'))); b = Board('Effets', 9, 230, 230, len(L), 'image la plus dense de chaque effet')
    for n in L:
        at = atlas("fx/" + n); k = max(at[1]["frames"], key=lambda q: (lambda a: sum(v * c for v, c in enumerate(a.histogram())))(frame(at, q).getchannel("A"))); b.cell(frame(at, k), n)
    b.save('effets')


for f in sys.argv[3:] or ('heros', 'ennemis', 'animations', 'chateau', 'decors', 'interface', 'effets'): globals()[f]()
