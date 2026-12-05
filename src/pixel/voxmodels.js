// The voxel cast and set of 숨비마을. Environment voxels are 1/8 m, small props and
// people 1/16 m. Colours are picked per voxel from small palettes with noise, the way a
// voxel artist would paint them, and every model sits with its base at y = 0.
import * as THREE from 'three';
import { Vox, voxMesh, meshVox, voxMat } from './voxel.js';
import { hash, rng } from './pixelart.js';

function vn3(x, y, z, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = (t) => t * t * (3 - 2 * t), a = u(fx), b = u(fy), c = u(fz);
  const L = (p, q, t) => p + (q - p) * t;
  const h = (i, j, k) => hash(ix + i, iy + j * 57 + (iz + k) * 131, s);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c);
}
const pick = (pal, t) => pal[Math.max(0, Math.min(pal.length - 1, Math.floor(t * pal.length)))];
const LEAF = [0x1f4a34, 0x2b6440, 0x35764a, 0x438a52, 0x5aa25e];
const PINE = [0x173a30, 0x1f4a3a, 0x285a44, 0x336c4c];
const BARK = [0x4a3426, 0x5e4230, 0x6e4e38, 0x846044];
const AUTUMN = [0x9a7020, 0xbb8c2a, 0xd6a83a, 0xe8c35a];
const BASALT = [0x2e3138, 0x3a3e46, 0x464b55, 0x535965, 0x626976];
const WALLST = [0x64605e, 0x716c69, 0x7e7975, 0x8c8681, 0x9b958e];
const STRAW = [0x9a6e32, 0xb4843c, 0xc8994a, 0xd8ad5c, 0xe6c070];

// ---------------------------------------------------------------- trees
export function camellia(seed, k = 2) {
  // 동백: a short trunk splitting into stems, a lumpy dome of glossy leaves, red blossoms
  const v = new Vox(), r = rng(seed);
  const bark = (x, y, z) => pick(BARK, 0.35 + vn3(x / 3, y / 3, z / 3) * 0.5);
  v.line(0, 0, 0, 0, 4 * k, 0, 1.0 * k, bark);
  v.line(0, 4 * k, 0, -2 * k, 8 * k, 1 * k, 0.7 * k, bark);
  v.line(0, 4 * k, 0, 2 * k, 8 * k, -1 * k, 0.7 * k, bark);
  const leaf = (X, Y, Z) => pick(LEAF, 0.05 + (Y / k - 6) / 12 + (X - Z) / (k * 50) + (vn3(X / (2 * k), Y / (2 * k), Z / (2 * k), seed) - 0.5) * 0.3);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5, ring = i === 0 ? 0 : 4.2 + r() * 1.5;
    const y = i === 0 ? 14 : 10 + r() * 4;
    const rr = i === 0 ? 5.2 : 3.6 + r() * 1.4;
    v.ball(Math.cos(a) * ring * k, y * k, Math.sin(a) * ring * k, rr * k, rr * 0.85 * k, rr * k, leaf);
  }
  for (const [key] of [...v.m]) {
    const [x, y, z] = key.split(',').map(Number);
    if (y < 8 * k) continue;
    const exposed = !v.has(x, y + 1, z) || !v.has(x + 1, y, z) || !v.has(x - 1, y, z) || !v.has(x, y, z + 1) || !v.has(x, y, z - 1);
    if (exposed && hash(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2) + seed) < 0.04) v.set(x, y, z, (x + y) & 1 ? 0xd8203a : 0xe83a4e);
  }
  return v;
}

export function pine(seed, k = 2) {
  // 곰솔 (Jeju black pine): a crooked trunk, branches reaching sideways, flat foliage pads
  // on top of each branch, the crown swept inland by the sea wind
  const v = new Vox(), r = rng(seed);
  const bark = (x, y, z) => pick(BARK, 0.25 + vn3(x / 3, y / 3, z / 3, 2) * 0.6);
  const lean = 0.18 + r() * 0.12;
  let px = 0, py = 0, pz = 0;
  const trunk = [];
  for (let i = 1; i <= 5; i++) {
    const nx = px + (r() - 0.5) * 2.2, ny = py + 4.4, nz = pz + lean * 4.4 + (r() - 0.5);
    v.line(px * k, py * k, pz * k, nx * k, ny * k, nz * k, (1.5 - i * 0.16) * k, bark);
    trunk.push([nx, ny, nz]); px = nx; py = ny; pz = nz;
  }
  const pads = [];
  for (let i = 1; i < trunk.length; i++) {
    const [tx, ty, tz] = trunk[i];
    const a = r() * Math.PI * 2, len = i === trunk.length - 1 ? 0 : 3 + r() * 3.5;
    const bx = tx + Math.cos(a) * len, by = ty + 0.8 + r() * 1.2, bz = tz + Math.sin(a) * len + 1;
    if (len) v.line(tx * k, ty * k, tz * k, bx * k, by * k, bz * k, 0.45 * k, bark);
    pads.push([bx, by, bz, i === trunk.length - 1 ? 5.5 : 3.8 + r() * 1.6]);
  }
  for (const [x, y, z, rr] of pads) {
    v.ball(x * k, (y + 0.8) * k, z * k, rr * k, 1.9 * k, rr * 0.8 * k,
      (X, Y, Z) => pick(PINE, 0.1 + (Y / k - y + 0.8) / 3.8 * 0.85 + (vn3(X / (1.6 * k), Y / (1.6 * k), Z / (1.6 * k), seed) - 0.5) * 0.25),
      (X, Y, Z) => Y >= (y - 0.4) * k);
  }
  return v;
}

export function poknang(k = 2) {
  // 팽나무: wide, low-spreading, and in December down to its last yellow leaves
  const v = new Vox(), r = rng(7);
  const bark = (x, y, z) => pick(BARK, 0.25 + vn3(x / 4, y / 4, z / 4, 3) * 0.7);
  v.ball(0, 2 * k, 0, 5 * k, 4 * k, 5 * k, bark);
  v.line(0, 2 * k, 0, 0, 14 * k, 0, 3.2 * k, bark);
  const limbs = [[0, 14, 0, -12, 24, 3], [0, 14, 0, 12, 23, -2], [0, 15, 0, 2, 28, 8], [0, 15, 0, -3, 27, -9], [0, 13, 0, 9, 20, 10]];
  const tips = [];
  for (const [x0, y0, z0, x1, y1, z1] of limbs) {
    v.line(x0 * k, y0 * k, z0 * k, x1 * k, y1 * k, z1 * k, 1.6 * k, bark);
    for (let j = 0; j < 3; j++) { const tx = x1 + (r() - 0.5) * 10, ty = y1 + 3 + r() * 5, tz = z1 + (r() - 0.5) * 10; v.line(x1 * k, y1 * k, z1 * k, tx * k, ty * k, tz * k, 0.7 * k, bark); tips.push([tx * k, ty * k, tz * k]); }
  }
  for (const [x, y, z] of tips) v.ball(x, y, z, 4.5 * k, 3 * k, 4.5 * k, (X, Y, Z) => pick(AUTUMN, 0.25 + (Y - y) / (8 * k) + (vn3(X / (2 * k), Y / (2 * k), Z / (2 * k), 5) - 0.5) * 0.4), (X, Y, Z) => vn3(X / (1.5 * k), Y / (1.5 * k), Z / (1.5 * k), 2) > 0.42);
  return v;
}

export function tuft(seed) {
  const v = new Vox(), r = rng(seed);
  const G = [0x4a7f36, 0x5e9a42, 0x7ab456, 0x9ccc6a];
  for (let b = 0; b < 6; b++) {
    const x = Math.floor(r() * 5) - 2, z = Math.floor(r() * 5) - 2, h = 2 + Math.floor(r() * 4);
    for (let y = 0; y < h; y++) v.set(x + (y > 2 && r() < 0.4 ? (r() < 0.5 ? -1 : 1) : 0), y, z, G[Math.min(3, Math.floor(y / h * 4))]);
  }
  return v;
}

