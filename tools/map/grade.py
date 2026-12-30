"""Colour grade the overhead capture of the 3D map for the Location page.
usage: python tools/map/grade.py top.png public/images src/data/images.json"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter

src, out, manifest = sys.argv[1:4]
im = Image.open(src).convert("RGB")
rgb = np.asarray(im, np.float32) / 255
hsv = np.asarray(im.filter(ImageFilter.MedianFilter(3)).convert("HSV"), np.float32) / 255
h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
L = rgb @ np.array([.3, .59, .11], np.float32)
hexc = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
def band(x, a, b, soft): return step(x, a - soft, a) * (1 - step(x, b, b + soft))
def ramp(*stops):
    p = [q[0] for q in stops]; c = np.stack([hexc(q[1]) for q in stops])
    return np.stack([np.interp(L, p, c[:, i]) for i in range(3)], -1).astype(np.float32)

lilac = band(h, 255, 325, 8) * step(s, .02, .04) * step(v, .6, .7) * (1 - step(v, .86, .92))
grey = (1 - step(s, .10, .20)) * (1 - lilac)
layers = [  # (soft mask, colour ramp by brightness)
    (band(h, 58, 165, 8) * step(s, .10, .20), ramp((0, "#021a14"), (.3, "#0a3527"), (.5, "#1f5a3b"), (.68, "#1c4d3a"), (.85, "#4d7a58"))),
    (band(h, 180, 215, 8) * step(s, .28, .40) * step(v, .45, .6), ramp((.3, "#0a2c45"), (.65, "#1b5676"), (1, "#5d93a8"))),
    (lilac, ramp((.5, "#2b3445"), (.75, "#3b475a"), (1, "#5a6479"))),
    (band(h, 250, 300, 8) * step(s, .3, .4) * (1 - step(v, .4, .55)), ramp((0, "#ecd3a0"), (1, "#ecd3a0"))),
    (np.clip(grey + band(h, 200, 245, 8) * (1 - step(s, .22, .32)), 0, 1) * band(L, .23, .42, .05), ramp((.2, "#8f7242"), (.33, "#d3ad68"), (.5, "#f0dcb4"))),
    (grey * step(L, .46, .54), ramp((.45, "#8d8069"), (.7, "#d9c9a8"), (.9, "#f7f0e3"))),
    (band(h, 0, 57, 6) * step(s, .10, .18), rgb * np.array([.96, .86, .74], np.float32)),
]
base = ramp((0, "#021712"), (.25, "#0b2f25"), (.6, "#5d6f58"), (1, "#f7f0e3"))
W = sum(m for m, _ in layers); rest = np.clip(1 - W, 0, 1)
g = (sum(m[..., None] * c for m, c in layers) + rest[..., None] * base) / (W + rest)[..., None]
H, B = L.shape; yy, xx = np.mgrid[0:H, 0:B]
g *= (1 - .22 * step(np.hypot((xx / B - .5) * 1.1, yy / H - .5), .42, .75))[..., None]
final = Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8))
sizes = [640, 1080, 1600, 2400]
for w in sizes: final.resize((w, round(w * H / B)), Image.LANCZOS).save(f"{out}/map-top-{w}.webp", quality=82, method=6)
m = json.load(open(manifest)); m["map-top"] = {"w": sizes, "r": round(B / H, 4)}; json.dump(m, open(manifest, "w"))
