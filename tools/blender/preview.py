"""Aperçu rapide : preview.py sortie.png ppu w h nom[:anim:t] ...  -> planche contact"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, anim, parts, importlib
from PIL import Image
out, ppu, W, H = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
tmp = out + '.tmp.png'; ims = []
def find(n):
    for m in ('heroes', 'heroes2', 'enemies', 'enemies2'):
        try: mod = importlib.import_module(m)
        except ImportError as e:
            if m in str(e): continue
            raise
        if hasattr(mod, n): return getattr(mod, n)
    raise KeyError(n)
for spec in sys.argv[5:]:
    q = spec.split(':'); n = q[0]; an = q[1] if len(q) > 1 else 'idle'; t = float(q[2]) if len(q) > 2 else 0.0
    sc = kit.reset(); kit.camera(W, H, ppu); t0 = time.time()
    print('>', n, flush=True); h = find(n)(); h.build(); kit.compile_osl()
    h.show(an, t) if hasattr(h, 'show') else h.apply(anim.sample(h.style, an, t), t, an, t)
    t1 = time.time(); kit.render(tmp); print(n, f'build {t1-t0:.2f}s render {time.time()-t1:.2f}s', flush=True); ims.append(Image.open(tmp).convert('RGBA'))
c = min(len(ims), int(os.environ.get('COLS', '6'))); r = (len(ims) + c - 1) // c; S = Image.new('RGBA', (W * c, H * r), '#7d9a78')
for i, im in enumerate(ims): S.alpha_composite(im, ((i % c) * W, (i // c) * H))
S.convert('RGB').save(out); os.remove(tmp)
