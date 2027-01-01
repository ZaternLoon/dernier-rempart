"""Squelette humanoïde et animations par poses clés (cinématique inverse sur les jambes : les pieds ne glissent pas)."""
from kit import *

HIPZ, L1, L2 = 0.46, 0.20, 0.24


class Human(Rig):
    def __init__(s, name, face=50, scale=1.0, main='R', w=1.0, outline=.030, neck=.50, legk=1.0, headk=1.0, armk=1.0):
        super().__init__(name, face, scale, outline)
        s.main = main; s.off = 'L' if main == 'R' else 'R'; s.side = dict(R=1, L=-1); s.w = w; s.headk = headk; s.armk = armk
        s.legk = legk
        s.hipz = HIPZ * legk; s.joint('hips', 'root', (0, 0, s.hipz)); s.joint('torso', 'hips', (0, 0, 0)); s.joint('head', 'torso', (0, -.01, neck))
        for k, x in (('R', -1), ('L', 1)):
            s.joint('arm' + k, 'torso', (x * .285 * w, 0, neck - .10)); s.joint('fore' + k, 'arm' + k, (0, 0, -.20)); s.joint('hand' + k, 'fore' + k, (0, 0, -.255))
            s.joint('leg' + k, 'hips', (x * .125 * min(w, 1.35), 0, 0)); s.joint('shin' + k, 'leg' + k, (0, 0, -L1))
        s.style = 'slash'; s.extra = None; s.height = 2.0 * scale
        s.bowfn = None; s.robe = False

    # -------- helpers d'habillage
    def arms(s, up, fore, glove, r=.085, **k):
        for h in 'RL': s.add('arm' + h, arm_upper_(up, r)); s.add('fore' + h, arm_fore_(fore, glove, r * .94, **k))
        return s

    def both(s, j, g):   # g décrit le côté +X (gauche)
        s.add(j + 'L', g); s.add(j + 'R', g.mirx()); return s

    def mainhand(s, g): s.add('hand' + s.main, g); return s
    def offhand(s, g): s.add('hand' + s.off, g); return s

    # -------- pose symbolique -> angles
    def apply(s, P, phase, anim, t):
        m, o = s.main, s.off; out = {}
        for role, h in (('M', m), ('O', o)):
            sd = s.side[h]; f, a, i = P[role]; out['arm' + h] = (-f, a * sd, i * sd); out['fore' + h] = (-P[role + 'F'], 0, 0)
            f, a, i = P[role + 'H']; out['hand' + h] = (-f, a * sd, i * sd)
            k = P[role + 'K']
            if k > .001:  # orientation d'arme imposée dans le repère du buste
                e = lambda r: Euler([math.radians(q) for q in r], 'XYZ').to_matrix()
                arm = e(out['arm' + h]) @ e(out['fore' + h]); f, a, i = P[role + 'W']
                tgt = (arm.inverted() @ e((-f, a * sd, i * sd))).to_quaternion(); nat = e(out['hand' + h]).to_quaternion()
                if nat.dot(tgt) < 0: tgt.negate()
                out['hand' + h] = tuple(math.degrees(q) for q in nat.slerp(tgt, min(k, 1)).to_euler('XYZ'))
        b = P['B']; sd = s.side[m]; out['torso'] = (b[0], b[1] * sd, -b[2] * sd)
        h = P['H']; out['head'] = (h[0], h[1] * sd, -h[2] * sd); out['head.sc'] = s.headk
        hp = P['HP']; out['hips.loc'] = (hp[0] * sd, hp[1], hp[2]); out['hips'] = (P.get('HR', (0, 0, 0))[0], 0, P.get('HR', (0, 0, 0))[2] if 'HR' in P else 0)
        out['root'] = P['RT']; rl = P['RL']; out['root.loc'] = (0, 0, rl[2]);
        out['root.loc'] = (rl[0] * (1 if s.face > 0 else -1), rl[1], rl[2])
        for role, h in (('M', m), ('O', o)):
            fy, fz = P['F' + role]; k = s.legk
            dy = fy - hp[1]; dz = (.02 + fz) - (s.hipz + hp[2]); l1, l2 = L1 * k, L2 * k
            d = min(math.hypot(dy, dz), (l1 + l2) * .9995); d = max(d, abs(l1 - l2) + .02)
            a0 = math.atan2(-dy, -dz)  # angle vers l'avant
            ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); ck = (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)
            th = a0 + math.acos(max(-1, min(1, ca))); kn = math.pi - math.acos(max(-1, min(1, ck)))
            out['leg' + h] = (-math.degrees(th), 0, 0); out['shin' + h] = (math.degrees(kn), 0, 0)
            if k != 1: out['leg' + h + '.sc'] = (1, 1, k)
        if s.bowfn: s.bowfn.pull = P['PULL']; s.bowfn.arrow = P['ARROW'] > .5
        if s.extra: s.extra(s, out, phase, anim, t)
        for k in P:
            if k.startswith('@'): out[k[1:]] = P[k]
        s.pose(out, phase, anim, t)


