// Pixel art for 숨비, drawn in code at 16 px per tile.
// Organic shapes (canopies, rocks, jars) are painted by a small "blob shader": a mask is
// shaded from a top-left light into a few palette steps and given a dark outline, which is
// how pixel artists hand-shade round forms. Characters are hand-placed pixels.

export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function hash(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a tiny RGBA image buffer
export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const i = (y * this.w + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2]] : null; }
  alpha(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[(y * this.w + x) * 4 + 3]; }
  toCanvas() { const c = canvas(this.w, this.h); c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
  blit(src, ox, oy) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = (y * src.w + x) * 4; if (src.d[i + 3]) this.set(ox + x, oy + y, [src.d[i], src.d[i + 1], src.d[i + 2]], src.d[i + 3]); } }
}

// ---- blob shader: mask -> shaded pixel form with outline ----
// pal: array of colours dark..light; outline: colour for the 1px rim
export function shadeBlob(img, mask, pal, outline, opts = {}) {
  const { w, h } = img;
  const L = opts.light ?? [-0.55, -0.75, 0.6];
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dist[y * w + x] = mask(x, y) ? 1e3 : 0;
  // chamfer distance to the edge (two passes)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!dist[i]) continue; let m = dist[i]; if (x > 0) m = Math.min(m, dist[i - 1] + 1); if (y > 0) m = Math.min(m, dist[i - w] + 1); if (x > 0 && y > 0) m = Math.min(m, dist[i - w - 1] + 1.4); if (x < w - 1 && y > 0) m = Math.min(m, dist[i - w + 1] + 1.4); dist[i] = m; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!dist[i]) continue; let m = dist[i]; if (x < w - 1) m = Math.min(m, dist[i + 1] + 1); if (y < h - 1) m = Math.min(m, dist[i + w] + 1); if (x < w - 1 && y < h - 1) m = Math.min(m, dist[i + w + 1] + 1.4); if (x > 0 && y < h - 1) m = Math.min(m, dist[i + w - 1] + 1.4); dist[i] = m; }
  const R = opts.round ?? 5; // how quickly the surface rounds over
  const H = (x, y) => { const v = (x < 0 || y < 0 || x >= w || y >= h) ? 0 : dist[y * w + x]; return Math.sqrt(Math.min(v, R) / R); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!dist[i]) continue;
    const edge = dist[i] <= 1;
    if (edge && outline) { img.set(x, y, outline); continue; }
    const nx = H(x - 1, y) - H(x + 1, y), ny = H(x, y - 1) - H(x, y + 1);
    const nz = 0.6;
    const len = Math.hypot(nx, ny, nz);
    let l = (nx * L[0] * -1 + ny * L[1] * -1 + nz * L[2]) / len;
    if (opts.bands) l += opts.bands(x, y);
    l += (hash(x, y, opts.seed ?? 1) - 0.5) * (opts.noise ?? 0.15);
    const k = Math.max(0, Math.min(pal.length - 1, Math.floor((l * 0.5 + 0.5) * pal.length)));
    img.set(x, y, pal[k]);
  }
  return img;
}

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const union = (...f) => (x, y) => f.some((g) => g(x, y));

// ------------------------------------------------------------------ palettes
export const P = {
  leaf: [0x1f4a34, 0x2b6440, 0x3a8048, 0x55a052, 0x7cc062].map(hex),
  leafOut: hex(0x16301f),
  pine: [0x173a30, 0x225242, 0x2f6a50, 0x478a5c].map(hex),
  bark: [0x4a3426, 0x6a4b34, 0x8a6646, 0xa8845c].map(hex),
  barkOut: hex(0x2c1e16),
  autumn: [0x7a5a1e, 0xa47a2a, 0xc9a03a, 0xe4c45c].map(hex),
  basalt: [0x2c2f36, 0x3d424c, 0x505662, 0x666d7a, 0x828a96].map(hex),
  basaltOut: hex(0x1c1e23),
  clay: [0x4a2418, 0x6e3622, 0x8e4a2e, 0xb06a44].map(hex),
  clayOut: hex(0x2a140c),
  orange: [0xa83c10, 0xd85a1a, 0xf27c2c, 0xffa95c].map(hex),
  red: hex(0xd8203a), redD: hex(0x8a1024), redL: hex(0xff6a7a),
  straw: [0x8a6230, 0xb0843e, 0xd2a652, 0xe8c574, 0xf4dc9c].map(hex),
  rope: hex(0x6a4a28), ropeL: hex(0x9a7040),
  wood: [0x4a2e1c, 0x6a4228, 0x8a5a36, 0xa8744a].map(hex),
  paper: hex(0xf4ecd6), paperD: hex(0xd8ccb0),
  white: hex(0xffffff),
};

