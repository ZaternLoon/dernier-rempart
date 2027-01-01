import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import prompts as P
d, out = sys.argv[1], sys.argv[2]; names = sys.argv[3:] or list(P.ALL)
json.dump([dict(out=f'{d}/{n}.paint.png', init=f'{d}/{n}.base.png', bg='#8f97a3', strength=.58, steps=24, cfg=6.5, seed=5, w=1024, h=1024, prompt=P.prompt(n), neg=P.NEG) for n in names], open(out, 'w'))
