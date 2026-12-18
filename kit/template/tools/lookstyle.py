"""This video's own style for its photo scenes, invented and built by Codex (gpt-6.3-astra) (producer 2026-12-16).

    python tools/lookstyle.py                       # the whole step: every photo scene of the finished cut
    python tools/lookstyle.py --list                # only show which scenes it would take
    python tools/lookstyle.py s3_a s4_b --note "s3_a: the name is cut off; s4_b: too empty"    # redo some scenes

Run it in the background when the cut is finished and before the Final check. First one run reads the script, invents
the style from something real in the story and builds the first 8 scenes; then up to 3 runs side by side carry it
through the rest, so no photo is left on the kit's walls. Film, full-screen photos, maps, documents, charts and number
scenes are never touched. The walls version of every part file is kept in _codex/look_walls/.
Exit 3 = Codex usage limit: the scenes it did not reach keep the kit's walls, nothing more to do.

Why: "keep the same video making like usual but every video has its own style ... just for those scenes". A first
version that fixed positions and sizes was rejected ("kept same style just changed the layout"), so the brief gives
full freedom; the idea must come from something real in the story (silver market as a pinball machine: "why pinball?").
"""
import argparse
import fcntl
import json
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '_codex'
STATE = OUT / 'look_state.json'
PARTS = ROOT / 'src/timeline/parts'
LOOK = ROOT / 'src/timeline/look'
CODEX = Path.home() / '.local/bin/codex'
FIRST, BATCH, SIDE = 8, 14, 3  # scenes in the first run, in each later run, runs at once (all videos together)
STOP_AT = 92  # % of the weekly Codex allowance: do not start a style that cannot be finished
OTHER = re.compile(r'<(F|Film|FullPhoto|DocMap|DocCard|HeadlineCard|ChainBoard|Cutout|Chart|SpeechInsert)\b')
SEED = ('  - the silver market as a 1970s pinball machine\n'
        '  - grave robbing as a printing press pulled by a red rope on a windlass (cream, black, vermilion)\n'
        '  - the Berlin blockade as a bright airline poster with painted clouds and route bands (blue, orange)')


def part_files(root=ROOT):
    files = [root / 'src/timeline/video.tsx']
    files += sorted((root / 'src/timeline/parts').glob('*.tsx'), key=lambda p: int(re.sub(r'\D', '', p.stem) or 0))
    return [f for f in files if f.exists()]


def blocks(root=ROOT):
    """{id: (file, from, to, text)} of every scene, in the order of the cut"""
    out = {}
    for f in part_files(root):
        for b in re.split(r"(?=\{id: ')", f.read_text(encoding='utf8'))[1:]:
            m = re.match(r"\{id: '([\w-]+)', from: (-?[\d.]+), to: ([\d.]+|END)", b)
            if m:
                out[m.group(1)] = (f, float(m.group(2)), m.group(3), b)
    return dict(sorted(out.items(), key=lambda kv: kv[1][1]))


def photo_scenes(root=ROOT):
    """ids of the scenes that are photo prints on a wall and nothing else"""
    mot = {m.group(1) for p in (root / 'src/timeline/motion').rglob('*.tsx')
           for m in re.finditer(r'export\s+(?:const|function)\s+([A-Z]\w*)', p.read_text(encoding='utf8'))}
    own = re.compile(r'<(?:' + '|'.join(sorted(mot)) + r')\b') if mot else None
    return [sid for sid, (_, _, _, b) in blocks(root).items()
            if '<PhotoPrint' in b and not OTHER.search(b) and 'outro' not in sid and not (own and own.search(b))]


def allowance():
    """% of the Codex allowance used, from the newest session log; None if unknown or already reset"""
    for f in sorted((Path.home() / '.codex/sessions').glob('20*/*/*/*.jsonl'), reverse=True)[:5]:
        for ln in reversed(f.read_text(encoding='utf8', errors='replace').splitlines()):
            if '"rate_limits"' not in ln:
                continue
            try:
                rl = json.loads(ln)['payload']['rate_limits'] or {}
            except (ValueError, KeyError, TypeError):
                continue
            used = [w['used_percent'] for w in (rl.get('primary'), rl.get('secondary'))
                    if w and (w.get('resets_at') or 0) > time.time()]
            return max(used) if used else None
    return None


def past_styles():
    """the idea of the last videos' styles, so none comes back"""
    notes = sorted((p for p in ROOT.parent.glob('*/_codex/look_notes.md') if p.parent.parent != ROOT),
                   key=lambda p: p.stat().st_mtime, reverse=True)[:14]
    out = []
    for p in notes:
        ls = [x.strip('# ').strip() for x in p.read_text(encoding='utf8', errors='replace').splitlines() if x.strip()]
        out.append(f'  - {" / ".join(ls[:2])[:420]}')
    return '\n'.join(out + [SEED])


