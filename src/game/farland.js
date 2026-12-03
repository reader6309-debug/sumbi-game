// What you see beyond the playable village: the rest of the island continuing inland,
// 지미봉 rising just south-east, 성산일출봉 on the sea to the east-south-east,
// and snow-capped 한라산 far to the west-south-west. Distances are compressed;
// the angles they occupy on the horizon are kept close to what you see from 하도리.
import * as THREE from 'three';
import { WORLD, heightAt, shoreZ } from './world.js';
import { fbm2, smooth } from './noise.js';

const HALLA = { x: -640, z: 250, r: 330, h: 62 };
const JIMI = { x: 205, z: 175, r: 55, h: 17 };
const SEONGSAN = { x: 470, z: 70, r: 55, h: 22 };

function cone(x, z, o, crater) {
  const d = Math.hypot(x - o.x, z - o.z) / o.r;
  if (d > 1.6) return 0;
  let h = o.h * Math.exp(-Math.pow(d, 1.8) * 2.2);
  if (crater) h -= o.h * crater * Math.exp(-Math.pow(d / 0.22, 2));
  return h;
}

function farHeight(x, z) {
  const half = WORLD / 2 - 2;
  if (Math.abs(x) < half && Math.abs(z) < half) return heightAt(x, z) - 0.9;
  const d = z - shoreZ(Math.max(-half, Math.min(half, x))) - Math.max(0, Math.abs(x) - half) * 0.12;
  let land = d < 0 ? -6 + d * 0.05 : 0.6 + 3.5 * smooth(0, 160, d) + 2.5 * fbm2(x * 0.01, z * 0.01, 3);
  land += cone(x, z, HALLA, 0.06) + cone(x, z, JIMI, 0.12);
  // 성산: a tuff cone standing in the sea, joined by a low neck
  const sd = Math.hypot(x - SEONGSAN.x, z - SEONGSAN.z) / SEONGSAN.r;
  if (sd < 1.3) {
    const rim = SEONGSAN.h * (1 - smooth(0.55, 1.05, sd)) * (0.75 + 0.25 * smooth(0.2, 0.6, sd)) * (0.85 + 0.15 * Math.sin(Math.atan2(z - SEONGSAN.z, x - SEONGSAN.x) * 11));
    land = Math.max(land, rim);
  }
  // shoreline mostly rises fast inland east of the village; keep a sea bay toward 성산
  if (x > 220 && z < 200) land = Math.min(land, -3 + (z - 90) * 0.04 + (sd < 1.3 ? 40 : 0));
  return land;
}

export function buildFarLand() {
  const size = 1800, seg = 300;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = farHeight(x, z);
    p.setY(i, h);
    const n = fbm2(x * 0.02, z * 0.02, 3);
    // winter fields and forest patches; snow on the upper slopes of 한라산
    let r = 0.34 + 0.08 * n, g = 0.36 + 0.06 * n, b = 0.2;
    if (n > 0.15) { r = 0.2; g = 0.27; b = 0.15; }
    const snow = smooth(HALLA.h * 0.55, HALLA.h * 0.72, h + 3 * n) * smooth(HALLA.r * 1.2, HALLA.r * 0.5, Math.hypot(x - HALLA.x, z - HALLA.z));
    r += (0.92 - r) * snow; g += (0.94 - g) * snow; b += (0.97 - b) * snow;
    if (h < 0.5) { r = 0.3; g = 0.29; b = 0.27; }
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = false;
  m.position.y = 0;
  return m;
}
