"""Text on faces: no tag, tape, red bar or date sits on a person's face (producer 2026-12-02, Ireland West Germany:
"why the text is on there faces?" - the tape lay across Adenauer's face).

For every LabelTape / BlackTag / Highlight / DateTag the check renders the frame while it is on screen (and, when the
label comes later than the cut, a frame before it, so a face the label hides is still found), finds the faces with
OpenCV's YuNet model (the one tools/fixarrow.py uses), and for a FullPhoto also looks for faces on the photo file
itself, placed as the screen shows it. A label box covering >= 10 % of a head is an ERROR on photos and a WARN on
film (people move). Faces per frame are cached in _cache/faces.json by the scene's source, so only changed scenes
render again.

    run by tools/validate.py (skip with --no-faces)
"""
import hashlib
import json
import pathlib
import re
import shutil
import subprocess

W, H = 1920, 1080
COVER = 0.10  # share of a head a label may cover
_LBL = re.compile(r'<(LabelTape|BlackTag|Highlight)\b((?:[^>"\']|"[^"]*"|\'[^\']*\')*?)/?>', re.S)
_DATE = re.compile(r'<DateTag\b((?:[^>"\']|"[^"]*"|\'[^\']*\')*?)/?>', re.S)
_FULL = re.compile(r'<FullPhoto\b((?:[^>"\']|"[^"]*"|\'[^\']*\')*?)/?>', re.S)
MODEL = pathlib.Path.home() / '.cache/fixarrow/yunet.onnx'


def _num(a, k):
    m = re.search(rf'\b{k}=\{{\s*(-?[\d.]+)\s*\}}', a)
    return float(m.group(1)) if m else None


def _str(a, k):
    m = re.search(rf'\b{k}=(?:"([^"]*)"|\{{\s*[\'"]([^\'"]*)[\'"]\s*\}})', a)
    return (m.group(1) if m.group(1) is not None else m.group(2)) if m else None


def _det():
    import cv2
    if not MODEL.exists():
        import urllib.request
        MODEL.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve('https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/'
                                   'face_detection_yunet_2023mar.onnx', MODEL)
    return cv2, cv2.FaceDetectorYN.create(str(MODEL), '', (W, H), 0.75, 0.3, 50)


def _faces(cv2, det, img):
    h, w = img.shape[:2]
    det.setInputSize((w, h))
    _, r = det.detect(img)
    return [[float(v) for v in f[:4]] for f in (r if r is not None else []) if f[2] >= 0.025 * w]


def _head(f):
    x, y, w, h = f
    return (x - w * 0.08, y - h * 0.15, x + w * 1.08, y + h * 1.04)


def _over(p, q):
    return max(0, min(p[2], q[2]) - max(p[0], q[0])) * max(0, min(p[3], q[3]) - max(p[1], q[1]))


def _photo_faces(cv2, det, root, src, attrs, cache):
    """faces of a FullPhoto's file, in screen pixels (object-fit cover at the scene's start zoom)"""
    f = root / 'public/photos' / src
    key = f'photo|{src}|{f.stat().st_mtime if f.exists() else 0}'
    if key not in cache:
        img = cv2.imread(str(f))
        cache[key] = {'size': [img.shape[1], img.shape[0]], 'faces': _faces(cv2, det, img)} if img is not None else None
    d = cache[key]
    if not d:
        return []
    iw, ih = d['size']
    k = max(W / iw, H / ih)
    fx, fy = (_num(attrs, 'focusX') or 50) / 100, (_num(attrs, 'focusY') or 50) / 100
    ox, oy = (W - iw * k) * fx, (H - ih * k) * fy
    return [[ox + x * k, oy + y * k, w * k, h * k] for x, y, w, h in d['faces']]


