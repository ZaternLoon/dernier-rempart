"""Étape 1 de la peinture : pose de repos en 1024 px + carte d'identité/profondeur + cadrage.
paint.py <dossier> nom...   -> <nom>.base.png, <nom>.id.png, <nom>.json"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, anim, bpy, importlib
import numpy as np
S = 1024


def find(n):
    for m in ('heroes', 'heroes2', 'enemies', 'enemies2', 'units'):
        mod = importlib.import_module(m)
        if hasattr(mod, n): return getattr(mod, n)
    raise KeyError(n)


def rest(h):
    if h.style: h.apply(anim.sample(h.style, 'idle', 0.0), 0.0, 'idle', 0.0)
    else: h.show('idle', 0.0)


def frame(h, meta=None):
    """Cadre la pose de repos dans un carré de 1024 px ; renvoie les paramètres de caméra."""
    if meta is None:
        kit.camera(S, S, 100, base=2); rest(h); lo, hi = kit.bounds(h); r, u, f, c = kit.cam_axes()
        ppu = (S - 96) / max(hi - lo); ctr = (lo + hi) / 2; meta = dict(ppu=float(ppu), cx=float(ctr[0]), base=float(S / ppu / 2 - ctr[1]))
    kit.camera(S, S, meta['ppu'], base=meta['base'], cx=meta['cx']); return meta


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in sys.argv[2:]:
        sc = kit.reset(); h = find(n)(); h.build(); meta = frame(h); rest(h); kit.bind_rest(h, S, S, meta['ppu'])
        sc.cycles.samples = 20; kit.set_mode(0.0); kit.render(f'{out}/{n}.base.png')
        kit.set_mode(1.0); sc.cycles.samples = 1; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01; sc.render.film_transparent = False
        kit.render(f'{out}/{n}.id.png'); json.dump(meta, open(f'{out}/{n}.json', 'w')); print('ok', n, flush=True)
