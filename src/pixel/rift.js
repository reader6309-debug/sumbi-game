// 이세계 · 시공의 틈 — 검은 숨이 태어난 곳. 진짜 우주도, 진짜 달도 아니다: 시간과 공간 바깥에 떠 있는 돌의 들판.
//  하늘: 주황 · 붉은 · 보라 · 남색 빛이 그물처럼 얽힌 성운 (한 번 구워 두고 다시 그리지 않는다 — 배터리를 아낀다)
//  땅: 크고 작은 구덩이가 팬 잿빛 돌 들판. 가장자리는 낭떠러지로 끊겨 허공에 떠 있다
//  지평선 너머: 낯선 푸른 별이 반쯤 떠오른다
//  문: 제주의 정낭 문. 세 가로대가 모두 걸쳐진 정낭은 '멀리 떠남' — 그 사이로 시공이 소용돌이친다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, W, H } from './map.js';

// ---------------------------------------------------------------- the map (56 × 44): a wide stone field, void all round
export const RIFT = { cx: 28, cy: 22, rx: 23.5, ry: 18.5 };
const hash = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
// how far inside the field a point is (1 at the middle, 0 on the brink, < 0 over the void); the brink wobbles like broken rock
export function riftInside(x, y) {
  const a = Math.atan2(y - RIFT.cy, x - RIFT.cx);
  const wob = 1 + Math.sin(a * 5 + 1.3) * 0.035 + Math.sin(a * 11 + 0.4) * 0.022 + Math.sin(a * 23) * 0.012;
  return 1 - Math.hypot((x - RIFT.cx) / (RIFT.rx * wob), (y - RIFT.cy) / (RIFT.ry * wob));
}
export function buildRiftMap() {
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = riftInside(x + 0.5, y + 0.5) > 0.02 ? T.ROCK : T.CWALL; // the void: solid (nobody falls off the world)
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.CWALL : g[y * W + x]);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const M = { g, at, set, walls: new Set(), objects: [], yards: [], name: 'rift', height: () => 0, zones: {}, exits: [], inland: true, rift: true };
  M.zones.boss = { x: RIFT.cx, y: RIFT.cy - 1, rx: 13.5, ry: 10.5 }; // where the four stand
  M.spawnAt = [28, 35];
  M.gate = { x: 21, y: 36 }; // the way home (back to 우도): off to one side, so it never stands between the camera and you
  M.enemySpots = null;
  return M;
}

