"""Unités du château : les archers du chemin de ronde, en trois rangs d'équipement."""
from heroes import *


def under(g, k=.94): return g.at(z=-HC).at(sc=k).at(z=HC)  # cheveux tassés sous la coiffe


def _base(n): h = H(n, 'bow'); h.only = dict(idle=6, attack=9, victory=6); return h


def guard1():
    h = _base('guard1'); sk = '#f0c096'
    h.add('head', face(sk, '#5a7a3a', '#6b4526', 'calm'), under(hair('short', '#7a4d2b'), .92), hat('hood', '#3f78b8', '#e8ddc8'))
    h.add('torso', torso(cloth('#c9ad7a')), breast(leather('#8a5a34'), IRON), belt(DLEATHER, IRON)); quiver(h)
    h.add('hips', skirt(cloth('#3f78b8'), .05, -.20, .27, .35, trim=cloth('#e8ddc8'), folds=8)); legs(h, cloth('#8a7a62'), LEATHER)
    h.arms(cloth('#c9ad7a'), cloth('#c9ad7a'), LEATHER, .078, bracer=leather('#6b4226')); bowset(h, 'long'); return h


def guard2():
    h = _base('guard2'); sk = '#eab48a'
    h.add('head', face(sk, '#4f7fb0', '#4a3222', 'calm'), hair('short', '#4a3222'), helm('kettle', STEEL, GOLD))
    h.add('torso', torso(cloth('#c23a3a')), breast(metal('#b9c6d6', .4), GOLD), belt(LEATHER, GOLD), emblem('sun', GOLD, .07).at(y=-.28, z=.34)); quiver(h, leather('#8a3a30'), '#f4e2b0')
    h.add('hips', skirt(cloth('#c23a3a'), .05, -.20, .27, .35, trim=GOLD, folds=8)); legs(h, cloth('#6a6476'), DLEATHER, trim=IRON, plate=STEEL)
    h.arms(cloth('#c23a3a'), cloth('#c23a3a'), LEATHER, .080, bracer=STEEL); h.both('arm', pauldron('round', STEEL, GOLD, .9)); bowset(h, 'long', wood('#a8502e')); return h


def guard3():
    h = _base('guard3'); sk = '#f3c9a2'
    h.add('head', face(sk, '#3fb4e8', '#8a5a2a', 'calm'), under(hair('bob', '#c99a4a'), .95), helm('winged', metal('#f4ecd8', .6), GOLD))
    h.add('torso', torso(cloth('#f4efe4')), breast(metal('#f4ecd8', .6), GOLD), belt(LEATHER, GOLD), ball(.06, .04, .07, Mat('#45e0ff', glow=.5, gloss=1)).at(y=-.29, z=.34)); quiver(h, leather('#4a4a9a'), '#8fe4ff')
    h.add('hips', skirt(cloth('#5a58c0'), .05, -.22, .27, .36, trim=GOLD, folds=8)); legs(h, cloth('#f4efe4'), metal('#f4ecd8', .5), trim=GOLD, plate=GOLD)
    h.arms(cloth('#f4efe4'), cloth('#f4efe4'), GOLD, .080, bracer=GOLD); h.both('arm', pauldron('layered', metal('#f4ecd8', .6), GOLD, .95)); bowset(h, 'elven', metal('#f2b632', .5), '#45e0ff', Mat('#8fe8ff', glow=.7)); capej(h, '#5a58c0', '#35347a', trim=GOLD, L=.6); return h