def check(root, scenes, label_box):
    """[(level, message)] for labels on faces; label_box(kind, attrs) -> (text, cx, cy, w, h) | None (validate's)"""
    root = pathlib.Path(root)
    try:
        cv2, det = _det()
    except Exception as ex:  # noqa: BLE001
        return [('WARN', f'face check skipped ({ex}): run validate with ~/yt/.venv/bin/python (OpenCV)')]
    cf = root / '_cache/faces.json'
    try:
        cache = json.loads(cf.read_text())
    except Exception:  # noqa: BLE001
        cache = {}
    jobs = []  # (sid, kind, text, box, times, photo?, block)
    for sid, fr, to, en, b in scenes:
        if 'outro' in sid:
            continue
        labs = []
        for m in _LBL.finditer(b):
            bx = label_box(m.group(1), m.group(2))
            if bx:
                t, cx, cy, w, h = bx
                labs.append((m.group(1), t, (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), m.group(2)))
        for m in _DATE.finditer(b):
            t, sz = _str(m.group(1), 'text') or '', _num(m.group(1), 'size') or 46
            w = len(t) * sz * 0.62 + 56
            x0 = W - 64 - w if _str(m.group(1), 'corner') == 'right' else 64
            y0 = 150 if _str(m.group(1), 'corner') == 'right' else 56
            labs.append(('DateTag', t, (x0, y0, x0 + w, y0 + sz * 1.25 + 28), m.group(1)))
        photo = bool(re.search(r'<(FullPhoto|PhotoPrint)\b', b))
        for kind, text, box, la in labs:
            at = _num(la, 'at')
            at = fr if at is None else at
            un = min(to, _num(la, 'until') or _num(la, 'out') or to)
            times = [round(min(max(at + 0.7, fr + 0.05), un - 0.05), 2)]
            if at - fr >= 0.5:
                times.append(round(fr + 0.3, 2))  # before the label comes: the face it would hide is still clear
            jobs.append((sid, kind, text, box, times, photo, b))
    if not jobs:
        return []

    def k(t, b):
        return f'{t:.2f}|{hashlib.sha1(b.encode()).hexdigest()[:12]}'

    need = sorted({t for j in jobs for t in j[4] if k(t, j[6]) not in cache})
    if need:
        tmp = root / 'out/_faces'
        shutil.rmtree(tmp, ignore_errors=True)
        r = subprocess.run(['node', 'tools/stills.mjs', str(tmp), *[f'{t:.2f}' for t in need]], cwd=root,
                           capture_output=True, text=True)
        if r.returncode:
            return [('WARN', f'face check: stills failed ({r.stderr.strip()[-300:]})')]
        for j in jobs:
            for t in j[4]:
                if k(t, j[6]) in cache:
                    continue
                img = cv2.imread(str(tmp / ('t' + f'{t:.2f}'.rjust(7, '0') + '.jpg')))
                if img is not None:
                    cache[k(t, j[6])] = _faces(cv2, det, img)
        shutil.rmtree(tmp, ignore_errors=True)
    out, done = [], set()
    for sid, kind, text, box, times, photo, b in jobs:
        fs = [f for t in times for f in cache.get(k(t, b), [])]
        for m in _FULL.finditer(b):
            src = _str(m.group(1), 'src')
            if src:
                fs += _photo_faces(cv2, det, root, src, m.group(1), cache)
        worst = max((_over(box, _head(f)) / max(1.0, (_head(f)[2] - _head(f)[0]) * (_head(f)[3] - _head(f)[1]))
                     for f in fs), default=0)
        if worst >= COVER and (sid, text) not in done:
            done.add((sid, text))
            where = 'top' if box[1] < 300 else 'bottom' if box[3] > 780 else 'middle'
            out.append(('ERROR' if photo else 'WARN',
                        f'{sid}: {kind} "{text}" lies on a face ({worst:.0%} of a head, {where} of the frame): move it to '
                        f'clear background (another corner or the bottom band) or make it the print\'s tag='))
    cf.parent.mkdir(exist_ok=True)
    cf.write_text(json.dumps(cache))
    return out

