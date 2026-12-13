// HOUSE map looks (producer picked them from the 2026-11-08 style samples, kit 2026-11-28):
//   relief: Natural Earth land colours, muted; dark: charcoal land + soft grey relief; globe: orthographic fly-in.
// All draw the borders and states of the map's own year (historical-basemaps 1914 / 1938 / 1945; modern from 1994).
import React, {useEffect, useRef, useState} from 'react';
import {Easing, Img, continueRender, delayRender, interpolate, spring, staticFile, useVideoConfig} from 'remotion';
import {geoArea, geoBounds, geoCentroid, geoContains, geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import landAtlas from 'world-atlas/land-50m.json';
import S1914 from '../mapdata/states_1914.json';
import S1938 from '../mapdata/states_1938.json';
import S1945 from '../mapdata/states_1945.json';
import L1914 from '../borders/lines_1914.json';
import L1938 from '../borders/lines_1938.json';
import L1945 from '../borders/lines_1945.json';
import type {CSSProperties, ReactNode} from 'react';
import type {Feature, FeatureCollection, Geometry, Polygon} from 'geojson';
import type {HistoricalMapPlace, HistoricalMapSpec, MapCoordinate} from './types';
import {PROJECTION, polyline, pointAt, partialD, sampleRoute, toD, Vehicle} from './DocumentaryMap';
import type {Pt} from './DocumentaryMap';
import {ROUTE_COLORS, RETIRED_GOLDS} from './Palette';
import {Measure, measureLook, placeAvoid} from './Measure';

const W = 1920;
const H = 1080;
const U = W / 360; // base (equirectangular) units per degree
const RED = '#d24a35';
const CREAM = '#f4efe4';
const INK = '#0b0d0e';
const SC = '"Barlow SC", "Barlow SC Bold", Bahnschrift, sans-serif';
const SCB = '"Barlow SC Bold", Bahnschrift, sans-serif';
const clamp01 = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export type MapLook = 'relief' | 'dark' | 'globe';

// ---------- fonts ----------
let fontsReady: Promise<unknown> | null = null;
const loadFonts = () => {
  if (!fontsReady) {
    const faces = [
      new FontFace('Barlow SC', `url(${staticFile('mapstyle/fonts/BarlowSemiCondensed-SemiBold.ttf')})`),
      new FontFace('Barlow SC Bold', `url(${staticFile('mapstyle/fonts/BarlowSemiCondensed-Bold.ttf')})`),
    ];
    fontsReady = Promise.all(faces.map((f) => f.load().then((l) => document.fonts.add(l))));
  }
  return fontsReady;
};
const useFonts = () => {
  useState(() => {
    const h = delayRender('map fonts');
    loadFonts().then(() => continueRender(h), () => continueRender(h));
    return h;
  });
};

// ---------- data of the map's year ----------
const WORLD = feature(worldAtlas as never, (worldAtlas as never as {objects: {countries: never}}).objects.countries) as unknown as FeatureCollection<Geometry>;
const LAND = feature(landAtlas as never, (landAtlas as never as {objects: {land: never}}).objects.land) as unknown as Feature<Geometry>;
const SNAPS: [number, FeatureCollection<Geometry>, unknown][] = [
  [1914, S1914 as never, L1914],
  [1938, S1938 as never, L1938],
  [1945, S1945 as never, L1945],
];
const tinyFree = (lines: unknown) => {
  const g = lines as {type: string; geometries: {type: string; coordinates: number[][]}[]};
  return {...g, geometries: g.geometries.filter((l) => {
    if (l.type !== 'LineString') return true;
    const xs = l.coordinates.map((c) => c[0]);
    const ys = l.coordinates.map((c) => c[1]);
    return Math.max(...xs) - Math.min(...xs) > 0.35 || Math.max(...ys) - Math.min(...ys) > 0.35;
  })};
};
const snapFor = (year?: string) => {
  const m = String(year ?? '').match(/\d{4}/);
  if (!m || Number(m[0]) >= 1994) return null;
  return SNAPS.filter(([y]) => y <= Number(m[0])).pop() ?? null;
};
const nameOf = (f: Feature) => String((f.properties as {NAME?: string; name?: string})?.NAME ?? (f.properties as {name?: string})?.name ?? '');

/** a territory's shapes: the year's state of that name ("Angola" also matches "Angola (Portugal)"), else the modern country */
const territoryFeatures = (countries: string[], year?: string): Feature<Geometry>[] => {
  const snap = snapFor(year);
  const out: Feature<Geometry>[] = [];
  for (const c of countries) {
    const n = c.toLowerCase();
    const hist = snap ? snap[1].features.filter((f) => {
      const s = nameOf(f).toLowerCase();
      return s === n || s.startsWith(`${n} (`);
    }) : [];
    if (hist.length) out.push(...hist);
    else out.push(...WORLD.features.filter((f) => nameOf(f).toLowerCase() === n));
  }
  return out;
};

type StateLabel = {name: string; at: MapCoordinate; widthDeg: number};
const LABELS = new Map<number, StateLabel[]>();
/** one label per state of the year, on its biggest piece */
const stateLabels = (year?: string): StateLabel[] => {
  const snap = snapFor(year);
  const key = snap ? snap[0] : 0;
  if (!LABELS.has(key)) {
    const feats = snap ? snap[1].features : WORLD.features;
    const out: StateLabel[] = [];
    for (const f of feats) {
      const name = nameOf(f).replace(/\s*\(.*\)\s*/, '').trim();
      if (!name || !f.geometry) continue;
      const polys: Polygon[] = f.geometry.type === 'Polygon' ? [f.geometry as Polygon]
        : f.geometry.type === 'MultiPolygon' ? (f.geometry.coordinates as Polygon['coordinates'][]).map((c) => ({type: 'Polygon', coordinates: c}) as Polygon) : [];
      if (!polys.length) continue;
      const big = polys.map((p) => ({p, a: geoArea(p)})).filter(({a}) => a < 2 * Math.PI).sort((x, y) => y.a - x.a)[0];
      if (!big) continue;
      const [[w], [e]] = geoBounds(big.p);
      out.push({name: name.toUpperCase(), at: geoCentroid(big.p) as MapCoordinate, widthDeg: e >= w ? e - w : e + 360 - w});
    }
    LABELS.set(key, out);
  }
  return LABELS.get(key) as StateLabel[];
};

const BASE = geoPath(PROJECTION);
const PATHS = new Map<string, string>();
const basePath = (key: string, g: () => unknown) => {
  if (!PATHS.has(key)) PATHS.set(key, BASE(g() as never) || '');
  return PATHS.get(key) as string;
};
// linear, not folded at ±180°, so Pacific maps can cross the date line (Hawaii as 202°E), like DocumentaryMap
const project = (c: MapCoordinate): Pt => [W / 2 + c[0] * U, H / 2 - c[1] * U];

// ---------- camera ----------
const camera = (spec: HistoricalMapSpec, life: number) => {
  const cam = spec.camera ?? {};
  const to = cam.center ?? [0, 30];
  const from = cam.fromCenter ?? to;
  const toZoom = Math.max(0.6, cam.zoom ?? 2);
  const fromZoom = Math.max(0.6, cam.fromZoom ?? toZoom * 0.75);
  const eased = Easing.bezier(0.45, 0, 0.2, 1)(Math.min(1, life / 0.8));
  const zoom = Math.exp(interpolate(eased, [0, 1], [Math.log(fromZoom), Math.log(toZoom)])) * (1 + 0.035 * life);
  return {lon: interpolate(eased, [0, 1], [from[0], to[0]]), lat: interpolate(eased, [0, 1], [from[1], to[1]]), zoom, eased};
};

type Screen = {x: number; y: number; vis: number};

export const StyledMap: React.FC<{spec: HistoricalMapSpec; look: MapLook; frame: number; durationInFrames: number; id: number}> = (props) => {
  useFonts();
  return props.look === 'globe' ? <GlobeMap {...props} /> : <FlatMap {...props} />;
};

// ---------- relief terrain: only the part on screen is drawn, onto a 1920x1080 canvas ----------
// (an SVG <image> of the whole world blown up to zoom 5 took ~40 s a frame on GitHub: Pearl Harbor map 18)
let RELIEF: HTMLImageElement | null = null;
let reliefWait: Promise<HTMLImageElement> | null = null;
const loadRelief = () => {
  if (!reliefWait) {
    reliefWait = new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      img.onload = () => img.decode().catch(() => undefined).then(() => { RELIEF = img; res(img); });
      img.onerror = rej;
      img.src = staticFile('mapstyle/ne1_world_hr.jpg');
    });
  }
  return reliefWait;
};
// Smaller copies of the 21600x10800 relief (1/2, 1/4, 1/8), each made once per tab by halving the one before.
// Wide views pick the copy with about 1-2 source pixels per screen pixel: drawing ~15000 px of the full
// image down to 1920 with a filter took ~20 s a frame on CPU (Dubai map 23, zoom ~1, chunk timed out).
const MIPS: Record<number, HTMLCanvasElement> = {};
const reliefLevel = (img: HTMLImageElement, ratio: number): {src: CanvasImageSource; k: number} => {
  let s = 1;
  while (ratio / s > 2 && s < 8) s *= 2;
  if (s === 1) return {src: img, k: 1};
  for (let t = 2; t <= s; t *= 2) {
    if (MIPS[t]) continue;
    const prev: CanvasImageSource = t === 2 ? img : MIPS[t / 2];
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth / t);
    c.height = Math.round(img.naturalHeight / t);
    const cg = c.getContext('2d')!;
    cg.imageSmoothingQuality = 'high';
    cg.drawImage(prev, 0, 0, c.width, c.height);
    MIPS[t] = c;
  }
  return {src: MIPS[s], k: 1 / s};
};
const ReliefCanvas: React.FC<{sx: number; sy: number; cx: number; cy: number}> = ({sx, sy, cx, cy}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(RELIEF);
  const [handle] = useState(() => (RELIEF ? null : delayRender('relief texture')));
  useEffect(() => {
    if (RELIEF) return;
    loadRelief().then((t) => { setImg(t); if (handle !== null) continueRender(handle); });
  }, [handle]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !img) return;
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, W, H);
    g.filter = 'saturate(0.55) brightness(0.62) contrast(1.1)';
    g.imageSmoothingQuality = 'high';
    const tw = img.naturalWidth, th = img.naturalHeight;
    const y0 = H / 2 - W / 4; // the world image spans x 0..W, y y0..y0+W/2 in map units, repeated every W
    for (const dx of [-W, 0, W]) {
      // the tile on screen
      const L = W / 2 + (dx - cx) * sx, T = H / 2 + (y0 - cy) * sy;
      const Wd = W * sx, Hd = (W / 2) * sy;
      const x0 = Math.max(0, L), x1 = Math.min(W, L + Wd), ya = Math.max(0, T), yb = Math.min(H, T + Hd);
      if (x1 <= x0 || yb <= ya) continue;
      const su = ((x0 - L) / Wd) * tw, sv = ((ya - T) / Hd) * th;
      const sw = ((x1 - x0) / Wd) * tw, sh = ((yb - ya) / Hd) * th;
      const {src, k} = reliefLevel(img, sw / (x1 - x0));
      g.drawImage(src, su * k, sv * k, sw * k, sh * k, x0, ya, x1 - x0, yb - ya);
    }
    g.filter = 'none';
  }, [img, sx, sy, cx, cy]);
  return <canvas ref={ref} width={W} height={H} style={{position: 'absolute', inset: 0}} />;
};

