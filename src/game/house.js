// 제주 초가 (thatched house): low basalt walls, a rounded straw roof tied down with a
// rope lattice (집줄) against the wind, a wooden front with 창호지 doors, a 툇마루 porch.
// Also 정낭 (the Jeju "gate" of three poles), 장독대, 물허벅.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './noise.js';

const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

// ---------- shared materials ----------
export function makeHouseMaterials() {
  const thatch = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true, side: THREE.DoubleSide });
  thatch.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTU;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTU = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vTU;
        float sh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        float sn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(sh(i),sh(i+vec2(1,0)),f.x), mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x), f.y); }
        float straw(vec2 uv){ return sn(vec2(uv.x*190.0, uv.y*7.0))*0.55 + sn(vec2(uv.x*530.0, uv.y*19.0))*0.45; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float st = straw(vTU);
          diffuseColor.rgb *= 0.62 + 0.62*st;
          float clump = sn(vTU*vec2(23.0, 5.0));
          diffuseColor.rgb *= 0.85 + 0.3*clump; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.0015; float s0 = straw(vTU);
          float dx = (straw(vTU+vec2(e,0.0))-s0)/e;
          normal = normalize(normal + vec3(dx*0.0009, 0.0, 0.0)); }`);
  };
  const rope = new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xeee3c8, roughness: 0.9, emissive: 0xffb35c, emissiveIntensity: 0 });
  const mud = new THREE.MeshStandardMaterial({ color: 0x3d342b, roughness: 1 });
  const jar = new THREE.MeshStandardMaterial({ color: 0x5a3121, roughness: 0.38, metalness: 0.05 });
  const heobeok = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.7 });
  return { thatch, rope, wood, paper, mud, jar, heobeok };
}

// ---------- roof ----------
// superellipsoid cap over an a×c footprint: boxy in plan, loaf-shaped in section
function roofHeight(lx, lz, a, c, b, e1, e2) {
  const s = Math.pow(Math.pow(Math.abs(lx / a), 2 / e2) + Math.pow(Math.abs(lz / c), 2 / e2), e2 / 2);
  if (s >= 1) return 0;
  return b * Math.pow(1 - Math.pow(s, 2 / e1), e1 / 2);
}

function roofGeometry(a, c, b, rand) {
  const e1 = 0.9, e2 = 0.28;
  const rings = 26, segs = 120;
  const pos = [], uv = [], col = [], idx = [];
  const tint = () => {
    const w = rand();
    return [0.55 + 0.08 * w, 0.49 + 0.06 * w, 0.38 + 0.04 * w]; // weathered grey-gold straw
  };
  const base = tint();
  for (let i = 0; i <= rings; i++) {
    const s = i / rings;
    for (let j = 0; j <= segs; j++) {
      const ph = (j / segs) * Math.PI * 2;
      // thatch skirt: the last ring folds down to make the thick eave edge
      const ss = Math.min(s, 1);
      const x = a * ss * spow(Math.cos(ph), e2), z = c * ss * spow(Math.sin(ph), e2);
      let y = b * Math.pow(Math.max(0, 1 - Math.pow(ss, 2 / e1)), e1 / 2);
      // irregular, slightly sagging straw edge
      const wob = Math.sin(ph * 13.0 + rand() * 0.1) * 0.03 + Math.sin(ph * 41.0) * 0.015;
      y += wob * s;
      pos.push(x, y, z);
      uv.push(j / segs * (2 * (a + c)) / 4, s);
      const dark = 1 - 0.28 * Math.pow(s, 4); // eaves weathered darker
      col.push(base[0] * dark, base[1] * dark, base[2] * dark);
    }
  }
  // skirt ring
  const skirtStart = pos.length / 3;
  for (let j = 0; j <= segs; j++) {
    const ph = (j / segs) * Math.PI * 2;
    const x = a * 1.0 * spow(Math.cos(ph), e2), z = c * 1.0 * spow(Math.sin(ph), e2);
    pos.push(x * 0.985, -0.32, z * 0.985);
    uv.push(j / segs * (2 * (a + c)) / 4, 1.05);
    col.push(base[0] * 0.55, base[1] * 0.55, base[2] * 0.55);
  }
  const row = segs + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const p = i * row + j, q = p + row;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  for (let j = 0; j < segs; j++) {
    const p = rings * row + j, q = skirtStart + j;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, e1, e2 };
}

function ropeGeometry(a, c, b, e1, e2) {
  const parts = [];
  const lift = 0.035;
  const along = (pts) => {
    if (pts.length < 3) return;
    const curve = new THREE.CatmullRomCurve3(pts);
    parts.push(new THREE.TubeGeometry(curve, pts.length * 2, 0.022, 4, false));
  };
  // ropes running across the roof (front to back) every ~0.5 m
  const nx = Math.round((2 * a) / 0.5);
  for (let i = 1; i < nx; i++) {
    const x = -a + (i / nx) * 2 * a;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const z = -c + (k / 24) * 2 * c;
      const y = roofHeight(x * 0.999, z * 0.999, a, c, b, e1, e2);
      if (y > 0.02 || k === 0 || k === 24) pts.push(new THREE.Vector3(x, Math.max(y, -0.28) + lift, z * 1.0));
    }
    along(pts);
  }
  // ropes running lengthwise
  const nz = Math.round((2 * c) / 0.5);
  for (let i = 1; i < nz; i++) {
    const z = -c + (i / nz) * 2 * c;
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const x = -a + (k / 40) * 2 * a;
      const y = roofHeight(x * 0.999, z * 0.999, a, c, b, e1, e2);
      if (y > 0.02) pts.push(new THREE.Vector3(x, y + lift, z));
    }
    along(pts);
  }
  return mergeGeometries(parts);
}

// ---------- wood ----------
function plankBox(w, h, d, planksAlong, rand, horizontal = false) {
  const parts = [];
  const n = planksAlong;
  for (let i = 0; i < n; i++) {
    let g;
    if (horizontal) { const ph = h / n; g = new THREE.BoxGeometry(w, ph * 0.96, d); g.translate(0, -h / 2 + ph * (i + 0.5), 0); }
    else { const pw = w / n; g = new THREE.BoxGeometry(pw * 0.96, h, d); g.translate(-w / 2 + pw * (i + 0.5), 0, 0); }
    const t = 0.75 + rand() * 0.35;
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < c.length; k += 3) { c[k] = 0.36 * t; c[k + 1] = 0.25 * t; c[k + 2] = 0.16 * t; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}
function colored(g, r, gg, b) {
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let k = 0; k < c.length; k += 3) { c[k] = r; c[k + 1] = gg; c[k + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// ---------- the house ----------
// Built in house-local space: x along the length, front faces +z.
// stones: StoneBatch; toW(lx,lz)->[x,z] maps house-local to world for the stones.
export function buildChoga({ L = 9.6, W = 5.2, wallH = 1.75, rise = 1.55, seed = 1, mats, stones, toW, groundY }) {
  const rand = mulberry32(seed);
  const g = new THREE.Group();
  const hx = L / 2, hz = W / 2;
  const wp = (pts) => pts.map(([x, z]) => toW(x, z));
  const ground = () => groundY;

  // stone walls: back, both ends, and the two front corners (the middle front is wood)
  const sideFront = 1.5;
  const st = { height: wallH, stone: 0.5, gapChance: 0.0, ground };
  stones.wall(wp([[-hx, -hz], [hx, -hz]]), st);
  stones.wall(wp([[hx, -hz], [hx, hz]]), st);
  stones.wall(wp([[-hx, hz], [-hx, -hz]]), st);
  stones.wall(wp([[hx, hz], [hx - sideFront, hz]]), st);
  stones.wall(wp([[-hx + sideFront, hz], [-hx, hz]]), st);
  // mud core behind the stones fills the chinks
  const core = new THREE.Mesh(new THREE.BoxGeometry(L - 0.5, wallH, W - 0.5), mats.mud);
  core.position.y = wallH / 2;
  core.castShadow = true; core.receiveShadow = true;
  g.add(core);

  // wooden front (상방 doors and 창호지 windows), set back under the eave
  const fw = L - 2 * sideFront;
  const front = new THREE.Mesh(plankBox(fw, wallH, 0.08, Math.round(fw / 0.24), rand), mats.wood);
  front.position.set(0, wallH / 2, hz - 0.45);
  front.castShadow = true; front.receiveShadow = true;
  g.add(front);
  // door/window frames with paper panels; the panels glow warmly at night
  const panels = [];
  const nDoors = 4;
  for (let i = 0; i < nDoors; i++) {
    const x = -fw / 2 + fw * (i + 0.5) / nDoors;
    const frame = new THREE.Mesh(colored(new THREE.BoxGeometry(fw / nDoors * 0.86, wallH * 0.78, 0.06), 0.2, 0.13, 0.08), mats.wood);
    frame.position.set(x, wallH * 0.45, hz - 0.39);
    g.add(frame);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(fw / nDoors * 0.74, wallH * 0.66), mats.paper);
    paper.position.set(x, wallH * 0.45, hz - 0.355);
    g.add(paper);
    panels.push(paper);
    // lattice (살) over the paper
    const lat = [];
    for (let k = 1; k < 4; k++) { const b = new THREE.BoxGeometry(0.025, wallH * 0.66, 0.02); b.translate(-fw / nDoors * 0.37 + k * fw / nDoors * 0.74 / 4, 0, 0); lat.push(b); }
    for (let k = 1; k < 6; k++) { const b = new THREE.BoxGeometry(fw / nDoors * 0.74, 0.025, 0.02); b.translate(0, -wallH * 0.33 + k * wallH * 0.66 / 6, 0); lat.push(b); }
    const lm = new THREE.Mesh(colored(mergeGeometries(lat), 0.25, 0.17, 0.1), mats.wood);
    lm.position.set(x, wallH * 0.45, hz - 0.34);
    g.add(lm);
  }
  // posts
  for (const x of [-fw / 2, -fw / 6, fw / 6, fw / 2]) {
    const post = new THREE.Mesh(colored(new THREE.CylinderGeometry(0.09, 0.1, wallH + 0.2, 8), 0.27, 0.19, 0.12), mats.wood);
    post.position.set(x, (wallH + 0.2) / 2, hz - 0.2);
    post.castShadow = true;
    g.add(post);
  }
  // 툇마루 (porch)
  const deck = new THREE.Mesh(plankBox(fw, 0.08, 0.95, 9, rand, false), mats.wood);
  deck.rotation.y = Math.PI / 2; deck.scale.set(1, 1, 1);
  deck.geometry = plankBox(0.95, 0.08, fw, 1, rand, false);
  deck.geometry = plankBox(fw, 0.08, 0.95, Math.round(fw / 0.3), rand);
  deck.rotation.y = 0;
  deck.position.set(0, 0.42, hz + 0.02);
  deck.castShadow = true; deck.receiveShadow = true;
  g.add(deck);
  for (const x of [-fw / 2 + 0.2, 0, fw / 2 - 0.2]) {
    const leg = new THREE.Mesh(colored(new THREE.BoxGeometry(0.12, 0.42, 0.12), 0.22, 0.15, 0.09), mats.wood);
    leg.position.set(x, 0.21, hz + 0.4);
    g.add(leg);
  }
  // stone step (댓돌)
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.5), mats.stone);
  step.position.set(0, 0.11, hz + 0.85);
  step.castShadow = true; step.receiveShadow = true;
  g.add(step);

  // roof
  const a = hx + 0.55, c = hz + 0.6;
  const { geo, e1, e2 } = roofGeometry(a, c, rise, rand);
  const roof = new THREE.Mesh(geo, mats.thatch);
  roof.position.y = wallH + 0.05;
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);
  const ropes = new THREE.Mesh(ropeGeometry(a, c, rise, e1, e2), mats.rope);
  ropes.position.y = wallH + 0.05;
  ropes.castShadow = true;
  g.add(ropes);
  // eave beam under the thatch edge at the front
  const beam = new THREE.Mesh(colored(new THREE.BoxGeometry(L + 0.6, 0.14, 0.14), 0.24, 0.16, 0.1), mats.wood);
  beam.position.set(0, wallH + 0.02, hz - 0.15);
  g.add(beam);

  g.userData.panels = panels;
  g.userData.footprint = { hx: hx + 0.3, hz: hz + 0.3 };
  g.userData.door = new THREE.Vector3(0, 0, hz + 1.3);
  return g;
}

// ---------- 정낭: two stone posts with three holes, three wooden poles ----------
export function buildJeongnang(width, polesDown, mats) {
  const g = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.34, 1.25, 0.3, 2, 4, 2);
  const p = postGeo.attributes.position;
  const r = mulberry32(width * 100 | 0);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.92 + r() * 0.16), p.getY(i), p.getZ(i) * (0.9 + r() * 0.2));
  postGeo.computeVertexNormals();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, mats.stone);
    post.position.set(s * width / 2, 0.62, 0);
    post.castShadow = true; post.receiveShadow = true;
    g.add(post);
  }
  // 3 poles; "down" poles lean on the ground at one end. All three up = the owner is far away.
  for (let k = 0; k < 3; k++) {
    const pole = new THREE.Mesh(colored(new THREE.CylinderGeometry(0.045, 0.055, width + 0.5, 7), 0.42, 0.32, 0.2), mats.wood);
    pole.rotation.z = Math.PI / 2;
    const y = 0.38 + k * 0.32;
    pole.position.set(0, y, 0);
    if (k >= 3 - polesDown) {
      pole.position.set(width / 2 - 0.2, y / 2, 0.25);
      pole.rotation.z = Math.PI / 2 - Math.atan2(y, width);
    }
    pole.castShadow = true;
    g.add(pole);
  }
  return g;
}

// ---------- 장독대 + 물허벅 ----------
function lathe(profile, seg = 20) { return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg); }
export function buildJangdokdae(mats, seed) {
  const r = mulberry32(seed);
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.3, 10), mats.stone);
  base.position.y = 0.15; base.receiveShadow = true; base.castShadow = true;
  g.add(base);
  const big = lathe([[0, 0], [0.22, 0.02], [0.36, 0.22], [0.4, 0.42], [0.34, 0.62], [0.2, 0.7], [0.21, 0.74], [0, 0.74]]);
  const lid = lathe([[0, 0.05], [0.26, 0.0], [0.24, -0.04], [0, -0.03]]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r(), d = i === 0 ? 0 : 0.62;
    const s = i === 0 ? 1.15 : 0.7 + r() * 0.3;
    const j = new THREE.Mesh(big, mats.jar);
    j.scale.setScalar(s);
    j.position.set(Math.cos(a) * d, 0.3, Math.sin(a) * d);
    j.castShadow = true; j.receiveShadow = true;
    const l = new THREE.Mesh(lid, mats.jar);
    l.position.y = 0.74; j.add(l);
    g.add(j);
  }
  return g;
}
export function buildHeobeok(mats) {
  // 허벅: Jeju's narrow-necked water jar, carried on the back in a 구덕 basket
  const geo = lathe([[0, 0], [0.13, 0.01], [0.22, 0.12], [0.24, 0.24], [0.2, 0.36], [0.08, 0.46], [0.05, 0.52], [0.065, 0.56], [0, 0.56]], 18);
  const m = new THREE.Mesh(geo, mats.heobeok);
  m.castShadow = true;
  return m;
}