export function carrot(seed) {
  const v = new Vox(), r = rng(seed);
  v.set(0, 0, 0, 0xf08a2a);
  for (let k = 0; k < 5; k++) { const dx = Math.round((r() - 0.5) * 3), dz = Math.round((r() - 0.5) * 3); for (let y = 1; y < 4 + r() * 2; y++) v.set(Math.round(dx * y / 4), y, Math.round(dz * y / 4), y > 3 ? 0x7cd060 : 0x46a03e); }
  return v;
}
export function radish(seed) {
  const v = new Vox(), r = rng(seed);
  v.box(-1, 0, -1, 0, 1, 0, 0xeeeadc);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r(); for (let i = 1; i < 5; i++) v.set(Math.round(Math.cos(a) * i * 0.9), 1 + Math.round(Math.sin(i / 4 * Math.PI) * 2), Math.round(Math.sin(a) * i * 0.9), i > 2 ? 0x5aa850 : 0x3f8a3a); }
  return v;
}

// ---------------------------------------------------------------- stone
export function rock(seed, rr = 5) {
  const v = new Vox(), r = rng(seed);
  v.ball(0, rr * 0.55, 0, rr * (1 + r() * 0.3), rr * 0.7, rr, (x, y, z) => pick(BASALT, 0.25 + (y / rr) * 0.4 + (hash(x, y, z) - 0.5) * 0.6), (x, y, z) => hash(x, y, z, seed) > 0.05);
  return v;
}

export function harubang() {
  // 돌하르방: hat, bulging eyes, broad nose, hands on the belly (1/16 m voxels)
  const v = new Vox();
  const st = (x, y, z) => pick(BASALT, 0.35 + (hash(x, y, z) - 0.5) * 0.7 + y / 80);
  v.ball(0, 9, 0, 6, 9, 5, st);                 // body
  v.ball(0, 21, 0, 5.5, 6, 5, st);              // head
  v.ball(0, 27, 0, 5, 3, 4.6, st);              // hat crown
  v.box(-6, 25, -5, 5, 25, 4, st);              // hat brim
  for (const s of [-1, 1]) { v.box(s > 0 ? 1 : -3, 21, -5, s > 0 ? 2 : -2, 22, -5, 0x1c1e23); v.set(s > 0 ? 1 : -2, 22, -6, 0x828a96); } // eyes
  v.box(-1, 18, -6, 0, 20, -5, 0x535965);       // nose
  v.box(-2, 16, -5, 1, 16, -5, 0x1c1e23);       // mouth
  v.box(-5, 10, -5, 4, 11, -5, 0x2e3138);       // forearms across the belly
  v.box(-6, 0, -4, 5, 1, 3, 0x3a3e46);          // plinth
  return v;
}

export function bangsatap() {
  const v = new Vox();
  for (let y = 0; y < 18; y++) { const rr = 7 - y * 0.32; v.ball(0, y + 0.5, 0, rr, 0.6, rr, (x, Y, z) => pick(BASALT, 0.2 + hash(x, Y, z) * 0.7), (x, Y, z) => hash(x >> 1, Y, z >> 1, 3) > 0.08); }
  v.box(-1, 18, -1, 1, 19, 0, 0x464b55); v.set(2, 19, 0, 0x464b55); // the "bird" stone on top
  return v;
}

export function jar(seed, big = true) {
  const v = new Vox(), R = big ? 4.2 : 3;
  const CL = [0x4a2418, 0x6e3622, 0x8e4a2e, 0xa65e3a];
  v.ball(0, R, 0, R, R, R, (x, y, z) => pick(CL, 0.3 + (y / (2 * R)) * 0.5 + (x < 0 ? 0.15 : 0)));
  v.box(-1, Math.round(R * 2) - 1, -1, 1, Math.round(R * 2), 1, CL[1]);
  v.set(-2, Math.round(R * 1.3), -Math.round(R) , 0xd8a080);
  return v;
}

export function tewak() {
  const v = new Vox(), OR = [0xa83c10, 0xd85a1a, 0xf27c2c, 0xffa95c];
  v.ball(0, 4, 0, 4, 3.6, 4, (x, y, z) => (x % 3 === 0 || y % 3 === 0) ? 0x3a2a20 : pick(OR, 0.3 + y / 10));
  for (let y = 0; y < 3; y++) v.box(-2 + y, -3 + y, -2 + y, 1 - y, -3 + y, 1 - y, 0x2f6a5a);
  return v;
}

// ---------------------------------------------------------------- dry-stone walls (global grid, 1/8 m)
// stones are little rounded lumps stacked in courses with real gaps between them
export function addWallTile(V, tx, tz, opts = {}) {
  const base = opts.base ?? 0, courses = opts.courses ?? 3;
  const x0 = tx * 8, z0 = tz * 8;
  for (let c = 0; c < courses; c++) {
    let x = x0 - ((c % 2) ? 2 : 0) - Math.floor(hash(tx, tz, c) * 2);
    while (x < x0 + 8) {
      const w = 3 + Math.floor(hash(x, c, tz * 3 + 1) * 3), h = 2.3 + hash(x, c, 9) * 0.6;
      const cy = base + c * 2.5 + 1.3, cx = x + w / 2, cz = z0 + 4 + (hash(x, tz, c) - 0.5) * 0.6;
      const tone = 0.25 + hash(Math.floor(cx), c, tz * 7 + tx) * 0.55; // one shade per stone keeps it calm
      V.ball(cx, cy, cz, w / 2 + 0.35, h / 2 + 0.2, 1.95, (X, Y) => pick(WALLST, tone + (Y > cy + 0.4 ? 0.2 : 0)), (X) => X >= x0 && X < x0 + 8);
      x += w;
    }
  }
}

// ---------------------------------------------------------------- 초가 (house), 1/8 m
// returns { vox (walls+roof), paper (glowing panels) } in house-local voxel coordinates,
// front facing +z, centred on x/z
export function choga(w = 5, d = 3, seed = 1, k = 2) {
  const V = new Vox(), P = new Vox();
  const W = w * 8 * k, D = d * 8 * k, hx = W / 2, hz = D / 2, wallH = 10 * k;
  // basalt walls with mud mortar
  const stone = (x, y, z) => { const sy = Math.floor(y / (3 * k)), sx = Math.floor((x + (sy % 2) * 3 * k) / (5 * k)); return ((y % (3 * k)) === 0 || ((x + (sy % 2) * 3 * k) % (5 * k)) === 0) ? 0x3a3632 : pick(WALLST, 0.3 + hash(sx, sy, 7 + seed) * 0.5); };
  V.box(-hx + k, 0, -hz + k, hx - 2 * k, wallH - 1, hz - 2 * k, stone);
  // hollow it out (only shells are meshed anyway)
  // wooden front (상방) between stone corners: planks, posts and 창호지 doors
  const fz = hz - 2 * k + 1, fx0 = -hx + 9 * k, fx1 = hx - 10 * k, bay = 7 * k;
  for (let x = fx0; x <= fx1; x++) for (let y = 0; y < wallH; y++) {
    V.del(x, y, fz); V.del(x, y, fz - 1);
    const post = (x - fx0) % bay < 2;
    V.set(x, y, fz - 1, post ? 0x4a2e1c : ((y % (3 * k)) === 0 ? 0x5e3a24 : 0x7a4c30));
    const inDoor = !post && y >= 2 && y <= wallH - 3;
    if (inDoor) { if (y === Math.round(wallH / 2) || (x - fx0) % bay === Math.round(bay / 2)) V.set(x, y, fz, 0x6a4228); else P.set(x, y, fz, 0xf6eedc); }
  }
  // porch (툇마루) and step stone
  V.box(fx0 - k, 0, hz - k, fx1 + k, 2 * k, hz + 3 * k, (x, y, z) => (x % (3 * k) === 0 ? 0x5e3a24 : (y === 2 * k ? 0x9a6a42 : 0x8a5a36)));
  V.box(-3 * k, 0, hz + 4 * k, 2 * k, k, hz + 6 * k, 0x5d6470);
  // roof: a stepped thatch loaf, overhanging; rope lattice stands proud of the straw
  const ax = hx + 4 * k, az = hz + 4 * k, top = 9 * k, ropeGap = 7 * k;
  for (let x = -ax; x < ax; x++) for (let z = -az; z < az; z++) {
    const sx = Math.abs((x + 0.5) / ax), sz = Math.abs((z + 0.5) / az);
    const s = Math.pow(Math.pow(sx, 5) + Math.pow(sz, 5), 1 / 5);
    if (s >= 1) continue;
    const h = Math.round(top * Math.pow(1 - Math.pow(s, 2.2), 0.55));
    const rope = (((x + 640) % ropeGap) === 0) || (((z + 640) % ropeGap) === 0);
    const low = Math.max(0, h - 2 * k);
    for (let y = low; y <= h; y++) {
      const shade = 0.3 + (h / top) * 0.45 + (vn3(x / (3 * k), y / (2 * k), z / (3 * k), seed) - 0.5) * 0.35 - (s > 0.9 ? 0.2 : 0);
      V.set(x, wallH + y, z, pick(STRAW, shade));
    }
    if (rope) V.set(x, wallH + h + 1, z, 0x7a5630);
    if (s > 0.9) for (let y = 1; y <= k; y++) V.set(x, wallH - y, z, pick(STRAW, 0.15 + (vn3(x / 3, 0, z / 3, 4)) * 0.3));
  }
  return { V, P };
}

