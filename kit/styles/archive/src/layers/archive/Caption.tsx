import React from 'react';
import {loadFont} from '@remotion/google-fonts/CrimsonText';
import {Easing, Img, staticFile} from 'remotion';
import {track} from './motion';
import {prog} from '../../lib/core';
import {useCue, useScene} from '../../lib/scene';
import {Clip, Grain} from './Paper';

const {fontFamily} = loadFont('normal', {weights: ['700'], subsets: ['latin', 'latin-ext']});
const stock = {brick: '#863e2c', olive: '#3e452e', kraft: '#795b38'};
const tear = 'polygon(0 1%,100% 0,98% 20%,98.5% 34%,98% 63%,99% 100%,0 99%,1% 73%,.5% 60%,1% 53%,.4% 29%)';

export const PencilRing: React.FC<{progress: number; blue?: boolean; width?: number}> = ({
  progress,
  blue,
  width = 2.6,
}) =>
  progress <= 0 ? null : (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 400 80"
      preserveAspectRatio="none"
      style={{position: 'absolute', inset: 0}}
    >
      <path
        d="M136 8 C287 -7 414 20 391 49 C370 78 90 83 21 59 C-38 36 71 8 207 8 C307 8 406 24 390 47 C367 77 103 81 30 58 C-39 37 86 13 174 11"
        pathLength={1}
        strokeDasharray={`${progress} 2`}
        stroke={blue ? '#94b0df' : '#a32246'}
        strokeWidth={width}
        strokeLinecap="round"
        fill="none"
        opacity={blue ? 0.77 : 0.47}
      />
    </svg>
  );

type CaptionProps = {
  text: string;
  at: number;
  out?: number;
  change?: {at: number; text: string};
  x?: number;
  y?: number;
  anchor?: 'left' | 'center' | 'right';
  tone?: keyof typeof stock | 'slip' | 'film';
  size?: number;
  minWidth?: number;
  circle?: boolean;
  revealFrames?: number;
  // A short date is often typeset on the tab before it rises.
  printed?: boolean;
  count?: {to: number; frames?: number};
};

