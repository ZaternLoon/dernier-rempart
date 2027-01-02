"""Contrôle au pixel des planches : images coupées, vides, sol instable, franges, flou. verifier_pixels.py <public/assets> [nom...]"""
import sys, json, glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
A = sys.argv[1]; names = sys.argv[2:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(A + '/units/*.json')); bad = 0
for n in names:
    j = json.load(open(f'{A}/units/{n}.json')); im = np.asarray(Image.open(f'{A}/units/{n}.webp').convert('RGBA')).astype(np.int16); pb = []; F = j['frames']; m = j['meta']; feet = {}; sharp = []
    for k, f in F.items():
        r, s, z = f['frame'], f['spriteSourceSize'], f['sourceSize']; c = im[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]; a = c[..., 3]
        if a.max() < 200 and not k.startswith('death'): pb.append(f'{k} presque vide')
        if s['x'] <= 0 or s['y'] <= 0 or s['x'] + s['w'] >= z['w'] or s['y'] + s['h'] >= z['h']:
            e = max(a[0].max() if s['y'] <= 0 else 0, a[-1].max() if s['y'] + s['h'] >= z['h'] else 0, a[:, 0].max() if s['x'] <= 0 else 0, a[:, -1].max() if s['x'] + s['w'] >= z['w'] else 0)
            if e > 128: pb.append(f'{k} touche le bord du cadre')
        ys = np.nonzero((a > 128).any(1))[0]; feet.setdefault(k.rsplit('_', 1)[0], []).append(s['y'] + ys.max() + 1 if len(ys) else 0)
        if k == 'idle_0': L = c[..., :3].mean(2); sharp.append(float(np.abs(nd.laplace(L))[a > 200].mean()))
    gy = m['anchor']['y'] * list(F.values())[0]['sourceSize']['h']; i = feet.get('idle', [0])
    vole = n in ('bat', 'imp', 'wraith', 'drake', 'astraea', 'vharaxis', 'harpie', 'gargouille', 'feufollet', 'oeil', 'ange_dechu', 'manticore', 'dragon_os', 'elementaire')  # volants : le corps monte et descend avec les ailes
    if max(i) - min(i) > (18 if vole else 10): pb.append(f'sol instable en attente ({max(i) - min(i)} px)')
    if 'idle' in feet and not vole and abs(np.median(i) - gy) > (30 if n == 'arachnea' else 26): pb.append(f'pieds à {np.median(i) - gy:+.0f} px de l’ancrage')
    if sharp and sharp[0] < 6: pb.append(f'flou ({sharp[0]:.1f})')
    bad += bool(pb); print(('!! ' if pb else 'ok ') + n, f'net {sharp[0]:.1f}' if sharp else '', f'pieds {np.median(i) - gy:+.0f}', '; '.join(pb[:6]))
print('planches à revoir :', bad); sys.exit(bad > 0)
