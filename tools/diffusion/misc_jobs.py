"""Illustrations d'appoint : textures d'interface, écran-titre, carte du monde, bâtiments, fonds de cartes, icônes de compétences.
misc_jobs.py <dossier_file>  -> 06_tex.json, 08_scene.json, 09_build.json, 12_skills.json, 13_cards.json"""
import json, sys
Q = sys.argv[1]
NEG = "photo, photorealistic, blurry, low quality, text, letters, watermark, signature, logo, ui, deformed"
SC = ", hand painted, stylized cartoon, clean shapes, soft cel shading, vibrant colors, professional mobile game art"


def put(n, jobs): json.dump(jobs, open(f'{Q}/{n}.json', 'w')); print(n, len(jobs))


TEX = dict(
 wood="seamless texture of dark brown wooden planks, horizontal boards with nails and grain, flat front view, even lighting",
 parch="blank old parchment paper texture, warm beige, subtle fibers and stains, flat front view, even lighting, nothing written",
 stone="seamless texture of blue grey medieval stone blocks wall, flat front view, even lighting",
 velvet="dark navy blue damask fabric texture with subtle ornamental pattern, flat front view, even lighting",
)
put('06_tex', [dict(out=f'gen/tex_{k}.png', w=1024, h=1024, steps=18, cfg=6, seed=11, prompt=v + SC, neg=NEG + ", perspective, vignette, frame, border, object, character") for k, v in TEX.items()])

put('08_scene', [
 dict(out='gen/title.png', w=1344, h=768, steps=26, cfg=6.5, seed=17, prompt="epic fantasy battlefield at golden sunset, vast plain with distant army silhouettes and torches, dramatic orange and purple clouds, sun rays, distant mountains and ruined towers, dragon silhouette far in the sky, empty foreground ground" + SC, neg=NEG + ", character closeup, castle in foreground, frame"),
 dict(out='gen/map.png', w=1344, h=768, steps=26, cfg=6.5, seed=8, prompt="top down illustrated fantasy kingdom map, island continent with green meadows, orange autumn forest, golden desert, snowy mountains, purple swamp and volcanic land, rivers, tiny villages, surrounding teal sea with waves, birds eye view, bright colors" + SC, neg=NEG + ", labels, compass, frame, border, paper"),
])

B = dict(
 mine="gold mine entrance in a rock with wooden beams, mine cart full of shiny gold nuggets, lantern",
 ferme="medieval farm house with thatched roof, windmill and wheat field, hay bales",
 cristal="crystal cave shrine with huge glowing cyan crystals growing from rocks",
 caserne="medieval barracks with red roof, training dummy, weapon racks and banners",
 academie="wizard academy tower with purple conical roof, glowing magic orb on top, floating books",
 forge="blacksmith forge workshop with stone chimney, glowing furnace, anvil and hammers",
 marche="medieval market stalls with colorful striped awnings, barrels, fruits and treasure chest",
 observatoire="golden astronomy observatory tower with dome and telescope, glowing stars",
)
put('09_build', [dict(out=f'gen/b_{k}.png', w=832, h=832, steps=22, cfg=7, seed=s, prompt="isometric " + v + ", single small building on a grass tile, centered, plain white background, mobile strategy game asset" + SC, neg=NEG + ", people, cropped, multiple buildings, landscape, sky, shadow on background") for s in (5,) for k, v in B.items()])


C = dict(
 guerrier="rugged nordic cliffs with campfire and wooden palisade, warm orange dusk", archer="enchanted deep green forest clearing with sun rays", mage="magic library tower interior with floating candles and glowing purple runes", chevalier="stone castle courtyard with blue banners, morning light",
 assassin="moonlit rooftops of a medieval city at night, blue and violet mist", invocateur="ancient druid stone circle with glowing teal spirits, misty forest", guerisseur="bright cathedral garden with white columns and golden light", paladin="golden cathedral interior with huge stained glass window, holy rays",
 necromancien="haunted graveyard with green mist and crooked tombs at night", legendaire="celestial throne hall above the clouds with golden pillars and cosmic sky",
)
put('13_cards', [dict(out=f'gen/card_{k}.png', w=704, h=896, steps=18, cfg=6.5, seed=12, prompt=v + ", empty scene background for a character card, soft depth of field" + SC, neg=NEG + ", character, people, person, frame, border") for k, v in C.items()])