// A single slip. Both readings occupy the same grid cell, keeping the folder
// and its clip still during a change of wording.
export const Caption: React.FC<CaptionProps> = ({
  text,
  at,
  out,
  change,
  x = 960,
  y = 942,
  anchor = 'center',
  tone = 'brick',
  size = 76,
  minWidth,
  circle = false,
  revealFrames = 14,
  printed = false,
  count,
}) => {
  const cue = useCue();
  const {frame} = useScene();
  const f = frame - cue(at);
  const exit = out === undefined ? -1 : frame - cue(out);
  if (f < 0 || exit >= 8) return null;
  const film = tone === 'film';
  const slip = tone === 'slip';
  const height = size * (slip ? 1.33 : film ? 1.72 : 1.95);
  const approach = circle
    ? track(f, [0, 1, 2, 3, 4, 5, 6], [224, 126, 66, 36, 18, 6, 0])
    : track(f, [0, 1, 2, 4, 7, 11, 14], [114, 78, 60, 36, 18, 6, 0]);
  const leave = track(exit, [0, 1, 2, 3, 4, 5, 6], [0, 0.02, 0.08, 0.19, 0.37, 0.66, 1]);
  const dy = film || slip ? 0 : approach + leave * (1080 - y + height);
  const show = printed || slip || film || circle ? 1 : prog(f + 1, 0, revealFrames, Easing.linear);
  const stripe = printed ? 1 : prog(f, circle ? 3 : 9, circle ? 8 : 10, Easing.linear);
  // One travelling edge replaces the reading while the folder stays fixed.
  // Leave a narrow gutter at the join so two partial glyphs cannot touch.
  const swap = change ? prog(frame, cue(change.at), 6, Easing.linear) : 0;
  // Clear a year before any digit of its replacement can meet it.
  const numbers = change && /\d/.test(text) && /\d/.test(change.text);
  const clear = swap > 0 ? Math.min(1, swap * (numbers ? 2 : 1) + 0.075) : 0;
  const ring = prog(f, circle ? 10 : 4, circle ? 9 : 12, Easing.linear);
  const opacity = film ? prog(f, 0, 8, Easing.linear) * (1 - prog(exit, 0, 8, Easing.linear)) : 1;
  const reading = count
    ? text.replace(/\d+/, String(Math.round(count.to * prog(f, 0, count.frames ?? 18, Easing.out(Easing.cubic)))))
    : text;
  const inset = slip || film ? 0 : height * 0.11;
  const pad = size * (slip ? 0.28 : circle || film ? 0.98 : 0.6);
  const offset = {center: '-50%', left: '0%', right: '-100%'}[anchor];
  const label = (value: string, start: number, end: number) => (
    <div
      style={{
        gridArea: '1 / 1',
        clipPath: `inset(0 ${100 - end * 100}% 0 ${start * 100}%)`,
        textAlign: 'center',
        whiteSpace: 'pre',
        fontFamily,
        fontWeight: 700,
        fontSize: size,
        lineHeight: '1.2em',
        color: film ? '#fff7ed' : '#070609',
        letterSpacing: '0.006em',
        fontVariantNumeric: 'lining-nums',
        textShadow: film ? '0 1px 5px #261d18' : undefined,
      }}
    >
      {value}
    </div>
  );
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 'max-content',
        minWidth,
        height,
        opacity,
        transform: `translate(${offset}, -50%) translateY(${dy}px)`,
        filter: film
          ? `blur(${(1 - opacity) * 8}px)`
          : `drop-shadow(1px 3px 2px #3725172b) blur(${circle ? Math.min(4, dy / 48) : 0}px)`,
      }}
    >
      {!film && !slip && (
        <>
          <svg
            viewBox="0 0 160 42"
            width={height * 1.18}
            height={height * 0.3}
            preserveAspectRatio="none"
            style={{position: 'absolute', left: '16%', bottom: '98%'}}
          >
            <path fill={stock[tone]} d="M0 42 C14 42 13 2 31 2 L130 2 C145 2 144 42 160 42Z" />
            <path
              stroke="#27170e"
              strokeWidth="1.5"
              opacity=".27"
              fill="none"
              d="M37 24 l8 -7 -3 9 10 -7 -2 6 12 -3 4 2 9 -5 -1 4 7 0 7 -6 -3 6 14 -2 4 4 13 -4 5 1"
            />
          </svg>
          <div style={{position: 'absolute', inset: 0, background: stock[tone]}} />
        </>
      )}
      <div
        style={{
          position: 'relative',
          height: '100%',
          transform: `translateY(${circle ? track(f, [0, 2, 4, 7], [155, 95, 29, 0]) : 0}px)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset,
            background: film ? 'rgba(39,35,34,.5)' : '#eadbc4',
            boxShadow: film ? undefined : 'inset 0 0 5px #69534242',
          }}
        />
        {film && (
          <Img
            src={staticFile('textures/paper.jpg')}
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              mixBlendMode: 'overlay',
              opacity: 0.46,
            }}
          />
        )}
        {!film && (
          <div style={{position: 'absolute', inset: slip ? '14% 4%' : '21% 5%', clipPath: tear}}>
            <div style={{height: '100%', width: `${stripe * 100}%`, background: '#b7b9c3'}} />
          </div>
        )}
        <Grain opacity={film ? 0.16 : 0.09} />
        {(circle || film) && (
          <div style={{position: 'absolute', inset: film ? '3% 4%' : '12% 8%'}}>
            <PencilRing progress={ring} blue={film} />
          </div>
        )}
        <div
          style={{position: 'relative', height: '100%', display: 'grid', alignItems: 'center', padding: `0 ${pad}px`}}
        >
          {label(reading, clear, show)}
          {change && label(change.text, 0, swap)}
        </div>
        {!film && !slip && tone !== 'olive' && (
          <Clip height={height * 0.72} left={circle ? height * 0.27 : height * 0.065} top={0} />
        )}
      </div>
    </div>
  );
};
