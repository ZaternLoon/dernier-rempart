"""Petit séquenceur : notation texte -> MIDI -> fluidsynth (banque FluidR3 GM, licence MIT) -> numpy."""
import struct, subprocess, tempfile, os, re
import numpy as np

SR = 44100
SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
Q = {'': (0, 4, 7), 'm': (0, 3, 7), 'd': (0, 3, 6), '5': (0, 7, 12), 's': (0, 5, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11)}


def note(s): m = re.match(r'([A-G])([#b]?)(-?\d)', s); return N[m[1]] + (m[2] == '#') - (m[2] == 'b') + 12 * (int(m[3]) + 1)
def chord(s): m = re.match(r'([A-G][#b]?)(.*)', s); r = note(m[1] + '3'); return r, Q[m[2]]


class Song:
    def __init__(s, bpm, seed=1): s.bpm = bpm; s.ev = {}; s.rng = np.random.default_rng(seed); s.ch = 0; s.setup = []; s.len = 0
    def inst(s, prog, vol=90, pan=64, rev=60, drum=False, bank=0):
        if drum: c = 9
        else:
            c = s.ch; s.ch += 1 + (s.ch == 8)
        s.setup.append((c, prog, vol, pan, rev)); s.ev.setdefault(c, []); return c
    def n(s, c, t, d, p, v=90, hum=.012):
        t += s.rng.normal(0, hum) if t > .05 else 0; v = int(np.clip(v + s.rng.normal(0, 4), 1, 127)); s.ev[c].append((max(0, t), 1, p, v)); s.ev[c].append((max(0, t) + d * .97, 0, p, 0)); s.len = max(s.len, t + d)
    def line(s, c, t, text, v=90, tr=0, leg=1.0):
        """« D5:1 F5:.5 -:1 » ; accent avec « ! »."""
        for w in text.replace('|', ' ').split():
            a, d = w.split(':'); d = float(d); acc = a.endswith('!'); a = a.rstrip('!')
            if a != '-':
                for q in a.split('+'): s.n(c, t, d * leg, note(q) + tr, v + (14 if acc else 0))
            t += d
        return t
    def hits(s, c, t, pat, key, step=.25, v=100):
        for i, x in enumerate(pat.replace(' ', '')):
            if x != '.': s.n(c, t + i * step, .2, key, {'x': v, 'X': min(127, v + 18), 'o': v - 28, '-': v - 45}[x], .006)
    def midi(s):
        T = 480; out = b''
        def vl(n):
            b = [n & 127]; n >>= 7
            while n: b.append((n & 127) | 128); n >>= 7
            return bytes(reversed(b))
        tr = [b'\x00\xff\x51\x03' + int(6e7 / s.bpm).to_bytes(3, 'big') + b'\x00\xff\x2f\x00']
        for c, p, vol, pan, rev in s.setup:
            d = b'\x00' + bytes([0xC0 | c, p]) + b''.join(b'\x00' + bytes([0xB0 | c, k, q]) for k, q in ((7, vol), (10, pan), (91, rev), (93, 10))); last = 0
            for t, on, k, v in sorted(s.ev[c], key=lambda e: (e[0], e[1])): tk = round(t * T); d += vl(tk - last) + bytes([(0x90 if on else 0x80) | c, k, v]); last = tk
            tr.append(d + b'\x00\xff\x2f\x00')
        out = b'MThd' + struct.pack('>IHHH', 6, 1, len(tr), T); return out + b''.join(b'MTrk' + struct.pack('>I', len(d)) + d for d in tr)
    def render(s, gain=.55):
        with tempfile.TemporaryDirectory() as d:
            open(d + '/a.mid', 'wb').write(s.midi()); subprocess.run(['fluidsynth', '-ni', '-g', str(gain), '-r', str(SR), '-o', 'synth.reverb.room-size=0.72', '-o', 'synth.reverb.damp=0.25', '-o', 'synth.reverb.level=0.7', '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return np.frombuffer(open(d + '/a.wav', 'rb').read()[44:], '<i2').reshape(-1, 2).astype(np.float32) / 32768


def write(x, path, rate='112k', peak=.89):
    x = np.asarray(x, np.float32); x = x / (np.abs(x).max() + 1e-9) * peak; ch = 1 if x.ndim == 1 else 2; os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-codec:a', 'libmp3lame', '-b:a', rate, path], input=x.tobytes(), check=True)