// ------------------------------------------------------------------ props (billboard sprites)
// 동백: round glossy evergreen bush/tree covered in red blossoms
export function camellia(seed = 1, big = false) {
  const W = big ? 32 : 24, Hh = big ? 40 : 28;
  const img = new Img(W, Hh); const r = rng(seed);
  if (big) { // short trunk
    for (let y = 30; y < 40; y++) for (let x = 14; x < 18; x++) img.set(x, y, P.bark[x === 14 ? 0 : x === 17 ? 1 : 2]);
  }
  const cy = big ? 18 : 15;
  const blobs = big ? [ellipse(16, cy, 14, 13), ellipse(9, cy + 5, 8, 7), ellipse(23, cy + 4, 8, 7), ellipse(16, cy - 7, 9, 7)]
                    : [ellipse(12, cy, 11, 11), ellipse(7, cy + 4, 6, 6), ellipse(17, cy + 4, 6, 6)];
  const m = union(...blobs);
  shadeBlob(img, m, P.leaf.slice(0, 4), P.leafOut, { seed, round: 6, noise: 0.35, bands: (x, y) => (hash(x >> 1, y >> 1, seed) - 0.5) * 0.3 });
  // blossoms: 2x2 red with a highlight, only where there is leaf
  const n = big ? 16 : 9;
  for (let i = 0; i < n; i++) {
    const x = 3 + Math.floor(r() * (W - 6)), y = 3 + Math.floor(r() * (cy + 8));
    if (!m(x, y) || !m(x + 1, y + 1) || img.get(x, y)?.toString() === P.leafOut.toString()) continue;
    img.set(x, y, P.red); img.set(x + 1, y, P.red); img.set(x, y + 1, P.redD); img.set(x + 1, y + 1, P.red); img.set(x, y, P.redL);
    if (r() < 0.5) img.set(x + 1, y - 1, hex(0xf2c33a));
  }
  return img;
}

// 곰솔 (black pine) of the Jeju coast: tiered, wind-shaped crown
export function pine(seed = 1) {
  const img = new Img(32, 56); const r = rng(seed);
  for (let y = 34; y < 56; y++) for (let x = 14; x < 18; x++) img.set(x + Math.round(Math.sin(y * 0.3) * 0.6), y, P.bark[x === 14 ? 0 : x === 17 ? 1 : 2]);
  const tiers = [];
  for (let k = 0; k < 4; k++) { const y = 10 + k * 7, rx = 7 + k * 2.6 + r() * 1.5; tiers.push(ellipse(16 + (r() - 0.5) * 2, y, rx, 5.5)); }
  tiers.push(ellipse(16, 6, 5, 5));
  shadeBlob(img, union(...tiers), P.pine, hex(0x0f251e), { seed, round: 4, noise: 0.4, bands: (x, y) => ((y % 7) < 2 ? -0.35 : 0) });
  return img;
}

