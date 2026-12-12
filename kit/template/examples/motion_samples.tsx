// The LEVEL to reach for number scenes, never a template to copy (producer 2026-12-12: each video invents its own
// motion design, see EDITING_RULES step 5). Imports are as from src/; these were the Crimea video's figures.
// Motion-graphic samples (producer 2026-12-12: "real motion graphics not simple chart").
// Three pieces on the Crimea figures: troops on a tilted relief map, a gas-pressure gauge, a ballot grid.
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, Easing} from 'remotion';
import {FONT, FPS} from './lib/core';

const CREAM = '#f2ead8';
const RED = '#d2362f';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

// OLD LOOK, do not copy: a floating serif figure over a small spaced-caps label is the rejected "every Claude edit"
// box style (producer 2026-12-12). Copy the MOTION level only; write figures on the scene's own things.
const Counter: React.FC<{value: number; label: string; color: string; x: number; y: number; frame: number; at: number; suffix?: string}> =
  ({value, label, color, x, y, frame, at, suffix = ''}) => {
    const p = interpolate(frame, [at, at + 12], [0, 1], clamp);
    return (
      <div style={{position: 'absolute', left: x, top: y, opacity: p, transform: `translateY(${(1 - p) * 20}px)`}}>
        <div style={{fontFamily: FONT.didone, fontWeight: 900, fontSize: 96, lineHeight: 1, color, fontVariantNumeric: 'tabular-nums'}}>{fmt(value)}{suffix}</div>
        <div style={{fontFamily: FONT.cond, fontSize: 30, letterSpacing: 2, color: CREAM, marginTop: 6, textTransform: 'uppercase'}}>{label}</div>
      </div>
    );
  };

// ---------------------------------------------------------------- 1. troops on the land
const LON0 = 31.25, LAT1 = 47.6, PW = 3600, PPD = PW / 6.4, PH = 3.8 * PPD, TILT = 46;
const P = (lon: number, lat: number) => [(lon - LON0) * PPD, (LAT1 - lat) * PPD] as const;
const BASES = [[33.53, 44.6, 'Sevastopol'], [33.6, 44.72, ''], [34.1, 44.95, 'Simferopol'], [34.33, 44.84, ''], [35.38, 45.03, 'Feodosia']] as const;

const Soldier: React.FC<{color: string; h?: number}> = ({color, h = 92}) => (
  <svg width={h * 0.6} height={h} viewBox="0 0 30 50">
    <ellipse cx="15" cy="6" rx="7" ry="5" fill={color} />
    <circle cx="15" cy="10" r="4.5" fill={color} />
    <path d="M8 16 Q15 13 22 16 L23 32 L7 32 Z" fill={color} />
    <rect x="8" y="31" width="5.5" height="18" rx="2" fill={color} />
    <rect x="16.5" y="31" width="5.5" height="18" rx="2" fill={color} />
    <line x1="24" y1="10" x2="20" y2="36" stroke={color} strokeWidth="2.4" />
  </svg>
);

