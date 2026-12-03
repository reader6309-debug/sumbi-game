// HD-2D assembly: pixel-art textures placed in a real 3D scene so they catch sunlight,
// cast shadows and glow at night. Ground and sea are flat pixel planes; walls and
// houses are pixel-textured 3D blocks; trees, props and people are upright pixel cards.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, H, T, WATER } from './map.js';
import { bakeGround } from './ground.js';
import * as A from './pixelart.js';

export const SPRITE_TILT = -0.42; // cards lean back toward the camera so they aren't squashed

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
function buildWater(ground, sky) {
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

// ---------------------------------------------------------------- walls
function buildWalls(map) {
  const wt = tex(A.wallTexture(3, true));
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  const parts = [];
  for (const k of map.walls) {
    const [x, y] = k.split(',').map(Number);
    const inSea = WATER(map.at(x, y));
    const h = inSea ? 1.0 : 1.05, base = inSea ? -0.45 : 0;
    const g = new THREE.BoxGeometry(1, h, 0.78);
    // UVs: 1 tile = half the 32-px texture; offset per tile so stones don't repeat visibly
    const uv = g.attributes.uv, pos = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const px = pos.getX(i) + x, py = pos.getY(i), pz = pos.getZ(i) + y, ny = Math.abs(nrm.getY(i)), nx = Math.abs(nrm.getX(i));
      const u = ny > 0.5 ? px : nx > 0.5 ? pz : px, v = ny > 0.5 ? pz : py;
      uv.setXY(i, u * 0.5, v * 0.5);
    }
    g.translate(x + 0.5, base + h / 2, y + 0.5);
    parts.push(g);
  }
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshStandardMaterial({ map: wt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.customDepthMaterial = depthFor(wt);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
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
  const water = buildWater(ground, sky); scene.add(water);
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
  const lights = [];
  const anims = [];
  const tuftSpots = [], carrotSpots = [], radishSpots = [];
  const camImgs = [1, 2, 3].map((s) => A.camellia(s, false)), camBig = [4, 5].map((s) => A.camellia(s, true));
  const pineImgs = [11, 12, 13].map(A.pine), rockImgs = [21, 22, 23].map((s) => A.rock(s, 18, 13));
  let ci = 0;
  for (const o of map.objects) {
    let m = null;
    switch (o.kind) {
      case 'house': { m = buildHouse(o, mats); for (let x = o.x; x < o.x + o.w; x++) for (let y = o.y; y < o.y + o.d; y++) block(x, y); break; }
      case 'poknang': { m = card(A.poknang()); block(o.x, o.y); block(o.x - 1, o.y); break; }
      case 'pine': { m = card(pineImgs[ci++ % 3]); block(o.x, o.y); break; }
      case 'camellia': { m = card(o.big ? camBig[ci++ % 2] : camImgs[ci++ % 3]); block(o.x, o.y); break; }
      case 'rock': { m = card(rockImgs[ci++ % 3]); block(o.x, o.y); break; }
      case 'jars': {
        m = new THREE.Group();
        [[0, 0, true], [-0.55, 0.15, false], [0.5, 0.2, false], [0.05, 0.45, false]].forEach(([dx, dz, big], i) => { const c = card(A.jar(i + 1, big)); c.position.set(dx, 0, dz); m.add(c); });
        block(o.x, o.y); break;
      }
      case 'heobeok': m = card(A.heobeok()); break;
      case 'bench': m = card(A.rock(31, 16, 9)); block(o.x, o.y); break;
      case 'sign': m = card(A.sign()); block(o.x, o.y); break;
      case 'tuft': tuftSpots.push(o); break;
      case 'carrot': for (let k = 0; k < 3; k++) carrotSpots.push({ x: o.x - 0.3 + k * 0.3, y: o.y }); break;
      case 'radish': for (let k = 0; k < 2; k++) radishSpots.push({ x: o.x - 0.2 + k * 0.4, y: o.y }); break;
      case 'jeongnang': {
        // two stone posts with three wooden poles; all three across = "gone far away"
        m = new THREE.Group();
        const post = new THREE.BoxGeometry(0.28, 0.95, 0.28);
        for (const s of [-1, 1]) { const p = new THREE.Mesh(post, mats.houseStone); p.position.set(s * 1.05, 0.47, 0); p.castShadow = true; m.add(p); }
        const pole = new THREE.MeshStandardMaterial({ map: tex(A.plankTexture()), roughness: 0.9 });
        for (let k = 0; k < 3; k++) {
          const across = k < o.poles;
          const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), pole);
          c.rotation.z = Math.PI / 2; c.castShadow = true;
          if (across) c.position.set(0, 0.3 + k * 0.25, 0);
          else { c.position.set(1.0, 0.25 + k * 0.05, 0.25 + k * 0.12); c.rotation.y = 1.3; c.rotation.z = Math.PI / 2 + 0.2; }
          m.add(c);
        }
        if (o.poles === 3) for (let dx = -1; dx <= 0; dx++) block(o.x + dx, o.y);
        break;
      }
      case 'bulteok': {
        // ring of stacked stone blocks open to the land, a fire in the middle
        m = new THREE.Group();
        const ringT = tex(A.wallTexture(9, false)); ringT.wrapS = ringT.wrapT = THREE.RepeatWrapping;
        const rm = new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.9 });
        for (let a = 0.7; a < Math.PI * 2 - 0.7; a += 0.38) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.95, 0.45), rm);
          b.position.set(Math.sin(a) * 1.7, 0.47, -Math.cos(a) * 1.5); b.rotation.y = -a; b.castShadow = b.receiveShadow = true; m.add(b);
          block(o.x + Math.sin(a) * 1.7, o.y - Math.cos(a) * 1.5);
        }
        const fire = card(A.sumgyeol(0)); // placeholder replaced below
        m.remove(fire);
        const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x3a2618 }));
        logs.rotation.z = Math.PI / 2; logs.position.y = 0.06; m.add(logs);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9a3a }));
        flame.position.y = 0.14; flame.scale.y = 1.4; m.add(flame);
        const light = new THREE.PointLight(0xff9a4a, 4, 7, 1.6); light.position.y = 0.6; m.add(light);
        lights.push({ light, kind: 'fire', base: 4 }); anims.push((t) => { flame.scale.set(1 + Math.sin(t * 13) * 0.15, 1.4 + Math.sin(t * 9) * 0.3, 1); });
        for (const [dx, dz] of [[-1.1, -0.6], [1.0, -0.8]]) { const tw = card(A.tewak()); tw.position.set(dx, 0, dz); m.add(tw); }
        break;
      }
      case 'dodaebul': {
        // 도대불: tapered stone lantern-tower of the old port
        m = new THREE.Group();
        const tt = tex(A.wallTexture(5, false)); tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 2.2, 10, 1), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.9 }));
        tower.position.y = 1.1; tower.castShadow = tower.receiveShadow = true; m.add(tower);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffb050, emissiveIntensity: 0 }));
        lamp.position.y = 2.4; m.add(lamp);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0x3a3430 }));
        cap.position.y = 2.75; cap.rotation.y = Math.PI / 4; cap.castShadow = true; m.add(cap);
        const light = new THREE.PointLight(0xffb45a, 0, 14, 1.4); light.position.y = 2.4; m.add(light);
        lights.push({ light, kind: 'lamp', base: 18, mesh: lamp });
        block(o.x, o.y);
        break;
      }
      case 'teu': {
        m = new THREE.Group();
        const lm = new THREE.MeshStandardMaterial({ map: tex(A.plankTexture()), roughness: 0.9 });
        for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 2.6, 7), lm); l.rotation.x = Math.PI / 2; l.position.set((k - 3) * 0.2, 0.06, 0); l.castShadow = true; m.add(l); }
        anims.push((t) => { m.position.y = Math.sin(t * 1.3) * 0.04; m.rotation.z = Math.sin(t * 1.1) * 0.03; });
        break;
      }
    }
    if (m) { m.position.x = o.kind === 'house' ? m.position.x : o.x; m.position.z = o.kind === 'house' ? m.position.z : o.y; scene.add(m); o.mesh = m; }
  }
  // crops and tufts as instanced cards; tufts get two frames for wind
  const tuftImgs = [1, 2, 3].map((s) => A.tuft(s, 0));
  scene.add(cardField(tuftImgs, tuftSpots));
  scene.add(cardField([1, 2, 3, 4].map(A.carrot), carrotSpots));
  scene.add(cardField([5, 6].map((s) => A.carrot(s + 10)), radishSpots, 1.3));

  return { ground, water, solids, lights, anims, mats };
}