def arm_upper_(m, r):
    import parts; return parts.arm_upper(m, r)
def arm_fore_(m, g, r, **k):
    import parts; return parts.arm_fore(m, g, r, **k)


DEF = dict(M=(20, 12, 0), MF=40, MH=(0, 0, 0), O=(10, 12, 0), OF=35, OH=(0, 0, 0), B=(0, 0, 0), H=(0, 0, 0), HP=(0, 0, -.022), RT=(0, 0, 0), RL=(0, 0, 0),
           FM=(-.07, 0), FO=(.07, 0), PULL=0.0, ARROW=1.0, MW=(90, 0, 0), MK=0, OW=(90, 0, 0), OK=0, HR=(0, 0, 0))

STANCE = {
    'slash': dict(M=(-4, 34, 0), MF=34, MW=(106, -12, 0), MK=1, O=(14, 16, 0), OF=42),
    'shield': dict(M=(-4, 34, 0), MF=34, MW=(106, -12, 0), MK=1, O=(28, 10, 14), OF=62),
    'smash': dict(M=(4, 30, 0), MF=62, MW=(122, -16, 0), MK=1, O=(30, 14, 20), OF=70),
    'thrust': dict(M=(0, 34, 0), MF=40, MW=(92, -7, 0), MK=1, O=(28, 10, 12), OF=62),
    'cast': dict(M=(26, 28, 0), MF=60, MW=(90, -7, 0), MK=1, O=(14, 24, -4), OF=66),
    'book': dict(M=(26, 20, 0), MF=70, MH=(0, 0, 0), O=(26, 14, 10), OF=64),
    'bow': dict(M=(26, 26, 16), MF=70, MH=(0, 0, 0), O=(44, 26, 0), OF=40, OW=(84, -10, 0), OK=1, B=(0, 0, 10), H=(0, 0, 0), ARROW=0),
    'crossbow': dict(M=(30, 14, 16), MF=60, MH=(0, 0, 0), O=(52, 4, 34), OF=34),
    'dual': dict(M=(6, 36, 0), MF=52, MH=(-6, 0, 0), O=(30, 26, 0), OF=62, OH=(-10, 0, 0), B=(8, 0, 8), H=(-8, 0, 0), FM=(-.11, 0), FO=(.13, 0), HP=(0, 0, -.045)),
    'throw': dict(M=(40, 20, 0), MF=78, MH=(-10, 0, 0), O=(26, 16, 8), OF=56, B=(7, 0, 8), H=(-6, 0, 0)),
    'lute': dict(M=(22, 20, 34), MF=82, O=(34, 20, 8), OF=82, B=(-3, 0, 0)),
    'claw': dict(M=(34, 22, 0), MF=54, O=(30, 22, 0), OF=52, B=(14, 0, 0), H=(-12, 0, 0)),
    'heavy': dict(M=(20, 24, 0), MF=36, MH=(-20, 0, 0), O=(16, 26, 0), OF=34, B=(8, 0, 0), H=(-6, 0, 0)),
}


