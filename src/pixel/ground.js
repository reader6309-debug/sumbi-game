// Bakes the ground of the tile map into one pixel-art texture (16 px per tile).
// Edges between materials are jittered so they read hand-drawn, then outlined:
// the higher layer gets a dark rim, the lower one a 1-px cast shade — the classic
// Pokémon-era tile edge.
import { Img, hex, hash } from './pixelart.js';
import { W, H, T, WATER, trailDist, OREUM } from './map.js';

const C = (h) => hex(h);
const PAL = {
  [T.GRASS]: { base: C(0x8cbd68), alt: C(0x96c270), dark: C(0x6c9c55), light: C(0xb2d686), rim: C(0x5a8a4a) },
  [T.PATH]: { base: C(0xe4cc96), alt: C(0xdcc28a), dark: C(0xc8ac78), light: C(0xf4e0b0), rim: C(0xb49564) },
  [T.YARD]: { base: C(0xd8bf8a), alt: C(0xd2b882), dark: C(0xbca070), light: C(0xead4a4), rim: C(0xa88a5c) },
  [T.SAND]: { base: C(0xf6ecca), alt: C(0xf0e4be), dark: C(0xe0d0a2), light: C(0xfffbe8), rim: C(0xcfbd8a) },
  [T.ROCK]: { base: C(0x5c6270), alt: C(0x535866), dark: C(0x3c404a), light: C(0x7a8292), rim: C(0x2e3138) },
  [T.SOIL]: { base: C(0x6e4e36), alt: C(0x66482f), dark: C(0x52392a), light: C(0x86644a), rim: C(0x3e2a1e) },
  [T.FIELD]: { base: C(0x6a4a33), alt: C(0x5e412c), dark: C(0x4a3224), light: C(0x84603f), rim: C(0x3e2a1e) },
  [T.SHALLOW]: { base: C(0xd9cfa2), alt: C(0xcfc596), dark: C(0xb8ad80), light: C(0xe6dcb2), rim: C(0xa89c70) },
  [T.SEA]: { base: C(0x8a9a8a), alt: C(0x7e8e80), dark: C(0x5e6e66), light: C(0x9aaa98), rim: C(0x4e5e58) },
  [T.CAVE]: { base: C(0x5a5056), alt: C(0x52484e), dark: C(0x3a3238), light: C(0x766a70), rim: C(0x221c22) },
  [T.LIME]: { base: C(0xa49c8c), alt: C(0x9a9282), dark: C(0x7a7266), light: C(0xc4bcaa), rim: C(0x5a544a) },
  [T.ICE]: { base: C(0xcfe2ec), alt: C(0xbcd4e2), dark: C(0x9ab8cc), light: C(0xe8f4fa), rim: C(0x7c9cb2) },
  [T.CWALL]: { base: C(0x0c0a0e), alt: C(0x0c0a0e), dark: C(0x08070a), light: C(0x141118), rim: C(0x050406) },
  [T.DEEP]: { base: C(0x40586a), alt: C(0x3a5062), dark: C(0x2e4252), light: C(0x4a6476), rim: C(0x24343f) },
};
// which material sits "on top" at a boundary
const RANK = { [T.ICE]: 3, [T.CWALL]: 9, [T.CAVE]: 4, [T.LIME]: 4, [T.DEEP]: 0, [T.SEA]: 1, [T.SHALLOW]: 2, [T.SAND]: 3, [T.ROCK]: 4, [T.SOIL]: 5, [T.FIELD]: 5, [T.YARD]: 6, [T.PATH]: 6, [T.GRASS]: 7 };

function smoothNoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

