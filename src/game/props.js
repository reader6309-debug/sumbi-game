// Village and shore set-dressing: 불턱, 테왁·망사리, 도대불, 포구와 테우, 원담,
// 폭낭 (bare in December), 동백 in bloom, carrot / 월동무 fields, grass, shore boulders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm2, noise2, smooth } from './noise.js';
import { heightAt, shoreZ, coveMask, pathMask, fieldAt, FIELDS, COMPOUNDS, toLocal, PLAZA } from './world.js';

const std = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

// shared wind clock; plants sway with gusts that roll across the island from the north-east
export const wind = { value: 0 };
export function windify(mat, amount = 1, mode = 'height') {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
#ifdef USE_INSTANCING
          vec3 wpos = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
#else
          vec3 wpos = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
#endif
          float h = ${mode === 'height' ? 'max(position.y, 0.0)' : 'length(position)'};
          float gust = 0.55 + 0.45*sin(uWind*0.9 + wpos.x*0.11 + wpos.z*0.07);
          float sway = sin(uWind*2.3 + wpos.x*0.7 + wpos.z*0.5) * gust;
          float flick = sin(uWind*7.1 + wpos.x*3.0 + position.x*20.0) * 0.25;
          vec2 dir = normalize(vec2(-0.6, 0.8));
          transformed.xz += dir * (sway + flick) * h * h * ${(0.9 * amount).toFixed(3)};
          transformed.y -= abs(sway) * h * h * ${(0.25 * amount).toFixed(3)};
        }`);
  };
  mat.customProgramCacheKey = () => 'wind' + amount + mode;
  return mat;
}
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

// ---------- 테왁 + 망사리 ----------
export function buildTewak() {
  const g = new THREE.Group();
  // modern 테왁: orange styrofoam float wrapped in a net
  const ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), std(0xf06a1c, 0.55)));
  ball.scale.y = 0.86; g.add(ball);
  const netMat = std(0x2c2a26, 0.9);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.006, 4, 32), netMat);
    r.rotation.y = i * Math.PI / 6; r.scale.y = 0.86; g.add(r);
  }
  // 망사리: the mesh bag hanging below for the catch
  const bagPts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; bagPts.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI) * 0.17, -0.2 - t * 0.55)); }
  const bag = new THREE.Mesh(new THREE.LatheGeometry(bagPts, 14), new THREE.MeshStandardMaterial({ color: 0x3f6e5a, roughness: 0.9, wireframe: true }));
  g.add(bag);
  return g;
}

// ---------- 불턱: the haenyeo's stone windbreak with a fire pit ----------
export function buildBulteok(stones, cx, cz) {
  const g = new THREE.Group();
  const pts = [];
  const r = 3.1;
  // open toward the land (south, +z)
  for (let a = Math.PI * 0.62; a <= Math.PI * 2.38; a += 0.18) pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.9]);
  stones.wall(pts, { height: 1.3, stone: 0.52, gapChance: 0.02 });
  const gy = heightAt(cx, cz);
  // fire pit
  const pit = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    stones.add(new THREE.Vector3(cx + Math.cos(a) * 0.55, gy + 0.08, cz + Math.sin(a) * 0.55), new THREE.Vector3(0.17, 0.12, 0.14), a, 0.2, 0.8);
  }
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16), std(0x2a2724, 1));
  ash.rotation.x = -Math.PI / 2; ash.position.set(cx, gy + 0.03, cz); ash.receiveShadow = true; g.add(ash);
  const logMat = std(0x2b1d14, 0.95);
  for (let i = 0; i < 4; i++) {
    const l = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.7, 7), logMat));
    l.rotation.set(Math.PI / 2 - 0.25, i * 0.9, 0); l.position.set(cx + Math.cos(i * 1.6) * 0.12, gy + 0.12, cz + Math.sin(i * 1.6) * 0.12); g.add(l);
  }
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
  ember.scale.y = 0.35; ember.position.set(cx, gy + 0.05, cz); g.add(ember);
  const fire = new THREE.PointLight(0xff8a3a, 0, 9, 1.8);
  fire.position.set(cx, gy + 0.6, cz); g.add(fire);
  // stone seats
  for (const a of [0.9, 2.3, 3.9, 5.2]) {
    stones.add(new THREE.Vector3(cx + Math.cos(a) * 1.7, gy + 0.18, cz + Math.sin(a) * 1.5), new THREE.Vector3(0.38, 0.22, 0.3), a, 0.1, 1.1);
  }
  // gear resting against the wall
  for (const [dx, dz] of [[-1.9, -1.6], [-2.3, -0.8], [2.0, -1.7]]) {
    const t = buildTewak(); t.position.set(cx + dx, gy + 0.25, cz + dz); t.rotation.z = 0.3; g.add(t);
  }
  g.userData.fire = fire; g.userData.ember = ember;
  return g;
}

// ---------- 도대불: old stone lighthouse at the 포구 ----------
export function buildDodaebul(stones, x, z) {
  const g = new THREE.Group();
  const gy = heightAt(x, z);
  const rand = mulberry32(55);
  // tapered drum of stacked stones
  const layers = 9;
  for (let k = 0; k < layers; k++) {
    const r = 1.05 - k * 0.07;
    const n = Math.round(2 * Math.PI * r / 0.42);
    for (let i = 0; i < n; i++) {
      const a = (i + (k % 2) * 0.5) / n * Math.PI * 2;
      stones.add(new THREE.Vector3(x + Math.cos(a) * r, gy + 0.2 + k * 0.3, z + Math.sin(a) * r), new THREE.Vector3(0.24, 0.17, 0.17), -a + Math.PI / 2, 0.15, 0.95 + rand() * 0.2);
    }
  }
  const core = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.95, layers * 0.3, 14), std(0x2c2a27, 1)));
  core.position.set(x, gy + layers * 0.15 + 0.1, z); g.add(core);
  // lamp house
  const top = gy + layers * 0.3 + 0.2;
  const slab = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 12), std(0x3a3733, 0.9)));
  slab.position.set(x, top, z); g.add(slab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), new THREE.MeshStandardMaterial({ color: 0xffe3a8, emissive: 0xffb050, emissiveIntensity: 0, roughness: 0.3 }));
  glass.position.set(x, top + 0.29, z); g.add(glass);
  const hat = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 4), std(0x2a2522, 0.8)));
  hat.rotation.y = Math.PI / 4; hat.position.set(x, top + 0.64, z); g.add(hat);
  const lamp = new THREE.PointLight(0xffb45a, 0, 22, 1.6);
  lamp.position.set(x, top + 0.3, z); g.add(lamp);
  g.userData.lamp = lamp; g.userData.glass = glass;
  return g;
}

// ---------- 테우: log raft ----------
export function buildTeu() {
  const g = new THREE.Group();
  const logMat = std(0x7a6046, 0.9);
  for (let i = 0; i < 8; i++) {
    const r = 0.13 + (i === 3 || i === 4 ? 0.02 : 0);
    const l = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, 4.6 - Math.abs(i - 3.5) * 0.25, 9), logMat));
    l.rotation.x = Math.PI / 2; l.position.set((i - 3.5) * 0.25, 0, 0); g.add(l);
  }
  for (const z of [-1.5, 0, 1.5]) {
    const cross = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.12), std(0x5a4632, 0.9)));
    cross.position.set(0, 0.15, z); g.add(cross);
  }
  const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.2, 6), logMat));
  mast.position.set(0, 1.25, 0.6); g.add(mast);
  return g;
}

// ---------- 폭낭 (팽나무): the village guardian tree, bare in winter ----------
export function buildPoknang(x, z, seed = 3) {
  const rand = mulberry32(seed);
  const parts = [];
  const leafPts = [];
  function branch(p0, dir, len, rad, depth) {
    const p1 = p0.clone().addScaledVector(dir, len);
    const mid = p0.clone().lerp(p1, 0.5).add(new THREE.Vector3((rand() - 0.5) * len * 0.25, (rand() - 0.3) * len * 0.15, (rand() - 0.5) * len * 0.25));
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const ts = depth < 2 ? 14 : 5, rs = depth < 1 ? 22 : depth < 3 ? 12 : 5;
    const tube = new THREE.TubeGeometry(curve, ts, rad, rs, false);
    // taper each ring toward the child branch radius, with a little bark lumpiness
    const pos = tube.attributes.position;
    for (let i = 0; i <= ts; i++) {
      const c = curve.getPointAt(i / ts);
      const k = 1 - 0.38 * (i / ts);
      for (let j = 0; j <= rs; j++) {
        const vi = i * (rs + 1) + j;
        const lump = 1 + 0.08 * Math.sin(j * 2.1 + i * 1.3 + depth);
        pos.setXYZ(vi, c.x + (pos.getX(vi) - c.x) * k * lump, c.y + (pos.getY(vi) - c.y) * k * lump, c.z + (pos.getZ(vi) - c.z) * k * lump);
      }
    }
    tube.computeVertexNormals();
    parts.push(tube);
    if (depth >= 5 || rad < 0.025) { leafPts.push(p1); return; }
    const kids = depth < 1 ? 4 : (rand() < 0.4 ? 3 : 2);
    for (let i = 0; i < kids; i++) {
      const nd = dir.clone().add(new THREE.Vector3((rand() - 0.5) * 1.5, (rand() - 0.2) * 0.8, (rand() - 0.5) * 1.5));
      // wind-swept: Jeju's coastal trees lean away from the north wind
      nd.z += 0.25; nd.y = Math.max(nd.y, depth < 2 ? 0.15 : -0.2);
      nd.normalize();
      branch(p1, nd, len * (0.68 + rand() * 0.15), rad * 0.62, depth + 1);
    }
  }
  const base = new THREE.Vector3(0, -0.3, 0);
  branch(base, new THREE.Vector3(0.1, 1, 0.15).normalize(), 3.0, 0.42, 0);
  const geo = mergeGeometries(parts.map((p) => p.toNonIndexed ? p.toNonIndexed() : p));
  const bark = std(0x5b5146, 0.95);
  const tree = shadowed(new THREE.Mesh(geo, bark));
  const g = new THREE.Group();
  g.add(tree);
  // root flare
  const flare = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.85, 0.7, 14), bark));
  flare.position.y = 0.15; g.add(flare);
  // a few last yellow leaves clinging on
  const lg = new THREE.PlaneGeometry(0.09, 0.07);
  const leaves = new THREE.InstancedMesh(lg, std(0xc49a3a, 0.8, { side: THREE.DoubleSide }), leafPts.length * 2);
  const d = new THREE.Object3D();
  let n = 0;
  for (const p of leafPts) for (let k = 0; k < 2; k++) {
    if (rand() < 0.5) continue;
    d.position.copy(p).add(new THREE.Vector3((rand() - 0.5) * 0.3, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.3));
    d.rotation.set(rand() * 3, rand() * 3, rand() * 3); d.updateMatrix(); leaves.setMatrixAt(n++, d.matrix);
  }
  leaves.count = n; g.add(leaves);
  g.position.set(x, heightAt(x, z), z);
  return g;
}

// ---------- 동백: evergreen camellia in bloom ----------
export function buildCamellia(seed) {
  const rand = mulberry32(seed);
  const g = new THREE.Group();
  const h = 2.2 + rand() * 1.4;
  const trunk = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, h * 0.55, 7), std(0x6d6157, 0.8)));
  trunk.position.y = h * 0.27; g.add(trunk);
  const verts = [], norms = [], cols = [];
  const flowers = [];
  const clusters = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < clusters; i++) {
    const c = new THREE.Vector3((rand() - 0.5) * 1.1, h * (0.5 + rand() * 0.45), (rand() - 0.5) * 1.1);
    const r = 0.55 + rand() * 0.4;
    for (let k = 0; k < 170; k++) {
      const d = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (d.lengthSq() > 1) { k--; continue; }
      d.normalize();
      const p = c.clone().addScaledVector(d, r * (0.6 + 0.4 * rand()));
      const t1 = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(d).normalize();
      const t2 = d.clone().cross(t1).normalize();
      const L = 0.075 + rand() * 0.03, W = 0.04;
      const a = p.clone().addScaledVector(t1, -L), b = p.clone().addScaledVector(t2, W), e = p.clone().addScaledVector(t1, L), f = p.clone().addScaledVector(t2, -W);
      const sh = 0.75 + 0.3 * rand() + 0.2 * d.y;
      for (const v of [a, b, e, a, e, f]) { verts.push(v.x, v.y, v.z); norms.push(d.x, d.y, d.z); cols.push(0.07 * sh, 0.2 * sh, 0.09 * sh); }
      if (rand() < 0.06 && d.y > -0.3) flowers.push(p.clone().addScaledVector(d, 0.04));
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  cg.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.add(shadowed(new THREE.Mesh(cg, windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide }), 0.012))));
  const fg = new THREE.SphereGeometry(0.06, 8, 6);
  const fm = new THREE.InstancedMesh(fg, std(0xc4142a, 0.55), flowers.length);
  const d = new THREE.Object3D();
  flowers.forEach((p, i) => { d.position.copy(p); d.scale.set(1, 0.7, 1); d.updateMatrix(); fm.setMatrixAt(i, d.matrix); });
  g.add(fm);
  // a few fallen blossoms on the ground (camellias drop whole)
  const fallen = new THREE.InstancedMesh(fg, std(0xa8102a, 0.6), 10);
  for (let i = 0; i < 10; i++) { d.position.set((rand() - 0.5) * 2.2, 0.03, (rand() - 0.5) * 2.2); d.scale.set(1, 0.5, 1); d.updateMatrix(); fallen.setMatrixAt(i, d.matrix); }
  g.add(fallen);
  return g;
}

// ---------- crops ----------
function carrotTop() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.ConeGeometry(0.06, 0.32, 4, 1, true);
    g.translate(0, 0.16, 0); g.rotateZ(0.45); g.rotateY(a);
    parts.push(g);
  }
  return mergeGeometries(parts);
}
function radishTop() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const g = new THREE.PlaneGeometry(0.16, 0.42, 1, 2);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, -(y + 0.21) * (y + 0.21) * 0.9); }
    g.translate(0, 0.21, 0); g.rotateX(-0.75); g.rotateY(a);
    parts.push(g);
  }
  const root = new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8); root.translate(0, 0.04, 0);
  const r2 = root.toNonIndexed(); r2.deleteAttribute('uv');
  const leaves = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.toNonIndexed(); }));
  return { leaves, root: r2 };
}

export function buildCrops(scene) {
  const rand = mulberry32(91);
  const carrots = [], radish = [];
  for (const f of FIELDS) {
    if (f.crop === 'fallow') continue;
    const rowGap = 0.9, along = f.crop === 'carrot' ? 0.22 : 0.42;
    for (let x = f.x0 + 1.6; x < f.x1 - 1.4; x += rowGap) {
      for (let z = f.z0 + 1.6; z < f.z1 - 1.4; z += along) {
        if (rand() < 0.04) continue;
        const px = x + 0.45 + (rand() - 0.5) * 0.08 - ((x * 6.98) % (Math.PI * 2)) * 0; // on the ridge
        (f.crop === 'carrot' ? carrots : radish).push([px, z + (rand() - 0.5) * 0.06, rand()]);
      }
    }
  }
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  const cm = new THREE.InstancedMesh(carrotTop(), windify(std(0xffffff, 0.75, { side: THREE.DoubleSide }), 0.8), carrots.length);
  carrots.forEach(([x, z, r], i) => {
    d.position.set(x, heightAt(x, z) - 0.02, z); d.rotation.set(0, r * 6, 0); d.scale.setScalar(0.8 + r * 0.5); d.updateMatrix();
    cm.setMatrixAt(i, d.matrix); cm.setColorAt(i, c.setHSL(0.27 + r * 0.04, 0.55, 0.26 + r * 0.08));
  });
  cm.receiveShadow = true; scene.add(cm);
  const rt = radishTop();
  const rm = new THREE.InstancedMesh(rt.leaves, windify(std(0xffffff, 0.6, { side: THREE.DoubleSide }), 0.3), radish.length);
  const rr = new THREE.InstancedMesh(rt.root, std(0xeeeadc, 0.5), radish.length);
  radish.forEach(([x, z, r], i) => {
    d.position.set(x, heightAt(x, z) - 0.02, z); d.rotation.set(0, r * 6, 0); d.scale.setScalar(0.85 + r * 0.4); d.updateMatrix();
    rm.setMatrixAt(i, d.matrix); rr.setMatrixAt(i, d.matrix); rm.setColorAt(i, c.setHSL(0.24 + r * 0.04, 0.5, 0.24 + r * 0.06));
  });
  rm.castShadow = true; rm.receiveShadow = true;
  scene.add(rm, rr);
}

// ---------- grass tufts ----------
// Dense, short winter grass: each tuft is ~11 curved blades, dark at the base and pale at
// the tip; tufts are densest around the village and thin out with distance.
export function buildGrass(scene, avoid) {
  const rand = mulberry32(17);
  const blades = [];
  for (let i = 0; i < 11; i++) {
    const h = 0.16 + rand() * 0.2, w = 0.035 + rand() * 0.02;
    const g = new THREE.PlaneGeometry(w, h, 1, 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const t = (p.getY(k) + h / 2) / h;
      p.setX(k, p.getX(k) * (1 - t * 0.85));
      p.setY(k, t * h);
      p.setZ(k, t * t * h * 0.55);
      const v = 0.45 + 0.75 * t; col[k * 3] = v; col[k * 3 + 1] = v; col[k * 3 + 2] = v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    g.rotateY(rand() * Math.PI * 2);
    g.translate((rand() - 0.5) * 0.14, 0, (rand() - 0.5) * 0.14);
    blades.push(g);
  }
  const geo = mergeGeometries(blades);
  const mat = windify(std(0xffffff, 0.92, { side: THREE.DoubleSide, vertexColors: true }), 1.2);
  const N = 42000;
  const im = new THREE.InstancedMesh(geo, mat, N);
  const d = new THREE.Object3D(); const c = new THREE.Color();
  let n = 0;
  for (let tries = 0; tries < N * 5 && n < N; tries++) {
    // denser near the village centre
    const r = Math.pow(rand(), 0.75) * 105, a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r, z = 6 + Math.sin(a) * r;
    const dsh = z - shoreZ(x);
    if (dsh < 7 + 4 * noise2(x * 0.2, z * 0.2)) continue;
    const pm = pathMask(x, z);
    if (pm > 0.55 || fieldAt(x - 0.5, z - 0.5) || avoid(x, z)) continue;
    const dens = smooth(-0.35, 0.35, fbm2(x * 0.07, z * 0.07, 3)) * (1 - pm);
    if (rand() > 0.3 + dens * 0.7) continue;
    d.position.set(x, heightAt(x, z) - 0.02, z);
    d.rotation.set(0, rand() * 6.28, 0);
    const s = 0.75 + rand() * 0.7; d.scale.set(s, s * (0.6 + dens * 0.7), s);
    d.updateMatrix(); im.setMatrixAt(n, d.matrix);
    const dry = smooth(-0.25, 0.45, fbm2(x * 0.05, z * 0.05, 3));
    im.setColorAt(n, c.setRGB(0.42 + dry * 0.22, 0.47 + dry * 0.08, 0.2 + dry * 0.04).multiplyScalar(0.85 + rand() * 0.25));
    n++;
  }
  im.count = n; im.receiveShadow = true;
  scene.add(im);
}

// ---------- shore boulders ----------
export function scatterShoreRocks(stones) {
  const rand = mulberry32(23);
  for (let i = 0; i < 1400; i++) {
    const x = (rand() - 0.5) * 240;
    const dsh = (rand() - 0.65) * 22;
    const z = shoreZ(x) + dsh;
    if (coveMask(x, z) > 0.3) continue;
    const h = heightAt(x, z);
    if (h < -1.2 || h > 1.2) continue;
    const s = 0.16 + Math.pow(rand(), 2.8) * 1.0;
    stones.add(new THREE.Vector3(x, h + s * 0.05, z), new THREE.Vector3(s, s * (0.35 + rand() * 0.3), s * (0.8 + rand() * 0.3)), rand() * 6, 0.35, 0.6 + rand() * 0.3);
  }
}

// ---------- 원담: stone fish-trap wall in the shallows ----------
export function buildWondam(stones, cx, cz, r) {
  const pts = [];
  for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += 0.12) pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.75]);
  stones.wall(pts, { height: 1.4, stone: 0.55, gapChance: 0.04, ground: (x, z) => Math.min(heightAt(x, z), -0.5) });
}

// ---------- collectibles ----------
export function buildShell(kind) {
  if (kind === 'bomal') {
    // 보말: small top shell
    const g = new THREE.ConeGeometry(0.06, 0.08, 10); g.translate(0, 0.04, 0);
    return shadowed(new THREE.Mesh(g, std(0x4b4038, 0.5)));
  }
  if (kind === 'gujaenggi') {
    // 구쟁기 (소라): spiky turban shell
    const g = new THREE.Group();
    const body = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), std(0x6d5c44, 0.6)));
    body.scale.set(1, 0.9, 1); g.add(body);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 5), std(0x5a4a36, 0.7));
      const a = i / 8 * Math.PI * 2; sp.position.set(Math.cos(a) * 0.085, 0.02, Math.sin(a) * 0.085); sp.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(sp);
    }
    return g;
  }
  // 메역 (미역): a ribbon of brown kelp
  const g = new THREE.PlaneGeometry(0.16, 0.7, 2, 8);
  const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, Math.sin(y * 9) * 0.04); p.setX(k, p.getX(k) * (1 + Math.sin(y * 14) * 0.25)); }
  g.rotateX(-Math.PI / 2 + 0.05);
  return shadowed(new THREE.Mesh(g, std(0x4a3d1c, 0.4, { side: THREE.DoubleSide })));
}

export function buildSumgyeol() {
  // 숨결: a breath of light — soft core with slowly turning wisps
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd8fff6 }));
  g.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7fe8d8, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(halo);
  const light = new THREE.PointLight(0x9ff4e6, 0.8, 4, 2); g.add(light);
  g.userData.spin = (t) => { halo.scale.setScalar(1 + Math.sin(t * 2.2) * 0.12); core.position.y = Math.sin(t * 1.4) * 0.06; };
  return g;
}

export { COMPOUNDS, toLocal, PLAZA };