// ---------------------------------------------------------------- props (1/8 m)
export function jeongnangPost() { const v = new Vox(); v.box(-1, 0, -1, 1, 7, 1, (x, y, z) => pick(BASALT, 0.3 + hash(x, y, z) * 0.6)); for (const y of [2, 4, 6]) v.del(0, y, -1); return v; }
export function pole() { const v = new Vox(); v.box(-9, 0, 0, 9, 0, 0, (x) => (x % 4 === 0 ? 0x6a4a2e : 0x8a6644)); return v; }
export function signVox() {
  const v = new Vox();
  v.box(0, 0, 0, 0, 6, 0, 0x6a4228); // a wider board so the words read from where the camera stands
  v.box(-6, 6, 0, 6, 11, 0, (x, y) => (y === 11 || y === 6 || Math.abs(x) === 6) ? 0x4a2e1c : 0xa8744a);
  return v;
}
export function dodaebul() {
  const v = new Vox(), L = new Vox();
  for (let y = 0; y < 18; y++) { const rr = 6 - y * 0.18; v.ball(0, y + 0.5, 0, rr, 0.55, rr, (x, Y, z) => pick(BASALT, 0.25 + hash(x >> 1, Y, z >> 1) * 0.6 - ((Y % 3) === 0 ? 0.2 : 0))); }
  v.box(-4, 18, -4, 4, 18, 4, 0x3a3e46);
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) v.box(x, 19, z, x, 22, z, 0x2e3138);
  v.box(-4, 23, -4, 4, 23, 4, 0x2e3138); v.box(-2, 24, -2, 2, 24, 2, 0x2e3138);
  L.box(-2, 19, -2, 2, 22, 2, 0xfff0c8);
  return { v, L };
}
export function teu() {
  const v = new Vox();
  for (let k = 0; k < 7; k++) v.box(k * 2 - 7, 0, -12, k * 2 - 6, 1, 12, (x, y, z) => (z % 5 === 0 ? 0x5a4630 : (y ? 0x9a7a54 : 0x7a6046)));
  for (const z of [-8, 0, 8]) v.box(-8, 2, z, 7, 2, z, 0x4a3a28);
  return v;
}

