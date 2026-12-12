// Numbers as things (producer 2026-11-30, from the half-dollar demo): a number becomes a big counting figure or the
// real objects it counts. Ideas, not templates: pick the one the story's own object asks for, each at most once a video
// (validate WARNs on a repeat). Coin/object pictures: tools/cutout.py --coin / --object -> public/photos/.
//   CountUp    one or two figures: big serif number counting onto each spoken value (turns red on the last)
//   Coin/CoinRow  a count as coins in a row (4.76 = 4 whole + 3/4 of one)
//   FillCoin   a share of something: the coin fills with red from the bottom
//   CoinTower  two amounts as stacks building coin by coin (the taller one wins)
//   CoinLane   money going out of / coming back into a place (a real print of the vault, bank, mint behind it)
//   RealScale  two amounts weighed on a REAL scale photo cut by tools/scalecut.py (pieces + src/lib/scales.json)
import React from 'react';
import {Img, interpolate, spring, staticFile} from 'remotion';
import {useCue, useScene} from '../lib/scene';
import {FONT, FPS, easeOut} from '../lib/core';
import {roomFor, useFit} from '../lib/fit';
import SCALES from '../lib/scales.json';
import INK from '../lib/ink.json';

const RED = '#c0262d';
const CREAM = '#f2ead8';
const HOT = '#e8343b'; // CountUp's last figure: a brighter red than the tapes, it has to read on grey pictures
// tools/fixink.py marks a CountUp whose picture would swallow it ({pop: true}); only those get the text shadow
// (producer, Ireland 2026-12-02: "add the shadow when the text is not visible"; never a dark patch behind it)
const POP = '0 0 2px rgba(0,0,0,0.9), 0 3px 10px rgba(0,0,0,0.85), 0 0 28px rgba(0,0,0,0.6)';
const popOf = (key: string) => !!(INK as Record<string, {pop?: boolean}>)[key]?.pop;