def K(*keys): return keys


def strike(st):
    S = STANCE[st]
    if st in ('slash', 'shield'):
        return K((0, {}), (.26, dict(M=(152, 20, -6), MF=52, MH=(-26, 0, 0), O=(38, 10, 14), B=(-10, 0, -26), H=(4, 0, 18), HP=(0, .05, -.04), FM=(.02, 0), FO=(-.02, 0))),
                 (.40, dict(M=(84, 6, 22), MF=8, MH=(-66, 0, 0), O=(-22, 24, 0), OF=30, B=(18, 0, 30), H=(-8, 0, -18), HP=(0, -.12, -.07), FM=(-.20, 0), FO=(.16, 0))),
                 (.56, dict(M=(52, 2, 40), MF=6, MH=(-66, 0, 0), O=(-26, 24, 0), OF=30, B=(22, 0, 38), H=(-10, 0, -24), HP=(0, -.13, -.08), FM=(-.20, 0), FO=(.16, 0))), (1, {}))
    if st in ('smash', 'heavy'):
        return K((0, {}), (.32, dict(M=(168, 8, 20), MF=40, MH=(-10, 0, 0), O=(170, 6, 24), OF=36, B=(-16, 0, 0), H=(10, 0, 0), HP=(0, .06, .0), FM=(.0, 0), FO=(.05, 0))),
                 (.46, dict(M=(80, 4, 26), MF=4, MH=(-54, 0, 0), O=(82, 4, 30), OF=4, B=(30, 0, 0), H=(-18, 0, 0), HP=(0, -.13, -.10), FM=(-.22, 0), FO=(.16, 0))),
                 (.64, dict(M=(64, 4, 26), MF=4, MH=(-62, 0, 0), O=(66, 4, 30), OF=4, B=(34, 0, 0), H=(-20, 0, 0), HP=(0, -.13, -.11), FM=(-.22, 0), FO=(.16, 0))), (1, {}))
    if st == 'thrust':
        return K((0, {}), (.28, dict(M=(-18, 20, 0), MF=92, MH=(-70, 0, 0), O=(44, 6, 20), B=(-4, 0, -30), H=(0, 0, 22), HP=(0, .07, -.05), FM=(.04, 0), FO=(-.06, 0))),
                 (.42, dict(M=(86, 4, 14), MF=6, MH=(-72, 0, 0), O=(-16, 20, 0), OF=34, B=(16, 0, 34), H=(-8, 0, -22), HP=(0, -.15, -.07), FM=(-.24, 0), FO=(.16, 0))),
                 (.56, dict(M=(90, 4, 14), MF=2, MH=(-70, 0, 0), O=(-18, 20, 0), OF=34, B=(18, 0, 36), H=(-8, 0, -24), HP=(0, -.16, -.07), FM=(-.24, 0), FO=(.16, 0))), (1, {}))
    if st == 'cast':
        return K((0, {}), (.30, dict(M=(64, 24, -8), MF=70, MH=(14, 0, 0), O=(70, 30, -10), OF=70, B=(-12, 0, -14), H=(4, 0, 8), HP=(0, .05, .0))),
                 (.46, dict(M=(74, 8, 10), MF=16, MH=(-34, 0, 0), O=(84, 4, 10), OF=10, B=(14, 0, 14), H=(-6, 0, -8), HP=(0, -.10, -.05), FM=(-.18, 0), FO=(.14, 0))),
                 (.64, dict(M=(76, 8, 10), MF=14, MH=(-32, 0, 0), O=(88, 4, 10), OF=8, B=(12, 0, 14), H=(-6, 0, -8), HP=(0, -.10, -.05), FM=(-.18, 0), FO=(.14, 0))), (1, {}))
    if st == 'book':
        return K((0, {}), (.30, dict(M=(120, 40, 0), MF=60, O=(36, 14, 10), OF=70, B=(-10, 0, -12), H=(2, 0, 6), HP=(0, .04, .0))),
                 (.46, dict(M=(88, 4, 12), MF=4, O=(30, 14, 12), OF=66, B=(12, 0, 24), H=(-6, 0, -14), HP=(0, -.09, -.05), FM=(-.18, 0), FO=(.14, 0))),
                 (.64, dict(M=(90, 4, 12), MF=2, O=(30, 14, 12), OF=66, B=(11, 0, 24), H=(-6, 0, -14), HP=(0, -.09, -.05), FM=(-.18, 0), FO=(.14, 0))), (1, {}))
    if st == 'bow':
        A = dict(O=(88, 0, -18), OF=2, B=(0, 0, 38), H=(0, 0, -30), FM=(.10, 0), FO=(-.14, 0), HP=(0, .0, -.04))
        return K((0, {}), (.20, dict(A, M=(74, 10, 52), MF=30, PULL=.0, ARROW=1)), (.46, dict(A, M=(58, 66, 24), MF=112, PULL=.92, ARROW=1, B=(-3, 0, 42))),
                 (.56, dict(A, M=(58, 68, 22), MF=114, PULL=1.0, ARROW=1, B=(-4, 0, 42))), (.60, dict(A, M=(50, 78, 10), MF=100, PULL=-.12, ARROW=0, B=(2, 0, 40))), (.76, dict(A, M=(44, 74, 6), MF=90, PULL=.0, ARROW=0)), (1, {}))
    if st == 'crossbow':
        A = dict(M=(62, 16, 20), MF=30, O=(78, 2, 34), OF=14, B=(6, 0, 10), H=(4, 0, -6), FM=(.10, 0), FO=(-.14, 0), HP=(0, 0, -.04))
        return K((0, {}), (.28, A), (.44, A), (.50, dict(A, M=(74, 16, 20), O=(90, 2, 34), B=(-8, 0, 10), HP=(0, .06, -.04))), (.70, A), (1, {}))
    if st == 'dual':
        return K((0, {}), (.18, dict(M=(140, 30, 0), MF=60, MH=(-30, 0, 0), B=(0, 0, -24), H=(0, 0, 16))), (.32, dict(M=(78, 0, 34), MF=6, MH=(-62, 0, 0), O=(130, 30, 0), OF=60, OH=(-30, 0, 0), B=(20, 0, 30), H=(-10, 0, -20), HP=(0, -.14, -.07), FM=(-.22, 0), FO=(.16, 0))),
                 (.50, dict(M=(20, 20, 20), MF=30, MH=(-60, 0, 0), O=(78, 0, 34), OF=6, OH=(-62, 0, 0), B=(22, 0, -26), H=(-10, 0, 18), HP=(0, -.18, -.07), FM=(-.24, 0), FO=(.16, 0))), (.66, dict(M=(20, 24, 10), MF=40, MH=(-50, 0, 0), O=(56, 2, 40), OF=10, OH=(-62, 0, 0), B=(22, 0, -28), HP=(0, -.16, -.07), FM=(-.24, 0), FO=(.16, 0))), (1, {}))
    if st == 'throw':
        return K((0, {}), (.30, dict(M=(160, 24, -10), MF=70, MH=(-10, 0, 0), B=(-12, 0, -30), H=(2, 0, 20), HP=(0, .05, -.03), O=(70, 6, 10), OF=10)),
                 (.44, dict(M=(84, 2, 16), MF=2, MH=(-80, 0, 0), B=(18, 0, 32), H=(-8, 0, -20), HP=(0, -.12, -.06), O=(-20, 20, 0), OF=30, FM=(-.2, 0), FO=(.15, 0), **{'@weap.sc': .001})),
                 (.62, dict(M=(50, 2, 30), MF=6, MH=(-80, 0, 0), B=(22, 0, 36), H=(-8, 0, -24), HP=(0, -.12, -.06), O=(-20, 20, 0), OF=30, FM=(-.2, 0), FO=(.15, 0), **{'@weap.sc': .001})), (.8, {'@weap.sc': .001}), (1, {}))
    if st == 'lute':
        k = []
        for i in range(5): k.append((i / 4, dict(M=(22 + (8 if i % 2 else -6), 20, 34), MF=82 + (12 if i % 2 else -8), B=(-3, (5 if i % 2 else -5), 0), H=(-4 if i % 2 else 5, (7 if i % 2 else -7), 0), HP=(0, 0, -.022 + (.05 if i % 2 else 0)))))
        k[0] = (0, {}); k[-1] = (1, {}); return tuple(k)
    if st == 'claw':
        return K((0, {}), (.28, dict(M=(150, 30, 0), MF=50, O=(70, 30, 0), OF=60, B=(-8, 0, -24), H=(0, 0, 14), HP=(0, .05, -.03))), (.42, dict(M=(66, 0, 30), MF=6, O=(0, 30, 0), OF=40, B=(26, 0, 30), H=(-16, 0, -18), HP=(0, -.15, -.07), FM=(-.22, 0), FO=(.16, 0))),
                 (.58, dict(M=(44, 0, 36), MF=8, O=(0, 30, 0), OF=40, B=(28, 0, 34), H=(-16, 0, -18), HP=(0, -.15, -.07), FM=(-.22, 0), FO=(.16, 0))), (1, {}))


