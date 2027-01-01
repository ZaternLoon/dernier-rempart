"""Agrandissement des décors par Real-ESRGAN anime 6B (BSD-3). upscale.py <modele.pth> <W> ; attend les images au fur et à mesure.
Le réseau RRDBNet est réécrit ici (6 blocs) : aucun paquet tiers requis hormis torch."""
import sys, os, time, glob
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image
torch.set_num_threads(int(os.environ.get('UTHREADS', '2')))


class RDB(nn.Module):
    def __init__(s, n=64, g=32): super().__init__(); [setattr(s, f'conv{i+1}', nn.Conv2d(n + g * i, g if i < 4 else n, 3, 1, 1)) for i in range(5)]
    def forward(s, x):
        L = [x]
        for i in range(4): L.append(F.leaky_relu(getattr(s, f'conv{i+1}')(torch.cat(L, 1)), .2))
        return x + .2 * s.conv5(torch.cat(L, 1))


class RRDB(nn.Module):
    def __init__(s): super().__init__(); s.rdb1, s.rdb2, s.rdb3 = RDB(), RDB(), RDB()
    def forward(s, x): return x + .2 * s.rdb3(s.rdb2(s.rdb1(x)))


class Net(nn.Module):
    def __init__(s, nb=6): super().__init__(); s.conv_first = nn.Conv2d(3, 64, 3, 1, 1); s.body = nn.Sequential(*[RRDB() for _ in range(nb)]); [setattr(s, k, nn.Conv2d(64, 64, 3, 1, 1)) for k in ('conv_body', 'conv_up1', 'conv_up2', 'conv_hr')]; s.conv_last = nn.Conv2d(64, 3, 3, 1, 1)
    def forward(s, x):
        f = s.conv_first(x); f = f + s.conv_body(s.body(f)); l = lambda t: F.leaky_relu(t, .2); f = l(s.conv_up1(F.interpolate(f, scale_factor=2))); f = l(s.conv_up2(F.interpolate(f, scale_factor=2))); return s.conv_last(l(s.conv_hr(f)))


d = torch.load(sys.argv[1], map_location='cpu', weights_only=True); net = Net().eval(); net.load_state_dict(d.get('params_ema', d)); W = sys.argv[2]; os.makedirs(W + '/up', exist_ok=True)
J = {os.path.basename(f): f for f in glob.glob(W + '/gen/bg_*.png')}; J.update({f'{k}.png': f'{W}/gen/{k}.png' for k in ('title', 'map')}); J.update({f'ground_{e}.png': f'{W}/ground/{e}.paint.png' for e in ('prairie', 'automne', 'desert', 'neige', 'marais', 'cendres')})
while todo := [k for k in J if not os.path.exists(f'{W}/up/{k}')]:
    k = next((k for k in todo if os.path.exists(J[k])), None)
    if not k: time.sleep(10); continue
    t = time.time(); x = torch.from_numpy(np.asarray(Image.open(J[k]).convert('RGB'), np.float32) / 255).permute(2, 0, 1)[None]; _, _, H, w = x.shape; T, P = 256, 12; out = np.zeros((H * 4, w * 4, 3), np.float32)
    with torch.inference_mode():
        for y in range(0, H, T):
            for X in range(0, w, T):
                a, b, c, e = max(0, y - P), min(H, y + T + P), max(0, X - P), min(w, X + T + P); r = net(x[:, :, a:b, c:e])[0].permute(1, 2, 0).numpy(); h2, w2 = min(T, H - y), min(T, w - X); out[y * 4:(y + h2) * 4, X * 4:(X + w2) * 4] = r[(y - a) * 4:(y - a + h2) * 4, (X - c) * 4:(X - c + w2) * 4]
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('u1')); im = im.resize((2560, round(2560 * H / w)), Image.LANCZOS); im.save(f'{W}/up/{k}.part.png'); os.replace(f'{W}/up/{k}.part.png', f'{W}/up/{k}'); print(k, im.size, f'{time.time() - t:.0f}s', flush=True)
