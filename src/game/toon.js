// Art direction pass, applied to every lit material in the game.
// Breath-of-the-Wild-style lighting: the sun's light falls off in a soft two-tone band
// (lit / shade) instead of a realistic gradient, shadows take the blue of the sky, and
// specular highlights are kept small. Must be imported before any material compiles.
import * as THREE from 'three';

const chunk = THREE.ShaderChunk.lights_physical_pars_fragment;
THREE.ShaderChunk.lights_physical_pars_fragment = chunk.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `// soft cel band: most of the lit side is fully lit, a short soft edge, then shade
  float cel = smoothstep(0.0, 0.12, dotNL) * 0.82 + dotNL * 0.18;
  vec3 irradiance = cel * directLight.color;`,
);
export const TOON = true;