// ---------- relief / dark: flat, true local shape (x squeezed by cos(lat)) ----------
const FlatMap: React.FC<{spec: HistoricalMapSpec; look: MapLook; frame: number; durationInFrames: number; id: number}> = ({spec, look, frame, durationInFrames, id}) => {
  const life = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], clamp01);
  const {lon, lat, zoom} = camera(spec, life);
  const K = Math.max(0.5, Math.cos((lat * Math.PI) / 180));
  const pxLon = (W / 250) * zoom;
  const sx = pxLon / U;
  const sy = pxLon / K / U;
  const [cx, cy] = project([lon, lat]);
  const toScreen = (m: Pt): Screen => ({x: W / 2 + (m[0] - cx) * sx, y: H / 2 + (m[1] - cy) * sy, vis: 1});
  // the copy of a place nearest the camera (the world repeats every 360°)
  const at = (c: MapCoordinate) => {
    const m = project(c);
    const x = m[0] + Math.round((cx - m[0]) / W) * W;
    return toScreen([x, m[1]]);
  };
  const dark = look === 'dark';
  const snap = snapFor(spec.year);
  const borders = snap ? basePath(`l${snap[0]}`, () => tinyFree(snap[2])) : basePath('modern', () => WORLD);
  const tr = `translate(${W / 2} ${H / 2}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  const nss = {vectorEffect: 'non-scaling-stroke'} as CSSProperties;

  const territories = (spec.territories ?? []).map((t) => {
    const on = interpolate(life, [t.appearAt ?? 0.05, (t.appearAt ?? 0.05) + 0.15], [0, 1], clamp01);
    const feats = territoryFeatures(t.countries ?? [], spec.year);
    const d = basePath(`t${spec.year}|${(t.countries ?? []).join('|')}`, () => ({type: 'FeatureCollection', features: feats}))
      + (t.polygons ?? []).map((p) => `M${p.map((c) => project(c).join(',')).join('L')}Z`).join('');
    return {t, on, d};
  });

  return (
    <div style={{...st.stage, background: dark ? '#0c1013' : '#0d1a24'}}>
      {dark ? null : <ReliefCanvas sx={sx} sy={sy} cx={cx} cy={cy} />}
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs>
          <filter id={`sm-soft-${id}`}><feGaussianBlur stdDeviation={0.6} /></filter>
        </defs>
        <g transform={tr}>
          {[-W, 0, W].map((dx) => (dark ? (
            <g key={dx} transform={`translate(${dx} 0)`}>
              <path d={basePath('land', () => LAND)} fill="#1f2428" />
              <image href={staticFile('mapstyle/sr_world.jpg')} x={0} y={H / 2 - W / 4} width={W} height={W / 2} preserveAspectRatio="none"
                style={{mixBlendMode: 'screen', opacity: 0.22}} />
            </g>
          ) : null))}
          {[-W, 0, W].map((dx) => (
          <g key={`w${dx}`} transform={`translate(${dx} 0)`}>
          {territories.map(({t, on, d}) => (
            <path key={`f-${t.id}`} d={d} fill={t.color} fillOpacity={(dark ? 0.55 : 0.42) * on} stroke="none" />
          ))}
          {dark ? (
            <path d={borders} fill="none" stroke="#6c757c" strokeOpacity={0.75} strokeWidth={1.1} style={nss} />
          ) : (
            <>
              <path d={borders} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={3} style={nss} />
              <path d={borders} fill="none" stroke="#f3ead6" strokeOpacity={0.7} strokeWidth={1.2} style={nss} />
            </>
          )}
          {territories.map(({t, on, d}) => (
            <path key={`e-${t.id}`} d={d} fill="none" stroke={t.color} strokeOpacity={on} strokeWidth={2.4} strokeLinejoin="round" style={nss} />
          ))}
          </g>
          ))}
        </g>
      </svg>
      <Overlay spec={spec} life={life} frame={frame} durationInFrames={durationInFrames} at={at} toScreen={toScreen} pxPerDeg={pxLon} dark={dark} />
      <div style={st.vignette} />
      <TitleCard spec={spec} frame={frame} />
    </div>
  );
};

// ---------- globe: orthographic fly-in ----------
const GRATICULE = geoGraticule10();
// real Earth colours: the relief image (4096x2048, equirectangular) painted onto the sphere pixel by pixel
type Tex = {w: number; h: number; px: Uint8ClampedArray};
let TEX: Tex | null = null;
let texWait: Promise<Tex> | null = null;
const loadTex = () => {
  if (!texWait) {
    texWait = new Promise<Tex>((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        TEX = {w: c.width, h: c.height, px: g.getImageData(0, 0, c.width, c.height).data};
        res(TEX);
      };
      img.onerror = rej;
      img.src = staticFile('mapstyle/globe_tex.jpg');
    });
  }
  return texWait;
};
const useTex = () => {
  const [tex, setTex] = useState<Tex | null>(TEX);
  const [handle] = useState(() => (TEX ? null : delayRender('globe texture')));
  useEffect(() => {
    if (TEX) return;
    loadTex().then((t) => { setTex(t); if (handle !== null) continueRender(handle); });
  }, [handle]);
  return tex;
};
const paintGlobe = (cv: HTMLCanvasElement, tex: Tex, lon0: number, lat0: number, R: number, cx: number, cy: number) => {
  const g = cv.getContext('2d')!;
  const out = g.createImageData(W, H);
  const o = out.data;
  const ph0 = (lat0 * Math.PI) / 180;
  const sp = Math.sin(ph0), cp = Math.cos(ph0);
  // light from the upper left
  const L = [-0.45, -0.5, 0.74];
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) {
    const v = (y - cy) / R;
    for (let x = x0; x <= x1; x++) {
      const u = (x - cx) / R;
      const r2 = u * u + v * v;
      if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2);
      // orthographic inverse
      const yy = -v;
      const lat = Math.asin(z * sp + yy * cp);
      const lon = lon0 * Math.PI / 180 + Math.atan2(u, z * cp - yy * sp);
      let tx = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1;
      const ty = 0.5 - lat / Math.PI;
      const ti = ((Math.min(tex.h - 1, Math.floor(ty * tex.h)) * tex.w) + Math.floor(tx * tex.w)) * 4;
      const lit = Math.max(0, u * L[0] + v * L[1] + z * L[2]);
      const k = (0.42 + 0.62 * lit) * (0.6 + 0.4 * Math.pow(z, 0.5));
      const r = tex.px[ti], gg = tex.px[ti + 1], b = tex.px[ti + 2];
      // muted like the relief look: pull towards grey, darken
      const grey = 0.3 * r + 0.59 * gg + 0.11 * b;
      const i = (y * W + x) * 4;
      o[i] = (grey + (r - grey) * 0.6) * 0.82 * k;
      o[i + 1] = (grey + (gg - grey) * 0.6) * 0.82 * k;
      o[i + 2] = (grey + (b - grey) * 0.6) * 0.82 * k;
      // soft antialiased rim
      const edge = Math.min(1, (1 - Math.sqrt(r2)) * R);
      o[i + 3] = 255 * edge;
    }
  }
  g.putImageData(out, 0, 0);
};
const GlobeMap: React.FC<{spec: HistoricalMapSpec; look: MapLook; frame: number; durationInFrames: number; id: number}> = ({spec, frame, durationInFrames, id}) => {
  const life = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], clamp01);
  const {lon, lat, zoom} = camera(spec, life);
  const scale = 392 * zoom;
  const cyG = H / 2 + 20;
  const proj = geoOrthographic().rotate([-lon, -lat]).scale(scale).translate([W / 2, cyG]).clipAngle(90).precision(0.3);
  const path = geoPath(proj);
  const centre: MapCoordinate = [lon, lat];
  const at = (c: MapCoordinate): Screen => {
    const d = geoDistance(c, centre);
    const p = (proj(c) ?? [-999, -999]) as Pt;
    return {x: p[0], y: p[1], vis: interpolate(d, [Math.PI / 2 - 0.25, Math.PI / 2 - 0.08], [1, 0], clamp01)};
  };
  const snap = snapFor(spec.year);
  const id2 = `g${id}`;
  const tex = useTex();
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (tex && cv.current) paintGlobe(cv.current, tex, lon, lat, scale, W / 2, cyG);
  }, [tex, lon, lat, scale, cyG]);
  return (
    <div style={{...st.stage, background: 'radial-gradient(circle at 50% 52%, #10161c 0%, #050608 70%)'}}>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs>
          <radialGradient id={`${id2}-sea`} cx="42%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#1d3442" />
            <stop offset="70%" stopColor="#0e1c25" />
            <stop offset="100%" stopColor="#081117" />
          </radialGradient>
          <radialGradient id={`${id2}-shade`} cx="40%" cy="36%" r="68%">
            <stop offset="60%" stopColor="#000" stopOpacity={0} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.55} />
          </radialGradient>
          <filter id={`${id2}-glow`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={18} /></filter>
        </defs>
        <circle cx={W / 2} cy={cyG} r={scale + 6} fill="none" stroke="#6f9bb3" strokeOpacity={0.35} strokeWidth={14} filter={`url(#${id2}-glow)`} />
      </svg>
      <canvas ref={cv} width={W} height={H} style={{position: 'absolute', inset: 0}} />
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <path d={path(GRATICULE) || ''} fill="none" stroke="#e8f1f5" strokeOpacity={0.07} strokeWidth={1} />
        {(spec.territories ?? []).map((t) => {
          const on = interpolate(life, [t.appearAt ?? 0.05, (t.appearAt ?? 0.05) + 0.12], [0, 1], clamp01);
          const fc = {type: 'FeatureCollection', features: territoryFeatures(t.countries ?? [], spec.year)};
          const d = path(fc as never) || '';
          return (
            <g key={t.id}>
              <path d={d} fill={t.color} fillOpacity={0.6 * on} stroke={t.color} strokeOpacity={on} strokeWidth={1.6} strokeLinejoin="round" />
            </g>
          );
        })}
        <path d={path((snap ? tinyFree(snap[2]) : WORLD) as never) || ''} fill="none" stroke="#f3ead6" strokeOpacity={0.45} strokeWidth={1} />
        {(spec.routes ?? []).map((r, i) => {
          const start = r.startAt ?? 0.08;
          const end = Math.max(start + 0.08, r.endAt ?? 0.72);
          const prog = interpolate(life, [start, end], [0, 1], {...clamp01, easing: Easing.inOut(Easing.cubic)});
          const pts: MapCoordinate[] = [];
          for (let k = 0; k < r.points.length - 1; k++) {
            const f = geoInterpolate(r.points[k], r.points[k + 1]);
            for (let j = 0; j < 32; j++) pts.push(f(j / 32) as MapCoordinate);
          }
          pts.push(r.points[r.points.length - 1]);
          const n = Math.max(2, Math.round(pts.length * prog));
          const legacy = !r.color || RETIRED_GOLDS.includes(r.color.toLowerCase());
          const color = legacy ? ROUTE_COLORS[i % ROUTE_COLORS.length] : r.color!;
          const d = prog > 0 ? path({type: 'LineString', coordinates: pts.slice(0, n)} as never) || '' : '';
          return (
            <g key={r.id}>
              <path d={d} fill="none" stroke={INK} strokeOpacity={0.7} strokeWidth={7} strokeLinecap="round" />
              <path d={d} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeDasharray={r.dashed ? '10 9' : undefined} />
            </g>
          );
        })}
      </svg>
      {(spec.places ?? []).map((p, i) => (
        <Pin key={`${p.label}-${i}`} place={p} i={i} s={at(p.coordinates)} frame={frame} durationInFrames={durationInFrames} />
      ))}
      <div style={st.vignette} />
      <TitleCard spec={spec} frame={frame} />
    </div>
  );
};

