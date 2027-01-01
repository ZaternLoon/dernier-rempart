"""Étape 2 : rend toutes les animations d'un personnage avec sa peinture reprojetée et assemble la spritesheet.
sheets.py <dossier_peinture> <dossier_sortie> <ppu> nom..."""
import sys, os, json, time, tempfile, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, anim, paint, bpy
import numpy as np
from PIL import Image, ImageFilter
FPS = dict(idle=7, walk=12, attack=16, special=13, hit=14, death=11, victory=9)


def table(h):
    if getattr(h, 'only', None): return {k: (n, k != 'attack') for k, n in h.only.items()}
    if h.style:
        t = {k: (v[0], v[1]) for k, v in anim.anims(h.style).items()}
        if h.face < 0: t.pop('victory'); 
        if h.face < 0 and h.scale < 2: t.pop('special')
        return t
    return h.table


def show(h, a, t):
    if h.style: h.apply(anim.sample(h.style, a, t), t, a, t)
    else: h.show(a, t)


def pack(imgs, pad=2, width=1024):
    """Rangement par étagères (hauteurs décroissantes). -> positions, (W, H)"""
    order = sorted(range(len(imgs)), key=lambda i: -imgs[i].height); pos = {}; x = y = pad; row = 0
    for i in order:
        w, h = imgs[i].size
        if x + w + pad > width: x = pad; y += row + pad; row = 0
        pos[i] = (x, y); x += w + pad; row = max(row, h)
    return pos, (width, y + row + pad)


def build(name, pdir, out, ppu):
    t0 = time.time(); sc = kit.reset(); h = paint.find(name)(); h.build(); base = f'{pdir}/{name}'; meta = json.load(open(base + '.json'))
    paint.frame(h, meta); paint.rest(h); kit.bind_rest(h, paint.S, paint.S, meta['ppu']); painted = os.path.exists(base + '.tex.png')
    if painted: kit.set_mode(2.0, base + '.tex.png', base + '.idx.png')
    T = table(h); kit.camera(512, 512, ppu, base=2); lo = np.array([1e9, 1e9]); hi = -lo; fr = []
    for a, (n, loop) in T.items():
        for i, t in enumerate(anim.times(n, loop)):
            show(h, a, t); l, u = kit.bounds(h); lo = np.minimum(lo, l); hi = np.maximum(hi, u); fr.append((a, i, t))
    P = 6 / ppu; x0, x1 = lo[0] - P, hi[0] + P; z0, z1 = min(lo[1] - P, -.3), hi[1] + P
    half = max(-x0, x1); W = int(np.ceil(2 * half * ppu / 2)) * 2; H = int(np.ceil((z1 - z0) * ppu / 2)) * 2; anchor = (W / 2, H + z0 * ppu)
    kit.camera(W, H, ppu, base=-z0); sc.cycles.samples = 20; sc.cycles.filter_width = 1.15; tmp = tempfile.mkdtemp(); ims = []; recs = []
    for a, i, t in fr:
        show(h, a, t); f = f'{tmp}/f.png'; kit.render(f); im = Image.open(f).convert('RGBA')
        r = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.0, 45, 2)); r.putalpha(im.getchannel('A')); bb = r.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox() or (0, 0, 2, 2); ims.append(r.crop(bb)); recs.append((a, i, bb))
    shutil.rmtree(tmp); area = sum((i.width + 2) * (i.height + 2) for i in ims); width = 1024 if area < 1024 * 1500 else 2048 if area < 2048 * 3600 else 4096
    pos, size = pack(ims, width=width); S = Image.new('RGBA', size); frames = {}
    for k, (a, i, bb) in enumerate(recs):
        x, y = pos[k]; S.paste(ims[k], (x, y)); w, hh = ims[k].size
        frames[f'{a}_{i}'] = dict(frame=dict(x=x, y=y, w=w, h=hh), rotated=False, trimmed=True, spriteSourceSize=dict(x=bb[0], y=bb[1], w=w, h=hh), sourceSize=dict(w=W, h=H))
    os.makedirs(out, exist_ok=True); S.save(f'{out}/{name}.png', optimize=True)
    json.dump(dict(frames=frames, meta=dict(image=f'{name}.png', format='RGBA8888', size=dict(w=size[0], h=size[1]), scale='1', anchor=dict(x=round(anchor[0] / W, 5), y=round(anchor[1] / H, 5)), ppu=ppu, bodyHeight=round(float(-0 + h.height * ppu), 1),
              anims={a: dict(frames=n, loop=bool(l), fps=FPS[a]) for a, (n, l) in T.items()})), open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
    print(f'{name}: {len(fr)} frames {W}x{H} -> {size[0]}x{size[1]} {time.time()-t0:.0f}s', flush=True)


if __name__ == '__main__':
    for n in sys.argv[4:]: build(n, sys.argv[1], sys.argv[2], float(sys.argv[3]))
