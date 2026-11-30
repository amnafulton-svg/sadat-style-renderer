"""Cut a REAL balance-scale photo into stand / beam / left pan / right pan for RealScale (layers/Numbers.tsx).

    python tools/scalecut.py <image> <name> --beam X0,Y0,X1,Y1 --left X0,Y0,X1,Y1 --right X0,Y0,X1,Y1
                             [--pivot X,Y] [--credit "Wellcome Collection, CC BY 4.0"]

Pick a real photo (Commons first) of an equal-arm scale whose two pans HANG from the beam ends, seen from the front,
the whole scale inside the frame, from the story's era. Open it and read the boxes off it in the photo's own px:
  --beam   a tight box round the beam bar only (the part that tips)
  --left / --right   each pan WITH its chains/cords, from the beam end down to the pan's bottom
  --pivot  where the beam turns (default: the middle of the beam box)
  Any box may instead be a polygon "X,Y;X,Y;X,Y;..." when a pan's rim overlaps the stand or the base (go round it:
  what is inside moves with that piece, everything else stays on the stand).
Writes public/photos/scale_<name>_{stand,beam,lpan,rpan}.png, the geometry to src/lib/scales.json, and a check image
_sheets/scale_<name>.jpg (each piece tinted, the pivot and hang points marked, plus the scale tipped both ways):
OPEN IT. A piece that drags part of the stand along, or a chain left on the stand, means a box needs moving.
"""
import argparse
import json
import math
import os
import sys
from pathlib import Path

RMBG_PY = Path(os.environ.get('CUTOUT_PY', str(Path.home() / 'thumbtest/.venv/bin/python')))
try:
    from rembg import new_session, remove  # noqa: F401
except ImportError:
    if RMBG_PY.exists() and not os.environ.get('_CUTOUT_REEXEC'):
        os.environ['_CUTOUT_REEXEC'] = '1'
        os.execv(str(RMBG_PY), [str(RMBG_PY), *sys.argv])
    sys.exit('rembg is not installed: pip install "rembg[cpu]" (or set CUTOUT_PY to a python that has it)')

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('image'); ap.add_argument('name')
ap.add_argument('--beam', required=True); ap.add_argument('--left', required=True); ap.add_argument('--right', required=True)
ap.add_argument('--pivot'); ap.add_argument('--credit', default='')
a = ap.parse_args()

def shape(nm, v):
    """a box X0,Y0,X1,Y1 or a polygon X,Y;X,Y;... -> list of points"""
    try:
        if ';' in v:
            pts = [tuple(float(c) for c in q.split(',')) for q in v.split(';') if q.strip()]
            if len(pts) < 3 or any(len(q) != 2 for q in pts):
                raise ValueError
            return pts
        x0, y0, x1, y1 = (float(c) for c in v.split(','))
        if x1 <= x0 or y1 <= y0:
            raise ValueError
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    except ValueError:
        sys.exit(f'--{nm} must be X0,Y0,X1,Y1 (X1>X0, Y1>Y0) or a polygon X,Y;X,Y;X,Y')


bbox = lambda P: [min(q[0] for q in P), min(q[1] for q in P), max(q[0] for q in P), max(q[1] for q in P)]
B, L, R = shape('beam', a.beam), shape('left', a.left), shape('right', a.right)
if a.pivot:
    PV = [float(c) for c in a.pivot.split(',')]
else:
    b = bbox(B)
    PV = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]

im = Image.open(a.image).convert('RGB')
W0, H0 = im.size
# rembg on a copy at most 1600 px (a full museum scan can run the server out of memory), mask scaled back up
ds = min(1.0, 1600 / max(W0, H0))
small = im.resize((round(W0 * ds), round(H0 * ds)), Image.LANCZOS) if ds < 1 else im
A = remove(small, session=new_session('isnet-general-use'), post_process_mask=True, only_mask=True).convert('L')
if ds < 1:
    A = A.resize((W0, H0), Image.LANCZOS)
cut = im.convert('RGBA')
cut.putalpha(A)
bb = A.point(lambda v: 255 if v > 24 else 0).getbbox()
if not bb:
    sys.exit('nothing was cut out of the photo')
# room round the scale so the tipped beam and the swinging pans are never clipped
pad = int(0.06 * max(bb[2] - bb[0], bb[3] - bb[1]))
crop = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(W0, bb[2] + pad), min(H0, bb[3] + pad))
for nm, P in (('beam', B), ('left', L), ('right', R)):
    b = bbox(P)
    if b[0] < crop[0] - 2 or b[2] > crop[2] + 2 or b[1] < crop[1] - 2 or b[3] > crop[3] + 2:
        print(f'WARN --{nm} box runs outside the cut-out scale: check the numbers against the photo')