// 폭낭 (팽나무): the village guardian tree, holding on to the last yellow leaves of December
export function poknang() {
  const W = 72, Hh = 80, img = new Img(W, Hh);
  const r = rng(77);
  // trunk & spreading limbs
  const limbs = [[36, 80, 36, 50, 7], [36, 54, 18, 34, 4], [36, 52, 56, 30, 4], [36, 50, 36, 24, 4], [22, 38, 10, 30, 2.5], [52, 34, 64, 24, 2.5], [30, 30, 22, 16, 2.5], [42, 28, 50, 14, 2.5]];
  const lm = (x, y) => limbs.some(([x0, y0, x1, y1, w]) => {
    const vx = x1 - x0, vy = y1 - y0, t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * vx + (y + 0.5 - y0) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(x + 0.5 - (x0 + vx * t), y + 0.5 - (y0 + vy * t));
    return d < w * (1 - t * 0.45) + (y > 74 ? (y - 74) * 0.9 : 0);
  });
  shadeBlob(img, lm, P.bark, P.barkOut, { seed: 3, round: 3, noise: 0.5 });
  // sparse autumn crown clumps
  const clumps = [];
  for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = 6 + r() * 24; clumps.push(ellipse(36 + Math.cos(a) * d * 1.15, 26 + Math.sin(a) * d * 0.6, 5 + r() * 4, 4 + r() * 3)); }
  const crown = new Img(W, Hh);
  shadeBlob(crown, union(...clumps), P.autumn, hex(0x4a3410), { seed: 9, round: 3, noise: 0.5 });
  // let branches show through gaps
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const c = crown.get(x, y); if (c && hash(x >> 1, y >> 1, 4) > 0.22) img.set(x, y, c); }
  return img;
}

// basalt boulder / shore rock
export function rock(seed, w = 16, h = 12) {
  const img = new Img(w, h); const r = rng(seed);
  const m = union(ellipse(w / 2, h * 0.58, w * 0.47, h * 0.42), ellipse(w * (0.35 + r() * 0.3), h * 0.45, w * 0.3, h * 0.35));
  shadeBlob(img, m, P.basalt, P.basaltOut, { seed, round: 3, noise: 0.45 });
  for (let i = 0; i < w * h / 14; i++) { const x = Math.floor(r() * w), y = Math.floor(r() * h); if (img.get(x, y) && img.get(x, y + 1)) img.set(x, y, P.basalt[0]); } // pores
  return img;
}

// 장독: glazed brown jar with a lid
export function jar(seed = 1, big = true) {
  const w = big ? 16 : 12, h = big ? 18 : 13, img = new Img(w, h);
  const m = union(ellipse(w / 2, h * 0.58, w * 0.46, h * 0.4), ellipse(w / 2, h * 0.2, w * 0.3, h * 0.14));
  shadeBlob(img, m, P.clay, P.clayOut, { seed, round: 4, noise: 0.1, light: [-0.7, -0.6, 0.5] });
  // glaze glint
  img.set(Math.floor(w * 0.32), Math.floor(h * 0.42), hex(0xd8a080)); img.set(Math.floor(w * 0.32), Math.floor(h * 0.42) + 1, hex(0xc08060));
  return img;
}

// 물허벅: narrow-necked water jar
export function heobeok() {
  const img = new Img(12, 16);
  const m = union(ellipse(6, 10, 5.5, 5.5), ellipse(6, 3.5, 2, 3));
  shadeBlob(img, m, [0x5a3420, 0x7a4a2e, 0x9a6440, 0xb8805a].map(hex), hex(0x2e1a10), { round: 3, noise: 0.08 });
  return img;
}

// 테왁: orange float in its net, with the 망사리 bag
export function tewak() {
  const img = new Img(16, 20);
  shadeBlob(img, ellipse(8, 7, 7, 6.2), P.orange, hex(0x5a1e08), { round: 4, noise: 0.05 });
  for (let x = 2; x < 15; x += 3) for (let y = 2; y < 13; y++) if (img.get(x, y)) img.set(x, y, hex(0x3a2a20));
  for (let y = 4; y < 12; y += 3) for (let x = 1; x < 15; x++) if (img.get(x, y)) img.set(x, y, hex(0x3a2a20));
  for (let y = 13; y < 20; y++) for (let x = 5; x < 11; x++) if ((x + y) % 2 === 0 && Math.abs(x - 7.5) < 3.5 - (y - 13) * 0.3) img.set(x, y, hex(0x2f6a5a));
  return img;
}

// tufts of winter grass (two frames for wind sway)
export function tuft(seed, frame = 0) {
  const img = new Img(10, 9); const r = rng(seed);
  const cols = [hex(0x4f8a3a), hex(0x67a446), hex(0x8cc45a), hex(0xb2d97a)];
  for (let b = 0; b < 5; b++) {
    const x0 = 1 + b * 2 + Math.floor(r() * 2), hgt = 4 + Math.floor(r() * 5), lean = (r() - 0.5) * 1.5 + (frame ? 0.9 : -0.2);
    for (let i = 0; i < hgt; i++) img.set(x0 + Math.round(lean * i / hgt), 8 - i, cols[Math.min(3, Math.floor(i / hgt * 4))]);
  }
  return img;
}

