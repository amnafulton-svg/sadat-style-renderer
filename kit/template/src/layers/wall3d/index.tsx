import React, {useLayoutEffect} from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {OnDark, rand, W, H} from '../../lib/core';
import {useScene} from '../../lib/scene';
import {lighting, PrintLight, Variant} from './light';
import {Surface} from './Surface';
import {Studio} from './Studio';

// Remotion bundles with webpack. Restrict its optional context to this one
// file so removing the switch also builds, without bundling the other JSON.
declare const require: {
  context(path: string, recursive: boolean, match: RegExp): {
    keys(): string[];
    (name: string): {variant?: string; wall?: string; desk?: string};
  };
};
const config = require.context('../../lib', false, /^\.\/bg3d\.json$/);
// producer 2026-12-15: walls (ConcreteWall) = A lit grid wall, desk scenes (Desk) = B wood desk from above.
// {"wall": "", "desk": ""} (or no file) brings back the flat grid textures; {"variant": "X"} sets both.
const cfg = (config.keys().length ? config('./bg3d.json') : {}) as {variant?: string; wall?: string; desk?: string};
const pick = (c?: string): Variant | null => (c === 'A' || c === 'B' || c === 'C' || c === 'D' ? c : null);
export const wallVariant = pick(cfg.wall ?? cfg.variant);
export const deskVariant = pick(cfg.desk ?? cfg.variant);

type Shot = {seed: number; t: number; light: ReturnType<typeof lighting>};

const Camera: React.FC<Shot> = ({seed, t, light: {variant, side}}) => {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    const pan = side * (t - 0.5);
    const yaw = rand(seed + 1) - 0.5;
    const tilt = rand(seed + 4);
    if (variant === 'D') {
      // The XY plane becomes the floor. Truck and dolly together, keeping
      // the vanishing point steady as the foreground passes the camera.
      camera.up.set(0, 0, 1);
      camera.position.set(yaw * 2.4 + pan * 0.15, -5.8 + t * 0.17, 1.3 + tilt * 0.48);
      camera.lookAt(pan * 0.15, 0.9 + t * 0.17, 0);
    } else {
      camera.up.set(0, 1, 0);
      const y = variant === 'B' ? -1.65 - tilt : (tilt - 0.5) * 1.3;
      camera.position.set(yaw * 1.8 + pan * 0.24, y + t * 0.06, 8.3 - t * 0.14);
      camera.lookAt(pan * 0.19, t * 0.05, 0);
      camera.rotateZ(yaw * (variant === 'B' ? 0.18 : 0.044));
    }
  }, [camera, seed, t, side, variant]);
  return null;
};

export const Wall3D: React.FC<{
  variant: Variant; seed: number; dim?: number; children?: React.ReactNode;
}> = ({variant, seed, dim = 0, children}) => {
  const {frame, durFrames} = useScene();
  // Cap the speed even for very short inserts.
  const t = Math.max(0, Math.min(1, frame / Math.max(150, durFrames)));
  const light = lighting(variant, seed, t);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#112637'}}>
      <AbsoluteFill style={{pointerEvents: 'none', filter: dim ? `brightness(${1 - dim})` : undefined}}>
        <ThreeCanvas width={W} height={H} dpr={1} gl={{antialias: false, alpha: false}}
          camera={{fov: 38, near: 0.1, far: 100}}>
          <Camera seed={seed} t={t} light={light} />
          {variant === 'C' ? <Studio seed={seed} light={light} /> : <Surface seed={seed} light={light} />}
        </ThreeCanvas>
      </AbsoluteFill>
      <OnDark.Provider value={true}>
        <PrintLight.Provider value={light}>{children}</PrintLight.Provider>
      </OnDark.Provider>
    </AbsoluteFill>
  );
};
