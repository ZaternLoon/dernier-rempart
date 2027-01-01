"""Planche de contrôle : contact.py sortie.png atlas_sans_ext... (une ligne par personnage ou par animation)"""
import sys, json
from PIL import Image
out = sys.argv[1]; rows = []
sel = None
args = sys.argv[2:]
if args[0].startswith('--a='): sel = args.pop(0)[4:].split(',')
for b in args:
    J = json.load(open(b + '.json')); A = Image.open(b + '.png').convert('RGBA'); cur = None
    for k, f in J['frames'].items():
        a = k.rsplit('_', 1)[0]
        if sel and a not in sel: continue
        if a != cur: rows.append([]); cur = a
        ss = f['sourceSize']; c = Image.new('RGBA', (ss['w'], ss['h']), '#7f9b76'); r = f['frame']; s = f['spriteSourceSize']
        c.alpha_composite(A.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])), (s['x'], s['y'])); rows[-1].append(c)
W = max(sum(i.width for i in r) for r in rows); H = sum(max(i.height for i in r) for r in rows); S = Image.new('RGB', (W, H), '#7f9b76'); y = 0
for r in rows:
    x = 0
    for i in r: S.paste(i.convert('RGB'), (x, y)); x += i.width
    y += max(i.height for i in r)
S.thumbnail((2000, 2000)); S.save(out); print(S.size)
