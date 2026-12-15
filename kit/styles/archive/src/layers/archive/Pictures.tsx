import React from 'react';
import {Easing, Img, staticFile} from 'remotion';
import {prog} from '../../lib/core';
import {pageLift, portraitLift, separate, track} from './motion';
import {useCue, useScene} from '../../lib/scene';
import {Binder, Clip, Grain} from './Paper';
import {Caption, PencilRing} from './Caption';

const folders = {
  index: {
    color: '#575456',
    edge: '0 0,27% 0,27% 3%,97% 3%,97% 9%,100% 9%,100% 40%,97% 40%,97% 50%,100% 50%,100% 84%,97% 84%,97% 100%,0 100%',
  },
  double: {color: '#40472e', edge: '0 5%,2% 4%,3% 0,32% 0,33% 5%,66% 5%,68% 0,97% 0,98% 4%,100% 5%,100% 100%,0 100%'},
  binder: {color: '#33462f', edge: '0 0,94% 0,96% .5%,97% 2%,97% 64%,100% 66%,100% 99%,98% 100%,0 100%'},
  record: {
    color: '#542335',
    edge: '0 0,20% 0,20.5% 2%,21% 0,40% 0,40.5% 1.5%,41% 0,77% 0,78% 3%,79% 0,100% 0,100% 100%,0 100%',
  },
  punched: {color: '#686d7e', edge: '0 4%,100% 4%,100% 100%,0 100%'},
  plain: {color: '#e4d7c6', edge: '0 0,100% 0,100% 100%,0 100%'},
};

type MountProps = {
  src: string;
  // x/y locate the photo centre, w/h describe the visible image inside the mat.
  x?: number;
  y?: number;
  w: number;
  h: number;
  folder?: keyof typeof folders;
  at?: number;
  out?: number;
  from?: 'bottom' | 'left' | 'right' | 'still';
  move?: {at: number; x?: number; y?: number; scale?: number; frames?: number};
  clip?: boolean;
  lift?: 'portrait' | 'page' | 'layered';
  focus?: string;
  children?: React.ReactNode;
};

const Sleeve: React.FC<{wide: boolean}> = ({wide}) => (
  <div
    style={{
      position: 'absolute',
      inset: wide ? '-6% -22% -9% -12%' : '-9% -8% -10% -9%',
      transform: 'rotate(.32deg)',
      background: '#aa9e8d38',
      boxShadow: 'inset 4px 0 7px #77655630, inset -5px 0 3px #fff3e23d, 3px 4px 6px #52412f17',
      border: '2px solid #fff9e829',
    }}
  >
    <div
      style={{
        position: 'absolute',
        bottom: 3,
        left: 9,
        right: 7,
        height: 6,
        borderBlock: '1px solid #fffae848',
        background: 'repeating-linear-gradient(90deg, #fff8df55 0 1px, transparent 1px 5px)',
      }}
    />
    <Grain opacity={0.065} />
  </div>
);

