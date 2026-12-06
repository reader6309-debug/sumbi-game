// 섬의 신당들: 저마다 다른 머리 쓰는 시험 (IQ · 창의력 문제처럼). 실제 제주의 당 이름과 자리.
//  · 송당 본향당 — 그림 규칙 찾기: 아홉 칸 중 빈 칸에 들어갈 그림을 고른다 (세 판)
//  · 와흘 본향당 — 맷돌 옮기기: 큰 맷돌은 작은 맷돌 위에 못 얹는다 (하노이의 탑)
//  · 세화 천자또산신당 — 저울: 정해진 수의 돌로 왼쪽 접시와 무게를 맞춘다
//  · 토산 여드렛당 — 물허벅: 8되 · 5되 · 3되 허벅으로 물을 4되씩 나눈다
//  · 서귀포 본향당 — 돌하르방 돌리기: 하나를 돌리면 양옆도 함께 돈다. 넷 다 당을 보게
//  · 차귀당 — 한붓그리기: 돌판을 한 번씩만 밟아 모두 밝힌다
//  · 광양당 — 돌탑 수열: 쌓인 돌의 규칙을 찾아 마지막 탑을 쌓는다 (세 판)
// 모든 당은 돌담을 두르고 신목에 물색 천을 걸었다. 풀면 숨결 하나와 몸을 키울 힘(체력 반 칸 또는 숨 한 칸).
import * as THREE from 'three';
import { Vox, voxMesh, meshVox, voxMat } from './voxel.js';
import * as VM from './voxmodels.js';
import { WATER, T } from './map.js';
import { toTile } from './jeju.js';
import { sfx } from './audio.js';

const E = 1 / 8, S16 = 1 / 16;
const BAS = [0x3a3e46, 0x4c515c, 0x5c626e, 0x6e7582];
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const rnd = (a, b) => a + Math.random() * (b - a);