# producer 2026-12-16 on the Berlin test (flat bright blue and orange, cartoon clouds)
AUDIENCE = '''The viewers are older adults who love serious history. The last attempt had flat bright blue and orange with cartoon clouds, and the producer said: "the colors looks childish, my audience is for old people". So the colours are grown-up: deep, muted and few, taken from real things of the time and place, with the weight and quiet of a fine history book or a museum, and black-and-white photos sit naturally in them. Nothing that looks like a children's book, a cartoon, an app or an advert: no bright primaries, no candy colours, no flat cartoon drawing. Grown-up is not dull: keep contrast, depth and light, and do not fall back on sepia, beige parchment or gold on black. Lettering is large, calm and easy to read for older eyes.'''

HOUSE = '''{audience}

He spots "AI slop" at once and hates it: a small diamond or star beside a date or words (never, ever), thin rules with dots or diamonds, small letter-spaced capitals above a title, name / role / note stacks, gold on black, pills, glass cards, glows, gradient fades, rubber stamps, fake-vintage clutter, random props, meaningless lettering, shadows or outlines on text, grain or dust over everything, the usual font pairs.

Rules of the house: change only the `el` (and its import) of your scenes, with small edits, and keep their ids, times and `enter`. Export each scene's component by name from src/timeline/look/ (`export const Name`) and put its name in the `el` as a tag. Files go in public/look/ (under 40 MB for the whole video). Animate only from the frame number (useScene and useCue in src/lib/scene.tsx give the scene frame and turn a narration second into a frame). No source or credit on the picture; the top right corner (x > 1430, y < 130) belongs to a source note. Do not use the kit's PhotoPrint, tags or walls. Every photo or clip a scene shows now stays in that scene and in no other; the facts, names and dates come from its labels and the script, never invented. The real photos stay real and recognisable: never alter, redraw or invent a person or a document. Faces are never covered, by words or anything else. Do not blow a small or damaged photo up until it turns soft. Everything that must be read is readable on a phone. Change nothing else and install nothing.

Check it like a film: `npx tsc --noEmit`, stills with `node tools/stills.mjs {stills} <narration seconds...>`, at least four moments per scene, and frame strips of the movement. Look at them at full size next to the sentence being spoken. Be honest about what looks cheap, empty, confusing or computer-made, and redo it.'''

INTRO = '''This folder is a documentary video made with Remotion (composition "Documentary", 25 fps, 1920x1080), its cut finished. The script is script.md, the scenes are in src/timeline/parts/*.tsx (times in narration seconds), the spoken words with their times in src/lib/words.json, the photos and clips in public/photos and public/footage (src/lib/media.json has their sizes).
'''

IMAGES = '''If you can generate images, you may, for places, objects, materials and illustration (no real people, no fake photographs or documents, no writing). Free CC0 models and textures (Poly Haven, ambientCG), three.js (@remotion/three) and any Google Font (@remotion/google-fonts) are fine too. tools/cutout.py cuts people and objects out of photos (run Python as ~/yt/.venv/bin/python).'''


def brief_first(ids, total):
    return f'''{INTRO}
You are the art director. Redesign these scenes from an empty frame:
{listing(ids)}

They are the first of the video's {total} photo scenes. The others follow in the same style afterwards, made by other designers from your components and notes, so the idea has to be rich enough for all of them: read the whole script first.

Today each of them is the same thing: tilted photo prints on a wall with little tags. The producer is tired of it. An earlier attempt only swapped the wall, the photo frame and the tag style and kept the arrangement, and he rejected it: "it kept the same style, just changed the background and the image frame". So don't decorate the old layout. Forget it. Take only the real photos and clips of the scene, the words being spoken and the facts in the labels, and invent how this video shows pictures.

You decide everything: composition, scale, cropping, cut-outs, depth, colour, material, drawing, lettering, how pictures and words arrive, how the eye travels, how one idea turns into the next. Words can be huge, tiny, part of the place, or absent when the picture says it. One picture may fill the frame while another lives inside it. 2D, 3D, paper, print, light, physical objects, illustration: whatever this story asks for.

What he is after:
- A style that could only belong to this video: its place, its years, its people, its trade. Not a generic documentary look, and not the first idea any designer would have (cork boards, desks with clipped photos, detective walls and folders of papers are used up).
- One strong visual idea that holds the video together, with each scene composed differently because its sentence is different. If two scenes could swap their contents, one of them is not designed yet.
- He once loved the graphics of a TV show because each moment felt made by hand by people with taste and humour, pictures and words and movement all doing one thing. That feeling is the aim; do not imitate a particular show.
- Motion is part of the design: things happen on the spoken word that names them, with weight and intention, and something worth watching goes on until the cut. No jitter, no flicker, no endless floating.

Before building, write down three quite different ideas in _codex/ideas.md, and build the one that comes from something real in this story (a thing, a place, a trade, a way of making pictures that is in the script or belonged to it) and fits its mood. Be as bold as you like, but a serious story is never made jokey, no theme is borrowed from elsewhere, and there is no gore. The last videos had these styles; yours must look nothing like any of them:
{past_styles()}

{IMAGES}

{HOUSE.format(audience=AUDIENCE, stills='_codex/stills')}

Finish with _codex/look_notes.md: first a title line naming the idea, then the idea in two sentences, then what the next designers need to carry it on (the components and how to use them, colours, typefaces, how pictures arrive, what never to do), one line per scene, and the source and licence of every file you added.'''


