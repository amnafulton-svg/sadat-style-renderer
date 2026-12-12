import {Easing, interpolate} from 'remotion';
import type {HistoricalRoute} from './types';

// A measurement on a map ("5–7 km wide", "the strait is 3 km across"): a straight ruler drawn upright on the
// screen, not a curved journey line. Two looks:
//   'dim'   — dimension line: two arrowheads spread out from the middle to end bars, cream label chip on the line
//   'ruler' — scale bar: black/cream segments with ticks, label chip above it
// A two-point route without a vehicle whose label is a distance ("5–7 km", "11 miles", "400 m") is a measurement
// automatically; route.measure forces it on/off or picks the look.

const FONT = 'Bahnschrift, "DIN Condensed", "Arial Narrow", Arial, sans-serif';
const CREAM = '#f4efe4';
const INK = '#0b0d0e';
const clamp01 = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const DISTANCE = /\d\s*(?:[-–—]\s*\d+\s*)?(?:km|kilomet(?:er|re)s?|mi|miles?|m|met(?:er|re)s?|ft|feet|yards?|yd|nm|nautical miles?)\b/i;

export type MeasureLook = 'dim' | 'ruler';

export const measureLook = (route: HistoricalRoute): MeasureLook | null => {
  const m = (route as HistoricalRoute & {measure?: boolean | MeasureLook}).measure;
  if (m === false) return null;
  if (m === 'dim' || m === 'ruler') return m;
  if (m === true) return 'dim';
  if (route.points.length !== 2 || route.vehicle) return null;
  return route.label && DISTANCE.test(route.label) ? 'dim' : null;
};

type XY = {x: number; y: number};

