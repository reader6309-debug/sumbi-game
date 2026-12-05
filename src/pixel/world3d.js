// HD-2D assembly: pixel-art textures placed in a real 3D scene so they catch sunlight,
// cast shadows and glow at night. Ground and sea are flat pixel planes; walls and
// houses are pixel-textured 3D blocks; trees, props and people are upright pixel cards.
import * as THREE from 'three';
import { paintSign } from './uiskin.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, H, T, WATER, trailDist } from './map.js';
import { bakeGround } from './ground.js';
import * as A from './pixelart.js';
import { Vox, meshVox, voxMat, voxMesh } from './voxel.js';
import * as VM from './voxmodels.js';

export const SPRITE_TILT = -0.42;
export const windClock = { value: 0 }; // cards lean back toward the camera so they aren't squashed

export function tex(img) {
  const t = new THREE.CanvasTexture(img.toCanvas ? img.toCanvas() : img);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cardMaterial(map, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, ...extra });
  return m;
}
function depthFor(map) { return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 }); }

// an upright pixel card standing on its bottom edge
export function card(img, opts = {}) {
  const w = img.w / 16, h = img.h / 16;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const map = tex(img);
  const mesh = new THREE.Mesh(geo, cardMaterial(map, opts.mat));
  mesh.customDepthMaterial = depthFor(map);
  mesh.rotation.x = opts.flat ? -Math.PI / 2 : SPRITE_TILT;
  mesh.castShadow = opts.shadow !== false; mesh.receiveShadow = true;
  return mesh;
}

// many copies of one card (tufts, carrots)
function cardField(imgs, spots, scale = 1) {
  const group = new THREE.Group();
  imgs.forEach((img, k) => {
    const pts = spots.filter((_, i) => i % imgs.length === k);
    if (!pts.length) return;
    const w = img.w / 16 * scale, h = img.h / 16 * scale;
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0); geo.rotateX(SPRITE_TILT);
    const map = tex(img);
    const im = new THREE.InstancedMesh(geo, cardMaterial(map), pts.length);
    im.customDepthMaterial = depthFor(map);
    const d = new THREE.Object3D();
    pts.forEach((p, i) => { d.position.set(p.x, 0, p.y); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
  });
  return group;
}

// ---------------------------------------------------------------- water
import { applyXray } from './xray.js';
export function buildWater(ground, sky) {
  const { typ, PW, PH } = ground;
  // pixel-resolution mask: R = material, G = distance to land (px)
  const data = new Uint8Array(PW * PH * 4);
  const dist = new Float32Array(PW * PH).fill(99);
  const q = [];
  for (let i = 0; i < PW * PH; i++) if (!WATER(typ[i])) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % PW, y = (i / PW) | 0; const d = dist[i] + 1; if (d > 24) continue; for (const j of [x > 0 ? i - 1 : -1, x < PW - 1 ? i + 1 : -1, y > 0 ? i - PW : -1, y < PH - 1 ? i + PW : -1]) if (j >= 0 && dist[j] > d) { dist[j] = d; q.push(j); } }
  for (let i = 0; i < PW * PH; i++) { data[i * 4] = typ[i] * 20; data[i * 4 + 1] = Math.min(255, dist[i] * 10); data[i * 4 + 3] = 255; }
  const mask = new THREE.DataTexture(data, PW, PH, THREE.RGBAFormat);
  mask.magFilter = mask.minFilter = THREE.NearestFilter; mask.flipY = false; mask.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tMask: { value: null }, uTime: { value: 0 }, uSize: { value: new THREE.Vector2(W, H) },
    sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, night: { value: 0 },
  }]);
  uniforms.tMask.value = mask;
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: true,
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      varying vec3 vWP; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vWP = wp.xyz; vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform sampler2D tMask; uniform float uTime, night; uniform vec2 uSize; uniform vec3 sunDir, sunCol, zen, hor; varying vec3 vWP;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
      void main(){
        // snap to the 16-px grid so the water is pixel art too
        vec2 px = floor(vWP.xz * 16.0);
        vec2 uv = (px + 0.5) / (uSize * 16.0);
        float typ = 0.0, d = 99.0;
        if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0) { vec4 m = texture2D(tMask, uv); typ = floor(m.r*255.0/20.0 + 0.5); d = m.g*255.0/10.0; }
        if (typ > 2.5) discard; // land
        float depth = (uv.y < 0.0) ? 3.0 : (2.0 - typ) + smoothstep(0.0, 24.0, d);
        // Jeju water: clear emerald over sand, cobalt offshore
        vec3 shallow = vec3(0.36, 0.86, 0.80), mid = vec3(0.13, 0.62, 0.78), deep = vec3(0.10, 0.34, 0.66);
        vec3 col = mix(shallow, mid, clamp(depth*0.6, 0.0, 1.0));
        col = mix(col, deep, clamp((depth-1.4)*0.6, 0.0, 1.0));
        float a = clamp(0.42 + depth*0.22, 0.42, 0.96);
        // wave highlights: short light dashes drifting with the swell
        float t = uTime;
        float band = sin(px.y*0.55 + sin(px.x*0.11 + t*0.7)*2.2 - t*1.6);
        float dash = step(0.93, band) * step(0.45, h21(floor(vec2(px.x/5.0 + t*0.6, px.y))));
        col = mix(col, vec3(0.80, 0.95, 1.0), dash*0.75);
        // sky reflection: brighter toward the far horizon
        col = mix(col, mix(hor, zen, 0.4), 0.18);
        // sun glitter, quantised
        float gl = step(0.985, h21(px + floor(t*3.0))) * step(0.0, sunDir.y) * (1.0 - night);
        col += sunCol * gl * 1.6;
        // shore foam: a white rim that breathes in and out
        float foamW = 1.5 + 1.2*sin(t*1.4 + px.x*0.08);
        if (d < foamW) { col = mix(col, vec3(0.97, 0.99, 1.0), 0.9); a = 0.95; }
        else if (d < foamW + 2.0 && h21(px + floor(t*4.0)) > 0.6) { col = mix(col, vec3(0.9, 0.97, 1.0), 0.6); a = max(a, 0.8); }
        // light & night
        float lit = clamp(sunDir.y*3.0 + 0.2, 0.15, 1.0);
        col *= mix(vec3(0.25, 0.32, 0.55), sunCol*0.5 + 0.55, lit);
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(W + 200, H + 200);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(W / 2, 0.03, H / 2);
  m.renderOrder = 2;
  m.userData.update = (t) => {
    uniforms.uTime.value = t;
    uniforms.sunDir.value.copy(sky.uniforms.sunDir.value); uniforms.sunCol.value.copy(sky.uniforms.sunCol.value);
    uniforms.zen.value.copy(sky.uniforms.zen.value); uniforms.hor.value.copy(sky.uniforms.hor.value); uniforms.night.value = sky.uniforms.night.value;
  };
  return m;
}

