"""Cut a person or object out of a real photo for the cut-out stage (layers/Cutout.tsx) -> public/photos/<name>.png

    python tools/cutout.py <image> <name>            # a person (portrait model: keeps dark suits, hair, beards)
    python tools/cutout.py <image> <name> --object   # a plane, ship, building, machine, banknote ...
    python tools/cutout.py <image> <name> --coin     # a round coin or medal on a plain background

Writes the trimmed cut-out (max 1400 px) and a check image _sheets/cut_<name>.jpg (the cut on cream and on red):
OPEN IT and look at every edge before using the cut. It WARNs when the cut runs straight along the photo's own
left/right/top border (the person or object was clipped by the original frame, as Rockefeller's shoulder and
Roosevelt's arm in the 2026-11-28 demo): then pick another photo with the whole outline inside it.
A bust may be cut off at the bottom: Cutout fadeBottom fades it out.
"""
import argparse
import os
import sys
from pathlib import Path

RMBG_PY = Path(os.environ.get('CUTOUT_PY', str(Path.home() / 'thumbtest/.venv/bin/python')))
try:
    from rembg import new_session, remove  # noqa: F401
except ImportError:
    if RMBG_PY.exists() and not os.environ.get('_CUTOUT_REEXEC'):  # venv pythons resolve to one binary: guard by env
        os.environ['_CUTOUT_REEXEC'] = '1'
        os.execv(str(RMBG_PY), [str(RMBG_PY), *sys.argv])
    sys.exit('rembg is not installed: pip install "rembg[cpu]" (or set CUTOUT_PY to a python that has it)')

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('image'); ap.add_argument('name')
g = ap.add_mutually_exclusive_group()
g.add_argument('--object', action='store_true'); g.add_argument('--coin', action='store_true')
a = ap.parse_args()

im = Image.open(a.image).convert('RGB')
im.thumbnail((2000, 2000))
if a.coin:
    gr = np.asarray(im.convert('L'), dtype=np.float32)
    bgc = np.median(np.concatenate([gr[:20, :20].ravel(), gr[-20:, -20:].ravel(), gr[:20, -20:].ravel(), gr[-20:, :20].ravel()]))
    ys, xs = np.nonzero(np.abs(gr - bgc) > 35)
    if not len(xs):
        sys.exit('no coin found against the background')
    cx, cy = np.median(xs), np.median(ys)
    r = np.percentile(np.hypot(xs - cx, ys - cy), 99.0)
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    cut = im.copy(); cut.putalpha(mask)
else:
    model = 'isnet-general-use' if a.object else 'birefnet-portrait'
    cut = remove(im, session=new_session(model), post_process_mask=a.object)

al = np.asarray(cut.split()[-1])
H, W = al.shape
warn = []
top = int(H * 0.7)  # the lowest 30 % fades out on a bust (fadeBottom), so only the upper sides count
for side, line in (('left', al[:top, 0]), ('right', al[:top, -1]), ('top', al[0, :])):
    if (line > 128).mean() > 0.08:
        warn.append(side)
ys, xs = np.nonzero(al > 20)
if not len(xs):
    sys.exit('nothing was cut out: try --object, or another photo')
cut = cut.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
cut.thumbnail((1400, 1400))
out = ROOT / 'public/photos' / f'{a.name}.png'
out.parent.mkdir(parents=True, exist_ok=True)
cut.save(out)

t = Image.new('RGB', (cut.width * 2 + 30, cut.height), (236, 230, 216))
t.paste(cut, (0, 0), cut)
red = Image.new('RGB', cut.size, (184, 50, 44)); red.paste(cut, (0, 0), cut); t.paste(red, (cut.width + 30, 0))
t.thumbnail((1600, 900))
sheet = ROOT / '_sheets' / f'cut_{a.name}.jpg'
sheet.parent.mkdir(exist_ok=True)
t.save(sheet, quality=88)
print(out.relative_to(ROOT), cut.size, f'aspect {cut.width / cut.height:.3f}', '| check:', sheet.relative_to(ROOT))
if warn:
    print(f'WARN cut runs along the photo\'s {"/".join(warn)} border: clipped by the original frame, use a photo '
          'with the whole outline inside it')
