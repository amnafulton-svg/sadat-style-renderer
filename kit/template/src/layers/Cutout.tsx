// Cut-out stage (producer 2026-11-28, from a reference clip of people cut out on a stage):
// the IDEA, not a template. Real cut-outs (people, coins, planes, ships, buildings...) with a thick coloured side edge
// for their side/team, a typed tag above each in naming order, and a newcomer in another colour who changes the
// picture. Loose parts, combined the way the story asks: Cutout + Tag + an entrance + moves, standing on
// LightStage / GridStage / any background, or on a Balance (weighing) or Rungs (a height/size ladder).
// Cut the pictures with tools/cutout.py (clean edges); files live in public/photos/.
import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile} from 'remotion';
import {useCue, useScene} from '../lib/scene';
import {FONT, easeInOut, easeOut} from '../lib/core';

const mix = (a: string, b: string, t: number) => {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};

export type Enter = 'fade' | 'slide' | 'drop' | 'rise';
export type Move = {at: number; x?: number; y?: number; dur?: number};

/** where a cut-out stands at this frame: start (x, y) then each move in turn */
export const usePos = (x: number, y: number, moves: Move[] = []) => {
  const cue = useCue();
  const {frame} = useScene();
  let cx = x, cy = y;
  for (const m of moves) {
    const t = interpolate(frame, [cue(m.at), cue(m.at) + (m.dur ?? 1.2) * 25], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
    cx += ((m.x ?? cx) - cx) * t;
    cy += ((m.y ?? cy) - cy) * t;
  }
  return [cx, cy];
};

/** a cut-out standing on its bottom-centre point (x, y). `edge` = the thick coloured side (its team / side),
 *  it can turn to `edgeTo` at `edgeAt`; `fadeBottom` fades a bust out instead of a hard cut line. */
export const Cutout: React.FC<{
  src: string; x: number; y: number; h?: number; w?: number; at: number; enter?: Enter;
  edge: string; edgeTo?: string; edgeAt?: number; dimAt?: number; grey?: boolean;
  fadeBottom?: boolean; moves?: Move[]; flip?: boolean; rot?: number; children?: React.ReactNode;
}> = ({src, x, y, h, w, at, enter = 'fade', edge, edgeTo, edgeAt, dimAt, grey = true, fadeBottom, moves, flip, rot = 0, children}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at);
  const [px, py] = usePos(x, y, moves);
  if (frame < s0 - 2) return null;
  const p = interpolate(frame, [s0, s0 + 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  const sp = spring({frame: frame - s0, fps: 25, config: {damping: 13, stiffness: 120}});
  const off = enter === 'slide' ? [(1 - p) * 520, 0] : enter === 'drop' ? [0, (sp - 1) * 700] : enter === 'rise' ? [0, (1 - p) * 260] : [0, 0];
  const op = enter === 'fade' ? p : Math.min(1, p * 3);
  const ct = edgeTo && edgeAt !== undefined ? interpolate(frame, [cue(edgeAt), cue(edgeAt) + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  const col = edgeTo ? mix(edge, edgeTo, ct) : edge;
  const dim = dimAt !== undefined ? interpolate(frame, [cue(dimAt), cue(dimAt) + 14], [1, 0.55], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
  const mask = fadeBottom ? 'linear-gradient(to bottom, #000 72%, transparent 98%)' : undefined;
  return (
    <div style={{position: 'absolute', left: px + off[0], top: py + off[1], transform: `translate(-50%, -100%) rotate(${rot}deg)`, transformOrigin: '50% 100%', opacity: op}}>
      {/* the fade sits outside the edge filter, so a bust fades out with its side colour (no tinted wash) */}
      <div style={{WebkitMaskImage: mask, maskImage: mask, padding: 48, margin: -48}}>
        <div style={{filter: `drop-shadow(9px 6px 0 ${col}) drop-shadow(0 18px 22px rgba(0,0,0,0.35)) brightness(${dim})`}}>
          <Img src={staticFile(`photos/${src}`)} style={{display: 'block', height: h, width: w, transform: flip ? 'scaleX(-1)' : undefined,
            filter: grey ? 'grayscale(1) contrast(1.06)' : undefined}} />
        </div>
      </div>
      {/* symbol slot: centred just above the head */}
      <div style={{position: 'absolute', left: '50%', top: 0}}>{children}</div>
    </div>
  );
};

/** the symbol over a cut-out: typed word on coloured tape with a pointer, pops in on its word */
export const Tag: React.FC<{text: string; at: number; color: string; ink?: string; size?: number; dy?: number}> = ({text, at, color, ink = '#f4efe4', size = 40, dy = -26}) => {
  const cue = useCue();
  const {frame} = useScene();
  const s0 = cue(at) - 3;
  if (frame < s0) return null;
  const sp = spring({frame: frame - s0, fps: 25, config: {damping: 10, stiffness: 180}});
  return (
    <div style={{position: 'absolute', left: 0, top: dy, transform: `translate(-50%, -100%) scale(${sp})`, transformOrigin: '50% 100%',
      display: 'flex', flexDirection: 'column', alignItems: 'center', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))'}}>
      <div style={{background: color, color: ink, fontFamily: FONT.type, fontSize: size, letterSpacing: 3, padding: '6px 18px 4px', whiteSpace: 'nowrap', borderRadius: 3}}>{text}</div>
      <div style={{width: 0, height: 0, borderLeft: '13px solid transparent', borderRight: '13px solid transparent', borderTop: `15px solid ${color}`, marginTop: -1}} />
    </div>
  );
};

/** light stage: clean cream paper with a faint floor line (reference look) */
export const LightStage: React.FC<{children?: React.ReactNode; floor?: number}> = ({children, floor}) => {
  const {frame, durFrames} = useScene();
  const sx = interpolate(frame, [0, durFrames], [40, 60]);
  return (
    <AbsoluteFill style={{background: '#ece6d8', overflow: 'hidden'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 70% at ${sx}% 40%, rgba(255,255,255,0.55) 0%, transparent 70%), radial-gradient(ellipse 90% 90% at 50% 50%, transparent 55%, rgba(60,45,25,0.22) 100%)`}} />
      {floor !== undefined && <div style={{position: 'absolute', left: 0, right: 0, top: floor, height: 2, background: 'rgba(60,45,25,0.18)'}} />}
      {children}
    </AbsoluteFill>
  );
};

/** pale chart grid stage (for scales / ladders made of objects) */
export const GridStage: React.FC<{children?: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{background: '#e9e7e0', overflow: 'hidden'}}>
    <AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(40,60,90,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(40,60,90,0.09) 1px, transparent 1px)', backgroundSize: '60px 60px'}} />
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 90% 90% at 50% 50%, transparent 55%, rgba(30,40,60,0.20) 100%)'}} />
    {children}
  </AbsoluteFill>
);

/** dashed rung across the stage with its label at the left; draws on at `at` */
export const Rung: React.FC<{y: number; at: number; label: string; color: string}> = ({y, at, label, color}) => {
  const cue = useCue();
  const {frame} = useScene();
  const p = interpolate(frame, [cue(at), cue(at) + 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  if (p <= 0) return null;
  return (
    <>
      <div style={{position: 'absolute', left: 230, top: y, width: 1600 * p, borderTop: `4px dashed ${color}`, opacity: 0.75}} />
      <div style={{position: 'absolute', left: 60, top: y - 26, width: 160, textAlign: 'right', fontFamily: FONT.type, fontSize: 38, color, opacity: p}}>{label}</div>
    </>
  );
};

/** balance scale: beam angle goes through `angles` [{at, deg}]; children get the two pan points */
export const Balance: React.FC<{cx: number; top: number; arm: number; drop: number; angles: {at: number; deg: number}[];
  render: (l: [number, number], r: [number, number]) => React.ReactNode}> = ({cx, top, arm, drop, angles, render}) => {
  const cue = useCue();
  const {frame} = useScene();
  let deg = angles[0].deg;
  for (const a of angles.slice(1)) {
    const sp = spring({frame: frame - cue(a.at), fps: 25, config: {damping: 9, stiffness: 60}});
    deg += (a.deg - deg) * Math.max(0, sp);
  }
  const r = (deg * Math.PI) / 180;
  const L: [number, number] = [cx - arm * Math.cos(r), top - arm * Math.sin(r)];
  const R: [number, number] = [cx + arm * Math.cos(r), top + arm * Math.sin(r)];
  const pan = (p: [number, number]) => [p[0], p[1] + drop] as [number, number];
  const ink = '#d8cfbd';
  const panEl = (p: [number, number]) => (
    <g>
      <line x1={p[0]} y1={p[1]} x2={p[0] - 200} y2={p[1] + drop} stroke={ink} strokeWidth={3} />
      <line x1={p[0]} y1={p[1]} x2={p[0] + 200} y2={p[1] + drop} stroke={ink} strokeWidth={3} />
      <path d={`M ${p[0] - 230} ${p[1] + drop} Q ${p[0]} ${p[1] + drop + 70} ${p[0] + 230} ${p[1] + drop}`} fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" />
    </g>
  );
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <line x1={cx} y1={top} x2={cx} y2={1010} stroke={ink} strokeWidth={12} strokeLinecap="round" />
        <path d={`M ${cx - 170} 1010 L ${cx + 170} 1010`} stroke={ink} strokeWidth={14} strokeLinecap="round" />
        <line x1={L[0]} y1={L[1]} x2={R[0]} y2={R[1]} stroke={ink} strokeWidth={12} strokeLinecap="round" />
        <circle cx={cx} cy={top} r={16} fill={ink} />
        {panEl(L)}
        {panEl(R)}
      </svg>
      {render(pan(L), pan(R))}
    </AbsoluteFill>
  );
};
