"""Masque des traits à protéger pendant la peinture : yeux, sourcils, nez, bouche (rouge) et petites lueurs (vert), au cadrage de paint.py.
facemask.py <dossier> nom...   -> <nom>.face.png"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from paint import find, frame, rest, S

if __name__ == '__main__':
    out = sys.argv[1]
    for n in sys.argv[2:]:
        if os.path.exists(f'{out}/{n}.face.png'): continue
        sc = kit.reset(); h = find(n)(); h.build(); frame(h, json.load(open(f'{out}/{n}.json'))); rest(h); kit.set_mode(3.0)
        sc.cycles.samples = 4; sc.render.film_transparent = False; kit.render(f'{out}/{n}.face.png'); print('ok', n, flush=True)
