# The archive look (this video's style)

Photos, names, dates and numbers are laid on a tan paper desk as real archive files: folders with tabs and clips,
cream slips with a blue strip behind the words, a pencil ring on the word that matters. Film, maps, documents and
your own motion scenes stay as the rest of this folder makes them. Let the picture lead: the print lands, then its
tab, then the stripe catches up with the words. Once a fact can be read, leave it still until the next fact needs
the space.

The paper, grain, folds and specks are the same in every archive video. The three faint margin sketches and the ink
splashes were drawn for this story by GPT (`src/layers/archive/sketches.json`, preview `_codex/sketches.png`):
leave them as they are.

Everything is imported from `src/layers/archive` (`import {Archive, Mount, Spread, Caption, StampInset, Mark} from
'../../layers/archive'`). Positions are 1920 x 1080; cue times are narration seconds.

## Components
- **`<Archive open|drop|exchange|reverse>`** is the desk; Mounts, Spreads and Captions go inside it. `open` drops the
  desk in from above over the last frame of the scene before (Main supplies that picture by itself). `drop` lets
  the whole desk fall away over its last 8 frames, showing the next scene from its top. `reverse` mirrors the margin
  art. For two desk scenes in a row set `exchange` on the second (same `reverse` as the first) and give its first
  Mount `from="still"`: the old prints move out upwards together as the new ones rise (33 frames).
- **`Mount`** = a photo in a folder: `src` (the file name in public/photos/, without the folder), `at`, centre `x,y`, size `w,h`, optional `focus`, folder
  `index | binder | record | double | punched | plain` (leave 10% or more for the sleeve). `lift="portrait" | "page" |
  "layered"` = a 30, 29 or 22 frame rise. `from` = side entry or a still start, `move` = a push or shift, `out` = its
  own exit upwards. Put `Mark` inside it (`at`, `left, top, w, h` on the image, optional `circle`, `frames`) to mark a detail.
- **`Spread`** = two prints: `layout="overlap"` (19-frame diagonal reveal) or `"columns"` (20-frame side arrival); `at`
  starts the split. Children travel with the second print; a Caption outside stays pinned to the desk.
- **`Caption`** = the slip: `text`, `at`, optional `out`, `x,y`, `anchor`, `size`, `minWidth`, `tone` = `brick` (names),
  `olive` (dates), `kraft` (things, titles over film), `slip`, `film` (ivory type straight on film). The words wipe on
  in about 14 frames (`revealFrames`). `printed` = a short date already set, `circle` = the kraft title with a pencil
  ring, `change={{at, text}}` = swap the words in the same slip, `count={{to: 40}}` = a number counting up. Leave out
  `out` to hold it to the cut. One to four words; it may sit over film too.
- **`StampInset`** = a small perforated photo with a name slip coming in from the left over film (`src`, `at`, `out`,
  `text`, `x,y`). Good for a person or thing named while the film keeps running.
- `DiagramPaper` / `DiagramPiece`: green paper for your own drawn explainer pieces (`x,y,at,out,from`).

## Picture layouts that work
| Layout | How |
|---|---|
| Punched record | one tall photo (~410x570 in 720p, x1.5 here), cream mat, burgundy back; name slip on the lower left corner |
| Binder portrait | green side tab, binder clip top right; a second slip (the date) on its own cue |
| Landscape or object | wide slate folder with stepped tabs, thin clip; title over the bottom right corner |
| Clipping | a real scan, the spoken line swept with a periwinkle bar and one word ringed red |
| Diagonal pair | Spread overlap: one print up right, the other low left over its corner |
| Unequal columns | Spread columns: a tall sleeve one side, a wide picture the other |
| Stamp over film | StampInset lower left with 70 px clear of the edge, its slip riding with it |

## Motion
- The desk never breathes, rocks or drifts: prints land and hold still. A push to a detail is the only camera move
  (ease in, fastest mid-way, dead stop), and the desk stays put around it.
- Slips start on their spoken word; names brick, dates olive, things kraft. Give each its own beat (a name, then the
  date ~1 s later), never all at once.
- Not every scene is a desk: cut to film for filmed moments, as the plan says. Use `open` when the desk comes after
  film and `drop` when film comes after the desk, so the desk always arrives or leaves as a sheet.
- In this video the archive desk replaces the walls, PhotoPrint, SideLine, name tags and HandNote for photos and
  names: do not mix the two looks.
