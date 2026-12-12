// Big type never leaves the frame (producer 2026-12-12 Crimea 0:30: "228 billion rubles" ran off the right edge).
// The block is laid out at its natural width (width: max-content), measured, and scaled down to the room it has
// between its anchor and the frame edge (60 px margin). Measuring the final text keeps the size steady while a
// number counts up.
import React from 'react';

export const roomFor = (x: number, anchor: 'left' | 'center' | 'right') =>
  anchor === 'center' ? 2 * Math.min(x, 1920 - x) - 120 : anchor === 'left' ? 1860 - x : x - 60;

/** [ref to put on the block to measure, scale to apply] */
export const useFit = (room: number): [React.RefObject<HTMLDivElement | null>, number] => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [k, setK] = React.useState(1);
  React.useLayoutEffect(() => {
    const w = ref.current?.offsetWidth ?? 0;
    const next = w > room && room > 0 ? room / w : 1;
    if (Math.abs(next - k) > 0.002) setK(next);
  });
  return [ref, k];
};