// 당근 (구좌 당근) top / 월동무 rosette, baked onto field furrows
export function carrot(seed) {
  const img = new Img(8, 8); const r = rng(seed);
  const g = [hex(0x2f7a32), hex(0x46a03e), hex(0x7cd060)];
  for (let i = 0; i < 6; i++) { const x = 1 + Math.floor(r() * 6), h = 3 + Math.floor(r() * 4); for (let k = 0; k < h; k++) img.set(x + (k > 2 ? (r() < 0.5 ? -1 : 1) : 0), 7 - k, g[Math.min(2, k >> 1)]); }
  img.set(3, 7, hex(0xf08a2a)); img.set(4, 7, hex(0xe06a1a));
  return img;
}

// sign post
export function sign() {
  const img = new Img(16, 18);
  for (let y = 9; y < 18; y++) { img.set(7, y, P.wood[1]); img.set(8, y, P.wood[2]); }
  for (let y = 1; y < 10; y++) for (let x = 1; x < 15; x++) img.set(x, y, (y === 1 || y === 9 || x === 1 || x === 14) ? P.wood[0] : (y < 4 ? P.wood[3] : P.wood[2]));
  for (let x = 4; x < 12; x += 2) img.set(x, 5, P.wood[0]);
  for (let x = 3; x < 13; x += 3) img.set(x, 7, P.wood[0]);
  return img;
}

// glowing breath (숨결)
export function sumgyeol(frame) {
  const img = new Img(12, 12);
  const c = [hex(0x9ff4e6), hex(0xd8fff6), hex(0xffffff)];
  const rr = 3.2 + Math.sin(frame) * 0.6;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.hypot(x - 5.5, y - 5.5); if (d < rr + 1.5) img.set(x, y, c[d < rr * 0.45 ? 2 : d < rr ? 1 : 0], d < rr ? 255 : 160); }
  return img;
}

// ------------------------------------------------------------------ textures for 3D pieces
// dry-stacked Jeju wall stones; gaps are transparent so light shines through the chinks
export function wallTexture(seed = 1, holes = true) {
  const W = 32, H = 32, img = new Img(W, H); const r = rng(seed);
  const stones = [];
  for (let row = 0; row < 5; row++) {
    let x = -((row % 2) * 4) - Math.floor(r() * 3);
    const y = row * 7 + 1;
    while (x < W) { const sw = 6 + Math.floor(r() * 5), sh = 5 + Math.floor(r() * 3); stones.push([x + sw / 2, y + sh / 2, sw / 2, sh / 2]); x += sw + (r() < 0.2 ? 2 : 1); }
  }
  for (const [cx, cy, rx, ry] of stones) {
    const one = new Img(W, H);
    // wrap horizontally so the texture tiles
    shadeBlob(one, (x, y) => [0, W, -W].some((o) => ellipse(cx + o, cy, rx, ry)(x, y)), P.basalt, P.basaltOut, { seed: (cx * 13 + cy) | 0, round: 2.5, noise: 0.5 });
    img.blit(one, 0, 0);
  }
  if (!holes) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!img.alpha(x, y)) img.set(x, y, hex(0x23252a));
  return img;
}

export function thatchTexture() {
  // golden straw with the rope lattice (집줄) that ties the roof down against the wind
  const W = 64, H = 64, img = new Img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const streak = hash(x, Math.floor(y / 3), 5) * 0.6 + hash(x >> 1, y >> 3, 6) * 0.4;
    let k = Math.floor(streak * 4.2);
    if ((y % 16) === 15) k = Math.max(0, k - 2); // overlapping straw layers
    img.set(x, y, P.straw[Math.min(4, Math.max(0, k))]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x % 16 === 7 || x % 16 === 8) img.set(x, y, x % 16 === 7 ? P.ropeL : P.rope);
    if (y % 16 === 7 || y % 16 === 8) img.set(x, y, y % 16 === 7 ? P.ropeL : P.rope);
  }
  return img;
}