export const Measure = ({a, b, progress, label, look, uid, labelAt = 0.5, side, avoid = []}: {
  a: XY; b: XY; progress: number; label?: string; look: MeasureLook; uid: string;
  /** where along the ruler the label sits (0 = first point); several rulers on one map put it toward their far end */
  labelAt?: number;
  /** 1 = upper side, -1 = lower side; default: whichever side is further from the place names */
  side?: 1 | -1;
  /** screen points of place pins and their names: the label takes the side further from them */
  avoid?: XY[];
}) => {
  // always draw left to right so the label and ticks never end up upside down
  const flip = a.x > b.x;
  const [p, q] = flip ? [b, a] : [a, b];
  const lt = flip ? 1 - labelAt : labelAt;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy; // normal (points "up" for a left-to-right line)
  const ny = ux;
  const at = (t: number, off = 0) => ({x: p.x + dx * t + nx * off, y: p.y + dy * t + ny * off});
  const ends = interpolate(progress, [0.9, 1], [0, 1], {...clamp01, easing: Easing.out(Easing.back(2))});
  const chipOn = interpolate(progress, [0.35, 0.7], [0, 1], clamp01);
  const text = (label ?? '').replace(/-/g, '–');

  if (look === 'ruler') {
    const SEG = 4;
    const H = 10;
    const grow = progress; // draws left to right
    const segs = [];
    for (let i = 0; i < SEG; i++) {
      const t0 = i / SEG;
      const t1 = Math.min((i + 1) / SEG, grow);
      if (t1 <= t0) break;
      const s0 = at(t0);
      const s1 = at(t1);
      segs.push(
        <line key={i} x1={s0.x} y1={s0.y} x2={s1.x} y2={s1.y} stroke={i % 2 ? INK : CREAM} strokeWidth={H} strokeLinecap="butt" />,
      );
    }
    const tip = at(grow);
    const ticks = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      if (t > grow + 1e-6) break;
      const big = i === 0 || i === SEG;
      const h = big ? 26 : 16;
      const c = at(t);
      const o = big && i === SEG ? ends : 1;
      ticks.push(
        <line key={`t${i}`} x1={c.x + nx * -h * 0.5 * o} y1={c.y + ny * -h * 0.5 * o} x2={c.x + nx * h * 0.5 * o} y2={c.y + ny * h * 0.5 * o} stroke={CREAM} strokeWidth={big ? 3 : 2} strokeLinecap="round" />,
      );
    }
    const chip = at(lt, -(H / 2 + 30));
    return (
      <>
        <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <defs>
            <filter id={`ms-${uid}`} x="-20%" y="-50%" width="140%" height="200%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>
          <g filter={`url(#ms-${uid})`}>
            {grow > 0 ? <line x1={p.x} y1={p.y} x2={tip.x} y2={tip.y} stroke={INK} strokeWidth={H + 4} /> : null}
            {segs}
            {ticks}
          </g>
        </svg>
        {text ? <Chip x={chip.x} y={chip.y} on={chipOn} text={text} /> : null}
      </>
    );
  }

  // 'dim': arrowheads ride outward from the middle to the end bars
  const half = progress * 0.5;
  const l = at(0.5 - half);
  const r = at(0.5 + half);
  const arrow = (c: XY, dir: 1 | -1) => {
    const L = 15;
    const W = 7.5;
    const bx = c.x - ux * L * dir;
    const by = c.y - uy * L * dir;
    return `M${c.x},${c.y} L${bx + nx * W},${by + ny * W} L${bx - nx * W},${by - ny * W} Z`;
  };
  const bar = (c: XY) => {
    const h = 20 * ends;
    return {x1: c.x + nx * h, y1: c.y + ny * h, x2: c.x - nx * h, y2: c.y - ny * h};
  };
  // the label rides just beside the line (never on it) and tilts with it; a line shorter
  // than its label keeps the label flat above it instead
  const tilt = len > text.length * 16 + 44;
  const chipBase = at(lt);
  const place = (k: 1 | -1) => (tilt ? at(lt, -34 * k) : {x: chipBase.x, y: k > 0 ? Math.min(p.y, q.y) - 36 : Math.max(p.y, q.y) + 36});
  const room = (c: XY) => Math.min(9999, ...avoid.map((v) => Math.hypot((v.x - c.x) / 1.6, v.y - c.y)));
  const up = place(1);
  const down = place(-1);
  // prefer the upper side unless it crowds a place name more than the lower one
  const sd = side ?? (room(up) >= Math.min(room(down), 70) ? 1 : -1);
  const chip = sd > 0 ? up : down;
  const angle = tilt ? (Math.atan2(dy, dx) * 180) / Math.PI : 0; // -90..90 because we draw left to right: never upside down
  return (
    <>
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <filter id={`ms-${uid}`} x="-20%" y="-50%" width="140%" height="200%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.65" />
          </filter>
        </defs>
        {progress > 0 ? (
          <g filter={`url(#ms-${uid})`}>
            <line x1={l.x} y1={l.y} x2={r.x} y2={r.y} stroke={INK} strokeOpacity={0.75} strokeWidth={7} strokeLinecap="butt" />
            <line x1={l.x} y1={l.y} x2={r.x} y2={r.y} stroke={CREAM} strokeWidth={3} strokeLinecap="butt" />
            <path d={arrow(l, -1)} fill={CREAM} stroke={INK} strokeOpacity={0.75} strokeWidth={2} strokeLinejoin="round" />
            <path d={arrow(r, 1)} fill={CREAM} stroke={INK} strokeOpacity={0.75} strokeWidth={2} strokeLinejoin="round" />
            {ends > 0 ? (
              <>
                <line {...bar(p)} stroke={INK} strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" />
                <line {...bar(p)} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
                <line {...bar(q)} stroke={INK} strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" />
                <line {...bar(q)} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
              </>
            ) : null}
          </g>
        ) : null}
      </svg>
      {text ? <Chip x={chip.x} y={chip.y} on={chipOn} text={text} angle={angle} /> : null}
    </>
  );
};

const Chip = ({x, y, on, text, angle = 0}: {x: number; y: number; on: number; text: string; angle?: number}) => (
  <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: on}}>
    <div
      style={{
        position: 'absolute',
        whiteSpace: 'nowrap',
        transform: `translate(-50%, -50%) rotate(${angle}deg) scale(${interpolate(on, [0, 1], [0.85, 1])})`,
        padding: '5px 12px 4px',
        backgroundColor: CREAM,
        color: INK,
        fontFamily: FONT,
        fontSize: 26,
        fontWeight: 700,
        letterSpacing: 1.5,
        boxShadow: '0 4px 12px rgba(0,0,0,0.55)',
      }}
    >
      {text}
    </div>
  </div>
);

/** a pin and the middle of its name tag, so a measurement label can keep clear of both */
export const placeAvoid = (pins: {pl: {labelPosition?: string; label?: string}; s: XY}[]): XY[] =>
  pins.flatMap(({pl, s}) => {
    const w = 40 + (pl.label ?? "").length * 9;
    const o = {left: {x: -w, y: 0}, right: {x: w, y: 0}, above: {x: 0, y: -48}, below: {x: 0, y: 56}}[pl.labelPosition ?? "right"] ?? {x: w, y: 0};
    return [s, {x: s.x + o.x, y: s.y + o.y}];
  });
