"""Décors : 6 environnements. Composition imposée : champ plat et vide au premier plan, horizon aux 55 %."""
import json, sys
T = ", 2d side view mobile game battle background, wide empty flat open ground in the foreground, hand painted, stylized cartoon, clean shapes, soft cel shading, vibrant colors, atmospheric depth, professional game art, no characters, no people"
ENV = dict(
 prairie="lush green fantasy meadow with dirt path, rolling hills, small ancient stone ruins, scattered trees, distant blue snowy mountains, big fluffy white clouds, bright blue summer sky, warm sunlight",
 automne="autumn forest clearing, orange and red maple trees on the sides, fallen leaves on grassy ground, old mossy stone arch, misty hills, golden sunset sky with pink clouds",
 desert="golden desert with sand dunes and flat cracked sandstone ground, ruined ancient pillars and half buried statue, mesas in the distance, hot hazy turquoise sky",
 neige="snowy tundra, flat snow field, frosted pine trees, frozen lake, giant icy mountain peaks, aurora borealis in a deep blue evening sky",
 marais="cursed swamp at night, flat muddy ground with purple glowing mushrooms, twisted dead trees, crooked gravestones, eerie green fog, huge pale moon, dark violet sky",
 cendres="volcanic wasteland, flat black basalt ground with glowing orange lava cracks, jagged obsidian spikes, erupting volcano in the distance, dark red smoky sky with embers",
)
NEG = "photo, photorealistic, blurry, low quality, text, watermark, signature, logo, ui, frame, border, character, people, person, knight, animal, castle in foreground, road perspective"
S = dict(prairie=(21, 34), automne=(3, 12), desert=(5, 18), neige=(8, 23), marais=(4, 31), cendres=(6, 27))
jobs = [dict(out=f'gen/bg_{k}_{s}.png', w=1344, h=768, steps=22, cfg=6.5, seed=s, prompt=v + T, neg=NEG) for i in (0, 1) for k, v in ENV.items() for s in [S[k][i]]]
json.dump(jobs, open(sys.argv[1], 'w'))