def special(st):
    if st in ('bow', 'crossbow'):
        up = dict(O=(138, 0, -18), OF=2, B=(-14, 0, 38), H=(-16, 0, -30), FM=(.12, 0), FO=(-.14, 0), HP=(0, .03, -.05)) if st == 'bow' else dict(M=(112, 16, 20), MF=30, O=(128, 2, 34), OF=14, B=(-16, 0, 10), H=(-10, 0, -6), FM=(.10, 0), FO=(-.14, 0), HP=(0, .03, -.05))
        if st == 'bow': return K((0, {}), (.16, dict(up, M=(118, 10, 50), MF=30, PULL=0)), (.38, dict(up, M=(96, 60, 24), MF=112, PULL=1)), (.60, dict(up, M=(98, 62, 24), MF=114, PULL=1.05)), (.66, dict(up, M=(86, 76, 10), MF=100, PULL=-.15, ARROW=0)), (.84, dict(up, M=(80, 74, 6), MF=90, PULL=0, ARROW=0)), (1, {}))
        return K((0, {}), (.25, up), (.46, up), (.52, dict(up, B=(-24, 0, 10), HP=(0, .07, -.06))), (.62, up), (.68, dict(up, B=(-24, 0, 10), HP=(0, .07, -.06))), (.82, up), (1, {}))
    if st in ('cast', 'book', 'lute'):
        h = dict(M=(150, 26, 0), MF=14, MH=(-60, 0, 0) if st != 'book' else (0, 0, 0), O=(146, 30, 0), OF=16, B=(-14, 0, 0), H=(-14, 0, 0), HP=(0, .02, .02), RL=(0, 0, .20), FM=(-.02, .0), FO=(.05, .04))
        if st == 'lute': h = dict(h, M=(30, 24, 34), MF=86, O=(40, 24, 8), OF=86, MH=(0, 0, 0))
        return K((0, {}), (.16, dict(HP=(0, 0, -.10), B=(12, 0, 0), M=(20, 20, 10), O=(20, 20, 10))), (.36, h), (.62, dict(h, RL=(0, 0, .26))), (.76, dict(M=(70, 6, 10), MF=8, MH=(-34, 0, 0), O=(80, 4, 10), OF=8, B=(20, 0, 0), HP=(0, -.10, -.08), FM=(-.18, 0), FO=(.14, 0)) if st != 'lute' else dict(h, RL=(0, 0, .0))), (1, {}))
    a = strike(st); w = dict(a[1][1]); e = dict(a[2][1]); e2 = dict(a[3][1])
    sky = dict(M=(176, 6, 6), MF=4, MH=(-84, 0, 0), O=(30, 34, 0), OF=60, B=(-10, 0, 0), H=(-16, 0, 0), HP=(0, .0, .0))
    if st in ('smash', 'heavy'): sky.update(O=(174, 6, 20), OF=6)
    if st == 'dual': sky.update(O=(176, 6, 6), OF=4, OH=(-84, 0, 0))
    if st == 'claw': sky.update(O=(140, 40, 0), OF=30, M=(140, 40, 0), MF=30, MH=(0, 0, 0), B=(-16, 0, 0))
    if st == 'throw': sky.update(M=(150, 30, 0), MF=40, MH=(-10, 0, 0))
    return K((0, {}), (.12, dict(HP=(0, 0, -.10), B=(14, 0, 0))), (.28, sky), (.48, dict(sky, HP=(0, 0, .0))), (.60, dict(w, RL=(0, -.0, .22), FM=(-.02, 0), FO=(.06, .05))), (.70, dict(e, RL=(0, 0, 0))), (.86, e2), (1, {}))


