import React from 'react';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {Color, RepeatWrapping, TextureLoader, Vector2, Vector3} from 'three';
import {rand} from '../../lib/core';
import type {lighting} from './light';

const vertexShader = /* glsl */ `
  uniform sampler2D relief;
  uniform vec2 crop;
  uniform float scale;
  varying vec2 st;
  varying vec3 point;

  void main() {
    #ifdef DESK
      st = vec2(-position.y, position.x) * scale + crop;
    #else
      st = position.xy * scale + crop;
    #endif
    point = position;
    point.z += (texture2D(relief, st).r - 0.5) * 0.045;
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
  }
`;

// Grid etched into the same UV space as the pigment. Integrate thin strokes
// over a pixel footprint, and fade out unresolved subdivisions at distance.
const grid = /* glsl */ `
  vec2 rule(vec2 p, vec2 footprint, float width) {
    vec2 d = abs(fract(p + .5) - .5);
    vec2 w = max(footprint, vec2(width));
    return (1. - smoothstep(w * .12, w * .95, d))
      * (width / w) * (1. - smoothstep(.18, .5, footprint));
  }

  float drafting(vec2 p) {
    vec2 fw = fwidth(p);
    vec2 minor = rule(p, fw, .018);
    vec2 major = rule(p / 5., fw / 5., .006);
    vec2 ink = minor * .38 + major * .62;
    vec2 distanceToCross = abs(fract(p / 5. + .5) - .5);
    vec2 arms = rule(p / 5., fw / 5., .009) *
      (1. - smoothstep(vec2(.032), vec2(.04), distanceToCross.yx));
    return max(ink.x, ink.y) + max(arms.x, arms.y) * .85;
  }
`;

// A distant bank of frosted glass. Both meshes evaluate the same atmosphere
// along the view ray so the floor disappears seamlessly into the room.
const atmosphere = /* glsl */ `
  vec3 room(vec3 V, vec3 key) {
    vec2 p = V.xz / V.y;
    float horizon = exp(-12. * abs(p.y + .067));
    float glow = exp(-4. * pow(abs(p.x - key.x * .14), 2.));
    float panel = smoothstep(.08,.38,abs(fract(p.x * 5.) - .5));
    vec3 fog = vec3(.009,.024,.044) + vec3(.027,.069,.096) * horizon;
    fog += glow * (1. - smoothstep(.0,.21,p.y)) * vec3(.05,.098,.113)
      * (.57 + .43 * panel) * smoothstep(-.21,-.055,p.y);
    return fog;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D pigment, normals, roughness;
  uniform vec3 key, paint;
  uniform float warmth;
  varying vec2 st;
  varying vec3 point;
  ${grid}
  ${atmosphere}

  void main() {
    vec3 surface = texture2D(pigment, st).rgb;
    float rough = texture2D(roughness, st).r;
    vec2 slope = texture2D(normals, st).rg * 2. - 1.;
    vec3 V = normalize(cameraPosition - point);
    vec3 ray = key - point;
    vec3 L = normalize(ray);
    vec3 halfway = normalize(L + V);
    float falloff = key.z * key.z / dot(ray, ray);
    vec2 screen = gl_FragCoord.xy / vec2(1920.,1080.) - .5;
    float vignette = 1. - .82 * dot(screen,screen);
    vec3 color;

    #ifdef DESK
      vec3 N = normalize(vec3(vec2(slope.y,-slope.x) * 2.4, 1.));
      vec3 tungsten = mix(vec3(1.,.52,.23),vec3(1.,.72,.42),warmth);
      // The shade cuts off the light beyond the pool. Let cool window
      // bounce pick up just the sheen of the varnish on the opposite edge.
      float radius = length((ray.xy - vec2(key.x * .2, 1.35)) * vec2(.84,1.));
      float pool = 1. - smoothstep(2.2, 5.6, radius);
      float lamp = falloff * (.22 + pool) * max(dot(N,L),0.);
      float gloss = pow(max(dot(N,halfway),0.), mix(72.,10.,rough));
      vec3 window = normalize(vec3(-key.x * 2., 4., 3.) - point);
      float bounce = pow(max(dot(N,normalize(window + V)),0.), 14.);
      vec3 stain = mix(surface, vec3(.24,.17,.12), .24) * vec3(.85,1.,1.);
      color = stain * stain * (vec3(.31,.36,.45) + tungsten * lamp * 2.35);
      color += tungsten * gloss * (.4 + .6 * pool) * (.018 + .093 * (1. - rough));
      color += vec3(.012,.024,.036) * bounce * (1.2 - rough);
    #else
      vec3 N = normalize(vec3(slope * .72, 1.));
      float fleck = clamp(surface.g * 2. - .05, .34, 1.5);
      vec3 lamp = mix(vec3(.57,.84,1.),vec3(1.,.88,.64),warmth);
      float diffuse = max(dot(N,L),0.);
      float gloss = pow(max(dot(N,halfway),0.), mix(28.,6.,rough));
      #ifdef FLOOR
        float ink = drafting(st * 23.);
        float fresnel = pow(1. - max(dot(V,N), 0.), 3.);
        color = paint * fleck * (.26 + 2.5 * diffuse * falloff);
        color += lamp * (.027 * gloss + .016 * fresnel) * (1.5 - rough);
        color += vec3(.078,.162,.22) * ink * (.5 + falloff);
        float fog = smoothstep(6., 22., distance(cameraPosition, point));
        color = mix(color, room(V,key), fog);
      #else
        float ink = drafting(st * 46.);
        // Broad penumbras from a high window and its mullion.
        float s = sign(key.x);
        float u = (point.x - key.x) * s - (point.y - key.y) * .64;
        float window = smoothstep(-3.8,-1.45,u) * (1. - smoothstep(2.4,4.6,u));
        window *= .52 + .48 * smoothstep(.0,.82,abs(u - 1.15));
        float beam = (.45 + 1.45 * window) * falloff;
        color = paint * fleck * (vec3(.32,.36,.44) + lamp * (1.7 * beam * diffuse));
        color += lamp * (.053 * gloss * beam * (1.35 - rough));
        color += vec3(.074,.11,.13) * ink * (.42 + beam * .77) * fleck;
      #endif
    #endif

    // Soft shoulder on highlights, with just enough lift for shaded corners.
    color = color * vignette + vec3(.002, .003, .005);
    gl_FragColor = vec4(color / (1. + color), 1.);
    #include <colorspace_fragment>
  }
`;

