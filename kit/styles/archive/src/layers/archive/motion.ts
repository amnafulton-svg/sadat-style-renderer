import {Easing, interpolate} from 'remotion';

// Positions sampled at 25 fps. Interpolate between observations, and lock the
// last value so the lettering and the edges of held prints stay sharp.
export const track = (f: number, frames: number[], values: number[]) =>
  interpolate(f, frames, values, {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export const separate = Easing.bezier(0.58, 0, 0.42, 1);

// The registration of the photograph and the backing depends on the mount.
export const portraitLift = (f: number) =>
  track(f, [0, 4, 8, 11, 14, 17, 20, 23, 26, 30], [774, 738, 672, 576, 432, 270, 138, 60, 18, 0]);

export const pageLift = (f: number) =>
  track(f, [0, 2, 5, 8, 12, 16, 20, 25, 29], [548, 345, 216, 132, 72, 42, 24, 6, 0]);

// Shared motion of the outgoing print and its labels. The incoming file
// catches up from below as the first one accelerates out of frame.
export const exchangeLift = (f: number) =>
  track(f, [0, 3, 6, 9, 12, 15, 18, 21, 24], [0, 12, 60, 150, 306, 528, 762, 996, 1200]);

export const incomingLift = (f: number) =>
  track(f, [0, 9, 12, 15, 18, 21, 24, 27, 30, 33], [1210, 1140, 964, 732, 486, 264, 120, 42, 6, 0]);

export const sheetDrop = (f: number) => track(f, [0, 1, 2, 3, 4, 5, 6, 7, 8], [0, 6, 18, 48, 102, 186, 330, 570, 1080]);