export const Mount: React.FC<MountProps> = ({
  src,
  w,
  h,
  x = 960,
  y = 540,
  folder = 'index',
  at,
  out,
  move,
  from = 'bottom',
  lift = folder === 'binder' || folder === 'record' ? 'portrait' : 'page',
  clip = folder === 'index',
  focus,
  children,
}) => {
  const cue = useCue();
  const {frame} = useScene();
  const f = at === undefined ? frame : frame - cue(at);
  if (f < 0 || (out !== undefined && frame >= cue(out) + 18)) return null;
  const enter = prog(f, 0, 20, separate);
  const leave = out === undefined ? 0 : prog(frame, cue(out), 18, Easing.in(Easing.quad));
  const pan = move ? prog(frame, cue(move.at), move.frames ?? 20, separate) : 0;
  const scale = 1 + ((move?.scale ?? 1) - 1) * pan;
  const dx = from === 'left' ? -x - w * 0.65 : from === 'right' ? 1920 - x + w * 0.65 : 0;
  const layered = from === 'bottom' && lift === 'layered';
  const rise =
    lift === 'portrait'
      ? portraitLift(f)
      : lift === 'page'
        ? pageLift(f)
        : track(f, [0, 6, 9, 12, 15, 18, 22], [1190, 855, 510, 225, 85, 23, 0]);
  const lag = layered ? track(f, [0, 6, 9, 12, 15, 18, 22], [0, 270, 350, 212, 71, 13, 0]) : 0;
  const cx = x + dx * (1 - enter) + ((move?.x ?? x) - x) * pan;
  const cy = y + (from === 'bottom' ? rise : 0) + ((move?.y ?? y) - y) * pan - leave * (y + h * 0.7);
  const {color, edge} = folders[folder];
  const punched = folder === 'punched' || folder === 'record';
  const mat = Math.round(Math.min(w, h) * 0.029);
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - w / 2,
        top: cy - h / 2,
        width: w,
        height: h,
        transform: `scale(${scale})`,
      }}
    >
      {folder !== 'record' && <Sleeve wide={folder === 'binder'} />}
      <div
        style={{
          position: 'absolute',
          inset: folder === 'binder' ? '-4.5% -17% -5% -7%' : '-7% -7% -5% -6%',
          transform: folder === 'record' ? 'rotate(.7deg)' : 'rotate(-.27deg)',
          background: color,
          clipPath: `polygon(${edge})`,
        }}
      >
        {folder === 'binder' && (
          <div style={{position: 'absolute', inset: '0 auto 0 1.4%', width: 6, borderInline: '2px solid #10170c5c'}} />
        )}
        <Grain />
      </div>
      {folder === 'plain' && (
        <div
          style={{
            position: 'absolute',
            right: '-7.3%',
            top: '48%',
            width: '6%',
            height: '21%',
            borderRadius: '0 12px 12px 0',
            background: '#934628',
          }}
        />
      )}
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${lag}px)`}}>
        {punched && (
          <div
            style={{
              position: 'absolute',
              top: '-5%',
              right: '-5.7%',
              bottom: '-4.2%',
              width: '9%',
              background: '#e3d6c3',
              transform: 'rotate(.5deg)',
            }}
          >
            {Array.from({length: 17}, (_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: `${3 + i * 5.5}%`,
                  right: '16%',
                  width: '24%',
                  height: i % 3 ? '1.5%' : '2.7%',
                  background: color,
                  opacity: 0.8,
                  borderRadius: 9,
                }}
              />
            ))}
          </div>
        )}
        {folder === 'record' && (
          <div
            style={{
              position: 'absolute',
              inset: '-3% 1% -4% -4%',
              background: '#d3c7b5',
              transform: 'rotate(-.7deg)',
              boxShadow: '-2px 6px 0 #79798b',
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            inset: -mat,
            background: '#ebdfcc',
            boxShadow: '-2px 1px 2px #27190865, 1px 3px 7px #261d1430',
          }}
        >
          <Grain />
        </div>
        <Img
          src={staticFile('photos/' + src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: focus,
            filter: 'saturate(.8) sepia(.19) contrast(.96) brightness(.98)',
          }}
        />
        <div style={{position: 'absolute', inset: 0, background: '#ae85671a'}} />
        <Grain opacity={0.045} />
        {children}
        {clip && <Clip height={Math.min(h * 0.19, 146)} right={w * 0.024} top={-mat - 8} />}
        {folder === 'binder' && <Binder />}
      </div>
    </div>
  );
};

// Children of Mount use the photo's own coordinate system, including during moves.
export const Mark: React.FC<{
  at: number;
  left: number;
  top: number;
  w: number;
  h: number;
  circle?: boolean;
  frames?: number;
}> = ({at, left, top, w, h, circle, frames = circle ? 10 : 12}) => {
  const cue = useCue();
  const {frame} = useScene();
  const sweep = prog(frame, cue(at), frames, Easing.linear);
  return (
    <div style={{position: 'absolute', left, top, width: w, height: h, mixBlendMode: 'multiply'}}>
      {circle ? (
        <PencilRing progress={sweep} width={4.5} />
      ) : (
        <div
          style={{width: `${sweep * 100}%`, height: '100%', background: '#a8b3ccbd', transform: 'rotate(-.35deg)'}}
        />
      )}
    </div>
  );
};

type SpreadProps = {
  first: Pick<MountProps, 'src' | 'w' | 'h' | 'focus'>;
  second: Pick<MountProps, 'src' | 'w' | 'h' | 'focus'>;
  at: number;
  layout: 'overlap' | 'columns';
  children?: React.ReactNode;
};

// The reveal opens up the space for the next subject. Keep captions outside
// this group when they should stay pinned to the page as the pictures separate.
export const Spread: React.FC<SpreadProps> = ({first, second, at, layout, children}) => {
  const cue = useCue();
  const {frame} = useScene();
  if (layout === 'columns') {
    return (
      <>
        <Mount {...first} folder="punched" move={{at, x: 386}} />
        <Mount {...second} folder="double" at={at} x={1260} y={513} from="right">
          {children}
        </Mount>
      </>
    );
  }
  // With the smaller print tucked underneath, the sheets can travel apart
  // immediately. Both stop on the same frame and preserve their overlap.
  const pan = prog(frame, cue(at), 19, separate);
  return (
    <>
      {pan > 0 && (
        <Mount {...second} folder="plain" x={960 - 416 * pan} y={540 + 164 * pan} from="still">
          {children}
        </Mount>
      )}
      <Mount {...first} folder="index" clip={false} from="still" move={{at, x: 1382, y: 416, scale: 0.8, frames: 19}} />
    </>
  );
};

// A scalloped print in a small sleeve at the foot of a live shot.
export const StampInset: React.FC<{src: string; at: number; out?: number; text: string; x?: number; y?: number}> = ({
  src,
  at,
  out,
  text,
  x = 105,
  y = 483,
}) => {
  const cue = useCue();
  const {frame} = useScene();
  const f = frame - cue(at);
  const leave = out === undefined ? -1 : frame - cue(out);
  if (f < 0 || leave >= 7) return null;
  const slide = track(f, [0, 1, 2, 4, 6, 8, 10, 12], [1, 0.84, 0.64, 0.4, 0.19, 0.065, 0.012, 0]);
  const exit = track(leave, [0, 1, 2, 3, 4, 5, 6, 7], [0, 0.012, 0.055, 0.125, 0.26, 0.46, 0.74, 1]);
  const dx = -(slide + exit) * (x + 442);
  const blur = Math.min(5, (slide + exit) * 11);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 416,
        height: 537,
        transform: `translateX(${dx}px) rotate(${slide * 5}deg)`,
        filter: blur ? `blur(${blur}px)` : undefined,
        background: '#473f36b0',
        border: '5px double #e4d8c6b8',
        boxShadow: 'inset 7px 3px 4px #f4ede868, 2px 3px 5px #1a161154',
      }}
    >
      <Grain opacity={0.21} />
      <div
        style={{
          position: 'absolute',
          inset: '35px 22px 45px',
          background: '#eadcc6',
          mask: 'radial-gradient(circle at 0 50%, transparent 8px, black 9px) left/51% 29px repeat-y, radial-gradient(circle at 100% 50%, transparent 8px, black 9px) right/51% 29px repeat-y',
        }}
      >
        <Img
          src={staticFile('photos/' + src)}
          style={{
            position: 'absolute',
            inset: '21px 28px',
            width: 'calc(100% - 56px)',
            height: 340,
            objectFit: 'cover',
            objectPosition: 'center top',
            filter: 'sepia(.25)',
          }}
        />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 24,
          top: 16,
          width: 90,
          height: 29,
          background: '#d6c7ad',
          transform: 'rotate(5deg)',
          border: '7px solid #e6dac6',
          backgroundImage:
            'repeating-linear-gradient(90deg,#403730 0 2px,transparent 2px 4px,#403730 4px 9px,transparent 9px 13px,#403730 13px 14px,transparent 14px 18px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 30,
          left: 21,
          height: 28,
          width: 350,
          background: '#ded3c2',
          transform: 'rotate(-1deg)',
          borderBottom: '9px solid #495069',
        }}
      />
      <Caption tone="slip" text={text} at={at} x={204} y={448} size={51} minWidth={370} />
    </div>
  );
};