// ---------- shared overlay (flat looks): state names, routes, vehicles, pins ----------
const Overlay: React.FC<{
  spec: HistoricalMapSpec; life: number; frame: number; durationInFrames: number;
  at: (c: MapCoordinate) => Screen; toScreen: (m: Pt) => Screen; pxPerDeg: number; dark: boolean;
}> = ({spec, life, frame, durationInFrames, at, toScreen, pxPerDeg}) => {
  const named = new Set((spec.territories ?? []).filter((t) => t.labelAt && t.name).flatMap((t) => (t.countries ?? []).map((c) => c.toUpperCase())));
  const pins = (spec.places ?? []).map((p) => at(p.coordinates));
  const story = (spec.territories ?? []).flatMap((t) => territoryFeatures(t.countries ?? [], spec.year));
  const routePts = (spec.routes ?? []).flatMap((r) => sampleRoute(r).map((m) => toScreen(m)));
  const labels = stateLabels(spec.year)
    .filter((l) => !named.has(l.name) && l.widthDeg * pxPerDeg > 170)
    .map((l) => ({l, s: at(l.at)}))
    .filter(({s}) => s.x > 140 && s.x < W - 140 && s.y > 120 && s.y < H - 60 && !(s.x < 1150 && s.y < 240))
    .filter(({l}) => !story.some((f) => geoContains(f as never, l.at)))
    // and off the routes
    .filter(({l, s}) => routePts.every((p) => Math.abs(p.x - s.x) > l.name.length * 11 + 20 || Math.abs(p.y - s.y) > 34))
    // keep state names off the pins
    .filter(({s}) => pins.every((p) => Math.abs(p.x - s.x) > 150 || Math.abs(p.y - s.y) > 60))
    // whole name inside the frame
    .filter(({l, s}) => s.x - l.name.length * 9 - 12 > 30 && s.x + l.name.length * 9 + 12 < W - 30)
    // the editor's own region names and territory names win
    .filter(({s}) => [...(spec.regions ?? []).map((r) => r.coordinates), ...(spec.territories ?? []).filter((t) => t.labelAt).map((t) => t.labelAt!)]
      .map((c) => at(c)).every((p) => Math.abs(p.x - s.x) > 200 || Math.abs(p.y - s.y) > 50))
    // no two state names on top of each other: biggest state first
    .sort((a, b) => b.l.widthDeg - a.l.widthDeg)
    .reduce<{l: StateLabel; s: Screen}[]>((kept, c) => {
      const hw = c.l.name.length * 9 + 14;
      return kept.every((k) => Math.abs(k.s.x - c.s.x) > hw + k.l.name.length * 9 + 14 || Math.abs(k.s.y - c.s.y) > 34) ? [...kept, c] : kept;
    }, []);
  const labelOn = interpolate(life, [0.05, 0.2], [0, 1], clamp01);
  const nodes: ReactNode[] = [];
  labels.forEach(({l, s}) => nodes.push(
    <div key={`sl-${l.name}`} style={{...st.anchor, left: s.x, top: s.y}}>
      <div style={{...st.stateLabel, opacity: labelOn}}>{l.name}</div>
    </div>,
  ));
  (spec.territories ?? []).filter((t) => t.labelAt && t.name).forEach((t) => {
    const s0 = at(t.labelAt!);
    // a route through the name: slide it to the nearest clear spot
    const half = t.name.length * 12 + 16;
    const clear = (x: number, y: number) => routePts.every((p) => Math.abs(p.x - x) > half || Math.abs(p.y - y) > 30);
    const tries: [number, number][] = [[0, 0]];
    for (const d of [40, 80, 120, 160, 200]) tries.push([d, 0], [-d, 0], [0, d * 0.6], [0, -d * 0.6]);
    const [dx, dy] = tries.find(([x, y]) => clear(s0.x + x, s0.y + y)) ?? [0, 0];
    const s = {x: s0.x + dx, y: s0.y + dy};
    const on = interpolate(life, [(t.appearAt ?? 0.05) + 0.05, (t.appearAt ?? 0.05) + 0.2], [0, 1], clamp01);
    nodes.push(
      <div key={`tl-${t.id}`} style={{...st.anchor, left: s.x, top: s.y}}>
        <div style={{...st.territoryLabel, opacity: on}}>{t.name.toUpperCase()}</div>
      </div>,
    );
  });
  const routeSvg: ReactNode[] = [];
  (spec.routes ?? []).forEach((r, i) => {
    const start = r.startAt ?? 0.08;
    const end = Math.max(start + 0.08, r.endAt ?? 0.72);
    const prog = interpolate(life, [start, end], [0, 1], {...clamp01, easing: Easing.inOut(Easing.cubic)});
    const look = measureLook(r);
    if (look) {
      const sp = sampleRoute(r);
      nodes.push(<Measure key={`ms-${r.id}`} uid={`s-${r.id}`} a={toScreen(sp[0])} b={toScreen(sp[sp.length - 1])} progress={prog} label={r.label} look={look} labelAt={(spec.routes ?? []).filter((x) => measureLook(x)).length > 1 ? 0.72 : 0.5} avoid={placeAvoid((spec.places ?? []).map((pl) => ({pl, s: toScreen(pl.coordinates)})))} />);
      return;
    }
    const line = polyline(sampleRoute(r).map((m) => {
      const s = toScreen(m);
      return [s.x, s.y] as Pt;
    }));
    const legacy = !r.color || RETIRED_GOLDS.includes(r.color.toLowerCase());
    const color = legacy ? ROUTE_COLORS[i % ROUTE_COLORS.length] : r.color!;
    const d = partialD(line, prog);
    const head = pointAt(line, line.total * prog).pt;
    const behind = pointAt(line, line.total * prog - line.total * 0.02).pt;
    const preview = interpolate(life, [0, 0.08], [0, 1], clamp01);
    routeSvg.push(
      <g key={r.id}>
        <path d={toD(line.pts)} fill="none" stroke={CREAM} strokeOpacity={0.3 * preview} strokeWidth={1.6} strokeDasharray="3 8" strokeLinecap="round" />
        {d ? (
          <>
            <path d={d} fill="none" stroke={INK} strokeOpacity={0.7} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <path d={d} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={r.dashed ? '14 10' : undefined} />
          </>
        ) : null}
        {!r.vehicle && prog > 0.01 && prog < 1 ? <circle cx={head[0]} cy={head[1]} r={7} fill={color} stroke={INK} strokeWidth={2} /> : null}
      </g>,
    );
    if (r.vehicle && prog > 0.01) {
      const angle = (Math.atan2(head[1] - behind[1], head[0] - behind[0]) * 180) / Math.PI;
      nodes.push(
        <div key={`v-${r.id}`} style={{...st.anchor, left: head[0], top: head[1], opacity: interpolate(prog, [0.97, 1], [1, 0], clamp01)}}>
          <svg width={64} height={64} viewBox="-32 -32 64 64" style={{position: 'absolute', left: -32, top: -32, transform: `rotate(${angle}deg)`, overflow: 'visible', filter: 'drop-shadow(0 4px 4px rgba(0,0,0,0.6))'}}>
            <Vehicle kind={r.vehicle} color={color} />
          </svg>
        </div>,
      );
    }
    if (r.label) {
      const mid = pointAt(line, line.total * 0.5).pt;
      const o = interpolate(prog, [0.55, 0.8], [0, 1], clamp01);
      nodes.push(
        <div key={`rl-${r.id}`} style={{...st.anchor, left: mid[0], top: mid[1] - 40, opacity: o}}>
          <div style={{...st.pill, ...st.routePill, transform: 'translate(-50%, -50%)'}}>{r.label.toUpperCase()}</div>
        </div>,
      );
    }
  });
  return (
    <>
      {nodes.filter((n) => (n as {key?: string}).key?.toString().startsWith('sl-') || (n as {key?: string}).key?.toString().startsWith('tl-'))}
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>{routeSvg}</svg>
      {nodes.filter((n) => !((n as {key?: string}).key?.toString().startsWith('sl-') || (n as {key?: string}).key?.toString().startsWith('tl-')))}
      {(spec.places ?? []).map((p, i) => (
        <Pin key={`${p.label}-${i}`} place={p} i={i} s={pins[i]} frame={frame} durationInFrames={durationInFrames} />
      ))}
    </>
  );
};

