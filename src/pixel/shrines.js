// 본향당 퍼즐 방 (기획안: 마을 신당에서 따온 작은 퍼즐). 풀면 숨결 하나, 4곳마다 체력이나 숨을 키운다.
//  · 해신당 (숨비마을 갯가): 요왕께 올리는 먹돌 두 개를 제단 앞 자리에 밀어 놓기
//  · 본향당 (오름 들녘 북서): 바람이 물색 천을 흔든 순서를 기억해 천을 같은 순서로 만지기
//  · 등불 당 (오름 들녘 동쪽): 불씨로 네 돌등에 한꺼번에 불 밝히기
import * as THREE from 'three';
import { Vox, voxMesh } from './voxel.js';
import * as VM from './voxmodels.js';
import { sfx } from './audio.js';
import { josa } from './saves.js';

const BAS = [0x3a3e46, 0x4c515c, 0x5c626e, 0x6e7582];
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false });

function icon() {
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
  const rows = ['......aaa.......', '....aabbbaa.....', '...abbbbbbba....', '..abbcbbbdbba...', '..abbbbebbbba...', '...abbbbbbba....', '....aaacaaa.....', '......cfc.......', '.....dcfcg......', '......cfc.......', '......cfc.......', '.....ccfcc......', '....hhhhhhh.....', '...hhhhhhhhh....', '................', '................'];
  const P = { a: '#2a4a30', b: '#3f7a48', c: '#5a3a22', d: '#d8303a', e: '#f4d040', f: '#7a5030', g: '#3a7ad8', h: '#5c626e' };
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) { g.fillStyle = P[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}
const ICON = icon();

export function shrineSites(mapName) {
  if (mapName === 'village') return [
    { id: 'haesin', kind: 'stones', name: '해신당', altar: [30, 10], targets: [[29, 11], [31, 11]], stones: [[29, 13], [30, 14]], clear: [28, 9, 32, 16] },
    // 일뤠당 riddle: set each house's 정낭 to say how far its people went (고·양·부, the three founding clans)
    { id: 'ilwe', kind: 'gates', name: '일뤠당', altar: [23, 27], gates: [{ yard: 'h5', who: '고씨네', want: 1 }, { yard: 'h7', who: '양씨네', want: 3 }, { yard: 'h8', who: '부씨네', want: 2 }], clear: [22, 26, 24, 28] },
  ];
  return [
    { id: 'bonhyang', kind: 'cloth', name: '본향당', altar: [9, 8], posts: [[6, 6], [12, 6], [6, 9], [12, 9]], colors: [0xd8303a, 0xf4d040, 0x3a7ad8, 0xf4f0e6] },
    // 궤네깃당 (김녕): 아홉 돌등 — 하나를 만지면 그것과 위아래양옆이 함께 켜지고 꺼진다. 아홉 다 밝히기
    { id: 'deungbul', kind: 'lamps', name: '궤네깃당', altar: [47, 33], lamps: [[45, 27], [47, 27], [49, 27], [45, 29], [47, 29], [49, 29], [45, 31], [47, 31], [49, 31]], clear: [43, 25, 51, 33] },
  ];
}

export const SHRINE_ICON = ICON;
export function createShrines(ctx) {
  const { scene, map, world, player, mapName } = ctx;
  const done = ctx.saved.shrines ?? {};
  const surf = (x, y) => (map.surface ? map.surface(x, y) : 0);
  // on the open island a place's puzzles sit at its offset
  const ox = ctx.ox ?? 0, oy = ctx.oy ?? 0, mv = (p) => [p[0] + ox, p[1] + oy];
  const sites = shrineSites(mapName).map((s0) => { const s = { ...s0 }; for (const k of ['altar']) if (s[k]) s[k] = mv(s[k]); for (const k of ['targets', 'stones', 'posts', 'lamps']) if (s[k]) s[k] = s[k].map(mv); if (s.clear) s.clear = [s.clear[0] + ox, s.clear[1] + oy, s.clear[2] + ox, s.clear[3] + oy]; return s; });
  const S = 1 / 16, E = 1 / 8;
  const anims = [];

  function altarAt(x, y) {
    const m = voxMesh(VM.altar(), S, [0, 0, 0]); m.castShadow = true;
    m.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); scene.add(m);
    world.solids.add(`${x},${y}`);
    return m;
  }
  function reward(site) {
    done[site.id] = true; ctx.onSolve?.(site.id);
    if (ctx.reward) { ctx.reward(site); return; }
    sfx('chime'); ctx.bag.sum++; ctx.bag.dang = (ctx.bag.dang ?? 0) + 1; ctx.hud();
    ctx.fanfare({ icon: ICON, kicker: `${josa(site.name, '을를')} 깨웠다`, title: `할망의 숨결 ${ctx.bag.sum} / 40`, desc: '몸을 키울 힘을 하나 고르자' }, () => ctx.growth());
  }


  // ---------------------------------------------------------------- 해신당: 먹돌 밀기
  const stones = [];
  for (const site of sites) {
    if (site.kind !== 'cloth') site.altarMesh = altarAt(...site.altar); // the 본향당 altar already stands in the world
    if (site.kind === 'stones') {
      site.hollows = site.targets.map(([x, y]) => {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.4, 20).rotateX(-Math.PI / 2), glow(0x8cf0e0, 1)); m.material.opacity = 0.5;
        m.position.set(x + 0.5, 0.03, y + 0.5); scene.add(m);
        const pit = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c2026, transparent: true, opacity: 0.55, depthWrite: false }));
        pit.position.set(x + 0.5, 0.02, y + 0.5); scene.add(pit);
        return m;
      });
      const starts = done[site.id] ? site.targets : site.stones;
      for (const [x, y] of starts) {
        const v = new Vox(); v.ball(0, 5, 0, 5.6, 5, 5.6, (X, Y, Z) => BAS[Math.floor(h3(X, Y, Z) * 4)]);
        const m = voxMesh(v, S, [0, 0, 0]); m.castShadow = m.receiveShadow = true;
        m.position.set(x + 0.5, 0, y + 0.5); scene.add(m);
        const st = { m, x, y, x0: x, y0: y, k: 1, site };
        stones.push(st); world.solids.add(`${x},${y}`);
      }
    }
    if (site.kind === 'cloth') {
      site.flags = site.posts.map(([x, y], i) => {
        const g = new THREE.Group();
        const pv = new Vox(); pv.box(0, 0, 0, 1, 22, 1, 0x6a4a2e); pv.box(-1, 22, 0, 2, 22, 1, 0x5a3a22);
        g.add(voxMesh(pv, S, [0, 0, 0]));
        const cloth = new THREE.Group(); cloth.position.set(1 / 16, 21 / 16, 1 / 32);
        const cv = new Vox(); cv.box(0, -12, 0, 3, 0, 0, (X, Y) => (Y % 4 === 0 ? new THREE.Color(site.colors[i]).multiplyScalar(0.8).getHex() : site.colors[i]));
        const cm = voxMesh(cv, S, [0, 0, 0]); cm.castShadow = true; cloth.add(cm); g.add(cloth);
        const light = new THREE.PointLight(site.colors[i], 0, 3, 2); light.position.y = 1; g.add(light);
        g.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); scene.add(g);
        world.solids.add(`${x},${y}`);
        return { g, cloth, light, x, y, hi: 0, seed: i * 1.7 };
      });
      site.seq = [2, 0, 3, 1, 0];
      site.state = { mode: 'idle', i: 0, t: 0 };
    }
    if (site.kind === 'lamps') {
      site.lampObjs = site.lamps.map(([x, y]) => {
        const v = new Vox();
        v.box(-2, 0, -2, 2, 1, 2, (X, Y, Z) => BAS[Math.floor(h3(X, Y, Z) * 4)]);
        v.box(-1, 2, -1, 1, 6, 1, (X, Y, Z) => BAS[Math.floor(h3(X, Y, Z) * 4)]);
        v.box(-3, 7, -3, 3, 7, 3, BAS[1]); v.box(-2, 8, -2, 2, 11, 2, (X, Y, Z) => (Math.abs(X) < 2 && Math.abs(Z) < 2 ? 0x1a1414 : BAS[2])); v.box(-1, 9, -2, 1, 10, 2, 0x1a1414); v.box(-2, 9, -1, 2, 10, 1, 0x1a1414);
        v.box(-3, 12, -3, 3, 12, 3, BAS[1]); v.box(-1, 13, -1, 1, 13, 1, BAS[2]);
        const g = new THREE.Group(); const m = voxMesh(v, E / 1.25, [0, 0, 0]); m.castShadow = true; g.add(m);
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), glow(0xffb040, 3)); flame.position.y = 9.5 * E / 1.25; flame.visible = false; g.add(flame);
        const light = new THREE.PointLight(0xff9a4a, 0, 4.5, 1.6); light.position.y = 0.7; g.add(light);
        g.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); scene.add(g);
        world.solids.add(`${x},${y}`);
        return { g, flame, light, x, y, lit: done[site.id] ? 1 : 0 };
      });
    }
  }

  // ---------------------------------------------------------------- 일뤠당: 정낭 수수께끼
  const E8 = 1 / 8;
  function setPoles(o, n) {
    o.poles = n;
    const poles = o.mesh.children.slice(2);
    poles.forEach((c, k) => {
      if (k < n) { c.position.set(0, (2 + k * 2) * E8, 0); c.rotation.set(0, 0, 0); }
      else { c.position.set(1.3, 0.05 + k * 0.08, 0.3 + k * 0.15); c.rotation.set(0, 1.2, 0.1); }
    });
    for (const dx of [-1, 0]) { const k = `${Math.floor(o.x + dx)},${Math.floor(o.y)}`; if (n === 3) world.solids.add(k); else world.solids.delete(k); }
  }
  for (const site of sites) if (site.kind === 'gates') {
    site.gateObjs = site.gates.map((g) => ({ ...g, o: map.objects.find((o) => o.kind === 'jeongnang' && o.yard === g.yard) }));
    if (done[site.id]) site.gateObjs.forEach((g) => setPoles(g.o, g.want));
  }
  function gatesSolved(site) { return site.gateObjs.every((g) => g.o.poles === g.want); }

  // push a stone: returns true when the player's step pushes one
  function tryPush(x, y, dx, dy) {
    const s = stones.find((q) => q.x === x && q.y === y);
    if (!s) return false;
    if (done[s.site.id]) return 'blocked';
    if (s.site.targets?.some(([tx, ty]) => tx === x && ty === y)) return 'blocked'; // settled in a hollow: stays put (E at the altar resets)
    const nx = x + dx, ny = y + dy;
    const free = !ctx.blockedFor(nx, ny) && !stones.some((q) => q.x === nx && q.y === ny) && !(s.site.altar[0] === nx && s.site.altar[1] === ny);
    if (!free || s.k < 1) return 'blocked';
    world.solids.delete(`${x},${y}`); world.solids.add(`${nx},${ny}`);
    s.x0 = s.x; s.y0 = s.y; s.x = nx; s.y = ny; s.k = 0;
    ctx.shake(0.05);
    return true;
  }
  function checkStones(site) {
    const ok = site.targets.every(([x, y]) => stones.some((q) => q.site === site && q.x === x && q.y === y));
    site.hollows.forEach((h, i) => { const [x, y] = site.targets[i]; h.material.opacity = stones.some((q) => q.x === x && q.y === y) ? 1 : 0.5; });
    if (ok && !done[site.id]) {
      setTimeout(() => ctx.say(site.name, [['둥근 먹돌 두 개가 제단 앞에 나란히 놓였다.', ''], ['"요왕님아, 바당 길 열어 줍서. 물질 간 사람덜 무사히 돌아오게 해 줍서."', '용왕님, 바닷길을 열어 주세요. 물질 간 사람들이 무사히 돌아오게 해 주세요.']], () => reward(site)), 350);
    }
  }

  // 궤네깃당: touching a lamp flips it and the ones above, below and beside it (아홉 다 밝히기)
  function flip(site, i) {
    const r = Math.floor(i / 3), c = i % 3;
    for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr > 2 || cc > 2) continue; const l = site.lampObjs[rr * 3 + cc]; l.lit = l.lit ? 0 : 1; }
  }
  for (const site of sites) if (site.kind === 'lamps' && !done[site.id]) { for (const l of site.lampObjs) l.lit = 1; for (let k = 0; k < 5; k++) flip(site, Math.floor(Math.random() * 9)); if (site.lampObjs.every((l) => l.lit)) flip(site, 4); }
  function lightLamp(site, l) {
    if (done[site.id]) return;
    flip(site, site.lampObjs.indexOf(l)); sfx('burst');
    if (site.lampObjs.every((q) => q.lit)) setTimeout(() => ctx.say(site.name, [['아홉 돌등이 한꺼번에 밝았다.', ''], ['"하나만 보면 다른 것이 꺼진다. 모두를 함께 보아라."', '— 궤네기또의 목소리를 닮은 바람']], () => reward(site)), 500);
  }
  function onEmber(bx, bz) {
    for (const site of sites) if (site.kind === 'lamps' && !done[site.id]) for (const l of site.lampObjs) {
      if (Math.hypot(l.x + 0.5 - bx, l.y + 0.5 - bz) < 0.95) { lightLamp(site, l); return true; }
    }
    return false;
  }

  // E at a shrine
  function tryAct(fx, fy) {
    for (const site of sites) {
      const [ax, ay] = site.altar;
      const atAltar = fx === ax && fy === ay;
      if (site.kind === 'stones' && atAltar) {
        if (done[site.id]) { ctx.say(site.name, [['요왕님께 올린 먹돌이 그대로 놓여 있다.', ''], ['바다 냄새가 난다.', '']]); return true; }
        ctx.say(site.name, [['바닷가의 해신당. 요왕(용왕)님께 뱃길과 물질의 무사를 빌던 곳이다.', ''], ['제단 앞 움푹 팬 자리 두 곳이 비어 있다. 먹돌을 밀어 채워 보자.', ''], ['(돌 쪽으로 걸으면 민다 · 꼬이면 제단을 조사해 처음부터)', '']], () => {
          for (const s of stones) if (s.site === site) { world.solids.delete(`${s.x},${s.y}`); }
          stones.filter((s) => s.site === site).forEach((s, i) => { const [x, y] = site.stones[i]; s.x0 = s.x; s.y0 = s.y; s.x = x; s.y = y; s.k = 0; world.solids.add(`${x},${y}`); });
          checkStones(site);
        });
        return true;
      }
      if (site.kind === 'cloth') {
        const fi = site.flags.findIndex((f) => f.x === fx && f.y === fy);
        if (atAltar) {
          if (done[site.id]) { ctx.say(site.name, [['신목의 물색 천이 바람에 흔들린다.', ''], ['고개를 숙였다.', '']]); return true; }
          ctx.say(site.name, [['마을을 지켜 주는 본향신을 모신 본향당이다.', ''], ['고개를 숙이자 바람이 일더니 물색 천이 하나씩 차례로 나부낀다.', ''], ['바람이 흔든 순서대로 천을 만져 보자. (E)', '']], () => { site.state = { mode: 'show', i: 0, t: -0.4 }; });
          return true;
        }
        if (fi >= 0) {
          if (done[site.id] || site.state.mode !== 'input') { ctx.toast('물색 천이 바람에 나부낀다.'); return true; }
          const f = site.flags[fi]; f.hi = 0.6;
          if (site.seq[site.state.i] === fi) {
            site.state.i++;
            if (site.state.i >= site.seq.length) { site.state.mode = 'done'; setTimeout(() => ctx.say(site.name, [['바람이 잦아들더니, 신목이 크게 한 번 몸을 떨었다.', ''], ['"잊어불지 말라." 할망 목소리를 닮은 바람이 스쳐 간다.', '"잊어버리지 마라."']], () => reward(site)), 400); }
          } else { site.state = { mode: 'show', i: 0, t: -0.9 }; ctx.toast('바람이 다시 분다.', '순서를 처음부터 다시 보자.'); }
          return true;
        }
      }
      if (site.kind === 'gates') {
        if (atAltar) {
          if (done[site.id]) { ctx.say(site.name, [['아이덜 무사허게 자라게 해 줍서.', '아이들이 무사히 자라게 해 주세요.']]); return true; }
          ctx.onClue?.(site.id);
          ctx.say(site.name, [
            ['일뤠당. 아이들이 아프지 않고 자라길 비는 당이다. 돌에 글귀가 새겨져 있다.', ''],
            ['정낭은 제주 집 대문에 걸친 나무 막대. 몇 개 걸렸는지로 집 사람이 어디 갔는지 알린다.', '0개 집에 있음 · 1개 곧 돌아옴 · 2개 조금 멀리 · 3개 멀리 나감'],
            ['"고씨네 할망은 아침에 밭에 잠깐 나가고,"', ''],
            ['"양씨네는 육지 가서 오래 안 오고,"', ''],
            ['"부씨네는 오일장 갔다 저녁에 온다."', ''],
            ['"집집마다 정낭이 바르게 말하믄, 당이 웃으리라."', '집집마다 정낭이 바르게 말하면, 당이 웃으리라.'],
          ]);
          return true;
        }
        const g = site.gateObjs.find((q) => (Math.abs(q.o.x - 0.5 - fx) <= 1 && Math.floor(q.o.y) === fy) || Math.hypot(q.o.x - 0.5 - player.tx, q.o.y - 0.5 - player.ty) < 1.7); // facing it, or just standing by it
        if (g) {
          if (done[site.id]) { ctx.toast(`${g.who} 정낭`, ['비어 있음', '곧 돌아옴', '조금 멀리', '멀리 나감'][g.o.poles]); return true; }
          if ((g.o.poles + 1) % 4 === 3 && player.ty === Math.floor(g.o.y) && Math.abs(player.tx + 0.5 - g.o.x) < 1.1) { ctx.toast('정낭 한가운데에 서 있다.', '한 걸음 물러나서 걸자.'); return true; }
          setPoles(g.o, (g.o.poles + 1) % 4);
          ctx.toast(`${g.who} 정낭 · 나무 ${g.o.poles}개`, ['집에 사람이 있음', '곧 돌아옴', '조금 멀리 나감', '멀리 나감'][g.o.poles]);
          if (gatesSolved(site)) setTimeout(() => ctx.say(site.name, [['어디선가 아이 웃음소리를 닮은 바람이 지나간다.', ''], ['세 집의 정낭이 저마다 바르게 말하고 있다.', '']], () => { done[site.id] = true; reward(site); }), 400);
          return true;
        }
      }
      if (site.kind === 'lamps' && !done[site.id]) {
        const l = site.lampObjs.find((q) => q.x === fx && q.y === fy) ?? site.lampObjs.find((q) => Math.hypot(q.x - ctx.player.tx, q.y - ctx.player.ty) < 1.05);
        if (l) { lightLamp(site, l); return true; }
      }
      if (site.kind === 'lamps' && atAltar) {
        if (done[site.id]) { ctx.say(site.name, [['네 돌등이 밝게 타고 있다.', '']]); return true; }
        ctx.say(site.name, [['김녕 큰 굴의 신 궤네기또를 모신 당. 돌등 아홉이 세 줄로 서 있다.', ''], ['돌에 새긴 글귀: "아홉 불이 함께 밝을 때 당이 깨어나리라."', ''], ['돌등을 만지면(E · 불씨도 된다) 그 돌등과 위아래 · 양옆의 돌등이 함께 켜지고 꺼진다. 아홉을 모두 밝히자.', '']]);
        return true;
      }
    }
    return false;
  }

  function update(dt, t) {
    for (const s of stones) {
      if (s.k < 1) {
        s.k = Math.min(1, s.k + dt * 6.5); const e = s.k * s.k * (3 - 2 * s.k);
        s.m.position.set(s.x0 + (s.x - s.x0) * e + 0.5, 0, s.y0 + (s.y - s.y0) * e + 0.5);
        s.m.rotation.x += (s.y - s.y0) * dt * 6; s.m.rotation.z -= (s.x - s.x0) * dt * 6;
        if (s.k >= 1) checkStones(s.site);
      }
    }
    for (const site of sites) {
      if (site.kind === 'stones') site.hollows.forEach((h, i) => { h.rotation.y = t * 0.5; });
      if (site.kind === 'cloth') {
        const st = site.state;
        if (st.mode === 'show') {
          st.t += dt;
          const k = Math.floor(st.t / 0.85);
          if (st.t >= 0 && k < site.seq.length && st.t - k * 0.85 < dt * 1.5) site.flags[site.seq[k]].hi = 0.65;
          if (k >= site.seq.length) { st.mode = 'input'; st.i = 0; }
        }
        for (const f of site.flags) {
          f.hi = Math.max(0, f.hi - dt);
          const a = f.hi > 0 ? 1 : (done[site.id] ? 0.35 : 0.18);
          f.cloth.rotation.z = Math.sin(t * (f.hi > 0 ? 14 : 3) + f.seed) * 0.25 * a - (f.hi > 0 ? 0.9 : 0.1);
          f.cloth.rotation.x = Math.sin(t * 2.1 + f.seed) * 0.1 * a;
          f.light.intensity = f.hi > 0 ? 6 : done[site.id] ? 0.6 : 0;
        }
      }
      if (site.kind === 'lamps') for (const l of site.lampObjs) {
        const on = l.lit > 0, fl = 0.85 + 0.15 * Math.sin(t * 13 + l.x) * Math.sin(t * 7.3);
        l.flame.visible = on; l.light.intensity = on ? 3.5 * fl : 0;
        if (on) { l.flame.scale.set(1, 0.8 + 0.5 * fl, 1); l.flame.rotation.y = t * 3; }
      }
    }
  }
  // for the quest card: the 정낭 that are still wrong, in walking order
  const CLUE = { h5: '할망이 아침에 밭에 잠깐 나감', h7: '육지 가서 오래 안 옴', h8: '오일장 갔다 저녁에 옴' };
  const wrongGates = () => sites.filter((x) => x.kind === 'gates' && !done[x.id]).flatMap((x) => x.gateObjs.filter((g) => g.o.poles !== g.want).map((g) => ({ x: g.o.x, y: g.o.y, who: g.who, clue: CLUE[g.yard] ?? '' })));
  return { update, tryAct, tryPush, onEmber, wrongGates, save: () => done };
}