export function woodFront(withDoors = true) {
  // 상방 front: plank wall, two paper doors with 살 lattice (glow at night)
  const W = 64, H = 32, img = new Img(W, H), glow = new Img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img.set(x, y, P.wood[(x % 6 === 0) ? 0 : 1 + Math.floor(hash(Math.floor(x / 6), y >> 3, 2) * 2.2)]);
  if (withDoors) for (const dx of [8, 36]) {
    for (let y = 4; y < 30; y++) for (let x = dx; x < dx + 20; x++) {
      const frame = x === dx || x === dx + 19 || y === 4 || y === 29;
      const lattice = (x - dx) % 5 === 0 || (y - 4) % 6 === 0;
      img.set(x, y, frame ? P.wood[0] : lattice ? P.wood[1] : P.paper);
      if (!frame && !lattice) glow.set(x, y, hex(0xffc06a));
    }
  }
  return { img, glow };
}

export function plankTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) img.set(x, y, P.wood[y % 4 === 0 ? 0 : 1 + Math.floor(hash(x >> 2, y >> 2, 3) * 2.5)]);
  return img;
}

// ------------------------------------------------------------------ characters
// 16x24 frames, one shared body for everyone; outfits are palette swaps + headgear layers.
// Keys: o outline, s skin, c blush, e eye, w eye glint, m mouth,
//       h hair, H hair light, t top, T top shade, b bottom, B bottom shade, f shoe, a accent.
function norm(rows) {
  return rows.map((r, i) => { if (r.length !== 16) throw new Error(`pixel row ${i} is ${r.length} wide: "${r}"`); return r; });
}
const FRAMES = {
  down_0: norm([
    '................',
    '................',
    '.....oooooo.....',
    '...oohhhhhhoo...',
    '..ohhhhhhhhhho..',
    '..ohHHhhhhhhho..',
    '.ohhHhhhhhhhhho.',
    '.ohhhhhhhhhhhho.',
    '.ohhhsssssshhho.',
    '.ohssssssssssho.',
    '.ohsseesseessho.',
    '.osssewsswessso.',
    '.osccsssmsscsso.',
    '..ossssssssssо..'.replace('о', 'o'),
    '...oaaaaaaaao...',
    '..otttttttttto..',
    '.ottTttttttTtto.',
    '.ottTttttttTtto.',
    '.osoTttttttToso.',
    '..oobbbbbbbboo..',
    '...obbbbbbbbo...',
    '...obbboobbbo...',
    '...offfoofffo...',
    '....ooo..ooo....',
  ]),
  up_0: norm([
    '................',
    '................',
    '.....oooooo.....',
    '...oohhhhhhoo...',
    '..ohhhhhhhhhho..',
    '..ohhhhhhhhhho..',
    '.ohhhhhhhhhhhho.',
    '.ohhhhhhHhhhhho.',
    '.ohhhhhHhhhhhho.',
    '.ohhhhhhhhhhhho.',
    '.ohhhhhhhhhhhho.',
    '.oshhhhhhhhhhso.',
    '..ohhhhhhhhhho..',
    '..oossssssssoo..',
    '...oaaaaaaaao...',
    '..otttttttttto..',
    '.ottTttttttTtto.',
    '.ottTttttttTtto.',
    '.osoTttttttToso.',
    '..oobbbbbbbboo..',
    '...obbbbbbbbo...',
    '...obbboobbbo...',
    '...offfoofffo...',
    '....ooo..ooo....',
  ]),
  side_0: norm([
    '................',
    '................',
    '......oooooo....',
    '....oohhhhhhoo..',
    '...ohhhhhhhhhho.',
    '...ohhhhhhHhhho.',
    '..ohhhhhhhHhhhho',
    '..ohhhhhhhhhhhho',
    '..ossshhhhhhhhho',
    '..osssssshhhhhho',
    '.osesssssshhhho.',
    '.oewsssssshhhho.',
    '.osmcsssssssso..',
    '..osssssssssso..',
    '....oaaaaaao....',
    '....otttttto....',
    '...ottTttttto...',
    '...otsoTtttto...',
    '...otsoTtttto...',
    '....obbbbbbo....',
    '....obbbbbbo....',
    '....obboobbo....',
    '...offoooffo....',
    '...ooo..ooo.....',
  ]),
};
// walking frames: shift the feet
function walk(frame, which, side) {
  const f = frame.slice();
  if (side) {
    f[21] = which ? '....obbbobbo....' : '....obbobbbo....';
    f[22] = which ? '..offo..offo....' : '....offooffo....';
    f[23] = which ? '..ooo...ooo.....' : '.....ooo.ooo....';
  } else if (which) { f[21] = '...obbbo.obbo...'; f[22] = '...offfo.obbo...'; f[23] = '....ooo..offo...'; }
  else { f[21] = '...obbo.obbbo...'; f[22] = '...obbo.offfo...'; f[23] = '...offo..ooo....'; }
  return norm(f);
}
FRAMES.down_1 = walk(FRAMES.down_0, 0); FRAMES.down_2 = walk(FRAMES.down_0, 1);
FRAMES.up_1 = walk(FRAMES.up_0, 0); FRAMES.up_2 = walk(FRAMES.up_0, 1);
FRAMES.side_1 = walk(FRAMES.side_0, 0, true); FRAMES.side_2 = walk(FRAMES.side_0, 1, true);

