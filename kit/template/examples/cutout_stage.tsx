// Cut-out stage example (2026-11-28 demo): ONE idea used three ways (people row, coins on a scale, planes on a ladder).
// A real video uses it at most twice, in its own arrangement (src/lib/cutlayout.json); photos made with tools/cutout.py.
import React from 'react';
import {ConcreteWall} from '../layers/Backgrounds';
import {DateTag} from '../layers/Print';
import {Balance, Cutout, GridStage, LightStage, Rung, Tag} from '../layers/Cutout';
import {EnterKind} from '../transitions';

export type Scene = {id: string; from: number; to: number; enter: EnterKind; why: string; el: React.ReactNode};
export const q = (s: string, t0: number[]) => s.split(' ').map((w, i) => ({w, at: t0[i]}));
export const l = (s: string, t0: number[]) => s.split('|').map((w, i) => ({w, at: t0[i]}));

const RED = '#b8322c', BLUE = '#3d6fa8', GOLD = '#c9a45c', GREY = '#8d8d8d', PAPER = '#5b7fa6';

export const END = 37;

export const SCENES: Scene[] = [
  // 1 PEOPLE: a row of rivals on a light stage, one side colour, the empty place filled by the opponent
  {id: 'barons', from: 0, to: 12, enter: 'cut', why: 'people: row + the opponent walks into the empty place', el: (
    <LightStage floor={1079}>
      <Cutout src="rock.png" x={310} y={1080} h={700} at={0.6} edge={RED} edgeTo={GREY} edgeAt={9.6} dimAt={9.6} fadeBottom>
        <Tag text="OIL" at={3.6} color={RED} />
      </Cutout>
      <Cutout src="carn.png" x={760} y={1080} h={720} at={1.4} edge={RED} edgeTo={GREY} edgeAt={9.6} dimAt={9.6} fadeBottom>
        <Tag text="STEEL" at={4.4} color={RED} />
      </Cutout>
      <Cutout src="vand.png" x={1170} y={1080} h={560} at={2.2} edge={RED} edgeTo={GREY} edgeAt={9.6} dimAt={9.6} fadeBottom>
        <Tag text="RAILROADS" at={5.2} color={RED} />
      </Cutout>
      <Cutout src="tr.png" x={1575} y={1080} h={740} at={7.0} enter="slide" edge={BLUE} fadeBottom>
        <Tag text="TRUST-BUSTER" at={8.2} color={BLUE} />
      </Cutout>
      <DateTag at={7.0} text="1901" />
    </LightStage>
  )},
  // 2 OBJECTS: the same parts become a balance scale; the newcomer is a piece of paper that outweighs the gold
  {id: 'scale', from: 12, to: 24.5, enter: 'cut', why: 'objects: coins on a scale, the paper note tips it', el: (
    <ConcreteWall>
      <Balance cx={960} top={300} arm={520} drop={330} angles={[{at: 12, deg: 0}, {at: 14.7, deg: -11}, {at: 18.6, deg: 12}]}
        render={(L, R) => (
          <>
            <Cutout src="dbl.png" x={L[0] - 150} y={L[1] + 30} w={140} at={12.8} enter="drop" grey={false} edge={GOLD} edgeTo={GREY} edgeAt={19.6} dimAt={19.6}>
              <Tag text="$20" at={13.4} color={GOLD} ink="#1a1610" size={34} dy={-14} />
            </Cutout>
            <Cutout src="eagle.png" x={L[0]} y={L[1] + 34} w={140} at={13.5} enter="drop" grey={false} edge={GOLD} edgeTo={GREY} edgeAt={19.6} dimAt={19.6}>
              <Tag text="$10" at={14.1} color={GOLD} ink="#1a1610" size={34} dy={-14} />
            </Cutout>
            <Cutout src="qe.png" x={L[0] + 150} y={L[1] + 30} w={140} at={14.2} enter="drop" grey={false} edge={GOLD} edgeTo={GREY} edgeAt={19.6} dimAt={19.6}>
              <Tag text="$2½" at={14.8} color={GOLD} ink="#1a1610" size={34} dy={-14} />
            </Cutout>
            <Cutout src="cert.jpg" x={R[0]} y={R[1] + 32} w={430} at={17.6} enter="drop" grey={false} edge={PAPER} rot={-2}>
              <Tag text="$100,000 PAPER" at={18.8} color={PAPER} size={34} dy={-14} />
            </Cutout>
          </>
        )} />
      <DateTag at={17.6} text="1934" />
    </ConcreteWall>
  )},
  // 3 MACHINES: the same parts become a height ladder; the rival climbs past every rung
  {id: 'ladder', from: 24.5, to: END, enter: 'cut', why: 'machines: altitude ladder, the MiG climbs past them all', el: (
    <GridStage>
      <Rung y={690} at={25.0} label="15 KM" color={BLUE} />
      <Rung y={555} at={26.2} label="21 KM" color={BLUE} />
      <Rung y={470} at={27.4} label="24 KM" color={BLUE} />
      <Rung y={300} at={32.4} label="37 KM" color={RED} />
      <Cutout src="b52.png" x={470} y={690} w={420} at={25.0} enter="slide" grey={false} edge={BLUE} dimAt={34.2}>
        <Tag text="B-52" at={25.6} color={BLUE} size={32} dy={-10} />
      </Cutout>
      <Cutout src="u2.png" x={900} y={555} w={330} at={26.2} enter="slide" grey={false} edge={BLUE} dimAt={34.2}>
        <Tag text="U-2" at={26.8} color={BLUE} size={32} dy={-10} />
      </Cutout>
      <Cutout src="xb70.png" x={1320} y={470} w={460} at={27.4} enter="slide" grey={false} edge={BLUE} dimAt={34.2}>
        <Tag text="XB-70" at={28.0} color={BLUE} size={32} dy={-10} />
      </Cutout>
      <Cutout src="mig.png" x={1640} y={1040} w={400} at={29.6} enter="rise" grey={false} edge={RED} rot={-8}
        moves={[{at: 30.6, y: 300, x: 1560, dur: 2.4}]}>
        <Tag text="MIG-25" at={30.2} color={RED} size={32} dy={-10} />
      </Cutout>
      <DateTag at={32.6} text="1977" />
    </GridStage>
  )},
];

export const BURNS: {at: number; n: number}[] = [];
export const SFX: {at: number; file: string; vol: number}[] = [];