// ---------------------------------------------------------------- walls (voxel, 1/8 m)
function buildWalls(map) {
  const V = new Vox();
  for (const k of map.walls) {
    const [x, y] = k.split(',').map(Number);
    const inSea = WATER(map.at(x, y));
    VM.addWallTile(V, x, y, { base: inSea ? -3 : 0, courses: inSea ? 4 : 3 });
  }
  return voxMesh(V, 1 / 8, [0, 0, 0]);
}

// ---------------------------------------------------------------- 초가
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
function roofGeometry(a, c, b) {
  const e1 = 0.85, e2 = 0.3, rings = 16, segs = 64;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings + 1; i++) {
    const s = Math.min(1, i / rings), skirt = i === rings + 1;
    for (let j = 0; j <= segs; j++) {
      const ph = (j / segs) * Math.PI * 2;
      const x = a * s * spow(Math.cos(ph), e2) * (skirt ? 0.99 : 1), z = c * s * spow(Math.sin(ph), e2) * (skirt ? 0.99 : 1);
      const y = skirt ? -0.22 : b * Math.pow(Math.max(0, 1 - Math.pow(s, 2 / e1)), e1 / 2);
      pos.push(x, y, z);
      uv.push((x + a) / 4, (z + c) / 4 + (skirt ? 0.05 : 0));
    }
  }
  const row = segs + 1;
  for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) { const p = i * row + j, q = p + row; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function buildHouse(o, mats) {
  const g = new THREE.Group();
  const wallH = 1.25;
  // stone walls (opaque version of the wall texture)
  const box = new THREE.BoxGeometry(o.w - 0.2, wallH, o.d - 0.3);
  const uv = box.attributes.uv, pos = box.attributes.position, nrm = box.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)); uv.setXY(i, (nx > 0.5 ? pos.getZ(i) : pos.getX(i)) * 0.5, pos.getY(i) * 0.5); }
  const walls = new THREE.Mesh(box, mats.houseStone);
  walls.position.y = wallH / 2; walls.castShadow = walls.receiveShadow = true; g.add(walls);
  // wooden front with paper doors
  const front = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 1.4, wallH * 0.92), mats.front);
  front.position.set(0, wallH * 0.46, (o.d - 0.3) / 2 + 0.012);
  front.receiveShadow = true; g.add(front);
  // a light pool in front of the doors at night
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.6, 1.6), mats.pool);
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, (o.d - 0.3) / 2 + 0.85); g.add(pool);
  // roof
  const roof = new THREE.Mesh(roofGeometry(o.w / 2 + 0.35, o.d / 2 + 0.4, 1.15), mats.thatch);
  roof.position.y = wallH; roof.castShadow = roof.receiveShadow = true; g.add(roof);
  // place: footprint origin at tile (x,y); front faces the yard gap
  g.position.set(o.x + o.w / 2, 0, o.y + o.d / 2);
  if (o.face === 'n') g.rotation.y = Math.PI;
  g.userData.pool = pool;
  return g;
}