ox, oy = crop[0], crop[1]
cut = cut.crop(crop)
A = cut.getchannel('A')
W, H = cut.size
s = min(1.0, 1400 / max(W, H))           # pieces at most 1400 px: RealScale scales them to its h anyway
if s < 1:
    W, H = round(W * s), round(H * s)
    cut = cut.resize((W, H), Image.LANCZOS)
    A = cut.getchannel('A')
f = lambda P: [(round((x - ox) * s), round((y - oy) * s)) for x, y in P]
B, L, R = f(B), f(L), f(R)
PV = [round((PV[0] - ox) * s), round((PV[1] - oy) * s)]


def mask(P):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(P, fill=255)
    return m


lm, rm = mask(L), mask(R)
bm = ImageChops.subtract(mask(B), ImageChops.lighter(lm, rm))
rest = ImageChops.subtract(Image.new('L', (W, H), 255), ImageChops.lighter(ImageChops.lighter(lm, rm), bm))
out = ROOT / 'public/photos'
out.mkdir(parents=True, exist_ok=True)
pieces = {}
for pc, m in (('stand', rest), ('beam', bm), ('lpan', lm), ('rpan', rm)):
    o = cut.copy()
    o.putalpha(ImageChops.multiply(A, m))
    o.save(out / f'scale_{a.name}_{pc}.png')
    pieces[pc] = o
    if pc != 'stand' and not o.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox():
        print(f'WARN the {pc} piece is empty: its box missed the scale')

L, R = bbox(L), bbox(R)
geo = {'w': W, 'h': H, 'pivot': PV,
       'hangL': [round((L[0] + L[2]) / 2), L[1]], 'hangR': [round((R[0] + R[2]) / 2), R[1]],
       'panL': [round((L[0] + L[2]) / 2), round(L[3] - 0.07 * (L[3] - L[1]))],
       'panR': [round((R[0] + R[2]) / 2), round(R[3] - 0.07 * (R[3] - R[1]))],
       'credit': a.credit}
jf = ROOT / 'src/lib/scales.json'
allg = json.loads(jf.read_text()) if jf.exists() else {}
allg[a.name] = geo
jf.write_text(json.dumps(allg, indent=1))


def pose(deg):
    """the scale tipped by deg, the way RealScale moves the pieces"""
    r = math.radians(deg)
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    c.alpha_composite(pieces['stand'])
    for pc, (hx, hy) in (('lpan', geo['hangL']), ('rpan', geo['hangR'])):
        dx, dy = hx - PV[0], hy - PV[1]
        tx, ty = dx * math.cos(r) - dy * math.sin(r) - dx, dx * math.sin(r) + dy * math.cos(r) - dy
        c.alpha_composite(pieces[pc].transform((W, H), Image.AFFINE, (1, 0, -tx, 0, 1, -ty)))
    c.alpha_composite(pieces['beam'].rotate(-deg, center=tuple(PV), resample=Image.BICUBIC))
    return c


tint = {'stand': (120, 120, 120), 'beam': (210, 60, 50), 'lpan': (60, 110, 200), 'rpan': (60, 170, 90)}
parts = Image.new('RGBA', (W, H), (245, 239, 228, 255))
for pc, o in pieces.items():
    t = Image.new('RGBA', (W, H), tint[pc] + (0,))
    t.putalpha(o.getchannel('A').point(lambda v: int(v * 0.85)))
    parts.alpha_composite(t)
d = ImageDraw.Draw(parts)
for (x, y), c in ((PV, (0, 0, 0)), (geo['hangL'], (0, 0, 0)), (geo['hangR'], (0, 0, 0)), (geo['panL'], (200, 0, 0)), (geo['panR'], (200, 0, 0))):
    d.ellipse([x - 9, y - 9, x + 9, y + 9], outline=c, width=4)
tiles = [parts]
for deg in (-8, 8):
    t = Image.new('RGBA', (W, H), (52, 70, 88, 255))
    t.alpha_composite(pose(deg))
    tiles.append(t)
sheet = Image.new('RGB', (W * 3 + 40, H + 20), (20, 20, 20))
for i, t in enumerate(tiles):
    sheet.paste(t.convert('RGB'), (10 + i * (W + 10), 10))
sheet.thumbnail((2400, 1200))
(ROOT / '_sheets').mkdir(exist_ok=True)
sheet.save(ROOT / f'_sheets/scale_{a.name}.jpg', quality=88)
print(f'scale_{a.name}: {W}x{H}, pivot {PV}, check image _sheets/scale_{a.name}.jpg (OPEN IT: parts tinted, then tipped -8 / +8)')