const Token: React.FC<{x: number; y: number; color: string; pop: number}> = ({x, y, color, pop}) => (
  <div style={{position: 'absolute', left: x, top: y, transformStyle: 'preserve-3d'}}>
    <div style={{position: 'absolute', left: -28, top: -10, width: 56, height: 20, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', opacity: pop}} />
    <div style={{position: 'absolute', left: -28, top: -92, transformOrigin: '50% 100%', transform: `rotateX(${-TILT}deg) scale(${pop})`}}>
      <Soldier color={color} />
    </div>
  </div>
);

export const TroopsMap: React.FC = () => {
  const frame = useCurrentFrame();
  const cam = interpolate(frame, [0, 240], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const scale = 0.84 + cam * 0.1;
  const rotZ = -3 + cam * 4;
  const ty = -230 - cam * 20;
  const blues = BASES.map(([lon, lat], i) => {
    const [x, y] = P(lon, lat);
    return {x, y, pop: spring({frame: frame - 26 - i * 6, fps: FPS, config: {damping: 11}})};
  });
  const reds = Array.from({length: 20}, (_, i) => {
    const b = BASES[i % 5];
    const ang = random(`a${i}`) * Math.PI * 2;
    const r = 0.09 + random(`r${i}`) * 0.07;
    const [tx, ty2] = P(b[0] + Math.cos(ang) * r * 1.3, b[1] + Math.sin(ang) * r);
    const [sx, sy] = P(37.15 + random(`s${i}`) * 0.25, 45.2 + random(`t${i}`) * 0.25);
    const start = 86 + i * 5;
    const t = interpolate(frame, [start, start + 44], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
    return {x: sx + (tx - sx) * t, y: sy + (ty2 - sy) * t, pop: interpolate(frame, [start - 6, start + 4], [0, 1], clamp), arrived: t >= 1};
  });
  const arrived = reds.filter((r) => r.arrived).length;
  const [kx, ky] = P(36.55, 45.33);
  const arrows = [[34.35, 45.05], [33.75, 44.78], [35.45, 45.12]].map(([lon, lat], i) => {
    const [ex, ey] = P(lon, lat);
    const d = `M${kx},${ky} Q${(kx + ex) / 2},${Math.min(ky, ey) - 120} ${ex},${ey}`;
    const p = interpolate(frame, [70 + i * 8, 120 + i * 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    return {d, p};
  });
  return (
    <AbsoluteFill style={{background: '#07090b', perspective: 1500, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 960 - PW / 2, top: 540 - PH / 2, width: PW, height: PH, transformStyle: 'preserve-3d',
        transform: `translateY(${ty}px) rotateX(${TILT}deg) scale(${scale}) rotateZ(${rotZ}deg)`}}>
        <div style={{position: 'absolute', inset: 0, backgroundImage: `url(${staticFile('maps/s2/crimea.jpg')})`,
          backgroundSize: `${PPD * 10}px ${PPD * 4.5}px`, backgroundPosition: `${-(LON0 - 30.5) * PPD}px ${-(48.3 - LAT1) * PPD}px`,
          filter: 'saturate(0.55) brightness(0.72) contrast(1.1)'}} />
        <svg width={PW} height={PH} style={{position: 'absolute', inset: 0}}>
          {arrows.map((a, i) => (
            <path key={i} d={a.d} fill="none" stroke={RED} strokeWidth={14} strokeLinecap="round" strokeDasharray="1 0"
              pathLength={1} style={{strokeDasharray: `${a.p} 1`, opacity: 0.85}} />
          ))}
        </svg>
        {BASES.filter((b) => b[2]).map(([lon, lat, name]) => {
          const [x, y] = P(lon, lat);
          const p = interpolate(frame, [20, 34, 92, 104], [0, 1, 1, 0], clamp);
          return (
            <div key={name} style={{position: 'absolute', left: x, top: y + 34, transform: 'translateX(-50%)', opacity: p, boxShadow: '0 6px 14px rgba(0,0,0,0.5)',
              fontFamily: FONT.type, fontSize: 56, color: '#111', background: CREAM, padding: '2px 14px', whiteSpace: 'nowrap'}}>{name}</div>
          );
        })}
        {blues.map((b, i) => <Token key={`b${i}`} x={b.x} y={b.y} color={CREAM} pop={b.pop} />)}
        {reds.map((r, i) => <Token key={`r${i}`} x={r.x} y={r.y} color={RED} pop={r.pop} />)}
      </div>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(0,0,0,0.75) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 28%)'}} />
      <Counter value={5000} label="Ukraine, combat-ready" color={CREAM} x={90} y={800} frame={frame} at={40} />
      <Counter value={arrived * 1000} label="Russian troops in Crimea" color={RED} x={1340} y={800} frame={frame} at={90} />
      <div style={{position: 'absolute', right: 70, top: 80, fontFamily: FONT.type, fontSize: 24, color: CREAM, opacity: 0.8}}>each figure = 1,000 troops</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. gas gauge
const V2A = (v: number) => -135 + (v / 400) * 270;
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};
const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0},${y0} A${r},${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x1},${y1}`;
};

export const GasGauge: React.FC = () => {
  const frame = useCurrentFrame();
  const up = spring({frame: frame - 18, fps: FPS, config: {damping: 7, stiffness: 60}});
  const down = spring({frame: frame - 112, fps: FPS, config: {damping: 9, stiffness: 70}});
  const v = 330 * up - 100 * down;
  const C = 450, R = 360;
  const yaw = interpolate(frame, [0, 240], [-24, -8], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const push = interpolate(frame, [0, 240], [1.06, 1.16], clamp);
  const ghost = interpolate(frame, [112, 124], [0, 0.4], clamp);
  const cut = interpolate(frame, [128, 160], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const tag = spring({frame: frame - 150, fps: FPS, config: {damping: 12}});
  const digits = fmt(Math.max(0, v)).padStart(3, '0');
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <Img src={staticFile('photos/c_gas.jpg')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${push})`, filter: 'blur(7px) brightness(0.42) saturate(0.6)'}} />
      <div style={{position: 'absolute', left: 1000, top: 110, width: 900, height: 900, perspective: 1800}}>
        <div style={{width: 900, height: 900, transform: `rotateY(${yaw}deg) rotateX(6deg)`, transformStyle: 'preserve-3d', filter: 'drop-shadow(0 40px 40px rgba(0,0,0,0.7))'}}>
          <svg width={900} height={900} viewBox="0 0 900 900">
            <defs>
              <radialGradient id="bez" cx="35%" cy="30%"><stop offset="0" stopColor="#d9d9d4" /><stop offset="0.6" stopColor="#7a7a74" /><stop offset="1" stopColor="#2b2b28" /></radialGradient>
              <radialGradient id="face" cx="45%" cy="40%"><stop offset="0" stopColor="#f4ecd9" /><stop offset="1" stopColor="#d8ccb0" /></radialGradient>
            </defs>
            <circle cx={C} cy={C} r={440} fill="url(#bez)" />
            <circle cx={C} cy={C} r={404} fill="#1b1b19" />
            <circle cx={C} cy={C} r={396} fill="url(#face)" />
            <path d={arcPath(C, C, R - 8, V2A(300), V2A(400))} stroke="#b9a88a" strokeWidth={26} fill="none" />
            {Array.from({length: 41}, (_, i) => {
              const a = V2A(i * 10);
              const major = i % 5 === 0;
              const [x0, y0] = polar(C, C, R + 14, a);
              const [x1, y1] = polar(C, C, R - (major ? 34 : 14), a);
              const [lx, ly] = polar(C, C, R - 74, a);
              return (
                <g key={i}>
                  <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#1f1b16" strokeWidth={major ? 6 : 2.5} />
                  {major && <text x={lx} y={ly + 14} textAnchor="middle" fontFamily={FONT.didone} fontWeight={700} fontSize={38} fill="#1f1b16">{i * 10}</text>}
                </g>
              );
            })}
            <path d={arcPath(C, C, R - 8, V2A(230), V2A(230 + 100 * (1 - cut) + 100 * cut * 1))} stroke={RED} strokeWidth={26} fill="none" opacity={cut} />
            <text x={C} y={C + 150} textAnchor="middle" fontFamily={FONT.type} fontSize={28} fill="#1f1b16">$ per 1,000 m³</text>
            <rect x={C - 105} y={C + 175} width={210} height={74} rx={6} fill="#111" />
            {digits.split('').map((d, i) => (
              <text key={i} x={C - 66 + i * 66} y={C + 232} textAnchor="middle" fontFamily={FONT.didone} fontWeight={700} fontSize={56} fill={CREAM}>{d === ',' ? '' : d}</text>
            ))}
            <g transform={`rotate(${V2A(330)} ${C} ${C})`} opacity={ghost}>
              <path d={`M${C - 9},${C} L${C},${C - R + 30} L${C + 9},${C} Z`} fill="#1f1b16" />
            </g>
            <g transform={`rotate(${V2A(Math.max(0, v))} ${C} ${C})`}>
              <path d={`M${C - 13},${C + 40} L${C},${C - R + 22} L${C + 13},${C + 40} Z`} fill={RED} />
            </g>
            <circle cx={C} cy={C} r={34} fill="#2b2b28" /><circle cx={C} cy={C} r={14} fill="#9a9a94" />
            <path d={arcPath(C, C, 372, -70, 20)} stroke="#fff" strokeWidth={22} fill="none" opacity={0.12} strokeLinecap="round" />
          </svg>
        </div>
      </div>
      <Counter value={330} label="Before the pact" color={CREAM} x={90} y={420} frame={frame} at={40} suffix="" />
      <div style={{position: 'absolute', left: 90, top: 420, fontFamily: FONT.didone, fontWeight: 900, fontSize: 96, color: CREAM, opacity: 0}} />
      <Counter value={230} label="After, April 2010" color={RED} x={90} y={640} frame={frame} at={118} />
      <div style={{position: 'absolute', left: 330, top: 650, fontFamily: FONT.hand, fontWeight: 700, fontSize: 64, color: RED,
        transform: `rotate(-6deg) scale(${tag})`, transformOrigin: 'left center'}}>−$100</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. ballot grid
export const BallotGrid: React.FC = () => {
  const frame = useCurrentFrame();
  const order = Array.from({length: 100}, (_, i) => i).sort((a, b) => random(`o${a}`) - random(`o${b}`));
  const rank = new Map(order.map((v, i) => [v, i]));
  const cam = interpolate(frame, [0, 240], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const voted = (i: number) => (rank.get(i) ?? 99) < 50;
  const redRank = (i: number) => (rank.get(i) ?? 99) < 30;
  const dropped = order.slice(0, 50).filter((_, k) => frame >= 22 + k * 1.7 + 8).length;
  const flipped = order.slice(0, 30).filter((_, k) => frame >= 138 + k * 1.6 + 10).length;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 60% 50%, #23201c 0%, #0a0908 75%)', perspective: 1700, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 1230 - 430, top: 520 - 520, width: 860, height: 1040, transformStyle: 'preserve-3d',
        transform: `rotateX(${56 - cam * 6}deg) rotateZ(${-30 + cam * 14}deg) scale(${0.74 + cam * 0.08})`}}>
        {Array.from({length: 100}, (_, i) => {
          const x = (i % 10) * 86, y = Math.floor(i / 10) * 104;
          const k = rank.get(i) ?? 0;
          const d = voted(i) ? spring({frame: frame - 22 - k * 1.7, fps: FPS, config: {damping: 14, stiffness: 120}}) : 0;
          const f = redRank(i) ? interpolate(frame, [138 + k * 1.6, 148 + k * 1.6], [0, 180], {...clamp, easing: Easing.inOut(Easing.quad)}) : 0;
          return (
            <div key={i} style={{position: 'absolute', left: x, top: y, width: 72, height: 92, transformStyle: 'preserve-3d'}}>
              <div style={{position: 'absolute', inset: 0, border: '2px dashed rgba(242,234,216,0.22)', borderRadius: 4}} />
              {voted(i) && (
                <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', opacity: d > 0.01 ? 1 : 0,
                  transform: `translateZ(${(1 - d) * 700}px) rotateY(${f}deg)`}}>
                  <div style={{position: 'absolute', inset: 0, background: '#efe7d3', borderRadius: 4, backfaceVisibility: 'hidden',
                    boxShadow: '0 6px 10px rgba(0,0,0,0.5)', padding: 8}}>
                    {[0, 1, 2].map((r) => <div key={r} style={{height: 5, background: '#b8ad96', margin: '7px 0', width: r === 1 ? '70%' : '90%'}} />)}
                    <div style={{width: 18, height: 18, border: '2px solid #1f1b16', marginTop: 10}} />
                  </div>
                  <div style={{position: 'absolute', inset: 0, background: RED, borderRadius: 4, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)',
                    boxShadow: '0 6px 10px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <svg width={34} height={34} viewBox="0 0 24 24"><path d="M4 12 L10 18 L20 6" stroke={CREAM} strokeWidth={3.5} fill="none" /></svg>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Counter value={dropped} suffix="%" label="Turnout" color={CREAM} x={90} y={460} frame={frame} at={24} />
      <Counter value={dropped ? (flipped / 50) * 100 : 0} suffix="%" label="Of them chose Russia" color={RED} x={90} y={680} frame={frame} at={136} />
      <div style={{position: 'absolute', left: 92, top: 900, fontFamily: FONT.type, fontSize: 24, color: CREAM, opacity: 0.75}}>each card = 1% of voters</div>
    </AbsoluteFill>
  );
};
