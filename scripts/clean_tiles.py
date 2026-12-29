"""Make the web tiles in public/tiles from the originals in assets/tiles.

The originals have a checkerboard (a fake transparency pattern) and a grey shadow baked
into their corners. This cuts each tile out, gives it real transparency and saves a
256 px WebP.

    python scripts/clean_tiles.py assets/tiles public/tiles [preview_dir]

Needs Pillow and NumPy. With preview_dir, it also writes cleaned.png: every tile on the
light and the dark background.
"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src_dir, out_dir = sys.argv[1], sys.argv[2]
preview_dir = sys.argv[3] if len(sys.argv) > 3 else None
SIZE = 256

for path in sorted(glob.glob(os.path.join(src_dir, '*.png'))):
    name = os.path.splitext(os.path.basename(path))[0]
    src = Image.open(path).convert('RGB')
    rgb = np.asarray(src).astype(np.float32) / 255
    mx, mn = rgb.max(2), rgb.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # Checker squares and the grey shadow baked over them are unsaturated; every tile rim is strongly coloured.
    bg_like = (sat < 0.28).astype(np.uint8) * 255
    m = Image.fromarray(bg_like, 'L').copy()  # a writable copy: floodfill ignores read-only buffers
    # Flood the background from the image border; the tile's own whites are enclosed by its coloured rim.
    H, W = bg_like.shape
    seeds = [(x, 0) for x in range(0, W, 8)] + [(x, H - 1) for x in range(0, W, 8)] + \
            [(0, y) for y in range(0, H, 8)] + [(W - 1, y) for y in range(0, H, 8)]
    for s in seeds:
        if m.getpixel(s) == 255:
            ImageDraw.floodfill(m, s, 128)
    bg = (np.asarray(m) == 128).astype(np.uint8) * 255
    # Grow the background a few pixels to swallow the anti-aliased checker fringe.
    bg_img = Image.fromarray(bg, 'L').filter(ImageFilter.MaxFilter(13))
    tile = 255 - np.asarray(bg_img)
    ys, xs = np.where(tile > 0)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    # Clip to a rounded rectangle whose radius is read from the clean top-left corner,
    # which trims tinted shadow left beyond the bottom corners.
    top_row = np.where(tile[y0 + 1, x0:x1] > 0)[0]
    left_col = np.where(tile[y0:y1, x0 + 1] > 0)[0]
    radius = int(max(top_row.min(), left_col.min()) * 1.05)
    rr = Image.new('L', (W, H), 0)
    ImageDraw.Draw(rr).rounded_rectangle((x0, y0, x1 - 1, y1 - 1), radius=radius, fill=255)
    tile = np.minimum(tile, np.asarray(rr))
    alpha = Image.fromarray(tile.astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1.5))
    im = src.copy()
    im.putalpha(alpha)
    im = im.crop((x0, y0, x1, y1))
    w, h = im.size
    side = max(w, h)
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - w) // 2, (side - h) // 2))
    out = canvas.resize((SIZE, SIZE), Image.LANCZOS)
    dest = os.path.join(out_dir, f'{name}.webp')
    out.save(dest, 'WEBP', quality=90, method=6)
    print(f'{name}: radius {radius}, tile {w}x{h} -> {SIZE}px, {os.path.getsize(dest)} bytes')

if not preview_dir:
    sys.exit()

files = sorted(glob.glob(os.path.join(out_dir, '*.webp')))
sheet = Image.new('RGBA', (SIZE * len(files), SIZE * 2), (251, 246, 236, 255))
sheet.paste((21, 17, 14, 255), (0, SIZE, SIZE * len(files), SIZE * 2))
for i, f in enumerate(files):
    t = Image.open(f).convert('RGBA')
    sheet.alpha_composite(t, (i * SIZE, 0))
    sheet.alpha_composite(t, (i * SIZE, SIZE))
sheet.save(os.path.join(preview_dir, 'cleaned.png'))
