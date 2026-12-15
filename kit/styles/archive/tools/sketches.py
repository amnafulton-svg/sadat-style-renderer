"""GPT draws this video's margin sketches for the archive desk (producer 2026-12-15: "make gpt draw those").

    python tools/sketches.py            # Codex gpt-6.3-astra reads script.md and draws 3 faint pencil sketches
    python tools/sketches.py --preview  # only remake _codex/sketches.png from src/layers/archive/sketches.json

The archive desk (src/layers/archive/Paper.tsx) keeps the paper, grain, folds and specks the same in every video;
only the three margin drawings and the two ink-splash colours follow the story. They go in
src/layers/archive/sketches.json: {"topic", "drawings": [{"what", "d"} x3], "ink": [c1, c2], "inkReverse": [c3, c4]}.
Slot A is 280x190, slot B 280x160, slot C a long thin thing 280x50 (d = SVG path data in that box).
_codex/sketches.png is a preview drawn the way the desk draws them. Exit 3 = Codex usage limit (the default
envelope and pencil stay). Log: _codex/sketches.log.
"""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODEX = Path.home() / '.local/bin/codex'
OUT = ROOT / 'src/layers/archive/sketches.json'
PNG = ROOT / '_codex/sketches.png'
BOXES = ((280, 190), (280, 160), (280, 50))
TOKEN = re.compile(r'[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?')


def parse(d):
    """SVG path data -> list of polylines (absolute points). M L H V C S Q T Z, upper and lower case."""
    toks = TOKEN.findall(d)
    if re.sub(r'[\s,]', '', d) != ''.join(toks):
        raise ValueError('only M L H V C S Q T Z commands and numbers may be used')
    lines, cur, x, y, sx, sy, cmd, i, last_c = [], [], 0.0, 0.0, 0.0, 0.0, None, 0, None

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v

    def bez(pts, n=12):
        out = []
        for k in range(1, n + 1):
            t = k / n
            if len(pts) == 3:
                (a, b), (c, e), (f, g) = pts
                out.append(((1 - t) ** 2 * a + 2 * (1 - t) * t * c + t * t * f, (1 - t) ** 2 * b + 2 * (1 - t) * t * e + t * t * g))
            else:
                (a, b), (c, e), (f, g), (h, j) = pts
                out.append(((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * c + 3 * (1 - t) * t * t * f + t ** 3 * h,
                            (1 - t) ** 3 * b + 3 * (1 - t) ** 2 * t * e + 3 * (1 - t) * t * t * g + t ** 3 * j))
        return out

    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]
            i += 1
            if cmd in 'Zz':
                if cur:
                    cur.append((sx, sy))
                    lines.append(cur)
                cur, x, y = [(sx, sy)], sx, sy
                continue
        if cmd is None:
            raise ValueError('path must start with M')
        rel = cmd.islower()
        C = cmd.upper()
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if C == 'M':
            if len(cur) > 1:
                lines.append(cur)
            x, y = ox + num(), oy + num()
            sx, sy, cur = x, y, [(x, y)]
            cmd = 'l' if rel else 'L'
        elif C == 'L':
            x, y = ox + num(), oy + num()
            cur.append((x, y))
        elif C == 'H':
            x = ox + num()
            cur.append((x, y))
        elif C == 'V':
            y = (y if rel else 0.0) + num()
            cur.append((x, y))
        elif C in 'CS':
            if C == 'C':
                c1 = (ox + num(), oy + num())
            else:
                c1 = (2 * x - last_c[0], 2 * y - last_c[1]) if last_c else (x, y)
            c2 = (ox + num(), oy + num())
            e = (ox + num(), oy + num())
            cur += bez([(x, y), c1, c2, e])
            last_c, (x, y) = c2, e
            continue
        elif C in 'QT':
            c1 = (ox + num(), oy + num()) if C == 'Q' else ((2 * x - last_c[0], 2 * y - last_c[1]) if last_c else (x, y))
            e = (ox + num(), oy + num())
            cur += bez([(x, y), c1, e])
            last_c, (x, y) = c1, e
            continue
        last_c = None
    if len(cur) > 1:
        lines.append(cur)
    return lines


def check(data):
    errs = []
    dr = data.get('drawings')
    if not isinstance(dr, list) or len(dr) != 3:
        return ['"drawings" must be a list of 3']
    for k, (s, (w, h)) in enumerate(zip(dr, BOXES)):
        name = 'ABC'[k]
        try:
            pts = [p for line in parse(s.get('d', '')) for p in line]
        except (ValueError, IndexError) as e:
            errs.append(f'slot {name}: {e}')
            continue
        if not s.get('what'):
            errs.append(f'slot {name}: say what it is ("what")')
        if len(pts) < 8:
            errs.append(f'slot {name}: empty or too simple')
            continue
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        if min(xs) < -20 or min(ys) < -20 or max(xs) > w + 20 or max(ys) > h + 20:
            errs.append(f'slot {name}: drawn outside its {w}x{h} box (x {min(xs):.0f}..{max(xs):.0f}, '
                        f'y {min(ys):.0f}..{max(ys):.0f})')
        if len(s['d']) > 6000:
            errs.append(f'slot {name}: too detailed ({len(s["d"])} characters, keep under 6000)')
    for key in ('ink', 'inkReverse'):
        v = data.get(key)
        if not (isinstance(v, list) and len(v) == 2 and all(re.fullmatch(r'#[0-9a-fA-F]{6}', c or '') for c in v)):
            errs.append(f'"{key}" must be two #rrggbb colours')
    return errs


