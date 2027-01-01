"""Position écran de la tête de chaque personnage dans sa peinture 1024 px (recadrage des portraits ronds).
heads.py <dossier_peinture> <sortie.json> nom..."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, parts, paint, bpy
import numpy as np

out = {}
for n in sys.argv[3:]:
    kit.reset(); h = paint.find(n)(); h.build(); meta = json.load(open(f'{sys.argv[1]}/{n}.json')); paint.frame(h, meta); paint.rest(h); bpy.context.view_layer.update()
    r, u, f, c = kit.cam_axes(); S = paint.S
    px = lambda p: ((np.dot(p - c, r)) * meta['ppu'] + S / 2, S / 2 - (np.dot(p - c, u)) * meta['ppu'])
    j = h.j.get('head')
    if j and h.style:
        M = np.array(j['o'].matrix_world); p = M @ np.array([0, 0, parts.HC, 1]); s = np.linalg.norm(M[:3, 2]); x, y = px(p[:3]); out[n] = [float(x), float(y), float(parts.HR[2] * s * meta['ppu'])]
    else: out[n] = None
json.dump(out, open(sys.argv[2], 'w')); print({k: v and [round(q) for q in v] for k, v in out.items()})
