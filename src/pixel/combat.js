// 전투와 신당 능력 (기획안: 빗창 3연타, 체력 = 전복 껍데기 칸, 숨 게이지, 네 신당 능력)
// 사악한 존재(검은 숨 잡귀)는 맞으면 검은 연기로 흩어지고 검은 숨 조각을 떨군다.
// 신성한 존재(제주마 같은 천연기념물)는 신의 가호에 막혀 다치지 않는다.
import * as THREE from 'three';
import { Vox, voxMesh, voxMat } from './voxel.js';
import * as VM from './voxmodels.js';
import { WATER, T } from './map.js';
import { sfx } from './audio.js';

export const SKILLS = {
  bulssi: { name: '불씨', shrine: '김녕굴 · 큰 뱀', cost: 20, desc: '불씨를 던져 검은 숨을 태운다',
    use: ['C: 바라보는 쪽으로 불씨를 던진다 (숨 20)', '잡귀 · 박쥐를 태우고, 하늘을 나는 큰 새도 맞힌다', '꺼진 등불 · 도대불에 불을 붙인다 (일뤠당 퍼즐)', '앞을 막은 검은 바위를 깨뜨린다'],
    tip: '멀리서 먼저 맞히자. 하늘에 뜬 적에게 빗창은 닿지 않지만 불씨는 닿는다.' },
  heom: { name: '자맥질', shrine: '용머리 해안 · 큰 새', cost: 25, landCost: 30, desc: '땅에서는 숨비소리 파동 (공격·방어) · 물에서는 잠수와 물기둥',
    use: ['자맥질을 얻으면 바다에 들어가 헤엄칠 수 있다', '【물에서】 C: 잠수 (숨 25) · 잠수하는 동안 공격이 닿지 않고 1.6배 빨리 헤엄친다 · 바닥에서 보말 · 구쟁기 · 메역을 따 온다', '【물에서】 물 위로 솟구칠 때 물기둥 · 넓은 둘레 (3칸)에 큰 피해 3', '【땅에서】 C: 숨비소리 파동 (숨 30) · 둘레 2칸 적에게 피해 2 · 멀리 밀쳐 내고, 날아오는 검은 구슬을 터뜨리고, 잠깐 아무것도 닿지 않는다 (공격 겸 방어)'],
    tip: '둘러싸였을 때 쓰는 기술. 물가에서 싸우면 잠수로 피하고, 올라오면서 반격하자.' },
  dodam: { name: '돌담 세우기', shrine: '영실 · 바위 거인', cost: 15, desc: '눈앞에 돌담을 세워 길을 막는다',
    use: ['C: 바라보는 칸과 그 옆 칸, 두 칸 너비 돌담을 세운다 (숨 15) · 돌담은 30초 동안 서 있고, 한 번 쓰면 12초 쉬어야 다시 쓸 수 있다', '적과 날아오는 것을 막는 벽 · 섭지코지의 거센 바람 그늘이 된다', '먹돌 퍼즐에서 길을 만든다'],
    tip: '바람이 부는 쪽에 돌담을 세우면 그 뒤에서는 밀리지 않는다.' },
  yeon: { name: '방패연', shrine: '섭지코지 · 돌개바람', cost: 25, desc: '방패연을 타고 앞으로 훌쩍 날아간다',
    use: ['C: 바라보는 쪽으로 몇 칸을 날아간다 (숨 25)', '뜰 때와 내려앉을 때 연바람이 둘레의 잡귀를 뒤로 밀쳐낸다', '갈라진 땅 · 낭떠러지를 건넌다', '날아가는 동안 공격이 닿지 않는다 · 돌진을 피하는 데 쓴다'],
    tip: '마지막 섬으로 가는 길에는 갈라진 땅이 많다.' },
};
const ORDER = ['bulssi', 'dodam', 'yeon', 'heom'];

// ---------------------------------------------------------------- pixel icons (16×16)
function icon(rows, pal) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}
export const ICONS = {
  bulssi: icon([
    '................', '.......a........', '......aa........', '......aba.......', '.....abba..a....', '....abbba.aa....',
    '....abccbaba....', '...abcccbbba....', '...abcdccbba....', '..abccddcccba...', '..abcddddccba....', '..abcdddddcba....',
    '...abcdddcba....', '....abcccba.....', '.....aaaaa......', '................'],
  { a: '#a8321e', b: '#e8642a', c: '#ffb43c', d: '#fff0a0' }),
  dodam: icon([
    '................', '................', '..aaaa..aaaaa...', '.abbbba.abbbba..', '.abccba.abccbba.', '..aaaaaaaaaaaa..',
    '.aaabbbaaabbbaa.', 'abbbccbaabbccbba', 'abccccbaabcccba.', '.aaaaaaaaaaaaaa.', '.abbbaabbbbaabba', 'abbccbabbcccbabb',
    'abccccbabccccbab', '.aaaaaaaaaaaaaa.', '................', '................'],
  { a: '#2a2c34', b: '#5c606c', c: '#8a8e98' }),
  yeon: icon([
    '................', '..aaaaaaaaaaa...', '..abbbbbbbbba...', '..abbbbbbbbba...', '..accaaaaacca...', '..acca...acca...',
    '..acca...acca...', '..acca...acca...', '..accaaaaacca...', '..adddddddddda..', '..adddddddddda..', '..aaaaaaaaaaaa..',
    '........e.......', '.........e......', '........e.......', '.......e........'],
  { a: '#3a2a22', b: '#d8303a', c: '#f4ecd8', d: '#2a5aa8', e: '#c8b890' }),
  heom: icon([
    '................', '................', '.....aaa........', '....abbba.......', '...abccbba......', '..abc..cbba.....',
    '..ab....cbbaa...', '.......aacbbba..', '....aaabbccbba..', '..aabbbccc.cbba.', '.abbccc.....cba.', 'abcc..........a.',
    '................', '..aaaa...aaaa...', '.abbbba.abbbba..', '................'],
  { a: '#1e5a78', b: '#3aa0c0', c: '#b8f0f0' }),
};
const SHELL = (full) => icon([
  '................', '......aaaaa.....', '....aabbbbbaa...', '...abbcccccbba..', '..abhccddeeccba.', '..abcdddeeffdca.',
  '.abhcdeeffggedca', '.abcdeffggffedca', '.abhcdeffggfedca', '.abcddeeffeedca.', '.abhccddeeddcba.', '..abbcccdddcba..',
  '..abhbbcccccba..', '...aabbbbbbaa...', '.....aaaaaa.....', '................'],
  full ? { a: '#4a3226', b: '#8a6a4a', h: '#2a1c18', c: '#5ab0b8', d: '#8ad8d0', e: '#c8b8e8', f: '#f4c8dc', g: '#fff8ec' }
    : { a: '#3a3a44', b: '#5a5a64', h: '#2a2a32', c: '#6a6a74', d: '#74747e', e: '#7e7e88', f: '#888892', g: '#92929c' });
const SHELL_FULL = SHELL(true), SHELL_EMPTY = SHELL(false);

// ---------------------------------------------------------------- small helpers
const glowMat = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false });
const rnd = (a, b) => a + Math.random() * (b - a);
// weather scales damage: keep whole half-shells, round the fraction by chance
const scaled = (n, k) => { const v = n * k; return Math.max(1, Math.floor(v) + (Math.random() < v - Math.floor(v) ? 1 : 0)); };