// ---------------------------------------------------------------- characters (1/16 m), separate parts
// One body for everyone. look = { skin, hair, top, bottom, shoe, accent, head, acc:[] }
export function characterParts(look) {
  const C = (h) => h, dark = (h, k = 0.75) => { const c = new THREE.Color(h).multiplyScalar(k); return c.getHex(); };
  const parts = {};
  // head: 10 wide, 9 tall, 9 deep; face on -z? No: characters face +z (toward the camera)
  const head = new Vox();
  head.box(-5, 0, -4, 4, 8, 4, look.skin);
  // hair / headgear
  const hairC = look.head === 'hood' ? (look.hood ?? look.top) : look.head === 'scarf' ? 0xf4f0e6 : look.hair;
  if (look.head !== 'bald') {
    head.box(-5, 6, -4, 4, 9, 4, hairC);             // crown
    head.box(-5, 0, -4, 4, 8, -3, hairC);             // back
    head.box(-6, 1, -4, -5, 8, 3, hairC); head.box(4, 1, -4, 5, 8, 3, hairC); // sides
    if (look.head === 'hair' && look.long) { // longer hair: down past the neck at the back, side locks, a tied tail
      head.box(-5, -3, -5, 4, 8, -4, hairC); head.box(-6, -1, -4, -5, 8, 2, hairC); head.box(4, -1, -4, 5, 8, 2, hairC);
      head.box(-1, -6, -6, 0, -2, -6, hairC); head.set(-1, -1, -6, 0xd8303a); head.set(0, -1, -6, 0xd8303a); // 댕기 ribbon
    }
    if (look.head === 'hair') { head.box(-5, 6, 4, 4, 7, 5, hairC); head.set(-3, 5, 5, hairC); head.set(1, 5, 5, hairC); head.set(2, 10, 0, hairC); head.set(3, 11, 1, hairC); }
    if (look.head === 'hood') { head.box(-5, 0, 4, -4, 8, 5, hairC); head.box(3, 0, 4, 4, 8, 5, hairC); head.box(-5, 7, 4, 4, 8, 5, hairC); head.box(-3, 7, 6, -1, 8, 6, 0x9fd6e6); head.box(1, 7, 6, 3, 8, 6, 0x9fd6e6); head.box(-3, 8, 6, 3, 8, 6, 0x2a2a2e); }
    if (look.head === 'cap') { const cc = look.cap ?? look.accent; head.box(-6, 6, -5, 5, 7, 5, cc); head.box(-5, 8, -4, 4, 10, 4, cc); }
    if (look.head === 'gyulcap') { // 감귤 모자: an orange knit cap with a leaf and stem on top
      head.box(-6, 6, -5, 5, 7, 5, 0xe8781a); head.box(-5, 8, -4, 4, 10, 4, 0xf28a1a); head.box(-4, 11, -3, 3, 11, 3, 0xf6a040);
      head.set(0, 12, 0, 0x5a3a22); head.box(1, 12, 0, 3, 12, 1, 0x3f8a3a); head.set(4, 13, 1, 0x56a84a);
      for (let x = -6; x <= 5; x += 2) head.set(x, 6, 5, 0xf6a040);
    }
    if (look.head === 'smoke') { // 검은 숨 머리: smoke flickering up into ragged spikes with violet tips
      for (let x = -5; x <= 4; x++) for (let z = -4; z <= 4; z++) {
        const h = 1 + Math.floor(Math.abs(Math.sin(x * 2.1 + z * 1.3)) * 3.2 + (z < 0 ? 1 : 0));
        for (let y = 10; y < 10 + h; y++) head.set(x, y, z, y === 10 + h - 1 && h > 2 ? 0x6a2e8a : 0x120c18);
      }
      head.box(-5, 6, 4, 4, 7, 5, 0x120c18); head.set(-4, 5, 5, 0x120c18); head.set(3, 5, 5, 0x120c18); head.set(0, 5, 5, 0x120c18);
      for (let y = 1; y < 8; y += 2) { head.set(-6, y, -2 + (y % 3), 0x3a1e4a); head.set(5, y, 1 - (y % 3), 0x3a1e4a); } // cracks on the temples
    }
    if (look.head === 'braid') { // 댕기머리: parted fringe, hair gathered back into one long braid tied with a red 댕기
      head.box(-5, 6, 4, -1, 7, 5, hairC); head.box(1, 6, 4, 4, 7, 5, hairC); head.set(-5, 5, 5, hairC); head.set(4, 5, 5, hairC);
      head.set(0, 9, 0, look.parting ?? 0x6a4a3a); head.set(0, 9, 1, look.parting ?? 0x6a4a3a);
      for (let y = 4; y >= -7; y--) { const sh = (y & 1) ? hairC : new THREE.Color(hairC).multiplyScalar(0.7).getHex(); head.box(-1, y, -5, 0, y, -5, sh); }
      head.box(-1, -8, -5, 0, -8, -5, look.daenggi ?? 0xc8283a); head.box(-2, -9, -5, 1, -10, -5, look.daenggi ?? 0xc8283a);
    }
    if (look.head === 'bun') { // 쪽진 머리: hair swept back from a centre part into a low bun, a pink flower pin
      head.box(-5, 6, 4, -1, 7, 5, hairC); head.box(0, 6, 4, 4, 7, 5, hairC); head.set(0, 9, 1, 0x7a5a4a); head.set(0, 9, 2, 0x7a5a4a);
      head.ball(-0.5, 2.5, -6.2, 2.8, 2.6, 2.2, (x, y, z) => ((x + y) % 3 === 0 ? new THREE.Color(hairC).multiplyScalar(0.75).getHex() : hairC));
      head.box(2, 4, -7, 3, 5, -6, 0xf0a8b8); head.set(2, 6, -6, 0xf8d0d8); head.set(3, 3, -6, 0xf8d0d8); head.set(1, 4, -7, 0xd87890); head.set(3, 5, -5, 0x6a9a5a); // 꽃핀
    }
    if (look.head === 'gat') { // 갓: black horsehair hat — tall crown, wide see-through brim (light/dark rings), amber 갓끈 beads
      head.box(-5, 6, 4, 4, 7, 5, hairC);
      for (let x = -12; x <= 11; x++) for (let z = -12; z <= 11; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 11.6 && d > 3.2) head.set(x, 9, z, Math.floor(d) % 3 === 0 ? (look.gatColor ? dark(look.gatColor, 1.25) : 0x3a3e48) : (look.gatColor ?? 0x1c1e24)); }
      for (let y = 10; y <= 16; y++) for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 3.9 - (y - 10) * 0.06 && (d > 2.9 || y === 16)) head.set(x, y, z, y === 10 ? 0x0e0e12 : (x + z + y) % 4 === 0 ? (look.gatColor ? dark(look.gatColor, 1.2) : 0x2c2f36) : (look.gatColor ?? 0x16171c)); }
    }
    if (look.head === 'samo' || look.head === 'iksun') { // 사모 (official) · 익선관 (royal): black cap, two wings at the back
      head.box(-5, 6, 4, 4, 7, 5, hairC);
      for (let y = 7; y <= 12; y++) for (let x = -5; x <= 4; x++) for (let z = -5; z <= 4; z++) { const d = Math.hypot(x + 0.5, (z + 0.5) * 1.05); if (d < 5.6 - Math.max(0, y - 10) * 0.9) head.set(x, y, z, y === 7 ? 0x2a2a30 : 0x121216); }
      head.box(-3, 12, -4, 2, 14, -1, 0x121216); // raised back
      const wing = look.head === 'iksun' ? [[-4, 14], [3, 14]] : [[-10, 11], [9, 11]];
      for (const [wx, wy] of wing) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        if (look.head === 'iksun') head.set(wx + (wx < 0 ? -j : j), wy + i, -4, 0x1a1a20);
        else head.set(wx + (wx < 0 ? -i : i) * 0.4 + (wx < 0 ? 4 : -4), wy + j - 1, -4, 0x1a1a20);
      }
      if (look.head === 'iksun') head.box(-5, 7, 4, 4, 7, 5, 0xd8a040); // gold band
    }
    if (look.head === 'jeonmo') { // 전모: a woman's wide painted outdoor hat over braided hair
      head.box(-5, 6, 4, 4, 7, 5, hairC); for (let y = 4; y >= -7; y--) head.box(-1, y, -5, 0, y, -5, (y & 1) ? hairC : new THREE.Color(hairC).multiplyScalar(0.7).getHex()); head.box(-2, -8, -5, 1, -9, -5, 0xc8283a);
      const seg = [0xc8283a, 0x2a5aa8, 0xf2c33a, 0x3a9a5a, 0xf4f0e6];
      for (let x = -11; x <= 10; x++) for (let z = -11; z <= 10; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 10.8 && d > 2.5) { const a = Math.floor(((Math.atan2(z + 0.5, x + 0.5) + Math.PI) / (Math.PI * 2)) * 10); head.set(x, 9 + (d < 6 ? 1 : 0), z, d > 9.8 ? 0x5a3a22 : seg[a % 5]); } }
      head.box(-2, 11, -2, 1, 12, 1, 0x5a3a22);
    }
    if (look.head === 'paraengi') { // 패랭이: a commoner's split-bamboo hat
      head.box(-5, 6, 4, 4, 7, 5, hairC);
      for (let x = -9; x <= 8; x++) for (let z = -9; z <= 8; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 8.8) head.set(x, 9, z, (x + z) % 3 === 0 ? 0xb89a5a : 0xd4b872); }
      for (let y = 10; y <= 13; y++) for (let x = -5; x <= 4; x++) for (let z = -5; z <= 4; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 4.8 - (y - 10) * 0.25 && d > 3.4 - (y - 10) * 0.25) head.set(x, y, z, y === 10 ? 0x3a2a20 : (x + y) % 2 ? 0xc4a862 : 0xd8be7a); }
      head.box(-1, 13, -1, 0, 13, 0, 0xc4a862);
    }
    if (look.head === 'mulsugeon') { // 물수건: the white cloth a haenyeo ties over her hair
      head.box(-6, 6, -5, 5, 9, 5, 0xeeeae0); head.box(-6, 1, -5, -5, 8, 3, 0xeeeae0); head.box(4, 1, -5, 5, 8, 3, 0xeeeae0);
      head.box(-5, 0, -5, 4, 8, -5, 0xeeeae0); head.box(-1, 4, -7, 0, 6, -6, 0xe0dccf); head.box(-2, 2, -7, -1, 3, -7, 0xe0dccf); head.box(0, 2, -7, 1, 3, -7, 0xe0dccf);
      head.box(-5, 6, 5, 4, 6, 6, 0xe0dccf);
    }
    if (look.head === 'scarf') { head.box(-5, 6, 4, 4, 7, 5, hairC); head.box(-1, 3, -6, 0, 5, -5, 0xe6dfd0); }
  }
  // face (z = 5 plane in front of the skin)
  const eye = look.glowEyes ?? 0x1c1418;
  const monster = look.glowEyes !== undefined;
  for (const s of [-3, 1]) { head.box(s, 2, 5, s + 1, 4, 5, eye); if (!monster) head.set(s + 1, 4, 5, 0xc8d2dc); } // soft catch-light (pure white blooms into a glow)
  if (!monster) {
    head.set(-1, 2, 5, new THREE.Color(look.skin).multiplyScalar(0.86).getHex()); // nose shade
    if (look.lashes) { head.set(-4, 4, 5, 0x1c1418); head.set(3, 4, 5, 0x1c1418); }
    head.set(-5, 1, 5, 0xe89a86); head.set(-4, 1, 5, 0xe89a86); head.set(3, 1, 5, 0xe89a86); head.set(4, 1, 5, 0xe89a86);
    head.set(-1, 0, 5, 0x8a3a36); head.set(0, 0, 5, 0x8a3a36);
    if (look.brows !== false) { head.set(-3, 5, 5, look.hair ?? 0x2a2020); head.set(-2, 5, 5, look.hair ?? 0x2a2020); head.set(1, 5, 5, look.hair ?? 0x2a2020); head.set(2, 5, 5, look.hair ?? 0x2a2020); }
  } else { for (let x = -3; x <= 2; x++) head.set(x, x % 2 ? 0 : 1, 5, 0x0a060c); } // a jagged dark mouth
  parts.head = head;
  // body
  const body = new Vox();
  const pc = look.pc ?? look.accent, pat = look.pat;
  body.box(-4, 0, -2, 3, 6, 2, (x, y, z) => {
    if (pat === 'stripe' && (y === 3)) return pc;                                           // 고무옷 stripe
    if (pat === 'wave' && y === Math.round(2.5 + Math.sin((x + z) * 1.3) * 1.2)) return pc;  // 물결
    if (pat === 'flower' && ((x * 3 + y * 5 + z * 7) % 9 === 0)) return y % 2 ? pc : 0x2f6b3c;  // 동백 무늬
    if (pat === 'crack' && (z === 2 || z === -2) && Math.abs(x + 0.5 - Math.sin(y * 1.9) * 2) < 0.6) return pc;    // 검은 숨 갈라진 틈
    return look.top;
  });
  body.box(-4, 0, -2, 3, 0, 2, dark(look.top, 0.8));
  body.box(-3, 6, -2, 2, 6, 2, look.collar ?? look.accent ?? look.top); // collar / scarf
  if (look.jeogori) { // 저고리: crossed front with a white 동정 line, a long 고름 bow, a waist band
    for (let y = 2; y <= 6; y++) body.set(Math.round(1.5 - (6 - y) * 0.9), y, 2, 0xf4f0e6);
    body.box(-3, 6, 2, 2, 6, 2, 0xf4f0e6);
    body.box(-2, 3, 3, -1, 3, 3, look.gorum ?? 0xc8283a); body.box(-2, 0, 3, -2, 2, 3, look.gorum ?? 0xc8283a); body.box(-1, -1, 3, -1, 2, 3, dark(look.gorum ?? 0xc8283a, 0.8));
    body.box(-4, 0, -2, 3, 0, 2, look.band ?? dark(look.top, 0.75));
    if (look.highWaist) { body.box(-4, 0, -2, 3, 2, 2, look.bottom); body.box(-3, 3, 2, -1, 3, 2, look.top); } // 치마 starts just under a short 저고리
    if (look.norigae) { body.set(-2, 2, 4, 0xd8a040); body.set(-2, 1, 4, 0xd8a040); for (let y = -4; y <= 0; y++) { body.set(-3, y, 4, 0xe0b860); body.set(-2, y, 4, 0xc89a3a); } } // 노리개 tassel
  }
  if (look.dopo) { // 도포 / 두루마기: long open overcoat over a white inner robe, patterned sash with tassels
    body.box(-1, 0, 2, 0, 6, 2, 0xf0ece4); body.box(-3, 6, -2, 2, 6, 2, 0xf0ece4); // inner robe at the opening, white collar
    for (let y = 2; y <= 6; y++) { body.set(Math.round(1.5 - (6 - y) * 0.9), y, 3, 0xf0ece4); }
    body.box(-4, 1, -2, 3, 2, 2, (x, y, z) => ((x + y + z) % 3 === 0 ? 0xc8ccd8 : look.sash ?? 0x2a3a6a)); // 세조대 / sash
    body.box(1, -5, 3, 1, 0, 3, (x, y) => (y < -3 ? 0xd8a040 : look.sash ?? 0x2a3a6a)); body.box(-2, -4, 3, -2, 0, 3, (x, y) => (y < -2 ? 0xd8a040 : look.sash ?? 0x2a3a6a)); // tassels
  }
  if (look.hyungbae) { body.box(-3, 2, 3, 0, 5, 3, look.hyungbae); body.set(-2, 4, 3, 0xf4f0e6); body.set(-1, 3, 3, 0xf4f0e6); body.set(-2, 3, 3, 0xf4f0e6); body.set(-3, 5, 3, 0xd8a040); body.set(0, 2, 3, 0xd8a040); } // 흉배 (crane badge)
  if (look.dragon) { for (let x = -3; x <= 1; x++) for (let y = 2; y <= 5; y++) if (Math.hypot(x + 1, y - 3.5) < 2.3) body.set(x, y, 3, Math.hypot(x + 1, y - 3.5) > 1.6 ? 0xf2c33a : (x + y) % 2 ? 0xd8a040 : 0x8a1a20); body.box(-4, 5, -2, -4, 6, 2, 0xf2c33a); body.box(3, 5, -2, 3, 6, 2, 0xf2c33a); } // 곤룡포 용 무늬 보
  parts.body = body;
  const coat = new Vox();
  if (look.dopo) for (let y = 0; y >= -7; y--) { // the coat's skirts, open at the front so the trousers show
    const hx = 4.8 + (-y) * 0.28, hz = 2.9 + (-y) * 0.25;
    for (let x = -Math.ceil(hx) - 1; x <= Math.ceil(hx); x++) for (let z = -Math.ceil(hz); z <= Math.ceil(hz); z++) {
      const r = ((x + 0.5) / hx) ** 2 + (z / hz) ** 2;
      if (r <= 1 && r > 0.5 && !(z > 0 && Math.abs(x + 0.5) < 1.6 + (-y) * 0.2)) coat.set(x, y, z, y === -7 ? 0xf0ece4 : (x + y) % 5 === 0 ? dark(look.top, 0.88) : look.top);
    }
  }
  parts.coat = coat;
  const arm = new Vox();
  if (look.dopo) { arm.box(-1, -5, -2, 1, 0, 1, look.top); arm.box(-2, -6, -2, 2, -4, 2, look.top); arm.box(-2, -6, -2, 2, -6, 2, 0xf0ece4); arm.box(-1, -7, -1, 1, -7, 1, look.skin); } // wide sleeves
  else { arm.box(-1, -5, -1, 1, 0, 1, look.top); arm.box(-1, -6, -1, 1, -6, 1, look.skin); }
  if (look.cuff) arm.box(-1, -5, -1, 1, -5, 1, look.cuff); // 끝동
  parts.arm = arm;
  const leg = new Vox(); leg.box(-1, -4, -1, 1, 0, 1, look.bottom); leg.box(-1, -5, -1, 1, -5, 2, look.shoe);
  if (look.ties) leg.box(-1, -4, -1, 1, -4, 1, look.ties); // 대님
  if (look.shoe === 0x1a1a1e) { leg.box(-1, -5, 2, 1, -5, 2, 0xf0ece4); leg.set(0, -5, 1, 0xf0ece4); } // 태사혜
  if (look.shoe === 0xc8b07a) { leg.set(-1, -5, 2, 0xa8905a); leg.set(1, -5, 2, 0xa8905a); } // 짚신 weave
  parts.leg = leg;
  const skirt = new Vox();
  if (look.skirt) for (let y = 0; y >= -5; y--) { // 치마: an A-line skirt over the legs
    const hx = (look.fullSkirt ? 5.0 : 4.6) + (-y) * (look.fullSkirt ? 0.42 : 0.32), hz = (look.fullSkirt ? 3.1 : 2.8) + (-y) * (look.fullSkirt ? 0.36 : 0.3);
    for (let x = -Math.ceil(hx) - 1; x <= Math.ceil(hx); x++) for (let z = -Math.ceil(hz); z <= Math.ceil(hz); z++)
      if (((x + 0.5) / hx) ** 2 + (z / hz) ** 2 <= 1 && ((x + 0.5) / hx) ** 2 + (z / hz) ** 2 > 0.45) skirt.set(x, y, z, y === -5 ? dark(look.bottom, 0.8) : (x + 8) % 3 === 0 ? dark(look.bottom, 0.9) : look.bottom);
  }
  parts.skirt = skirt;
  // Jeju decorations
  const acc = new Vox();
  for (const a of look.acc ?? []) {
    if (a === 'tewak') { acc.ball(0, 4, -5, 3.2, 3.2, 3.2, (x, y, z) => ((x + y) % 3 === 0 ? 0x3a2a20 : 0xf27c2c)); }
    if (a === 'bitchang') { acc.box(4, 0, 1, 4, 3, 1, 0xb8bcc4); acc.set(4, 4, 1, 0x5a4030); }
    if (a === 'pack') { acc.box(-3, 1, -5, 2, 6, -3, 0x8a3c2c); acc.box(-3, 5, -5, 2, 6, -5, 0xb05a40); }
    if (a === 'gyul') { acc.box(2, 3, 3, 3, 4, 3, 0xf28a1a); acc.set(3, 5, 3, 0x3f8a3a); }
    if (a === 'hwando') { // 환도: a sword slung at the left hip, dark lacquered scabbard with brass fittings
      for (let i = 0; i < 20; i++) { const x = 5, y = 3 - Math.round(i * 0.55), z = 3 - Math.round(i * 0.55); acc.set(x, y, z, i < 4 ? 0x3a2a1e : i === 4 || i === 12 || i === 19 ? 0xc89a3a : 0x1a1214); }
      acc.set(5, 4, 4, 0xc89a3a); acc.set(5, 5, 5, 0x3a2a1e);
    }
    if (a === 'bomalneck') for (let x = -3; x <= 2; x++) acc.set(x, 6 - (x === -3 || x === 2 ? 1 : 0), 3, x % 2 ? 0x2e2622 : 0x5a4c40);
    if (a === 'pearl') { for (let x = -3; x <= 2; x++) acc.set(x, 6 - Math.abs(x + 0.5) * 0.4, 3, 0xf8f4ff); acc.box(-1, 4, 3, 0, 5, 3, 0xfff8ff); acc.set(-1, 4, 4, 0xe8d0f8); } // 진주
    if (a === 'shell') { acc.box(-2, 2, 3, 1, 4, 3, (x, y) => [0x4aa8b0, 0x8ad8c8, 0xf0b8d8, 0xc8b8e8][(x + y + 8) % 4]); acc.box(-1, 5, 3, 0, 6, 3, 0x5a3a22); } // 전복 껍데기
    if (a === 'malchong') { for (let y = -2; y <= 5; y++) acc.set(-4, y, 3, y % 2 ? 0x1a1a1e : 0x3a3a40); acc.set(-4, -3, 3, 0xd8a040); } // 말총 끈
    if (a === 'horn') { for (let i = 0; i < 6; i++) acc.set(-5 - (i > 3 ? 1 : 0), 2 - i * 0.6, 1 + i * 0.5, i > 3 ? 0xd8d0c0 : 0x1a1414); acc.box(-5, 2, 0, -5, 3, 1, 0x5a3a22); } // 흑우 뿔
    if (a === 'thread') { acc.box(-5, -1, -1, -5, 2, 1, 0xfff4d8); acc.box(-5, -2, -1, -5, -2, 1, 0xc89a3a); acc.box(-5, 3, -1, -5, 3, 1, 0xc89a3a); for (let i = 0; i < 5; i++) acc.set(-6, 1 - i, 2 + (i & 1), 0xfff8e8); } // 실꾸리 (bright: it glows)
    if (a === 'pinwheel') { for (let y = 2; y <= 12; y++) acc.set(2, y, -4, 0x6a4a2a); const C2 = [0xc8283a, 0x2a5aa8, 0xf2c33a, 0x3a9a5a]; for (let i = 0; i < 4; i++) for (let k = 1; k <= 3; k++) { const a2 = i * Math.PI / 2 + k * 0.25; acc.set(2 + Math.round(Math.cos(a2) * k), 12 + Math.round(Math.sin(a2) * k), -5, C2[i]); } } // 바람개비
    if (a === 'bundle') { // 괴나리봇짐: a traveller's cloth bundle on the back, knotted, with a walking stick tied on
      acc.box(-3, 1, -6, 2, 5, -3, (x, y, z) => ((x + y) % 4 === 0 ? 0x6a5a8a : 0x7a6a9a)); acc.box(-1, 6, -5, 0, 7, -4, 0x5a4a7a);
      acc.box(-4, 4, -3, -4, 6, -3, 0x5a4a7a); acc.box(3, 4, -3, 3, 6, -3, 0x5a4a7a);
      for (let i = 0; i < 14; i++) acc.set(3 - Math.round(i * 0.5), -2 + i, -7, 0x8a6a42);
    }
    if (a === 'tatters') { // 해진 검은 망토: back panel with ragged strips hanging below the hem
      const cc = look.cape ?? 0x120c18;
      acc.box(-5, 1, -3, 4, 7, -3, cc); acc.box(-5, 6, -2, -5, 7, 2, cc); acc.box(4, 6, -2, 4, 7, 2, cc);
      for (let x = -5; x <= 4; x++) { const d = 2 + Math.floor(Math.abs(Math.sin(x * 2.3)) * 4); acc.box(x, 1 - d, -3, x, 0, -3, x % 2 ? cc : 0x2a1a3a); }
    }
    if (a === 'geojeok') { // 거적 (straw mat) thrown over the shoulders
      acc.box(-6, -1, -4, 5, 8, -3, (x, y) => (y % 2 ? 0x4a3a22 : 0x3a2c1a)); acc.box(-6, 6, -3, -5, 8, 3, 0x3a2c1a); acc.box(4, 6, -3, 5, 8, 3, 0x3a2c1a);
      for (let x = -6; x <= 5; x += 2) acc.box(x, -3, -4, x, -2, -4, 0x2a2014);
    }
  }
  parts.acc = acc;
  const headAcc = new Vox();
  if (look.head === 'gat') for (const sx of [-5, 4]) for (let i = 0; i < 14; i++) { // 갓끈 strands meeting under the chin, then hanging on the chest
    const t = i / 13, x = Math.round(sx + (-0.5 - sx) * Math.min(1, t * 1.6)), y = Math.round(8 - i * 1.15), z = 5 + Math.round(t * 1.5);
    headAcc.set(x, y, z, i % 2 ? 0xd89a3a : 0x6a4a22);
  }
  for (const a of look.acc ?? []) {
    if (a === 'horns') for (const sgn of [-1, 1]) for (let i = 0; i < 6; i++) headAcc.set(Math.round(sgn * (3.5 + i * 0.7)) - (sgn < 0 ? 1 : 0), 9 + i, Math.round(-i * 0.3), i > 3 ? 0x5a2e7a : 0x1a1024);
    if (a === 'jar') { // a cracked black 항아리 over the whole head
      headAcc.ball(-0.5, 4.5, 0, 6.6, 6.2, 6.2, (x, y, z) => (y > 9.5 ? 0x2a1c18 : Math.abs(Math.sin(x * 1.7 + y * 0.9)) < 0.08 ? 0x8a3aaa : (x + y + z) % 5 === 0 ? 0x2a2026 : 0x18121a));
      headAcc.box(-3, 11, -2, 2, 11, 2, 0x0c080e);
    }
  }
  for (const a of look.acc ?? []) if (a === 'antler') for (const sx of [-1, 1]) { for (let i = 0; i < 5; i++) headAcc.set(sx * (4 + Math.round(i * 0.4)), 10 + i, -1, 0xf4f0e8); headAcc.set(sx * 6, 13, -1, 0xf4f0e8); headAcc.set(sx * 5, 15, -2, 0xfffaf0); } // 백록 흰 뿔
  for (const a of look.acc ?? []) if (a === 'camellia') { headAcc.box(-6, 6, 2, -5, 7, 3, 0xd8203a); headAcc.set(-6, 8, 2, 0xff6a7a); headAcc.set(-7, 6, 3, 0x2f6b3c); }
  parts.headAcc = headAcc;
  const handAcc = new Vox();
  for (const a of look.acc ?? []) if (a === 'fan') { for (let i = 0; i < 6; i++) handAcc.box(-i, -8 - Math.floor(i / 2), 1, -i, -6 + i, 1, (x, y) => (y > -6 + i - 2 ? 0xf4f0e6 : 0x6a4a2a)); handAcc.set(-1, -9, 1, 0xd8a040); }
  for (const a of look.acc ?? []) if (a === 'cloth') { handAcc.box(-1, -9, 0, 1, -7, 3, (x, y, z) => ((y + z) % 2 ? 0xa8602c : 0xc07838)); handAcc.box(-1, -7, 3, 1, -7, 3, 0xf1ece0); }
  for (const a of look.acc ?? []) if (a === 'carrot') { handAcc.box(0, -9, 1, 0, -7, 2, 0xf08a2a); handAcc.set(0, -6, 2, 0x46a03e); handAcc.set(1, -5, 2, 0x7cd060); handAcc.set(-1, -5, 1, 0x46a03e); }
  parts.handAcc = handAcc;
  return parts;
}

