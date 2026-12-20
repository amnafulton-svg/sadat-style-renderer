"""This video's own style for its photo scenes, invented and built by Codex (gpt-6.3-astra) (producer 2026-12-16).

    python tools/lookstyle.py                       # the whole step: every photo scene of the finished cut
    python tools/lookstyle.py --list                # only show which scenes it would take
    python tools/lookstyle.py s3_a s4_b --note "s3_a: the name is cut off; s4_b: too empty"    # redo some scenes

Run it in the background when the cut is finished and before the Final check. First one run reads the script, invents
the style from something real in the story and builds the first 3 scenes; then up to 3 runs side by side carry it
through the rest, so no photo is left on the kit's walls. Film, full-screen photos, maps, documents, charts and number
scenes are never touched. The walls version of every part file is kept in _codex/look_walls/.
Exit 3 = Codex usage limit: the scenes it did not reach keep the kit's walls, nothing more to do.

Why: "i dont like the repetitive ... same frame same background same style over and over on all the videos". One theme
inside a video is fine, it must change from video to video (producer 2026-12-19, after the approved 3-minute test).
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
FIRST, BATCH, SIDE = 3, 8, 3  # scenes in the first run, in each later run, runs at once (all videos together)
NEXT_EFFORT = 'medium'  # the world is designed at high; carrying it on at medium spares the weekly allowance
STOP_AT = 92  # % of the weekly Codex allowance: do not start a style that cannot be finished
OTHER = re.compile(r'<(F|Film|FullPhoto|DocMap|DocCard|HeadlineCard|ChainBoard|Cutout|Chart|SpeechInsert)\b')
LIKED = Path(__file__).resolve().parent / 'look_liked'  # frames the producer approved (quality level, never the look)
SEED = ('  - a 1934 Treasury cash room: green enamel, brass wickets, oxblood leather, a counter balance, the vault\n'
        '  - a medicine showman\'s wagon and street: blue planks, oval portrait plaque, snake, giant pen, paper leaves\n'
        '  - the silver market as a 1970s pinball machine\n'
        '  - the Berlin blockade as a flat airline poster with painted clouds')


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


# The brief behind the 3-minute gold test the producer approved ("i like it", 2026-12-19). His words that shaped it:
# "the material it looks like a comic book", "the images should speaks louder than the text", "in one video its fine to
# follow same theme what should be different is from a video to abother video". Keep it short: long ban lists made GPT
# play safe.
WANT = '''WHAT HE WANTS. Look at the pictures in tools/look_liked/: they are from other videos and show the quality level he approved: a place that looks built by hand and filmed, real materials, one weighty action that tells the sentence without sound, the real photograph part of the place. Never reuse their look.
- One theme for the whole video, invented from its own story and new: no other video has had it. Make it wide enough to travel: its scenes play in several real places of that theme, indoors and outdoors, close on a desk or wide across a room, at different hours and in different light, so that the background, the main colour and the main material change as the story moves on. Lettering, craft and the way of moving hold it together. The last test was liked less because all 23 scenes stood in the same blue water.
- Real things at their real size, as a film crew would find them on location. Never a scale model, toy, miniature or diorama, and never an object put together from plain boxes and cylinders in clean colours: that is what made the last test look like a toy. Build the few objects of a scene richly: start from a scanned or finely made CC0 model (Poly Haven and others) wherever one exists, with its own wear, dirt, scratches, rounded edges and uneven roughness. What cannot be made convincing (whole ships, vehicles, cities, crowds, wide open water) stays in the real photographs; show instead a real thing from that place that can.
- Believable material: photographed PBR texture, thickness, worn edges, one soft directional light, real contact shadows, natural depth of field. Never a comic book: no outlines, flat vector fills, hatching, drawn rays, tinted photographs. Photographs of real period objects (Met, Smithsonian, Library of Congress, Commons; public domain or CC0), CC0 scans and Poly Haven / ambientCG textures are the best sources.
- Wood and metal give a computer picture away first ("some of the wood and metal still looks computer-made"; fixed and then approved 2026-12-20). What fixed it: wood grain at its true scale, running along every single piece, each board its own part of the scan, sawn ends and mitres where a joiner has them; metal and varnish reflecting a real photographed room or sky (HDRI), never an even sheen; soft dark contact where parts meet (baked in Blender Cycles for what stands still: ~/blender/current/blender); paint worn and rusted only at edges, bolts and where hands go, its colour a little dull; a different wood, metal, paint and light from one place of the story to the next. How it was coded: tools/look_liked/materials_notes.md and materials_stock.tsx.txt (borrow the technique, choose your own materials).
- Enough light to enjoy it: depth and shadow, but the place, the metal and the wood can be seen, also on a phone. A dim brown room with a blurred hall behind every picture gets tiring.
- The people and places are the subject. The real photograph is large, sharp, recognisable, and stays as it was taken: never redrawn, warped, recoloured or covered; no larger than its pixels bear. Cut people out only when the edge comes out clean; a whole photograph used as a physical thing is just as good. No object or word crosses a face.
- The picture tells the sentence: things happen on the spoken word that names them, with weight. Best liked so far: weights going onto a balance one after the other as two presidents are named, and certificates going under a counter lip whose tray comes back empty. A photograph merely standing on a holder with a nameplate is the weakest answer. Every object is there because the narrator's words put it there; a viewer should never ask why it is on screen.
- 3D where it earns its place, and sometimes a simple, flat, still, well-composed picture with one small telling movement. Let the sentence decide; no quota, no rotation.
- Nobody waits: the picture is there from the first frame of the scene, no empty holder or tray before it unless the emptiness is the point, and something is worth watching until the cut. The photograph stays for its whole sentence.
- Text only as a physical part of the set: the name of a person or place, or a date, once, clear of every edge and fold. Keep the facts of the present names, tags and dates exactly; drop descriptions nobody needs; add no fact of your own. Never words that repeat the narrator. Documents, certificates and cartoons are shown as they are.
- The viewers are older people who love serious history: deep, muted, natural colour, calm and readable, large lettering. Never a diamond or star beside words; no museum frames, dark grid wall, glows, grain, flashing, jitter or collage clutter. A serious story is never made jokey, and there is no gore.'''

RULES = '''RULES. Change only the `el` (and its import) of your scenes, with small edits, and keep their ids, times and `enter`. Film, full-screen photos, maps, documents and number scenes stay untouched. Export each scene's component by name (`export const Name`) from src/timeline/look/ and put its name in the `el` as a tag. Files go in public/look/ (under 80 MB for the whole video). Do not use the kit's PhotoPrint, tags or walls. Every photo or clip a scene shows now stays in that scene and in no other. Nothing important in the top right corner (x > 1430, y < 130), no source or credit on the picture. No AI-made images. Load three.js textures and models in a component inside the ThreeCanvas, never in the one that renders it (the render hangs otherwise). Animate from the frame number only (useScene and useCue in src/lib/scene.tsx give the scene frame and turn a narration second into a frame). Under 3 seconds a frame on a CPU-only machine. Render no video, install nothing, change nothing else.
Check with `npx tsc --noEmit` and `node tools/stills.mjs {stills} <narration seconds...>`, one call for many seconds, every 0.5-1 s through each scene; view them at full size next to the sentence being spoken and fix clumsy edges, things passing through each other, unreadable or cut names, odd light spots, dead stretches and anything that looks computer-made or cheap. Cutting people or objects out: tools/cutout.py (Python is ~/yt/.venv/bin/python).'''

INTRO = '''This folder is a documentary video made with Remotion (composition "Documentary", 25 fps, 1920x1080), its cut finished. Story: script.md. Scenes: src/timeline/parts/*.tsx (times in narration seconds; the `why` gives the sentence behind each). Spoken words with times: src/lib/words.json. Photos and clips: public/photos, public/footage (sizes in src/lib/media.json). The video's own number scenes: motion.md.
'''


def brief_first(ids, total):
    return f'''{INTRO}
The producer is replacing one kind of scene: the photo hung as a tilted print on a dark wall with little tags, the same in every video. This video has {total} of them:
{listing(photo_scenes())}

{WANT}

The last videos had these worlds; yours must look nothing like any of them:
{past_styles()}

{RULES.format(stills='_codex/stills')}

YOUR PART:
You go first; colleagues then build the other scenes side by side. Read the whole script. (1) Invent this video's world, from a thing, a place or a trade that is really in this story, rich enough for all {total} scenes, and write it in _codex/look_notes.md, about one page: first a title line naming the world, then the idea in two sentences, its places (each with its own materials, light and colour), lettering, how the camera moves, and for every scene one line with its picture and its action. (2) Put the shared pieces in src/timeline/look/set/ (light, environment, materials, camera, standing photograph, lettering) with short notes on use in its README.md. (3) Finish these scenes completely as the example, in different places of the theme: {', '.join(ids)}. Sources and licences of every file you added at the end of look_notes.md.'''


def brief_next(k, ids, done):
    return f'''{INTRO}
The producer is replacing one kind of scene: the photo hung as a tilted print on a dark wall with little tags, the same in every video. These are yours:
{listing(ids)}

{WANT}

{RULES.format(stills=f'_codex/stills_b{k}')}

YOUR PART:
The world is already designed: read _codex/look_notes.md and src/timeline/look/set/, and look at the finished scenes ({', '.join(done[:6])}; stills in _codex/stills). Build your scenes in it. Treat the lines in the notes as a starting point and improve on them freely. Other designers work in this folder at the same time: do not change set/ or anyone else's files, put your scenes in src/timeline/look/b{k}.tsx (more files: b{k}_*.tsx, public/look/b{k}_*), and edit the part files only with small patches. If a check fails in a file that is not yours, wait a minute and try again. Finish with _codex/look_notes_b{k}.md: one line per scene, and the source and licence of every file you added.'''


def brief_redo(ids, note):
    return f'''{INTRO}
The photo scenes of this video are built in its own world: read _codex/look_notes.md and src/timeline/look/set/, and look at the finished scenes (stills in _codex/). Work on these scenes again, in the same world:
{listing(ids)}

What is wrong or missing:
{note or 'they are still photo prints on a wall: build them in this world.'}

{WANT}

{RULES.format(stills='_codex/stills_redo')}

Add a line per scene to _codex/look_notes.md.'''


def listing(ids):
    B = blocks()
    return '\n'.join(f'- {i} ({B[i][0].relative_to(ROOT)}, {B[i][1]}-{B[i][2]})' for i in ids)


def codex(name, prompt, effort='high'):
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
            rc = subprocess.run([str(CODEX), 'exec', '-m', 'gpt-6.3-astra', '-c', f'model_reasoning_effort={effort}',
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
    ap.add_argument('--first', action='store_true', help='stop after the first 3 scenes (to show the style before the rest)')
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
    n = -(-len(rest) // BATCH)
    cut = [rest[len(rest) * k // n:len(rest) * (k + 1) // n] for k in range(n)]
    k0 = 1 + max([int(m.group(1)) for p in LOOK.glob('b*.tsx') if (m := re.match(r'b(\d+)', p.stem))], default=0)
    with ThreadPoolExecutor(SIDE) as ex:
        res = list(ex.map(lambda t: codex(f'look_b{t[0]}', brief_next(t[0], t[1], done), NEXT_EFFORT), enumerate(cut, k0)))
    finish(before, ids, 'limit' if any(limit for _, limit in res) else 'ok')


if __name__ == '__main__':
    main()