def anims(st):
    w = .15
    def walk(t):
        P = {}; ph = t * TAU
        for role, o in (('M', 0), ('O', .5)):
            u = (t + o) % 1
            if u < .55: y = -w + 2 * w * (u / .55); z = 0
            else: q = (u - .55) / .45; y = w - 2 * w * (.5 - .5 * math.cos(q * math.pi)); z = .085 * math.sin(q * math.pi)
            P['F' + role] = (y, z)
        P['HP'] = (0, 0, -.035 + .022 * math.cos(ph * 2 + .6)); S = STANCE[st]; s_ = math.sin(ph)
        M_ = S['M']; O_ = S['O']; k = 10 if st in ('shield', 'smash', 'bow', 'crossbow', 'lute', 'thrust', 'cast', 'book') else 20
        P['M'] = (M_[0] - k * s_ * .8, M_[1], M_[2]); P['O'] = (O_[0] + k * s_, O_[1], O_[2]); b = S.get('B', (0, 0, 0))
        P['B'] = (b[0] + 6, 2.5 * s_, b[2] + 7 * s_); P['H'] = (S.get('H', (0, 0, 0))[0] - 3 + 2 * math.cos(ph * 2), -2 * s_, S.get('H', (0, 0, 0))[2] - 5 * s_)
        return P
    def idle(t):
        S = STANCE[st]; b = math.sin(t * TAU); c = math.sin(t * TAU - .9); P = {}
        M_ = S['M']; O_ = S['O']; B_ = S.get('B', (0, 0, 0)); H_ = S.get('H', (0, 0, 0)); hp = S.get('HP', DEF['HP'])
        P['M'] = (M_[0] + 2.5 * c, M_[1] + 1.5 * b, M_[2]); P['O'] = (O_[0] + 2.5 * c, O_[1] + 1.5 * b, O_[2]); P['B'] = (B_[0] + 1.4 * b, B_[1], B_[2] + 1.2 * c); P['H'] = (H_[0] - 1.8 * c, H_[1] + 1.2 * b, H_[2])
        P['HP'] = (0, 0, hp[2] - .010 + .011 * b); return P
    hit = K((0, {}), (.35, dict(B=(-20, 0, -14), H=(-16, 6, -6), RT=(-7, 0, 0), HP=(0, .10, -.05), M=(50, 40, 0), O=(50, 44, 0), OF=60, FM=(.02, 0), FO=(.16, 0))), (1, {}))
    death = K((0, {}), (.18, dict(B=(-22, 0, -14), H=(-18, 8, -6), RT=(-6, 0, 0), HP=(0, .08, -.06), M=(70, 50, 0), O=(70, 54, 0), FM=(-.02, 0), FO=(.12, 0))),
              (.48, dict(B=(-26, 0, 0), H=(-10, 8, 0), RT=(-38, 0, 0), HP=(0, .08, -.10), M=(120, 50, 0), O=(110, 54, 0), FM=(-.16, .05), FO=(-.04, .02), RL=(0, .02, .05))),
              (.74, dict(B=(-10, 0, 0), H=(-6, 10, 0), RT=(-84, 0, 0), HP=(0, .04, -.05), M=(150, 60, 0), MF=20, O=(140, 64, 0), OF=20, FM=(-.10, .04), FO=(.04, .02), RL=(0, .1, .14))),
              (.86, dict(B=(-6, 0, 0), H=(0, 10, 0), RT=(-80, 0, 0), HP=(0, .04, -.03), M=(150, 60, 0), MF=20, O=(140, 64, 0), OF=20, FM=(-.12, .06), FO=(.02, .05), RL=(0, .1, .15))),
              (1, dict(B=(-4, 0, 0), H=(-4, 12, 0), RT=(-86, 0, 0), HP=(0, .04, -.03), M=(150, 62, 0), MF=20, O=(140, 66, 0), OF=20, FM=(-.06, .02), FO=(.05, .02), RL=(0, .1, .14))))
    up = dict(M=(172, 10, 0), MF=6, MH=(-80, 0, 0), O=(28, 34, 0), OF=86, B=(-8, 0, 0), H=(-10, 0, 0))
    if st in ('smash',): up.update(O=(160, 16, 20), OF=20)
    if st in ('bow',): up.update(M=(28, 34, 0), MF=86, MH=(0, 0, 0), O=(165, 8, 0), OF=6, ARROW=0)
    if st in ('crossbow', 'book', 'claw', 'lute'): up.update(M=(150, 22, 0), MF=20, MH=(0, 0, 0))
    if st == 'lute': up.update(M=(22, 20, 34), MF=86, O=(34, 20, 8), OF=86, MH=(0, 0, 0))
    victory = K((0, dict(up, HP=(0, 0, -.08))), (.35, dict(up, RL=(0, 0, .20), HP=(0, 0, -.01), FM=(-.05, .02), FO=(.05, .05), M=(178, 6, 0) if st not in ('bow', 'lute') else up['M'])), (.7, dict(up, HP=(0, 0, -.07))), (1, dict(up, HP=(0, 0, -.08))))
    return dict(idle=(6, True, idle), walk=(8, True, walk), attack=(9, False, strike(st)), special=(10, False, special(st)), hit=(3, False, hit), death=(6, False, death), victory=(6, True, victory))