export const ISLAND_SHRINES = [
  { id: 'songdang', name: '송당 본향당', lat: 33.4627, lon: 126.7826, kind: 'matrix', lore: '제주 신들의 어머니 백주또를 모신 당. 섬의 당 가운데 으뜸이다.' },
  { id: 'wahul', name: '와흘 본향당', lat: 33.4930, lon: 126.6420, kind: 'hanoi', lore: '늙은 팽나무 신목이 마을을 굽어보는 당.' },
  { id: 'sehwa', name: '세화 천자또산신당', lat: 33.5205, lon: 126.8540, kind: 'scale', lore: '바다와 산을 함께 다스리는 천자또를 모신 당.' },
  { id: 'tosan', name: '토산 여드렛당', lat: 33.3270, lon: 126.8420, kind: 'jugs', lore: '여드레마다 제를 올리던, 뱀 신을 모신 당.' },
  { id: 'seogwi', name: '서귀포 본향당', lat: 33.2600, lon: 126.5560, kind: 'statues', lore: '바람운과 고산국, 서귀포를 지키는 신들의 당.' },
  { id: 'chagwi', name: '차귀당', lat: 33.3060, lon: 126.1760, kind: 'path', lore: '옛 책에도 이름이 남은 대정 땅 서쪽 끝의 당. 차귀도를 마주 본다.' },
  { id: 'gwangyang', name: '광양당', lat: 33.5020, lon: 126.5380, kind: 'stacks', lore: '한라산 신을 모시던 제주목의 옛 당. 옛 책에 이름이 남았다.' },
];

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, c, redraw: (fn) => { fn(c.getContext('2d'), w, h); t.needsUpdate = true; } }; }
function stoneFace(g, w, h) { g.fillStyle = '#50545c'; g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 60; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(20,22,26,.45)' : 'rgba(150,156,166,.2)'; const z = 2 + Math.random() * 4; g.fillRect(Math.random() * w, Math.random() * h, z, z); } }

export function createIslandShrines(ctx) {
  const { scene, map, world, player, bag } = ctx;
  const done = ctx.saved.shrines ?? {};
  const { W, H } = map;
  const surf = (x, y) => map.surface(x, y);
  const sites = [];
  map.keep ??= new Uint8Array(W * H);

  // ------------------------------------------------------------ the ground of a 당: flat, walled with 돌담, a 신목 and an altar
  function findSpot(lat, lon) {
    const [tx, ty] = toTile(lat, lon);
    let best = null, bs = 1e9;
    for (let dy = -40; dy <= 40; dy += 2) for (let dx = -40; dx <= 40; dx += 2) {
      const cx = Math.round(tx + dx), cy = Math.round(ty + dy); let ok = true, lo = 1e9, hi = -1e9;
      for (let y = -7; y <= 7 && ok; y++) for (let x = -7; x <= 7; x++) {
        const X = cx + x, Y = cy + y; if (!map.inb(X, Y)) { ok = false; break; }
        const i = map.idx(X, Y); if (WATER(map.typ[i]) || map.distMask?.[i]) { ok = false; break; }
        const e = map.elev[i]; lo = Math.min(lo, e); hi = Math.max(hi, e);
      }
      if (!ok || map.houses?.some((hh) => hh.x < cx + 9 && hh.x + hh.w > cx - 9 && hh.y < cy + 9 && hh.y + hh.d > cy - 9)) continue;
      const cost = (hi - lo) * 4 + Math.hypot(dx, dy) * 0.03; if (cost < bs) { bs = cost; best = [cx, cy]; }
    }
    return best;
  }
  function settle(cx, cy) { // flatten the ground under the 당 and clear it of walls, trees and stones
    let sum = 0, n = 0; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { sum += map.elev[map.idx(cx + x, cy + y)]; n++; }
    const flat = sum / n;
    for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) {
      const X = cx + x, Y = cy + y; if (!map.inb(X, Y)) continue; const i = map.idx(X, Y), d = Math.hypot(x, y);
      if (WATER(map.typ[i])) continue;
      if (d <= 7.5) { map.elev[i] = flat; map.keep[i] = 1; map.wallBits[i] = 0; map.solidBits[i] = 0; if (!map.road[i]) map.typ[i] = d < 6.2 ? T.YARD : T.GRASS; } // swept earth inside the 돌담
      else if (d <= 11) { const k = (d - 7.5) / 3.5, s = k * k * (3 - 2 * k); map.elev[i] = flat + (map.elev[i] - flat) * s; if (d < 9) { map.keep[i] = 1; map.wallBits[i] = 0; } }
    }
  }
  function enclosure(cx, cy) { // a low ring of 돌담, open to the south
    const v = new Vox();
    for (let a = 0; a < 360; a += 3) {
      const r = a * Math.PI / 180, x = Math.round(cx + Math.cos(r) * 6.5), y = Math.round(cy + Math.sin(r) * 6.5);
      if (Math.sin(r) > 0.9) continue; // the way in
      const k = `${x},${y}`; if (world.solids.has(k)) continue;
      VM.addWallTile(v, x, y, { base: Math.round(surf(x + 0.5, y + 0.5) * 8) - 2, courses: 4 }); world.solids.add(k);
    }
    const m = new THREE.Mesh(meshVox(v, E, [0, 0, 0]), voxMat); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  const put = (m, x, y, dy = 0) => { m.position.set(x + 0.5, surf(x + 0.5, y + 0.5) + dy, y + 0.5); scene.add(m); return m; };
  const block = (x, y) => world.solids.add(`${x},${y}`);
  function sayIntro(site, lines, after) { ctx.say(site.name, [[site.lore, ''], ...lines], after); }
  function solved(site, words) {
    if (done[site.id]) return; done[site.id] = true;
    sfx('chime'); ctx.shake?.(0.25);
    for (let i = 0; i < 24; i++) ctx.spark?.(new THREE.Vector3(site.cx + 0.5 + rnd(-1, 1), surf(site.cx + 0.5, site.cy - 4.5) + rnd(1, 3), site.cy - 4 + rnd(-1, 1)), 1, 'holy');
    setTimeout(() => ctx.say(site.name, words, () => ctx.reward(site)), 500);
  }

  // ------------------------------------------------------------ the seven tests
  const P = {};
  // 1. 그림 규칙 찾기 (송당): a big basalt tablet of 3×3 pictures, the last one missing; four answer stones before it
  P.matrix = (site) => {
    const { cx, cy } = site;
    const SH = ['circle', 'square', 'tri'], FILL = ['empty', 'half', 'full'];
    const rounds = [
      { cell: (r, c) => ({ shape: SH[c], n: r + 1, fill: 'full', rot: 0 }) }, // columns change the shape, rows the count
      { cell: (r, c) => ({ shape: 'arrow', n: 1, fill: 'full', rot: (r * 3 + c) % 4 }) }, // the arrow turns a quarter each step
      { cell: (r, c) => ({ shape: SH[(r + c) % 3], n: 1, fill: FILL[(c + 2 * r) % 3], rot: 0 }) }, // every row a new order of shapes and fills (a Latin square of both)
    ];
    const st = { round: done[site.id] ? 3 : 0, opts: [], right: 0 };
    function glyph(g, X, Y, s, q, ink = '#e8e4da') {
      g.save(); g.translate(X, Y); g.rotate(q.rot * Math.PI / 2);
      const drawOne = (ox, oy, ss) => {
        g.beginPath();
        if (q.shape === 'circle') g.arc(ox, oy, ss, 0, 6.3);
        else if (q.shape === 'square') g.rect(ox - ss, oy - ss, ss * 2, ss * 2);
        else if (q.shape === 'tri') { g.moveTo(ox, oy - ss * 1.1); g.lineTo(ox + ss, oy + ss * 0.8); g.lineTo(ox - ss, oy + ss * 0.8); g.closePath(); }
        else { g.moveTo(ox, oy - ss * 1.2); g.lineTo(ox + ss * 0.8, oy); g.lineTo(ox + ss * 0.3, oy); g.lineTo(ox + ss * 0.3, oy + ss * 1.1); g.lineTo(ox - ss * 0.3, oy + ss * 1.1); g.lineTo(ox - ss * 0.3, oy); g.lineTo(ox - ss * 0.8, oy); g.closePath(); }
        g.lineWidth = Math.max(3, ss * 0.22); g.strokeStyle = ink; g.stroke();
        if (q.fill === 'full') { g.fillStyle = ink; g.fill(); }
        else if (q.fill === 'half') { g.save(); g.clip(); g.fillStyle = ink; g.fillRect(ox - ss * 1.3, oy, ss * 2.6, ss * 1.4); g.restore(); }
      };
      const offs = q.n === 1 ? [[0, 0]] : q.n === 2 ? [[-s * 0.45, 0], [s * 0.45, 0]] : [[-s * 0.5, s * 0.35], [s * 0.5, s * 0.35], [0, -s * 0.45]];
      for (const [ox, oy] of offs) drawOne(ox, oy, q.n === 1 ? s * 0.55 : s * 0.3);
      g.restore();
    }
    const board = tex(512, 512, () => {});
    const tablet = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 0.35), [0, 0, 0, 0, 0, 0].map((_, i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: board.t, roughness: 1 }) : new THREE.MeshStandardMaterial({ color: 0x4c515c, roughness: 1 }))));
    slab.position.y = 1.55; slab.rotation.x = -0.12; slab.castShadow = true; tablet.add(slab);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 0.8), new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 1 })); foot.position.y = 0.12; tablet.add(foot);
    put(tablet, cx, cy - 3); for (let x = -1; x <= 1; x++) block(cx + x, cy - 3);
    const stones = [-3, -1, 1, 3].map((dx) => { const t2 = tex(256, 256, () => {}); const m = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.22), [0, 0, 0, 0, 0, 0].map((_, i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: t2.t, roughness: 1 }) : new THREE.MeshStandardMaterial({ color: 0x5c626e, roughness: 1 })))); b.position.y = 0.55; b.rotation.x = -0.25; b.castShadow = true; m.add(b); put(m, cx + dx, cy + 1); block(cx + dx, cy + 1); return { m, t2, x: cx + dx, y: cy + 1 }; });
    function draw() {
      const R = rounds[Math.min(st.round, 2)];
      board.redraw((g, w, h) => {
        stoneFace(g, w, h); g.strokeStyle = 'rgba(20,20,24,.8)'; g.lineWidth = 6;
        for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(16 + i * 160, 16); g.lineTo(16 + i * 160, h - 16); g.stroke(); g.beginPath(); g.moveTo(16, 16 + i * 160); g.lineTo(w - 16, 16 + i * 160); g.stroke(); }
        g.strokeRect(16, 16, w - 32, h - 32);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          if (r === 2 && c === 2 && st.round < 3) { g.fillStyle = '#d8b050'; g.font = '700 90px Galmuri11'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 16 + 80 + c * 160, 16 + 84 + r * 160); continue; }
          glyph(g, 16 + 80 + c * 160, 16 + 80 + r * 160, 60, R.cell(r, c), st.round >= 3 ? '#f0d890' : '#e8e4da');
        }
      });
      // the answer: the right one and three that break exactly one rule
      const ans = R.cell(2, 2), wrong = [
        { ...ans, shape: ans.shape === 'arrow' ? 'arrow' : SH[(SH.indexOf(ans.shape) + 1) % 3], rot: ans.shape === 'arrow' ? (ans.rot + 1) % 4 : ans.rot },
        { ...ans, n: ans.shape === 'arrow' ? 1 : (ans.n % 3) + 1, rot: ans.shape === 'arrow' ? (ans.rot + 2) % 4 : ans.rot },
        { ...ans, fill: ans.shape === 'arrow' ? 'full' : FILL[(FILL.indexOf(ans.fill) + 1) % 3], rot: ans.shape === 'arrow' ? (ans.rot + 3) % 4 : ans.rot },
      ];
      st.right = Math.floor(Math.random() * 4); st.opts = [];
      let w = 0; for (let i = 0; i < 4; i++) st.opts.push(i === st.right ? ans : wrong[w++]);
      stones.forEach((s, i) => s.t2.redraw((g, ww, hh) => { stoneFace(g, ww, hh); g.strokeStyle = '#2a2c30'; g.lineWidth = 8; g.strokeRect(6, 6, ww - 12, hh - 12); if (st.round < 3) glyph(g, ww / 2, hh / 2, 80, st.opts[i]); }));
    }
    draw();
    return {
      act(fx, fy) {
        const s = stones.findIndex((q) => q.x === fx && q.y === fy); if (s < 0) return false;
        if (done[site.id]) { ctx.toast('돌판의 그림이 금빛으로 빛난다.'); return true; }
        if (s === st.right) { sfx('pick'); st.round++; if (st.round >= 3) { draw(); solved(site, [['세 판의 그림이 모두 맞아 들었다.', ''], ['"모든 것엔 차례가 있고 규칙이 있다. 그걸 읽는 눈을 잃지 마라."', '— 백주또의 목소리를 닮은 바람']]); } else { ctx.toast(`맞았다 · ${st.round} / 3`, '돌판의 그림이 바뀐다'); draw(); } }
        else { sfx('hurt'); ctx.shake?.(0.1); ctx.toast('돌판이 묵묵하다.', '가로줄과 세로줄이 각각 무엇을 바꾸는지 보자'); draw(); }
        return true;
      },
      intro: ['돌판의 아홉 칸 가운데 마지막 칸이 비었다. 앞에 놓인 네 돌 가운데 그 칸에 들어갈 그림을 골라 E.', '세 판을 모두 맞히면 당이 깨어난다.'],
    };
  };
  // 2. 맷돌 옮기기 (와흘): four millstones on the left post, carry them all to the right; never a bigger one on a smaller one
  P.hanoi = (site) => {
    const { cx, cy } = site, posts = [-3, 0, 3].map((dx) => ({ x: cx + dx, y: cy - 1, stack: [] }));
    const disc = (r) => { const v = new Vox(); const R = r * 8; for (let y = 0; y < 2; y++) v.ball(0, y + 0.5, 0, R, 0.55, R, (X, Y, Z) => (X * X + Z * Z < 2 ? 0x2a2c30 : BAS[Math.floor(h3(X, Y, Z) * 4)])); return voxMesh(v, S16, [0, 0, 0]); };
    const sizes = [1.0, 0.82, 0.64, 0.46];
    const discs = sizes.map((r, i) => ({ i, m: disc(r) }));
    for (const p of posts) { const v = new Vox(); v.box(0, 0, 0, 0, 17, 0, 0x6a4428); v.box(-2, 0, -2, 2, 0, 2, 0x4a2e1c); const m = voxMesh(v, S16, [0, 0, 0]); put(m, p.x, p.y); block(p.x, p.y); }
    const st = { held: null, moves: 0 };
    if (done[site.id]) posts[2].stack = [0, 1, 2, 3]; else posts[0].stack = [0, 1, 2, 3];
    discs.forEach((d) => scene.add(d.m));
    function lay() { for (const p of posts) p.stack.forEach((i, k) => { const m = discs[i].m; m.position.set(p.x + 0.5, surf(p.x + 0.5, p.y + 0.5) + 0.02 + k * 0.135, p.y + 0.5); }); }
    lay();
    return {
      act(fx, fy) {
        const p = posts.find((q) => q.x === fx && q.y === fy) ?? posts.find((q) => Math.hypot(q.x - player.tx, q.y - player.ty) < 1.2); if (!p) return false;
        if (done[site.id]) { ctx.toast('맷돌 네 개가 오른쪽 기둥에 가지런하다.'); return true; }
        if (st.held == null) { if (!p.stack.length) { ctx.toast('빈 기둥이다.'); return true; } st.held = p.stack.pop(); sfx('pick'); }
        else {
          const top = p.stack[p.stack.length - 1];
          if (top != null && top > st.held) { sfx('hurt'); ctx.toast('작은 맷돌 위에 큰 맷돌은 얹을 수 없다.', ''); return true; }
          p.stack.push(st.held); st.held = null; st.moves++; sfx('step'); lay();
          if (posts[2].stack.length === 4) solved(site, [[`맷돌 네 개를 ${st.moves}번 만에 모두 옮겼다.`, st.moves <= 15 ? '가장 적은 수로 해냈다!' : '(가장 적게는 15번이면 된다)'], ['팽나무 가지가 크게 흔들렸다. "급한 마음으로는 큰 돌을 못 옮긴다."', '']]);
        }
        return true;
      },
      update() { if (st.held != null) { const m = discs[st.held].m; m.position.set(player.group.position.x, player.group.position.y + 2.2 + Math.sin(performance.now() / 300) * 0.05, player.group.position.z); } },
      intro: ['왼쪽 기둥에 크기가 다른 맷돌 네 개가 쌓여 있다. 모두 오른쪽 기둥으로 옮기자.', '한 번에 하나씩 · 작은 맷돌 위에 큰 맷돌은 못 얹는다. (기둥 앞에서 E로 들고 · 다른 기둥에서 E로 내려놓기)'],
    };
  };
  // 3. 저울 (세화): balance the left pan using exactly N stones from the five
  P.scale = (site) => {
    const { cx, cy } = site;
    const rounds = [{ target: 7, need: 3 }, { target: 11, need: 2 }, { target: 13, need: 4 }];
    const st = { round: done[site.id] ? 3 : 0, held: null, pan: [], tilt: 0 };
    const stones = [1, 2, 3, 4, 5, 6].map((w2, i) => ({ w: w2, x: cx - 4 + i + (i >= 3 ? 3 : 0), y: cy + 2, home: true }));
    const stoneMesh = (w2) => { const v = new Vox(); const r = 2 + w2 * 0.45; v.ball(0, r * 0.7, 0, r, r * 0.7, r, (X, Y, Z) => BAS[Math.floor(h3(X + w2, Y, Z) * 4)]); for (let k = 0; k < w2; k++) { const ang = (k / w2) * 6.283; v.set(w2 > 1 ? Math.round(Math.cos(ang) * 1.6) : 0, Math.round(r * 1.4), w2 > 1 ? Math.round(Math.sin(ang) * 1.6) : 0, 0xf0e8c8); } return voxMesh(v, S16, [0, 0, 0]); }; // white dots on top = its weight
    stones.forEach((s) => { s.m = stoneMesh(s.w); scene.add(s.m); });
    // the beam
    const beam = new THREE.Group(); put(beam, cx, cy - 2); block(cx, cy - 2);
    const postV = new Vox(); postV.box(-1, 0, -1, 1, 30, 1, 0x6a4428); postV.box(-4, 0, -4, 4, 2, 4, 0x4a2e1c); postV.box(-2, 30, -1, 2, 32, 1, 0x3a2414); beam.add(voxMesh(postV, S16, [0, 0, 0]));
    const arm = new THREE.Group(); arm.position.y = 31 * S16; beam.add(arm);
    const armV = new Vox(); armV.box(-34, -1, -1, 34, 1, 1, (x) => (Math.abs(x) % 8 === 0 ? 0x5a3a1e : 0x8a5a2e)); arm.add(voxMesh(armV, S16, [0, 0, 0]));
    const pans = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.x = s * 2; arm.add(g); const pv = new Vox(); for (const [a, b] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) for (let y = -15; y <= 0; y++) pv.set(Math.round(a * (-y) / 15), y, Math.round(b * (-y) / 15), 0xd8c8a0); pv.ball(0, -16, 0, 8, 1.4, 8, (X, Y, Z) => (X * X + Z * Z > 40 ? 0x6a4428 : 0x9a6a3a)); g.add(voxMesh(pv, S16, [0, 0, 0])); return g; });
    const label = tex(256, 128, () => {}); const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: label.t, depthTest: false, transparent: true })); lab.scale.set(1.4, 0.7, 1); lab.position.set(-2, 0.6, 0); arm.add(lab);
    for (const s of [-2, 2]) block(cx + s, cy - 2);
    function draw() { const R = rounds[Math.min(2, st.round)]; label.redraw((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(40,28,18,.85)'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#f4e8c8'; g.font = '700 40px Galmuri11'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(st.round >= 3 ? '맞았다' : `무게 ${R.target} · 돌 ${R.need}개`, w / 2, h / 2); }); }
    draw();
    function lay() {
      stones.forEach((s, i) => { if (s.home) s.m.position.set(s.x + 0.5, surf(s.x + 0.5, s.y + 0.5), s.y + 0.5); });
      st.pan.forEach((s, k) => { const p = new THREE.Vector3(); pans[1].getWorldPosition(p); s.m.position.set(p.x - 0.25 + k * 0.17, p.y - 15 * S16 + 0.08, p.z + (k % 2) * 0.1); });
    }
    lay();
    return {
      act(fx, fy) {
        if (done[site.id]) { ctx.toast('저울이 반듯하게 서 있다.'); return true; }
        const s = stones.find((q) => q.home && q.x === fx && q.y === fy);
        const atBeam = Math.abs(fx - cx) <= 2 && fy === cy - 2 || Math.hypot(player.tx - cx - 2, player.ty - (cy - 2)) < 1.8;
        if (s && st.held == null) { st.held = s; s.home = false; sfx('pick'); return true; }
        if (s && st.held) { ctx.toast('손에 든 돌부터 놓자.', '저울 오른쪽 접시나 원래 자리에'); return true; }
        if (!s && st.held && stones.some((q) => q === st.held && q.x === fx && q.y === fy)) { st.held.home = true; st.held = null; lay(); return true; }
        if (atBeam) {
          if (st.held) { st.pan.push(st.held); st.held = null; sfx('step'); }
          else if (st.pan.length) { const q = st.pan.pop(); q.home = true; sfx('pick'); }
          else { ctx.toast('오른쪽 접시가 비었다.', '돌을 들고 와서 E'); return true; }
          lay();
          const R = rounds[st.round], sum = st.pan.reduce((a, q) => a + q.w, 0);
          if (sum === R.target && st.pan.length === R.need) {
            st.round++; sfx('chime'); for (const q of st.pan) q.home = true; st.pan = [];
            if (st.round >= 3) { draw(); lay(); solved(site, [['저울이 세 번 반듯하게 섰다.', ''], ['"모자라도 넘쳐도 기운다. 꼭 맞는 만큼만."', '— 천자또의 목소리를 닮은 바람']]); }
            else { ctx.toast(`저울이 반듯하다 · ${st.round} / 3`, '돌이 제자리로 돌아간다'); draw(); setTimeout(lay, 400); }
          } else if (sum === R.target) ctx.toast('무게는 맞는데…', `돌이 ${R.need}개여야 한다`);
          return true;
        }
        return false;
      },
      update(dt) {
        const R = rounds[Math.min(2, st.round)], sum = st.pan.reduce((a, q) => a + q.w, 0), want = st.round >= 3 ? 0 : Math.max(-0.35, Math.min(0.35, (R.target - sum) * 0.05));
        st.tilt += (want - st.tilt) * Math.min(1, dt * 4); arm.rotation.z = st.tilt; pans.forEach((p) => { p.rotation.z = -st.tilt; });
        if (st.held) st.held.m.position.set(player.group.position.x, player.group.position.y + 2.0, player.group.position.z);
        if (st.pan.length) lay();
      },
      intro: ['저울 왼쪽 접시에는 무게가 새겨진 돌이 놓였다. 오른쪽 접시에 돌을 올려 무게를 맞추자.', '돌에 찍힌 흰 점의 수가 그 돌의 무게 · 돌의 개수도 꼭 맞아야 한다. (돌 앞에서 E로 들고 · 저울 앞에서 E로 올리기 · 빈손 E는 내리기)'],
    };
  };
  // 4. 물허벅 (토산): 8 · 5 · 3 — make two 4s
  P.jugs = (site) => {
    const { cx, cy } = site, cap = [8, 5, 3];
    const st = { v: done[site.id] ? [4, 4, 0] : [8, 0, 0], sel: -1, pours: 0 };
    const jugs = cap.map((c, i) => {
      const x = cx - 3 + i * 3, y = cy, g = new THREE.Group(), s = 0.7 + c * 0.06;
      const v = new Vox(); for (let yy = 0; yy < 14; yy++) { const r = yy < 3 ? 4 + yy : yy < 9 ? 7 - (yy - 6) * 0.4 : yy < 11 ? 3 : 3.4; v.ball(0, yy + 0.5, 0, r, 0.55, r, (X, Y, Z) => ((Y + X) % 5 ? 0x7a4a32 : 0x6a3e2a)); } // 허벅: round belly, narrow neck
      const body = voxMesh(v, S16 * s * 1.6, [0, 0, 0]); g.add(body);
      const lab = tex(256, 96, () => {}); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lab.t, depthTest: false, transparent: true })); sp.scale.set(1.2, 0.45, 1); sp.position.y = 2.0 * s + 0.4; g.add(sp);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0, depthWrite: false })); ring.position.y = 0.04; g.add(ring);
      put(g, x, y); block(x, y);
      return { x, y, lab, ring, c };
    });
    function draw() { jugs.forEach((j, i) => j.lab.redraw((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(30,44,58,.85)'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#8fd0ff'; g.fillRect(8, h - 16, (w - 16) * st.v[i] / j.c, 8); g.fillStyle = '#f4f0e6'; g.font = '700 38px Galmuri11'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${st.v[i]} / ${j.c}되`, w / 2, h / 2 - 6); })); }
    draw();
    return {
      act(fx, fy) {
        const i = jugs.findIndex((j) => j.x === fx && j.y === fy); if (i < 0) return false;
        if (done[site.id]) { ctx.toast('허벅 두 개에 물이 4되씩 담겼다.'); return true; }
        if (st.sel < 0) { if (!st.v[i]) { ctx.toast('빈 허벅이다.'); return true; } st.sel = i; sfx('blip'); }
        else if (st.sel === i) { st.sel = -1; }
        else { const a = st.sel, n = Math.min(st.v[a], cap[i] - st.v[i]); st.v[a] -= n; st.v[i] += n; st.sel = -1; st.pours++; sfx('splash'); draw();
          if (st.v.filter((q) => q === 4).length >= 2) solved(site, [[`${st.pours}번 부어 물을 4되씩 나눴다.`, st.pours <= 7 ? '가장 적은 수로 해냈다!' : '(가장 적게는 일곱 번이면 된다)'], ['"재는 것이 없어도 나눌 수 있다. 머리를 쓰면."', '— 여드렛당 뱀 신의 목소리를 닮은 바람']]); }
        return true;
      },
      update(dt, t) { jugs.forEach((j, i) => { j.ring.material.opacity = st.sel === i ? 0.6 + 0.3 * Math.sin(t * 8) : 0; }); },
      intro: ['8되 허벅에 물이 가득, 5되와 3되 허벅은 비었다. 눈금은 없다.', '물을 이리저리 부어 두 허벅에 꼭 4되씩 나누자. (붓는 허벅 E → 받는 허벅 E · 한쪽이 가득 차거나 비면 멈춘다)'],
    };
  };
  // 5. 돌하르방 돌리기 (서귀포): turning one turns its two neighbours too; all four must face the 당
  P.statues = (site) => {
    const { cx, cy } = site, spots = [[0, -3], [3, 0], [0, 3], [-3, 0]], face = [2, 3, 0, 1]; // the direction (0 N, 1 E, 2 S, 3 W) each must face to look at the centre
    const st = { d: done[site.id] ? face.slice() : face.slice() };
    if (!done[site.id]) { const pr = []; for (let k = 0; k < 7; k++) { const i = Math.floor(Math.random() * 4); pr.push(i); for (const j of [i, (i + 1) % 4, (i + 3) % 4]) st.d[j] = (st.d[j] + 3) % 4; } if (st.d.every((q, i) => q === face[i])) st.d[0] = (st.d[0] + 1) % 4; } // scrambled by backward turns: always solvable
    const hs = spots.map(([dx, dy]) => { const m = voxMesh(VM.harubang(), S16, [0, 0, 0]); const g = new THREE.Group(); g.add(m); put(g, cx + dx, cy + dy); block(cx + dx, cy + dy); return { g, x: cx + dx, y: cy + dy, yaw: 0 }; });
    const yawOf = (d) => [0, -Math.PI / 2, Math.PI, Math.PI / 2][d]; // the 하르방 model's face (eyes, nose) is on its −z side: at yaw 0 it looks north
    hs.forEach((h, i) => { h.yaw = yawOf(st.d[i]); h.g.rotation.y = h.yaw; });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x4c515c, roughness: 1 })); put(stone, cx, cy, 0.15); block(cx, cy);
    return {
      act(fx, fy) {
        const i = hs.findIndex((h) => h.x === fx && h.y === fy); if (i < 0) return false;
        if (done[site.id]) { ctx.toast('네 하르방이 당을 바라본다.'); return true; }
        for (const j of [i, (i + 1) % 4, (i + 3) % 4]) st.d[j] = (st.d[j] + 1) % 4;
        sfx('rumble'); ctx.shake?.(0.06);
        if (st.d.every((q, k) => q === face[k])) solved(site, [['네 돌하르방이 모두 가운데를 바라본다.', ''], ['"서로 등 돌리면 마을이 흩어진다. 한 곳을 보면 바람도 비켜 간다."', '— 바람운의 목소리를 닮은 바람']]);
        return true;
      },
      update(dt) { hs.forEach((h, i) => { let want = yawOf(st.d[i]), d = ((want - h.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; h.yaw += d * Math.min(1, dt * 6); h.g.rotation.y = h.yaw; }); },
      intro: ['네 돌하르방이 제멋대로 고개를 돌렸다. 넷 다 가운데 돌을 바라보게 하자.', '하나를 돌리면(E) 그 양옆의 하르방도 함께 오른쪽으로 돈다. 차례를 잘 생각하자.'],
    };
  };
  // 6. 한붓그리기 (차귀): step on every stone once — step on a lit one and all go dark
  P.path = (site) => {
    const { cx, cy } = site, GW = 6, GH = 4, x0 = cx - 3, y0 = cy - 2;
    const holes = new Set(['0,1', '3,1', '4,3']); // only two corners can start a walk that covers all 21 (checked below)
    const tiles = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!holes.has(`${x},${y}`)) tiles.push({ x: x0 + x, y: y0 + y, lit: false });
    // make sure it can be done (a walk through every tile once)
    const key = (x, y) => `${x},${y}`, ok = (() => { const set = new Set(tiles.map((q) => key(q.x, q.y))); const dfs = (x, y, seen) => { if (seen.size === tiles.length) return true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(x + dx, y + dy); if (set.has(k) && !seen.has(k)) { seen.add(k); if (dfs(x + dx, y + dy, seen)) return true; seen.delete(k); } } return false; }; return tiles.some((q) => dfs(q.x, q.y, new Set([key(q.x, q.y)]))); })();
    if (!ok) console.warn('차귀당: no path');
    const off = new THREE.MeshStandardMaterial({ color: 0x5c626e, roughness: 1 }), on = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: new THREE.Color(0xffc060), emissiveIntensity: 0.9, roughness: 0.6 });
    for (const q of tiles) { q.m = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.86), off); put(q.m, q.x, q.y, 0.06); q.m.receiveShadow = true; }
    for (const h of holes) { const [x, y] = h.split(',').map(Number); block(x0 + x, y0 + y); const pit = new THREE.Mesh(new THREE.CircleGeometry(0.4, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1c20 })); put(pit, x0 + x, y0 + y, 0.02); }
    const st = { last: '', count: done[site.id] ? tiles.length : 0 };
    if (done[site.id]) tiles.forEach((q) => { q.lit = true; q.m.material = on; });
    function reset() { tiles.forEach((q) => { q.lit = false; q.m.material = off; }); st.count = 0; }
    return {
      act() { return false; },
      update() {
        if (done[site.id]) return;
        const k = key(player.tx, player.ty); if (k === st.last) return; st.last = k;
        const q = tiles.find((t2) => t2.x === player.tx && t2.y === player.ty);
        if (!q) { if (st.count && st.count < tiles.length) { reset(); ctx.toast('돌판을 벗어났다 · 불이 꺼졌다', '처음부터 · 한 번에 모두 밟아야 한다'); } return; }
        if (q.lit) { sfx('hurt'); reset(); ctx.toast('밟았던 돌을 또 밟았다 · 불이 모두 꺼졌다', '어디서 시작하느냐가 중요하다'); return; }
        q.lit = true; q.m.material = on; st.count++; sfx('blip');
        if (st.count === tiles.length) solved(site, [['돌판이 모두 한 번씩 밝았다.', ''], ['"지나온 길을 되밟지 않고도 모든 곳에 닿을 수 있다."', '— 차귀당 신의 목소리를 닮은 바람']]);
      },
      intro: ['바닥에 돌판 스물한 장이 깔렸다. 모든 돌판을 꼭 한 번씩만 밟아 불을 밝히자.', '밟은 돌을 또 밟거나 돌판 밖으로 나가면 모두 꺼진다. 어디서 시작할지 먼저 생각하자.'],
    };
  };
  // 7. 돌탑 수열 (광양당): five cairns follow a rule; build the sixth, then offer it at the altar
  P.stacks = (site) => {
    const { cx, cy } = site;
    const rounds = [[1, 2, 4, 7, 11, 16], [1, 1, 2, 3, 5, 8], [3, 4, 6, 9, 13, 18]];
    const st = { round: done[site.id] ? 3 : 0, mine: 0 };
    const spots = [-5, -3, -1, 1, 3, 5].map((dx) => ({ x: cx + dx, y: cy, g: null }));
    spots.forEach((s) => block(s.x, s.y));
    const flat = (k) => { const v = new Vox(); v.ball(0, 0.5, 0, 3.4 - (k % 3) * 0.3, 0.6, 3 - (k % 2) * 0.3, (X, Y, Z) => BAS[Math.floor(h3(X + k, Y, Z) * 4)]); return v; };
    const geos = [0, 1, 2, 3, 4, 5].map((k) => meshVox(flat(k), S16, [0, 0, 0]));
    const mat = voxMat;
    function build(s, n) { if (s.g) scene.remove(s.g); s.g = new THREE.Group(); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(geos[k % 6], mat); m.position.y = k * 0.085; m.rotation.y = k * 1.3; m.castShadow = true; s.g.add(m); } put(s.g, s.x, s.y); }
    function draw() { const R = rounds[Math.min(2, st.round)]; spots.forEach((s, i) => build(s, i < 5 ? R[i] : st.mine)); }
    draw();
    return {
      act(fx, fy) {
        const last = spots[5];
        if (done[site.id]) { if (fx === last.x && fy === last.y) { ctx.toast('돌탑들이 고요하다.'); return true; } return false; }
        if (fx === last.x && fy === last.y) { st.mine = st.mine >= 24 ? 0 : st.mine + 1; if (st.mine === 0) { ctx.toast('너무 높이 쌓아 무너졌다.', ''); sfx('rumble'); } else sfx('step'); build(last, st.mine); return true; }
        if (fx === site.altar[0] && fy === site.altar[1]) {
          const R = rounds[st.round];
          if (st.mine === R[5]) { st.round++; st.mine = 0; sfx('chime'); if (st.round >= 3) { draw(); solved(site, [['세 줄의 돌탑이 모두 제 높이로 섰다.', ''], ['"쌓이는 데에도 까닭이 있다."', '— 한라산 신의 목소리를 닮은 바람']]); } else { ctx.toast(`맞았다 · ${st.round} / 3`, '돌탑들이 새로 쌓인다'); draw(); } }
          else { sfx('hurt'); ctx.toast(`마지막 돌탑의 돌 ${st.mine}개 · 아니다`, '앞의 탑들이 몇 개씩 늘어나는지 보자'); }
          return true;
        }
        return false;
      },
      intro: ['다섯 돌탑이 어떤 규칙으로 쌓였다. 여섯째 자리에 맞는 높이로 돌을 쌓자.', '빈 자리 앞에서 E 한 번에 돌 하나 (너무 높으면 무너진다) · 다 쌓았으면 제단 앞에서 E로 올린다. 세 판.'],
    };
  };

  // ------------------------------------------------------------ put each 당 on the island
  for (const def of ISLAND_SHRINES) {
    const spot = findSpot(def.lat, def.lon); if (!spot) continue;
    const [cx, cy] = spot; settle(cx, cy);
    const site = { ...def, cx, cy, altar: [cx, cy - 5] };
    sites.push(site);
  }
  function buildAll() { // after the ground is settled (the island world builds its chunks lazily, so the flat ground shows)
    for (const site of sites) {
      const { cx, cy } = site;
      enclosure(cx, cy);
      const tree = voxMesh(VM.sintree(), S16, [0, 0, 0]); put(tree, cx + 3, cy - 5); block(cx + 3, cy - 5); block(cx + 2, cy - 5);
      put(voxMesh(VM.altar(), S16, [0, 0, 0]), site.altar[0], site.altar[1]); block(...site.altar);
      const sign = new THREE.Group(); sign.add(voxMesh(VM.signVox(), E, [0, 0, 0])); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), new THREE.MeshStandardMaterial({ map: ctx.paintSign(THREE, site.name), roughness: 0.9 })); face.position.set(E / 2, 9 * E, E + 0.004); sign.add(face); put(sign, cx - 2, cy + 7); block(cx - 2, cy + 7);
      site.puzzle = P[site.kind](site);
    }
  }
  buildAll();

  function tryAct(fx, fy) {
    for (const site of sites) {
      if (Math.hypot(fx - site.cx, fy - site.cy) > 9) continue;
      if (fx === site.altar[0] && fy === site.altar[1] && !(site.kind === 'stacks' && !done[site.id] && site.introduced)) {
        if (done[site.id]) { ctx.say(site.name, [['깨어난 당이다. 신목의 물색 천이 바람에 흔들린다.', ''], ['고개를 숙였다.', '']]); return true; }
        site.introduced = true; sayIntro(site, site.puzzle.intro.map((l) => [l, ''])); ctx.onClue?.(site.id); return true;
      }
      if (site.puzzle.act(fx, fy)) return true;
    }
    return false;
  }
  function update(dt, t) { for (const site of sites) if (Math.hypot(player.fx - site.cx, player.fy - site.cy) < 30) site.puzzle.update?.(dt, t); }
  return { update, tryAct, sites, save: () => done, icons: () => sites.map((s) => ({ x: s.cx, y: s.cy - 4, t: done[s.id] ? 'done' : 'dang' })) };
}
