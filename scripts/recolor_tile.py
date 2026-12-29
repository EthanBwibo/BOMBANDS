"""Move one hue range of a tile to another hue, keeping its shading.

    python scripts/recolor_tile.py SRC DST FROM_LO FROM_HI TO_HUE [SAT_SCALE] [VAL_SCALE] [INK_HUE]

Hues are in degrees. Pixels inside FROM_LO..FROM_HI are moved to TO_HUE, keeping half of their
spread around the range's centre so the shading still reads. A 10° ramp at each end blends into
the untouched colours. Saturation and brightness are multiplied by SAT_SCALE and VAL_SCALE (default 1).
With INK_HUE, very dark pixels in the range (line work such as a stick figure) go to INK_HUE
instead, without brightening, so they keep their contrast.

The Hangman tile was made with:
    python scripts/recolor_tile.py assets/tiles/hangman.png assets/tiles/hangman.png 250 315 198 1.25 1.3 232
"""
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
lo, hi, to = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
sat_k = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
val_k = float(sys.argv[7]) if len(sys.argv) > 7 else 1.0
ink_hue = float(sys.argv[8]) if len(sys.argv) > 8 else None

img = Image.open(src)
mode = img.mode
hsv = np.asarray(img.convert('RGB').convert('HSV')).astype(np.float32)
h = hsv[..., 0] * 360 / 255
s = hsv[..., 1] / 255
v = hsv[..., 2] / 255

ramp = 10.0
w = np.clip(np.minimum(h - (lo - ramp), (hi + ramp) - h) / ramp, 0, 1)
w *= np.clip((s - 0.08) / 0.12, 0, 1)  # leave greys and whites alone
centre = (lo + hi) / 2
new_h = (to + (h - centre) * 0.5) % 360
sk, vk = np.full_like(h, sat_k), np.full_like(h, val_k)
if ink_hue is not None:
    # 0 at brightness 0.42 and above, 1 at 0.34 and below.
    ink = np.clip((0.42 - v) / 0.08, 0, 1)
    new_h = new_h + (((ink_hue - new_h + 180) % 360) - 180) * ink
    sk = sk + (1 - sk) * ink
    vk = vk + (1 - vk) * ink
h2 = h + (((new_h - h + 180) % 360) - 180) * w
s2 = np.clip(s * (1 + (sk - 1) * w), 0, 1)
v2 = np.clip(v * (1 + (vk - 1) * w), 0, 1)

out = np.stack([h2 % 360 * 255 / 360, s2 * 255, v2 * 255], -1).round().astype(np.uint8)
res = Image.fromarray(out, 'HSV').convert('RGB')
if mode != 'RGB':
    res = res.convert(mode)
res.save(dst)
print('saved', dst)
