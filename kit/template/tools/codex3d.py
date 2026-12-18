"""Have Codex (gpt-6.3-astra) build this video's 3D number scenes (producer 2026-12-14).

    python tools/codex3d.py high   _codex/<name>.md    # scenery: sky, sea, land, a camp, a city
    python tools/codex3d.py medium _codex/<name>.md    # objects: a suitcase, figures on a table, a globe

The brief lists only WHAT each scene is (id, part file, from/to seconds, the spoken words and figures), never how it
should look: Codex designs it (the producer liked its own ideas on the POW video). Its files go to
src/timeline/motion/cx_<name>/; it wires each scene's `el` in its part file and adds to motion.md. One job per
video at a time (a lock), log in _codex/<name>.log. Exit 3 = Codex usage limit: build the scenes yourself.
Effort test 2026-12-14: medium ~17k tokens an object scene and looks nearly as good as high; on a sea/sky scene
medium gave a blurry stretched sky and a cold flat sea, high a film-like one.
"""
import fcntl
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODEX = Path.home() / '.local/bin/codex'
if len(sys.argv) != 3 or sys.argv[1] not in ('high', 'medium'):
    sys.exit(__doc__)
effort, brief = sys.argv[1], (ROOT / sys.argv[2]).resolve()
if not brief.is_file():
    sys.exit(f'brief not found: {brief}')
name = re.sub(r'[^a-z0-9_]+', '_', brief.stem.lower()).strip('_') or 'job'
out = ROOT / '_codex'
out.mkdir(exist_ok=True)
log = out / f'{name}.log'

past = ''
cm = ROOT / 'CLAUDE.md'
if cm.exists():
    m = re.search(r'never repeat one or its look:\n(.*?)(?:\n\n|\Z)', cm.read_text(encoding='utf8'), re.S)
    past = m.group(1).strip() if m else ''

prompt = f'''This folder is a documentary video made with Remotion (composition "Documentary", 25 fps, 1920x1080, entry
src/index.ts). The scenes are listed in src/timeline/parts/*.tsx as {{id, from, to, enter, why, el}} with from/to in
narration seconds; word timings are in src/lib/words.json.

Make the number scenes below as 3D scenes with three.js (@remotion/three ThreeCanvas, three and @react-three/fiber are
installed; animate only with useCurrentFrame). How each scene looks and moves is your choice: be creative. The figures
must be correct, readable, the right way round, inside the frame, and land on their spoken words. The 3D should look
like real filmed objects and places: you may download free CC0 models, textures and HDRIs (Poly Haven, ambientCG) into
public/3d/ (keep it small, 1K-2K maps). No grain, noise, dust or film overlay over these scenes.
Never put a small diamond, star, dot or other ornament before, after or between words, dates or lines of type, drawn or
typed: the producer calls it AI slop and never wants to see it. A date stands alone.

Put your files in src/timeline/motion/cx_{name}/ and set each listed scene's `el` in its part file. Change nothing
else and install no packages. If motion.md is empty or missing, write a first line naming the idea of this video's
number scenes and a "- **Figures:** ..." line saying how figures are written; then add one line per scene.
Past videos used these ideas; don't repeat them:
{past or "(none)"}

Check your work: `npx tsc --noEmit`, and look at stills, e.g. `node tools/stills.mjs _codex/stills_{name} 12.5 14`
(narration seconds; renders _codex/stills_{name}/*.jpg). Look at the start, middle and end of every scene and fix what
is wrong. Finish with a short note in _codex/{name}_notes.md: what each scene shows and each downloaded asset (name,
site, licence).

The scenes:
{brief.read_text(encoding='utf8')}
'''


def snapshot():
    keep = (ROOT / 'src/timeline/parts', ROOT / 'src/timeline/motion')
    return {p: p.stat().st_mtime for p in (ROOT / 'src').rglob('*')
            if p.is_file() and not any(k in p.parents for k in keep)}


with open(out / '.lock', 'w') as lk:
    try:
        fcntl.flock(lk, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print('another codex3d job runs for this video: waiting for it')
        fcntl.flock(lk, fcntl.LOCK_EX)
    before, t0 = snapshot(), time.time()
    with open(log, 'w') as f:
        rc = subprocess.run([str(CODEX), 'exec', '-m', 'gpt-6.3-astra', '-c', f'model_reasoning_effort={effort}',
                             '--dangerously-bypass-approvals-and-sandbox', '--skip-git-repo-check', '-C', str(ROOT), '-'],
                            input=prompt, text=True, stdout=f, stderr=subprocess.STDOUT).returncode
    after = snapshot()

txt = log.read_text(encoding='utf8', errors='replace')
tok = re.findall(r'tokens used\s*\n\s*([\d,]+)', txt)
print(f'codex {effort} "{name}": exit {rc}, {(time.time() - t0) / 60:.0f} min, tokens {tok[-1] if tok else "?"}, log {log.relative_to(ROOT)}')
other = sorted(str(p.relative_to(ROOT)) for p in set(before) | set(after) if before.get(p) != after.get(p))
if other:
    print('WARN changed outside parts/ and motion/:', ', '.join(other[:12]))
if re.search(r'usage limit|rate limit|quota', txt[-4000:], re.I):
    print('Codex hit its usage limit: build the unfinished scenes yourself (EDITING_RULES step 5).')
    sys.exit(3)
notes = out / f'{name}_notes.md'
print(notes.read_text(encoding='utf8') if notes.exists() else 'no notes written: read the end of the log')
print('Now look at stills of every scene (start, middle, end) yourself and fix or rerun what is wrong.')
sys.exit(rc)