def lerp(a, b, u):
    if isinstance(a, (int, float)): return a + (b - a) * u
    return tuple(x + (y - x) * u for x, y in zip(a, b))


NATURAL = dict(attack=1, special=1, victory=1, death=1)


def sample(st, anim, t, spec=None):
    """Pose complète à l'instant t (0..1)."""
    base = dict(DEF); base.update(STANCE[st]); a = (spec or anims(st))[anim][2]
    if callable(a): p = dict(base); p.update(a(t)); return p
    ks = a; n = len(ks)
    if anim in NATURAL:  # armes libres pendant l'action, retour à la garde aux extrémités
        ks = [(kt, dict(dict(MK=0, OK=0), **kp) if kp or anim == 'victory' else kp) for kt, kp in ks]
        ks = [(kt, kp) for kt, kp in ks]
    for i in range(len(ks) - 1):
        if t <= ks[i + 1][0] + 1e-9: break
    t0, A = ks[i]; t1, B = ks[i + 1]; u = (t - t0) / max(1e-6, t1 - t0)
    fast = anim in ('attack', 'special') and i in (1, 4)  # frappe : accélération franche
    u = u * u if fast else u * u * (3 - 2 * u)
    out = {}
    for k in set(base) | set(A) | set(B):
        d = base.get(k, 1 if k.endswith('.sc') else (0, 0, 0)); x, y = A.get(k, d), B.get(k, d)
        out[k] = lerp(x, y, u) if k not in ('ARROW',) else (x if u < .5 else y)
        if k.endswith('.sc'): out[k] = x if u < .5 else y
    return out


def times(n, loop): return [i / n for i in range(n)] if loop else [i / (n - 1) for i in range(n)]