def preview(data, png=PNG):
    """The three drawings on the desk colour, at 2x, with their ink colours: how the desk draws them (faint), and
    a dark copy below so the drawing can be judged."""
    from PIL import Image, ImageDraw
    S = 2
    W, H = (sum(b[0] for b in BOXES) + 4 * 30) * S, (190 * 2 + 3 * 30 + 40) * S
    im = Image.new('RGB', (W, H), '#d9cdbf')
    dr = ImageDraw.Draw(im)
    x0 = 30
    for k, (s, (w, h)) in enumerate(zip(data['drawings'], BOXES)):
        for row, (col, wid) in enumerate((('#a59a8c', 2), ('#3a2e22', 3))):
            oy = 30 + row * (190 + 30)
            dr.rectangle([x0 * S, oy * S, (x0 + w) * S, (oy + h) * S], outline='#c9bcab')
            try:
                for line in parse(s.get('d', '')):
                    dr.line([((x0 + px) * S, (oy + py) * S) for px, py in line], fill=col, width=wid, joint='curve')
            except (ValueError, IndexError):
                pass
            dr.text((x0 * S, (oy + h + 4) * S), f"{'ABC'[k]}: {s.get('what', '')}"[:44], fill='#3a2e22')
        x0 += w + 30
    for k, c in enumerate(data.get('ink', []) + data.get('inkReverse', [])):
        try:
            dr.ellipse([(30 + k * 70) * S, (H / S - 36) * S, (30 + k * 70 + 50) * S, (H / S - 8) * S], fill=c)
        except ValueError:
            pass
    png.parent.mkdir(exist_ok=True)
    im.save(png)


def main():
    if '--preview' in sys.argv:
        data = json.loads(OUT.read_text(encoding='utf8'))
        errs = check(data)
        preview(data)
        print('\n'.join(errs) or 'ok', '·', PNG.relative_to(ROOT))
        sys.exit(1 if errs else 0)
    script = (ROOT / 'script.md').read_text(encoding='utf8', errors='replace')
    words = script.split()
    excerpt = ' '.join(words[:1800]) + (' [...] ' + ' '.join(words[-300:]) if len(words) > 2100 else ' '.join(words[1800:]))
    (ROOT / '_codex').mkdir(exist_ok=True)
    (ROOT / '_codex/sketches_script.txt').write_text(excerpt, encoding='utf8')
    prompt = f'''You are drawing three small pencil sketches for the margins of a documentary's "archive desk": a quiet
tan paper desk (#d9cdbf) where real photos, clippings and name slips are laid down. The sketches sit faintly in the
corners (16% opacity, brown pencil, two slightly offset passes), like a researcher's doodles beside their files. They
must belong to THIS video's story, so read the script in _codex/sketches_script.txt first.

Draw, as SVG path data:
- slot A, a box 280 wide x 190 high: the story's main place or building (a camp, a palace, a ship, a factory...).
- slot B, a box 280 x 160: an object from the story (a letter, a map fragment, a coin, a weapon, a machine...).
- slot C, a long thin box 280 x 50: a long thin object from the story (a pen, a rifle, a key, a train, a cigar...).
Draw plain line art the way a person sketches with a pencil: outlines and a few inner lines, slightly loose, no
shading hatches, no text or letters, no people's faces. Coordinates stay inside each box (0,0 = its top left). Use only
the path commands M L H V C S Q T Z (upper or lower case) and numbers. Keep each path under 6000 characters.
Also pick the two ink-splash colours for the desk corners ("ink") and two for the mirrored desk ("inkReverse"):
muted fountain-pen inks (#rrggbb) that suit the story's mood, readable as ink on tan paper.

Write the file {OUT.relative_to(ROOT)} exactly in this form:
{{"topic": "<the story in a few words>", "drawings": [{{"what": "<slot A thing>", "d": "<path>"}},
 {{"what": "<slot B thing>", "d": "<path>"}}, {{"what": "<slot C thing>", "d": "<path>"}}],
 "ink": ["#......", "#......"], "inkReverse": ["#......", "#......"]}}
Then run `{sys.executable} tools/sketches.py --preview`: it checks the file and draws _codex/sketches.png (each sketch
faint as on the desk, then dark below it). Open that png and look: does each read at a glance as the thing it is,
with clean proportions? Fix and run it again until it says ok and the drawings look right. Change no other file.'''
    keep = OUT.read_text(encoding='utf8')  # the default envelope + pencil, put back if GPT's file is unusable
    log = ROOT / '_codex/sketches.log'
    t0 = time.time()
    with log.open('w', encoding='utf8') as f:
        try:
            rc = subprocess.run([str(CODEX), 'exec', '-m', 'gpt-6.3-astra', '-c', 'model_reasoning_effort=high',
                                 '--dangerously-bypass-approvals-and-sandbox', '--skip-git-repo-check', '-C', str(ROOT), '-'],
                                input=prompt, text=True, stdout=f, stderr=subprocess.STDOUT, timeout=1800).returncode
        except subprocess.TimeoutExpired:
            rc = 124
    text = log.read_text(encoding='utf8', errors='replace')
    try:
        data = json.loads(OUT.read_text(encoding='utf8'))
        errs = check(data)
        if not errs:
            preview(data)
    except (OSError, ValueError) as e:
        errs = [str(e)]
    if errs:
        OUT.write_text(keep, encoding='utf8')
    print(f'sketches: codex exit {rc}, {(time.time() - t0) / 60:.0f} min, '
          + ('ok: ' + data.get('topic', '') + ' · ' + ', '.join(s['what'] for s in data['drawings']) if not errs
             else 'NOT ok: ' + '; '.join(errs)))
    if errs and re.search(r'usage limit|rate limit|quota', text, re.I):
        sys.exit(3)
    sys.exit(0 if not errs else 1)


if __name__ == '__main__':
    main()
