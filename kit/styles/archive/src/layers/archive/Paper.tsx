import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {exchangeLift, incomingLift, sheetDrop, track} from './motion';
import {prog, rand} from '../../lib/core';
import {useCue, useScene} from '../../lib/scene';
import sketches from './sketches.json';

// Real paper and a fixed layer of tooth. The fibres should stay put as the folder moves.
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.075}) => (
  <Img
    src={staticFile('textures/grain_0.png')}
    style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity, pointerEvents: 'none'}}
  />
);

export const Clip: React.FC<{height: number; left?: number; right?: number; top?: number}> = ({height, ...pos}) => (
  <svg
    viewBox="0 0 32 108"
    width={(height * 32) / 108}
    height={height}
    style={{position: 'absolute', top: -4, ...pos, overflow: 'visible', filter: 'drop-shadow(1px 2px 1px #20160ba1)'}}
  >
    {['#493f35', '#ede1ce'].map((stroke, i) => (
      <path
        key={stroke}
        d="M29 15 C29 -3 3 -3 3 15 L2 93 C2 109 24 108 24 94 L25 39"
        fill="none"
        stroke={stroke}
        strokeWidth={i ? 1.6 : 3.6}
        transform={i ? 'translate(-.6 -.6)' : undefined}
      />
    ))}
  </svg>
);

export const Binder: React.FC = () => (
  <svg
    width="117"
    height="149"
    viewBox="0 0 78 99"
    style={{position: 'absolute', right: 35, top: -110, filter: 'drop-shadow(2px 4px 2px #251d1680)'}}
  >
    <path d="M4 48 L71 49 L75 94 L6 92Z" stroke="#181614" strokeWidth="2.5" fill="#362f2719" />
    <path d="M6 88 L75 89 L74 96 L6 95Z" fill="#171513" />
    {['#191613', '#bcafa1'].map((stroke, i) => (
      <path
        key={stroke}
        stroke={stroke}
        strokeWidth={i ? 1 : 3}
        transform={i ? 'translate(-.7 -.6)' : undefined}
        fill="none"
        d="M8 91 L19 91 Q23 91 23 84 L31 33 C31 26 23 27 23 16 C23 0 53 0 53 17 C53 26 45 26 46 35 L55 86 Q56 92 61 92 L72 92 M25 19 Q40 9 51 20"
      />
    ))}
  </svg>
);

// Marginalia drawn for this video's story by GPT (tools/sketches.py -> sketches.json): three faint pencil
// drawings in fixed corner slots (A 280x190, B 280x160, C a long thin 280x50 thing) and the two ink colours.
const SK = sketches as {drawings: {what: string; d: string}[]; ink: string[]; inkReverse: string[]};
const [slotA, slotB, slotC] = [0, 1, 2].map((i) => SK.drawings[i]?.d ?? '');
const Sketch: React.FC<{d: string; transform: string}> = ({d, transform}) => (
  <g transform={transform} stroke="#514132" fill="none" opacity=".16">
    <path d={d} strokeWidth="1.7" />
    <path d={d} transform="translate(-2 2) rotate(-.6)" strokeWidth=".95" />
  </g>
);

const Ink: React.FC<{color: string; transform: string}> = ({color, transform}) => (
  <g transform={transform} fill={color} style={{filter: 'blur(2px)'}}>
    {Array.from({length: 37}, (_, i) => (
      <ellipse
        key={i}
        cx={rand(i) * 90}
        cy={rand(i + 90) * 24}
        rx={i < 9 ? 15 : rand(i) * 5}
        ry={rand(65 + i) * 10}
        opacity={i < 9 ? 0.28 : 0.64}
      />
    ))}
  </g>
);

export type ArchiveProps = React.PropsWithChildren<{
  reverse?: boolean;
  open?: boolean;
  drop?: boolean;
  exchange?: boolean;
  before?: React.ReactNode;
  after?: React.ReactNode;
}>;