// ---------------------------------------------------------------- shared GLSL: 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT)
const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){ const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y); vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0)); vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }
`;
// the cosmic web: fine blue-violet threads over a dark void, and where matter gathers, great banks of red, orange and gold
const WEB = `
${NOISE}
vec3 cosmic(vec3 d){
  vec3 w = d + 0.22 * vec3(snoise(d*1.7+1.7), snoise(d*1.7+9.2), snoise(d*1.7+4.4)); // warp: nothing lines up
  float D = 0.5 + 0.5*(0.7*snoise(w*1.1) + 0.3*snoise(w*2.3+3.1));        // where matter gathers
  float Hh = 0.5 + 0.5*(0.65*snoise(w*0.9+11.0) + 0.35*snoise(w*2.0+5.0)); // where it burns
  float web = 0.0, amp = 0.6, fr = 4.0;
  for (int i = 0; i < 5; i++) { float r = 1.0 - abs(snoise(w*fr + float(i)*1.73)); web += pow(r, 10.0)*amp; fr *= 2.1; amp *= 0.6; }
  float dense = smoothstep(0.35, 0.75, D);
  vec3 col = vec3(0.006, 0.008, 0.026) + vec3(0.03, 0.025, 0.07) * dense;
  vec3 cool = mix(vec3(0.30, 0.42, 1.0), vec3(0.80, 0.55, 1.0), 0.5 + 0.5*snoise(w*3.3+2.0));
  col += cool * web * (0.08 + 0.85*dense);
  float glowR = smoothstep(0.40, 0.62, Hh) * smoothstep(0.2, 0.55, D); // a wide dark-red haze round the burning banks
  col += vec3(0.16, 0.012, 0.03) * glowR * (0.6 + web);
  float hot = smoothstep(0.46, 0.74, Hh) * smoothstep(0.25, 0.6, D);
  vec3 ember = mix(vec3(0.30, 0.015, 0.015), vec3(1.0, 0.36, 0.04), smoothstep(0.55, 0.85, Hh));
  ember = mix(ember, vec3(1.35, 1.0, 0.5), smoothstep(0.72, 0.92, Hh) * smoothstep(0.1, 0.6, web*2.0));
  col = mix(col, ember * (0.45 + 1.7*web) + vec3(0.14, 0.02, 0.02) * dense, hot * 0.92);
  vec3 sd = d*460.0; vec3 id = floor(sd); float h = fract(sin(dot(id, vec3(12.9898,78.233,37.719)))*43758.5453);
  col += vec3(0.85,0.9,1.0) * step(0.9972, h) * smoothstep(0.55, 0.0, length(fract(sd)-0.5)) * 1.6 * (1.0 - hot*0.8);
  return col;
}`;

// ---------------------------------------------------------------- everything you see there
export function createRiftWorld({ scene, renderer, camera, world, sky, bake = 1024 }) {
  const anims = [];
  // ---- the sky: rendered once into a cube and kept (no per-frame cost)
  const rt = new THREE.WebGLCubeRenderTarget(bake, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
  {
    const bake = new THREE.Scene();
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vD; ${WEB} void main(){ gl_FragColor = vec4(cosmic(normalize(vD)), 1.0); }` });
    bake.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), m));
    const cc = new THREE.CubeCamera(1, 100, rt); cc.update(renderer, bake);
    m.dispose(); bake.children[0].geometry.dispose();
  }
  scene.background = rt.texture;
  sky.dome.visible = false;
  camera.far = 1400; camera.updateProjectionMatrix();

  // ---- hide the flat tile ground of the small-map renderer: the field is drawn here instead
  world.ground.visible = false;
  for (const c of scene.children) if (c.geometry?.parameters?.width >= 200) c.visible = false;

  // ---- the stone field: a grid clipped to the wobbling brink; past the brink the rock breaks away downward
  const craters = [];
  for (let i = 0; i < 70; i++) {
    const x = 6 + hash(i, 1, 3) * 44, y = 5 + hash(i, 2, 3) * 34, big = hash(i, 3, 3) < 0.12;
    if (riftInside(x, y) < 0.05) continue;
    craters.push({ x, y, r: big ? 2.6 + hash(i, 4, 3) * 2.2 : 0.45 + hash(i, 5, 3) ** 2 * 1.8 });
  }
  const step = 0.5, X0 = 1, X1 = W - 1, Z0 = 0.5, Z1 = H - 0.5, nx = Math.round((X1 - X0) / step), nz = Math.round((Z1 - Z0) / step);
  const pos = [], col = [], idx = [], inside = [];
  const c3 = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * step, z = Z0 + j * step, e = riftInside(x, z);
    let h = 0, shade = 0, rim = 0;
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.y) / c.r; if (d > 1.35) continue;
      if (d < 1) { h -= 0.09 * Math.sqrt(c.r) * (1 - d * d); shade -= 0.11 * (1 - d); } else { const k = 1 - (d - 1) / 0.35; h += 0.035 * Math.sqrt(c.r) * k; rim += 0.08 * k; }
    }
    const n = hash(Math.round(x * 4), Math.round(z * 4), 9) - 0.5, n2 = Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11);
    h += n2 * 0.04; if (Math.hypot(x - RIFT.cx, z - RIFT.cy + 1) < 9) h *= 0.5; // the middle of the field is flatter: the fight stays readable
    const out = e < 0;
    if (out) h = -2.2 - 4.5 * Math.min(1, -e * 12) - hash(i, j, 5) * 1.6; // the brink: torn rock falling away
    else if (e < 0.03) h -= (0.03 - e) * 20; // a rounded lip before the drop
    pos.push(x, h, z); inside.push(e > -0.06);
    const base = 0.40 + n * 0.06 + n2 * 0.03 + shade + rim;
    if (out) c3.setRGB(0.16, 0.14, 0.17); else c3.setRGB(base * 1.0, base * 0.97, base * 0.95);
    col.push(c3.r, c3.g, c3.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (inside[a] || inside[b] || inside[c]) idx.push(a, c, b);
    if (inside[b] || inside[c] || inside[d]) idx.push(b, c, d);
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  gg.setIndex(idx); gg.computeVertexNormals();
  const grain = (() => { // fine dust and pebbles, tiled
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); const im = x.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) { const v = 200 + (hash(i % 256, Math.floor(i / 256), 2) - 0.5) * 70 + (hash(i % 256 >> 2, Math.floor(i / 1024), 4) - 0.5) * 40; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = Math.max(0, Math.min(255, v)); im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 11); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const uv = []; for (let k = 0; k < pos.length; k += 3) uv.push(pos[k] / W, pos[k + 2] / H); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const field = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1, metalness: 0 }));
  field.receiveShadow = true; scene.add(field);

  // ---- under the field: the broken root of rock it was torn from, hanging into the void
  {
    const lg = new THREE.ConeGeometry(1, 1, 48, 6, true); const p = lg.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = 0.5 - y; // t 0 top … 1 tip
      const a = Math.atan2(z, x), j = 1 + (hash(Math.round(a * 9), Math.round(t * 7), 7) - 0.5) * 0.35;
      p.setXYZ(k, Math.cos(a) * (1 - t) * RIFT.rx * 0.97 * j, -2.4 - t * 26 - hash(k, 3, 1) * 2, Math.sin(a) * (1 - t) * RIFT.ry * 0.97 * j);
    }
    lg.computeVertexNormals();
    const under = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x1d1a22, roughness: 1, side: THREE.DoubleSide, emissive: 0x2a0a20, emissiveIntensity: 0.4 }));
    under.position.set(RIFT.cx, 0, RIFT.cy); scene.add(under);
  }

  // ---- glowing seams: the field is cracked, and something hot shows through
  const seamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.42, 0.12).multiplyScalar(2.2), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const seamMat2 = seamMat.clone(); seamMat2.color = new THREE.Color(0.62, 0.32, 1.0).multiplyScalar(2.2);
  const seamGeo = [[], []]; // (one merged mesh per colour: two draw calls instead of a hundred)
  for (let s = 0; s < 9; s++) {
    let x = 6 + hash(s, 9, 1) * 44, z = 6 + hash(s, 8, 1) * 32, a = hash(s, 7, 1) * 6.28;
    if (Math.hypot(x - RIFT.cx, z - RIFT.cy) < 7) continue;
    const n = 6 + Math.floor(hash(s, 6, 1) * 8);
    for (let k = 0; k < n; k++) {
      a += (hash(s, k, 2) - 0.5) * 1.3; const len = 0.6 + hash(s, k, 3) * 0.9, nx2 = x + Math.cos(a) * len, nz2 = z + Math.sin(a) * len;
      if (riftInside(nx2, nz2) < 0.06) break;
      const w = 0.07 + (1 - k / n) * 0.07;
      const pg = new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2).rotateY(-a + Math.PI / 2).translate((x + nx2) / 2, 0.025, (z + nz2) / 2);
      seamGeo[s % 3 ? 0 : 1].push(pg);
      x = nx2; z = nz2;
    }
  }
  seamGeo.forEach((L, k) => { if (L.length) scene.add(new THREE.Mesh(mergeGeometries(L), k ? seamMat2 : seamMat)); });
  anims.push((t) => { seamMat.opacity = 0.62 + 0.25 * Math.sin(t * 1.7); seamMat2.opacity = 0.55 + 0.25 * Math.sin(t * 1.3 + 2); });

  // ---- ruins at the brink: broken basalt columns (the islands' own stone, carried here by the black breath)
  const basalt = new THREE.MeshStandardMaterial({ color: 0x2c2a33, roughness: 0.92, flatShading: true });
  const crackMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.30, 1.0).multiplyScalar(2.0) });
  const hexG = new THREE.CylinderGeometry(0.42, 0.46, 1, 6); hexG.translate(0, 0.5, 0);
  const colM = [], crackM = [], m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + hash(i, 1, 8) * 0.12, e = 0.05 + hash(i, 2, 8) * 0.09;
    const k = 1 - e, x = RIFT.cx + Math.cos(a) * RIFT.rx * k * 0.98, z = RIFT.cy + Math.sin(a) * RIFT.ry * k * 0.98;
    if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.6) continue; // the near side stays open (the camera looks across it)
    if (riftInside(x, z) < 0.02) continue;
    const hgt = 0.8 + hash(i, 3, 8) ** 2 * 4.2, s = 0.75 + hash(i, 4, 8) * 0.55;
    ee.set((hash(i, 5, 8) - 0.5) * 0.25, hash(i, 6, 8) * 3, (hash(i, 7, 8) - 0.5) * 0.25); qq.setFromEuler(ee);
    const M = new THREE.Matrix4().compose(new THREE.Vector3(x, -0.1, z), qq, new THREE.Vector3(s, hgt, s)); colM.push(M);
    if (hash(i, 9, 8) < 0.4) crackM.push(M.clone().multiply(m4.makeTranslation(0, 0.45, 0.42).multiply(new THREE.Matrix4().makeScale(0.06 / s, 0.7, 0.02 / s))));
  }
  const colIm = new THREE.InstancedMesh(hexG, basalt, colM.length); colM.forEach((M, k) => colIm.setMatrixAt(k, M)); colIm.castShadow = colIm.receiveShadow = true; scene.add(colIm);
  const crIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), crackMat, Math.max(1, crackM.length)); crackM.forEach((M, k) => crIm.setMatrixAt(k, M)); crIm.count = crackM.length; scene.add(crIm);
  // ---- stones adrift in the void: they turn slowly and rise and fall like breathing
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a3640, roughness: 1, flatShading: true });
  const drift = [];
  for (let i = 0; i < 26; i++) {
    const g = new THREE.DodecahedronGeometry(1, 1); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = 0.75 + hash(k, i, 3) * 0.5; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.75, p.getZ(k) * f); }
    g.computeVertexNormals();
    const far = i < 10, a = (i / 26) * Math.PI * 2 + hash(i, 2, 4) * 0.6;
    const r = far ? 70 + hash(i, 3, 4) * 140 : 30 + hash(i, 3, 4) * 26, s = far ? 3 + hash(i, 4, 4) * 9 : 0.6 + hash(i, 4, 4) * 2.2;
    const m = new THREE.Mesh(g, rockMat); m.scale.setScalar(s);
    const base = new THREE.Vector3(RIFT.cx + Math.cos(a) * r * 1.2, (far ? -14 : -4) + hash(i, 5, 4) * (far ? 26 : 9), RIFT.cy - Math.abs(Math.sin(a)) * r - 6);
    m.position.copy(base); m.castShadow = !far; scene.add(m);
    drift.push({ m, base, ph: hash(i, 6, 4) * 6.28, sp: 0.2 + hash(i, 7, 4) * 0.3 });
  }
  anims.push((t) => { for (const d of drift) { d.m.position.y = d.base.y + Math.sin(t * d.sp + d.ph) * 0.6; d.m.rotation.y = t * d.sp * 0.2 + d.ph; d.m.rotation.x = Math.sin(t * d.sp * 0.5 + d.ph) * 0.2; } });

  // ---- the strange blue world on the horizon (part of the sky: it travels with the camera, so it always sits where a horizon would be)
  const planetMat = new THREE.ShaderMaterial({ fog: false,
    uniforms: { uLight: { value: new THREE.Vector3(-0.6, 0.35, 0.72).normalize() }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${NOISE}
      uniform vec3 uLight; uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN), q = normalize(vP);
        vec3 v = normalize(cameraPosition - vW);
        float land = snoise(q*2.2+4.0)*0.6 + snoise(q*5.0)*0.3 + snoise(q*11.0)*0.1;
        vec3 sea = mix(vec3(0.03,0.10,0.30), vec3(0.08,0.30,0.62), 0.5+0.5*snoise(q*3.0));
        vec3 ground = mix(vec3(0.22,0.30,0.20), vec3(0.55,0.50,0.40), 0.5+0.5*snoise(q*7.0));
        vec3 c = mix(sea, ground, smoothstep(0.28, 0.34, land));
        float band = sin(q.y*14.0 + snoise(q*3.0+vec3(uT*0.01))*3.0);
        float cloud = smoothstep(0.35, 0.85, 0.5+0.5*snoise(vec3(q.x*4.0+uT*0.004, q.y*9.0, q.z*4.0)) + band*0.12);
        c = mix(c, vec3(0.92,0.95,1.0), cloud*0.8);
        float lit = smoothstep(-0.12, 0.35, dot(n, uLight));
        float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
        vec3 col = c * (0.04 + 1.15*lit) + vec3(0.35,0.62,1.0) * rim * (0.25 + 1.1*lit);
        gl_FragColor = vec4(col, 1.0);
      }` });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), planetMat);
  const haloMat = new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uLight: planetMat.uniforms.uLight },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 uLight; varying vec3 vN; varying vec3 vW; void main(){ vec3 v = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), v)), 2.2); float lit = 0.35 + 0.65*smoothstep(-0.3, 0.6, dot(-normalize(vN), uLight)); gl_FragColor = vec4(vec3(0.30,0.55,1.0)*f*lit*1.4, f); }' });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 48, 32), haloMat);
  planet.add(halo); planet.renderOrder = -1; scene.add(planet);
  const PD = new THREE.Vector3(Math.sin(0.25) * Math.cos(0.157), -Math.sin(0.157), -Math.cos(0.25) * Math.cos(0.157)).normalize(); // a little right of north, a little below the level
  const PR = 700 * Math.tan(0.113);
  planet.scale.setScalar(PR); planet.rotation.set(0.35, 0, 0.2);

  // ---- motes of ember and violet drifting up off the field
  const N = 260, mp = new Float32Array(N * 3), mc = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) {
    let x = RIFT.cx, z = RIFT.cy; for (let k = 0; k < 40; k++) { const tx = 4 + hash(i, 1 + k * 7, 6) * 48, tz = 4 + hash(i, 2 + k * 7, 6) * 36; if (riftInside(tx, tz) > 0.04) { x = tx; z = tz; break; } }
    seed.push({ x, z, y0: hash(i, 3, 6) * 6, sp: 0.25 + hash(i, 4, 6) * 0.5, sw: hash(i, 5, 6) * 6.28 });
    const warm = i % 3 !== 0; mc.set(warm ? [1.0, 0.55, 0.18] : [0.62, 0.38, 1.0], i * 3);
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('color', new THREE.BufferAttribute(mc, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  motes.frustumCulled = false; scene.add(motes);
  anims.push((t) => {
    for (let i = 0; i < N; i++) { const s = seed[i], y = (s.y0 + t * s.sp) % 6; mp[i * 3] = s.x + Math.sin(t * 0.7 + s.sw) * 0.4; mp[i * 3 + 1] = y; mp[i * 3 + 2] = s.z + Math.cos(t * 0.5 + s.sw) * 0.4; }
    mg.attributes.position.needsUpdate = true;
  });

  // ---- the light of the place: a cold white key from the blue world's side, violet from above, ember bouncing off the field
  function light(dt, t, grade) {
    sky.dome.visible = false; sky.moon.intensity = 0;
    sky.sun.color.setRGB(0.86, 0.88, 1.0); sky.sun.intensity = 2.3;
    sky.hemi.color.setRGB(0.52, 0.42, 0.86); sky.hemi.groundColor.setRGB(0.55, 0.24, 0.12); sky.hemi.intensity = 0.95;
    scene.fog.color.setRGB(0.05, 0.035, 0.09); scene.fog.near = 60; scene.fog.far = 230;
    renderer.toneMappingExposure = 1.02;
    if (grade) { grade.uniforms.uNight.value = 0; grade.uniforms.uWarm.value = 0.32; grade.uniforms.uLift.value = 0.06; grade.uniforms.uMyst.value = 0.22; }
  }
  function update(dt, t, grade) {
    for (const f of anims) f(t);
    planet.position.copy(camera.position).addScaledVector(PD, 700); planetMat.uniforms.uT.value = t; planet.rotation.y = t * 0.004;
    light(dt, t, grade);
  }
  return { update, rt, planet };
}

// 무너진 문: before the island's breath is whole (and again after the other world falls) the gate is only rubble —
// two snapped stone posts and their beams lying in the dirt, no light in it at all. Nobody could tell what it was.
function brokenGate(scene, { x, z, y, xray }) {
  const G = new THREE.Group(); G.position.set(x, y, z); scene.add(G);
  const stone = new THREE.MeshStandardMaterial({ color: 0x2c2c32, roughness: 1, flatShading: true }), wood = new THREE.MeshStandardMaterial({ color: 0x3e2e22, roughness: 1 });
  if (xray) { xray(stone); xray(wood); }
  const part = (geo, mat, px, py, pz, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  part(new THREE.CylinderGeometry(0.34, 0.42, 1.5, 6), stone, -1.75, 0.6, 0, 0.18, 0.4, -0.22);        // a stump, leaning
  part(new THREE.CylinderGeometry(0.36, 0.42, 0.9, 6), stone, 1.75, 0.4, 0, -0.1, 1.1, 0.12);         // the other, snapped low
  part(new THREE.CylinderGeometry(0.3, 0.36, 2.2, 6), stone, 2.6, 0.32, 0.9, Math.PI / 2, 0.5, 0.1); // its top, fallen over
  part(new THREE.CylinderGeometry(0.09, 0.1, 3.4, 8), wood, 0.2, 0.1, 0.6, 0, 0.35, Math.PI / 2);     // beams in the dirt
  part(new THREE.CylinderGeometry(0.09, 0.1, 2.1, 8), wood, -0.6, 0.12, -0.3, 0.1, -0.7, Math.PI / 2);
  for (let i = 0; i < 7; i++) part(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.08, 0), stone, Math.sin(i * 2.3) * 2.2, 0.08, Math.cos(i * 1.7) * 1.2, i, i * 2, i * 3);
  return { group: G, update() {}, setOpen() {}, open: () => 0, dim() {}, broken: true };
}
// ---------------------------------------------------------------- 정낭 문: the gate between this world and the other
// Two 정주석 (stone posts) with all three 정낭 beams laid across — in Jeju that means 'gone far away' —
// and between them the 시공 swirls: threads of ember and violet pulled into a dark eye.
export function createGate(scene, { x, z, y = 0, open = 1, scale = 1, xray = null, broken = false } = {}) {
  if (broken) return brokenGate(scene, { x, z, y, xray });
  const G = new THREE.Group(); G.position.set(x, y, z); G.scale.setScalar(scale); scene.add(G);
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.95, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3e2a, roughness: 0.9 });
  const glowCrack = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.35, 1.0).multiplyScalar(2.2) });
  if (xray) { xray(stone); xray(wood); } // (see-through when it stands between the camera and you)
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 4.4, 6), stone); post.position.set(s * 1.75, 2.2, 0); post.castShadow = true; G.add(post);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.4, 6), stone); cap.position.set(s * 1.75, 4.6, 0); G.add(cap);
    for (let k = 0; k < 3; k++) { const hole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x0a0810 })); hole.position.set(s * 1.75 - s * 0.3, 1.5 + k * 0.95, 0); G.add(hole); }
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.6, 0.02), glowCrack); cr.position.set(s * 1.75, 2.0, 0.4); G.add(cr);
  }
  for (let k = 0; k < 3; k++) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.9, 8), wood); beam.rotation.z = Math.PI / 2 + (k - 1) * 0.012; beam.position.set(0, 1.5 + k * 0.95, 0.32); beam.castShadow = true; G.add(beam); }
  const swirl = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: { value: 0 }, uOpen: { value: open } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `${NOISE}
      uniform float uT, uOpen; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * vec2(1.0, 1.3); float r = length(p) * 2.0, a = atan(p.y, p.x);
        float edge = smoothstep(1.0, 0.86, r);
        float tw = a + 2.6 / (r + 0.25) - uT * 0.9;
        float web = 0.0, amp = 0.6, fr = 2.5;
        for (int i = 0; i < 3; i++) { float q = 1.0 - abs(snoise(vec3(cos(tw)*fr*r, sin(tw)*fr*r, uT*0.15 + float(i)))); web += pow(q, 6.0)*amp; fr *= 2.0; amp *= 0.6; }
        vec3 c = mix(vec3(0.62,0.30,1.0), vec3(1.0,0.48,0.12), smoothstep(0.2, 0.9, r)) * web * 2.2;
        c += vec3(0.04,0.02,0.08) + vec3(1.0,0.7,0.35) * smoothstep(0.75, 1.0, r) * edge * 1.6; // the bright lip
        c *= smoothstep(0.0, 0.25, r) * 0.9 + 0.1; // the dark eye
        gl_FragColor = vec4(c * uOpen, edge * (0.92) * uOpen);
      }` });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.0), swirl); face.position.set(0, 2.25, 0.05); G.add(face);
  const lamp = new THREE.PointLight(0xc070ff, 4 * open, 9, 1.6); lamp.position.set(0, 2.3, 1.2); G.add(lamp);
  // embers drawn into the swirl (one batch of points)
  const pull = [], pp = new Float32Array(24 * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(1.0, 0.6, 0.25).multiplyScalar(2.5), size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; G.add(pts);
  for (let i = 0; i < 24; i++) pull.push({ a: (i / 24) * 6.28, r: Math.random() * 2.5 + 0.4, sp: 0.4 + Math.random() * 0.6 });
  let k = open, dimK = 1, dimTo = 1;
  function update(dt, t) {
    dimK += (dimTo - dimK) * Math.min(1, dt * 6);
    swirl.uniforms.uT.value = t; swirl.uniforms.uOpen.value = k * dimK; lamp.intensity = 4 * k * (0.85 + 0.15 * Math.sin(t * 3));
    pull.forEach((p, i) => { p.r -= dt * p.sp; if (p.r < 0.15) p.r = 2.6; p.a += dt * (1.2 / (p.r + 0.3)); pp[i * 3] = Math.cos(p.a) * p.r * 0.8; pp[i * 3 + 1] = 2.25 + Math.sin(p.a) * p.r; pp[i * 3 + 2] = 0.12; });
    pg.attributes.position.needsUpdate = true; pts.visible = k > 0.05;
  }
  return { group: G, update, setOpen: (v) => { k = v; }, open: () => k, dim: (v) => { dimTo = v; } };
}