// cream pill label beside a cream dot
const Pin: React.FC<{place: HistoricalMapPlace; i: number; s: Screen; frame: number; durationInFrames: number}> = ({place, i, s, frame, durationInFrames}) => {
  const {fps} = useVideoConfig();
  if (s.vis <= 0 || s.x < -200 || s.x > W + 200 || s.y < -100 || s.y > H + 100) return null;
  // appearAt below 0 = already on the map when it opens (home map coming back)
  const delay = place.appearAt !== undefined ? (place.appearAt < 0 ? -60 : Math.max(4, Math.round(place.appearAt * durationInFrames))) : 10 + i * 7;
  const pop = spring({frame: frame - delay, fps, config: {damping: 14, stiffness: 160}});
  if (place.marker === 'dot') {
    return (
      <div style={{...st.anchor, left: s.x, top: s.y, opacity: s.vis, transform: `scale(${pop})`}}>
        <div style={{position: 'absolute', left: -5, top: -5, width: 10, height: 10, borderRadius: '50%', background: RED, border: `1.5px solid ${INK}`, boxSizing: 'border-box'}} />
      </div>
    );
  }
  const primary = place.importance !== 'secondary';
  const pos = place.labelPosition ?? 'right';
  const gap = 14;
  const lab = interpolate(frame, [delay + 3, delay + 11], [0, 1], {...clamp01, easing: Easing.out(Easing.cubic)});
  const box: CSSProperties = pos === 'above' ? {left: 0, bottom: gap, transform: 'translateX(-50%)'}
    : pos === 'below' ? {left: 0, top: gap, transform: 'translateX(-50%)'}
      : pos === 'left' ? {right: gap, top: 0, transform: 'translateY(-50%)'}
        : {left: gap, top: 0, transform: 'translateY(-50%)'};
  const size = primary ? 14 : 11;
  const dot = (
    <div style={{position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: '50%', background: CREAM,
      border: `3px solid ${INK}`, boxSizing: 'border-box', transform: `scale(${pop})`, boxShadow: '0 2px 6px rgba(0,0,0,0.6)'}} />
  );
  if (place.portrait) {
    // a person's pin: round portrait over the city, the name pill under it (producer 2026-11-28)
    const D = primary ? 150 : 112;
    const below = pos === 'below';
    return (
      <div style={{...st.anchor, left: s.x, top: s.y, opacity: s.vis}}>
        <div style={{position: 'absolute', left: 0, ...(below ? {top: gap} : {bottom: gap}), display: 'flex', flexDirection: 'column', alignItems: 'center',
          whiteSpace: 'nowrap', transform: `translateX(-50%) scale(${pop})`, transformOrigin: below ? '50% 0%' : '50% 100%'}}>
          <div style={{width: D, height: D, borderRadius: '50%', overflow: 'hidden', border: `5px solid ${CREAM}`, boxSizing: 'border-box',
            boxShadow: `0 0 0 3px ${RED}, 0 12px 26px rgba(0,0,0,0.65)`, background: '#1a1a1a'}}>
            <Img src={staticFile(`photos/${place.portrait}`)} style={{width: '100%', height: '100%', objectFit: 'cover',
              objectPosition: place.portraitPos ?? '50% 22%', filter: 'grayscale(1) contrast(1.08)'}} />
          </div>
          <div style={{marginTop: 10, opacity: lab}}>
            <div style={{...st.pill, ...(primary ? {} : st.pillSmall)}}>
              {place.label.toUpperCase()}
              {place.detail && primary ? <div style={st.pillDetail}>{place.detail}</div> : null}
            </div>
          </div>
        </div>
        {dot}
      </div>
    );
  }
  return (
    <div style={{...st.anchor, left: s.x, top: s.y, opacity: s.vis}}>
      <div style={{position: 'absolute', whiteSpace: 'nowrap', ...box, opacity: lab}}>
        <div style={{...st.pill, ...(primary ? {} : st.pillSmall)}}>
          {place.label.toUpperCase()}
          {place.detail && primary ? <div style={st.pillDetail}>{place.detail}</div> : null}
        </div>
      </div>
      <div style={{position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: '50%', background: CREAM,
        border: `3px solid ${INK}`, boxSizing: 'border-box', transform: `scale(${pop})`, boxShadow: '0 2px 6px rgba(0,0,0,0.6)'}} />
    </div>
  );
};

