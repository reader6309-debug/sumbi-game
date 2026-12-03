// 숨비 — 1장 숨비마을 (하도리). Builds the village, the player and the villagers,
// and runs walking, talking, gathering, the day/night clock and sleep.
import * as THREE from 'three';
import './toon.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';

import { mulberry32, smooth } from './noise.js';
import { heightAt, shoreZ, coveMask, COMPOUNDS, PATHS, PLAZA, FIELDS, toLocal, toWorld } from './world.js';
import { buildTerrain } from './terrain.js';
import { buildFarLand } from './farland.js';
import { buildSea } from './sea.js';
import { createSky } from './sky.js';
import { StoneBatch, basaltMaterial } from './stones.js';
import { makeHouseMaterials, buildChoga, buildJeongnang, buildJangdokdae, buildHeobeok } from './house.js';
import { buildBulteok, buildDodaebul, buildTeu, buildPoknang, buildCamellia, buildCrops, buildGrass, scatterShoreRocks, buildWondam, buildShell, buildSumgyeol, buildTewak } from './props.js';
import { buildCharacter, animateCharacter, loadCharacterAssets } from './character.js';
import { wind } from './props.js';
import { UI, Dialog } from './ui.js';

const params = new URLSearchParams(location.search);
const STILL = params.has('still');

// ---------------- renderer & post ----------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb0c4d0, 90, 700);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2500);

