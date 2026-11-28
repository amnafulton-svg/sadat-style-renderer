"""Chart design per video, in turn: video 1 gets A (editorial), video 2 B (graph paper), video 3 C (bold), then A
again (producer 2026-11-19). The counter is <dest>/.chart_look_next, so every new video in one folder takes the next
design; new_chat.py and new_video.py call assign() right after copying the template. --chart-look forces one."""
from __future__ import annotations
import json
from pathlib import Path

LOOKS = 'ABC'


def assign(proj: Path, dest: Path, force: str | None = None) -> str:
    state = Path(dest) / '.chart_look_next'
    if force:
        look = force.upper()
    else:
        try:
            look = state.read_text().strip().upper()
        except OSError:
            look = 'A'
        if look not in LOOKS:
            look = 'A'
        state.write_text(LOOKS[(LOOKS.index(look) + 1) % len(LOOKS)] + '\n')
    (Path(proj) / 'src/lib/chartlook.json').write_text(json.dumps({'look': look}) + '\n', encoding='utf8')
    return look


CUT_LAYOUTS = ('row', 'scale', 'ladder')


def assign_cut(proj: Path, dest: Path) -> str:
    """Cut-out stage (layers/Cutout.tsx) layout per video, in turn: row (people side by side, the newcomer walks in),
    scale (objects weighed on a Balance), ladder (things ranked on Rungs). The editor starts from this one or invents a
    new arrangement from the parts, never the last video's (counter <dest>/.cutout_layout_next)."""
    state = Path(dest) / '.cutout_layout_next'
    try:
        lay = state.read_text().strip()
    except OSError:
        lay = 'row'
    if lay not in CUT_LAYOUTS:
        lay = 'row'
    i = CUT_LAYOUTS.index(lay)
    state.write_text(CUT_LAYOUTS[(i + 1) % 3] + '\n')
    (Path(proj) / 'src/lib/cutlayout.json').write_text(
        json.dumps({'layout': lay, 'last': CUT_LAYOUTS[(i - 1) % 3]}) + '\n', encoding='utf8')
    return lay
