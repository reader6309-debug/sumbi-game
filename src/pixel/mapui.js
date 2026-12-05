// 지도: 할망이 한지에 그린 물질 지도 위에 청록색 물빛 선이 겹쳐 뜬다 (기획안).
// 걸어 다닌 곳만 먹으로 드러나고, 지나온 길은 물빛 선으로 남는다. 오름 전망대에 오르면 그 지역 전체가
// 먹물 번지듯 그려진다. 오른쪽 위 둥근 미니맵, 클릭하거나 M을 누르면 큰 지도.
import { T, WATER } from './map.js';

let PX = 8; // px per tile on the big map (1 on the open island)
const INK = {
  [T.DEEP]: '#8fbcc0', [T.SEA]: '#a8cec8', [T.SHALLOW]: '#c4ddd0', [T.SAND]: '#eadcb4', [T.ROCK]: '#a89c88',
  [T.GRASS]: '#cfcfa0', [T.PATH]: '#b89c74', [T.YARD]: '#dccca4', [T.SOIL]: '#8c7a62', [T.FIELD]: '#a8986e',
};
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function createMapUI({ map, W, H, player, saved, mapName, areaName, npcs = [], getEnemies = () => [], goal = () => null }) {
  PX = map.open ? 1 : 8;
  // ---------------------------------------------------------------- base drawing (hanji + ink)
  const base = document.createElement('canvas'); base.width = W * PX; base.height = H * PX;
  const g = base.getContext('2d');
  // hanji: warm paper with fibres
  g.fillStyle = '#efe3c6'; g.fillRect(0, 0, base.width, base.height);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${150 + hash(i, 1) * 60},${120 + hash(i, 2) * 50},${80 + hash(i, 3) * 40},${0.05 + hash(i, 4) * 0.08})`; g.fillRect(hash(i, 5) * base.width, hash(i, 6) * base.height, 1 + hash(i, 7) * 5, 1); }
  if (map.open) { // the whole island in one pass: ink washes by ground, darker with height, coast inked
    const img = g.getImageData(0, 0, W, H), d = img.data;
    const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const C = {}; for (const [k, v] of Object.entries(INK)) C[k] = hex(v); C[T.FOREST] = hex('#9aaa7c'); C[T.MEADOW] = hex('#d8cc98'); C[T.ALPINE] = hex('#b8b8a0');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = map.typ[i], c = C[t] ?? C[T.GRASS], o = i * 4, e = map.elev[i];
      const coast = !WATER(t) && (WATER(map.at(x + 1, y)) || WATER(map.at(x - 1, y)) || WATER(map.at(x, y + 1)) || WATER(map.at(x, y - 1)));
      let k = WATER(t) ? 1 : 1 - Math.min(0.35, Math.max(0, e) * 0.008);
      if (!WATER(t) && Math.floor(e * 40 / 100) !== Math.floor(map.rawH(x + 1, y) * 40 / 100)) k *= 0.8; // 등고선 every 100 m
      if (coast) k = 0.45;
      if (map.road[i]) { d[o] = 150; d[o + 1] = 110; d[o + 2] = 70; } else { d[o] = d[o] * 0.15 + c[0] * 0.85 * k; d[o + 1] = d[o + 1] * 0.15 + c[1] * 0.85 * k; d[o + 2] = d[o + 2] * 0.15 + c[2] * 0.85 * k; }
    }
    g.putImageData(img, 0, 0);
  }
  // tiles as soft ink washes
  if (!map.open) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = map.at(x, y); g.globalAlpha = 0.85; g.fillStyle = INK[t] ?? '#cfcfa0';
    g.fillRect(x * PX, y * PX, PX, PX);
    if (t === T.FIELD) { g.fillStyle = 'rgba(90,70,40,.35)'; g.fillRect(x * PX, y * PX + 3, PX, 2); }
  }
  g.globalAlpha = 1;
  // shoreline ink stroke
  g.strokeStyle = 'rgba(60,70,70,.55)'; g.lineWidth = 1.2;
  if (!map.open) for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (WATER(map.at(x, y)) !== WATER(map.at(x, y - 1))) { g.beginPath(); g.moveTo(x * PX, y * PX); g.lineTo(x * PX + PX, y * PX); g.stroke(); }
  // contour lines for hills (등고선)
  if (map.surface && !map.open) {
    g.strokeStyle = 'rgba(110,70,40,.55)'; g.lineWidth = 1;
    for (let lv = 0.6; lv < 6; lv += 0.8) {
      for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) {
        const a = map.surface(x / 2, y / 2) > lv, b = map.surface(x / 2 + 0.5, y / 2) > lv, c = map.surface(x / 2, y / 2 + 0.5) > lv;
        if (a !== b || a !== c) g.fillRect(x * PX / 2, y * PX / 2, 1.5, 1.5);
      }
    }
  }
  // stone walls: dark ink dashes
  g.fillStyle = 'rgba(40,38,40,.8)';
  for (const k of map.walls) { const [x, y] = k.split(',').map(Number); g.fillRect(x * PX + 1, y * PX + 1, PX - 2, PX - 2); }
  // objects
  for (const o of map.objects) {
    const X = o.x * PX, Y = o.y * PX;
    if (o.kind === 'house') { g.fillStyle = '#c89a50'; g.strokeStyle = '#5a4020'; g.beginPath(); g.ellipse((o.x + o.w / 2) * PX, (o.y + o.d / 2) * PX, o.w * PX / 2, o.d * PX / 2, 0, 0, 6.3); g.fill(); g.stroke(); }
    else if (o.kind === 'pine' || o.kind === 'camellia' || o.kind === 'poknang') { g.fillStyle = o.kind === 'camellia' ? 'rgba(60,100,60,.75)' : 'rgba(40,70,50,.7)'; g.beginPath(); g.arc(X, Y, PX * 0.45, 0, 6.3); g.fill(); }
    else if (o.kind === 'eoksae') { g.fillStyle = 'rgba(170,150,100,.6)'; g.fillRect(X - 1, Y - 2, 2, 4); }
  }
  // icon list (drawn on top, both maps)
  const icons = [];
  const icon = (x, y, ch, color, label) => icons.push({ x, y, ch, color, label });
  for (const o of map.objects) {
    if (o.kind === 'sintree') icon(o.x, o.y, '당', '#b8324a', '본향당');
    if (o.kind === 'bulteok') icon(o.x, o.y, '불', '#d8742a', '불턱');
    if (o.kind === 'clothesline') icon(o.x, o.y - 1, '옷', '#9a5a2a', '갈옷집');
    if (o.kind === 'dodaebul') icon(o.x, o.y, '등', '#c89a20', '도대불');
    if (o.kind === 'sign') icon(o.x, o.y, '·', '#6a5a40', null);
    if (o.kind === 'horse') icon(o.x, o.y, '말', '#7a5a3a', null);
  }
  if (map.lookout) icon(map.lookout[0] + 0.5, map.lookout[1] + 0.5, '望', '#5a7a3a', '오름 정상');
  for (const o of map.objects) if (o.kind === 'cavemouth') icon(o.x, o.y, '굴', '#e04a1a', '불의 신당 입구');
  if (map.cave) { icon(map.zones.column.x + 0.5, map.zones.column.y + 0.5, '火', '#e04a1a', '용암석주의 방'); icon(map.zones.boss.x, map.zones.boss.y, '蛇', '#6a2a8a', '김녕굴'); icon(map.zones.lake.x, map.zones.lake.y, '水', '#2a7a98', '용천동굴 호수'); }
  const sundeok = map.yards?.find((y) => y.id === 'sundeok'); if (sundeok) icon(sundeok.door.x, sundeok.door.y - 1, '집', '#3f7d8c', '할망 집');
  const GLYPH = { town: '城', village: '마', port: '포', oreum: '▲', beach: '해', forest: '숲', falls: '폭', cliff: '벼', sight: '★', beacon: '연', memorial: '·', valley: '골', maze: '미' };
  const COLOR = { town: '#7a2a1a', village: '#3f7d8c', port: '#2a6a78', oreum: '#6a5a2a', beach: '#b89a40', forest: '#2e5a32', falls: '#2a6aa8', cliff: '#5a4a3a', sight: '#a8324a', beacon: '#8a3a1a', memorial: '#555', valley: '#2e5a32', maze: '#7a5a2a' };
  if (map.open) for (const p of map.places) if (!(p.kind === 'oreum' && p.h < 90)) icon(p.x, p.y, GLYPH[p.kind] ?? '·', COLOR[p.kind] ?? '#555', p.name);
  for (const ex of map.exits ?? []) if (!ex.tiles) icon((ex.x0 + ex.x1 + 1) / 2, ex.y + (ex.y === 0 ? 0.6 : 0.4), ex.y === 0 ? '↑' : '↓', '#2a6a78', ex.label); else icon(ex.tiles[0][0] + 1, ex.tiles[0][1] + 0.5, ex.tiles[0][1] < 5 ? '↑' : '↓', '#2a6a78', ex.label);

  // ---------------------------------------------------------------- fog (unvisited) and the teal trail
  const fog = document.createElement('canvas'); fog.width = base.width; fog.height = base.height;
  const fg = fog.getContext('2d');
  const trail = document.createElement('canvas'); trail.width = base.width; trail.height = base.height;
  const tg = trail.getContext('2d');
  const key = `map_${mapName}`;
  const mem = saved.maps?.[mapName] ?? {};
  const seen = new Uint8Array(W * H);
  if (mem.seen) for (let i = 0; i < mem.seen.length; i++) seen[i] = mem.seen.charCodeAt(i) - 48;
  let full = !!mem.full || !!map.open; // the island map starts drawn (towers to reveal it come later)
  const path = mem.path ?? [];
  function drawFog() {
    fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, fog.width, fog.height);
    if (full) return;
    fg.fillStyle = '#efe3c6'; fg.fillRect(0, 0, fog.width, fog.height);
    fg.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (seen[y * W + x]) punch(x, y);
  }
  function punch(x, y) {
    const gr = fg.createRadialGradient((x + 0.5) * PX, (y + 0.5) * PX, 0, (x + 0.5) * PX, (y + 0.5) * PX, PX * 1.3);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fg.fillStyle = gr; fg.fillRect((x - 1) * PX, (y - 1) * PX, PX * 3, PX * 3);
  }
  function drawTrail() {
    tg.clearRect(0, 0, trail.width, trail.height);
    tg.strokeStyle = 'rgba(40,190,190,.85)'; tg.lineWidth = 2.2; tg.lineCap = tg.lineJoin = 'round';
    tg.shadowColor = 'rgba(120,255,240,.8)'; tg.shadowBlur = 4;
    tg.beginPath();
    for (let i = 0; i < path.length; i++) { const [x, y] = path[i], pv = path[i - 1]; const X = (x + 0.5) * PX, Y = (y + 0.5) * PX; if (!pv || Math.abs(pv[0] - x) + Math.abs(pv[1] - y) > 2) tg.moveTo(X, Y); else tg.lineTo(X, Y); }
    tg.stroke(); tg.shadowBlur = 0;
  }
  drawFog(); drawTrail();
  let lastTile = '';
  function reveal(cx, cy, r) {
    let changed = false;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || (x - cx) ** 2 + (y - cy) ** 2 > r * r || seen[y * W + x]) continue;
      seen[y * W + x] = 1; changed = true; if (!full) { fg.globalCompositeOperation = 'destination-out'; punch(x, y); }
    }
    return changed;
  }
  // 오름 전망대: the whole area washes in like ink spreading from the summit
  let spread = null;
  function revealAll(cx, cy) { if (full) return false; spread = { cx, cy, r: 0 }; return true; }

  // ---------------------------------------------------------------- DOM: minimap + big map
  const mini = document.createElement('canvas'); mini.id = 'minimap'; mini.width = mini.height = 168;
  document.body.appendChild(mini);
  const mg = mini.getContext('2d');
  const big = document.createElement('div'); big.id = 'bigmap'; big.className = 'hide';
  big.innerHTML = `<div class="sheet"><div class="hd"><b>${areaName}</b><span>할망이 그린 물질 지도</span></div><canvas></canvas><div class="legend"></div><small>M · Esc 닫기 · 지나온 길은 물빛 선으로 남는다</small></div>`;
  document.body.appendChild(big);
  const bc = big.querySelector('canvas'); bc.width = base.width; bc.height = base.height;
  const bg = bc.getContext('2d');
  big.querySelector('.legend').innerHTML = [...new Map(icons.filter((i) => i.label && i.ch.length === 1 && !'↑↓'.includes(i.ch)).map((i) => [i.label, i])).values()]
    .map((i) => `<span><i style="background:${i.color}">${i.ch}</i>${i.label}</span>`).join('');
  const isOpen = () => !big.classList.contains('hide');
  function open() { big.classList.remove('hide'); drawBig(); }
  function close() { big.classList.add('hide'); }
  mini.addEventListener('click', () => (isOpen() ? close() : open()));
  big.addEventListener('click', (e) => { if (e.target === big) close(); });

  function drawIcons(ctx, sx, sy, s, x0 = 0, y0 = 0, small = false) {
    for (const i of icons) {
      if (!full && !seen[Math.floor(i.y) * W + Math.floor(i.x)]) continue;
      const X = (i.x - x0) * s + sx, Y = (i.y - y0) * s + sy;
      if (i.ch === '·') { ctx.fillStyle = i.color; ctx.fillRect(X - 1.5, Y - 1.5, 3, 3); continue; }
      const r = small ? 7 : 8;
      ctx.fillStyle = i.color; ctx.beginPath(); ctx.arc(X, Y, r, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#fbf3e0'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `${small ? 9 : 10}px Galmuri9`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i.ch, X, Y + 0.5);
      if (!small && i.label && '↑↓'.includes(i.ch)) { ctx.fillStyle = '#2a4a58'; ctx.font = '11px Galmuri9'; ctx.fillText(i.label, X, Y + (i.ch === '↑' ? 16 : -16)); }
    }
  }
  function drawPlayer(ctx, X, Y, s) {
    const ang = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[player.dir];
    ctx.save(); ctx.translate(X, Y); ctx.rotate(ang);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1e6a78'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.7); ctx.lineTo(-s * 0.3, 0); ctx.lineTo(-s * 0.7, s * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawBig() {
    bg.clearRect(0, 0, bc.width, bc.height);
    bg.drawImage(base, 0, 0); bg.drawImage(fog, 0, 0); bg.drawImage(trail, 0, 0);
    // teal "water light" grid over the paper
    bg.strokeStyle = 'rgba(60,170,170,.12)'; bg.lineWidth = 1;
    for (let x = 0; x <= W; x += 4) { bg.beginPath(); bg.moveTo(x * PX, 0); bg.lineTo(x * PX, bc.height); bg.stroke(); }
    for (let y = 0; y <= H; y += 4) { bg.beginPath(); bg.moveTo(0, y * PX); bg.lineTo(bc.width, y * PX); bg.stroke(); }
    drawIcons(bg, 0, 0, PX);
    for (const e of getEnemies()) if (seen[Math.floor(e.y) * W + Math.floor(e.x)]) { bg.fillStyle = 'rgba(60,20,80,.8)'; bg.beginPath(); bg.arc(e.x * PX, e.y * PX, 3, 0, 6.3); bg.fill(); }
    const gl = goal();
    if (gl) { const X = gl.x * PX, Y = gl.y * PX, b = Math.sin(performance.now() / 250) * 2; star(bg, X, Y - b, 9); bg.fillStyle = '#8a2a1a'; bg.font = '12px Galmuri9'; bg.textAlign = 'center'; bg.fillText(gl.label, X, Y - 16 - b); }
    drawPlayer(bg, (player.fx + 0.5) * PX, (player.fy + 0.5) * PX, 7);
  }
  function star(g, X, Y, r) {
    g.save(); g.translate(X, Y); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = '#ffb02e'; g.strokeStyle = '#8a3a10'; g.lineWidth = 2; g.fill(); g.stroke(); g.restore();
  }
  // 이야기 목적지: inside the circle a bobbing star, outside it an arrow on the rim pointing the way
  function drawGoal(g, R, s, cx, cy) {
    const gl = goal(); if (!gl) return;
    const dx = (gl.x - cx) * s, dy = (gl.y - cy) * s, d = Math.hypot(dx, dy), t = performance.now() / 1000;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    g.save(); g.beginPath(); g.arc(R, R, R - 4, 0, 6.3); g.clip();
    // dashed guide line from you toward the goal
    g.setLineDash([5, 5]); g.lineDashOffset = -t * 20; g.strokeStyle = 'rgba(224,112,24,.85)'; g.lineWidth = 2.5;
    const L = Math.min(d, R - 14); g.beginPath(); g.moveTo(R, R); g.lineTo(R + (dx / (d || 1)) * L, R + (dy / (d || 1)) * L); g.stroke(); g.setLineDash([]);
    g.restore();
    if (d < R - 16) {
      g.fillStyle = `rgba(255,176,46,${0.25 + 0.35 * pulse})`; g.beginPath(); g.arc(R + dx, R + dy, 10 + 6 * pulse, 0, 6.3); g.fill();
      star(g, R + dx, R + dy - Math.abs(Math.sin(t * 4)) * 3, 10);
    } else {
      const a = Math.atan2(dy, dx), rr = R - 15 + pulse * 3;
      g.save(); g.translate(R + Math.cos(a) * rr, R + Math.sin(a) * rr); g.rotate(a);
      g.shadowColor = 'rgba(255,160,40,.95)'; g.shadowBlur = 10 + 8 * pulse;
      g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -11); g.lineTo(-3, 0); g.lineTo(-9, 11); g.closePath();
      g.fillStyle = '#ffb02e'; g.strokeStyle = '#7a2e08'; g.lineWidth = 2.5; g.fill(); g.stroke(); g.restore();
    }
    g.font = '12px Galmuri11'; g.textAlign = 'center'; const label = `★ ${gl.label}`, w = g.measureText(label).width + 14;
    g.fillStyle = 'rgba(122,46,8,.92)'; g.beginPath(); g.roundRect(R - w / 2, 2 * R - 32, w, 19, 9); g.fill();
    g.fillStyle = '#ffe2a8'; g.fillText(label, R, 2 * R - 18);
  }

  function drawMini() {
    const s = 5, R = mini.width / 2, cx = player.fx + 0.5, cy = player.fy + 0.5;
    mg.clearRect(0, 0, mini.width, mini.height);
    mg.save(); mg.beginPath(); mg.arc(R, R, R - 4, 0, 6.3); mg.clip();
    mg.fillStyle = '#efe3c6'; mg.fillRect(0, 0, mini.width, mini.height);
    const sx = R - cx * s, sy = R - cy * s;
    mg.imageSmoothingEnabled = false;
    mg.drawImage(base, sx, sy, W * s, H * s); mg.drawImage(fog, sx, sy, W * s, H * s); mg.drawImage(trail, sx, sy, W * s, H * s);
    drawIcons(mg, R, R, s, cx, cy, true);
    for (const n of npcs) { const X = R + (n.actor.fx + 0.5 - cx) * s, Y = R + (n.actor.fy + 0.5 - cy) * s; mg.fillStyle = '#f4b860'; mg.strokeStyle = '#5a4020'; mg.beginPath(); mg.arc(X, Y, 3, 0, 6.3); mg.fill(); mg.stroke(); }
    for (const e of getEnemies()) { const X = R + (e.x - cx) * s, Y = R + (e.y - cy) * s; mg.fillStyle = 'rgba(70,20,90,.85)'; mg.beginPath(); mg.arc(X, Y, 3, 0, 6.3); mg.fill(); }
    drawPlayer(mg, R, R, 7);
    mg.restore();
    drawGoal(mg, R, s, cx, cy);
    // rim: teal water-light ring
    mg.strokeStyle = '#2a4a58'; mg.lineWidth = 4; mg.beginPath(); mg.arc(R, R, R - 4, 0, 6.3); mg.stroke();
    mg.strokeStyle = 'rgba(140,240,224,.9)'; mg.lineWidth = 1.5; mg.beginPath(); mg.arc(R, R, R - 7, 0, 6.3); mg.stroke();
    mg.fillStyle = '#2a4a58'; mg.font = '10px Galmuri9'; mg.textAlign = 'center'; mg.fillText('북', R, 15);
  }

  let acc = 0;
  function update(dt) {
    const k = `${player.tx},${player.ty}`;
    if (k !== lastTile) {
      lastTile = k;
      reveal(player.tx, player.ty, 5);
      const last = path[path.length - 1];
      if (!last || last[0] !== player.tx || last[1] !== player.ty) { path.push([player.tx, player.ty]); if (path.length > 4000) path.shift(); drawTrail(); }
    }
    if (spread) {
      spread.r += dt * 18;
      reveal(spread.cx, spread.cy, Math.floor(spread.r));
      if (spread.r > Math.hypot(W, H)) { full = true; spread = null; drawFog(); }
    }
    acc += dt;
    if (acc > 0.1) { acc = 0; drawMini(); if (isOpen()) drawBig(); }
  }
  function save() {
    let s = ''; for (let i = 0; i < seen.length; i++) s += seen[i];
    return { ...(saved.maps ?? {}), [mapName]: { seen: s, full, path: path.slice(-1500) } };
  }
  drawMini();
  return { update, open, close, isOpen, toggle: () => (isOpen() ? close() : open()), revealAll, save, isFull: () => full };
}
