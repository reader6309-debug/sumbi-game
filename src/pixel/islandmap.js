// 제주 전도: 섬 하나를 한 장의 한지에. 예전 마을 지도와 같은 결 — 한지 바탕, 물빛 격자, 먹으로 그은 해안선,
// 동그란 표식과 붓 글씨 이름 — 에 섬 전체의 높낮이를 볕 그림자로 얹는다.
import { T, WATER } from './map.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LAND = { [T.SAND]: rgb('#ead9a6'), [T.ROCK]: rgb('#b4a68c'), [T.GRASS]: rgb('#d9d09c'), [T.MEADOW]: rgb('#ddcf97'), [T.FOREST]: rgb('#a9b98a'), [T.ALPINE]: rgb('#e6e2d4'),
  [T.PATH]: rgb('#c8ab7c'), [T.YARD]: rgb('#dccca4'), [T.SOIL]: rgb('#a8946e'), [T.FIELD]: rgb('#c9b98a') };

// icons and their colours (the same badges as the village map)
export const PLACE_STYLE = {
  town: { ch: '城', c: '#7a2a1a' }, village: { ch: '마', c: '#3f7d8c' }, port: { ch: '포', c: '#2a6a78' }, beach: { ch: '해', c: '#b89a40' },
  forest: { ch: '숲', c: '#2e5a32' }, falls: { ch: '폭', c: '#2a6aa8' }, cliff: { ch: '벼', c: '#5a4a3a' }, sight: { ch: '★', c: '#a8324a' },
  beacon: { ch: '연', c: '#8a3a1a' }, valley: { ch: '골', c: '#2e5a32' }, maze: { ch: '미', c: '#7a5a2a' }, oreum: { ch: '▲', c: '#6a5a2a' },
};

