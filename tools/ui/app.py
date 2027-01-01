"""Icônes de l'application installée et pièces de l'écran d'invitation, composées avec les illustrations du jeu.
app.py   -> public/icones/*.png et public/assets/ui/invite_*.webp"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui import *
from PIL import ImageFilter

ROOT = os.path.abspath(os.path.dirname(__file__) + '/../..'); PUB = f'{ROOT}/public'; N = 512


def tower(h):
    """La tour de l'icône d'origine, reprise dans la peinture source et détourée de son fond gris."""
    c = Image.open(f'{ROOT}/art-source/icones/upg.png').convert('RGB').crop((776, 4, 1020, 252)); a = np.asarray(c).astype(float); bg = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-4:].reshape(-1, 3)]), 0)
    far = np.abs(a - bg).max(-1); lab, _ = nd.label(far < 26); out = lab == lab[2, 2]; m = nd.gaussian_filter((~nd.binary_dilation(out, iterations=1)).astype(float), .7)
    c.putalpha(Image.fromarray((m * 255).astype('u1'))); c = c.crop(Image.fromarray(((m > .5) * 255).astype('u1')).getbbox()); k = h / c.height
    return c.resize((round(c.width * k), h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))


def scene():
    """Ciel de l'écran-titre, halo doré et tour : couvre tout le carré, l'essentiel dans le cercle visible par tous les lanceurs."""
    sky = Image.open(f'{PUB}/assets/bg/title.webp').convert('RGB'); s = 760; im = sky.crop((640, 60, 640 + s, 60 + s)).resize((N, N), Image.LANCZOS); a = np.asarray(im).astype(float) / 255
    y, x = np.mgrid[0:N, 0:N]; d = np.hypot(x - N / 2, y - N * .5) / N; glow = np.exp(-(d / .25) ** 2)[..., None] * .62; a = 1 - (1 - a) * (1 - glow * hx('#ffb347')); a *= (1 - np.clip((d - .36) / .36, 0, 1) ** 1.4 * .6)[..., None]
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).convert('RGBA'); t = tower(352); p = ((N - t.width) // 2, 76)
    sh = Image.new('RGBA', (N, N)); sh.paste((12, 6, 20, 190), (p[0], p[1] + 12), t.getchannel('A')); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10))); im.alpha_composite(t, p); return im


def framed(im):
    """Même scène dans le cadre d'or arrondi du jeu, coins transparents."""
    c = Cv(N, N); sd = rr(c.x, c.y, 484, 484, 92); ring = np.maximum(sd, -(sd + 27)); m = Image.fromarray((sst(.5, -.5, sd + 14) * 255).astype('u1')).resize((N, N), Image.LANCZOS)
    c.relief(ring, 13.5, 'gold', 5); p = '/tmp/_cadre.png'; c.save(p); o = Image.new('RGBA', (N, N)); o.paste(im, (0, 0), m); o.alpha_composite(Image.open(p).convert('RGBA')); os.remove(p); return o


os.makedirs(f'{PUB}/icones', exist_ok=True); full = scene(); pic = framed(full)
for n in (192, 512): pic.resize((n, n), Image.LANCZOS).save(f'{PUB}/icones/icone-{n}.png', optimize=True); full.convert('RGB').resize((n, n), Image.LANCZOS).save(f'{PUB}/icones/icone-pleine-{n}.png', optimize=True)
full.convert('RGB').resize((180, 180), Image.LANCZOS).save(f'{PUB}/icones/apple-touch-icon.png', optimize=True)
# pièces peintes de l'interface, sorties de l'atlas pour l'écran d'invitation (une page HTML ne sait pas lire l'atlas)
at = Image.open(f'{PUB}/assets/ui/ui.webp').convert('RGBA'); fr = json.load(open(f'{PUB}/assets/ui/ui.json'))['frames']
def piece(k): f = fr[k]['frame']; return at.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
piece('plate').save(f'{PUB}/assets/ui/invite_panneau.webp', quality=95, method=6)
# bouton étiré d'avance (extrémités intactes) : découpé par le navigateur, il montrerait des coutures pendant son animation
g = piece('btn_gold'); b = Image.new('RGBA', (460, 100)); b.paste(g.crop((0, 0, 44, 100)), (0, 0)); b.paste(g.crop((44, 0, 156, 100)).resize((372, 100), Image.LANCZOS), (44, 0)); b.paste(g.crop((156, 0, 200, 100)), (416, 0)); b.save(f'{PUB}/assets/ui/invite_bouton.webp', quality=95, method=6)