export function buildCharacter(look) {
  const S = 1 / 16, P = characterParts(look);
  const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot);
  const mk = (v) => { const m = voxMesh(v, S, [0, 0, 0], { jitter: 0.03 }); return m; };
  const hips = new THREE.Group(); hips.position.y = 6 * S; pivot.add(hips);
  const body = mk(P.body); hips.add(body);
  if (P.skirt.m.size) { const sk = mk(P.skirt); hips.add(sk); }
  if (P.coat.m.size) { const ct = mk(P.coat); hips.add(ct); }
  const acc = mk(P.acc); hips.add(acc);
  const headG = new THREE.Group(); headG.position.y = 7 * S; hips.add(headG);
  headG.add(mk(P.head)); headG.add(mk(P.headAcc));
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 2 * S - S * 0.5 + S * 0.5, 0, 0); g.add(mk(P.leg)); hips.add(g); return g; });
  legs[0].position.x = -2 * S; legs[1].position.x = 2 * S - S;
  const arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s > 0 ? 4.5 * S : -5.5 * S, 6 * S, 0); g.add(mk(P.arm)); hips.add(g); return g; });
  arms[0].add(mk(P.handAcc));
  // the voxel meshes are built from voxel corners; centre the 1-voxel-wide limbs
  for (const g of [...legs, ...arms]) g.children.forEach((m) => { m.position.x = 0; });
  root.userData.rig = { pivot, hips, headG, legs, arms, phase: 0, walk: 0 };
  return root;
}