// hair / headgear layers replace the 'h' area outline shape
const HEAD = {
  hood: { // haenyeo rubber hood: smooth, tight, with 수경 goggles on the forehead
    down_extra: [[5, 3, 'g'], [6, 3, 'G'], [9, 3, 'g'], [10, 3, 'G'], [5, 4, 'g'], [6, 4, 'g'], [9, 4, 'g'], [10, 4, 'g'], [7, 4, 'o'], [8, 4, 'o']],
    side_extra: [[3, 5, 'g'], [4, 5, 'G'], [3, 6, 'g'], [4, 6, 'g']],
  },
  cap: { // knit cap: rim across the brow
    down_rows: { 6: '.oaaaaaaaaaaaao.', 7: '.oAAAAAAAAAAAAo.' },
    side_rows: { 6: '..oaaaaaaaaaaaao', 7: '..oAAAAAAAAAAAAo' },
    up_rows: { 6: '.oaaaaaaaaaaaao.', 7: '.oAAAAAAAAAAAAo.' },
  },
  scarf: { // 물수건: white cloth tied over the hair
    down_rows: { 3: '...ooQQQQQQoo...', 4: '..oQQQQQQQQQQo..', 5: '..oQQqQQQQQQQo..', 6: '.oQQQQQQQQQQQQo.', 7: '.oqQQQQQQQQQQqo.' },
    up_rows: { 3: '...ooQQQQQQoo...', 4: '..oQQQQQQQQQQo..', 5: '..oQQQQQQQQQQo..', 6: '.oQQQQQQQQQQQQo.', 7: '.oQQQQQqqQQQQQo.', 8: '.oQQQQqQQqQQQQo.' },
    side_rows: { 4: '...oQQQQQQQQQQo.', 5: '...oQQQQQQQQQQo.', 6: '..oQQQQQQQQQQQQo', 7: '..oqQQQQQQQQQQqo' },
  },
};

