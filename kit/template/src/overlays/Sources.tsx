// Source numbers, top right, over every scene ("[17] Source in Description", the producer's reference video):
// the brackets come first, then the number, then the words type on while their spacing closes up; on the way out
// the brackets and number go first and the words fade off left to right. Times come from tools/sources.py -> sources.json.
import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame} from 'remotion';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';
import {nf} from '../lib/core';
import sources from '../lib/sources.json';

const POPPINS = loadPoppins('normal', {weights: ['600'], subsets: ['latin']}).fontFamily;
const WORDS = 'Source in Description';
const OUT = 12; // frames of the way out
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** where a tag goes when the top right corner holds a page or a title: an optional `place` on the tag's entry in
 *  src/lib/sources.json. stack = two short lines in the free margin beside a centred page; left/top = another
 *  corner; plate = a dark backing where the whole frame is printed matter */
type Place = {stack?: boolean; left?: number; top?: number; plate?: boolean};

const Tag: React.FC<{n: number[]; dur: number; place?: Place}> = ({n, dur, place = {}}) => {
  const f = useCurrentFrame();
  const out = f - (dur - OUT);
  const label = n.length > 1 ? WORDS.replace('Source', 'Sources') : WORDS;
  const num = n.join(', ');
  const on = f >= 3 && out < 0; // brackets and number together: never an empty "[ ]"
  const spacing = interpolate(f, [4, 18], [place.stack ? 0.08 : 0.32, 0.01], clamp);
  const size = place.stack ? 30 : 34;
  // anchored on its right edge (or its left one when moved left), so the opening letter-spacing grows into the frame,
  // never past its edge
  const anchor: React.CSSProperties = place.left !== undefined ? {left: place.left} : {right: 60};
  return (
    <div style={{position: 'absolute', ...anchor, top: place.top ?? 24, display: 'flex',
      flexDirection: place.stack ? 'column' : 'row', alignItems: place.stack ? 'flex-end' : 'baseline', gap: place.stack ? 0 : 12,
      fontFamily: POPPINS, fontWeight: 600, fontSize: size, lineHeight: 1.25, color: '#fff', whiteSpace: 'pre', maxWidth: 1800,
      padding: place.plate ? '6px 16px' : 0, borderRadius: 6, background: place.plate && out < OUT ? `rgba(12,10,8,${0.78 * interpolate(f, [0, 4], [0, 1], clamp)})` : 'none',
      textShadow: '0 2px 6px rgba(0,0,0,.75), 0 0 2px rgba(0,0,0,.6)', opacity: out >= OUT ? 0 : 1}}>
      <span style={{opacity: on ? 1 : 0}}>[{num}]</span>
      <span style={{letterSpacing: `${spacing}em`}}>
        {label.split('').map((ch, i) => {
          const inA = interpolate(f, [5 + i * 0.6, 8 + i * 0.6], [0, 1], clamp);
          const outA = interpolate(out, [1 + i * 0.35, 3 + i * 0.35], [1, 0], clamp);
          return <span key={i} style={{opacity: Math.min(inA, outA)}}>{ch}</span>;
        })}
      </span>
    </div>
  );
};

export const SourceTags: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    {(sources as {n: number[]; from: number; to: number; place?: Place}[]).filter((s) => s.n.length > 0).map((s, i) => {
      const dur = Math.max(OUT + 20, nf(s.to) - nf(s.from));
      return (
        <Sequence key={i} from={nf(s.from)} durationInFrames={dur} name={`source [${s.n.join(', ')}]`}>
          <Tag n={s.n} dur={dur} place={s.place} />
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
