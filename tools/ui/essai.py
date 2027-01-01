"""Icônes de la version de test : celles du jeu, barrées d'un bandeau bleu « TEST ».
essai.py   -> src/app/essai/favicon.png et src/app/essai/icones/*.png (les icônes publiques ne sont que lues)"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.dirname(__file__) + '/../..'); SRC = f'{ROOT}/public/icones'; OUT = f'{ROOT}/src/app/essai'; N = 512; K = 4


def band(x0, x1, y0=318, y1=424):
    """Bandeau dessiné quatre fois trop grand puis réduit : bords nets à toutes les tailles."""
    o = Image.new('RGBA', (N * K, N * K)); d = ImageDraw.Draw(o); b = lambda y, h, c: d.rectangle((x0 * K, y * K, x1 * K - 1, (y + h) * K - 1), fill=c)
    b(y0 - 7, y1 - y0 + 14, (26, 14, 40, 255)); b(y0, y1 - y0, (246, 190, 74, 255)); b(y0 + 7, y1 - y0 - 14, (34, 92, 190, 255)); b(y0 + 7, (y1 - y0) // 2 - 7, (52, 122, 224, 255))
    f = ImageFont.truetype(f'{ROOT}/public/fonts/LilitaOne.ttf', 92 * K); d.text((N * K / 2, (y0 + y1) / 2 * K), 'TEST', font=f, anchor='mm', fill=(255, 250, 235, 255), stroke_width=7 * K, stroke_fill=(26, 14, 40, 255))
    return o.resize((N, N), Image.LANCZOS)


os.makedirs(f'{OUT}/icones', exist_ok=True)
pic = Image.open(f'{SRC}/icone-512.png').convert('RGBA'); pic.alpha_composite(band(14, 498)); full = Image.open(f'{SRC}/icone-pleine-512.png').convert('RGBA'); full.alpha_composite(band(0, N)); full = full.convert('RGB')
for n in (192, 512): pic.resize((n, n), Image.LANCZOS).save(f'{OUT}/icones/icone-{n}.png', optimize=True); full.resize((n, n), Image.LANCZOS).save(f'{OUT}/icones/icone-pleine-{n}.png', optimize=True)
full.resize((180, 180), Image.LANCZOS).save(f'{OUT}/icones/apple-touch-icon.png', optimize=True)
pic.resize(Image.open(f'{ROOT}/public/favicon.png').size, Image.LANCZOS).save(f'{OUT}/favicon.png', optimize=True)
