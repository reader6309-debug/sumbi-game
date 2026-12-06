// 지도: 할망이 한지에 그린 물질 지도 위에 청록색 물빛 선이 겹쳐 뜬다 (기획안).
// 걸어 다닌 곳만 먹으로 드러나고, 지나온 길은 물빛 선으로 남는다. 오름 전망대에 오르면 그 지역 전체가
// 먹물 번지듯 그려진다. 오른쪽 위 둥근 미니맵, 클릭하거나 M을 누르면 큰 지도.
import { T, WATER } from './map.js';
import { paintIsland, layoutLabels, badge, inkText, compass, PLACE_STYLE } from './islandmap.js';

let PX = 8; // px per tile on the big map (1 on the open island)
const INK = {
  [T.DEEP]: '#8fbcc0', [T.SEA]: '#a8cec8', [T.SHALLOW]: '#c4ddd0', [T.SAND]: '#eadcb4', [T.ROCK]: '#a89c88',
  [T.GRASS]: '#cfcfa0', [T.PATH]: '#b89c74', [T.YARD]: '#dccca4', [T.SOIL]: '#8c7a62', [T.FIELD]: '#a8986e',
};
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function createMapUI({ map, W, H, player, saved, mapName, areaName, npcs = [], getEnemies = () => [], goal = () => null, region = () => null, extraIcons = () => [] }) {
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
    const C = {}; for (const [k, v] of Object.entries(INK)) C[k] = hex(v); C[T.FOREST] = hex('#9aaa7c'); C[T.MEADOW] = hex('#d8cc98'); C[T.ALPINE] = hex('#b8b8a0'); C[T.ICE] = hex('#cfe0ea');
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
  // on the island the places are names on the paper (see drawIsland); the badges stay for the things you go to
  for (const ex of map.exits ?? []) if (!ex.tiles) icon((ex.x0 + ex.x1 + 1) / 2, ex.y + (ex.y === 0 ? 0.6 : 0.4), ex.y === 0 ? '↑' : '↓', '#2a6a78', ex.label); else icon(ex.tiles[0][0] + 1, ex.tiles[0][1] + 0.5, ex.tiles[0][1] < 5 ? '↑' : '↓', '#2a6a78', ex.label);

  // ---------------------------------------------------------------- fog (unvisited) and the teal trail
  const fog = document.createElement('canvas'); fog.width = base.width; fog.height = base.height;
  const fg = fog.getContext('2d');
  const trail = document.createElement('canvas'); trail.width = base.width; trail.height = base.height;
  const tg = trail.getContext('2d');
  const key = `map_${mapName}`;
  const mem = saved.maps?.[mapName] ?? {};
  const seen = new Uint8Array(W * H);
  if (mem.seen && !map.open) for (let i = 0; i < mem.seen.length; i++) seen[i] = mem.seen.charCodeAt(i) - 48;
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
  big.innerHTML = map.open
    ? `<div class="sheet isle"><div class="hd"><b>탐라 · 제주 전도</b><span>할망이 그린 물질 지도</span></div><div class="body"><canvas class="main"></canvas><div class="side"><div class="here"></div><canvas class="near"></canvas><div class="legend"></div></div></div><small>Tab 닫기 · 지나온 길은 물빛 선으로 남는다 · 붉은 별은 지금 할 일</small></div>`
    : `<div class="sheet"><div class="hd"><b>${areaName}</b><span>할망이 그린 물질 지도</span></div><canvas></canvas><div class="legend"></div><small>Tab 닫기 · 지나온 길은 물빛 선으로 남는다</small></div>`;
  document.body.appendChild(big);
  const bc = big.querySelector('canvas'); bc.width = base.width; bc.height = base.height;
  const bg = bc.getContext('2d');
  big.querySelector('.legend').innerHTML = [...new Map(icons.filter((i) => i.label && i.ch.length === 1 && !'↑↓'.includes(i.ch)).map((i) => [i.label, i])).values()]
    .map((i) => `<span><i style="background:${i.color}">${i.ch}</i>${i.label}</span>`).join('');
  const isOpen = () => !big.classList.contains('hide');
  function open() { big.classList.remove('hide'); if (map.open) sizeIsland(); drawBig(); }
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
    if (map.open) { drawIsland(); return; }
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
    // the name tag always sits inside the round map: the full name if it fits, else just the place, else smaller, else cut short
    const top = 2 * R - 42, hgt = 19, inner = R - 6, lowY = top + hgt - 4 - R; // its lowest straight edge is the narrowest part
    const room = 2 * Math.sqrt(Math.max(0, inner * inner - lowY * lowY)) - 6;
    const place = String(gl.label).split(' · ')[0];
    let label = `★ ${gl.label}`, size = 12;
    const fits = () => { g.font = `${size}px Galmuri11`; return g.measureText(label).width + 14 <= room; };
    if (!fits()) { label = `★ ${place}`; if (!fits()) { size = 10; if (!fits()) { while (label.length > 3 && !fits()) label = label.slice(0, -1); label = label.replace(/\s+$/, '') + '…'; } } }
    g.font = `${size}px Galmuri11`; g.textAlign = 'center'; const w = Math.min(room, g.measureText(label).width + 14);
    g.fillStyle = 'rgba(122,46,8,.92)'; g.beginPath(); g.roundRect(R - w / 2, top, w, hgt, 9); g.fill();
    g.fillStyle = '#ffe2a8'; g.fillText(label, R, top + 14 - (12 - size) / 2);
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

  // ---------------------------------------------------------------- 제주 전도 (열린 섬): 섬 전체 한 장 + 옆에 지금 있는 곳 크게
  let isle = null; // { k, art, labels, w, h }
  const ISLE_ICON = { home: ['집', '#3f7d8c', '할망 집'], dang: ['당', '#b8324a', '신당'], cave: ['굴', '#e04a1a', '굴 입구'], boss: ['鬼', '#4a2a6a', '검은 숨의 큰 것'], done: ['金', '#c8962a', '깨어난 신'], bulteok: ['불', '#d8742a', '불턱'], market: ['장', '#9a5a2a', '장터'], memorial: ['花', '#5a5a66', '추모의 자리'], mdone: ['花', '#9a9aa8', '추모한 자리'], gate: ['門', '#8a3ad8', '이세계의 문'] };
  function sizeIsland() {
    const mc = big.querySelector('canvas.main');
    const availW = Math.max(600, innerWidth * 0.94 - 340), availH = Math.max(380, innerHeight * 0.88 - 90);
    const k = Math.min(availW / W, availH / H), w = Math.round(W * k), h = Math.round(H * k);
    if (isle && Math.abs(isle.k - k) < 1e-3) return;
    const art = paintIsland(map, k);
    mc.width = w; mc.height = h; mc.style.width = `${w}px`; mc.style.height = `${h}px`;
    // 큰 글씨는 고을(제주목 · 정의현 · 대정현)과 한라산, 작은 글씨는 이름난 곳만 — 잔글씨로 덮지 않는다
    const T2 = (lat, lon) => [(lon - 126.135) * 2324.1834, (33.575 - lat) * 2773.75];
    const REG = [['제 주 목', 33.462, 126.56], ['정 의 현', 33.345, 126.83], ['대 정 현', 33.285, 126.30]];
    const list = [{ text: '한 라 산', x: map.summit[0], y: map.summit[1] + 82, font: '700 18px Galmuri11', size: 18, color: '#3a2a1a', r: 2 }];
    for (const [t, la, lo] of REG) { const [x, y] = T2(la, lo); list.push({ text: t, x, y, font: '700 22px Galmuri11', size: 22, color: 'rgba(92,64,34,.62)', r: 0, region: true }); }
    const PRI = { town: 0, sight: 1, falls: 2, valley: 2, maze: 3, forest: 4, village: 5, oreum: 6 };
    const FONT = { town: '700 12px Galmuri11', village: '11px Galmuri9', sight: '12px Galmuri11', oreum: '10px Galmuri9', forest: '11px Galmuri9' };
    const COL = { town: '#5a1a10', village: '#1e4a58', sight: '#7a1a2a', oreum: '#5a4420', falls: '#1a4a7a', forest: '#2a4a2a', valley: '#2a4a2a', maze: '#5a3a1a' };
    const near = (p) => Math.hypot(p.x - player.fx, p.y - player.fy) < 260;
    for (const p of [...map.places].filter((q) => (PRI[q.kind] != null) && !(q.kind === 'oreum' && (q.h ?? 0) < 100) && !(q.kind === 'village' && !near(q) && !/하도|김녕/.test(q.name))).sort((a, b) => (PRI[a.kind] ?? 9) - (PRI[b.kind] ?? 9))) {
      const f = FONT[p.kind] ?? '11px Galmuri9';
      list.push({ text: p.name.split(' · ')[0], x: p.x, y: p.y + (p.kind === 'oreum' ? 3 : 0), font: f, size: parseInt(f.match(/(\d+)px/)[1], 10), color: COL[p.kind] ?? '#4a3a28', kind: p.kind === 'oreum' ? null : p.kind, r: p.kind === 'oreum' ? 2 : 4 });
    }
    for (const s2 of map.islets ?? []) list.push({ text: s2.name, x: s2.xy[0], y: s2.xy[1], font: '11px Galmuri9', size: 11, color: '#2a5058', r: 5 });
    const tmp = document.createElement('canvas').getContext('2d');
    const { out } = layoutLabels(tmp, list, k, w, h);
    isle = { k, art, labels: out, w, h };
  }
  function islandIcons() { // the things you go to: home, shrines, the cave, the great ones (and the gold of the ones already woken)
    const L = [];
    const home = map.yards?.find((y) => y.id === 'sundeok'); if (home) L.push({ x: home.door.x, y: home.door.y - 1, t: 'home' });
    for (const o of map.objects) { if (o.kind === 'sintree' || o.kind === 'altar') L.push({ x: o.x, y: o.y, t: 'dang' }); if (o.kind === 'bulteok') L.push({ x: o.x, y: o.y, t: 'bulteok' }); }
    for (const e of map.exits ?? []) if (e.to === 'cave') { const [x, y] = e.tiles[0]; L.push({ x, y, t: 'cave' }); }
    for (const q of extraIcons()) L.push(q);
    return L;
  }
  function drawIsland() {
    if (!isle) sizeIsland();
    const { k, art, labels, w, h } = isle, mc = big.querySelector('canvas.main'), g2 = mc.getContext('2d');
    g2.clearRect(0, 0, w, h); g2.drawImage(art, 0, 0);
    // the teal water-light grid, like the village map
    g2.strokeStyle = 'rgba(60,170,170,.10)'; g2.lineWidth = 1;
    for (let x = 0; x <= w; x += 48) { g2.beginPath(); g2.moveTo(x + 0.5, 0); g2.lineTo(x + 0.5, h); g2.stroke(); }
    for (let y = 0; y <= h; y += 48) { g2.beginPath(); g2.moveTo(0, y + 0.5); g2.lineTo(w, y + 0.5); g2.stroke(); }
    g2.imageSmoothingEnabled = true; g2.drawImage(trail, 0, 0, w, h);
    for (const L of labels) { // small ink dot at the place, its name beside it
      if (L.region) { inkText(g2, L.text, L.x * k, L.y * k, L.font, L.color, 'rgba(244,234,210,.5)'); continue; }
      if (L.kind) { g2.fillStyle = PLACE_STYLE[L.kind]?.c ?? '#4a3a28'; g2.beginPath(); g2.arc(L.x * k, L.y * k, L.kind === 'town' ? 3 : 2, 0, 6.3); g2.fill(); }
      inkText(g2, L.text, L.X, L.Y, L.font, L.color);
    }
    const seenIcon = new Set();
    for (const q of islandIcons()) { const key = `${q.t}${Math.round(q.x / 6)},${Math.round(q.y / 6)}`; if (seenIcon.has(key)) continue; seenIcon.add(key); const [ch, c] = ISLE_ICON[q.t]; badge(g2, q.x * k, q.y * k, ch, c, 8); }
    compass(g2, 62, 70, 24);
    const gl = goal();
    if (gl) { const X = gl.x * k, Y = gl.y * k, b = Math.sin(performance.now() / 250) * 2; star(g2, X, Y - b, 10); inkText(g2, gl.label, X, Y - 18 - b, '12px Galmuri11', '#8a2a1a'); }
    drawPlayer(g2, (player.fx + 0.5) * k, (player.fy + 0.5) * k, 8);
    // where you are, larger
    const nc = big.querySelector('canvas.near'), ng = nc.getContext('2d'), S = 4, N = 70;
    if (nc.width !== N * S) { nc.width = nc.height = N * S; }
    const cx = player.fx + 0.5, cy = player.fy + 0.5;
    ng.imageSmoothingEnabled = false; ng.fillStyle = '#efe3c6'; ng.fillRect(0, 0, N * S, N * S);
    ng.drawImage(base, cx - N / 2, cy - N / 2, N, N, 0, 0, N * S, N * S);
    ng.imageSmoothingEnabled = true; ng.drawImage(trail, cx - N / 2, cy - N / 2, N, N, 0, 0, N * S, N * S);
    drawIcons(ng, N * S / 2, N * S / 2, S, cx, cy, true);
    for (const q of islandIcons()) { const X = (q.x - cx) * S + N * S / 2, Y = (q.y - cy) * S + N * S / 2; if (X > -10 && Y > -10 && X < N * S + 10 && Y < N * S + 10) { const [ch, c] = ISLE_ICON[q.t]; badge(ng, X, Y, ch, c, 8); } }
    for (const n of npcs) { const X = (n.actor.fx + 0.5 - cx) * S + N * S / 2, Y = (n.actor.fy + 0.5 - cy) * S + N * S / 2; ng.fillStyle = '#f4b860'; ng.strokeStyle = '#5a4020'; ng.beginPath(); ng.arc(X, Y, 3.5, 0, 6.3); ng.fill(); ng.stroke(); }
    drawPlayer(ng, N * S / 2, N * S / 2, 8);
    const r = region(); const here = big.querySelector('.here');
    const hv = r ? `<small>${r.county}</small><b>${r.name}</b>` : '';
    if (here.dataset.v !== hv) { here.innerHTML = hv; here.dataset.v = hv; }
    const leg = big.querySelector('.legend');
    if (!leg.dataset.done) { leg.dataset.done = '1'; leg.innerHTML = Object.values(ISLE_ICON).map(([ch, c, n]) => `<span><i style="background:${c}">${ch}</i>${n}</span>`).join('') + '<span><i class="star">★</i>지금 할 일</span><span><i class="trail"></i>지나온 길</span>'; }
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
    if (map.open) return { ...(saved.maps ?? {}), [mapName]: { full: true, path: path.slice(-1500) } }; // the island is drawn whole: no fog to keep (a 2.6M-tile string would not fit in a save)
    let s = ''; for (let i = 0; i < seen.length; i++) s += seen[i];
    return { ...(saved.maps ?? {}), [mapName]: { seen: s, full, path: path.slice(-1500) } };
  }
  drawMini();
  return { update, open, close, isOpen, toggle: () => (isOpen() ? close() : open()), revealAll, save, isFull: () => full };
}