/** value at this frame: holds each step, rolls to the next on its cue */
const useSteps = (steps: {at: number; v: number}[], dur = 1.1) => {
  const cue = useCue();
  const {frame} = useScene();
  let v = steps[0].v;
  for (const s of steps.slice(1)) {
    const t = interpolate(frame, [cue(s.at), cue(s.at) + dur * 25], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
    v += (s.v - v) * t;
  }
  return v;
};

/** big serif number that appears on its first word and counts to each next value on its word */
export const CountUp: React.FC<{steps: {at: number; v: number; label?: string}[]; x: number; y: number; size?: number;
  decimals?: number; prefix?: string; suffix?: string; unit?: string; sub?: string; color?: string; align?: 'left' | 'center'}> =
  ({steps, x, y, size = 230, decimals = 0, prefix = '', suffix = '', unit, sub, color = CREAM, align = 'left'}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(steps[0].at);
  const v = useSteps(steps);
  const [ref, k] = useFit(roomFor(x, align)); // before the early return: same hook count every frame (React #310)
  if (frame < s0 - 3) return null;
  const p = interpolate(frame, [s0 - 3, s0 + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  let label = steps[0].label;
  for (const s of steps) if (frame >= cue(s.at) - 3 && s.label) label = s.label;
  const last = steps[steps.length - 1];
  const hot = frame >= cue(last.at) && steps.length > 1;
  const body = (num: string, col: string) => (
    <>
      {label && <div style={{fontFamily: FONT.type, fontSize: 46, letterSpacing: 4, opacity: 0.85, marginBottom: 6}}>{label}</div>}
      <div style={{fontFamily: FONT.didone, fontWeight: 900, fontSize: size, lineHeight: 1, color: col, whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums'}}>
        {prefix}{num}{suffix}
        {unit && <span style={{fontSize: size * 0.38, marginLeft: 22, color}}>{unit}</span>}
      </div>
      {sub && <div style={{fontFamily: FONT.type, fontSize: 42, fontWeight: 700, letterSpacing: 3, marginTop: 14, whiteSpace: 'nowrap'}}>{sub}</div>}
    </>
  );
  // measured at its widest (the largest value it reaches), so the size holds while it counts
  const widest = Math.max(...steps.map((s) => Math.abs(s.v)));
  return (
    <>
      <div ref={ref} aria-hidden style={{position: 'absolute', left: 0, top: 0, width: 'max-content', visibility: 'hidden', textAlign: align}}>
        {body(widest.toFixed(decimals), color)}
      </div>
      <div style={{position: 'absolute', left: x, top: y, width: 'max-content',
        transform: `translate(${align === 'center' ? '-50%' : '0'}, -50%) translateY(${(1 - p) * 30}px) scale(${k})`,
        transformOrigin: align === 'center' ? 'center' : 'left center',
        opacity: p, textAlign: align, color, textShadow: popOf(`CountUp|${steps[0].at}|${x}|${y}`) ? POP : undefined}}>
        {body(v.toFixed(decimals), hot ? HOT : color)}
      </div>
    </>
  );
};

/** one coin that drops in on its word; `part` < 1 shows only that share of it (cut from the right) */
export const Coin: React.FC<{src: string; x: number; y: number; size: number; at: number; part?: number; grey?: boolean; rot?: number}> =
  ({src, x, y, size, at, part = 1, grey = false, rot = 0}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at);
  if (frame < s0 - 1) return null;
  const sp = spring({frame: frame - s0, fps: FPS, config: {damping: 12, stiffness: 140}});
  return (
    <div style={{position: 'absolute', left: x, top: y + (sp - 1) * 420, width: size, height: size, transform: `translate(-50%, -50%) rotate(${rot}deg)`,
      opacity: Math.min(1, (frame - s0 + 1) / 4), clipPath: part < 1 ? `inset(0 ${(1 - part) * 100}% 0 0)` : undefined,
      filter: 'drop-shadow(0 14px 18px rgba(0,0,0,0.45))'}}>
      <Img src={staticFile(`photos/${src}`)} style={{width: size, height: size, filter: grey ? 'grayscale(1)' : undefined}} />
    </div>
  );
};

/** a row of coins standing for a count: `count` may be fractional (4.76 -> 4 whole + 3/4 of one) */
export const CoinRow: React.FC<{src: string; count: number; x: number; y: number; size: number; at: number; gap?: number; stagger?: number}> =
  ({src, count, x, y, size, at, gap = 18, stagger = 0.18}) => {
  const n = Math.ceil(count);
  return <>{Array.from({length: n}, (_, i) => (
    <Coin key={i} src={src} x={x + i * (size + gap) + size / 2} y={y} size={size} at={at + i * stagger}
      part={i === n - 1 && count % 1 > 0 ? count % 1 : 1} rot={(i % 2 ? 1 : -1) * 4} />
  ))}</>;
};

/** typed label on tape (no pointer), pops in on its word */
export const TapeLabel: React.FC<{text: string; x: number; y: number; at: number; color?: string; size?: number; ink?: string}> =
  ({text, x, y, at, color = RED, size = 42, ink = CREAM}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at) - 2;
  if (frame < s0) return null;
  const sp = spring({frame: frame - s0, fps: FPS, config: {damping: 11, stiffness: 170}});
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(0, -50%) scale(${sp})`, transformOrigin: '0 50%',
      background: color, color: ink, fontFamily: FONT.type, fontSize: size, letterSpacing: 3, padding: '6px 18px 4px', borderRadius: 3,
      whiteSpace: 'nowrap', boxShadow: '0 6px 12px rgba(0,0,0,0.35)'}}>{text}</div>
  );
};

/** a big coin that fills with red from the bottom: share of its face value, rising on each word */
export const FillCoin: React.FC<{src: string; x: number; y: number; size: number; at: number; steps: {at: number; v: number}[]}> =
  ({src, x, y, size, at, steps}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at);
  const p = interpolate(frame, [s0, s0 + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  const share = useSteps(steps, 1.4);
  const lvl = (1 - share) * 100;
  const mask = `url(${staticFile(`photos/${src}`)})`;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: size, height: size, transform: `translate(-50%, -50%) scale(${0.9 + 0.1 * p})`, opacity: p,
      filter: 'drop-shadow(0 18px 24px rgba(0,0,0,0.5))'}}>
      <Img src={staticFile(`photos/${src}`)} style={{position: 'absolute', inset: 0, width: size, height: size}} />
      <div style={{position: 'absolute', inset: 0, background: RED, opacity: 0.78, mixBlendMode: 'multiply',
        WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', clipPath: `inset(${lvl}% 0 0 0)`}} />
      {share > 0.01 && <div style={{position: 'absolute', left: -40, right: -40, top: `${lvl}%`, borderTop: `5px dashed ${CREAM}`, opacity: 0.9}} />}
    </div>
  );
};

/** a coin lying flat (seen from the front, a little above): squashed face over a silver edge */
const FlatCoin: React.FC<{src: string; w: number; thick?: number; style?: React.CSSProperties}> = ({src, w, thick = 16, style}) => {
  const h = w * 0.34;
  return (
    <div style={{position: 'absolute', width: w, height: h + thick, ...style}}>
      <div style={{position: 'absolute', left: 0, top: thick, width: w, height: h, borderRadius: '50%',
        background: 'linear-gradient(90deg, #5d5d5d, #c9c9c9 30%, #8a8a8a 60%, #d6d6d6 80%, #5a5a5a)'}} />
      <div style={{position: 'absolute', left: 0, top: thick / 2, width: w, height: h + thick / 2, background: 'linear-gradient(90deg, #5d5d5d, #c9c9c9 30%, #8a8a8a 60%, #d6d6d6 80%, #5a5a5a)',
        clipPath: `inset(${h / 2}px 0 ${h / 2}px 0)`}} />
      <Img src={staticFile(`photos/${src}`)} style={{position: 'absolute', left: 0, top: 0, width: w, height: h}} />
    </div>
  );
};

/** a tower of flat coins that builds up coin by coin from its word */
export const CoinTower: React.FC<{src: string; n: number; x: number; base: number; at: number; w?: number; step?: number; stagger?: number}> =
  ({src, n, x, base, at, w = 230, step = 30, stagger = 0.08}) => {
  const cue = useCue();
  const {frame} = useScene();
  const h = w * 0.34;
  return <>{Array.from({length: n}, (_, i) => {
    const s0 = cue(at + i * stagger);
    if (frame < s0) return null;
    const sp = spring({frame: frame - s0, fps: FPS, config: {damping: 14, stiffness: 220}});
    return <FlatCoin key={i} src={src} w={w} style={{left: x - w / 2, top: base - h - 16 - i * step + (sp - 1) * 120, opacity: Math.min(1, (frame - s0 + 1) / 3),
      filter: i === 0 ? 'drop-shadow(0 12px 14px rgba(0,0,0,0.5))' : undefined}} />;
  })}</>;
};

/** a coin sliding from one point to another on its word (out of / back into a vault) */
export const SlideCoin: React.FC<{src: string; from: [number, number]; to: [number, number]; at: number; size: number; part?: number}> =
  ({src, from, to, at, size, part = 1}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at);
  if (frame < s0) return null;
  const t = interpolate(frame, [s0, s0 + 14], [0, 1], {extrapolateRight: 'clamp', easing: easeOut});
  return (
    <div style={{position: 'absolute', left: from[0] + (to[0] - from[0]) * t, top: from[1] + (to[1] - from[1]) * t, width: size, height: size,
      transform: `translate(-50%, -50%) rotate(${(1 - t) * (to[0] > from[0] ? 360 : -360)}deg)`, clipPath: part < 1 ? `inset(0 ${(1 - part) * 100}% 0 0)` : undefined,
      filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.45))'}}>
      <Img src={staticFile(`photos/${src}`)} style={{width: size, height: size}} />
    </div>
  );
};

/** a lane of coins: count may be fractional; dir 1 = out to the right, -1 = coming in from the right edge */
export const CoinLane: React.FC<{src: string; count: number; x0: number; y: number; at: number; size?: number; gap?: number; dir?: 1 | -1; stagger?: number}> =
  ({src, count, x0, y, at, size = 64, gap = 6, dir = 1, stagger = 0.07}) => {
  const n = Math.ceil(count);
  return <>{Array.from({length: n}, (_, i) => {
    const tx = x0 + size / 2 + i * (size + gap);
    const part = i === n - 1 && count % 1 > 0 ? count % 1 : 1;
    // out: the nearest coin leaves first and the line runs out to the right; in: the far coins arrive last
    const order = dir === 1 ? n - 1 - i : i;
    return <SlideCoin key={i} src={src} from={dir === 1 ? [x0 - 20, y] : [1990, y]} to={[tx, y]} at={at + order * stagger} size={size} part={part} />;
  })}</>;
};

type ScaleGeo = {w: number; h: number; pivot: [number, number]; hangL: [number, number]; hangR: [number, number];
  panL: [number, number]; panR: [number, number]; credit?: string};
type Heap = {src: string; n: number; at: number; w?: number};

/** a real scale photo cut into stand / beam / pans by tools/scalecut.py <image> <name>: the beam turns on its pivot,
 *  the pans hang straight. angles [{at, deg}]: negative deg = left pan down. Height on screen = `h` px.
 *  leftHeap / rightHeap drop flat coins into a pan on their word; left / right take any other content
 *  (in the photo's own px, as scales.json gives them). */
export const RealScale: React.FC<{name: string; x: number; top: number; h?: number; angles: {at: number; deg: number}[]; at: number;
  leftHeap?: Heap; rightHeap?: Heap; left?: React.ReactNode; right?: React.ReactNode}> =
  ({name, x, top, h = 780, angles, at, leftHeap, rightHeap, left, right}) => {
  const cue = useCue();
  const {frame} = useScene();
  const g = (SCALES as unknown as Record<string, ScaleGeo>)[name];
  let deg = angles[0].deg;
  for (const a of angles.slice(1)) {
    const sp = spring({frame: frame - cue(a.at), fps: FPS, config: {damping: 8, stiffness: 50}});
    deg += (a.deg - deg) * Math.max(0, sp);
  }
  const p = interpolate(frame, [cue(at), cue(at) + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  if (!g) throw new Error(`RealScale: "${name}" is not in src/lib/scales.json (run tools/scalecut.py)`);
  const k = h / g.h;
  const r = (deg * Math.PI) / 180;
  const PV = g.pivot;
  const hang = ([hx, hy]: [number, number]) => {
    const dx = hx - PV[0], dy = hy - PV[1];
    return [dx * Math.cos(r) - dy * Math.sin(r) - dx, dx * Math.sin(r) + dy * Math.cos(r) - dy];
  };
  const [lx, ly] = hang(g.hangL);
  const [rx, ry] = hang(g.hangR);
  const heap = (hp: Heap | undefined, pt: [number, number]) =>
    hp && <PanHeap src={hp.src} cx={pt[0]} y={pt[1]} at={hp.at} n={hp.n} w={hp.w ?? Math.round(g.w * 0.12)} />;
  const part = (pc: string, style: React.CSSProperties = {}, kids?: React.ReactNode) => (
    <div style={{position: 'absolute', left: 0, top: 0, width: g.w, height: g.h, ...style}}>
      <Img src={staticFile(`photos/scale_${name}_${pc}.png`)} style={{position: 'absolute', left: 0, top: 0, width: g.w, height: g.h}} />
      {kids}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: x - (g.w * k) / 2, top: top + (1 - p) * 40, width: g.w, height: g.h, transform: `scale(${k})`, transformOrigin: '0 0',
      opacity: p, filter: 'drop-shadow(0 22px 26px rgba(0,0,0,0.5))'}}>
      {part('stand')}
      {part('lpan', {transform: `translate(${lx}px, ${ly}px)`}, <>{heap(leftHeap, g.panL)}{left}</>)}
      {part('rpan', {transform: `translate(${rx}px, ${ry}px)`}, <>{heap(rightHeap, g.panR)}{right}</>)}
      {part('beam', {transform: `rotate(${deg}deg)`, transformOrigin: `${PV[0]}px ${PV[1]}px`})}
    </div>
  );
};

/** a small heap of flat coins (up to 8) dropping into a pan, centred on (cx, y) in the pan's photo px */
export const PanHeap: React.FC<{src: string; cx: number; y: number; at: number; n: number; w?: number}> = ({src, cx, y, at, n, w = 78}) => {
  const cue = useCue();
  const {frame} = useScene();
  const u = w / 104;
  const spots = [[-62, 0], [0, 6], [62, 0], [-31, -20], [31, -20], [0, -40], [-70, -14], [70, -14]].map(([a, b]) => [a * u, b * u]);
  return <>{spots.slice(0, n).map(([dx, dy], i) => {
    const s0 = cue(at + i * 0.1);
    if (frame < s0) return null;
    const sp = spring({frame: frame - s0, fps: FPS, config: {damping: 14, stiffness: 200}});
    return <FlatCoin key={i} src={src} w={w} thick={9} style={{left: cx + dx - w / 2, top: y + dy - w * 0.34 + (sp - 1) * 260, opacity: Math.min(1, (frame - s0 + 1) / 3)}} />;
  })}</>;
};