// Jeju decorations worn by characters: [x, y, colour(hex or palette key), 'back' if behind the body]
const O = 0x2a2026, OR = [0xa83c10, 0xd85a1a, 0xf27c2c, 0xffa95c];
function disc(cx, cy, r, cols, layer) { const out = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r + 0.3) out.push([cx + x, cy + y, d > r - 0.7 ? O : cols[Math.min(cols.length - 1, Math.max(0, Math.round((1 - (x + y) / (2 * r)) * (cols.length - 1) * 0.5 + (r - d) / r)))], layer]); } return out; }
const ACC = {
  // 테왁 carried on the back, net lines over the orange float
  tewak: { down: disc(13, 13, 2, OR, 'back'), up: [...disc(8, 16, 3, OR, 'front'), [6, 16, 0x3a2a20], [8, 14, 0x3a2a20], [8, 18, 0x3a2a20], [10, 16, 0x3a2a20]], side: disc(12, 15, 3, OR, 'back') },
  // 빗창: the iron bar for prying abalone, hung at the hip
  bitchang: { down: [[12, 19, 0xc8ccd4], [12, 20, 0x9aa0aa], [12, 21, 0x7a808a], [12, 18, 0x5a4030]], side: [[7, 19, 0xc8ccd4], [7, 20, 0x9aa0aa], [7, 21, 0x7a808a]], up: [[3, 19, 0x9aa0aa], [3, 20, 0x7a808a]] },
  // 동백꽃 pinned on the head cloth
  camellia: { down: [[3, 5, 0xd8203a], [4, 5, 0xd8203a], [3, 6, 0x8a1024], [4, 6, 0xd8203a], [4, 4, 0xff6a7a], [5, 5, 0xf2c33a], [2, 5, 0x2f6b3c]], up: [[11, 5, 0xd8203a], [12, 5, 0xd8203a], [11, 6, 0x8a1024], [12, 6, 0xd8203a]], side: [[10, 4, 0xd8203a], [11, 4, 0xd8203a], [10, 5, 0x8a1024], [11, 5, 0xd8203a], [12, 4, 0x2f6b3c]] },
  // 구좌 당근 bunch in hand
  carrot: { down: [[2, 17, 0x46a03e], [1, 16, 0x7cd060], [3, 16, 0x46a03e], [2, 18, 0xf08a2a], [2, 19, 0xe06a1a], [2, 20, 0xe06a1a], [1, 18, 0xf08a2a], [1, 19, 0xe06a1a]], side: [[3, 15, 0x46a03e], [2, 14, 0x7cd060], [3, 16, 0xf08a2a], [3, 17, 0xe06a1a], [2, 17, 0xf08a2a], [3, 18, 0xe06a1a]], up: [] },
  // 감귤 (tangerine) badge / tangerine charm on a bag
  gyul: { down: [[12, 16, 0xf28a1a], [13, 16, 0xf8a83a], [12, 17, 0xd86a10], [13, 17, 0xf28a1a], [13, 15, 0x3f8a3a]], side: [[6, 16, 0xf28a1a], [7, 16, 0xf8a83a], [6, 17, 0xd86a10], [7, 15, 0x3f8a3a]], up: [[7, 16, 0xf28a1a], [8, 16, 0xf8a83a], [7, 17, 0xd86a10], [8, 17, 0xf28a1a]] },
  // backpack strap & pack for the traveller
  pack: { up: [...[5, 6, 7, 8, 9, 10].flatMap((x) => [14, 15, 16, 17, 18].map((y) => [x, y, (x === 5 || x === 10 || y === 14 || y === 18) ? O : y === 15 ? 0xb05a40 : 0x8a3c2c]))], down: [[4, 15, 0x5a2a20], [11, 15, 0x5a2a20], [4, 16, 0x5a2a20], [11, 16, 0x5a2a20]], side: [10, 11, 12].flatMap((x) => [14, 15, 16, 17, 18].map((y) => [x, y, x === 12 || y === 14 || y === 18 ? O : 0x8a3c2c, 'back'])) },
};