const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
// ambient occlusion: contact shadows between stones, under eaves, at the feet
const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
ao.setQualityMode('Medium');
Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: 0.5, intensity: 2.6, color: new THREE.Color(0x1a2433), gammaCorrection: false });
composer.addPass(ao);
// screen-space god rays: light streaming past roofs, trees and walls toward the sun
const rays = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, strength: { value: 0 }, tint: { value: new THREE.Color(1, 0.85, 0.6) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform vec2 sun; uniform float strength; uniform vec3 tint; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      // guard bloom against stray NaN/Inf pixels (they smear into black blocks)
      if (any(isnan(base)) || any(isinf(base))) base = vec4(0.0, 0.0, 0.0, 1.0);
      base.rgb = min(base.rgb, vec3(64.0));
      {
        float dz = texture2D(tDepth, vUv).r;
        float far = smoothstep(0.9985, 0.99985, dz) * (1.0 - step(0.99995, dz));
        if (far > 0.01) {
          vec3 acc2 = base.rgb; float px = 1.0/900.0 * 2.2 * far;
          acc2 += texture2D(tDiffuse, vUv + vec2(px, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px, 0.0)).rgb;
          acc2 += texture2D(tDiffuse, vUv + vec2(0.0, px)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px)).rgb;
          base.rgb = mix(base.rgb, acc2 / 5.0, far);
        }
      }
      if (strength <= 0.001) { gl_FragColor = base; return; }
      vec2 d = (sun - vUv) / 64.0; vec2 uv = vUv; float acc = 0.0, decay = 1.0;
      float jitter = fract(sin(dot(vUv, vec2(12.9898,78.233)))*43758.5453);
      uv += d*jitter;
      for (int i = 0; i < 64; i++) {
        uv += d;
        float sky = step(0.99995, texture2D(tDepth, clamp(uv, 0.001, 0.999)).r);
        float near = 1.0 - smoothstep(0.0, 0.4, length((uv - sun)*vec2(1.7,1.0)));
        acc += sky * near * decay; decay *= 0.968;
      }
      acc /= 64.0;
      gl_FragColor = vec4(base.rgb + tint * acc * strength, base.a);
    }`,
});
composer.addPass(rays);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.38, 0.6, 0.9);
composer.addPass(bloom);
if (params.has('nobloom')) bloom.enabled = false;
if (params.has('noao')) ao.enabled = false;
if (params.has('norays')) rays.enabled = false;
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uWarm: { value: 0.5 }, uNight: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uWarm, uNight; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299,0.587,0.114));
      // nostalgic split-tone: warm highlights, faintly teal shadows, lifted blacks
      vec3 warm = vec3(1.06, 1.0, 0.88), cool = vec3(0.9, 1.0, 1.04);
      c.rgb *= mix(cool, warm, smoothstep(0.05, 0.7, l)) * mix(1.0, 1.0, uWarm);
      c.rgb = mix(c.rgb, vec3(l), 0.06 + 0.12*uNight);
      c.rgb = c.rgb*0.96 + 0.018;
      // gentle saturation lift, like the painted look of the reference games
      float l2 = dot(c.rgb, vec3(0.299,0.587,0.114));
      c.rgb = mix(vec3(l2), c.rgb, 1.18 - 0.2*uNight);
      vec2 q = vUv - 0.5;
      c.rgb *= mix(0.72, 1.0, smoothstep(0.95, 0.3, length(q*vec2(1.1,1.0))));
      gl_FragColor = c;
    }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass());

// ---------------- world ----------------
const sky = createSky(scene);
scene.add(buildTerrain());
scene.add(buildFarLand());
const sea = buildSea(sky.uniforms);
scene.add(sea);

const stones = new StoneBatch(6);
const mats = makeHouseMaterials();
mats.stone = basaltMaterial({ color: 0x4d4944 });
const colliders = [];
const interactables = [];
const paperPanels = [];
const rand = mulberry32(2026);

// rounded-rectangle perimeter in compound-local space, returned as points with arc length
function perimeter(hw, hd, r, step = 0.5) {
  const pts = [];
  const corner = (cx, cz, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + (k / 4) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  // start at north-middle going east (clockwise when viewed from above, -z is north)
  pts.push([0, -hd]);
  corner(hw - r, -hd + r, -Math.PI / 2);
  corner(hw - r, hd - r, 0);
  corner(-hw + r, hd - r, Math.PI / 2);
  corner(-hw + r, -hd + r, Math.PI);
  pts.push([0, -hd]);
  // resample evenly
  const out = []; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t < L; t += step) out.push({ p: [ax + (bx - ax) * t / L, az + (bz - az) * t / L], s: acc + t });
    acc += L;
  }
  return { pts: out, total: acc };
}

function gapArc(c) {
  const hw = c.w / 2, hd = c.d / 2;
  // arc-length positions of each side's midpoint for the perimeter above
  return { n: 0, e: hw + (hd), s: hw * 2 + hd * 2, w: hw * 3 + hd * 3 }[c.gap];
}

const glowSprites = [];
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,220,170,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const houses = {};
for (const c of COMPOUNDS) {
  heightAt(c.x, c.z); // caches pad height
  const gy = c.padH;
  const hw = c.w / 2, hd = c.d / 2;
  // ---- 울담 with a gap for the olle ----
  const per = perimeter(hw, hd, 1.4);
  const g0 = gapArc(c) - 1.2, g1 = gapArc(c) + 1.2;
  const runs = []; let cur = [];
  for (const { p, s } of per.pts) {
    const ss = ((s - g0) % per.total + per.total) % per.total;
    const inGap = ss < (g1 - g0);
    if (inGap) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(toWorld(c, p[0], p[1]));
  }
  if (cur.length > 1) runs.push(cur);
  // merge run that wraps around the start
  if (runs.length > 1 && c.gap !== 'n') { const first = runs.shift(); runs[runs.length - 1] = runs[runs.length - 1].concat(first); }
  for (const r of runs) stones.wall(r, { height: 1.35, stone: 0.38, gapChance: 0.05, ground: (x, z) => heightAt(x, z) });

  // ---- 안거리: faces the gap across the yard ----
  const W = 5.2, L = Math.min(9.6, ((c.gap === 'n' || c.gap === 's') ? c.w : c.d) - 3.4);
  const face = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[c.gap];
  const back = { n: [0, hd - W / 2 - 2.0], s: [0, -hd + W / 2 + 2.0], e: [-hw + W / 2 + 2.0, 0], w: [hw - W / 2 - 2.0, 0] }[c.gap];
  const placeHouse = (lx, lz, theta, opts) => {
    const toW = (x, z) => toWorld(c, lx + x * Math.cos(theta) + z * Math.sin(theta), lz - x * Math.sin(theta) + z * Math.cos(theta));
    const h = buildChoga({ ...opts, mats, stones, toW, groundY: gy });
    const [wx, wz] = toWorld(c, lx, lz);
    h.position.set(wx, gy, wz);
    h.rotation.y = c.rot + theta;
    scene.add(h);
    paperPanels.push(...h.userData.panels);
    for (const pnl of h.userData.panels) {
      const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa64d, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      gs.scale.set(1.4, 1.1, 1); pnl.add(gs); gs.position.z = 0.25; glowSprites.push(gs);
    }
    const fp = h.userData.footprint;
    colliders.push({ type: 'obb', x: wx, z: wz, hx: fp.hx, hz: fp.hz + 0.4, rot: c.rot + theta, top: gy + 3.7 });
    const door = h.userData.door.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rot + theta).add(h.position);
    return { group: h, door };
  };
  const main = placeHouse(back[0], back[1], face, { L, W, seed: c.x * 7 + c.z | 0 });
  houses[c.id] = { compound: c, ...main };
  if (c.outer) {
    // 밖거리: a smaller house on the side of the yard, front facing the yard centre
    const side = { n: [-hw + 4.4 / 2 + 1.6, -hd + 7 / 2 + 1.6, Math.PI / 2], s: [hw - 4.4 / 2 - 1.6, hd - 7 / 2 - 1.6, -Math.PI / 2],
      e: [hw - 7 / 2 - 1.6, -hd + 4.4 / 2 + 1.6, 0], w: [-hw + 7 / 2 + 1.6, hd - 4.4 / 2 - 1.6, Math.PI] }[c.gap];
    placeHouse(side[0], side[1], side[2], { L: 7.0, W: 4.4, wallH: 1.6, rise: 1.3, seed: c.z * 13 | 0 });
  }
  // ---- 장독대 at the kitchen end, 허벅 by the door ----
  const jl = { n: [hw - 2.4, hd - 2.0], s: [-hw + 2.4, -hd + 2.0], e: [-hw + 2.0, hd - 2.4], w: [hw - 2.0, -hd + 2.4] }[c.gap];
  const jw = toWorld(c, jl[0], jl[1]);
  const jd = buildJangdokdae(mats, c.x | 0);
  jd.position.set(jw[0], gy, jw[1]); scene.add(jd);
  colliders.push({ type: 'circle', x: jw[0], z: jw[1], r: 1.3 });
  const hb = buildHeobeok(mats);
  const hbp = main.door.clone().add(new THREE.Vector3(2.4, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rot + face));
  hb.position.set(hbp.x, gy, hbp.z); scene.add(hb);
  // ---- 정낭 across the gap ----
  const gl = { n: [0, -hd], s: [0, hd], e: [hw, 0], w: [-hw, 0] }[c.gap];
  const gw = toWorld(c, gl[0], gl[1]);
  const down = c.id === 'sundeok' ? 0 : (c.id === 'okja' ? 1 : 3); // all three up = the owner is far away
  const jn = buildJeongnang(2.5, down, mats);
  jn.position.set(gw[0], heightAt(gw[0], gw[1]), gw[1]);
  jn.rotation.y = c.rot + ({ n: 0, s: 0, e: Math.PI / 2, w: Math.PI / 2 }[c.gap]);
  scene.add(jn);
  if (c.id === 'sundeok') {
    interactables.push({ kind: 'jeongnang', pos: new THREE.Vector3(gw[0], 0, gw[1]), r: 2.2, label: '정낭 살펴보기' });
    interactables.push({ kind: 'sleep', pos: main.door, r: 1.8, label: '할망 집에서 자기' });
  }
  // ---- 동백 in the yard corner and by the wall ----
  for (let k = 0; k < 2; k++) {
    const cl = k === 0 ? [-hw + 1.8, (c.gap === 'n' ? hd - 1.8 : -hd + 1.8)] : [hw + 1.6, -hd + 3 + rand() * (c.d - 6)];
    const cw = toWorld(c, cl[0], cl[1]);
    const cam = buildCamellia(c.x * 3 + k);
    cam.position.set(cw[0], heightAt(cw[0], cw[1]), cw[1]); cam.rotation.y = rand() * 6; scene.add(cam);
    colliders.push({ type: 'circle', x: cw[0], z: cw[1], r: 0.35 });
  }
}

// olle walls for 순덕 할망 집: the winding alley from the road
{
  const pts = COMPOUNDS[0].olle;
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const nx = -dz / len, nz = dx / len;
    L.push([pts[i][0] + nx * 1.5, pts[i][1] + nz * 1.5]);
    R.push([pts[i][0] - nx * 1.5, pts[i][1] - nz * 1.5]);
  }
  stones.wall(L.slice(0, -1), { height: 1.5, stone: 0.44, gapChance: 0.04 });
  stones.wall(R.slice(0, -1), { height: 1.5, stone: 0.44, gapChance: 0.04 });
}

// 올레담: stone walls lining the lanes, leaving openings wherever another lane or a yard meets them
function distToPolyline(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx2, bz2] = pts[i + 1];
    const vx = bx2 - ax, vz = bz2 - az, wx = x - ax, wz = z - az;
    const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(wx - vx * t, wz - vz * t));
  }
  return best;
}
function laneWalls(pi) {
  const path = PATHS[pi];
  for (const side of [-1, 1]) {
    const runs = []; let cur = [];
    for (let i = 0; i < path.pts.length - 1; i++) {
      const [ax, az] = path.pts[i], [bx2, bz2] = path.pts[i + 1];
      const L = Math.hypot(bx2 - ax, bz2 - az), nx = -(bz2 - az) / L, nz = (bx2 - ax) / L;
      for (let t = 0; t < L; t += 0.5) {
        const x = ax + (bx2 - ax) * t / L + nx * side * (path.w + 0.9), z = az + (bz2 - az) * t / L + nz * side * (path.w + 0.9);
        let ok = !COMPOUNDS.some((c) => { const [lx, lz] = toLocal(c, x, z); return Math.abs(lx) < c.w / 2 + 1.2 && Math.abs(lz) < c.d / 2 + 1.2; });
        ok = ok && Math.hypot(x - PLAZA.x, z - PLAZA.z) > PLAZA.r + 0.8 && z - shoreZ(x) > 9 && Math.abs(x) < 95;
        ok = ok && PATHS.every((q, qi) => qi === pi || distToPolyline(x, z, q.pts) > q.w + 1.4);
        if (ok) cur.push([x, z]); else { if (cur.length > 2) runs.push(cur); cur = []; }
      }
    }
    if (cur.length > 2) runs.push(cur);
    for (const r of runs) stones.wall(r, { height: 1.3, stone: 0.38, gapChance: 0.05 });
  }
}
laneWalls(0); laneWalls(1); laneWalls(6);

// 밭담 around the fields (lower, gappier: wind passes through, the wall stands)
for (const f of FIELDS) {
  const mx = (f.x0 + f.x1) / 2;
  stones.wall([[mx + 1.4, f.z0], [f.x1, f.z0], [f.x1, f.z1], [f.x0, f.z1], [f.x0, f.z0], [mx - 1.4, f.z0]], { height: 1.0, stone: 0.46, gapChance: 0.12 });
}
buildCrops(scene);

// 폭낭 and 쉼팡 at the plaza
const pok = buildPoknang(PLAZA.x, PLAZA.z, 3);
scene.add(pok);
colliders.push({ type: 'circle', x: PLAZA.x, z: PLAZA.z, r: 1.1 });
for (let k = 0; k < 7; k++) {
  const a = (k / 7) * Math.PI * 2 + 0.3;
  const x = PLAZA.x + Math.cos(a) * 3.2, z = PLAZA.z + Math.sin(a) * 3.2;
  stones.add(new THREE.Vector3(x, heightAt(x, z) + 0.2, z), new THREE.Vector3(0.55, 0.26, 0.4), -a, 0.06, 1.15);
}

// shore: boulders, 불턱, 원담, 포구 with 도대불 and 테우
scatterShoreRocks(stones);
function landZ(x, minH = 0.45) { let z = shoreZ(x); while (heightAt(x, z) < minH && z < shoreZ(x) + 20) z += 0.25; return z; }
const bx = 12, bz = landZ(12, 0.5) + 1.4;
const bulteok = buildBulteok(stones, bx, bz);
scene.add(bulteok);
colliders.push({ type: 'ring', x: bx, z: bz, r: 3.1, open: Math.PI / 2 });
buildWondam(stones, 40, shoreZ(40) - 3, 9);
const px = -44, pz = landZ(-44, 0.4);
const dodae = buildDodaebul(stones, px + 2, pz + 0.5);
scene.add(dodae);
colliders.push({ type: 'circle', x: px + 2, z: pz + 0.5, r: 1.1 });
stones.wall([[px + 5, pz + 0.5], [px + 6, pz - 4], [px + 3, pz - 9], [px - 2, pz - 11]], { height: 1.6, stone: 0.6, gapChance: 0.0, ground: (x, z) => Math.min(heightAt(x, z), 0.3) });
const teu = buildTeu();
teu.position.set(px - 3, 0.12, pz - 3.5); teu.rotation.y = 0.7; scene.add(teu);

// grass everywhere that isn't a yard, path, field or shore
const inCompound = (x, z) => COMPOUNDS.some((c) => { const [lx, lz] = toLocal(c, x, z); return Math.abs(lx) < c.w / 2 + 0.6 && Math.abs(lz) < c.d / 2 + 0.6; });
buildGrass(scene, (x, z) => inCompound(x, z) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r);

scene.add(stones.build(basaltMaterial()));
colliders.push(...stones.colliders);

// ---------------- collectibles ----------------
const bag = { bomal: 0, gujaenggi: 0, meyeok: 0, sum: 0 };
const NAMES = { bomal: '보말', gujaenggi: '구쟁기', meyeok: '메역' };
const sparkleTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,220,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
{
  const r = mulberry32(404);
  let placed = 0;
  for (let tries = 0; tries < 4000 && placed < 22; tries++) {
    const x = -70 + r() * 140;
    const z = shoreZ(x) + (r() - 0.3) * 9;
    const h = heightAt(x, z);
    if (h < 0.06 || h > 0.9) continue;
    if (Math.hypot(x - bx, z - bz) < 4) continue;
    const cove = coveMask(x, z) > 0.4;
    const kind = cove ? 'meyeok' : (r() < 0.62 ? 'bomal' : 'gujaenggi');
    const m = buildShell(kind);
    m.position.set(x, h + 0.02, z); m.rotation.y = r() * 6;
    scene.add(m);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: 0xfff4d6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.setScalar(0.28); sp.position.set(x, h + 0.2, z); scene.add(sp);
    interactables.push({ kind: 'item', item: kind, mesh: m, sprite: sp, pos: new THREE.Vector3(x, h, z), r: 1.5, label: `${NAMES[kind]} 줍기`, phase: r() * 6 });
    placed++;
  }
}
// 숨결 #1 at the 불턱, where grandmother used to warm herself
const sum1 = buildSumgyeol();
sum1.position.set(bx - 1.7, heightAt(bx - 1.7, bz + 1.5) + 0.9, bz + 1.5 - 1.0);
scene.add(sum1);
interactables.push({ kind: 'sumgyeol', mesh: sum1, pos: sum1.position.clone().setY(0), r: 1.6, label: '숨결 거두기' });

// ---------------- characters ----------------
const CAST = ['player', 'haenyeo', 'haenyeo_sang', 'haenyeo_wave', 'haenyeo_old', 'samchon', 'japgwi', 'jeongryeong'];
await loadCharacterAssets(CAST);
const player = buildCharacter('player');
scene.add(player);
window.__cam = camera; window.__player = player; window.__bag = () => ({ ...bag });
const okja = buildCharacter('haenyeo');
scene.add(okja);
const samchon = buildCharacter('samchon');
scene.add(samchon);

// two more haenyeo warming up at the 불턱: same body, different suits
const bulteokCrew = [];
if (!params.has('lineup')) for (const [n, dx, dz, ry] of [['haenyeo_sang', -1.0, -0.9, 0.9], ['haenyeo_old', 0.2, -1.4, 0.1]]) {
  const c = buildCharacter(n); const x = bx + dx, z = bz + dz;
  c.position.set(x, heightAt(x, z), z); c.rotation.y = ry; scene.add(c); bulteokCrew.push(c);
  colliders.push({ type: 'circle', x, z, r: 0.35 });
}
const okjaPos = new THREE.Vector3(bx + 1.0, 0, bz + 0.4);
okja.position.set(okjaPos.x, heightAt(okjaPos.x, okjaPos.z), okjaPos.z);
okja.rotation.y = 0.35;
const tw = buildTewak(); tw.position.set(okjaPos.x + 0.6, heightAt(okjaPos.x + 0.6, okjaPos.z + 0.2) + 0.24, okjaPos.z + 0.2); scene.add(tw);
const samPos = new THREE.Vector3(PLAZA.x - 2.0, 0, PLAZA.z + 1.6);
samchon.position.set(samPos.x, heightAt(samPos.x, samPos.z), samPos.z);
samchon.rotation.y = -0.4;
if (params.has('lineup')) {
  // review line-up: every character on the shared base body
  const [lx, lz] = params.get('lineup').split(',').map(Number);
  const extra = ['haenyeo_sang', 'haenyeo_wave', 'haenyeo_old', 'japgwi', 'jeongryeong'].map((n) => { const c = buildCharacter(n); scene.add(c); return c; });
  const line = [player, okja, ...extra.slice(0, 3), samchon, ...extra.slice(3)];
  line.forEach((ch, i) => { const x = lx + (i - (line.length - 1) / 2) * 0.62; ch.position.set(x, heightAt(x, lz), lz); ch.rotation.y = 0; });
  window.__lineup = line;
}
colliders.push({ type: 'circle', x: okjaPos.x, z: okjaPos.z, r: 0.45 }, { type: 'circle', x: samPos.x, z: samPos.z, r: 0.45 });

// Dialogue is Jeju speech with a 표준어 gloss. (Lines are flagged for review by a native speaker.)
const talked = { okja: 0, samchon: 0 };
const SCRIPT = {
  okja: () => {
    const total = bag.bomal + bag.gujaenggi + bag.meyeok;
    if (talked.okja === 0) return [
      ['아이고, 이게 누게고? 순덕이 손지 아니가?', '아이고, 이게 누구야? 순덕이 손주 아니니?'],
      ['육지서 혼자 완? 하영 속앗저.', '육지에서 혼자 왔니? 많이 수고했다.'],
      ['느네 할망은… 그날 물질 나강 안 돌아와서.', '너희 할머니는… 그날 물질 나가서 안 돌아왔어.'],
      ['요새 바당이 수상허다. 물빛이 검어지는 디가 이서.', '요즘 바다가 수상해. 물빛이 검어지는 데가 있어.'],
      ['갯가에 보말이영 구쟁기 하영 이시메, 주워 보라.', '갯가에 보말이랑 소라가 많이 있으니, 주워 봐.'],
    ];
    if (total >= 5) return [
      ['잘도 줍엄저! 상군 될 상이여.', '잘도 줍는구나! 상군 될 얼굴이야.'],
      ['어둡거든 할망 집이 강 자라. 이불은 그대로 이시메.', '어두워지면 할머니 집에 가서 자렴. 이불은 그대로 있으니까.'],
    ];
    return [
      ['할망 집 정낭 봐시냐? 세 개 다 걸쳐져 이서.', '할머니 집 정낭 봤니? 세 개가 다 걸쳐져 있어.'],
      ['주인이 멀리 갔댄 허는 뜻이여.', '주인이 멀리 갔다는 뜻이야.'],
    ];
  },
  samchon: () => talked.samchon === 0 ? [
    ['혼저 옵서예. 이디가 숨비마을이우다.', '어서 오세요. 여기가 숨비마을이에요.'],
    ['이 폭낭은 마을 지켜주는 낭이라. 몇백 년을 이디 서 이서.', '이 팽나무는 마을을 지켜 주는 나무야. 몇백 년을 여기 서 있었어.'],
    ['겨울엔 당근이영 무 캐느라 바빠. 구좌 당근 먹어 봐시냐?', '겨울엔 당근이랑 무 캐느라 바빠. 구좌 당근 먹어 봤니?'],
  ] : [
    ['밤 되민 포구 도대불에 불 켜지는 거 봐 보라.', '밤이 되면 포구 도대불에 불 켜지는 걸 봐.'],
    ['옛날엔 그 불 보멍 배덜이 돌아왔주.', '옛날엔 그 불을 보면서 배들이 돌아왔지.'],
  ],
};
interactables.push({ kind: 'npc', who: 'okja', name: '옥자 삼촌 · 해녀', char: okja, pos: okjaPos, r: 2.0, label: '말 걸기' });
interactables.push({ kind: 'npc', who: 'samchon', name: '마을 삼촌', char: samchon, pos: samPos, r: 2.0, label: '말 걸기' });

// ---------------- state ----------------
const date = params.get('date') ? new Date(params.get('date')) : new Date();
let hours = params.has('t') ? parseFloat(params.get('t')) : 15.6;
const state = { hp: 3, hpMax: 3, breath: 1, started: STILL || params.has('notitle') };
const spawn = params.get('spawn')?.split(',').map(Number) ?? [-9, 3.2];
if (!params.has('lineup')) player.position.set(spawn[0], heightAt(spawn[0], spawn[1]), spawn[1]);
let facing = params.has('face') ? parseFloat(params.get('face')) : Math.PI / 2;
player.rotation.y = facing;
const vel = new THREE.Vector3();   // horizontal velocity (inertia)
let turnRate = 0;

// camera rig — a Zelda-style spring arm behind the player
const cam = {
  yaw: params.has('yaw') ? parseFloat(params.get('yaw')) : facing + Math.PI,
  pitch: parseFloat(params.get('pitch') ?? 0.3), dist: parseFloat(params.get('dist') ?? 4.2), distNow: 4.2,
  target: new THREE.Vector3(), lastInput: -10, recenter: false, fov: 50,
};
const canvas = renderer.domElement;
canvas.addEventListener('click', () => {
  if (Dialog.open) { Dialog.next(); return; }
  if (state.started && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
});
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('pointerup', () => (dragging = false));
addEventListener('mousemove', (e) => {
  let dx = 0, dy = 0;
  if (document.pointerLockElement === canvas) { dx = e.movementX; dy = e.movementY; }
  else if (dragging) { dx = e.clientX - lastX; dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; }
  else return;
  cam.yaw -= dx * 0.0032;
  cam.pitch = Math.min(1.25, Math.max(-0.35, cam.pitch + dy * 0.0026));
  cam.lastInput = t; cam.recenter = false;
});
addEventListener('wheel', (e) => { cam.dist = Math.min(11, Math.max(2.5, cam.dist * (1 + e.deltaY * 0.001))); });
const keys = {};
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyE' || e.code === 'Space') interact(); if (e.code === 'KeyQ') cam.recenter = true; });
addEventListener('keyup', (e) => { keys[e.code] = false; });
document.getElementById('dialog').addEventListener('click', (e) => { e.stopPropagation(); Dialog.next(); });

const title = document.getElementById('title');
if (state.started) title.classList.add('gone');
document.getElementById('start').addEventListener('click', () => {
  state.started = true; title.classList.add('gone');
  setTimeout(() => UI.toast('숨비마을', '구좌읍 하도리 · 할망이 살던 바닷마을', 4200), 900);
});

// ---------------- interaction ----------------
let focusItem = null;
function nearest() {
  let best = null, bd = 1e9;
  for (const it of interactables) {
    if (it.done) continue;
    const d = Math.hypot(it.pos.x - player.position.x, it.pos.z - player.position.z);
    if (d < it.r && d < bd) { bd = d; best = it; }
  }
  return best;
}
let sleeping = false;
function interact() {
  if (!state.started) return;
  if (Dialog.open) { Dialog.next(); return; }
  const it = focusItem;
  if (!it || sleeping) return;
  if (it.kind === 'npc') {
    const lines = SCRIPT[it.who]();
    talkingTo = it;
    Dialog.start(it.name, lines, () => { talked[it.who]++; talkingTo = null; });
  } else if (it.kind === 'item') {
    it.done = true; scene.remove(it.mesh); scene.remove(it.sprite);
    bag[it.item]++;
    UI.toast(`${NAMES[it.item]}를 주웠다`, it.item === 'bomal' ? '보말: 갯바위에 붙어 사는 작은 고둥' : it.item === 'gujaenggi' ? '구쟁기: 제주말로 소라' : '메역: 제주말로 미역', 2200);
    refreshBag();
  } else if (it.kind === 'sumgyeol') {
    it.done = true; scene.remove(it.mesh);
    bag.sum++;
    refreshBag();
    UI.toast('숨결 1 / 40 · 불턱의 온기', '할망은 여기서 언 몸을 녹이며, 다른 해녀들과 웃곤 했다.', 5200);
  } else if (it.kind === 'jeongnang') {
    Dialog.start('정낭', [
      ['정주석 구멍에 나무 세 개가 모두 걸쳐져 있다.', ''],
      ['제주에서는 정낭 하나면 "곧 돌아옴", 둘이면 "조금 멀리", 셋이면 "멀리 나갔음"을 뜻한다.', ''],
      ['할망은 어디까지 간 걸까.', ''],
    ]);
  } else if (it.kind === 'sleep') {
    if (hours > 5 && hours < 17) { UI.toast('아직 해가 떠 있다.', '해가 지면 할망 집에서 잘 수 있다.'); return; }
    sleeping = true; UI.fade(true);
    setTimeout(() => {
      date.setDate(date.getDate() + (hours >= 17 ? 1 : 0));
      hours = 7.0; state.hp = state.hpMax; state.breath = 1;
      UI.fade(false); sleeping = false;
      UI.toast('할망 냄새가 나는 이불에서 잤다.', '체력과 숨이 모두 회복되었다.');
    }, 1900);
  }
}
let talkingTo = null;
function refreshBag() {
  UI.bag([
    { n: bag.bomal, label: '보말' }, { n: bag.gujaenggi, label: '구쟁기' }, { n: bag.meyeok, label: '메역' },
    { n: `${bag.sum}/40`, label: '숨결', cls: 'sum' },
  ]);
}
refreshBag();
UI.hearts(state.hp, state.hpMax);

// ---------------- movement & collision ----------------
const PR = 0.32;
function resolve(p) {
  for (const c of colliders) {
    if (c.type === 'seg') {
      const vx = c.bx - c.ax, vz = c.bz - c.az, wx = p.x - c.ax, wz = p.z - c.az;
      const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz || 1)));
      const dx = p.x - (c.ax + vx * t), dz = p.z - (c.az + vz * t);
      const d = Math.hypot(dx, dz), m = PR + c.r;
      if (d < m && d > 1e-5) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); }
    } else if (c.type === 'circle') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = PR + c.r;
      if (d < m && d > 1e-5) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); }
    } else if (c.type === 'obb') {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const dx = p.x - c.x, dz = p.z - c.z;
      const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const ex = c.hx + PR, ez = c.hz + PR;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const px2 = ex - Math.abs(lx), pz2 = ez - Math.abs(lz);
        let nlx = lx, nlz = lz;
        if (px2 < pz2) nlx = Math.sign(lx) * ex; else nlz = Math.sign(lz) * ez;
        p.x = c.x + nlx * cs + nlz * sn; p.z = c.z - nlx * sn + nlz * cs;
      }
    } else if (c.type === 'ring') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      if (Math.abs(((a - c.open + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.55) continue; // the opening
      if (Math.abs(d - c.r) < PR + 0.4 && d > 1e-5) {
        const target = d < c.r ? c.r - PR - 0.4 : c.r + PR + 0.4;
        p.x = c.x + dx / d * target; p.z = c.z + dz / d * target;
      }
    }
  }
}

let seaWarned = 0;
const tmpV = new THREE.Vector3();
function updatePlayer(dt) {
  let ix = 0, iz = 0, run = false;
  if (state.started && !Dialog.open && !sleeping) {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const sd = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (f || sd) {
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
      ix = fx * f - fz * sd; iz = fz * f + fx * sd;
      const l = Math.hypot(ix, iz); ix /= l; iz /= l;
      run = (keys.ShiftLeft || keys.ShiftRight) && state.breath > 0.02;
    }
  }
  const top = run ? 5.2 : 2.1;
  const moving = ix || iz;
  // accelerate toward the wanted velocity; brake a little faster than we speed up
  const acc = moving ? (run ? 14 : 11) : 16;
  const k = 1 - Math.exp(-acc * dt);
  vel.x += (ix * top - vel.x) * k;
  vel.z += (iz * top - vel.z) * k;
  const speed = Math.hypot(vel.x, vel.z);
  if (run && speed > 2.5) state.breath = Math.max(0, state.breath - dt * 0.15);
  else state.breath = Math.min(1, state.breath + dt * 0.25);
  if (moving) {
    // turn smoothly toward the input; sharp reversals turn faster
    const want = Math.atan2(ix, iz);
    const dA = ((want - facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const step = dA * (1 - Math.exp(-(Math.abs(dA) > 2.4 ? 22 : 13) * dt));
    turnRate = step / Math.max(dt, 1e-4);
    facing += step;
  } else turnRate *= 0.8;
  if (speed > 0.01) {
    const next = tmpV.set(player.position.x + vel.x * dt, 0, player.position.z + vel.z * dt);
    resolve(next);
    if (heightAt(next.x, next.z) < -0.35) {
      vel.set(0, 0, 0);
      if (performance.now() - seaWarned > 4000) { UI.toast('아직 깊은 바다에는 들어갈 수 없다.', '바다의 신당에서 헤엄을 배워야 한다.'); seaWarned = performance.now(); }
    } else {
      // keep velocity consistent with sliding along walls
      vel.x = (next.x - player.position.x) / dt; vel.z = (next.z - player.position.z) / dt;
      player.position.x = next.x; player.position.z = next.z;
    }
  }
  const gy = Math.max(heightAt(player.position.x, player.position.z), -0.35);
  player.position.y += (gy - player.position.y) * Math.min(1, dt * 18);
  if (!params.has('lineup')) player.rotation.y = facing;
  return Math.hypot(vel.x, vel.z);
}

// is a camera point inside something solid? (terrain, a house, a stone wall)
function camBlocked(p) {
  if (p.y < heightAt(p.x, p.z) + 0.25) return true;
  for (const c of colliders) {
    if (c.type === 'obb') {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot), dx = p.x - c.x, dz = p.z - c.z;
      if (Math.abs(dx * cs - dz * sn) < c.hx + 0.6 && Math.abs(dx * sn + dz * cs) < c.hz + 0.6 && p.y < (c.top ?? 4)) return true;
    } else if (c.type === 'seg' && Math.abs(p.x - c.ax) < 6 && Math.abs(p.z - c.az) < 6) {
      const vx = c.bx - c.ax, vz = c.bz - c.az, wx = p.x - c.ax, wz = p.z - c.az;
      const u = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(wx - vx * u, wz - vz * u) < 0.45 && p.y < heightAt(p.x, p.z) + 1.55) return true;
    }
  }
  return false;
}
function updateCamera(dt, speed = 0) {
  // auto-follow: when the player runs and you haven't touched the mouse for a moment,
  // the camera eases back behind them (but never swings round when walking toward it)
  const behind = facing + Math.PI;
  const dy = ((behind - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (cam.recenter) { cam.yaw += dy * (1 - Math.exp(-10 * dt)); if (Math.abs(dy) < 0.02) cam.recenter = false; }
  else if (speed > 0.5 && t - cam.lastInput > 1.4 && Math.abs(dy) < 2.3) cam.yaw += dy * (1 - Math.exp(-1.3 * dt * Math.min(1, speed / 3)));
  // target sits above the shoulders, leading slightly in the direction of travel
  const goal = player.position.clone().add(new THREE.Vector3(vel.x * 0.12, 0.8, vel.z * 0.12));
  cam.target.x += (goal.x - cam.target.x) * (1 - Math.exp(-9 * dt));
  cam.target.z += (goal.z - cam.target.z) * (1 - Math.exp(-9 * dt));
  cam.target.y += (goal.y - cam.target.y) * (1 - Math.exp(-5 * dt));
  const cp = Math.cos(cam.pitch);
  const dir = new THREE.Vector3(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  // spring arm: shorten instantly when blocked, ease back out when clear
  let free = cam.dist;
  for (let i = 1; i <= 14; i++) {
    const d = (i / 14) * cam.dist;
    if (camBlocked(tmpC.copy(cam.target).addScaledVector(dir, d))) { free = Math.max(0.9, d - 0.35); break; }
  }
  cam.distNow = free < cam.distNow ? free : cam.distNow + (free - cam.distNow) * (1 - Math.exp(-3 * dt));
  camera.position.copy(cam.target).addScaledVector(dir, cam.distNow);
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.3);
  camera.lookAt(cam.target.x, cam.target.y + 0.15, cam.target.z);
  // a touch wider when running
  const fov = 50 + Math.min(1, Math.max(0, (speed - 2.5) / 2.5)) * 7;
  cam.fov += (fov - cam.fov) * (1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
}
const tmpC = new THREE.Vector3();

// fixed camera for screenshots: ?cam=x,y,z,tx,ty,tz
const fixedCam = params.get('cam')?.split(',').map(Number);
if (fixedCam) { camera.position.set(fixedCam[0], fixedCam[1], fixedCam[2]); camera.lookAt(fixedCam[3], fixedCam[4], fixedCam[5]); }
else { cam.target.copy(player.position).add(new THREE.Vector3(0, 0.8, 0)); cam.distNow = cam.dist; updateCamera(1 / 30); }

// ---------------- loop ----------------
const clock = new THREE.Clock();
let t = 0;
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});
function frame() {
  const dt = STILL ? 1 / 30 : Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (!STILL && state.started && !sleeping) hours += dt / 60; // 1 real second = 1 game minute
  if (hours >= 24) { hours -= 24; date.setDate(date.getDate() + 1); }

  const speed = updatePlayer(dt);
  const poseSpeed = params.has('walk') ? parseFloat(params.get('walk')) : speed;
  animateCharacter(player.userData.rig, dt, t, poseSpeed, 0, turnRate);
  wind.value = t;
  for (const [ch, who] of [[okja, 'okja'], [samchon, 'samchon']]) {
    const talking = talkingTo && talkingTo.who === who;
    if (talking) {
      const want = Math.atan2(player.position.x - ch.position.x, player.position.z - ch.position.z);
      ch.rotation.y += (((want - ch.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
    }
    animateCharacter(ch.userData.rig, dt, t, 0, talking ? 1 : 0);
  }
  for (const ch of window.__lineup ?? bulteokCrew) if (ch !== player && ch !== okja && ch !== samchon) animateCharacter(ch.userData.rig, dt, t, 0);
  if (!fixedCam) updateCamera(dt, speed);

  const st = sky.update(date, hours, player.position, t);
  sea.userData.update(t);
  // aerial perspective: distance fades toward a sky-tinted haze (blue by day, warm at dusk)
  scene.fog.color.copy(st.horizon).lerp(sky.uniforms.zen.value, 0.35 * (1 - st.night)).multiplyScalar(0.95);
  // god rays toward the sun when it is in front of the camera and not too high
  const sv = tmpC.copy(sky.uniforms.sunDir.value).multiplyScalar(500).add(camera.position).project(camera);
  const inFront = tmpC.z < 1 && Math.abs(tmpC.x) < 1.6 && Math.abs(tmpC.y) < 1.6;
  rays.uniforms.sun.value.set(tmpC.x * 0.5 + 0.5, tmpC.y * 0.5 + 0.5);
  rays.uniforms.strength.value = inFront ? 0.32 * (1 - st.night) * (0.4 + 0.6 * smooth(40, 6, st.sunEl)) : 0;
  rays.uniforms.tint.value.copy(sky.uniforms.sunCol.value);
  rays.uniforms.tDepth.value = ao.beautyRenderTarget?.depthTexture ?? null;
  renderer.toneMappingExposure = 1.1 + st.night * 0.9;
  grade.uniforms.uNight.value = st.night;
  const lampOn = smooth(0.15, 0.7, st.night);
  mats.paper.emissiveIntensity = lampOn * 3.2;
  dodae.userData.lamp.intensity = lampOn * 40;
  for (const gs of glowSprites) gs.material.opacity = lampOn * 0.55;
  dodae.userData.glass.material.emissiveIntensity = lampOn * 3;
  bulteok.userData.fire.intensity = (2 + lampOn * 10) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3));
  sum1.userData.spin(t);
  for (const it of interactables) if (it.kind === 'item' && !it.done) it.sprite.material.opacity = 0.15 + 0.6 * Math.pow(Math.max(0, Math.sin(t * 2.4 + it.phase)), 3);

  focusItem = Dialog.open ? null : nearest();
  UI.prompt(state.started && focusItem && !Dialog.open ? focusItem.label : '');
  UI.clock(date, hours);
  UI.breath(state.breath, state.breath < 0.999);

  composer.render();
  // reflection for the next frame (rendering it after the main pass keeps the composer's state intact)
  if (!params.has('norefl')) sea.userData.reflect(renderer, scene, camera, STILL ? 0.6 : 0.5);
  window.__frames = (window.__frames || 0) + 1;
  if (window.__frames > 12) window.__ready = true;
  if (STILL && window.__frames > 14) { renderer.getContext().finish(); window.__done = true; return; } // screenshots: stop after the image settles
  requestAnimationFrame(frame);
}
frame();