export const FOE_LOOKS = {}; // filled once combat exists, read by the 도감 portraits
export function createCombat(ctx) {
  const G = () => ctx.gear?.() ?? {};
  const NEUTRAL = { regen: 1, run: 1, atk: 1, def: 1, ember: 1 };
  const MODS = () => { const m = ctx.mods ?? NEUTRAL; return G().warm ? { ...m, regen: Math.max(1, m.regen ?? 1), run: Math.min(1, m.run ?? 1), atk: Math.max(1, m.atk ?? 1), def: Math.min(1, m.def ?? 1) } : m; };
  const { scene, map, world, player, W, H } = ctx;
  const saved = ctx.saved;
  const st = {
    hpMax: saved.hpMax ?? 6, // half-shells: 6 = 전복 껍데기 3칸
    hp: saved.hp ?? saved.hpMax ?? 6,
    breathMax: saved.breathMax == null ? 120 : saved.breathMax + (saved.br12 ? 0 : 20), breath: saved.breathMax == null ? 120 : saved.breathMax + (saved.br12 ? 0 : 20), breathWait: 0, // 숨: 120 to start (older saves get the same +20)
    skills: ctx.params.get('skills') === 'all' ? [...ORDER] : (saved.skills ?? []),
    sel: 0, inv: 0, dead: false,
  };
  st.sel = Math.max(0, Math.min(st.skills.length - 1, saved.skillSel ?? 0));

  // ---------------------------------------------------------------- HUD
  const vital = document.createElement('div'); vital.id = 'vital';
  vital.innerHTML = '<div id="hp"></div><div id="breath"><i></i></div><div id="extra"><i></i></div>';
  document.body.appendChild(vital);
  const slot = document.createElement('div'); slot.id = 'skill';
  document.body.appendChild(slot);
  let lastHp = -1;
  function drawHp() {
    if (lastHp === st.hp) return; lastHp = st.hp;
    let h = '';
    // 껍데기 세기: 두 칸이 껍데기 하나, 남은 한 칸은 처음부터 반쪽 껍데기. 반쯤 어두운 통짜 껍데기는 없다.
    const hp = Math.max(0, Math.round(st.hp)), full = Math.floor(hp / 2), half = hp % 2;
    for (let i = 0; i < full; i++) h += `<span class="sh"><img src="${SHELL_FULL}"></span>`;
    if (half) h += `<span class="sh half"><img src="${SHELL_FULL}"></span>`;
    let empty = st.hpMax - hp - half; // the bitten-off half of a half shell is simply gone
    for (; empty >= 2; empty -= 2) h += '<span class="sh e"><img src="' + SHELL_EMPTY + '"></span>';
    if (empty === 1) h += `<span class="sh half e"><img src="${SHELL_EMPTY}"></span>`;
    vital.querySelector('#hp').innerHTML = h;
  }
  let wallCd = 0; // 돌담 cooldown (seconds)
  function drawSlot() {
    if (!st.skills.length) { slot.innerHTML = '<div class="none">아직 얻은 힘이 없다</div>'; slot.classList.add('empty'); return; }
    slot.classList.remove('empty');
    const id = st.skills[st.sel], s = SKILLS[id];
    const cd = id === 'dodam' && wallCd > 0 ? `<i class="cd">${Math.ceil(wallCd)}</i>` : '';
    slot.innerHTML = `${cd}<img src="${ICONS[id]}" class="${cd ? 'cooling' : ''}"><div><b>${s.name}</b><small>C 쓰기${st.skills.length > 1 ? ' · Q 바꾸기' : ''} · I 설명</small></div><button class="info" title="기술 설명 (I)">i</button>` +
      `<div class="dots">${st.skills.map((k, i) => `<img class="${i === st.sel ? 'on' : ''}" src="${ICONS[k]}">`).join('')}</div>`;
  }
  drawHp(); drawSlot();

  // ---------------------------------------------------------------- particles
  const parts = [];
  const partGeo = new THREE.BoxGeometry(1, 1, 1);
  // sparks: drawn as one instanced batch per colour (a burst of thirty is one draw call, not thirty)
  const pools = new Map(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4();
  function poolOf(mat) {
    const key = mat.color.getHexString() + (mat.blending ?? 1) + (mat.opacity ?? 1);
    let P = pools.get(key);
    if (!P) { P = { mat, cap: 0, im: null, n: 0 }; pools.set(key, P); }
    return P;
  }
  function grow(P, need) {
    const cap = Math.max(64, 1 << Math.ceil(Math.log2(need)));
    if (P.im) { scene.remove(P.im); P.im.dispose(); }
    P.im = new THREE.InstancedMesh(partGeo, P.mat, cap); P.im.frustumCulled = false; P.im.count = 0; P.cap = cap; scene.add(P.im);
  }
  function spark(pos, opts) {
    const P = poolOf(opts.mat);
    parts.push({ P, pos: pos.clone(), rx: 0, ry: 0, v: opts.v ?? new THREE.Vector3(), life: opts.life ?? 0.6, age: 0, grow: opts.grow ?? 0, g: opts.g ?? 0, fade: opts.fade ?? true, s0: opts.size ?? 0.06 });
  }
  const smokeMats = [0x1a1424, 0x2a1e3a, 0x3a2a4e].map((c) => glowMat(c, 1));
  const emberMats = [0xff5a20, 0xffa040, 0xffe080].map((c) => glowMat(c, 2.2));
  const dustMats = [0x8a7a62, 0xa8987c].map((c) => glowMat(c, 1));
  const holyMat = glowMat(0xffe7a0, 2.4);
  const waterMats = [0xb8f0ff, 0x6ac8e0].map((c) => glowMat(c, 1.4));
  function updateParts(dt) {
    for (const P of pools.values()) P.n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      p.v.y -= p.g * dt;
      p.pos.addScaledVector(p.v, dt);
      const k = p.age / p.life;
      p.rx += dt * 3; p.ry += dt * 2;
      p.P.n++;
    }
    for (const P of pools.values()) { if (P.n > P.cap) grow(P, P.n); if (P.im) P.im.count = 0; }
    for (const p of parts) {
      const P = p.P, k = p.age / p.life, sc = p.s0 * (1 + p.grow * k) * (p.fade ? 1 - k * 0.6 : 1);
      _e.set(p.rx, p.ry, 0); _q.setFromEuler(_e); _s.set(sc, sc, sc);
      P.im.setMatrixAt(P.im.count++, _m4.compose(p.pos, _q, _s));
    }
    for (const P of pools.values()) if (P.im) { P.im.visible = P.im.count > 0; if (P.im.count) P.im.instanceMatrix.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- tiles
  const hAt = (x, y) => map.height(x, y);
  const surf = (x, y) => (map.surface ? map.surface(x, y) : 0);
  const placed = []; // 돌담 쌓기 walls
  const WALL_LIFE = 30, WALL_CD = 12; // a wall stands for 30 s; the power rests 12 s after each use
  const tileFree = (x, y, fromX, fromY) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    if ((WATER(map.at(x, y)) && !ctx.waterFoes) || map.walls.has(`${x},${y}`) || world.solids.has(`${x},${y}`)) return false;
    if (fromX !== undefined && Math.abs(hAt(x, y) - hAt(fromX, fromY)) > 0.55) return false;
    return true;
  };
  const canSwim = (t) => st.skills.includes('heom') && (t === T.SHALLOW || t === T.SEA);

  // ---------------------------------------------------------------- 검은 숨 잡귀
  // Same base body as every 해녀 and 삼춘 — only clothes, accessories, colours and pattern differ (Henry's rule).
  // Three kinds, each with one readable, telegraphed attack:
  //  잡귀       ragged cape + black-breath horns · crouches, then lunges in a straight line
  //  항아리 잡귀 a cracked black jar over the head · keeps its distance and spits slow black-breath orbs
  //  거적 덩치   a straw mat over big shoulders · raises its arms (red circle on the ground), then slams
  const BASE = { skin: 0x2a2230, top: 0x1a1422, bottom: 0x140f1c, shoe: 0x0c0a12, accent: 0x3a1e4a, head: 'smoke', hair: 0x120c18, glowEyes: 0x2a2230, pat: 'crack', pc: 0x7a3aaa };
  const KINDS = {
    grunt: { name: '잡귀', look: { ...BASE, acc: ['tatters', 'horns'] }, hp: 3, scale: 1.22, speed: 2.0, eyeZ: 6.05 },
    jar: { name: '항아리귀', look: { ...BASE, head: 'bald', acc: ['jar', 'tatters'], cape: 0x1e1410 }, hp: 2, scale: 1.18, speed: 1.6, eyeZ: 6.75 },
    brute: { name: '거적귀', look: { ...BASE, top: 0x221a1e, acc: ['geojeok', 'horns'], pc: 0x9a3a5a }, hp: 6, scale: 1.75, speed: 1.15, eyeZ: 6.05 },
  };
  for (const [k, K] of Object.entries(KINDS)) FOE_LOOKS[k] = { look: K.look, eyeZ: K.eyeZ };
  const enemies = [];
  const warnMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a5a).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  function makeEnemy(x, y, kind = 'grunt') {
    const K = KINDS[kind];
    const model = VM.buildCharacter(K.look);
    const mat = voxMat.clone(); mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0;
    model.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; } });
    model.scale.setScalar(K.scale);
    const rig = model.userData.rig;
    const S = 1 / 16, eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a8a).multiplyScalar(3.2) });
    for (const ex of [-2, 2]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(S * 1.6, S * (kind === 'jar' ? 1.2 : 2.2)), eyeMat); e.position.set(ex * S, 3.5 * S, K.eyeZ * S); rig.headG.add(e); }
    const g = new THREE.Group(); g.add(model);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.34 * K.scale / 1.22, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a0a2a, transparent: true, opacity: 0.35, depthWrite: false }));
    blob.position.y = 0.02; g.add(blob);
    // telegraphs: a lane for the lunge, a circle for the slam
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3).translate(0, 1.5, 0).rotateX(-Math.PI / 2), warnMat()); lane.position.y = 0.04;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.7, 32).rotateX(-Math.PI / 2), warnMat()); ring.position.y = 0.04;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32).rotateX(-Math.PI / 2), warnMat()); disc.position.y = 0.03;
    scene.add(g, lane, ring, disc);
    const e = { kind, K, g, model, mat, rig, eyeMat, lane, ring, disc, x, y, hp: Math.round(K.hp * (ctx.tough?.hp ?? 1)), kb: new THREE.Vector2(), stun: 0, hpScaled: 1, flash: 0, yaw: 0, wander: new THREE.Vector2(), wt: 0, dying: 0, smokeT: 0,
      home: new THREE.Vector2(x, y), t0: Math.random() * 10, mode: 'move', mt: 0, cd: rnd(0.8, 2), aim: new THREE.Vector2() };
    enemies.push(e);
    return e;
  }
  const orbs = [];
  function spitOrb(e, dir) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), glowMat(0x9a4ad8, 2.4)); m.material.transparent = false;
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0x0a0610 })); m.add(core);
    m.position.set(e.x + dir.x * 0.5, surf(e.x, e.y) + 0.95, e.y + dir.y * 0.5); scene.add(m);
    orbs.push({ m, v: dir.clone().multiplyScalar(3.6), d: 0 });
  }
  function spawnEnemies() {
    if (!ctx.enemySpots) return;
    const kinds = ['grunt', 'jar', 'grunt', 'brute', 'grunt', 'jar', 'brute'];
    ctx.enemySpots.forEach(([x, y], i) => { makeEnemy(x + 0.5, y + 0.5, kinds[i % kinds.length]); if (late()) makeEnemy(x + 0.5 + rnd(-1.2, 1.2), y + 0.5 + rnd(-1.2, 1.2), kinds[(i + 3) % kinds.length]); });
  }
  // after all four powers: the black breath knows you now — more of them, and they notice you from much farther
  function late() { return ['bulssi', 'heom', 'dodam', 'yeon'].every((k) => st.skills.includes(k)); }
  spawnEnemies();
  if (ctx.params.get('foe')) ctx.params.get('foe').split(',').forEach((k, i) => makeEnemy(player.tx + 0.5 + (i - 1) * 2.2, player.ty - 2.5, k)); // test staging
  let respawnT = 0;

  function hurtEnemy(e, dmg, from, kb = 0.9) {
    if (e.dying) return;
    const M = MODS();
    e.hp -= scaled(dmg, (M.atk ?? 1) * (1 + (G().atk ?? 0)) * (ctx.weak?.() ?? 1)); e.flash = 0.18; sfx('hit');
    const heavy = e.kind === 'brute';
    if (!heavy || e.mode === 'recover') { e.stun = 0.35; if (e.mode === 'wind') { e.mode = 'move'; e.cd = 1.2; } } // interrupting a wind-up
    const d = new THREE.Vector2(e.x - from.x, e.y - from.y).normalize();
    const kn = 1 + (G().knock ?? 0);
    e.kb.copy(d).multiplyScalar(kb * kn * (heavy && kn < 2 ? 1.5 : 6));
    for (let i = 0; i < 6; i++) spark(new THREE.Vector3(e.x, surf(e.x, e.y) + 0.7, e.y), { mat: smokeMats[i % 3], v: new THREE.Vector3(rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1)), life: 0.5, size: 0.08, grow: 1.5 });
    ctx.shake(0.12);
    if (e.hp <= 0) { e.dying = 0.001; sfx('dissolve'); ctx.onKill?.(e.kind); }
  }
  const heals = [];
  // 잡귀가 흩어지며 남긴 먹을거리: 큰 것은 전복(체력 한 칸), 작은 것은 오분자기(반 칸). 배가 부르면 보따리에 넣는다.
  const DROP = { jeonbok: { name: '전복', amt: 2, r: 3.4, top: [0x5a6a48, 0x6e7e56], rim: 0xd8c8a8, halo: 0xffa08a }, obunjagi: { name: '오분자기', amt: 1, r: 2.4, top: [0x7a5a3a, 0x8e6a44], rim: 0xe0c8a8, halo: 0xffc8a0 } };
  function dropHeal(x, y, kind = 'obunjagi') { // bobs, glows, and rolls to you when you come close
    const D = DROP[kind];
    const v = new Vox(); v.ball(0, 1, 0, D.r, 1.5, D.r * 0.78, (X, Y, Z) => (Y > 1 ? D.top[(X + Z) & 1] : (X * X + Z * Z < 3 ? 0xf6e8cc : D.rim)));
    for (const [a, b] of kind === 'jeonbok' ? [[-2, 1], [0, 2], [2, 1]] : [[-1, 1], [1, 1]]) v.set(a, 3, b, 0xa8d8c8); // the shell's mother-of-pearl holes
    const m = new THREE.Group(); m.add(voxMesh(v, 1 / 14, [0, 0, 0]));
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, kind === 'jeonbok' ? 0.42 : 0.33, 24).rotateX(-Math.PI / 2), glowMat(D.halo, 1.6)); halo.material.opacity = 0.55; halo.position.y = -0.32; m.add(halo);
    const hl = new THREE.PointLight(D.halo, 1.4, 2.4, 2); hl.position.y = 0.3; m.add(hl);
    m.position.set(x, surf(x, y) + 0.35, y); scene.add(m);
    heals.push({ m, x, y, t: 0, halo, kind });
  }
  const shards = [];
  function dropShard(x, y) {
    const v = new Vox();
    v.box(0, 0, 0, 1, 3, 1, (X, Y) => (Y > 2 ? 0x9a6ad8 : 0x3a2458)); v.set(0, 4, 0, 0xc8a8ff);
    const m = voxMesh(v, 1 / 16, [-1, 0, -1]);
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), glowMat(0xb48aff, 2.6)); glow.position.y = 0.18; m.add(glow);
    m.position.set(x, surf(x, y) + 0.3, y); scene.add(m);
    shards.push({ m, x, y, t: 0 });
  }

  // ---------------------------------------------------------------- the player's weapon (빗창) and slash
  const bit = new Vox(); bit.box(0, -12, 0, 0, -4, 0, 0xc8ccd4); bit.box(0, -4, 0, 0, -1, 0, 0x6a4a30); bit.set(0, -13, 1, 0xe8ecf0);
  let bitMesh = null;
  function attachBitchang() {
    if (bitMesh) bitMesh.parent?.remove(bitMesh);
    bitMesh = voxMesh(bit, 1 / 16, [0, 0, 0]); bitMesh.visible = false;
    player.model.userData.rig.arms[0].add(bitMesh);
    bitMesh.position.set(-0.5 / 16, -5 / 16, 1 / 16);
  }
  attachBitchang();
  const slashGeo = new THREE.RingGeometry(0.7, 1.6, 30, 1, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2); // a half-moon sweep: the front and both sides, never behind
  const slashMat = glowMat(0xf4fbff, 1.6); slashMat.side = THREE.DoubleSide;
  const slashes = [];
  let swing = 0, combo = 0, comboT = 0, swingDir = 1, swings = 0;
  const waves = [], blades = [];
  function facing() { const d = ctx.DIRS[player.dir]; return new THREE.Vector2(d[0], d[1]); }
  const ppos = () => new THREE.Vector2(player.fx + 0.5, player.fy + 0.5);

  const arrows = [];
  function shoot() {
    sfx('swing'); combo = comboT > 0 ? (combo + 1) % 3 : 0; comboT = 0.7; swing = 0.18;
    const f = facing(), p = ppos();
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.5), new THREE.MeshStandardMaterial({ color: 0x8a6a42 })); g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4).rotateX(Math.PI / 2), glowMat(0xd8f0ff, 1.6)); tip.position.z = 0.28; g.add(tip);
    g.position.set(p.x + f.x * 0.5, surf(p.x, p.y) + 0.8, p.y + f.y * 0.5); g.rotation.y = Math.atan2(f.x, f.y); scene.add(g);
    arrows.push({ g, v: f.clone().multiplyScalar(14), d: 0, pierce: combo === 2, hit: new Set() });
  }
  function attack() {
    if (st.dead || glide || swing > 0.08 || ctx.busy()) return;
    if (G().bow) { shoot(); return; }
    sfx('swing'); ctx.onSwing?.();
    combo = comboT > 0 ? (combo + 1) % 3 : 0; comboT = 0.55; swing = 0.22; swingDir = combo === 1 ? -1 : 1;
    const f = facing(), p = ppos(), hit = p.clone().addScaledVector(f, 0.95);
    const s = new THREE.Mesh(slashGeo, slashMat.clone());
    s.position.set(p.x, surf(p.x, p.y) + 0.55, p.y);
    s.rotation.y = -Math.atan2(f.y, f.x) - 0.72 * swingDir; s.scale.set(1, 1, swingDir); // starts a little behind the shoulder and sweeps round to the far side
    if (combo === 2) s.scale.multiplyScalar(1.2);
    scene.add(s); slashes.push({ m: s, t: 0 });
    if (G().reach) s.scale.multiplyScalar(1 + G().reach);
    swings++;
    if (combo === 2 && G().pearlWave) { // 진주빛 파동
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 32).rotateX(-Math.PI / 2), glowMat(0xf4eaff, 2)); ring.position.set(p.x, surf(p.x, p.y) + 0.3, p.y); scene.add(ring); waves.push({ m: ring, t: 0 });
      for (const e of enemies) if (!e.dying && Math.hypot(e.x - p.x, e.y - p.y) < 1.8) hurtEnemy(e, 1, p, 1.0);
    }
    if (G().windBlade && swings % 3 === 0) { // 영등할망의 바람 칼날
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 16, Math.PI), glowMat(0xd8fff0, 2.2)); m.rotation.x = Math.PI / 2;
      m.position.set(p.x + f.x * 0.6, surf(p.x, p.y) + 0.6, p.y + f.y * 0.6); scene.add(m); blades.push({ m, v: f.clone().multiplyScalar(8), d: 0, hit: new Set() }); sfx('glide');
    }
    let any = false;
    for (const e of enemies) {
      if (e.dying) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1e-3, front = (dx * f.x + dy * f.y) / d; // −1 behind … 1 straight ahead
      if (d < (combo === 2 ? 2.0 : 1.75) * (1 + (G().reach ?? 0)) && (front > -0.15 || d < 0.55)) { hurtEnemy(e, combo === 2 ? 2 + (G().thirdPlus ?? 0) : 1, p, combo === 2 ? 1.6 : 0.7); any = true; }
    }
    if (TP && smashBoulders(hit)) any = true;
    if (hitBats(p.x + f.x * 0.6, p.y + f.y * 0.6, combo === 2 ? 1.8 : 1.6)) any = true;
    if (ctx.bossHit && ctx.bossHit(hit.x, hit.y, combo === 2 ? 2 : 1, 'slash')) any = true;
    // 신성한 존재: 제주마
    if (!any) for (const h of world.horses) {
      if (Math.hypot(h.tx + 0.5 - hit.x, h.ty + 0.5 - hit.y) < 0.9) {
        ctx.toast('가호가 이 생명을 지키고 있다.', '신성한 존재는 해칠 수 없다.'); sfx('block');
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; spark(new THREE.Vector3(h.tx + 0.5, surf(h.tx + 0.5, h.ty + 0.5) + 0.7, h.ty + 0.5), { mat: holyMat, v: new THREE.Vector3(Math.cos(a) * 2, rnd(0, 0.6), Math.sin(a) * 2), life: 0.5, size: 0.05 }); }
        break;
      }
    }
  }

  // ---------------------------------------------------------------- skills
  const embers = [];
  let glide = null, kite = null, dive = 0;
  // 기운: food-given stamina above the bar (gold). It is spent first, before the bar itself.
  function topUp() { if ((st.extra ?? 0) > 0 && st.breath < st.breathMax) { const k = Math.min(st.extra, st.breathMax - st.breath); st.breath += k; st.extra -= k; } }
  function useBreath(n) {
    topUp(); if (st.breath < n && (st.extra ?? 0) > 0) { st.breath += st.extra; st.extra = 0; }
    if (st.breath < n) { ctx.toast('숨이 부족하다.', '잠시 숨을 고르자.'); return false; }
    st.breath -= n; st.breathWait = 0.9; ctx.onSkill?.(st.skills[st.sel]); return true;
  }
  function useSkill() {
    if (st.dead || glide || ctx.busy()) return;
    if (!st.skills.length) { ctx.toast('아직 신당의 힘을 얻지 못했다.', '네 신당을 깨면 힘을 하나씩 얻는다.'); return; }
    const id = st.skills[st.sel], f = facing(), p = ppos();
    if (id === 'bulssi') {
      if (!useBreath(SKILLS.bulssi.cost)) return;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), glowMat(0xffb040, 3)); m.material.transparent = false;
      const light = new THREE.PointLight(0xff8a3a, 6, 5, 1.6); m.add(light);
      m.position.set(p.x + f.x * 0.5, surf(p.x, p.y) + 0.7, p.y + f.y * 0.5);
      scene.add(m); embers.push({ m, light, v: f.clone().multiplyScalar(9.5), d: 0, sp: 0 }); sfx('ember');
      player.model.userData.rig.arms[1].rotation.x = -2.2; castPose = 0.25;
    } else if (id === 'dodam') { // a two-stone-wide wall: the tile ahead and the one beside it
      // the wall always rises clear in front of the body, never on top of it
      const ax = Math.abs(f.x) >= Math.abs(f.y) ? Math.sign(f.x) : 0, ay = ax ? 0 : Math.sign(f.y);
      const tx = ax > 0 ? Math.ceil(player.fx + 0.79) : ax < 0 ? Math.floor(player.fx - 0.79) : Math.round(player.fx);
      const ty = ay > 0 ? Math.ceil(player.fy + 0.79) : ay < 0 ? Math.floor(player.fy - 0.79) : Math.round(player.fy);
      // the second stone goes on whichever side of the row you lean toward, so the wall covers you
      const lean = ax ? player.fy - Math.round(player.fy) : player.fx - Math.round(player.fx), sg = lean < 0 ? -1 : 1;
      const side = [Math.abs(ay) * sg, Math.abs(ax) * sg];
      const ok = (x, y) => tileFree(x, y) && !enemies.some((e) => !e.dying && Math.floor(e.x) === x && Math.floor(e.y) === y) && !world.horses.some((h) => h.tx === x && h.ty === y) && !(x === player.tx && y === player.ty);
      const spots = [[tx, ty], [tx + side[0], ty + side[1]]].filter(([x, y]) => ok(x, y));
      if (wallCd > 0) { ctx.toast('돌담의 힘이 아직 돌아오지 않았다.', `${Math.ceil(wallCd)}초 뒤에 다시 쓸 수 있다`); return; }
      if (!spots.length) { ctx.toast('여기에는 돌담을 세울 수 없다.'); return; }
      if (!useBreath(SKILLS.dodam.cost)) return;
      for (const [wx, wy] of spots) {
        const V = new Vox(); VM.addWallTile(V, 0, 0, { base: 0, courses: 3 });
        const m = voxMesh(V, 1 / 8, [0, 0, 0]); m.castShadow = m.receiveShadow = true;
        // the stones run across your path: facing left/right the wall turns to run up and down the screen
        if (ax) { m.rotation.y = Math.PI / 2; m.position.set(wx, surf(wx + 0.5, wy + 0.5) - 0.5, wy + 1); } else m.position.set(wx, surf(wx + 0.5, wy + 0.5) - 0.5, wy);
        scene.add(m);
        world.solids.add(`${wx},${wy}`);
        placed.push({ m, tx: wx, ty: wy, rise: 0, sink: 0, y0: surf(wx + 0.5, wy + 0.5), life: WALL_LIFE });
        for (let i = 0; i < 10; i++) spark(new THREE.Vector3(wx + 0.5 + rnd(-0.5, 0.5), placed.at(-1).y0 + 0.05, wy + 0.5 + rnd(-0.5, 0.5)), { mat: dustMats[i % 2], v: new THREE.Vector3(rnd(-0.8, 0.8), rnd(0.3, 1.2), rnd(-0.8, 0.8)), life: 0.6, size: 0.09 });
      }
      sfx('wall'); wallCd = WALL_CD; drawSlot();
      while (placed.filter((w) => !w.sink).length > 6) { const old = placed.find((w) => !w.sink); old.sink = 0.001; world.solids.delete(`${old.tx},${old.ty}`); }
      ctx.shake(0.08);
    } else if (id === 'yeon') {
      let land = null;
      for (let k = 3; k >= 1; k--) {
        const tx = player.tx + f.x * k, ty = player.ty + f.y * k;
        if (tileFree(tx, ty) || (canSwim(map.at(tx, ty)) && tx >= 0 && ty >= 0 && tx < W && ty < H)) { land = [tx, ty]; break; }
      }
      if (!land) { ctx.toast('날아갈 자리가 없다.'); return; }
      if (!useBreath(SKILLS.yeon.cost)) return;
      glide = { x0: player.fx, y0: player.fy, x1: land[0], y1: land[1], t: 0, dur: 0.3 + 0.16 * Math.hypot(land[0] - player.tx, land[1] - player.ty), h0: surf(player.fx + 0.5, player.fy + 0.5), h1: surf(land[0] + 0.5, land[1] + 0.5) };
      player.tx = land[0]; player.ty = land[1]; player.moving = 0;
      if (!kite) {
        const K = new Vox();
        K.box(-5, 0, 0, 5, 13, 0, (x, y) => (Math.hypot(x, y - 6.5) < 2.6 ? null : y > 10 ? 0xd8303a : y < 3 ? 0x2a5aa8 : 0xf4ecd8));
        for (let y = 0; y <= 13; y++) { K.set(-6, y, 0, 0x5a3a22); K.set(6, y, 0, 0x5a3a22); }
        for (let x = -6; x <= 6; x++) { K.set(x, 14, 0, 0x5a3a22); K.set(x, -1, 0, 0x5a3a22); }
        for (let y = 0; y <= 13; y++) { K.del(Math.round(-4 + y * 0.6), y, 0); K.set(Math.round(-4 + y * 0.6), y, 1, 0x5a3a22); }
        kite = voxMesh(K, 1 / 16, [0, 0, 0]); kite.castShadow = true; scene.add(kite);
      }
      kite.visible = true; sfx('glide'); kiteGust(new THREE.Vector2(glide.x0 + 0.5, glide.y0 + 0.5), 3.6);
      st.inv = Math.max(st.inv, glide.dur + 0.1);
      for (let i = 0; i < 12; i++) spark(new THREE.Vector3(player.fx + 0.5 + rnd(-0.3, 0.3), glide.h0 + 0.1, player.fy + 0.5 + rnd(-0.3, 0.3)), { mat: dustMats[i % 2], v: new THREE.Vector3(rnd(-1, 1), rnd(0.5, 1.4), rnd(-1, 1)), life: 0.5, size: 0.07, grow: 1 });
    } else if (id === 'heom') {
      if (!ctx.inWater()) { // on land: let out a 숨비소리 — the held breath bursts out as a ring of sea wind
        if (!useBreath(SKILLS.heom.landCost)) return;
        sumbiWave(p, 2.3, 2); return;
      }
      if (ctx.diveDown?.()) return; // on the island: down to the sea floor (or back up)
      if (dive > 0 || !useBreath(25)) return;
      dive = 1.8 + (G().dive ?? 0); st.inv = Math.max(st.inv, dive); sfx('splash');
      for (let i = 0; i < 16; i++) spark(new THREE.Vector3(p.x + rnd(-0.3, 0.3), 0.05, p.y + rnd(-0.3, 0.3)), { mat: waterMats[i % 2], v: new THREE.Vector3(rnd(-1.5, 1.5), rnd(1, 3), rnd(-1.5, 1.5)), g: 8, life: 0.7, size: 0.06 });
    }
  }
  // 숨비소리 파동: hits every 검은 숨 around you and the boss if it is close (not one high in the air)
  // 방패연의 바람: 연이 떠오르고 내려앉을 때 둘레의 잡귀를 휙 밀쳐내고 잠깐 휘청이게 한다 (다치게 하지는 않는다)
  function kiteGust(p, r) {
    const y0 = surf(p.x, p.y) + 0.2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.46, 36).rotateX(-Math.PI / 2), glowMat(0xf4ecd8, 1.8)); ring.position.set(p.x, y0, p.y); scene.add(ring); waves.push({ m: ring, t: 0, k: r * 4, life: 0.4 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; spark(new THREE.Vector3(p.x + Math.cos(a) * 0.4, y0, p.y + Math.sin(a) * 0.4), { mat: dustMats[i % 2], v: new THREE.Vector3(Math.cos(a) * r * 2.4, rnd(0.3, 1.1), Math.sin(a) * r * 2.4), life: 0.45, size: 0.07, grow: 1 }); }
    let n = 0;
    for (const e of enemies) {
      if (e.dying) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > r) continue;
      const k = (1.25 - 0.5 * d / r) * (e.kind === 'brute' ? 0.55 : 1); // closer ones fly further; the big ones only stagger
      const ux = d > 0.05 ? dx / d : Math.cos(e.yaw ?? 0), uy = d > 0.05 ? dy / d : Math.sin(e.yaw ?? 0);
      e.kb.set(ux, uy).multiplyScalar(22 * k); // about two and a half tiles back e.stun = Math.max(e.stun, 0.7); if (e.mode === 'wind') { e.mode = 'move'; e.cd = 1.2; }
      n++;
    }
    for (const o of orbs) if (Math.hypot(o.m.position.x - p.x, o.m.position.z - p.y) < r + 0.5) o.d = 99; // and scatters black orbs
    if (n) ctx.shake(0.1);
  }
  function sumbiWave(p, r, dmg, spout) {
    sfx('sumbi'); ctx.shake(spout ? 0.35 : 0.18);
    if (spout) { // 물에서: 하늘로 치솟는 물기둥 + 흩날리는 물보라
      sfx('splash');
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 3.2, 14, 1, true).translate(0, 1.6, 0), glowMat(0xa8f4ff, 1.6)); col.material.transparent = true; col.material.side = THREE.DoubleSide;
      col.position.set(p.x, 0, p.y); scene.add(col); waves.push({ m: col, t: 0, k: 0.8, life: 0.6 });
      for (let i = 0; i < 40; i++) spark(new THREE.Vector3(p.x + rnd(-0.3, 0.3), 0.1, p.y + rnd(-0.3, 0.3)), { mat: waterMats[i % 2], v: new THREE.Vector3(rnd(-2.2, 2.2), rnd(4, 8), rnd(-2.2, 2.2)), g: 11, life: 1.0, size: 0.08 });
    }
    for (const [c, w] of [[0xbff8ff, 0], [0x6ad8e8, 0.08]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.5, 40).rotateX(-Math.PI / 2), glowMat(c, 2.2)); ring.position.set(p.x, surf(p.x, p.y) + 0.25 + w, p.y); scene.add(ring); waves.push({ m: ring, t: -w, k: r * 4, life: 0.45 }); }
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; spark(new THREE.Vector3(p.x + Math.cos(a) * 0.4, surf(p.x, p.y) + 0.2, p.y + Math.sin(a) * 0.4), { mat: waterMats[i % 2], v: new THREE.Vector3(Math.cos(a) * r * 2.2, rnd(0.6, 1.8), Math.sin(a) * r * 2.2), g: 6, life: 0.5, size: 0.06 }); }
    for (const e of enemies) if (!e.dying && Math.hypot(e.x - p.x, e.y - p.y) < r) hurtEnemy(e, dmg, p, 1.8);
    for (const o of orbs) if (Math.hypot(o.m.position.x - p.x, o.m.position.z - p.y) < r + 0.5) o.d = 99; // the burst blows black orbs apart
    st.inv = Math.max(st.inv, spout ? 0.8 : 0.7); // 물막이: a moment where nothing lands
    if (ctx.bossHit) for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2, k = i ? r * 0.75 : 0; if (ctx.bossHit(p.x + Math.cos(a) * k, p.y + Math.sin(a) * k, dmg, 'wave')) break; }
  }
  let castPose = 0, healT = 0;
  function cycleSkill() { if (st.skills.length < 2) return; st.sel = (st.sel + 1) % st.skills.length; drawSlot(); }
  function learn(id) {
    if (st.skills.includes(id)) return false;
    st.skills.push(id); st.skills.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)); st.sel = st.skills.indexOf(id); drawSlot();
    return true;
  }

  // ---------------------------------------------------------------- 불의 신당 입구 (오름 꼭대기): 불씨를 얻는 곳
  let shrineSpot = null;
  if (ctx.fireShrine) {
    const [sx, sy] = ctx.fireShrine;
    const g = new THREE.Group();
    const V = new Vox();
    for (let a = 0; a < Math.PI * 2; a += 0.42) for (let c = 0; c < 2; c++) V.ball(Math.cos(a) * 5, c * 2.4 + 1.2, Math.sin(a) * 5, 1.9, 1.3, 1.9, (X, Y, Z) => [0x3e2a26, 0x5a3328, 0x74402e][Math.floor(Math.abs(Math.sin(X * 3.1 + Y * 1.7 + Z * 2.3)) * 3)]);
    V.ball(0, 0.8, 0, 3.2, 1.2, 3.2, 0x2a1814);
    g.add(voxMesh(V, 1 / 8, [0, 0, 0]));
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glowMat(0xffa040, 3)); core.material.transparent = false; core.position.y = 0.55; g.add(core);
    const light = new THREE.PointLight(0xff8a3a, 5, 6, 1.6); light.position.y = 0.8; g.add(light);
    g.position.set(sx + 0.5, surf(sx + 0.5, sy + 0.5), sy + 0.5); scene.add(g);
    world.solids.add(`${sx},${sy}`);
    shrineSpot = { sx, sy, core, light, g };
  }
  function tryAct(fx, fy) {
    if (!shrineSpot || Math.hypot(player.tx - shrineSpot.sx, player.ty - shrineSpot.sy) > 1.6) return false;
    if (st.skills.includes('bulssi')) { st.hp = st.hpMax; st.breath = st.breathMax; drawHp(); ctx.say('불의 신당', [['불씨 곁에서 언 몸을 녹였다. 체력과 숨이 모두 돌아왔다.', ''], ['용암이 흐른 길은 바다까지 이어진다고 했다.', '']]); return true; }
    ctx.say('불의 신당', [
      ['용암석주 발치, 식은 용암 틈이 싸늘하다. 불씨가 있던 자리만 까맣게 그을려 있다.', ''],
      ['"아가, 불씨는 굴 안쪽 큰 뱀이 삼켜 불었다. 검은 숨이 따뜻한 걸 무서워허난."', '아가, 불씨는 굴 안쪽 큰 뱀이 삼켜 버렸단다. 검은 숨은 따뜻한 것을 무서워하거든.'],
      ['"큰 뱀을 깨우민 불씨도 돌아올 거여. 단단히 채비허영 가라."', '큰 뱀을 깨우면 불씨도 돌아올 거야. 단단히 채비하고 가거라.'],
    ]);
    return true;
  }

  // ---------------------------------------------------------------- damage & death
  let hitsTaken = 0, gyulUsed = false, revived = false;
  const foeDmg = (n) => { const m = n * (ctx.tough?.dmg ?? 1); return Math.max(1, Math.floor(m) + (Math.random() < m % 1 ? 1 : 0)); }; // ×1.3 really means a third of the blows bite deeper; never 0
  function hurtPlayer(n, from) {
    if (st.inv > 0 || st.dead || dive > 0) return;
    const g = G();
    if (g.godmode) { st.inv = 0.4; sfx('block'); return; } // 전설의 해녀 전복
    hitsTaken++;
    if (g.thirdBlock && hitsTaken % 3 === 0) { st.inv = 0.8; sfx('block'); ctx.toast('전복 껍데기가 막아 냈다!', ''); return; }
    if (ctx.useShield?.()) { st.inv = 0.9; sfx('block'); ctx.shake(0.12); return; }
    const hp0 = st.hp; st.hp = Math.max(st.floorHp ?? 0, st.hp - scaled(n, (MODS().def ?? 1) * (1 + (g.def ?? 0)))); st.inv = 1.2 + (g.iframe ?? 0); drawHp(); sfx('hurt'); ctx.onHurt?.(hp0 - st.hp);
    ctx.shake(0.25); ctx.flash();
    if (st.hp > 0 && st.hp <= 2 && g.gyulHeal && !gyulUsed) { gyulUsed = true; st.hp = Math.min(st.hpMax, st.hp + 2); drawHp(); sfx('pick'); ctx.toast('귤을 까 먹었다. 새콤달콤하다!', '체력 한 칸 회복'); }
    if (st.hp <= 0 && g.revive && !revived) { revived = true; st.hp = Math.max(2, Math.round(st.hpMax / 2)); st.inv = 2; drawHp(); sfx('get'); ctx.toast('설문대할망의 실이 몸을 붙잡아 일으켰다!', '이 지역에서는 한 번뿐이다'); return; }
    if (st.hp <= 0) {
      st.dead = true;
      ctx.onDeath(() => { st.hp = st.hpMax; st.breath = st.breathMax; st.dead = false; st.inv = 1.5; drawHp(); });
    }
  }

  // ---------------------------------------------------------------- 오름 함정: 검은 숨 구멍(숨골), 굴러오는 송이 돌
  const vents = [], boulders = [];
  const TP = ctx.trailPts;
  if (TP) {
    for (const [i, ph] of [[38, 0], [78, 1.1], [118, 2.2], [150, 0.6], [186, 1.7], [214, 2.6]]) {
      const p = TP[i];
      const crack = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x140c1c, transparent: true, opacity: 0.8, depthWrite: false }));
      crack.position.set(p.x, surf(p.x, p.y) + 0.03, p.y); scene.add(crack);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.7, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x2a1a3a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      col.position.set(p.x, surf(p.x, p.y) + 0.85, p.y); scene.add(col);
      vents.push({ x: p.x, y: p.y, ph, col, crack });
    }
  }
  let boulderT = 3;
  function spawnBoulder() {
    const v = new Vox(); v.ball(0, 0, 0, 4.2, 4.2, 4.2, (X, Y, Z) => [0x5e2a1e, 0x74352a, 0x8a4232][Math.floor(Math.abs(Math.sin(X * 3.1 + Y * 1.7 + Z * 2.3)) * 3)]);
    const m = voxMesh(v, 1 / 16, [0, 0, 0]); m.castShadow = true; scene.add(m);
    boulders.push({ m, i: TP.length - 8, hp: 1 }); sfx('rumble');
    ctx.shake(0.06);
  }
  function updateTraps(dt, t, p) {
    for (const v of vents) {
      const c = ((t + v.ph * 1.1) % 3.4); // 0–1.7 calm, 1.7–2.6 bubbling (warning), 2.6–3.4 erupting
      const warn = c > 1.7 && c < 2.6, erupt = c >= 2.6;
      v.crack.material.color.setHex(warn ? 0x6a2a8a : erupt ? 0x8a3aaa : 0x140c1c);
      v.col.material.opacity = erupt ? 0.3 * Math.sin(((c - 2.6) / 0.8) * Math.PI) : 0;
      v.col.scale.y = erupt ? 0.4 + Math.sin(((c - 2.6) / 0.8) * Math.PI) * 0.8 : 0.01;
      v.col.position.y = surf(v.x, v.y) + 0.85 * v.col.scale.y;
      if (warn && Math.random() < dt * 14) spark(new THREE.Vector3(v.x + rnd(-0.15, 0.15), surf(v.x, v.y) + 0.05, v.y + rnd(-0.15, 0.15)), { mat: smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(0, rnd(0.4, 1), 0), life: 0.6, size: 0.06, grow: 1.2 });
      if (erupt) for (let q = 0; q < 2; q++) if (Math.random() < dt * 45) spark(new THREE.Vector3(v.x + rnd(-0.15, 0.15), surf(v.x, v.y) + rnd(0.05, 0.5), v.y + rnd(-0.15, 0.15)), { mat: Math.random() < 0.2 ? glowMat(0x9a4ad8, 1.8) : smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.35, 0.35), rnd(2.2, 3.6), rnd(-0.35, 0.35)), life: 0.65, size: rnd(0.08, 0.14), grow: 2.4 });
      if (erupt && Math.hypot(p.x - v.x, p.y - v.y) < 0.6) hurtPlayer(1);
    }
    boulderT -= dt;
    if (boulderT <= 0) { boulderT = 7; spawnBoulder(); }
    for (let i = boulders.length - 1; i >= 0; i--) {
      const b = boulders[i];
      b.i -= dt * 13;
      if (b.i <= 0 || b.hp <= 0) {
        for (let k = 0; k < 14; k++) spark(b.m.position.clone(), { mat: dustMats[k % 2], v: new THREE.Vector3(rnd(-2, 2), rnd(0.5, 2.5), rnd(-2, 2)), g: 6, life: 0.6, size: 0.08 });
        scene.remove(b.m); boulders.splice(i, 1); continue;
      }
      const q = TP[Math.floor(b.i)];
      b.m.position.set(q.x, surf(q.x, q.y) + 0.28, q.y); b.m.rotation.x -= dt * 9; b.m.rotation.y = Math.atan2(TP[Math.max(0, Math.floor(b.i) - 1)].x - q.x, TP[Math.max(0, Math.floor(b.i) - 1)].y - q.y);
      if (Math.random() < dt * 10) spark(new THREE.Vector3(q.x, surf(q.x, q.y) + 0.05, q.y), { mat: dustMats[0], v: new THREE.Vector3(rnd(-0.5, 0.5), rnd(0.2, 0.6), rnd(-0.5, 0.5)), life: 0.5, size: 0.06, grow: 1 });
      if (placed.some((w) => !w.sink && w.tx === Math.floor(q.x) && w.ty === Math.floor(q.y))) b.hp = 0; // 돌담 stops it
      if (Math.hypot(p.x - q.x, p.y - q.y) < 0.55 && !glide) { hurtPlayer(foeDmg(1)); b.hp = 0; }
    }
  }
  function smashBoulders(hit) { for (const b of boulders) if (b.m.position.distanceTo(new THREE.Vector3(hit.x, b.m.position.y, hit.y)) < 0.9) { b.hp = 0; return true; } return false; }

  // ---------------------------------------------------------------- 만장굴 박쥐 떼: roost under the ceiling, swoop at you in arcs, scatter when struck
  const bats = [];
  if (ctx.batRoosts) {
    const wing = new Vox(); wing.box(-5, 0, 0, -1, 0, 1, 0x2a2228); wing.box(-6, 0, 2, -3, 0, 2, 0x2a2228);
    const body = new Vox(); body.box(-1, -1, -1, 1, 1, 2, 0x3a2e34); body.set(-1, 2, 1, 0x3a2e34); body.set(1, 2, 1, 0x3a2e34);
    const wingL = voxMesh(wing, 1 / 22, [0, 0, 0]).geometry, bodyG = voxMesh(body, 1 / 22, [0, 0, 0]).geometry;
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a5a).multiplyScalar(2.5) });
    for (const [rx, ry, n] of ctx.batRoosts) for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(bodyG, voxMat); b.castShadow = true; g.add(b);
      const wl = new THREE.Mesh(wingL, voxMat), wr = new THREE.Mesh(wingL, voxMat); wr.scale.x = -1; wl.castShadow = wr.castShadow = true; g.add(wl, wr);
      for (const sx of [-0.03, 0.03]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.025), eye); e.position.set(sx, 0.02, 0.1); g.add(e); }
      scene.add(g);
      const home = new THREE.Vector3(rx + rnd(-1.2, 1.2), 2.6 + rnd(0, 0.6), ry + rnd(-0.8, 0.8));
      bats.push({ g, wl, wr, home, pos: home.clone(), vel: new THREE.Vector3(), mode: 'roost', t: rnd(0, 3), cd: rnd(0, 2), hp: 1, dead: 0, ph: rnd(0, 6) });
    }
  }
  function updateBats(dt, t, p) {
    const P = new THREE.Vector3(p.x, surf(p.x, p.y) + 0.8, p.y);
    for (let i = bats.length - 1; i >= 0; i--) {
      const b = bats[i];
      if (b.dead) { b.dead += dt; b.g.position.y -= dt * 3; b.g.rotation.z += dt * 12; if (b.dead > 0.6) { scene.remove(b.g); bats.splice(i, 1); } continue; }
      b.t += dt; b.cd -= dt;
      const d = b.pos.distanceTo(P);
      if (b.mode === 'roost') { b.pos.lerp(b.home, Math.min(1, dt * 2)); if (d < 5.5 && b.cd <= 0) { b.mode = 'circle'; b.t = 0; } }
      else if (b.mode === 'circle') { // flutter around above you, then dive
        const a = t * 2.2 + b.ph, want = new THREE.Vector3(P.x + Math.cos(a) * 2.2, 2.2 + Math.sin(t * 3 + b.ph) * 0.3, P.z + Math.sin(a) * 1.6);
        b.vel.lerp(want.sub(b.pos).multiplyScalar(2.5), Math.min(1, dt * 3));
        if (b.t > 1.6 + b.ph * 0.3) { b.mode = 'dive'; b.t = 0; b.vel.copy(P).add(new THREE.Vector3(rnd(-0.8, 0.8), 1.1, rnd(-0.8, 0.8))).sub(b.pos).normalize().multiplyScalar(6); } // a swoop over your head: bats only startle, they never bite
        if (d > 9) { b.mode = 'roost'; b.cd = 2; }
      } else if (b.mode === 'dive') {
        if (b.t > 0.6) { b.mode = 'climb'; b.t = 0; }
      } else if (b.mode === 'climb') { b.vel.lerp(new THREE.Vector3(b.vel.x, 4, b.vel.z), Math.min(1, dt * 4)); if (b.t > 0.7) { b.mode = 'circle'; b.t = 0; } }
      if (b.mode !== 'roost') b.pos.addScaledVector(b.vel, dt);
      b.pos.y = Math.max(0.5, b.pos.y);
      b.g.position.copy(b.pos);
      const flap = b.mode === 'roost' ? 0.2 : Math.sin(t * 28 + b.ph);
      b.wl.rotation.z = flap * 0.9; b.wr.rotation.z = -flap * 0.9;
      if (b.vel.lengthSq() > 0.1) b.g.rotation.y = Math.atan2(b.vel.x, b.vel.z);
      b.g.rotation.x = b.mode === 'roost' ? Math.PI : 0; // hanging upside down
    }
  }
  function hitBats(hx, hz, r) {
    let any = false;
    for (const b of bats) if (!b.dead && Math.hypot(b.pos.x - hx, b.pos.z - hz) < r && b.pos.y < 1.8) { b.dead = 0.001; any = true; sfx('hit'); ctx.onBat?.(); for (let k = 0; k < 6; k++) spark(b.pos.clone(), { mat: smokeMats[k % 3], v: new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)), life: 0.5, size: 0.06, grow: 1.5 }); }
    if (any) for (const b of bats) if (!b.dead && b.mode === 'circle' && Math.random() < 0.5) { b.mode = 'climb'; b.t = 0; b.vel.set(rnd(-3, 3), 4, rnd(-3, 3)); } // the rest scatter
    return any;
  }

  // ---------------------------------------------------------------- per frame
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 24).rotateX(-Math.PI / 2), glowMat(0xeafcff, 1.2));
  ripple.visible = false; scene.add(ripple);
  function update(dt, t) {
    st.inv = Math.max(0, st.inv - dt); comboT = Math.max(0, comboT - dt);
    // breath: running and swimming spend it, resting brings it back
    const water = ctx.inWater();
    const wet = WATER(map.at(Math.round(player.fx), Math.round(player.fy)));
    ripple.visible = wet && !(dive > 0);
    if (ripple.visible) { const k = (t * 0.9) % 1; ripple.position.set(player.fx + 0.5, 0.03, player.fy + 0.5); ripple.scale.setScalar(0.9 + k * 0.9); ripple.material.opacity = 0.7 * (1 - k); }
    const gx = G();
    st.breathMax = (st.baseBreath ?? (st.baseBreath = st.breathMax)) + (gx.breathMax ?? 0);
    if (gx.noBreath) { st.breath = st.breathMax; st.breathWait = 0; }
    else if (player.run && player.moving) { st.breath -= 16 * (MODS().run ?? 1) * Math.max(0.2, 1 + (gx.run ?? 0)) * dt; st.breathWait = 0.6; if (st.breath <= 0) { st.breath = 0; player.run = false; } }
    if (water && !gx.noBreath && !ctx.under?.()) { st.breath -= (dive > 0 ? 10 : map.at(player.tx, player.ty) === T.SEA ? 5 : 2.5) * Math.max(0.2, 1 + (gx.waterBreath ?? 0)) * dt; st.breathWait = 0.6; }
    topUp();
    if (st.breathWait > 0) st.breathWait -= dt; else st.breath += 22 * (MODS().regen ?? 1) * (1 + (gx.regen ?? 0)) * dt;
    if (gx.heal) { healT += dt; if (healT >= gx.heal) { healT = 0; if (st.hp < st.hpMax && !st.dead) { st.hp++; drawHp(); } } }
    // 흑우 뿔: ram whatever you run into
    if (((gx.ram && player.run) || ctx.ridingCow?.()) && player.moving) for (const e of enemies) if (!e.dying && (e.ramCd ?? 0) <= 0 && Math.hypot(e.x - (player.fx + 0.5), e.y - (player.fy + 0.5)) < 0.85) { e.ramCd = 0.8; hurtEnemy(e, 1, ppos(), 2.2); ctx.shake(0.2); }
    for (const e of enemies) if (e.ramCd > 0) e.ramCd -= dt;
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i]; a.d += a.v.length() * dt; a.g.position.x += a.v.x * dt; a.g.position.z += a.v.y * dt;
      const ax = a.g.position.x, az = a.g.position.z; let gone = a.d > 9 || (!tileFree(Math.floor(ax), Math.floor(az)) && !WATER(map.at(Math.floor(ax), Math.floor(az))));
      if (!gone && hitBats(ax, az, 0.6) && !a.pierce) gone = true;
      if (!gone && ctx.bossHit && ctx.bossHit(ax, az, a.pierce ? 2 : 1, 'arrow')) gone = true;
      for (const e of enemies) if (!gone && !e.dying && !a.hit.has(e) && Math.hypot(e.x - ax, e.y - az) < 0.55) { a.hit.add(e); hurtEnemy(e, a.pierce ? 2 : 1, new THREE.Vector2(ax - a.v.x, az - a.v.y), 0.6); if (!a.pierce) gone = true; }
      if (gone) { scene.remove(a.g); arrows.splice(i, 1); }
    }
    for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; w.m.scale.setScalar(1 + w.t * (w.k ?? 9)); w.m.material.opacity = Math.max(0, 1 - w.t / (w.life ?? 0.35)); if (w.t > (w.life ?? 0.35)) { scene.remove(w.m); waves.splice(i, 1); } }
    for (let i = blades.length - 1; i >= 0; i--) {
      const b = blades[i]; b.d += b.v.length() * dt; b.m.position.x += b.v.x * dt; b.m.position.z += b.v.y * dt; b.m.rotation.z += dt * 14;
      for (const e of enemies) if (!e.dying && !b.hit.has(e) && Math.hypot(e.x - b.m.position.x, e.y - b.m.position.z) < 0.6) { b.hit.add(e); hurtEnemy(e, 1, new THREE.Vector2(b.m.position.x - b.v.x, b.m.position.z - b.v.y), 0.8); }
      if (b.d > 5) { scene.remove(b.m); blades.splice(i, 1); }
    }
    st.breath = Math.max(0, Math.min(st.breathMax, st.breath)); st.extra = Math.max(0, Math.min(100, st.extra ?? 0));
    if (water && st.breath <= 0) { st.drown = (st.drown ?? 0) + dt; if (st.drown > 1.4) { st.drown = 0; hurtPlayer(1); ctx.toast('숨이 막힌다!', '어서 물 밖으로!'); } }
    const bar = vital.querySelector('#breath i');
    bar.style.width = `${(st.breath / st.breathMax) * 100}%`;
    bar.parentElement.style.width = `${150 * st.breathMax / 100}px`;
    bar.parentElement.classList.toggle('low', st.breath < 30 && !(st.extra > 0));
    const ex = vital.querySelector('#extra'); ex.style.display = st.extra > 0.5 ? '' : 'none'; if (st.extra > 0.5) { ex.style.width = `${150 * Math.min(100, st.extra) / 100}px`; }
    vital.querySelector('#breath').style.opacity = st.breath >= st.breathMax - 0.5 && !water ? 0.35 : 1;
    drawHp();
    // invulnerability blink
    player.model.visible = st.inv > 0 && !glide ? Math.floor(t * 18) % 2 === 0 : true;

    // swing pose
    if (swing > 0) {
      swing -= dt; bitMesh.visible = true;
      const k = 1 - swing / 0.22, arm = player.model.userData.rig.arms[0];
      arm.rotation.x = -2.4 + k * 2.6; arm.rotation.z = swingDir * (0.9 - k * 1.8) * 0.6;
      player.model.userData.rig.pivot.rotation.y = swingDir * (0.5 - k) * 0.6;
    } else if (bitMesh.visible) { bitMesh.visible = false; player.model.userData.rig.arms[0].rotation.z = 0; player.model.userData.rig.pivot.rotation.y = 0; }
    if (castPose > 0) { castPose -= dt; player.model.userData.rig.arms[1].rotation.x = -2.2 * (castPose / 0.25); }
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i]; s.t += dt;
      s.m.material.opacity = Math.max(0, 1 - s.t / 0.16);
      s.m.rotation.y += dt * 9 * Math.sign(s.m.scale.z);
      if (s.t > 0.16) { scene.remove(s.m); slashes.splice(i, 1); }
    }

    // embers (불씨)
    for (let i = embers.length - 1; i >= 0; i--) {
      const b = embers[i];
      const step = b.v.length() * dt; b.d += step;
      b.m.position.x += b.v.x * dt; b.m.position.z += b.v.y * dt;
      const bx = b.m.position.x, bz = b.m.position.z;
      b.m.position.y = surf(bx, bz) + 0.62 + Math.sin(b.d * 3) * 0.04;
      b.m.rotation.x += dt * 8; b.m.rotation.y += dt * 11;
      b.sp -= dt;
      if (b.sp <= 0) { b.sp = 0.018; spark(b.m.position.clone(), { mat: emberMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.4, 0.4), rnd(0.4, 1.2), rnd(-0.4, 0.4)), life: 0.45, size: 0.05 }); }
      let hit = hitBats(bx, bz, 0.7) || (ctx.bossHit && ctx.bossHit(bx, bz, 3, 'fire')) || (TP && smashBoulders(new THREE.Vector2(bx, bz))) || (ctx.onEmber && ctx.onEmber(bx, bz)) || b.d > 7 * Math.min(1.2, MODS().ember ?? 1) || !tileFree(Math.floor(bx), Math.floor(bz)) && !WATER(map.at(Math.floor(bx), Math.floor(bz)));
      for (const e of enemies) if (!e.dying && Math.hypot(e.x - bx, e.y - bz) < 0.6) { hurtEnemy(e, 3, new THREE.Vector2(bx - b.v.x, bz - b.v.y), 1.2); hit = true; }
      if (!hit) for (const h of world.horses) if (Math.hypot(h.tx + 0.5 - bx, h.ty + 0.5 - bz) < 0.6) { ctx.toast('가호가 이 생명을 지키고 있다.', '신성한 존재는 해칠 수 없다.'); hit = true; }
      if (hit) {
        for (let k = 0; k < 22; k++) spark(b.m.position.clone(), { mat: emberMats[k % 3], v: new THREE.Vector3(rnd(-2.5, 2.5), rnd(0.5, 3), rnd(-2.5, 2.5)), g: 4, life: 0.6, size: 0.06 });
        scene.remove(b.m); embers.splice(i, 1); sfx('burst');
      }
    }

    if (wallCd > 0) { const before = Math.ceil(wallCd); wallCd = Math.max(0, wallCd - dt); if (Math.ceil(wallCd) !== before) drawSlot(); }
    // walls rising / crumbling
    for (let i = placed.length - 1; i >= 0; i--) {
      const w = placed[i];
      if (w.rise < 1) { w.rise = Math.min(1, w.rise + dt * 5); w.m.position.y = w.y0 - 0.5 * (1 - w.rise) ** 2; }
      if (!w.sink && w.life != null) { w.life -= dt; if (w.life <= 0) { w.sink = 0.001; world.solids.delete(`${w.tx},${w.ty}`); } }
      if (w.sink) { w.sink += dt; w.m.position.y = w.y0 - w.sink * 1.2; if (w.sink > 0.45) { scene.remove(w.m); placed.splice(i, 1); } }
    }

    // glide (방패연 활공)
    if (glide) {
      glide.t += dt; const k = Math.min(1, glide.t / glide.dur), e = k * k * (3 - 2 * k);
      player.fx = glide.x0 + (glide.x1 - glide.x0) * e; player.fy = glide.y0 + (glide.y1 - glide.y0) * e;
      player.place();
      const arc = Math.sin(k * Math.PI) * (0.9 + 0.2 * Math.hypot(glide.x1 - glide.x0, glide.y1 - glide.y0));
      player.group.position.y = glide.h0 + (glide.h1 - glide.h0) * e + arc;
      player.model.userData.rig.arms[0].rotation.x = player.model.userData.rig.arms[1].rotation.x = -3.0;
      kite.position.set(player.group.position.x - 0.36, player.group.position.y + 1.25, player.group.position.z + 0.05);
      kite.rotation.set(-0.5, player.yaw * 0 + Math.sin(t * 8) * 0.08, Math.sin(t * 6) * 0.08);
      if (k >= 1) { glide = null; kite.visible = false; player.fx = player.tx; player.fy = player.ty; player.place(); kiteGust(new THREE.Vector2(player.fx + 0.5, player.fy + 0.5), 3.0); for (let i = 0; i < 8; i++) spark(new THREE.Vector3(player.fx + 0.5, surf(player.fx + 0.5, player.fy + 0.5) + 0.05, player.fy + 0.5), { mat: dustMats[i % 2], v: new THREE.Vector3(rnd(-1, 1), rnd(0.2, 0.8), rnd(-1, 1)), life: 0.4, size: 0.07, grow: 1 }); }
    }
    // dive (잠수)
    if (dive > 0 && dive - dt <= 0) { sumbiWave(ppos(), 3.0, 3, true); // 물기둥: surfacing after a long breath bursts up as a water spout
      if (Math.random() < 0.6) { const r = Math.random(), k = r < 0.4 ? 'bomal' : r < 0.75 ? 'gujaenggi' : 'meyeok', NM = { bomal: '보말', gujaenggi: '구쟁기', meyeok: '메역' }; ctx.bag[k] = (ctx.bag[k] ?? 0) + 1; ctx.hud(); ctx.onForage?.(k); ctx.toast(`물속에서 ${NM[k]}을(를) 따 왔다!`, 'F로 먹거나 갈옷집에 판다'); } }
    if (dive > 0) { dive -= dt; player.model.position.y = -1.2; if (Math.random() < dt * 14) spark(new THREE.Vector3(player.fx + 0.5 + rnd(-0.2, 0.2), 0.05, player.fy + 0.5 + rnd(-0.2, 0.2)), { mat: waterMats[0], v: new THREE.Vector3(0, rnd(0.3, 0.8), 0), life: 0.5, size: 0.04 }); }

    // enemies
    const p = ppos();
    if (TP) updateTraps(dt, t, p);
    if (bats.length) updateBats(dt, t, p);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dying) {
        e.dying += dt;
        const k = Math.min(1, e.dying / 0.55);
        e.model.scale.setScalar(e.K.scale * (1 - k * 0.8)); e.model.position.y = k * 0.5; e.mat.emissiveIntensity = 0.6 * (1 - k);
        if (Math.random() < dt * 60) spark(new THREE.Vector3(e.x + rnd(-0.3, 0.3), surf(e.x, e.y) + rnd(0.2, 1.0), e.y + rnd(-0.3, 0.3)), { mat: smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.4, 0.4), rnd(0.8, 2.0), rnd(-0.4, 0.4)), life: 1.0, size: 0.1, grow: 2.5 });
        e.lane.material.opacity = e.ring.material.opacity = e.disc.material.opacity = 0;
        if (k >= 1) { scene.remove(e.g, e.lane, e.ring, e.disc); enemies.splice(i, 1); dropShard(e.x, e.y); if (!st.noHeal && (e.kind === 'brute' || Math.random() < 0.8)) dropHeal(e.x + 0.4, e.y, e.kind === 'brute' ? 'jeonbok' : 'obunjagi'); }
        continue;
      }
      e.flash = Math.max(0, e.flash - dt); e.mat.emissiveIntensity = e.flash > 0 ? 1.6 : 0;
      e.stun = Math.max(0, e.stun - dt); e.cd = Math.max(0, e.cd - dt);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 0.001;
      const toP = new THREE.Vector2(dx / d, dy / d);
      let mx = 0, my = 0, spd = 0, face = null;
      const aggro = d < (late() ? 10.5 : 6.5) && !(dive > 0) && !st.dead;
      e.mt += dt;
      if (e.stun > 0) e.mode = e.mode === 'dash' ? 'recover' : e.mode;
      else if (e.mode === 'move') {
        if (aggro) {
          face = toP;
          if (e.kind === 'grunt') { mx = toP.x; my = toP.y; spd = e.K.speed; if (d < 2.8 && e.cd <= 0) { e.mode = 'wind'; e.mt = 0; e.aim.copy(toP); } }
          if (e.kind === 'jar') { const want = d < 3.3 ? -1 : d > 4.8 ? 1 : 0; mx = toP.x * want + -toP.y * 0.5; my = toP.y * want + toP.x * 0.5; spd = e.K.speed * (want === 0 ? 0.6 : 1); if (e.cd <= 0 && d < 7) { e.mode = 'wind'; e.mt = 0; } }
          if (e.kind === 'brute') { mx = toP.x; my = toP.y; spd = e.K.speed; if (d < 1.9 && e.cd <= 0) { e.mode = 'wind'; e.mt = 0; } }
        } else {
          e.wt -= dt;
          if (e.wt <= 0) { e.wt = rnd(1.5, 3.5); const an = rnd(0, Math.PI * 2); e.wander.set(Math.cos(an), Math.sin(an)); if (Math.hypot(e.x - e.home.x, e.y - e.home.y) > 4) e.wander.set(e.home.x - e.x, e.home.y - e.y).normalize(); if (Math.random() < 0.35) e.wander.set(0, 0); }
          mx = e.wander.x; my = e.wander.y; spd = 0.8;
        }
      } else if (e.mode === 'wind') {
        const T0 = e.kind === 'grunt' ? 0.5 : e.kind === 'jar' ? 0.6 : 0.9;
        face = e.kind === 'grunt' ? e.aim : toP;
        if (e.kind === 'grunt' && e.mt < T0 * 0.6) e.aim.copy(toP); // locks its aim shortly before it goes
        if (e.mt >= T0) {
          if (e.kind === 'grunt') { e.mode = 'dash'; e.mt = 0; }
          if (e.kind === 'jar') { spitOrb(e, toP); e.mode = 'recover'; e.mt = 0; }
          if (e.kind === 'brute') {
            e.mode = 'recover'; e.mt = 0; ctx.shake(0.3); sfx('rumble');
            for (let k = 0; k < 26; k++) { const an = (k / 26) * Math.PI * 2; spark(new THREE.Vector3(e.x + Math.cos(an) * 0.4, surf(e.x, e.y) + 0.1, e.y + Math.sin(an) * 0.4), { mat: k % 2 ? smokeMats[1] : dustMats[0], v: new THREE.Vector3(Math.cos(an) * 4, rnd(0.3, 1), Math.sin(an) * 4), life: 0.45, size: 0.1, grow: 1.5 }); }
            if (d < 1.7 && !glide) hurtPlayer(foeDmg(2));
          }
        }
      } else if (e.mode === 'dash') {
        mx = e.aim.x; my = e.aim.y; spd = 8.5; face = e.aim;
        if (Math.random() < dt * 40) spark(new THREE.Vector3(e.x, surf(e.x, e.y) + 0.5, e.y), { mat: smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(0, rnd(0.2, 0.6), 0), life: 0.5, size: 0.09, grow: 2 });
        if (d < 0.7 && !glide) hurtPlayer(foeDmg(1));
        if (e.mt > 0.33) { e.mode = 'recover'; e.mt = 0; }
      } else if (e.mode === 'recover') {
        if (e.mt > (e.kind === 'brute' ? 1.0 : e.kind === 'jar' ? 0.4 : 0.7)) { e.mode = 'move'; e.mt = 0; e.cd = e.kind === 'jar' ? rnd(1.8, 2.8) : rnd(1.2, 2.2); }
      }
      // telegraph visuals
      const wind = e.mode === 'wind' ? Math.min(1, e.mt / (e.kind === 'grunt' ? 0.5 : e.kind === 'jar' ? 0.6 : 0.9)) : 0;
      e.lane.material.opacity = e.kind === 'grunt' && e.mode === 'wind' ? 0.25 + 0.45 * wind : 0;
      e.lane.position.set(e.x, surf(e.x, e.y) + 0.04, e.y); e.lane.rotation.y = Math.atan2(e.aim.x, e.aim.y) + Math.PI;
      e.ring.material.opacity = e.kind === 'brute' && e.mode === 'wind' ? 0.8 : 0;
      e.disc.material.opacity = e.kind === 'brute' && e.mode === 'wind' ? 0.12 + 0.25 * wind : 0;
      e.disc.scale.setScalar(Math.max(0.01, wind));
      for (const m of [e.ring, e.disc]) m.position.set(e.x, surf(e.x, e.y) + 0.04, e.y);
      e.eyeMat.color.setRGB(1, 0.42, 0.54).multiplyScalar(3.2 + wind * 4);

      const kbScale = e.kind === 'brute' ? 0.4 : 1;
      let vx = mx * spd + e.kb.x * kbScale, vy = my * spd + e.kb.y * kbScale;
      e.kb.multiplyScalar(Math.max(0, 1 - dt * 9));
      const cx = Math.floor(e.x), cy = Math.floor(e.y);
      const nx = e.x + vx * dt, ny = e.y + vy * dt;
      const okx = tileFree(Math.floor(nx + Math.sign(vx) * 0.25), cy, cx, cy), oky = tileFree(cx, Math.floor(ny + Math.sign(vy) * 0.25), cx, cy);
      if (okx) e.x = nx; else { e.wt = 0; if (e.mode === 'dash') { e.mode = 'recover'; e.mt = 0; e.stun = 0.5; } }
      if (oky) e.y = ny; else { e.wt = 0; if (e.mode === 'dash') { e.mode = 'recover'; e.mt = 0; e.stun = 0.5; } }
      const moving = Math.hypot(vx, vy) > 0.2;
      const fv = face ?? (moving ? new THREE.Vector2(mx, my) : null);
      if (fv && fv.lengthSq() > 0.01) { const want = Math.atan2(fv.x, fv.y); const dd = ((want - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e.yaw += dd * Math.min(1, dt * 10); }
      e.model.rotation.y = e.yaw;
      e.g.position.set(e.x, surf(e.x, e.y), e.y);
      VM.animateVox(e.rig, dt, t, moving, spd > 1.5);
      // poses
      const R = e.rig;
      e.model.position.y = Math.sin(t * 3 + e.t0) * 0.05 + 0.06;
      e.model.scale.set(e.K.scale, e.K.scale * (e.mode === 'wind' && e.kind !== 'brute' ? 1 - 0.14 * wind : 1), e.K.scale);
      R.pivot.rotation.x = e.mode === 'wind' && e.kind === 'grunt' ? 0.35 * wind : e.mode === 'dash' ? 0.5 : 0;
      if (e.kind === 'brute' && e.mode === 'wind') { R.arms[0].rotation.x = R.arms[1].rotation.x = -3.0 * wind; }
      else if (e.kind === 'brute' && e.mode === 'recover') { R.arms[0].rotation.x = R.arms[1].rotation.x = -0.6; R.pivot.rotation.x = 0.25; }
      else if (e.kind === 'jar' && e.mode === 'wind') { R.headG.rotation.z = Math.sin(t * 40) * 0.12 * wind; R.headG.rotation.x = -0.3 * wind; }
      else if (e.mode === 'dash') { R.arms[0].rotation.x = R.arms[1].rotation.x = 1.4; }
      else { R.headG.rotation.z = 0; if (d < 1.6 && e.kind === 'grunt') R.arms[0].rotation.x = R.arms[1].rotation.x = -1.3 + Math.sin(t * 10) * 0.3; }
      e.smokeT -= dt;
      if (e.smokeT <= 0) { e.smokeT = 0.09; spark(new THREE.Vector3(e.x + rnd(-0.25, 0.25), surf(e.x, e.y) + rnd(0.1, 0.9) * e.K.scale, e.y + rnd(-0.25, 0.25)), { mat: smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.15, 0.15), rnd(0.3, 0.8), rnd(-0.15, 0.15)), life: 0.9, size: 0.06, grow: 2 }); }
    }
    // black-breath orbs from the jar ones: slow, can be cut with the 빗창
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i]; o.d += o.v.length() * dt;
      o.m.position.x += o.v.x * dt; o.m.position.z += o.v.y * dt; o.m.rotation.y += dt * 5;
      const ox = o.m.position.x, oz = o.m.position.z;
      o.m.position.y = surf(ox, oz) + 0.85;
      if (Math.random() < dt * 30) spark(o.m.position.clone(), { mat: smokeMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.2, 0.2), rnd(0.2, 0.5), rnd(-0.2, 0.2)), life: 0.5, size: 0.07, grow: 1.5 });
      let gone = o.d > 8 || (!tileFree(Math.floor(ox), Math.floor(oz)) && !WATER(map.at(Math.floor(ox), Math.floor(oz))));
      if (!gone && Math.hypot(ox - p.x, oz - p.y) < 0.5) { hurtPlayer(foeDmg(1)); gone = true; }
      if (!gone && swing > 0.1 && Math.hypot(ox - (p.x + facing().x * 0.9), oz - (p.y + facing().y * 0.9)) < 0.7) gone = true; // cut it
      if (gone) { for (let k = 0; k < 10; k++) spark(o.m.position.clone(), { mat: smokeMats[k % 3], v: new THREE.Vector3(rnd(-1.5, 1.5), rnd(0.3, 1.5), rnd(-1.5, 1.5)), life: 0.5, size: 0.08, grow: 1.5 }); scene.remove(o.m); orbs.splice(i, 1); }
    }
    // respawn a few when the field has been cleared for a while
    const L = late();
    if (ctx.enemySpots && !ctx.calm?.() && enemies.length < ctx.enemySpots.length * (L ? 2 : 1)) {
      respawnT += dt;
      if (respawnT > (L ? 14 : 40)) {
        respawnT = 0;
        const free = ctx.enemySpots.filter(([x, y]) => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > 10 && !enemies.some((e) => Math.hypot(e.home.x - x - 0.5, e.home.y - y - 0.5) < 1));
        for (let n = 0; n < (L ? 2 : 1) && free.length; n++) { const [x, y] = free.splice(Math.floor(Math.random() * free.length), 1)[0]; makeEnemy(x + 0.5, y + 0.5, ['grunt', 'jar', 'brute'][Math.floor(Math.random() * 3)]); }
      }
    }
    for (let i = heals.length - 1; i >= 0; i--) {
      const h = heals[i]; h.t += dt; h.m.rotation.y += dt * 1.6;
      const hd = Math.hypot(h.x - p.x, h.y - p.y);
      if (hd < 2.2 && hd > 0.05) { const k = Math.min(1, dt * 5 / hd); h.x += (p.x - h.x) * k; h.y += (p.y - h.y) * k; } // rolls to you
      h.m.position.set(h.x, surf(h.x, h.y) + 0.35 + Math.sin(h.t * 3) * 0.07, h.y); h.halo.material.opacity = 0.35 + 0.25 * Math.sin(h.t * 4);
      if (h.t > 26) h.m.visible = Math.floor(h.t * 8) % 2 === 0; // blinks before it fades
      if (Math.hypot(h.x - p.x, h.y - p.y) < 0.8) {
        scene.remove(h.m); heals.splice(i, 1); sfx('pick'); const D = DROP[h.kind] ?? DROP.obunjagi;
        if (st.hp < st.hpMax) { st.hp = Math.min(st.hpMax, st.hp + D.amt); drawHp(); ctx.stats?.add('food', D.name); ctx.toast(`${D.name}${D.amt === 2 ? '을' : '를'} 먹었다.`, D.amt === 2 ? '체력 한 칸 회복' : '체력 반 칸 회복'); }
        else { const id = h.kind === 'jeonbok' ? 'rawJeonbok' : 'obunjagi'; ctx.bag.food = ctx.bag.food ?? {}; ctx.bag.food[id] = (ctx.bag.food[id] ?? 0) + 1; ctx.toast(`${D.name}${D.amt === 2 ? '을' : '를'} 보따리에 넣었다.`, '배가 부르다 · 다치면 F로 먹자'); }
      }
      else if (h.t > 30) { scene.remove(h.m); heals.splice(i, 1); }
    }
    // shards: bob and get picked up
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]; s.t += dt;
      s.m.position.y = surf(s.x, s.y) + 0.25 + Math.sin(s.t * 3) * 0.06; s.m.rotation.y += dt * 1.5;
      if (Math.hypot(s.x - p.x, s.y - p.y) < 0.8 + (G().pickR ?? 0)) {
        scene.remove(s.m); shards.splice(i, 1); sfx('pick');
        ctx.bag.jogak = (ctx.bag.jogak ?? 0) + 1; if (G().coin) ctx.bag.don = (ctx.bag.don ?? 0) + G().coin; ctx.hud();
        ctx.toast('검은 조각을 손에 넣었다!', ctx.bag.jogak === 1 ? '잡귀가 흩어지며 남긴 것 · 갈옷집에서 엽전으로 바꿔 준다' : `${ctx.bag.jogak}개째`);
      }
    }
    // the fire-shrine ember breathes
    if (shrineSpot) { shrineSpot.core.position.y = 0.55 + Math.sin(t * 2) * 0.05; shrineSpot.core.rotation.y = t * 1.4; shrineSpot.light.intensity = 4 + Math.sin(t * 9) * Math.sin(t * 5.3) * 1.2; if (Math.random() < dt * 6) spark(new THREE.Vector3(shrineSpot.g.position.x + rnd(-0.1, 0.1), shrineSpot.g.position.y + 0.6, shrineSpot.g.position.z + rnd(-0.1, 0.1)), { mat: emberMats[Math.floor(Math.random() * 3)], v: new THREE.Vector3(rnd(-0.2, 0.2), rnd(0.5, 1.2), rnd(-0.2, 0.2)), life: 0.9, size: 0.035 }); }
    updateParts(dt);
  }

  return {
    fx: (p, n, kind) => { for (let i = 0; i < n; i++) spark(p.clone(), { mat: kind === 'holy' ? holyMat : kind === 'gold' ? emberMats[2] : smokeMats[i % 3], v: new THREE.Vector3(rnd(-1.5, 1.5), rnd(0.4, 2.2), rnd(-1.5, 1.5)), life: kind === 'smoke' ? 0.8 : 0.6, size: kind === 'smoke' ? 0.1 : 0.05, grow: kind === 'smoke' ? 2 : 0 }); },
    hurt: (n) => hurtPlayer(n), redraw: () => { lastHp = -1; drawHp(); }, spawn: (x, y, k) => makeEnemy(x, y, k),
    despawn: (e) => { const i = enemies.indexOf(e); if (i >= 0) { scene.remove(e.g, e.lane, e.ring, e.disc); enemies.splice(i, 1); } }, // a field foe left far behind (the island streams them in and out)
    st, enemies, update, attack, useSkill, cycleSkill, learn, tryAct, canSwim, attachBitchang,
    gliding: () => !!glide, diving: () => dive > 0,
    save: () => ({ hp: st.hp, hpMax: st.hpMax, breathMax: st.breathMax, br12: true, skills: st.skills, skillSel: st.sel }),
    bless: (hp, br) => { st.hpMax += hp; st.hp = Math.min(st.hpMax, st.hp + hp); st.baseBreath = (st.baseBreath ?? st.breathMax) + br; st.breathMax += br; st.breath = st.breathMax; lastHp = -1; drawHp(); }, // each shrine: a little more of both
    grow: (kind) => { if (kind === 'hp') { st.hpMax += 2; st.hp = st.hpMax; } else if (kind === 'half') { st.hpMax += 1; st.hp = st.hpMax; } else { st.breathMax += 15; st.baseBreath = (st.baseBreath ?? st.breathMax - 15) + 15; st.breath = st.breathMax; } lastHp = -1; drawHp(); }, // 신당: 반 칸 or 숨 한 칸 · 보스: 한 칸
  };
}