export function characterSheet(look) {
  // look: { skin, hair, top, bottom, shoe, accent, eye, head: 'hair'|'hood'|'cap'|'scarf', glowEyes }
  const shade = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  const pal = {
    o: hex(look.outline ?? 0x2a2026), s: hex(look.skin), c: hex(look.blush ?? 0xf0907a), e: hex(look.eye ?? 0x1c1418), w: P.white, m: hex(0x9a3a3a),
    h: hex(look.hair), H: shade(hex(look.hair), 1.5), t: hex(look.top), T: shade(hex(look.top), 0.72), b: hex(look.bottom), B: shade(hex(look.bottom), 0.72),
    f: hex(look.shoe), a: hex(look.accent ?? look.top), A: shade(hex(look.accent ?? look.top), 0.72),
    g: hex(0x9fd6e6), G: P.white, Q: hex(0xf4f0e6), q: hex(0xd8d0c0),
  };
  if (look.glowEyes) { pal.e = hex(look.glowEyes); pal.w = hex(0xfff4c0); }
  const sheet = new Img(16 * 3, 24 * 4); // cols: frames 0..2; rows: down, up, left, right
  ['down', 'up', 'side'].forEach((d, row) => {
    for (let fr = 0; fr < 3; fr++) {
      const rows = FRAMES[`${d}_${fr}`].slice();
      const hd = HEAD[look.head];
      if (hd?.[`${d}_rows`]) for (const [k, v] of Object.entries(hd[`${d}_rows`])) rows[+k] = norm([v])[0];
      const bob = fr ? 1 : 0;
      const draw = (x, y, ch) => {
        let k = ch;
        if (look.head === 'hood' && (k === 'h' || k === 'H')) k = k === 'h' ? 't' : 'T';
        const c = pal[k]; if (!c) return;
        const yy = y + (y < 19 ? bob : 0);
        sheet.set(fr * 16 + x, row * 24 + yy, c);
        if (d === 'side') sheet.set(fr * 16 + 15 - x, 3 * 24 + yy, c);
      };
      const back = [], front = [];
      for (const acc of look.acc ?? []) (ACC[acc]?.[d] ?? []).forEach((p) => (p[3] === 'back' ? back : front).push(p));
      for (const [x, y, c] of back) { const yy = y + (y < 19 ? bob : 0); const col = typeof c === 'string' ? pal[c] : hex(c); sheet.set(fr * 16 + x, row * 24 + yy, col); if (d === 'side') sheet.set(fr * 16 + 15 - x, 3 * 24 + yy, col); }
      rows.forEach((r, y) => [...r].forEach((ch, x) => draw(x, y, ch)));
      if (hd?.[`${d}_extra`]) for (const [x, y, ch] of hd[`${d}_extra`]) draw(x, y, ch);
      for (const [x, y, c] of front) { const yy = y + (y < 19 ? bob : 0); const col = typeof c === 'string' ? pal[c] : hex(c); sheet.set(fr * 16 + x, row * 24 + yy, col); if (d === 'side') sheet.set(fr * 16 + 15 - x, 3 * 24 + yy, col); }
    }
  });
  return sheet;
}

// 돌하르방: the stone grandfather guardian at the village entrance
export function harubang() {
  const img = new Img(16, 30);
  const body = (x, y) => ((x + 0.5 - 8) / 6.2) ** 2 + ((y + 0.5 - 20) / 9.5) ** 2 <= 1 || ((x + 0.5 - 8) / 5.6) ** 2 + ((y + 0.5 - 10) / 5.5) ** 2 <= 1;
  const hat = (x, y) => ((x + 0.5 - 8) / 5.2) ** 2 + ((y + 0.5 - 4.5) / 3.6) ** 2 <= 1 && y < 6;
  shadeBlob(img, (x, y) => body(x, y) || hat(x, y), P.basalt, P.basaltOut, { seed: 4, round: 3, noise: 0.5 });
  const d = P.basaltOut;
  for (const [x, y] of [[4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6]]) img.set(x, y, d);               // hat brim
  for (const [x, y] of [[5, 9], [6, 9], [10, 9], [11, 9], [5, 10], [11, 10]]) img.set(x, y, d);                            // big round eyes
  img.set(6, 10, P.basalt[4]); img.set(10, 10, P.basalt[4]);
  for (const [x, y] of [[8, 11], [7, 12], [8, 12], [9, 12]]) img.set(x, y, P.basalt[0]);                                    // nose
  for (const [x, y] of [[6, 14], [7, 14], [8, 14], [9, 14], [10, 14]]) img.set(x, y, d);                                    // mouth
  for (let x = 3; x < 13; x++) img.set(x, 20, d); for (let x = 4; x < 12; x++) img.set(x, 23, d);                          // hands on the belly
  for (let y = 20; y < 24; y++) { img.set(8, y, d); }
  return img;
}
// 방사탑: a cone of stacked stones raised to ward off bad luck
export function bangsatap() {
  const img = new Img(20, 30);
  shadeBlob(img, (x, y) => y > 6 && Math.abs(x + 0.5 - 10) < 2 + (y - 6) * 0.33, P.basalt, P.basaltOut, { seed: 8, round: 2, noise: 0.6, bands: (x, y) => ((y % 4) === 0 ? -0.6 : 0) });
  // a bird-shaped stone on top
  shadeBlob(img, (x, y) => ((x + 0.5 - 10) / 3) ** 2 + ((y + 0.5 - 5) / 2) ** 2 <= 1 || (x === 13 && y === 4), P.basalt, P.basaltOut, { seed: 9, round: 1 });
  return img;
}
