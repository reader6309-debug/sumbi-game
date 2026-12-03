// 불의 신당: 거문오름 용암동굴계 (기획안). 용암이 흐른 길을 그대로 따라간다.
//  입구 (천장이 무너진 빛 구멍) → 벵뒤굴 미로 (바람 따라 출구) → 만장굴 큰 통로 (빛기둥, 용암선반, 박쥐)
//  → 용암석주의 방 (불씨) → 김녕굴 (큰 뱀) → 용천동굴 지하 호수 → 바닷가로
import * as THREE from 'three';
import { W, H, T, WATER } from './map.js';
import { Vox, voxMesh } from './voxel.js';
import { mergeGeometries as mergeGeos } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const hash = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

export function buildCaveMap() {
  const g = new Uint8Array(W * H).fill(T.CWALL);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.CWALL : g[y * W + x]);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const disc = (cx, cy, rx, ry, t = T.CAVE) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) set(x, y, t); };
  const rect = (x0, y0, w, h, t = T.CAVE) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, t); };
  const objects = [];
  const zones = {};

  // A. 입구: a collapsed skylight pours light onto a scree of fallen rock
  disc(7, 5, 4.2, 3.2);
  rect(6, 1, 2, 3);
  zones.entrance = { x: 7, y: 5 };

  // B. 벵뒤굴 미로: a seeded maze of 2-wide passages on a 3-tile lattice; the breeze runs along the way out
  const MX = 2, MY = 9, CW = 7, CH = 7;
  const cellOpen = (cx, cy) => rect(MX + cx * 3, MY + cy * 3, 2, 2);
  const seen = new Set(), stack = [[1, 0]], links = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  seen.add('1,0');
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < CW && y < CH && !seen.has(`${x},${y}`));
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny] = nb[Math.floor(rnd() * nb.length)];
    seen.add(`${nx},${ny}`); links.push([cx, cy, nx, ny]); stack.push([nx, ny]);
  }
  // a few extra loops so it isn't a pure tree (벵뒤굴 has "끝없는 갈림길")
  for (let i = 0; i < 6; i++) { const cx = Math.floor(rnd() * (CW - 1)), cy = Math.floor(rnd() * CH); links.push([cx, cy, cx + 1, cy]); }
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) cellOpen(cx, cy);
  for (const [ax, ay, bx, by] of links) rect(MX + Math.min(ax, bx) * 3, MY + Math.min(ay, by) * 3, ax === bx ? 2 : 5, ay === by ? 2 : 5);
  rect(MX + 3, 7, 2, 3); // hall → maze top (cell 1,0)
  const mazeExit = { x: MX + CW * 3 - 1, y: MY + 5 * 3 }; // right edge of cell (6,5)
  rect(mazeExit.x, mazeExit.y, 3, 2);
  zones.maze = { x0: MX, y0: MY, x1: MX + CW * 3, y1: MY + CH * 3 };

  // C. 만장굴 큰 통로: one wide tube that meanders east
  const tubeY = (x) => 25 + Math.sin((x - 24) * 0.22) * 2.6;
  for (let x = 23; x <= 41; x += 0.5) disc(x, tubeY(x), 2.6, 2.6);
  zones.tube = { x0: 23, x1: 41, y: tubeY };
  const shafts = [[28, Math.round(tubeY(28))], [36, Math.round(tubeY(36))], [7, 5]];
  // 용암선반: low ledges left along the tube walls by the cooling flow
  for (let x = 24; x <= 40; x += 1) for (const side of [-1, 1]) {
    const y = Math.round(tubeY(x) + side * 2.6);
    if (at(x, y) === T.CAVE && hash(x, side, 3) < 0.55) objects.push({ kind: 'shelf', x: x + 0.5, y: y + 0.5 - side * 0.15, side });
  }

  // D. 용암석주의 방: the room of the great lava column
  disc(46, 25, 5.6, 5.0);
  zones.column = { x: 46, y: 24 };
  objects.push({ kind: 'lavacolumn', x: 46, y: 24 });
  objects.push({ kind: 'ember', x: 46.5, y: 26.5 });

  // E. 김녕굴: up a passage to a wide arena with limestone crust (lava + limestone, as at the real cave)
  rect(45, 13, 3, 8);
  disc(39, 8.5, 9.4, 5.6);
  for (let y = 3; y < 15; y++) for (let x = 29; x < 50; x++) if (at(x, y) === T.CAVE && hash(x >> 1, y >> 1, 9) < 0.42) set(x, y, T.LIME);
  zones.boss = { x: 39, y: 8.5, rx: 9.4, ry: 5.6, door: [[45, 14], [46, 14], [47, 14]] };

  // F. 용천동굴: past the arena, a quiet underground lake that opens to the sea
  rect(48, 7, 3, 2); rect(50, 7, 3, 24);
  disc(50.5, 36, 5.2, 7.4, T.LIME);
  disc(50.8, 36.5, 3.4, 5.2, T.SHALLOW); disc(51, 37, 2.0, 3.6, T.SEA);
  rect(49, 42, 3, 2, T.LIME);
  zones.lake = { x: 51, y: 37 };
  zones.seal = [[50, 9], [51, 9], [52, 9]]; // black-breath seal on the way to the lake until the snake is freed

  // fallen rocks, stalagmites, stalactite tubes by the lake
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(i, 1, 5) * W), y = Math.floor(hash(i, 2, 5) * H);
    if (at(x, y) !== T.CAVE || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => at(x + dx, y + dy) === T.CWALL) === false) continue;
    if (x >= MX && x < MX + CW * 3 && y >= MY && y < MY + CH * 3) continue; // keep the maze clean
    objects.push({ kind: 'cavestone', x: x + 0.5, y: y + 0.5, s: hash(i, 3, 5) });
  }
  for (let i = 0; i < 40; i++) {
    const a = hash(i, 4, 6) * Math.PI * 2, r = 3.6 + hash(i, 5, 6) * 1.4;
    const x = Math.floor(50.5 + Math.cos(a) * r), y = Math.floor(36 + Math.sin(a) * r * 1.35);
    if (at(x, y) === T.LIME) objects.push({ kind: 'tubes', x: x + 0.5, y: y + 0.5, s: hash(i, 6, 6) });
  }

  const walls = new Set();
  const M = {
    g, at, walls, objects, yards: [], name: 'cave', cave: true, zones, shafts,
    height: () => 0,
    exits: [
      { tiles: [[6, 1], [7, 1]], to: 'oreum', spawn: [48, 10], dir: 'down', label: '거문오름 분화구' },
      { tiles: [[49, 43], [50, 43], [51, 43]], to: 'village', spawn: [50, 11], dir: 'down', label: '바닷가' },
    ],
  };
  // breeze through the maze: BFS from the exit, every maze tile points one step toward the way out
  const flow = new Map();
  const q = [[mazeExit.x + 2, mazeExit.y]]; const dist = new Map([[`${q[0][0]},${q[0][1]}`, 0]]);
  while (q.length) {
    const [x, y] = q.shift(); const d0 = dist.get(`${x},${y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (dist.has(k) || WATER(at(nx, ny)) || at(nx, ny) === T.CWALL) continue;
      if (nx > MX + CW * 3 + 3) continue;
      dist.set(k, d0 + 1); flow.set(k, [-dx, -dy]); q.push([nx, ny]);
    }
  }
  M.flow = flow; M.flowDist = dist;
  return M;
}

// ------------------------------------------------------------------ rendering extras for the cave
export function buildCaveWorld(scene, map, world) {
  const S = 1 / 4; // wall voxels: coarse and craggy
  const V = new Vox();
  const floorNear = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (map.at(x + dx, y + dy) !== T.CWALL) return true; return false; };
  const BAS = [0x2a2528, 0x342e31, 0x3e373a, 0x4a4245, 0x241f22];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (map.at(x, y) !== T.CWALL) continue;
    world.solids.add(`${x},${y}`);
    if (!floorNear(x, y, 1)) continue;
    // only walls behind the floor (north of it) stand tall; walls toward the camera stay low so they never hide you
    const floorS = map.at(x, y + 1) !== T.CWALL || map.at(x, y + 2) !== T.CWALL, floorN = map.at(x, y - 1) !== T.CWALL || map.at(x, y - 2) !== T.CWALL;
    const backWall = floorS && !floorN;
    for (let sz = 0; sz < 4; sz++) for (let sx = 0; sx < 4; sx++) {
      const vx = x * 4 + sx, vz = y * 4 + sz;
      const n = hash(vx >> 1, vz >> 1, 2);
      const z = map.zones.maze, inMaze = x >= z.x0 - 1 && x <= z.x1 + 1 && y >= z.y0 - 1 && y <= z.y1;
      const h = inMaze ? 3 + Math.floor(n * 2) : backWall ? 8 + Math.floor(n * 4 + hash(x, y, 4) * 3) : 2 + Math.floor(n * 3); // the maze stays low so you can read it
      for (let vy = 0; vy < h; vy++) {
        // 용암유선: horizontal flow lines along the walls
        const band = (vy + Math.floor(hash(vx >> 2, vz >> 2, 6) * 2)) % 4;
        V.set(vx, vy, vz, vy === h - 1 ? 0x1c181b : band === 0 ? 0x5a3a2e : BAS[Math.floor(hash(vx, vy * 7, vz) * 4)]);
      }
    }
  }
  const walls = voxMesh(V, S, [0, 0, 0]); walls.castShadow = walls.receiveShadow = true; scene.add(walls);

  // objects
  const E = 1 / 8;
  const add = (m, x, y) => { m.position.set(x, 0, y); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const block = (x, y) => world.solids.add(`${Math.floor(x)},${Math.floor(y)}`);
  const anims = [];
  for (const o of map.objects) {
    if (o.kind === 'cavestone') {
      const v = new Vox(); const r = 2 + o.s * 2.5;
      v.ball(0, r * 0.6, 0, r, r * 0.75, r * 0.9, (X, Y, Z) => BAS[Math.floor(hash(X, Y, Z) * 4)]);
      add(voxMesh(v, E, [0, 0, 0]), o.x, o.y); if (o.s > 0.5) block(o.x, o.y);
    }
    if (o.kind === 'shelf') {
      const v = new Vox(); v.box(-4, 0, -2, 3, 3, 1, (X, Y) => (Y === 3 ? 0x5a4a44 : 0x3e373a));
      const m = add(voxMesh(v, E, [0, 0, 0]), o.x, o.y);
    }
    if (o.kind === 'tubes') { // 종유관: thin pale straws hanging, and stubby stalagmites
      const v = new Vox(); const n = 3 + Math.floor(o.s * 4);
      for (let i = 0; i < n; i++) { const x = Math.floor(hash(i, o.x, 1) * 6) - 3, z = Math.floor(hash(i, o.y, 2) * 6) - 3, h = 2 + Math.floor(hash(i, o.x + o.y, 3) * 7); v.box(x, 0, z, x, h, z, (X, Y) => (Y === h ? 0xf4ecdc : 0xd8d0bc)); }
      add(voxMesh(v, E, [0, 0, 0]), o.x, o.y);
    }
    if (o.kind === 'lavacolumn') { // 용암석주: the world-class lava column, ~7.6 m, drips frozen around its foot
      const v = new Vox();
      for (let y = 0; y < 62; y++) {
        const r = 6.5 + Math.sin(y * 0.35) * 1.2 + Math.max(0, 12 - y) * 0.45 + Math.max(0, y - 50) * 0.5;
        for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) {
          const d = Math.hypot(x, z) + Math.sin(Math.atan2(z, x) * 7 + y * 0.3) * 0.8;
          if (d < r) v.set(x, y, z, (y + Math.floor(Math.atan2(z, x) * 3)) % 5 === 0 ? 0x6a4232 : BAS[Math.floor(hash(x, y, z) * 4)]);
        }
      }
      o.mesh = add(voxMesh(v, E, [0, 0, 0]), o.x + 0.5, o.y + 0.5);
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) block(o.x + dx + 0.5, o.y + dy + 0.5);
    }
  }

  // light falling through collapsed ceilings: shadowed spotlights + soft beams + drifting dust
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.92, 0.72) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uTime; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),1.6); float fall=smoothstep(0.0,0.35,vUv.y)*smoothstep(1.0,0.7,vUv.y); float flick=0.85+0.15*sin(uTime*1.3+vUv.y*6.0); gl_FragColor=vec4(uCol*edge*fall*flick*0.22,1.0); }',
  });
  const dustGeo = new THREE.BufferGeometry(); const N = 260; const dp = new Float32Array(N * 3); const dseed = [];
  const shafts = [];
  map.shafts.forEach(([x, y], i) => {
    const sp = new THREE.SpotLight(0xffe2b0, 90, 22, 0.26, 0.55, 1.2);
    sp.position.set(x + 0.5 + 1.2, 14, y + 0.5 - 2.0); sp.target.position.set(x + 0.5, 0, y + 0.5);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0005; sp.shadow.radius = 4;
    scene.add(sp, sp.target);
    const len = 14.4;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 2.0, len, 28, 1, true), beamMat);
    const dir = new THREE.Vector3().subVectors(sp.target.position, sp.position).normalize();
    beam.position.copy(sp.position).addScaledVector(dir, len / 2);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    scene.add(beam);
    // a bright pool and a few ferns where the light lands
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe8b8, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.position.set(x + 0.5, 0.02, y + 0.5); scene.add(pool);
    const fern = new Vox();
    for (let k = 0; k < 9; k++) { const a = hash(k, i, 8) * 6.28, r = 3 + hash(k, i, 9) * 9; const fx = Math.round(Math.cos(a) * r), fz = Math.round(Math.sin(a) * r); for (let h = 0; h < 2 + Math.floor(hash(k, i, 10) * 3); h++) fern.set(fx + (h > 1 ? 1 : 0), h, fz, h > 1 ? 0x7aa84a : 0x4e7a34); }
    add(voxMesh(fern, E, [0, 0, 0]), x + 0.5, y + 0.5);
    shafts.push({ x: x + 0.5, y: y + 0.5, sp });
  });
  for (let i = 0; i < N; i++) {
    const s = shafts[i % shafts.length];
    dseed.push({ s, a: Math.random() * 6.28, r: Math.random() * 1.6, h: Math.random() * 6, sp: 0.1 + Math.random() * 0.2 });
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfff0c8, size: 0.05, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // the breeze in the maze: pale streaks blowing along the way out, only near the player
  const windGeo = new THREE.BufferGeometry(); const WN = 90; const wp = new Float32Array(WN * 3); windGeo.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const wind = new THREE.Points(windGeo, new THREE.PointsMaterial({ color: 0xd8f4ff, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(wind);
  const motes = Array.from({ length: WN }, () => ({ x: -99, y: -99, life: 0 }));

  // the lake: still black water that only shows what the lantern touches
  const lakeGeo = []; 
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (WATER(map.at(x, y))) { const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); q.translate(x + 0.5, -0.06, y + 0.5); lakeGeo.push(q); }
  if (lakeGeo.length) {
    const merged = mergeGeos(lakeGeo);
    const lake = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: 0x0a1a20, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82 }));
    lake.receiveShadow = true; scene.add(lake);
  }
  // the eyeless fish of the lake
  const fish = [];
  if (map.zones.lake) for (let i = 0; i < 7; i++) {
    const v = new Vox(); v.box(0, 0, 0, 3, 1, 0, 0xf4ece4); v.set(4, 0, 0, 0xe8d8d0); v.set(-1, 1, 0, 0xe0d4cc); v.set(-1, -1, 0, 0xe0d4cc);
    const m = voxMesh(v, 1 / 20, [0, 0, 0]); scene.add(m);
    fish.push({ m, a: Math.random() * 6.28, r: 0.8 + Math.random() * 1.6, sp: 0.3 + Math.random() * 0.4 });
  }

  function update(dt, t, player) {
    beamMat.uniforms.uTime.value = t;
    for (let i = 0; i < N; i++) {
      const d = dseed[i]; d.h -= d.sp * dt; if (d.h < 0) d.h = 6; d.a += dt * 0.2;
      dp[i * 3] = d.s.x + Math.cos(d.a) * d.r + (6 - d.h) * 0.06; dp[i * 3 + 1] = d.h; dp[i * 3 + 2] = d.s.y + Math.sin(d.a) * d.r - (6 - d.h) * 0.1;
    }
    dustGeo.attributes.position.needsUpdate = true;
    // breeze
    for (let i = 0; i < WN; i++) {
      const m = motes[i];
      m.life -= dt;
      const k = `${Math.floor(m.x)},${Math.floor(m.y)}`, f = map.flow.get(k);
      if (m.life <= 0 || !f) {
        const x = player.tx + Math.floor((Math.random() - 0.5) * 12), y = player.ty + Math.floor((Math.random() - 0.5) * 10);
        const z = map.zones.maze;
        if (map.flow.has(`${x},${y}`) && x >= z.x0 - 1 && x <= z.x1 + 1 && y >= z.y0 - 2 && y <= z.y1) { m.x = x + Math.random(); m.y = y + Math.random(); m.life = 1.5 + Math.random() * 1.5; }
        else { m.x = -99; m.life = 0.1; }
      } else { m.x += f[0] * dt * 2.2; m.y += f[1] * dt * 2.2; }
      wp[i * 3] = m.x; wp[i * 3 + 1] = 0.25 + Math.sin(t * 3 + i) * 0.1; wp[i * 3 + 2] = m.y;
    }
    windGeo.attributes.position.needsUpdate = true;
    for (const f of fish) {
      f.a += dt * f.sp; const z = map.zones.lake;
      const x = z.x + Math.cos(f.a) * f.r, y = z.y + Math.sin(f.a) * f.r * 1.6;
      f.m.position.set(x, -0.12, y); f.m.rotation.y = -f.a - Math.PI / 2 * Math.sign(f.sp);
    }
  }
  return { update, shafts };
}