def brief_next(k, ids, done):
    return f'''{INTRO}
This video has its own style for its photo scenes, made by the art director. Read _codex/look_notes.md, the components in src/timeline/look/ and look at the finished scenes full size (_codex/stills/; render more with tools/stills.mjs). Carry the same idea through these scenes, which are still tilted photo prints on a wall with little tags:
{listing(ids)}

It must feel like one film by one hand: the same idea, materials, colours, lettering and way of moving. But it is not a template: forget the old layout, take the real photos and clips of the scene, the words being spoken and the facts in the labels, and compose each scene for its own sentence, as strong as the art director's best. If two scenes could swap their contents, one of them is not designed yet. The scenes already made are {', '.join(done)}; do not repeat one of their compositions.

Things happen on the spoken word that names them, with weight and intention, and something worth watching goes on until the cut. No jitter, no flicker, no endless floating. A serious story is never made jokey, and there is no gore.

{IMAGES}

{HOUSE.format(audience=AUDIENCE, stills=f'_codex/stills_b{k}')}

Other designers work in this folder at the same time on other scenes. Put your scenes in src/timeline/look/b{k}.tsx (more files: b{k}_*.tsx, public/look/b{k}_*), use the shared components but do not change them or anyone else's files, and edit the part files only with small patches. If a check fails in a file that is not yours, wait a minute and try again.

Finish with _codex/look_notes_b{k}.md: one line per scene, and the source and licence of every file you added.'''


def brief_redo(ids, note):
    return f'''{INTRO}
This video has its own style for its photo scenes: read _codex/look_notes.md, the components in src/timeline/look/ and look at the finished scenes (tools/stills.mjs). Work on these scenes again, in the same style:
{listing(ids)}

What is wrong or missing:
{note or 'they are still photo prints on a wall: design them in this style, each composed for its own sentence.'}

{IMAGES}

{HOUSE.format(audience=AUDIENCE, stills='_codex/stills_redo')}

Add a line per scene to _codex/look_notes.md.'''


def listing(ids):
    B = blocks()
    return '\n'.join(f'- {i} ({B[i][0].relative_to(ROOT)}, {B[i][1]}-{B[i][2]})' for i in ids)