// the terrain, once: k px per tile. 젤다의 옛 지도처럼: 낡은 양피지 위에 부드럽게 칠한 바다와 땅,
// 이름난 산만 그림으로 (한라산은 크게 하나), 숲은 덩어리로, 길은 가는 점선. 잔글씨는 줄이고 고을 이름은 크게.
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const PAL = { sea0: rgb('#a9cfcc'), sea1: rgb('#7fb0b6'), foam: rgb('#e4f0e6'), sand: rgb('#ecdcae'), low: rgb('#cdd39c'), mid: rgb('#b6c58c'), forest: rgb('#8fb27c'), high: rgb('#b9b08c'), rock: rgb('#bfb4a0'), snow: rgb('#f4f2ec') };
function landColor(t, m, dc) {
  let c = m < 120 ? mix(PAL.low, PAL.mid, m / 120) : m < 700 ? mix(PAL.mid, PAL.high, (m - 120) / 580) : mix(PAL.high, PAL.rock, Math.min(1, (m - 700) / 500));
  if (t === T.FOREST && m < 900) c = mix(c, PAL.forest, 0.85);
  if (t === T.SAND || (dc != null && dc < 2.5)) c = mix(c, PAL.sand, 0.8);
  if (m > 1200) c = mix(c, PAL.snow, Math.min(1, (m - 1200) / 350));
  return c;
}
function hill(g, X, Y, s, { crater = false, dome = false, snow = false } = {}) { // an illustrated hill: soft body, light from the left, a dark rim
  const top = Y - s * (dome ? 0.85 : 1.05);
  g.save();
  g.beginPath(); g.moveTo(X - s * 1.15, Y);
  if (dome) g.bezierCurveTo(X - s * 1.05, top, X + s * 1.05, top, X + s * 1.15, Y);
  else { g.bezierCurveTo(X - s * 0.7, Y - s * 0.35, X - s * 0.45, top, X, top); g.bezierCurveTo(X + s * 0.45, top, X + s * 0.7, Y - s * 0.35, X + s * 1.15, Y); }
  g.closePath();
  const gr = g.createLinearGradient(X - s, top, X + s, Y); gr.addColorStop(0, '#c9cf9a'); gr.addColorStop(0.55, '#97a873'); gr.addColorStop(1, '#6f8458');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(70,60,40,.75)'; g.lineWidth = Math.max(1, s * 0.07); g.stroke();
  if (snow) { g.clip(); g.fillStyle = 'rgba(248,247,242,.95)'; g.beginPath(); g.moveTo(X - s, top + s * 0.42); g.quadraticCurveTo(X - s * 0.45, top + s * 0.2, X - s * 0.22, top + s * 0.36); g.quadraticCurveTo(X, top + s * 0.18, X + s * 0.25, top + s * 0.38); g.quadraticCurveTo(X + s * 0.55, top + s * 0.22, X + s, top + s * 0.44); g.lineTo(X + s, top - s); g.lineTo(X - s, top - s); g.closePath(); g.fill(); }
  g.restore();
  if (crater) { g.fillStyle = 'rgba(80,70,50,.55)'; g.beginPath(); g.ellipse(X, top + s * 0.1, s * 0.38, s * 0.11, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(70,60,40,.7)'; g.lineWidth = 1; g.stroke(); }
}
export function paintIsland(map, k) {
  const { W, H } = map, w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  // 1. paint the colours at half the tile size and let them blur together when drawn up: soft, like a brush wash
  const q = 2, lw = Math.ceil(W / q), lh = Math.ceil(H / q);
  const low = document.createElement('canvas'); low.width = lw; low.height = lh; const lg = low.getContext('2d');
  const img = lg.createImageData(lw, lh), d = img.data;
  const E = (x, y) => map.elev[map.idx(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y)))] * 40;
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const X = Math.min(W - 1, x * q), Y = Math.min(H - 1, y * q), i = map.idx(X, Y), t = map.typ[i], o = (y * lw + x) * 4, dc = map.dCoast?.[i];
    let col;
    if (WATER(t)) { const dd = Math.min(1, (dc ?? 20) / 40); col = mix(PAL.foam, mix(PAL.sea0, PAL.sea1, dd), Math.min(1, (dc ?? 20) / 3.5)); }
    else {
      const m = E(X, Y); col = landColor(t, m, dc);
      const sh = Math.max(-1, Math.min(1, (E(X - 2, Y - 2) - E(X + 2, Y + 2)) / 60)); // the faintest light from the north-west, only to give the land some body
      col = col.map((v) => v * (1 + sh * 0.08));
    }
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  lg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, w, h);
  // 2. paper grain over everything
  for (let i = 0; i < w * h / 90; i++) { const x = hash(i, 3) * w, y = hash(i, 9) * h; g.fillStyle = hash(i, 5) < 0.5 ? 'rgba(90,64,30,.06)' : 'rgba(255,250,235,.10)'; g.fillRect(x, y, 1 + hash(i, 7) * 3, 1); }
  // 3. the coast: one soft dark line
  g.fillStyle = 'rgba(64,72,70,.7)';
  const at = (x, y) => map.typ[map.idx(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y)))];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!WATER(at(x, y)) && (WATER(at(x + 1, y)) || WATER(at(x - 1, y)) || WATER(at(x, y + 1)) || WATER(at(x, y - 1)))) g.fillRect(x * k - 0.5, y * k - 0.5, Math.max(1.2, k), Math.max(1.2, k));
  // 4. a few hand-drawn wave flourishes out at sea (sparse — the sea should breathe)
  g.strokeStyle = 'rgba(60,110,116,.45)'; g.lineWidth = 1.2; g.lineCap = 'round';
  for (let n = 0; n < 70; n++) {
    const X = hash(n, 11) * w, Y = hash(n, 17) * h, tx = Math.floor(X / k), ty = Math.floor(Y / k);
    if (!WATER(at(tx, ty)) || (map.dCoast?.[map.idx(Math.min(W - 1, tx), Math.min(H - 1, ty))] ?? 99) < 25) continue;
    const s = 7 + hash(n, 23) * 6; g.beginPath(); g.moveTo(X - s, Y); g.quadraticCurveTo(X - s / 2, Y - s * 0.45, X, Y); g.quadraticCurveTo(X + s / 2, Y + s * 0.45, X + s, Y); g.stroke();
  }
  // 5. roads: a fine dotted path
  g.fillStyle = 'rgba(122,88,52,.55)';
  for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (map.road?.[map.idx(x, y)]) g.fillRect(x * k - 0.6, y * k - 0.6, 1.2, 1.2);
  // 6. the forests: their edge picked out with a few tree crowns
  for (let y = 6; y < H; y += 12) for (let x = 6; x < W; x += 12) {
    const jx = x + Math.floor(hash(x, y) * 8) - 4, jy = y + Math.floor(hash(y, x) * 8) - 4; if (jx < 1 || jy < 1 || jx >= W - 1 || jy >= H - 1) continue;
    if (map.typ[map.idx(jx, jy)] !== T.FOREST || E(jx, jy) > 900 || hash(jx, jy) < 0.55) continue;
    const X = jx * k, Y = jy * k, s = 2.2 + hash(jx, jy) * 1.2;
    g.fillStyle = 'rgba(70,104,64,.85)'; g.beginPath(); g.arc(X, Y, s, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(190,214,150,.55)'; g.beginPath(); g.arc(X - s * 0.35, Y - s * 0.35, s * 0.45, 0, 6.3); g.fill();
  }
  // 7. only the hills with a name are drawn — 한라산 once, large, with its white crown and 백록담
  const named = (map.places ?? []).filter((p) => p.kind === 'oreum' && (p.h ?? 0) >= 100);
  const shapes = named.map((p) => ({ x: p.x, y: p.y, s: Math.max(5, Math.min(12, 3 + p.h / 32)) * Math.max(0.8, k * 1.3), crater: !!p.crater, dome: /산방산/.test(p.name) }));
  shapes.sort((a, b) => a.y - b.y);
  for (const p of shapes) hill(g, p.x * k, p.y * k, p.s, p);
  if (map.summit) {
    const [sx, sy] = map.summit, S = 46 * Math.max(0.9, k * 1.4);
    hill(g, sx * k - S * 0.9, sy * k + S * 0.32, S * 0.62, { snow: true }); hill(g, sx * k + S * 0.95, sy * k + S * 0.36, S * 0.58, { snow: true });
    hill(g, sx * k, sy * k + S * 0.25, S, { snow: true, crater: true });
    g.fillStyle = 'rgba(126,182,196,.95)'; g.beginPath(); g.ellipse(sx * k, sy * k + S * 0.25 - S * 1.05 + S * 0.1, S * 0.3, S * 0.085, 0, 0, 6.3); g.fill(); // 백록담
  }
  // 8. an aged edge: the paper darkens toward its border
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(120,90,50,0)'); vg.addColorStop(1, 'rgba(110,80,40,.35)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  return c;
}

