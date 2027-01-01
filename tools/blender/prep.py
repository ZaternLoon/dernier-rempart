"""Nettoie la peinture SDXL avant reprojection : chaque pièce n'utilise que ses propres pixels (bords érodés puis étendus)."""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd


def protect(base, p):
    """Fond les traits du visage du rendu d'origine dans la peinture ; la teinte de peau alentour suit celle de la peinture."""
    f = np.array(Image.open(base + '.face.png').convert('RGB')) > 90; g, n = nd.label(f[..., 1]); A = nd.sum(f[..., 1], g, np.arange(n + 1)); m = f[..., 0] | (A[g] * f[..., 1] < 5000) & f[..., 1]
    if not m.any(): return p
    ids = np.array(Image.open(base + '.id.png').convert('RGB'))[..., 0]; b = np.array(Image.open(base + '.base.png').convert('RGB')).astype(np.float32); q = p.astype(np.float32)
    near = nd.binary_dilation(m, iterations=7) & np.isin(ids, np.unique(ids[m])); ring = (nd.binary_dilation(near, iterations=16) & ~near & np.isin(ids, np.unique(ids[m]))).astype(np.float32)
    d = (q - b) * ring[..., None]; k = nd.gaussian_filter(ring, 12)[..., None]; off = nd.gaussian_filter(d, (12, 12, 0)) / np.maximum(k, 1e-3) * np.clip(k * 20, 0, 1)
    core = nd.gaussian_filter(m.astype(np.float32), 1.5)[..., None]; w = np.clip(nd.gaussian_filter(near.astype(np.float32), 2.5) * 1.5 - .25, 0, 1)[..., None]
    return np.clip(q * (1 - w) + (b + off * (1 - .75 * core)) * w, 0, 255).astype(np.uint8)


def prep(base):
    ids = np.array(Image.open(base + '.id.png').convert('RGB')); p = np.array(Image.open(base + '.paint.png').convert('RGB').resize((ids.shape[1], ids.shape[0]), Image.LANCZOS)); I = ids[..., 0].copy()
    if os.path.exists(base + '.face.png'): p = protect(base, p)
    lab = [v for v in np.unique(I) if v and v % 5 == 0]; valid = np.isin(I, lab); I[~valid] = 0
    # cœur de chaque pièce : 3 px à l'intérieur de sa région
    core = np.zeros(I.shape, bool)
    for v in lab:
        m = I == v; e = nd.binary_erosion(m, iterations=3); core |= e if e.sum() > 30 else m
    d, ix = nd.distance_transform_edt(I == 0, return_indices=True); ext = (I == 0) & (d < 9); I2 = ids.copy(); I2[..., 0] = I
    I2[ext] = ids[ix[0][ext], ix[1][ext]]; lbl = I2[..., 0]; out = p.copy()
    for v in lab:  # bords de pièce <- couleur du cœur le plus proche de la même pièce
        m = (lbl == v); c = core & (I == v)
        if c.sum() == 0: continue
        _, k = nd.distance_transform_edt(~c, return_indices=True); q = m & ~c; out[q] = p[k[0][q], k[1][q]]
    Image.fromarray(out).save(base + '.tex.png'); Image.fromarray(I2).save(base + '.idx.png')


if __name__ == '__main__':
    for b in sys.argv[1:]: prep(b)