const MEADOW = { base: C(0xa9a65c), alt: C(0xb4ac64), dark: C(0x86844a), light: C(0xcbc27e), rim: C(0x6e6c3c) };
export function bakeGround(map) {
  const GRASS_PAL = map.inland ? MEADOW : PAL[T.GRASS];
  const PW = W * 16, PH = H * 16;
  const typ = new Uint8Array(PW * PH);
  const tileAt = (tx, ty) => map.at(Math.max(0, Math.min(W - 1, tx)), Math.max(0, Math.min(H - 1, ty)));
  for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
    // jitter the sample point so tile edges wobble like hand-drawn coastlines and grass edges
    const jx = (smoothNoise(px / 7, py / 7, 1) - 0.5) * 7, jy = (smoothNoise(px / 7, py / 7, 2) - 0.5) * 7;
    typ[py * PW + px] = tileAt(Math.floor((px + jx) / 16), Math.floor((py + jy) / 16));
  }
  const img = new Img(PW, PH);
  const T_ = (x, y) => typ[Math.max(0, Math.min(PH - 1, y)) * PW + Math.max(0, Math.min(PW - 1, x))];
  for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
    const t = T_(px, py), p = t === T.GRASS ? GRASS_PAL : PAL[t];
    // broad two-tone patches, dithered at their edge
    const n = smoothNoise(px / 40, py / 40, 7);
    let c = (n > 0.55 || (n > 0.5 && ((px + py) & 1))) ? p.alt : p.base;
    const h1 = hash(px, py, 3);
    if (t === T.GRASS) {
      // little grass marks: a dark "ʌ" with a light tip, on a jittered 6-px grid
      const cx = Math.floor(px / 6), cy = Math.floor(py / 6);
      if (hash(cx, cy, 9) < 0.16) {
        const ox = cx * 6 + 1 + Math.floor(hash(cx, cy, 10) * 3), oy = cy * 6 + 2 + Math.floor(hash(cx, cy, 11) * 3);
        if ((px === ox && py === oy) || (Math.abs(px - ox) === 1 && py === oy + 1)) c = p.dark;
        if (px === ox && py === oy - 1) c = p.light;
      }
    } else if (t === T.PATH || t === T.YARD || t === T.SAND) {
      if (h1 < 0.035) c = p.dark; else if (h1 > 0.985) c = p.light;
      if (hash(px >> 1, py >> 1, 12) < 0.012) c = p.dark; // pebbles
      if (t === T.SAND && hash(px, py, 13) < 0.003) c = C(0xf4b8b0); // shell bits
    } else if (t === T.ROCK) {
      const m = smoothNoise(px / 5, py / 5, 21);
      if (m < 0.3) c = p.dark; else if (m > 0.78) c = p.light;
      const ridge = Math.abs(smoothNoise(px / 9, py / 9, 22) - 0.5);
      if (ridge < 0.025) c = p.rim; // cracks in the lava
      if (h1 < 0.05) c = p.dark; // pores
    } else if (t === T.CAVE) { // 빌레 floor: ropy pahoehoe ripples of an old lava flow
      const rope = Math.sin(px * 0.35 + Math.sin(py * 0.11) * 3 + smoothNoise(px / 20, py / 20, 31) * 6);
      if (rope > 0.92) c = p.light; else if (rope < -0.94) c = p.dark;
      if (h1 < 0.03) c = p.dark;
    } else if (t === T.LIME) { // 석회 피막: pale carbonate crust
      const m = smoothNoise(px / 6, py / 6, 33);
      if (m < 0.28) c = p.dark; else if (m > 0.8) c = p.light;
      if (h1 < 0.02) c = C(0xe8e0cc);
    } else if (t === T.CWALL) {
      c = p.base;
    } else if (t === T.FIELD) {
      const row = py % 8;
      c = row < 2 ? p.dark : row < 3 ? p.alt : row < 6 ? p.light : p.base; // ridges & furrows
      if (h1 < 0.03) c = p.dark;
    } else if (t === T.SOIL) {
      if (h1 < 0.08) c = p.dark; else if (h1 > 0.95) c = C(0x9a9858);
    } else {
      // seabed: ripples of light
      const rip = Math.sin(px * 0.4 + Math.sin(py * 0.2) * 2 + py * 0.12);
      if (rip > 0.85) c = p.light; else if (h1 < 0.04) c = p.dark;
    }
    // boundary treatment
    const nbs = [T_(px - 1, py), T_(px + 1, py), T_(px, py - 1), T_(px, py + 1)];
    const lower = nbs.some((u) => RANK[u] < RANK[t]);
    const upper = T_(px, py - 1) !== t && RANK[T_(px, py - 1)] > RANK[t];
    if (lower) c = p.rim;
    else if (upper || (T_(px, py - 2) !== t && RANK[T_(px, py - 2)] > RANK[t])) c = p.dark; // shade cast under a higher edge
    // wet band on the shore
    if (!WATER(t) && [T_(px, py - 2), T_(px, py - 3), T_(px - 2, py), T_(px + 2, py)].some(WATER)) c = c.map((v) => v * 0.78);
    // oreum: coir-matted trail and a slightly darker, drier grass on the slopes
    if (map.surface) {
      const x = (px + 0.5) / 16, y = (py + 0.5) / 16;
      const dc = Math.hypot(x - OREUM.cx, y - OREUM.cy);
      if (dc < OREUM.r + 0.3) {
        const td = trailDist(x, y);
        if (td < 0.5) c = ((px + py) % 5 === 0 || (px - py) % 5 === 0) ? C(0x6e5030) : C(hash(px >> 2, py >> 2, 4) < 0.5 ? 0x8c6a42 : 0x96744a);
        else if (td < 0.62) c = C(0x5e4a30);
        else if (dc < 2.6) c = C(0x8a8a4a); // crater floor
      }
    }
    img.set(px, py, c);
  }
  return { img, typ, PW, PH };
}
