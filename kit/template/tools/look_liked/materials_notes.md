# Material pass for Documentary

Only c_plan, p_moller, w_state and p_mybunker opt into the new rig. Camera paths, shot lengths, cue calculations, captions, print sizes and photograph sources are unchanged. The two cuts in b2.tsx use their own components. The route clock still uses the original Dial.

## What changed

- **c_plan** has an ochre enamel housing with steel washers, chamfered hex heads and slotted screws. A mask measured from each edge controls the transition from intact paint to oxidized and freshly exposed metal. Each letter drum samples a different part of the dark enamel finish.
- **p_moller** uses rosewood with the figure running up the window stiles and across the head, blind rail, stepped portrait base and sill boards. Mitred ends on the head and trim keep edge-on faces from drawing through the portrait. The hanging pull is now turned nickel.
- **w_state** uses separate American walnut boards and rolled brass channels with fasteners. The latch, ridges and their contact shadow move together.
- **p_mybunker** has a galvanized backplate, amber paint and a stepped bronze bezel with nickel trim. The domed cover reflects the room. The dial has concentric tool marks and radial anisotropy. A soft projection of the needle follows the same angle as the original hand.

The key has distance falloff and filtered variance shadows. The sky fill and half-float environment supply indirect illumination and view-dependent reflections. ACES highlight compression applies to lit materials. Photo still uses an unlit sRGB texture with tone mapping disabled. Dust, fine scoring and traces of skin oil are in surface maps. There is no postprocess over the prints.

## Using the set in another shot

Import from `./set`. Choose `room="loft"`, `room="pier"` or `room="jetty"` on Set. Distance still controls the out-of-focus view. Leave room unset for the previous rig. Keep all loading, including preload calls, in a child that mounts inside Set.

```tsx
const Case = () => {
  queueStock('walnut', 'brass');
  const board = useStock('walnut');
  const trim = useStock('brass');
  return <>
    <Milled at={[0,0,-40]} size={[1580,260,80]} r={3} finish={board}/>
    <Occlusion at={[0,0,0.5]} w={660} h={20} depth={12}/>
    <Milled at={[0,0,6]} size={[660,20,12]} r={3} finish={trim}/>
  </>;
};

const Shot = () => <Set room="loft"><Case/></Set>;
```

- A metre of wood is about 2,000 set units. Milled runs the grain along the longer of local X and Y, unfolds the adjoining faces, and distinguishes sawn ends for pore and growth-ring shading. Set `mitre` on a horizontal rail to saw both ends at 45 degrees. The cut comes from local placement. Move an enclosing group for animated pieces so the UVs stay fixed. For a spindle or ring, unwrap the mesh along the tool path as in Bezel.
- Use `rose`, `heart` or `walnut` for wood. Use `ochre` or `amber` on Milled for edge wear. The protected `drum` and `red` finishes work on custom meshes. Bare finishes are `steel`, `iron`, `zinc`, `bronze`, `patina`, `brass` and `nickel`.
- Occlusion estimates blocked light around a footprint using height and distance. Place it just above the receiving plane and keep its extent on the support. Use round and inset for a circular recess. The two Cycles bakes are specific to their geometry. For another fixed panel, bake the occluders from an orthographic front elevation, register it on UV1 and use a new key in useBaked. Exclude moving objects and photographs.
- The HDR files use the Three r178 CubeUV layout, 384 × 512 little-endian RGBA16F with a 128-pixel largest face and progressively rougher levels. Reflection filtering was done offline. The stock shader patches use r178 chunk names.

## New assets