export function animateVox(rig, dt, t, moving, run, talk = 0) {
  rig.walk += ((moving ? 1 : 0) - rig.walk) * Math.min(1, dt * 12);
  rig.phase += dt * (run ? 16 : 11) * (moving ? 1 : 0);
  const s = Math.sin(rig.phase) * rig.walk, amp = run ? 0.9 : 0.6;
  rig.legs[0].rotation.x = s * amp; rig.legs[1].rotation.x = -s * amp;
  rig.arms[0].rotation.x = -s * amp * 0.9; rig.arms[1].rotation.x = s * amp * 0.9 - talk * (1.2 + 0.3 * Math.sin(t * 6));
  rig.hips.position.y = 6 / 16 + Math.abs(Math.cos(rig.phase)) * 0.04 * rig.walk + Math.sin(t * 2.2) * 0.006 * (1 - rig.walk);
  rig.headG.rotation.z = talk * Math.sin(t * 3) * 0.08;
  rig.headG.rotation.x = talk * Math.sin(t * 5) * 0.05;
  rig.pivot.rotation.x = run ? 0.12 * rig.walk : 0.04 * rig.walk;
}

// ---------------------------------------------------------------- 오름 지대
const SCORIA = [0x5e2a1e, 0x74352a, 0x8a4232, 0x9e5240]; // 송이: red volcanic scoria
const DRYGRASS = [0x8a8a3e, 0x9e9a48, 0xb2a85a, 0xc6b870];
const COIR = [0x7a5a36, 0x8c6a42, 0x9e7a4e];

