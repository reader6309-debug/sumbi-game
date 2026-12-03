// Ground mesh: one heightfield with painted vertex colours and a shader that adds
// fine detail (grass mottling, dark volcanic soil, furrows, wet basalt sheen).
import * as THREE from 'three';
import { WORLD, heightAt, shoreZ, coveMask, pathMask, fieldAt } from './world.js';
import { fbm2, noise2, smooth } from './noise.js';

const C = (hex) => new THREE.Color(hex);
const PAL = {
  grassGreen: C(0x6c7a3c), grassDry: C(0x9a9058), grassDeep: C(0x52632f),
  soil: C(0x3a2f27), soilDark: C(0x231d19), path: C(0x8a7458),
  basalt: C(0x3a3835), basaltWet: C(0x1d1c1b), basaltLight: C(0x5a5650),
  sand: C(0xe9dfc6), sandWet: C(0xb9ad92), seabedSand: C(0xd8d2b4), seabedRock: C(0x39403a),
  weed: C(0x3d4a2a),
};

export function buildTerrain() {
  const seg = 340;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const extra = new Float32Array(pos.count * 2); // x: furrow (field) mask, y: wetness
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const d = z - shoreZ(x);
    const cove = coveMask(x, z);
    const n1 = fbm2(x * 0.05, z * 0.05, 3), n2 = noise2(x * 0.35, z * 0.35);

    // inland grass: patchy mix of winter-green and straw
    c.copy(PAL.grassGreen).lerp(PAL.grassDry, smooth(-0.2, 0.5, n1)).lerp(PAL.grassDeep, smooth(0.55, 0.9, n2) * 0.5);
    // foreshore basalt; sand in the cove
    const crack = smooth(0.42, 0.5, Math.abs(noise2(x * 0.9, z * 0.9) - 0.5) < 0.04 ? 1 : 0);
    const rockC = PAL.basalt.clone().lerp(PAL.basaltLight, smooth(0.0, 0.8, n2) * 0.7).lerp(PAL.basaltWet, 1 - smooth(-0.1, 0.35, h)).multiplyScalar(1 - 0.5 * crack);
    const sandC = PAL.sand.clone().lerp(PAL.sandWet, 1 - smooth(0.05, 0.5, h));
    const shoreC = rockC.lerp(sandC, cove);
    c.lerp(shoreC, 1 - smooth(4, 11, d + 2 * n1));
    // underwater: sand patches and weedy rock
    if (h < -0.2) {
      const bed = PAL.seabedRock.clone().lerp(PAL.seabedSand, Math.max(cove, smooth(0.1, 0.5, n1))).lerp(PAL.weed, smooth(0.5, 0.8, n2) * 0.4);
      c.lerp(bed, smooth(-0.2, -1.2, h));
    }
    // paths: dark packed volcanic earth
    const pm = pathMask(x, z);
    c.lerp(PAL.path.clone().lerp(PAL.soil, n2 * 0.45), pm * 0.85);
    // fields: black volcanic soil (화산회토)
    const f = fieldAt(x, z);
    let furrow = 0;
    if (f) {
      c.copy(f.crop === 'fallow' ? PAL.soil.clone().lerp(PAL.grassDry, 0.35 * n2) : PAL.soilDark.clone().lerp(PAL.soil, n2 * 0.5));
      furrow = f.crop === 'fallow' ? 0.3 : 1;
    }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    extra[i * 2] = furrow;
    extra[i * 2 + 1] = (1 - smooth(-0.05, 0.6, h)) * (1 - cove * 0.4); // wet sheen near the tide line
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('extra', new THREE.BufferAttribute(extra, 2));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 extra; varying vec2 vExtra; varying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvExtra = extra; vWP = (modelMatrix*vec4(transformed,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vExtra; varying vec3 vWP;
        float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }
        float tf(vec2 p){ return tn(p)*.5+tn(p*2.1)*.25+tn(p*4.3)*.125+tn(p*8.7)*.0625; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vWP.xz;
          float n = tf(p*1.7), fine = tn(p*9.0);
          diffuseColor.rgb *= 0.82 + 0.36*n;           // break up vertex-colour smoothness
          diffuseColor.rgb *= 0.92 + 0.16*fine;
          // furrows: ridges of soil every 0.9 m running north-south
          float fr = 0.5+0.5*sin(p.x*6.98);
          diffuseColor.rgb *= mix(1.0, 0.72 + 0.4*fr, vExtra.x);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.28, vExtra.y);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 p = vWP.xz; float e = 0.03;
          float amp = 0.035 + 0.05*vExtra.y + 0.05*vExtra.x;
          float b0 = tf(p*3.0);
          vec2 g = vec2(tf((p+vec2(e,0))*3.0)-b0, tf((p+vec2(0,e))*3.0)-b0)/e;
          g.x += vExtra.x * cos(p.x*6.98)*6.98*0.08;
          vec3 gw = vec3(g.x, 0.0, g.y);
          normal = normalize(normal - (viewMatrix*vec4(gw,0.0)).xyz*amp);
        }`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
