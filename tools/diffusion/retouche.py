"""Tampon de clonage à bords fondus : retouche.py image.png "x0,y0,x1,y1:dx,dy" …  copie la zone décalée de (dx, dy) sur la zone indiquée."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
f = sys.argv[1]; a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
for s in sys.argv[2:]:
    z, d = s.split(':'); x0, y0, x1, y1 = map(int, z.split(',')); dx, dy = map(int, d.split(',')); m = np.zeros(a.shape[:2], np.float32); m[y0:y1, x0:x1] = 1; k = np.clip(nd.gaussian_filter(m, 7) * 1.9 - .45, 0, 1)[..., None]
    b = np.roll(a, (-dy, -dx), (0, 1)); ring = ((k > 0) & (k < .9)).astype(np.float32); off = (a - b) * ring; w = nd.gaussian_filter(ring[..., 0], 22)[..., None]; b = b + nd.gaussian_filter(off, (22, 22, 0)) / np.maximum(w, 1e-3) * (w > 1e-3); a = a * (1 - k) + b * k
Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f)
