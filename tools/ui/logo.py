"""Logo : lettres d'or en relief sur un pan de rempart crénelé, ruban et épées croisées.
logo.py <textures> <icones_peintes> <ui> <sortie.png>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui import *
import ui as U
from PIL import ImageDraw, ImageFont

T, IT, UI, OUT = sys.argv[1:5]; ROOT = os.path.abspath(os.path.dirname(__file__) + '/../..'); W, H = 1000, 640
stone = np.array(Image.open(f'{T}/tex_stone.png').convert('RGB').resize((512, 512), Image.LANCZOS)) / 255.


def text_sd(s, size, cx, cy, font, sp=0, arc=0):
    F = ImageFont.truetype(f'{ROOT}/public/fonts/{font}', size * SS); 
    im = Image.new('L', (W * SS, H * SS)); D = ImageDraw.Draw(im); ws = [F.getlength(c) + sp * SS for c in s]; x = cx * SS - sum(ws) / 2
    for c, w in zip(s, ws):
        k = (x + w / 2 - cx * SS) / (W * SS / 2); D.text((x + w / 2, cy * SS + arc * SS * k * k), c, 255, F, anchor='mm'); x += w
    m = np.asarray(im) > 127; return (nd.distance_transform_edt(~m) - nd.distance_transform_edt(m)) / SS


c = Cv(W, H); wall = np.maximum(rr(c.x, c.y - 130, 880, 250, 26), -1e9)
for i in range(7): wall = np.minimum(wall, rr(c.x - (i - 3) * 134, c.y + 12, 92, 92, 12))
c.shadow(wall, 14, 16, .75); c.fill(wall - 7, hx('#150c1c')); c.tex(wall, stone, (.86, .88, 1.08), sc=1.05); g = np.clip((c.y + 50) / 300, 0, 1); c.put(hx('#e6ecff'), (1 - g) * .30 * (wall < 0)); c.put(hx('#0a0616'), g * .55 * (wall < 0)); c.relief(band(wall, 0, 13), 6.5, 'steel', 2.4)
for dy in (0, 1): pass
base = c.save('/tmp/_l0.png') if False else None
f = lambda c: (lambda p: (c.save(p), Image.open(p).convert('RGBA'))[1])(OUT + '.tmp.png')
L0 = f(c)
# grandes lettres
c = Cv(W, H); t = text_sd('REMPART', 172, 500, 436, 'CinzelDecorative-Black.ttf', 2, 0); c.shadow(t - 6, 9, 9, .85); c.fill(t - 11, hx('#1a0b12')); c.fill(t - 8.5, hx('#5a1f0c')); c.fill(t - 5, hx('#1a0b12')); c.relief(t - 3.2, 9, 'gold', 0, base=.60, gain=1.15); k = np.clip(1 - (c.y - 62) / 110, 0, 1); c.put(hx('#fffbe0'), k * .5 * (t < 0)); L2 = f(c)
c = Cv(W, H); t = text_sd('DERNIER', 64, 500, 257, 'Cinzel.ttf', 9); c.shadow(t - 2, 4, 4, .8); c.fill(t - 4.5, hx('#1a0b12')); c.relief(t - 1.6, 3.4, 'gold', 0, base=.80); c.put(hx('#fff8dc'), .5 * (t < -.2)); L3 = f(c)
os.remove(OUT + '.tmp.png')


def icon(sheet, i, size, rot=0):
    b = Image.open(f'{IT}/{sheet}.base.png').convert('RGBA'); p = Image.open(f'{IT}/{sheet}.paint.png').convert('RGB'); p.putalpha(b.getchannel('A')); r, q = divmod(i, 4); im = p.crop((q * 256, r * 256, q * 256 + 256, r * 256 + 256)); im = im.crop(im.getbbox()); k = size / max(im.size); return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).rotate(rot, Image.BICUBIC, expand=True)


def blade(L=430, w=34, K=4):
    """Lame droite dessinée en haute définition : deux pans, gouttière, biseaux, encre."""
    X, Y = np.meshgrid((np.arange((w * 2 + 40) * K) + .5) / K - w - 20, (np.arange((L + 30) * K) + .5) / K - 15); tip = np.clip(Y / 74, 0, 1); hw = w * np.where(Y < 74, tip ** .78, 1 + .06 * np.clip((Y - 74) / L, 0, 1)); sd = np.abs(X) - hw; sd = np.where(Y < 0, np.hypot(X, Y), sd * .86)
    n = nd.gaussian_filter1d(np.random.default_rng(4).normal(size=X.shape[0]), 26); n = n / n.std() * .035; sheen = np.exp(-((Y - 150 + X * .9) / 26) ** 2) * .30 + np.exp(-((Y - 290 + X * .9) / 15) ** 2) * .18
    lf = np.array(hx('#f6fbff')) ; dk = np.array(hx('#8ea2c4')); a = np.where((X < 0)[..., None], lf * .97, dk * 1.0); a = a * (1 + n[:, None, None]) + sheen[..., None]; bev = np.clip((sd + 7) / 2.0, 0, 1)[..., None]; a = a * (1 - bev) + np.where((X < 0)[..., None], np.array(hx('#ffffff')), np.array(hx('#c4d2ea'))) * bev
    fu = (np.clip(7 - np.abs(X), 0, 1) * np.clip((Y - 96) / 4, 0, 1))[..., None]; a = a * (1 - fu) + np.where((X < 0)[..., None], np.array(hx('#6f83a8')), np.array(hx('#dbe6f8'))) * fu; rid = (np.clip(1.3 - np.abs(X), 0, 1) * (Y < 98) * .55)[..., None]; a = a * (1 - rid) + np.array(hx('#5a6c90')) * rid; a = a * (1 - .35 * np.clip((Y - 200) / 260, 0, 1))[..., None]
    ink = np.clip(5.5 - sd, 0, 1); m = np.clip(.5 - sd, 0, 1)[..., None]; o = np.dstack([np.clip(np.array(hx('#150c1c')) * (1 - m) + a * m, 0, 1), ink]); return Image.fromarray((o * 255).astype('u1'), 'RGBA').resize((X.shape[1] // K, X.shape[0] // K), Image.LANCZOS)


S = Image.new('RGBA', (W, H)); sw = blade().rotate(-34, Image.BICUBIC, expand=True)
def put(im, x, y): S.alpha_composite(im, (round(x - im.width / 2), round(y - im.height / 2)))
sh = sw.copy(); put(sw.transpose(Image.FLIP_LEFT_RIGHT), 270, 218); put(sw, 730, 218); S.alpha_composite(L0)
rb = Image.open(f'{UI}/ribbon_red.png').convert('RGBA'); a = rb.crop((0, 0, 170, 110)); m = rb.crop((170, 0, 290, 110)).resize((260, 110), Image.LANCZOS); z = rb.crop((290, 0, 460, 110)); R = Image.new('RGBA', (600, 110)); R.paste(a, (0, 0)); R.paste(m, (170, 0)); R.paste(z, (430, 0)); R = R.resize((640, 128), Image.LANCZOS); put(R, 500, 270)
S.alpha_composite(L3); S.alpha_composite(L2); cr = icon('rel', 12, 190); put(cr, 500, 154)
S = S.crop(S.getbbox()); S.save(OUT, optimize=True); print(S.size)
I = icon('upg', 3, 220); ic = Image.new('RGBA', (256, 256)); ic.alpha_composite(I, ((256 - I.width) // 2, (256 - I.height) // 2)); ic.resize((128, 128), Image.LANCZOS).save(f'{ROOT}/public/favicon.png', optimize=True)