def codex(name, prompt):
    """one Codex run; (exit code, usage limit hit). At most SIDE at once on this machine, all videos together"""
    slots = Path.home() / '.cache/lookstyle'
    slots.mkdir(parents=True, exist_ok=True)
    while True:
        for n in range(SIDE):
            lk = open(slots / f'slot{n}', 'w')
            try:
                fcntl.flock(lk, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                lk.close()
        else:
            time.sleep(20)
            continue
        break
    (OUT / f'{name}.md').write_text(prompt, encoding='utf8')
    log, t0 = OUT / f'{name}.log', time.time()
    with lk, open(log, 'w') as f:
        try:
            rc = subprocess.run([str(CODEX), 'exec', '-m', 'gpt-6.3-astra', '-c', 'model_reasoning_effort=high',
                                 '--dangerously-bypass-approvals-and-sandbox', '--skip-git-repo-check', '-C', str(ROOT), '-'],
                                input=prompt, text=True, stdout=f, stderr=subprocess.STDOUT, timeout=75 * 60).returncode
        except subprocess.TimeoutExpired:
            rc = 124
    tail = log.read_text(encoding='utf8', errors='replace')[-3000:]
    limit = rc != 0 and bool(re.search(r'usage limit|rate limit|quota', tail, re.I))
    print(f'{name}: exit {rc}, {(time.time() - t0) / 60:.0f} min{", USAGE LIMIT" if limit else ""}', flush=True)
    return rc, limit


def tsc():
    r = subprocess.run(['npx', 'tsc', '--noEmit'], cwd=ROOT, capture_output=True, text=True)
    return (r.stdout + r.stderr).strip() if r.returncode else ''


def finish(before, asked, result):
    """put back what may not change, write the state validate.py reads, print what is left"""
    now = blocks()
    head = lambda b: re.match(r"\{id: '[\w-]+', from: [^,]+, to: [^,]+, enter: '\w+'", b)
    bad = [i for i, (_, _, _, b) in before.items() if i not in now
           or (head(b) and head(now[i][3]) and head(b).group() != head(now[i][3]).group())]
    if bad:
        print('CHECK: times or transition changed in', ', '.join(bad), '(compare with _codex/look_walls/)')
    other = [i for i, (_, _, _, b) in before.items() if i in now and i not in asked and now[i][3].strip() != b.strip()]
    if other:
        print('CHECK: scenes it was not given changed:', ', '.join(other), '(compare with _codex/look_walls/)')
    left = photo_scenes()
    err = tsc()
    if err:
        print('tsc errors, fix them:\n' + err[:1500])
    STATE.write_text(json.dumps({'result': result, 'walls': left if result == 'limit' else [], 'time': time.time()}))
    made = [i for i in asked if i not in left]
    print(f'{len(made)} scenes in this video\'s own style' + (f', {len(left)} still on the walls: {", ".join(left)}' if left else ''))
    if result == 'limit':
        print('Codex usage limit: the scenes above keep the walls. Go on with the Final check.')
        sys.exit(3)
    print('Now look at stills of every scene yourself (tools/board.py --every 2.5). Fix small things by hand, or send '
          'scenes back: lookstyle.py <ids> --note "what is wrong".')
    sys.exit(1 if err or bad or left else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--note', default='')
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--first', action='store_true', help='stop after the first 8 scenes (to show the style before the rest)')
    a = ap.parse_args()
    ids = photo_scenes()
    if a.list:
        print(len(ids), 'photo scenes:', ' '.join(ids))
        return
    OUT.mkdir(exist_ok=True)
    LOOK.mkdir(parents=True, exist_ok=True)
    (ROOT / 'public/look').mkdir(parents=True, exist_ok=True)
    lock = open(OUT / '.look_lock', 'w')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit('lookstyle.py already runs for this video: wait for it')
    before = blocks()
    notes = OUT / 'look_notes.md'
    unknown = [i for i in a.ids if i not in before]
    if unknown:
        sys.exit(f'no such scene: {", ".join(unknown)}')
    if not a.ids and not ids:
        STATE.write_text(json.dumps({'result': 'ok', 'walls': [], 'time': time.time()}))
        print('no photo scenes left to style')
        return
    used = allowance()
    if used is not None and used >= STOP_AT:
        print(f'Codex has used {used:.0f} % of its allowance')
        finish(before, a.ids or ids, 'limit')
    if a.ids and notes.exists():
        _, limit = codex('look_redo', brief_redo(a.ids, a.note))
        finish(before, a.ids, 'limit' if limit else 'ok')
    walls = OUT / 'look_walls'
    if not walls.exists():  # the walls version, to compare with or go back to
        walls.mkdir()
        for f in part_files():
            shutil.copy2(f, walls / f.name)
    if not notes.exists():
        rc, limit = codex('look_first', brief_first(ids[:FIRST], len(ids)))
        if rc or not notes.exists():
            for f in part_files():  # no style: the cut goes back to the walls exactly as it was
                if (walls / f.name).exists():
                    shutil.copy2(walls / f.name, f)
            shutil.rmtree(LOOK, ignore_errors=True)
            notes.unlink(missing_ok=True)
            shutil.rmtree(walls)
            if limit:
                finish(before, ids, 'limit')
            sys.exit('the first run failed (_codex/look_first.log), the walls are back: run lookstyle.py again')
    if a.first:
        print('first scenes ready: run lookstyle.py again for the rest')
        return
    rest = photo_scenes()
    done = [i for i in ids if i not in rest] or ['(see the notes)']
    n = max(1, round(len(rest) / BATCH)) if rest else 0
    cut = [rest[len(rest) * k // n:len(rest) * (k + 1) // n] for k in range(n)]
    k0 = 1 + max([int(m.group(1)) for p in LOOK.glob('b*.tsx') if (m := re.match(r'b(\d+)', p.stem))], default=0)
    with ThreadPoolExecutor(SIDE) as ex:
        res = list(ex.map(lambda t: codex(f'look_b{t[0]}', brief_next(t[0], t[1], done)), enumerate(cut, k0)))
    finish(before, ids, 'limit' if any(limit for _, limit in res) else 'ok')


if __name__ == '__main__':
    main()