const TitleCard: React.FC<{spec: HistoricalMapSpec; frame: number}> = ({spec, frame}) => (
  <div style={{...st.titleCard, opacity: interpolate(frame, [6, 18], [0, 1], clamp01),
    transform: `translateY(${interpolate(frame, [6, 22], [16, 0], {...clamp01, easing: Easing.out(Easing.cubic)})}px)`}}>
    {spec.year ? <div style={st.titleYear}>{spec.year}</div> : null}
    <div style={st.title}>{spec.title.toUpperCase()}</div>
    {spec.subtitle ? <div style={st.subtitle}>{spec.subtitle}</div> : null}
  </div>
);

const st: Record<string, CSSProperties> = {
  stage: {position: 'absolute', inset: 0, overflow: 'hidden'},
  anchor: {position: 'absolute', width: 0, height: 0},
  vignette: {position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', pointerEvents: 'none'},
  pill: {background: 'rgba(244,239,228,0.94)', color: INK, fontFamily: SCB, fontSize: 28, letterSpacing: 2, lineHeight: 1.1, padding: '2px 10px', borderRadius: 3,
    boxShadow: '0 3px 10px rgba(0,0,0,0.45)'},
  pillSmall: {fontSize: 21, padding: '1px 8px'},
  pillDetail: {fontFamily: SC, fontSize: 17, letterSpacing: 0.6, color: '#3a3a36', marginBottom: 2},
  routePill: {position: 'absolute', whiteSpace: 'nowrap', fontSize: 20, background: 'rgba(11,13,14,0.82)', color: CREAM},
  stateLabel: {position: 'absolute', transform: 'translate(-50%, -50%)', whiteSpace: 'nowrap', fontFamily: SCB, fontSize: 24, letterSpacing: 7,
    color: 'rgba(244,239,228,0.42)', textShadow: '0 1px 6px rgba(0,0,0,0.7)'},
  territoryLabel: {position: 'absolute', transform: 'translate(-50%, -50%)', whiteSpace: 'nowrap', fontFamily: SCB, fontSize: 30, letterSpacing: 6,
    color: CREAM, textShadow: '0 2px 8px rgba(0,0,0,0.8)'},
  titleCard: {position: 'absolute', left: 78, top: 64, maxWidth: 1000, textShadow: '0 3px 14px rgba(0,0,0,0.85)'},
  titleYear: {color: RED, fontFamily: SCB, fontSize: 30, letterSpacing: 6, marginBottom: 2},
  title: {color: CREAM, fontFamily: SCB, fontSize: 64, letterSpacing: 3, lineHeight: 1.0},
  subtitle: {color: '#d9d1bf', fontFamily: SC, fontSize: 24, letterSpacing: 1.5, marginTop: 8},
};