// ---------------------------------------------------------------- build all
export function buildWorld(scene, map, sky) {
  const ground = bakeGround(map);
  const gt = tex(ground.img);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
  gm.position.set(W / 2, 0, H / 2); gm.receiveShadow = true;
  scene.add(gm);
  // land beyond the map edge (south & sides) so the camera never sees the void
  const out = new THREE.Mesh(new THREE.PlaneGeometry(W + 200, H + 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5f9e44, roughness: 1 }));
  out.position.set(W / 2, -0.6, H / 2 + 100); scene.add(out);
  const water = buildWater(ground, sky); if (!map.inland && !map.cave) scene.add(water);
  if (map.inland) out.material.color.set(0x7a8a4a);
  if (map.cave) out.material.color.set(0x050407);
  let hillMesh = null;
  if (map.surface && map.trailPts) {
    // the oreum: a smooth slope wearing the same pixel-art ground texture (no stair-steps)
    const x0 = 25, x1 = 47, z0 = 9, z1 = 31, step = 1 / 8, nx = (x1 - x0) / step, nz = (z1 - z0) / step;
    const hg = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); hg.rotateX(-Math.PI / 2);
    const p = hg.attributes.position, uv = hg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2;
      p.setXYZ(i, x, map.surface(x, z) + 0.004, z);
      uv.setXY(i, x / W, 1 - z / H);
    }
    hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ map: gt, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    hill.receiveShadow = true; hill.castShadow = true; scene.add(hill); hillMesh = hill;
    // rope-fence posts along the outer edge of the trail
    const postG = new THREE.BoxGeometry(0.09, 0.5, 0.09); postG.translate(0, 0.25, 0);
    const postM = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.9 });
    const P = map.trailPts;
    for (let i = 0; i < P.length - 1; i += 8) {
      const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const ox = a.x + (-dy / l) * 0.72, oy = a.y + (dx / l) * 0.72;
      const post = new THREE.Mesh(postG, postM); post.position.set(ox, map.surface(ox, oy), oy); post.castShadow = true; scene.add(post);
    }
  }
  scene.add(buildWalls(map));

  const st = tex(A.wallTexture(7, false)); st.wrapS = st.wrapT = THREE.RepeatWrapping;
  const th = tex(A.thatchTexture()); th.wrapS = th.wrapT = THREE.RepeatWrapping;
  const fr = A.woodFront(true); const ft = tex(fr.img), fg = tex(fr.glow);
  const poolTex = (() => { const c = A.canvas(64, 32), x = c.getContext('2d'); const gr = x.createRadialGradient(32, 8, 2, 32, 8, 30); gr.addColorStop(0, 'rgba(255,190,110,0.9)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const mats = {
    houseStone: new THREE.MeshStandardMaterial({ map: st, roughness: 0.9 }),
    thatch: new THREE.MeshStandardMaterial({ map: th, roughness: 1 }),
    front: new THREE.MeshStandardMaterial({ map: ft, emissiveMap: fg, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 }),
    pool: new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
  };

  const solids = new Set(); // extra blocked tiles
  const block = (x, y) => solids.add(`${Math.floor(x)},${Math.floor(y)}`);
  const lights = [], anims = [];
  const E = 1 / 8, S = 1 / 16;
  // shared geometries for repeated voxel models
  const geo = (v, size) => meshVox(v, size, [0, 0, 0]);
  const camG = [1, 2, 3].map((k) => geo(VM.camellia(k), S));
  const pineG = [11, 12, 13].map((k) => geo(VM.pine(k), S));
  const rockG = [21, 22, 23].map((k) => geo(VM.rock(k, 5), E));
  let pillarG = null;
  const jarBig = geo(VM.jar(1, true), S), jarSmall = geo(VM.jar(2, false), S);
  const paperMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0xffb060, emissiveIntensity: 0 });
  const inst = {}; // geometry -> list of matrices
  const put = (g, x, z, ry = 0, sc = 1, y = 0, mat = voxMat) => { (inst[g.uuid] ??= { g, list: [], mat }).list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sc, sc, sc))); };
  const tuftSpots = [], carrotSpots = [], radishSpots = [];
  const windMat = voxMat.clone();
  windMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windClock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wp0 = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 wp0 = vec3(0.0);
        #endif
        float hh = max(position.y, 0.0);
        float gust = 0.6 + 0.4 * sin(uWind * 0.8 + wp0.x * 0.15 + wp0.z * 0.1);
        transformed.x += sin(uWind * 2.1 + wp0.x * 0.9 + wp0.z * 0.6) * gust * hh * hh * 0.22;
        transformed.z += cos(uWind * 1.7 + wp0.x * 0.5) * gust * hh * hh * 0.12;`);
  };
  windMat.customProgramCacheKey = () => 'voxwind';
  const horses = [];
  let ci = 0, eoksaeG = null;
  for (const o of map.objects) {
    let m = null;
    switch (o.kind) {
      case 'house': {
        const { V, P } = VM.choga(o.w, o.d, ci++);
        m = new THREE.Group();
        m.add(voxMesh(V, S, [0, 0, 0]));
        const paper = new THREE.Mesh(meshVox(P, S, [0, 0, 0]), paperMat); m.add(paper);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.6, 1.8), mats.pool);
        pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, o.d / 2 + 1.1); m.add(pool);
        m.position.set(o.x + o.w / 2, 0, o.y + o.d / 2);
        if (o.face === 'n') m.rotation.y = Math.PI;
        for (let x = o.x; x < o.x + o.w; x++) for (let y = o.y; y < o.y + o.d; y++) block(x, y);
        break;
      }
      case 'poknang': { m = voxMesh(VM.poknang(), S, [0, 0, 0]); block(o.x, o.y); block(o.x - 1, o.y); break; }
      case 'pine': put(pineG[ci++ % 3], o.x, o.y, (ci % 4) * Math.PI / 2, 0.9 + (ci % 3) * 0.1); block(o.x, o.y); break;
      case 'camellia': put(camG[ci++ % 3], o.x, o.y, (ci % 4) * Math.PI / 2, o.big ? 1.15 : 0.8); block(o.x, o.y); break;
      case 'rock': put(rockG[ci++ % 3], o.x, o.y, ci); block(o.x, o.y); break;
      case 'pillar': { // 오백장군: a tall weathered basalt column, slightly leaning
        const pg = (pillarG ??= [0, 1, 2].map((k) => { const V = new Vox(); const h = 22 + k * 5; for (let y = 0; y < h; y++) { const r = 3.6 - y / h * 1.2 + Math.sin(y * 0.7 + k) * 0.5; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if (x * x + z * z <= r * r) V.set(x + Math.round(y * 0.06 * (k - 1)), y, z, ((x * 3 + y + z * 5 + k) % 7 === 0) ? 0x6a7a5a : ((y + x) % 4 === 0 ? 0x3e4048 : 0x55585f)); } V.ball(0, h, 0, 2.6, 1.6, 2.6, 0x4a4c54); return geo(V, E); }));
        put(pg[ci++ % 3], o.x, o.y, ci * 1.3, 0.95 + (o.s ?? 0.5) * 0.3); block(o.x, o.y); break;
      }
      case 'bench': put(rockG[ci++ % 3], o.x, o.y, ci, 0.7); block(o.x, o.y); break;
      case 'jars': {
        [[0, 0, jarBig], [-0.5, 0.2, jarSmall], [0.45, 0.25, jarSmall], [0.05, 0.5, jarSmall]].forEach(([dx, dz, g]) => put(g, o.x + dx, o.y + dz));
        block(o.x, o.y); break;
      }
      case 'heobeok': put(jarSmall, o.x, o.y, 0, 0.9); break;
      case 'clothesline': { m = voxMesh(VM.clothesline(), S, [-20, 0, 0]); m.castShadow = true; block(o.x - 1.25, o.y); block(o.x + 1.25, o.y); break; }
      case 'shopsign': { m = voxMesh(VM.shopSign(), S, [0, 0, 0]); m.castShadow = true; block(o.x, o.y); break; }
      case 'cavemouth': { // a dark pit ringed with mossy basalt and ferns
        m = new THREE.Group();
        const V = new Vox();
        for (let a = 0; a < Math.PI * 2; a += 0.3) { const cx = Math.cos(a) * 13, cz = Math.sin(a) * 9; V.ball(cx, 2, cz, 3.2, 2.6, 2.6, (X, Y, Z) => (Y > 3 ? 0x4e6a36 : [0x3a3e46, 0x4c515c, 0x5c626e][Math.floor(A.hash(X, Y, Z) * 3)])); }
        m.add(voxMesh(V, E, [0, 0, 0]));
        const pit = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050407 }));
        pit.scale.set(1.45, 1, 1.0); pit.position.y = 0.03; m.add(pit);
        break;
      }
      case 'sign': { // the board carries its words (the place it stands for), burnt into the wood
        m = new THREE.Group(); m.add(voxMesh(VM.signVox(), E, [0, 0, 0]));
        if (o.title) { const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: paintSign(THREE, o.title), roughness: 0.9 })); face.position.set(E / 2, 7.5 * E, E + 0.004); m.add(face); }
        block(o.x, o.y); break;
      }
      case 'harubang': { m = voxMesh(VM.harubang(), S, [0, 0, 0]); m.rotation.y = o.ry ?? 0; block(o.x, o.y); break; }
      case 'bangsatap': { m = voxMesh(VM.bangsatap(), E, [0, 0, 0]); block(o.x, o.y); break; }
      case 'tuft': tuftSpots.push(o); break;
      case 'eoksae': { const eg = (eoksaeG ??= [1, 2, 3, 4].map((k) => geo(VM.eoksae(k), S))); put(eg[ci++ % 4], o.x, o.y, ci, 1.15 + (ci % 5) * 0.08, o.onHill && map.surface ? map.surface(o.x, o.y) : 0, windMat); break; }
      case 'cairn': { m = voxMesh(VM.cairn(), E, [0, 0, 0]); m.userData.y = map.surface ? map.surface(o.x, o.y) : 0; break; }
      case 'sintree': { m = voxMesh(VM.sintree(), S, [0, 0, 0]); block(o.x, o.y); block(o.x - 1, o.y); break; }
      case 'altar': { m = voxMesh(VM.altar(), S, [0, 0, 0]); block(o.x, o.y); break; }
      case 'horse': {
        const { body, head } = VM.horse(o.coat);
        m = new THREE.Group();
        m.add(voxMesh(body, S, [0, 0, 0]));
        const hg = new THREE.Group(); hg.position.set(0, 12 / 16, -7 / 16 + 13 / 16); hg.add(voxMesh(head, S, [0, 0, 0]));
        hg.children[0].position.set(0, -1 / 16, -1 / 16);
        m.add(hg);
        m.scale.setScalar(1.15);
        const hz = { mesh: m, head: hg, id: o.id, tx: Math.floor(o.x), ty: Math.floor(o.y), phase: ci * 1.7 };
        horses.push(hz);
        anims.push((t) => { if (!hz.ridden) hg.rotation.x = 0.55 + Math.sin(t * 0.7 + hz.phase) * 0.45; });
        break;
      }
      case 'carrot': for (let k = 0; k < 3; k++) carrotSpots.push({ x: o.x - 0.3 + k * 0.3, y: o.y }); break;
      case 'radish': for (let k = 0; k < 2; k++) radishSpots.push({ x: o.x - 0.2 + k * 0.4, y: o.y }); break;
      case 'jeongnang': {
        // two stone posts with three wooden poles; all three across = "gone far away"
        m = new THREE.Group();
        const postG = geo(VM.jeongnangPost(), E), poleG = geo(VM.pole(), E);
        for (const sx of [-1.05, 1.05]) { const p = new THREE.Mesh(postG, voxMat); p.position.x = sx; p.castShadow = p.receiveShadow = true; m.add(p); }
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(poleG, voxMat); c.castShadow = true;
          if (k < o.poles) c.position.set(0, (2 + k * 2) * E, 0);
          else { c.position.set(1.3, 0.05 + k * 0.08, 0.3 + k * 0.15); c.rotation.y = 1.2; c.rotation.z = 0.1; }
          m.add(c);
        }
        if (o.poles === 3) for (let dx = -1; dx <= 0; dx++) block(o.x + dx, o.y);
        break;
      }
      case 'bulteok': {
        m = new THREE.Group();
        const V = new Vox();
        for (let a = 0.75; a < Math.PI * 2 - 0.75; a += 0.16) {
          const cx = Math.sin(a) * 14, cz = -Math.cos(a) * 12;
          for (let c = 0; c < 4; c++) V.ball(cx, c * 2.6 + 1.3, cz, 2.3, 1.5, 2.1, (X, Y, Z) => [0x4c515c, 0x5c626e, 0x6e7582, 0x848b98][Math.floor(A.hash(X, Y, Z) * 4)], (X, Y, Z) => A.hash(X, Y, Z, 5) > 0.06);
          block(o.x + Math.sin(a) * 1.75, o.y - Math.cos(a) * 1.5);
        }
        for (let a = 0; a < 6.28; a += 0.8) V.ball(Math.cos(a) * 3, 0.6, Math.sin(a) * 3, 1.1, 0.8, 1.1, 0x3a3e46);
        V.box(-2, 0, -1, 2, 0, 0, 0x2a1a10);
        m.add(voxMesh(V, E, [0, 0, 0]));
        const flame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
        flame.position.y = 0.2; m.add(flame);
        const light = new THREE.PointLight(0xff9a4a, 4, 7, 1.6); light.position.y = 0.6; m.add(light);
        lights.push({ light, kind: 'fire', base: 4 });
        anims.push((t) => { flame.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9)) * 0.6, 1); flame.rotation.y = t * 3; });
        const tw = geo(VM.tewak(), S);
        for (const [dx, dz] of [[-1.1, -0.7], [1.0, -0.9], [-0.6, -1.2]]) { const tm = new THREE.Mesh(tw, voxMat); tm.position.set(dx, 0.1, dz); tm.castShadow = true; m.add(tm); }
        break;
      }
      case 'dodaebul': {
        m = new THREE.Group();
        const { v, L } = VM.dodaebul();
        m.add(voxMesh(v, E, [0, 0, 0]));
        const lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffb050, emissiveIntensity: 0 });
        const lamp = new THREE.Mesh(meshVox(L, E, [0, 0, 0]), lampMat); m.add(lamp);
        const light = new THREE.PointLight(0xffb45a, 0, 14, 1.4); light.position.y = 2.6; m.add(light);
        lights.push({ light, kind: 'lamp', base: 18, mesh: lamp });
        block(o.x, o.y);
        break;
      }
      case 'teu': {
        m = voxMesh(VM.teu(), E, [0, 0, 0]);
        const mm = m; anims.push((t) => { mm.position.y = Math.sin(t * 1.3) * 0.04 - 0.1; mm.rotation.z = Math.sin(t * 1.1) * 0.03; });
        break;
      }
    }
    if (m) { if (o.kind !== 'house') m.position.set(o.x, m.userData.y ?? m.position.y, o.y); scene.add(m); o.mesh = m; }
  }
  // instanced voxel models
  const tuftG = [1, 2, 3, 4].map((k) => geo(VM.tuft(k), S));
  const smallGeos = new Set(tuftG);
  tuftSpots.forEach((p, i) => put(tuftG[i % 4], p.x, p.y, i));
  const carrotG = [1, 2, 3].map((k) => geo(VM.carrot(k), S)), radG = [1, 2].map((k) => geo(VM.radish(k), S));
  carrotSpots.forEach((p, i) => put(carrotG[i % 3], p.x, p.y, i));
  radishSpots.forEach((p, i) => put(radG[i % 2], p.x, p.y, i));
  for (const { g, list, mat } of Object.values(inst)) {
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((mtx, i) => im.setMatrixAt(i, mtx));
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
  }
  mats.paper = paperMat; applyXray(windMat); applyXray(paperMat);
  return { ground: gm, groundImg: ground, hill: hillMesh, water, solids, lights, anims, mats, horses };
}
