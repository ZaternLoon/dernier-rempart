"""Bandes de sol (img2img sur une base dessinée : bord irrégulier, sentier de bataille), nuages et accessoires de décor.
ground_jobs.py <travail> <file>"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
S, Q = sys.argv[1:3]; W, H = 1344, 448; os.makedirs(S + '/ground', exist_ok=True)
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
E = dict(  # herbe claire, herbe sombre, sentier clair, sentier sombre, description
 prairie=('#8fd23a', '#4f9a2c', '#d9a86a', '#a8703f', "lush green grass ground with tufts and little flowers, brown dirt battle road with pebbles"),
 automne=('#b8a83a', '#8a5a24', '#c98a5a', '#8a5236', "autumn grass ground covered with orange and red fallen leaves, brown dirt battle road"),
 desert=('#f0c878', '#c98a48', '#e8b46a', '#b87a40', "golden sand ground with ripples, cracked sandstone slabs road, small stones and bones"),
 neige=('#f4fbff', '#9ec8ec', '#c4dcf0', '#7fa8d4', "snow covered ground with icy blue shadows, frozen trampled snow road, small ice crystals"),
 marais=('#8fa83a', '#4a5a34', '#6a5470', '#3f3350', "dark swamp mud ground with moss, purple mushrooms and roots, muddy purple road"),
 cendres=('#4a4250', '#2a2430', '#5f4a4e', '#3a2c34', "black volcanic basalt ground with glowing orange lava cracks, dark ash road, obsidian shards"))
x = np.arange(W); jobs = []
for k, (a, b, c, d, desc) in E.items():
    r = np.random.default_rng(len(k)); nz = lambda s, n=1: nd.gaussian_filter1d(r.normal(size=W), s) * s ** .5 * n
    top = 96 + nz(60, 9) + nz(9, 5) + 4 * np.abs(((x / 17. + nz(5, .6)) % 1) - .5); p0 = 190 + nz(50, 9) + nz(8, 4); p1 = 318 + nz(50, 9) + nz(8, 4); y = np.arange(H)[:, None]
    tex = nd.gaussian_filter(r.normal(size=(H, W)), (3, 9)) * 9; tex = tex / tex.std() * .07
    v = np.clip((y - 90) / 340., 0, 1); g = hx(a) * (1 - v[..., None]) + hx(b) * v[..., None]; rd = hx(c) * (1 - v[..., None]) + hx(d) * v[..., None]; m = np.clip(np.minimum(y - p0, p1 - y) / 7. + .5, 0, 1)[..., None]
    im = g * (1 - m) + rd * m; edge = np.exp(-((y - p0) / 5.) ** 2)[..., None] * .35 + np.exp(-((y - p1) / 5.) ** 2)[..., None] * .2; im = im * (1 - edge) + hx(b) * .6 * edge; im = im * (1 + tex[..., None])
    for _ in range(46):  # cailloux / touffes pour accrocher la diffusion
        cx, cy, rr = r.uniform(0, W), r.uniform(150, H), r.uniform(4, 15); q = ((x - cx) / rr) ** 2 + ((y - cy) / (rr * .55)) ** 2; col = hx(r.choice([a, b, c, d])) * r.uniform(.8, 1.25); im = np.where((q < 1)[..., None], col, np.where((q < 1.35)[..., None], hx(b) * .5, im))
    dk = np.exp(-((y - top) / 3.) ** 2)[..., None] * .5; im = im * (1 - dk) + hx(b) * .55 * dk; al = np.clip(y - top + .5, 0, 1) * 255
    Image.fromarray(np.dstack([np.clip(im, 0, 255), np.broadcast_to(al, (H, W))]).astype('u1'), 'RGBA').save(f'{S}/ground/{k}.base.png')
    jobs.append(dict(out=f'ground/{k}.paint.png', init=f'ground/{k}.base.png', bg='#dfeaf2', strength=.62, steps=26, cfg=7, seed=6, w=W, h=H, prompt="2d side scroller game ground layer, wide horizontal strip of " + desc + ", hand painted, stylized cartoon, clean shapes, cel shading, vibrant colors, plain pale sky background above, professional mobile game art", neg="photo, photorealistic, blurry, text, watermark, character, people, animal, house, tree, mountains, frame"))
P = dict(prairie="green round bushes, grey mossy rocks, broken stone column, wooden fence, flowers clump, tree stump, signpost, grass tuft", automne="orange bushes, mossy boulders, red maple sapling, fallen log with mushrooms, pumpkins, stone ruins arch, leaf pile", desert="cactus, sandstone rocks, broken egyptian pillar, animal skull, dry bush, clay pots, agave plant",
 neige="snowy fir tree, snow covered rocks, ice crystals, frozen bush, snow covered tree stump, broken icy pillar", marais="purple glowing mushrooms, crooked gravestones, dead twisted tree, skull pile, thorny vines, old iron fence, rotten stump", cendres="obsidian spikes, black rocks with lava cracks, burnt tree, dragon bones ribcage, glowing ember crystals, ruined black pillar")
for k, v in P.items(): jobs.append(dict(out=f'gen/props_{k}.png', w=1024, h=1024, steps=20, cfg=7, seed=9, prompt=f"set of separate fantasy game environment props, {v}, evenly spaced objects, each isolated, plain white background, 2d side view, hand painted, stylized cartoon, clean ink outline, cel shading, vibrant colors, professional mobile game art assets", neg="photo, photorealistic, blurry, text, watermark, character, people, ground, landscape, frame, border, overlapping"))
jobs.append(dict(out='gen/clouds.png', w=1024, h=1024, steps=20, cfg=7, seed=5, prompt="set of six separate fluffy white cartoon clouds of different shapes, evenly spaced, plain flat saturated blue background, hand painted, stylized, soft cel shading, professional mobile game art assets", neg="photo, photorealistic, text, watermark, landscape, ground, sun, frame, gradient background"))
json.dump(jobs, open(Q + '/066_ground.json', 'w'))
b = Q + '/05_bg.json'; J = json.load(open(b)); json.dump(J[:6], open(b, 'w')); print(len(jobs), 'jobs')
