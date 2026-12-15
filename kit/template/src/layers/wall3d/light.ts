import {createContext} from 'react';
import {rand} from '../../lib/core';

export type Variant = 'A' | 'B' | 'C' | 'D';

// The wall and the top of the desk span about ten world units across the shot.
export const lighting = (variant: Variant, seed: number, t: number) => {
  const side = rand(seed) > 0.5 ? -1 : 1;
  const warm = rand(seed + 3);
  return {
    variant, side, warm,
    x: side * (2.9 + rand(seed + 2) - t * 1.65),
    y: 1.85 + rand(seed + 5) * 1.1 - t * 0.42,
    z: variant === 'B' ? 3.8 : 3.1,
  };
};

export const PrintLight = createContext<ReturnType<typeof lighting> | null>(null);

// Project the key through the paper onto the receiving surface. Keep offsets in
// the print's local axes so rotating a print doesn't rotate the light source.
export const printLighting = (key: ReturnType<typeof lighting>, x: number, y: number, rot: number) => {
  const flat = key.variant === 'B';
  const height = flat ? 6 : 16;
  const angle = rot * Math.PI / 180;
  const dx = ((x - 960) / 192 - key.x) * height / key.z;
  const dy = ((y - 540) / 192 + key.y) * height / key.z;
  const u = dx * Math.cos(angle) + dy * Math.sin(angle);
  const v = dy * Math.cos(angle) - dx * Math.sin(angle);
  const blur = flat ? 12 : 32;
  return {
    boxShadow: `${u}px ${v}px ${blur}px rgba(3,6,9,.62), ${u * 0.24}px ${v * 0.24}px ${blur * 0.24}px rgba(4,5,8,.55), 0 1px 1px #918678`,
    wash: `linear-gradient(${Math.atan2(u, -v)}rad, ${flat ? '#ffca7517' : '#fff1cb0a'}, transparent 32%, ${flat ? '#351a0d26' : '#0a213014'})`,
  };
};
