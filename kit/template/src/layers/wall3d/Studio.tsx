import React from 'react';
import {AdditiveBlending, Vector2, Vector3} from 'three';
import {rand} from '../../lib/core';
import type {lighting} from './light';

const vertex = /* glsl */ `
  varying vec2 coord;
  void main() {
    coord = uv - .5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

// Defocused window bays behind a cone of light. Shade the haze analytically
// so a very slow move doesn't need temporal sampling or a volumetric pass.
const room = /* glsl */ `
  varying vec2 coord;
  uniform vec2 key;
  uniform float warm;
  uniform float spacing;

  void main() {
    vec2 p = coord * vec2(3.2, 2.);
    float x = p.x * sign(key.x);
    float h = clamp(.47 + .055 * key.y - p.y, .0, 1.4);
    float axis = .46 + .12 * abs(key.x) - h * .91;
    float width = .25 + h * .75;
    float u = (x - axis) / width;
    float shaft = exp(-1.6 * u*u) * exp(-1.85 * h);
    shaft *= .68 + .32 * smoothstep(.08,.51,abs(u - .35));
    float spill = exp(-2. * length(vec2(x - .46,p.y - .59)));
    float mullion = smoothstep(.015,.34,abs(fract(x * spacing) - .5));
    float bays = (.31 + .69 * mullion) * smoothstep(-.4,.33,p.y);
    float wall = .72 + .28 * smoothstep(.0,.32,abs(p.y + .28));
    vec3 fill = mix(vec3(.051,.12,.184),vec3(.07,.154,.17),warm);
    vec3 color = fill * (wall + .53 * bays);
    float glass = smoothstep(.42,.81,-x) * exp(-4. * abs(p.y - .23));
    color += vec3(.108,.138,.16) * glass * mullion;
    color += vec3(.064,.037,.014) * exp(-2. * length(vec2(x + .83,p.y + .21)));
    color += vec3(.09,.17,.22) * spill;
    color += mix(vec3(.25,.42,.49),vec3(.5,.41,.32),warm * .68) * shaft;
    color += vec3(.065,.092,.102) * exp(-9. * abs(p.y + .23)) * (.34 + .66 * mullion);
    color *= 1. - .32 * smoothstep(.52,1.35,length(p));
    gl_FragColor = vec4(color,1.);
  }
`;

// Each distant practical is a stationary quad with a soft aperture and a
// wider halo. Spread and parallax vary with its distance behind the prints.
const aperture = /* glsl */ `
  varying vec2 coord;
  uniform vec3 tint;
  void main() {
    vec2 p = coord * vec2(6.7,6.);
    float d = length(p);
    float iris = (1. - smoothstep(.55,1.36,d)) * (.72 + .26 * smoothstep(.23,.9,d));
    float halo = .48 * exp(-.46 * d*d);
    gl_FragColor = vec4(tint * (iris + halo), 1.);
  }
`;

export const Studio: React.FC<{seed: number; light: ReturnType<typeof lighting>}> = ({seed, light}) => {
  const {side, warm} = light;
  const amber = new Vector3(1, .52 + .18 * warm, .24);
  const blue = new Vector3(.57, .81, .94);
  // Group fixtures in banks at the sides of the room, leaving the central
  // band quiet for handwriting. Sizes are measured at the print plane.
  const banks = [
    {x: 4.25, y: 1.84, z: -6, size: .31, tint: amber, count: 4},
    {x: -4.6, y: 1.47, z: -4, size: .58, tint: blue, count: 3},
    {x: 3.8, y: -1.52, z: -8, size: .16, tint: blue, count: 5},
    {x: -3.76, y: -1.19, z: -5, size: .24, tint: amber, count: 4},
  ];
  return (
    <>
      <mesh position={[0, 0, -10]}>
        <planeGeometry args={[36, 22]} />
        <shaderMaterial vertexShader={vertex} fragmentShader={room} uniforms={{
          key: {value: new Vector2(light.x, light.y)}, warm: {value: warm},
          spacing: {value: 2.6 + rand(seed + 8) * 2},
        }} />
      </mesh>
      {banks.map((bank, k) => {
        const base = seed + 100 * (k + 1);
        const scale = 1 - bank.z / 8.3;
        const level = bank.y + (rand(base) - .5) * .66;
        const count = 1 + Math.floor(bank.count * rand(base + 41));
        const offset = (rand(base + 42) - .5) * 1.35;
        return Array.from({length: count}, (_, i) => {
          const index = base + 5 * i;
          const x = bank.x + offset + (i - (count - 1) / 2) * bank.size * 1.86 + (rand(index + 1) - .5) * .4;
          const y = level + (rand(index + 2) - .5) * .29;
          const size = bank.size * scale * (4 + 3 * rand(index + 3));
          const tint = bank.tint.clone().multiplyScalar(.055 + .23 * rand(index + 4));
          return (
            <mesh key={index} position={[x * scale * side, y * scale, bank.z]} scale={size}>
              <planeGeometry />
              <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending}
                vertexShader={vertex} fragmentShader={aperture} uniforms={{tint: {value: tint}}} />
            </mesh>
          );
        });
      })}
    </>
  );
};