export const Surface: React.FC<{seed: number; light: ReturnType<typeof lighting>}> = ({seed, light}) => {
  const desk = light.variant === 'B';
  const floor = light.variant === 'D';
  const asset = desk ? 'wood_table_001' : 'grey_plaster_02';
  const maps = useLoader(TextureLoader, ['diff_2k', 'nor_gl_1k', 'rough_1k', 'disp_1k']
    .map((map) => staticFile(`3d/${asset}_${map}.jpg`)));
  for (const map of maps) map.wrapS = map.wrapT = RepeatWrapping;
  const [pigment, normals, roughness, relief] = maps;
  const color = floor ? '#244964' : ['#224060', '#154948', '#1a435e'][Math.floor(rand(seed + 13) * 3)];
  const uniforms = {
    pigment: {value: pigment}, normals: {value: normals}, roughness: {value: roughness}, relief: {value: relief},
    paint: {value: new Color(color)}, warmth: {value: light.warm},
    scale: {value: (desk ? 0.066 : 0.085) + 0.016 * rand(seed + 7)},
    crop: {value: new Vector2(rand(seed + 8), rand(seed + 9))},
    key: {value: new Vector3(light.x, light.y, light.z)},
  };
  return (
    <>
      {floor && (
        <mesh position={[0, 24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[80, 48]} />
          <shaderMaterial uniforms={{key: uniforms.key}}
            vertexShader={`
              varying vec3 pos;
              void main() {
                pos = (modelMatrix * vec4(position,1.)).xyz;
                gl_Position = projectionMatrix * viewMatrix * vec4(pos,1.);
              }
            `}
            fragmentShader={`
              uniform vec3 key;
              varying vec3 pos;
              ${atmosphere}
              void main() {
                vec2 screen = gl_FragCoord.xy / vec2(1920.,1080.) - .5;
                vec3 c = room(normalize(cameraPosition - pos),key) * (1. - .82 * dot(screen,screen)) + vec3(.002,.003,.005);
                gl_FragColor = vec4(c / (1. + c), 1.);
                #include <colorspace_fragment>
              }
            `} />
        </mesh>
      )}
      <mesh>
        <planeGeometry args={floor ? [76, 76, 160, 160] : [16, 12, 144, 108]} />
        <shaderMaterial uniforms={uniforms} defines={desk ? {DESK: 1} : floor ? {FLOOR: 1} : {}}
          vertexShader={vertexShader} fragmentShader={fragmentShader} />
      </mesh>
    </>
  );
};