export const Archive: React.FC<ArchiveProps> = ({children, reverse, open, drop, exchange, before, after}) => {
  const {frame, durFrames} = useScene();
  // entry: the desk drops in from above over the outgoing shot (the reference's sheet drop, landing side)
  const opening = open && frame < 9;
  const down = (opening ? -sheetDrop(8 - frame) : 0) + (drop ? sheetDrop(frame - durFrames + 9) : 0);
  const incoming = exchange ? incomingLift(frame) : 0;
  return (
    <>
      {opening && before}
      {down > 0 && after}
      <AbsoluteFill
        style={{
          overflow: 'hidden',
          isolation: 'isolate',
          background: '#d9cdbf',
          transform: `translateY(${down}px)`,
        }}
      >
        <AbsoluteFill style={{background: '#d9cdbf'}}>
          <Img
            src={staticFile('textures/paper.jpg')}
            style={{width: '100%', height: '100%', opacity: 0.29, mixBlendMode: 'multiply'}}
          />
          <svg width="1920" height="1080" style={{position: 'absolute', inset: 0}}>
            <path d="M0 214 L1920 213 M0 992 L1920 989" stroke="#504335" strokeWidth="2" opacity=".105" />
            <Sketch d={slotA} transform={reverse ? 'translate(1678 0)' : 'translate(-25 -14)'} />
            <Sketch
              d={slotB}
              transform={reverse ? 'translate(-40 885) rotate(-11)' : 'translate(1600 791) rotate(15)'}
            />
            <Sketch
              d={slotC}
              transform={reverse ? 'translate(1580 122) rotate(-23)' : 'translate(46 178) rotate(-24)'}
            />
            <Ink color={(reverse ? SK.inkReverse : SK.ink)[0]} transform="translate(1852 982) rotate(36)" />
            <Ink color={(reverse ? SK.inkReverse : SK.ink)[1]} transform="translate(-36 179) rotate(41)" />
            {Array.from({length: 72}, (_, i) => (
              <circle
                key={i}
                cx={rand(i) * 1920}
                cy={rand(63 + i) * 1080}
                r={rand(75 + i) * 2.1}
                fill="#341b09"
                opacity={0.3 * rand(i)}
              />
            ))}
          </svg>
          <Grain opacity={0.032} />
          {exchange && frame < 24 && (
            <AbsoluteFill style={{transform: `translateY(${-exchangeLift(frame)}px)`}}>{before}</AbsoluteFill>
          )}
          <AbsoluteFill style={{transform: `translateY(${incoming}px)`}}>{children}</AbsoluteFill>
        </AbsoluteFill>
      </AbsoluteFill>
    </>
  );
};

// For original illustrated inserts. The drawing (SVG or transparent image)
// goes in the same paper plane as any small number slips.
export const DiagramPaper: React.FC<React.PropsWithChildren> = ({children}) => (
  <AbsoluteFill style={{background: '#407823', overflow: 'hidden'}}>
    <Img
      src={staticFile('textures/paper.jpg')}
      style={{position: 'absolute', width: '100%', height: '100%', mixBlendMode: 'multiply', opacity: 0.35}}
    />
    {children}
    <Grain opacity={0.09} />
  </AbsoluteFill>
);

export const DiagramPiece: React.FC<
  React.PropsWithChildren<{x: number; y: number; at: number; out?: number; from?: 'left' | 'right' | 'center'}>
> = ({x, y, at, out, from = 'center', children}) => {
  const {frame} = useScene();
  const cue = useCue();
  const f = frame - cue(at);
  const amount =
    track(f, [0, 2, 4, 6, 8], [0, 0.35, 0.78, 0.97, 1]) * (out === undefined ? 1 : 1 - prog(frame, cue(out), 6));
  const dx = from === 'left' ? -x - 450 : from === 'right' ? 2370 - x : 0;
  if (!amount) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) translateX(${dx * (1 - amount)}px) scale(${dx ? 1 : amount})`,
        transformOrigin: 'center',
      }}
    >
      {children}
    </div>
  );
};