// names on the map, placed so they don't sit on top of each other (most important first)
export function layoutLabels(g, list, k, W, H) {
  const boxes = [], out = [];
  const hit = (b) => boxes.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  for (const L of list) {
    g.font = L.font; const w = g.measureText(L.text).width, h = L.size;
    const X = L.x * k, Y = L.y * k;
    for (const [dx, dy] of L.region ? [[0, h / 2]] : [[0, -(L.r ?? 9) - 3], [0, (L.r ?? 9) + h + 1], [(L.r ?? 9) + 3 + w / 2, h / 2 - 2], [-(L.r ?? 9) - 3 - w / 2, h / 2 - 2]]) {
      const b = { x0: X + dx - w / 2 - 2, x1: X + dx + w / 2 + 2, y0: Y + dy - h, y1: Y + dy + 2 };
      if (b.x0 < 2 || b.x1 > W - 2 || b.y0 < 2 || b.y1 > H - 2 || hit(b)) continue;
      boxes.push(b); out.push({ ...L, X: X + dx, Y: Y + dy }); break;
    }
  }
  return { out, boxes };
}

export function badge(g, X, Y, ch, color, r = 8) {
  g.fillStyle = color; g.beginPath(); g.arc(X, Y, r, 0, 6.3); g.fill();
  g.strokeStyle = '#fbf3e0'; g.lineWidth = 1.6; g.stroke();
  g.strokeStyle = 'rgba(40,24,12,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(X, Y, r + 1.2, 0, 6.3); g.stroke();
  g.fillStyle = '#fff'; g.font = `${Math.round(r * 1.2)}px Galmuri9`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, X, Y + 0.5);
}
export function inkText(g, text, X, Y, font, color, halo = 'rgba(244,234,210,.92)') {
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineJoin = 'round'; g.strokeStyle = halo; g.lineWidth = 3.5; g.strokeText(text, X, Y);
  g.fillStyle = color; g.fillText(text, X, Y);
}
export function compass(g, X, Y, r) { // 나침반: 먹으로 그린 네 방위
  g.save(); g.translate(X, Y);
  g.strokeStyle = 'rgba(60,40,24,.8)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.72, 0, 6.3); g.stroke();
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = i === 3 ? '#a8302a' : 'rgba(60,40,24,.85)'; g.beginPath(); g.moveTo(0, -r * 1.05); g.lineTo(r * 0.16, 0); g.lineTo(-r * 0.16, 0); g.closePath(); g.fill(); }
  g.restore();
  inkText(g, '북', X, Y - r - 4, '11px Galmuri11', '#a8302a');
}
