"""Trace the printed line of a real chart scan, so the card can draw over the real line on its word.

usage: python tools/traceline.py public/docs/<scan> --box x0,y0,x1,y1 [--color "#9b1f3a" | --dark] [--tol 70] [--n 60]
  --box    the plot area, as fractions of the scan (0-1) or pixels; only the line inside it is traced
  --color  ink colour of the line (pick it off the scan); --dark traces the darkest ink instead (black line charts)
  prints   trace pts as [x, y] fractions of the scan, ready for DocCard trace={{pts: [...], at, until}}
  and writes <scan>.trace.jpg: the scan with the found line drawn in green, to check by eye before using it
"""
import argparse
import json
import sys

import numpy as np
from PIL import Image, ImageDraw


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scan')
    ap.add_argument('--box', required=True)
    ap.add_argument('--color')
    ap.add_argument('--dark', action='store_true')
    ap.add_argument('--tol', type=float, default=70)
    ap.add_argument('--n', type=int, default=60, help='points kept along the line')
    a = ap.parse_args()
    im = Image.open(a.scan).convert('RGB')
    W, H = im.size
    b = [float(v) for v in a.box.split(',')]
    if max(b) <= 1.0:
        b = [b[0] * W, b[1] * H, b[2] * W, b[3] * H]
    x0, y0, x1, y1 = (int(round(v)) for v in b)
    px = np.asarray(im, dtype=np.float32)[y0:y1, x0:x1]
    if a.color:
        c = np.array([int(a.color.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)
        ink = np.sqrt(((px - c) ** 2).sum(axis=2)) < a.tol
    elif a.dark:
        lum = px.mean(axis=2)
        ink = lum < np.percentile(lum, 3)
    else:
        sys.exit('give --color "#rrggbb" (the line ink) or --dark')
    ys = np.full(ink.shape[1], np.nan)
    prev = None
    for x in range(ink.shape[1]):
        rows = np.flatnonzero(ink[:, x])
        if rows.size == 0:
            continue
        # runs of ink in this column; keep the thick one closest to where the line was in the last column
        runs = np.split(rows, np.flatnonzero(np.diff(rows) > 2) + 1)
        runs = [r for r in runs if r.size >= 2] or runs
        if prev is None:
            r = max(runs, key=len)
        else:
            r = min(runs, key=lambda r: abs(r.mean() - prev) - 0.3 * r.size)
            if abs(r.mean() - prev) > ink.shape[0] * 0.08:
                continue  # a jump this big is a label or grid mark, not the line
        ys[x] = r.mean()
        prev = ys[x]
    ok = ~np.isnan(ys)
    if ok.sum() < ink.shape[1] * 0.3:
        sys.exit(f'line found in only {ok.sum()} of {ink.shape[1]} columns: check --color / --tol / --box')
    xs = np.arange(ink.shape[1])
    ys = np.interp(xs, xs[ok], ys[ok])
    k = 9  # median smoothing over the scan's grain
    pad = np.pad(ys, k, mode='edge')
    ys = np.array([np.median(pad[i:i + 2 * k + 1]) for i in range(len(ys))])
    first, last = xs[ok][0], xs[ok][-1]
    keep = np.linspace(first, last, a.n).round().astype(int)
    pts = [[round((x0 + x) / W, 4), round((y0 + ys[x]) / H, 4)] for x in keep]
    print(json.dumps(pts))
    chk = im.copy()
    d = ImageDraw.Draw(chk)
    d.rectangle([x0, y0, x1, y1], outline=(0, 120, 255), width=2)
    d.line([(p[0] * W, p[1] * H) for p in pts], fill=(0, 220, 0), width=4)
    out = a.scan.rsplit('.', 1)[0] + '.trace.jpg'
    chk.save(out, quality=88)
    print(f'check: {out} ({ok.sum()}/{ink.shape[1]} columns had ink)', file=sys.stderr)


if __name__ == '__main__':
    main()
