// Basalt: the stone everything in a Jeju village is made of. Shared rock shapes,
// a porous basalt material, and the dry-stacked wall builder (돌담 — 울담, 올레담, 밭담).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, noise2 } from './noise.js';
import { heightAt } from './world.js';

export function basaltMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: opts.color ?? 0xffffff, vertexColors: !!opts.vertexColors, roughness: 0.72, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBP; varying vec3 vBN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vBP = (modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;
          vBN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
        #else
          vBN = normalize(mat3(modelMatrix)*objectNormal);
          vBP = (modelMatrix*vec4(transformed,1.0)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBP; varying vec3 vBN;
        float bh(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float bn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float vesicle(vec3 p){ // small gas holes typical of 제주 현무암
          vec3 q = p*16.0; vec3 i = floor(q); float d = 1.0;
          for(int k=0;k<8;k++){ vec3 o = vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));
            vec3 c = i+o + vec3(bh(i+o), bh(i+o+7.1), bh(i+o+3.3))*0.8; d = min(d, length(q-c)); }
          float patchy = smoothstep(0.35, 0.75, bn(p*1.9+5.0));
          return smoothstep(0.2 + 0.1*bh(i), 0.1, d) * patchy; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n = bn(vBP*2.3)*0.6 + bn(vBP*7.0)*0.4;
          float v = vesicle(vBP);
          diffuseColor.rgb *= 0.9 + 0.2*bn(vBP*0.8);
          // lichen: pale grey-green spots on upward stone faces
          float lich = smoothstep(0.62, 0.78, bn(vBP*3.7+11.0)) * smoothstep(0.2, 0.8, vBN.y*0.5+0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.05,1.12,1.0), lich*0.0); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 wp = vBP; float e = 0.015;
          float f0 = bn(wp*6.0) - vesicle(wp)*0.6;
          vec3 g = vec3(bn((wp+vec3(e,0,0))*6.0)-vesicle(wp+vec3(e,0,0))*0.6-f0,
                        bn((wp+vec3(0,e,0))*6.0)-vesicle(wp+vec3(0,e,0))*0.6-f0,
                        bn((wp+vec3(0,0,e))*6.0)-vesicle(wp+vec3(0,0,e))*0.6-f0)/e;
          normal = normalize(normal - (viewMatrix*vec4(g,0.0)).xyz*0.004); }`);
  };
  return m;
}

// a broken fieldstone: a lumpy sphere chopped by several random planes, so it has the
// flat fracture faces and blunt edges of split basalt rather than a pebble's roundness
export function rockGeometry(seed, detail = 3) {
  const rand = mulberry32(seed);
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  const ox = rand() * 50, oy = rand() * 50;
  const cuts = [];
  const nc = 5 + Math.floor(rand() * 4);
  for (let k = 0; k < nc; k++) {
    const n = new THREE.Vector3(rand() * 2 - 1, (rand() * 2 - 1) * 0.7, rand() * 2 - 1).normalize();
    cuts.push({ n, o: 0.42 + rand() * 0.3 });
  }
  const sx = 0.85 + rand() * 0.45, sy = 0.62 + rand() * 0.3, sz = 0.75 + rand() * 0.35;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise2(v.x * 2.1 + ox, v.z * 2.1 + v.y * 1.7 + oy);
    v.multiplyScalar(0.92 + 0.12 * n);
    for (const c of cuts) { const d = v.dot(c.n) - c.o - 0.12; if (d > 0) v.addScaledVector(c.n, -d * 0.45); }
    v.set(v.x * sx, v.y * sy, v.z * sz);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Collects stones from many walls, then builds a few InstancedMeshes.
export class StoneBatch {
  constructor(variants = 5) {
    this.geos = Array.from({ length: variants }, (_, i) => rockGeometry(101 + i * 17));
    this.items = this.geos.map(() => []);
    this.rand = mulberry32(7);
    this.colliders = [];
  }
  add(pos, scale, rotY, tilt = 0.25, tone = 1) {
    const r = this.rand;
    const v = Math.floor(r() * this.geos.length);
    const m = new THREE.Matrix4().compose(
      pos, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * tilt, rotY + (r() - 0.5) * 0.6, (r() - 0.5) * tilt)), scale);
    this.items[v].push({ m, tone });
  }
  // dry-stacked wall along a polyline. Jeju walls are one stone thick, with chinks of light.
  wall(pts, { height = 1.25, stone = 0.42, gapChance = 0.06, ground = heightAt } = {}) {
    const r = this.rand;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new THREE.Vector2(...pts[i]), b = new THREE.Vector2(...pts[i + 1]);
      const len = a.distanceTo(b);
      const dir = b.clone().sub(a).normalize();
      const yaw = Math.atan2(dir.x, dir.y) + Math.PI / 2;
      this.colliders.push({ type: 'seg', ax: a.x, az: a.y, bx: b.x, bz: b.y, r: 0.42 });
      const layers = Math.max(2, Math.round(height / (stone * 0.78)));
      for (let k = 0; k < layers; k++) {
        const top = k === layers - 1;
        let t = (k % 2) * stone * 0.5 + r() * 0.1;
        while (t < len) {
          const s = stone * (top ? 0.8 + r() * 0.35 : 0.85 + r() * 0.5);
          if (r() > gapChance) {
            const px = a.x + dir.x * t + (r() - 0.5) * 0.08, pz = a.y + dir.y * t + (r() - 0.5) * 0.08;
            const gy = ground(px, pz);
            const y = gy + stone * 0.42 + k * stone * 0.74 + (r() - 0.5) * 0.05;
            this.add(new THREE.Vector3(px, y, pz), new THREE.Vector3(s * 0.62, s * (0.42 + r() * 0.12), s * 0.42), yaw, 0.35, 0.85 + r() * 0.3);
          }
          t += s * (1.05 + r() * 0.15);
        }
      }
    }
  }
  build(material) {
    const group = new THREE.Group();
    this.geos.forEach((g, i) => {
      const list = this.items[i];
      if (!list.length) return;
      const im = new THREE.InstancedMesh(g, material, list.length);
      const c = new THREE.Color();
      list.forEach((it, k) => {
        im.setMatrixAt(k, it.m);
        c.setRGB(0.135 * it.tone, 0.14 * it.tone, 0.155 * it.tone);
        im.setColorAt(k, c);
      });
      im.castShadow = true; im.receiveShadow = true;
      group.add(im);
    });
    return group;
  }
}