// the oreum as voxel columns at 1/8 m: a smooth cone (one voxel per step, not stair-blocks),
// the trail cut in as a flat coir-matted shelf with rope-fence posts along its edge
export function hillVox(map, W, H) {
  const V = new Vox();
  const P = map.trailPts;
  const cone = (x, y) => { // tile units, continuous
    const d = Math.hypot(x - 36, y - 20); // OREUM centre
    if (d >= 10) return 0;
    let h = 6 * Math.pow(1 - d / 10, 0.85);
    if (d < 2.6) h -= (2.6 - d) * 0.9;
    return h;
  };
  const nearTrail = (x, y) => { let best = 1e9, bh = 0, bi = 0; for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(P[i].x - x, P[i].y - y); if (d < best) { best = d; bh = P[i].h; bi = i; } } return [best, bh, bi]; };
  const X0 = 25 * 8, X1 = 47 * 8, Z0 = 9 * 8, Z1 = 31 * 8;
  const hmap = new Int16Array((X1 - X0) * (Z1 - Z0));
  const trailMask = new Uint8Array((X1 - X0) * (Z1 - Z0));
  for (let Z = Z0; Z < Z1; Z++) for (let X = X0; X < X1; X++) {
    const x = (X + 0.5) / 8, y = (Z + 0.5) / 8;
    let h = cone(x, y);
    const [d, th] = nearTrail(x, y);
    let onT = 0;
    if (h > 0 && d < 0.55) { h = th; onT = 1; }
    else if (h > 0 && d < 1.5) { const t = (d - 0.55) / 0.95; h = th + (h - th) * t * t * (3 - 2 * t); }
    const i = (Z - Z0) * (X1 - X0) + (X - X0);
    hmap[i] = Math.round(h * 8); trailMask[i] = onT;
  }
  const H8 = (X, Z) => (X < X0 || Z < Z0 || X >= X1 || Z >= Z1) ? 0 : hmap[(Z - Z0) * (X1 - X0) + (X - X0)];
  for (let Z = Z0; Z < Z1; Z++) for (let X = X0; X < X1; X++) {
    const top = H8(X, Z); if (top <= 0) continue;
    const low = Math.max(0, Math.min(H8(X - 1, Z), H8(X + 1, Z), H8(X, Z - 1), H8(X, Z + 1)) - 1);
    const onT = trailMask[(Z - Z0) * (X1 - X0) + (X - X0)];
    for (let y = Math.min(low, top - 1); y < top; y++) {
      const depth = top - 1 - y;
      let c;
      if (depth === 0) c = onT ? ((Z + X) % 4 === 0 ? COIR[0] : pick(COIR, 0.5 + hash(X, y, Z) * 0.5)) : pick(DRYGRASS, 0.2 + hash(X >> 1, y, Z >> 1) * 0.75);
      else if (depth < 3) c = onT ? 0x5a4630 : pick(DRYGRASS, 0.05 + hash(X, y, Z) * 0.25);
      else c = hash(X >> 1, y >> 1, Z >> 1) < 0.25 ? pick(SCORIA, 0.4 + hash(X, y, Z) * 0.5) : (hash(X, y, Z) < 0.5 ? 0x5e4a32 : 0x6e5638);
      V.set(X, y, Z, c);
    }
  }
  // rope-fence posts along the outer edge of the trail
  for (let i = 0; i < P.length; i += 10) {
    const p = P[i], q = P[Math.min(P.length - 1, i + 1)];
    const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1;
    const ox = p.x + (-dy / l) * 0.65, oy = p.y + (dx / l) * 0.65;
    const X = Math.round(ox * 8), Z = Math.round(oy * 8), base = H8(X, Z);
    for (let y = base; y < base + 5; y++) V.set(X, y, Z, 0x6a4a2e);
    V.set(X, base + 5, Z, 0x8a6a44);
  }
  return V;
}

// 억새: silver grass, the plumes lit up silver-gold in winter light
export function eoksae(seed) {
  const v = new Vox(), r = rng(seed);
  for (let k = 0; k < 9; k++) {
    const bx = Math.floor(r() * 6) - 3, bz = Math.floor(r() * 6) - 3, h = 10 + Math.floor(r() * 8), lean = (r() - 0.5) * 0.35;
    for (let y = 0; y < h; y++) v.set(bx + Math.round(lean * y), y, bz, y < h - 5 ? (y < 3 ? 0x7a7a40 : 0xa89c5c) : 0xe2d2ac);
    for (let y = h - 5; y < h; y++) { v.set(bx + Math.round(lean * y) + 1, y, bz, 0xd2c09a); if (r() < 0.5) v.set(bx + Math.round(lean * y), y, bz + 1, 0xeee2c4); }
    // leaves arching out at the base
    for (let i = 0; i < 4; i++) v.set(bx + (k % 2 ? i : -i), Math.round(2 + i * 0.8 - i * i * 0.25), bz + (k % 3 === 0 ? 1 : 0), 0x7a8a42);
  }
  return v;
}