All runtime files below are in `public/look/stock/`. Each JPG family lists the base colour, tangent-space normal and roughness maps. The source textures were 2K. Wood stays at 2K, paint uses 1536 pixels and the smaller metal details use 1024. The coat roughness file also stores the wear field in red and oxidation in blue. The maps include original procedural finishing work. All external inputs are [Poly Haven CC0](https://polyhaven.com/license) or [ambientCG CC0](https://docs.ambientcg.com/license/). Original work for this production, including `src/timeline/look/set/stock.tsx`, procedural finishing and the two Cycles bakes, follows the project’s existing rights and has no additional third-party licence.

| Files | Source and treatment |
|---|---|
| rose.jpg, rose-n.jpg, rose-r.jpg | Jenelle van Heerden, [Rosewood Veneer 02](https://polyhaven.com/a/rosewood_veneer_02), adjusted for oiled joinery |
| walnut.jpg, walnut-n.jpg, walnut-r.jpg | Jenelle van Heerden, [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer), adjusted stain, pores and sheen |
| coat.jpg, coat-n.jpg, coat-r.jpg | ambientCG [Metal036](https://ambientcg.com/view?id=Metal036) and [Metal023](https://ambientcg.com/view?id=Metal023), with procedural enamel relief, scratches and chip masks |
| turned.jpg, turned-n.jpg, turned-r.jpg | ambientCG [Metal036](https://ambientcg.com/view?id=Metal036) and [Metal023](https://ambientcg.com/view?id=Metal023), Rob Tuytel’s [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) roughness and procedural directional brushing |
| zinc.jpg, zinc-n.jpg, zinc-r.jpg | ambientCG [Metal037](https://ambientcg.com/view?id=Metal037), [Metal036](https://ambientcg.com/view?id=Metal036) and [Metal023](https://ambientcg.com/view?id=Metal023), plus [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) roughness. Galvanized spangle, tarnish and surface wear |
| dial.jpg, dial-n.jpg, dial-r.jpg | [Metal036](https://ambientcg.com/view?id=Metal036), [Metal023](https://ambientcg.com/view?id=Metal023) and [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) with original concentric machining and edge staining. Graduations drawn in code |
| loft.bin | Sergej Majboroda, [Photo Studio Loft Hall](https://polyhaven.com/a/photo_studio_loft_hall), filtered HDRI |
| jetty.bin | Dimitrios Savva and Jarod Guest, [Small Workshop](https://polyhaven.com/a/small_workshop), filtered HDRI |
| pier.bin | Greg Zaal, [Simon’s Town Harbour](https://polyhaven.com/a/simons_town_harbour), filtered HDRI |
| panel.png, stile.png | Original Blender Cycles ambient visibility, 48 samples, orthographic proxy geometry for the bunker panel and sailing board upright. The opposite upright mirrors the visibility only |

[Black walnut by Eric Meier](https://www.wood-database.com/black-walnut/) and [S16 Home’s bronze pressure gauge](https://s16home.com/products/early-20th-c-brass-pressure-gauge-c) were side-by-side visual references only. Neither reference is distributed here. Existing photographs, cloth, paper backing maps, distance views and font retain their credits in CREDITS.md and look_notes.md.

## Verification

- `npx tsc --noEmit` passed. The entire `public/look/` tree measures 36,171,512 bytes including the previous sets.
- Reviewed 1920 × 1080 Remotion JPEGs in `_codex/stills_mat/` at the starts, actions and holds. To reproduce them, run `node tools/stills.mjs _codex/stills_mat 68.88 70.56 72.16 73 74.12 218.28 220.76 223.96 224 224.2 226.08 995.48 998.68 1002.84 1009 1010.44 1082 1083.12 1084 1085.52`. The output JPEGs are production previews containing the existing photographs under their existing credits.
- Compared decoded interior crops of the ship at 73 s, portrait at 224 s, both prints at 1009 s and tanker at 1084 s with pre-change stills. All five matched exactly. This checks the photo interiors independently of the changing card borders and JPEG blocks at the edges.
- Timed five consecutive full-size JPEG frames of Documentary per scene with Remotion renderFrames, concurrency 1, CPU affinity 0–3. No video or audio encode. The means include starting the renderer for each five-frame sample and exclude bundling. Once the scene was loaded the individual frames took 0.92–1.48 s. Cold starts can exceed 3 s. The stills tool also starts a fresh browser for each image.

| Scene | Start in seconds | Mean wall time per frame | First frame reported by Remotion |
|---|---:|---:|---:|
| c_plan | 73 | 1.82 s | 3.12 s |
| p_moller | 223 | 1.43 s | 2.78 s |
| w_state | 1000 | 1.78 s | 3.04 s |
| p_mybunker | 1084 | 1.77 s | 3.06 s |
