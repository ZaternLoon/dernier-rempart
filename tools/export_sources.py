"""Sources haute définition, sans perte : illustrations 1024 px détourées, planches PNG, décors agrandis, icônes, château, effets, interface.
export_sources.py <travail> <sortie> [dossiers…]   ex. : competences cartes"""
import sys, os, json, glob, shutil
W, OUT = sys.argv[1], sys.argv[2]; ONLY = sys.argv[3:]; sys.argv = [sys.argv[0], W, OUT]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pack_assets as P
from PIL import Image


def out(p): f = f'{OUT}/{p}'; os.makedirs(os.path.dirname(f), exist_ok=True); return f


n = 0
for name in P.NAMES if not ONLY or 'personnages' in ONLY else []:
    if not os.path.exists(f'{W}/paint/{name}.paint.png'): print('sans peinture :', name)
    P.img(P.full(name)).save(out(f'personnages/{name}.png'), optimize=True); n += 1
    for e in ('png', 'json'):
        if os.path.exists(f'{W}/atlas/{name}.{e}'): shutil.copy(f'{W}/atlas/{name}.{e}', out(f'planches/{name}.{e}')); n += 1
for pat, d in (('up/*.png', 'decors'), ('props/*.p2.png', 'decors/elements'), ('items/*.paint.png', 'icones'), ('skills/*.png', 'competences'), ('gen/card_*.png', 'cartes'), ('gen/b_*.png', 'batiments'), ('castle/*.base.png', 'chateau'), ('fx/*.png', 'effets'), ('fx/*.json', 'effets'), ('ui/*.png', 'interface')):
    for f in sorted(glob.glob(f'{W}/{pat}')) if not ONLY or d in ONLY else []:
        q = out(f'{d}/' + os.path.basename(f).replace('.p2', '').replace('.paint', '').replace('.base', '')); n += 1
        if f.endswith('.png') and not d.startswith('effets'): Image.open(f).save(q, optimize=True)
        else: shutil.copy(f, q)
print(n, 'fichiers dans', OUT)