// 제주마: small, sturdy island horse; separate neck/head so it can graze
export function horse(coat = 'chestnut') {
  // 제주마: small, sturdy island horse. Barrel body, slim legs with dark socks, arched neck, long mane and full tail.
  const C = { chestnut: [0x8a4a24, 0x6e3a1c, 0x2a1810, 0xa8643a], black: [0x2a2626, 0x1e1a1a, 0x0c0a0a, 0x3a3434], bay: [0x7a4a2a, 0x5e3820, 0x16100c, 0x96603a], white: [0xf4f2ec, 0xdcd8d0, 0x8a8478, 0xffffff] }[coat] ?? [0x8a4a24, 0x6e3a1c, 0x2a1810, 0xa8643a];
  const body = new Vox(), head = new Vox();
  body.ball(-0.5, 11, -0.5, 3.4, 3.0, 7.6, (x, y, z) => (y < 9 ? C[1] : y > 12 && Math.abs(z) < 5 ? C[3] : C[0])); // barrel with a lighter back
  for (const [x, z] of [[-3, -6], [1, -6], [-3, 4], [1, 4]]) {
    body.box(x, 2, z, x + 1, 9, z + 1, C[1]); body.box(x, 0, z, x + 1, 1, z + 1, C[2]); // slim legs, dark hooves
    body.box(x, 2, z, x + 1, 2, z + 1, C[2]);
  }
  for (let i = 0; i < 9; i++) body.box(-1, 11 - i, -8 - Math.min(i, 3) * 0.6, 0, 12 - i, -7 - Math.min(i, 3) * 0.6, i < 2 ? C[1] : C[2]); // full tail
  body.box(-2, 12, -9, 1, 13, -8, C[2]);
  // neck rises and arches forward; head angles down to a soft muzzle
  for (let i = 0; i < 6; i++) head.box(-2, i, Math.round(i * 0.55), 1, i + 1, Math.round(i * 0.55) + 3, C[0]);
  head.box(-2, 5, 3, 1, 8, 7, C[0]); head.box(-2, 4, 7, 1, 6, 10, C[0]); head.box(-2, 4, 10, 1, 5, 10, C[3]); // muzzle
  head.set(-2, 4, 10, C[2]); head.set(1, 4, 10, C[2]); // nostrils
  for (let i = 0; i < 9; i++) head.box(-1, i - 1, Math.round(i * 0.55) - 1, 0, i, Math.round(i * 0.55) - 1, C[2]); // long mane
  head.box(-1, 8, 3, 0, 9, 5, C[2]); // forelock
  head.set(-3, 7, 7, 0x0c0a08); head.set(2, 7, 7, 0x0c0a08); head.set(-3, 7, 8, 0x3a2a20); head.set(2, 7, 8, 0x3a2a20); // eyes
  head.box(-2, 9, 4, -2, 10, 4, C[1]); head.box(1, 9, 4, 1, 10, 4, C[1]); // ears
  return { body, head };
}

export function sintree() {
  // 신목 of the 본향당: the old tree hung with 물색 (coloured cloth offerings) and a 금줄
  const v = poknang();
  const cols = [0xf4f0e6, 0xd8203a, 0x2a5aa8, 0xf2c33a, 0x3a9a5a];
  let k = 0;
  for (const [key] of [...v.m]) {
    const [x, y, z] = key.split(',').map(Number);
    if (y > 32 && y < 52 && !v.has(x, y - 1, z) && hash(x, y, z, 31) < 0.03) {
      const c = cols[k++ % cols.length], len = 6 + Math.floor(hash(x, z, 2) * 8);
      for (let i = 1; i <= len; i++) v.set(x, y - i, z, c);
    }
  }
  for (let a = 0; a < Math.PI * 2; a += 0.1) { const x = Math.round(Math.cos(a) * 8), z = Math.round(Math.sin(a) * 8); v.set(x, 12, z, 0xc8a860); if (Math.round(a * 10) % 3 === 0) { v.set(x, 11, z, 0xffffff); v.set(x, 10, z, 0xffffff); } }
  return v;
}
export function altar() {
  const v = new Vox();
  v.box(-6, 0, -3, 5, 2, 2, (x, y, z) => pick(BASALT, 0.4 + hash(x, y, z) * 0.5));
  v.box(-4, 3, -1, -3, 3, 0, 0xf28a1a); v.box(-2, 3, -1, -1, 3, 0, 0xf28a1a); // 감귤
  v.box(1, 3, -1, 3, 3, 0, 0xf4f0e6);                                     // 떡
  v.set(4, 3, 0, 0xd8203a); v.set(4, 4, 0, 0xf4f0e6);                      // a camellia and a candle
  return v;
}
export function cairn() {
  const v = new Vox();
  for (let y = 0; y < 6; y++) { const rr = 3 - y * 0.45; v.ball((y % 2) * 0.5, y + 0.5, 0, rr, 0.6, rr * 0.9, (x, Y, z) => pick(BASALT, 0.3 + hash(x, Y, z) * 0.6)); }
  return v;
}

// 갈옷 빨랫줄: two posts, a rope, persimmon-dyed cloth drying in the sun (옷집 yard)
export function clothesline() {
  const v = new Vox();
  for (const x of [0, 40]) { v.box(x, 0, 0, x + 1, 20, 1, 0x6a4a2e); v.box(x - 1, 20, 0, x + 2, 20, 1, 0x5a3a22); }
  for (let x = 1; x < 40; x++) v.set(x, 19 - Math.round(Math.sin((x / 40) * Math.PI) * 2), 0, 0xd8ccb0);
  const cloth = (x0, w, h, c1, c2) => {
    for (let x = x0; x < x0 + w; x++) {
      const top = 18 - Math.round(Math.sin((x / 40) * Math.PI) * 2);
      for (let y = top - h; y <= top; y++) v.set(x, y, 0, (x + y) % 5 === 0 ? c2 : c1);
    }
  };
  cloth(3, 8, 9, 0xb06a32, 0x9a5a2a);    // 갈옷 적삼
  cloth(13, 6, 11, 0xa05a28, 0x8c4e22);  // 갈옷 바지
  cloth(21, 7, 7, 0xf1ece0, 0xe0d8c8);   // 무명
  cloth(30, 6, 8, 0xc87a3a, 0xb06a32);   // 감물 천
  return v;
}

// 옷방 간판: a post with a tiny 적삼 (jacket) shape cut from 갈옷 cloth hanging off an arm (1/16 m)
export function shopSign() {
  const v = new Vox();
  v.box(0, 0, 0, 1, 26, 1, 0x6a4228);
  v.box(-12, 25, 0, 1, 26, 1, 0x5a3a22);
  // jacket silhouette: sleeves out, body down
  const C = (x, y) => ((x + y) % 4 === 0 ? 0x9a5a2a : 0xb06a32);
  v.box(-11, 21, 0, -3, 23, 0, C);       // shoulders + sleeves
  v.box(-9, 13, 0, -5, 20, 0, C);        // body
  v.box(-7, 14, 0, -7, 20, 0, 0x7a4720); // front seam
  v.set(-7, 22, 0, 0xf1ece0); v.set(-8, 22, 0, 0xf1ece0); v.set(-6, 22, 0, 0xf1ece0); // collar
  for (const x of [-10, -4]) v.box(x, 23, 0, x, 24, 0, 0xd8ccb0); // ties to the arm
  return v;
}

// 제주 흑우: a stocky black cow — heavy body, short legs, pale horns
export function cow() {
  const body = new Vox(), head = new Vox();
  const K = [0x1e1a1c, 0x2c2628, 0x121012];
  body.ball(-0.5, 9.5, -0.5, 4.2, 3.6, 7.8, (x, y, z) => (y < 7 ? K[2] : (x + z + y) % 7 === 0 ? K[1] : K[0]));
  for (const [x, z] of [[-4, -6], [2, -6], [-4, 4], [2, 4]]) { body.box(x, 0, z, x + 1, 6, z + 1, K[0]); body.box(x, 0, z, x + 1, 0, z + 1, 0x4a3a30); }
  for (let i = 0; i < 7; i++) body.set(-1, 10 - i, -8 - (i > 1 ? 1 : 0), i > 5 ? 0x3a3032 : K[2]); // tail
  head.box(-3, -1, 0, 2, 4, 5, K[0]); head.box(-2, -1, 5, 1, 2, 6, 0x5a4a48); head.set(-2, 0, 6, 0x1a1414); head.set(1, 0, 6, 0x1a1414);
  head.set(-4, 3, 2, 0x0c0a0a); head.set(3, 3, 2, 0x0c0a0a);
  for (const sx of [-1, 1]) { head.set(sx < 0 ? -4 : 3, 5, 1, 0xd8d0c0); head.set(sx < 0 ? -5 : 4, 6, 1, 0xe8e0d0); head.set(sx < 0 ? -5 : 4, 7, 2, 0xf4ecdc); } // horns
  head.box(-4, 3, 0, -4, 3, 1, K[1]); head.box(3, 3, 0, 3, 3, 1, K[1]); // ears
  return { body, head };
}
