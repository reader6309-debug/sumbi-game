// 섬살이: 엽전을 벌고 쓰는 방법들.
//  벌기 — 낚시(물가에서 E), 현상금 방(잡귀 사냥), 해산물·검은 조각 팔기, 도박(투전·윷)
//  쓰기 — 장터(숨결이 깃든 무기·갑옷, 음식), 갈옷집·보부상(옷·장신구), 목장 말 뽑기
//  탈것 — 내 말(H로 부르기), 들녘의 흑우(느리지만 힘이 세다)
import * as THREE from 'three';
import { voxMesh } from './voxel.js';
import * as VM from './voxmodels.js';
import { WATER } from './map.js';
import { sfx } from './audio.js';
import { josa } from './saves.js';

// ---------------------------------------------------------------- 장터 물건
export const GEAR = {
  weapon: {
    bitchang: { name: '할망의 빗창', price: 0, fx: {}, desc: '물질할 때 전복을 따던 쇠꼬챙이. 손에 익는다.' },
    sword: { name: '바람의 숨결이 깃든 검', price: 45, fx: { atk: 0.35, reach: 0.2 }, desc: '공격 +35% · 범위 +20% · 휘두르면 바람이 따른다' },
    bow: { name: '한라의 숨결이 깃든 활', price: 60, fx: { bow: 1 }, desc: '화살을 쏜다 · 멀리서 잡귀를 맞힌다 (3연사 마지막 화살은 관통)' },
    hwal_gold: { name: '용왕의 숨결이 깃든 작살', price: 120, fx: { atk: 0.6, reach: 0.4, thirdPlus: 1 }, desc: '공격 +60% · 범위 +40% · 3연타 마지막 일격 +1' },
    seolmun: { name: '설문대할망의 숨결이 깃든 창', price: 320, fx: { atk: 1.3, reach: 0.5, thirdPlus: 1 }, desc: '공격 +130% · 범위 +50% · 섬을 빚은 거인 할망의 창 · 큰 싸움을 위한 무기' },
  },
  armor: {
    none: { name: '평상복', price: 0, fx: {}, desc: '' },
    leather: { name: '흑우 가죽의 숨결이 깃든 갑옷', price: 40, fx: { def: -0.25 }, desc: '받는 피해 -25%' },
    stone: { name: '돌하르방의 숨결이 깃든 갑옷', price: 90, fx: { def: -0.4, knockResist: 1 }, desc: '받는 피해 -40% · 밀려나지 않는다' },
    halla: { name: '한라 산신의 숨결이 깃든 갑옷', price: 260, fx: { def: -0.6, knockResist: 1 }, desc: '받는 피해 -60% · 밀려나지 않는다 · 큰 싸움을 위한 갑옷' },
  },
  food: {
    gyul: { name: '진상 귤', price: 3, heal: 1, desc: '체력 반 칸' },
    omegi: { name: '오메기떡', price: 6, breath: 1, desc: '숨을 가득 채운다' },
    momguk: { name: '몸국', price: 8, heal: 4, warm: 1, desc: '체력 두 칸 · 이 지역의 추위를 잊는다' },
    golden: { name: '황금 전복', price: 50, heal: 99, maxUp: 1, desc: '체력을 모두 채우고, 이번 지역에서 체력 한 칸이 늘어난다' },
    bujeok: { name: '돌하르방 방패 부적', price: 25, shield: 4, desc: '돌하르방의 가호 · 이번 지역에서 공격 네 번을 막아 준다 (F로 쓴다)' },
  },
};
const FISH = [ // name, sell price, weight, heal when eaten (half shells). Endangered species are always let go.
  ['자리돔', 2, 34, 1], ['고등어', 3, 22, 1], ['쥐치', 3, 12, 1], ['벵에돔', 5, 10, 2], ['옥돔', 6, 9, 2], ['갈치', 7, 8, 2], ['방어', 10, 4, 3], ['다금바리', 22, 2, 4],
];
const PROTECTED = [['붉은바다거북', 0.8], ['상괭이', 0.6]]; // 멸종위기 · 놓아준다
// horse draw: name, speed, weight (%), coat
export const HORSES = [
  { id: 'pony', name: '조랑말', speed: 7.4, w: 46, coat: 'bay', desc: '작지만 성실하다' },
  { id: 'jeju', name: '제주마', speed: 8.6, w: 35, coat: 'chestnut', desc: '섬의 튼튼한 말' },
  { id: 'black', name: '먹빛 준마', speed: 10.2, w: 16, coat: 'black', desc: '바람처럼 달린다' },
  { id: 'white', name: '왕에게 버림받은 백마', speed: 13.5, w: 3, coat: 'white', desc: '궁궐에서 쫓겨난 전설의 백마. 누구보다 빠르다' },
];
const DRAW_PRICE = 30;

export function createEconomy(ctx) {
  const { scene, bag, player, map, world } = ctx;
  bag.gear = bag.gear ?? { weapon: 'bitchang', armor: 'none', owned: ['weapon:bitchang', 'armor:none'] };
  bag.food = bag.food ?? {};
  bag.fish = bag.fish ?? {};
  bag.bounty = bag.bounty ?? { kills: 0, level: 0 };
  const buffs = { maxUp: 0, warm: false, shield: 0 };

  // ---------------------------------------------------------------- generic list panel
  const el = document.createElement('div'); el.id = 'panel'; el.className = 'hide'; document.body.appendChild(el);
  let panel = null; // { title, rows: () => [{label, right, detail, on()}], footer, keys? }
  let row = 0;
  function openPanel(p) { panel = p; row = 0; el.classList.remove('hide'); draw(); }
  function closePanel() { panel = null; el.classList.add('hide'); }
  function draw() {
    if (!panel) return;
    const R = panel.rows(); row = Math.max(0, Math.min(R.length - 1, row));
    el.innerHTML = `<b>${panel.title}</b><div class="don">엽전 <strong>${bag.don ?? 0}</strong></div>${panel.top ? `<div class="top">${panel.top()}</div>` : ''}<div class="list">${R.map((r, i) => `<div class="${i === row ? 'on' : ''} ${r.dim ? 'dim' : ''}">${i === row ? '▶' : '　'} ${r.label}<span>${r.right ?? ''}</span></div>`).join('')}</div>${R[row]?.detail ? `<div class="detail">${R[row].detail}</div>` : ''}<small>${panel.footer ?? '↑↓ 고르기 · E 정하기 · Esc 나가기'}</small>`;
  }
  function key(code) {
    if (!panel) return false;
    if (panel.key?.(code)) { draw(); return true; }
    const R = panel.rows();
    if (code === 'ArrowDown') row = Math.min(R.length - 1, row + 1);
    else if (code === 'ArrowUp') row = Math.max(0, row - 1);
    else if (code === 'Escape' || code === 'KeyQ') { closePanel(); return true; }
    else if (['KeyE', 'Enter', 'Space'].includes(code)) R[row]?.on?.();
    draw(); return true;
  }
  const pay = (n) => { if ((bag.don ?? 0) < n) { ctx.toast('엽전이 모자란다.', ''); return false; } bag.don -= n; ctx.hud(); return true; };
  const owned = (slot, id) => bag.gear.owned.includes(`${slot}:${id}`);

  // ---------------------------------------------------------------- 장터 (무기 · 갑옷 · 음식)
  function market() {
    let tab = 0; const TABS = [['weapon', '무기'], ['armor', '갑옷'], ['food', '음식'], ['sell', '물고기 팔기'], ['resell', '되팔기']];
    openPanel({
      title: '장터 · 장돌뱅이 철수',
      top: () => TABS.map(([, n], i) => `<span class="${i === tab ? 'on' : ''}">${n}</span>`).join(''),
      footer: '←→ 종류 · ↑↓ 고르기 · E 사기/쓰기 · Esc 나가기',
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { tab = (tab + (c === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length; row = 0; return true; } return false; },
      rows: () => {
        const [slot] = TABS[tab];
        if (slot === 'resell') { // half price back for gear you no longer use, and spare food
          const L = [];
          for (const k of bag.gear.owned) { const [sl, id] = k.split(':'); const it = GEAR[sl]?.[id]; if (!it || !it.price || bag.gear[sl] === id) continue; const p = Math.floor(it.price / 2);
            L.push({ label: it.name, right: `${p} 엽전`, detail: `산 값의 절반에 되판다 · ${it.desc}`, on: () => { bag.gear.owned.splice(bag.gear.owned.indexOf(k), 1); bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(it.name, '을를')} 되팔았다.`, `+${p} 엽전`); } }); }
          for (const [id, it] of Object.entries(GEAR.food)) if ((bag.food[id] ?? 0) > 0 && it.price) { const p = Math.max(1, Math.floor(it.price / 2));
            L.push({ label: `${it.name} <em>${bag.food[id]}개</em>`, right: `${p} 엽전`, detail: '음식은 절반 값에 되판다', on: () => { bag.food[id]--; bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(it.name, '을를')} 되팔았다.`, `+${p} 엽전`); } }); }
          return L.length ? L : [{ label: '되팔 물건이 없다', dim: true, detail: '쓰지 않는 무기·갑옷과 남는 음식을 절반 값에 되판다 (지금 쓰는 것은 못 판다)' }];
        }
        if (slot === 'sell') { const L = FISH.filter(([n]) => bag.fish[n] > 0).map(([n, p]) => ({ label: `${n} <em>${bag.fish[n]}마리</em>`, right: `${p} 엽전`, on: () => { bag.fish[n]--; bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(n, '을를')} 팔았다.`, `+${p} 엽전`); } })); return L.length ? L : [{ label: '팔 물고기가 없다', dim: true, detail: '물가를 보고 E를 누르면 낚시를 한다' }]; }
        return Object.entries(GEAR[slot]).filter(([, it]) => it.price > 0 || slot !== 'food').map(([id, it]) => {
          if (slot === 'food') return { label: `${it.name} <em>${bag.food[id] ?? 0}개</em>`, right: `${it.price} 엽전`, detail: it.desc, on: () => { if (pay(it.price)) { bag.food[id] = (bag.food[id] ?? 0) + 1; ctx.stats?.inc('bought'); sfx('pick'); ctx.toast(`${josa(it.name, '을를')} 샀다.`, 'F로 먹는다'); } } };
          const have = owned(slot, id), worn = bag.gear[slot] === id;
          return { label: it.name, right: worn ? '착용 중' : have ? '보유 · E 착용' : `${it.price} 엽전`, detail: it.desc, on: () => {
            if (!have) { if (!pay(it.price)) return; bag.gear.owned.push(`${slot}:${id}`); ctx.stats?.inc('bought'); sfx('get'); }
            bag.gear[slot] = id; ctx.onGear(); ctx.toast(`${josa(it.name, '을를')} ${slot === 'weapon' ? '손에 쥐었다' : '입었다'}.`, it.desc);
          } };
        });
      },
    });
  }

  // ---------------------------------------------------------------- 음식 (F)
  function eatRows() {
    return [
      ...Object.entries(GEAR.food).filter(([id]) => (bag.food[id] ?? 0) > 0).map(([id, it]) => ({ label: `${it.name} <em>${bag.food[id]}개</em>`, detail: it.desc, on: () => eat(id) })),
      ...FISH.filter(([n]) => bag.fish[n] > 0).map(([n, , , h]) => ({ label: `${n} 구이 <em>${bag.fish[n]}마리</em>`, detail: `체력 ${h / 2}칸`, on: () => eatFish(n, h) })),
    ];
  }
  function eatMenu() {
    if (!eatRows().length) { ctx.toast('먹을 것이 없다.', '장터에서 사거나, 물가에서 낚시를 하자'); return; }
    openPanel({ title: '보따리 · 먹기', rows: eatRows });
  }
  function eatFish(n, h) {
    bag.fish[n]--; ctx.stats?.add('food', `${n} 구이`); const c = ctx.combat.st; c.hp = Math.min(c.hpMax, c.hp + h); ctx.combat.redraw(); sfx('pick');
    ctx.toast(`${n} 구이를 먹었다. 고소하다!`, `체력 ${h / 2}칸 회복`);
    if (!eatRows().length) closePanel();
  }
  function eat(id) {
    const it = GEAR.food[id]; if (!(bag.food[id] > 0)) return;
    bag.food[id]--; ctx.stats?.add('food', it.name); const c = ctx.combat.st;
    if (it.maxUp) { buffs.maxUp++; c.hpMax += 2; }
    if (it.heal) c.hp = Math.min(c.hpMax, c.hp + it.heal);
    if (it.breath) c.breath = c.breathMax;
    if (it.warm) buffs.warm = true;
    if (it.shield) { buffs.shield += it.shield; ctx.combat.redraw(); sfx('get'); ctx.toast(`${josa(it.name, '을를')} 몸에 지녔다.`, `방패 ${buffs.shield}번`); if (!eatRows().length) closePanel(); return; }
    ctx.combat.redraw(); sfx('pick'); ctx.toast(`${josa(it.name, '을를')} 먹었다.`, it.desc);
    if (!eatRows().length) closePanel();
  }

  // ---------------------------------------------------------------- 낚시
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8303a, roughness: 0.5 }));
  bob.visible = false; scene.add(bob);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.6 }));
  line.visible = false; scene.add(line);
  const fish = { on: false, t: 0, bite: 0, window: 0 };
  function canFish(fx, fy) { return !map.cave && WATER(map.at(fx, fy)) && !WATER(map.at(player.tx, player.ty)); }
  function startFish(fx, fy) {
    fish.on = true; fish.t = 0; fish.bite = 2 + Math.random() * 5; fish.window = 0; fish.x = fx + 0.5; fish.y = fy + 0.5;
    bob.position.set(fish.x, 0.05, fish.y); bob.visible = line.visible = true; sfx('splash');
    ctx.toast('낚싯줄을 던졌다…', '찌가 쑥 들어가면 바로 E!');
  }
  function reel() { // E while fishing
    if (fish.window > 0) {
      const prot = PROTECTED.find(([, w]) => Math.random() * 100 < w);
      if (prot) { sfx('chime'); ctx.onFish?.(prot[0]); ctx.stats?.add('fish', `${prot[0]} (놓아줌)`); ctx.toast(`${josa(prot[0], '이가')} 걸렸다… 멸종위기종이다.`, '조심스럽게 바다로 놓아주었다'); stopFish(); return; }
      const tot = FISH.reduce((a, f) => a + f[2], 0); let r = Math.random() * tot, pick = FISH[0];
      for (const f of FISH) { r -= f[2]; if (r <= 0) { pick = f; break; } }
      bag.fish[pick[0]] = (bag.fish[pick[0]] ?? 0) + 1; ctx.onFish?.(pick[0]); ctx.stats?.add('fish', pick[0]); sfx(pick[1] >= 20 ? 'get' : 'pick');
      ctx.toast(`${josa(pick[0], '을를')} 낚았다!`, `장터에서 ${pick[1]} 엽전에 팔거나 F로 구워 먹는다`);
    } else ctx.toast(fish.bite > fish.t ? '너무 일찍 당겼다.' : '놓쳤다…', '');
    stopFish();
  }
  function stopFish() { fish.on = false; bob.visible = line.visible = false; }

  // ---------------------------------------------------------------- 현상금 방 (잡귀 사냥)
  const BOUNTY = [[3, 10], [6, 22], [10, 40], [15, 65], [20, 100]];
  function bountyBoard() {
    const [need, pay2] = BOUNTY[Math.min(bag.bounty.level, BOUNTY.length - 1)];
    const done = bag.bounty.kills >= need;
    openPanel({ title: '현상금 방', rows: () => [
      { label: `검은 숨 잡귀 ${need}마리를 흩어라`, right: `${Math.min(bag.bounty.kills, need)} / ${need}`, detail: `관아에서 내건 방. 상금 ${pay2} 엽전. 오름 들녘과 굴속에 잡귀가 많다.` },
      { label: done ? `상금 받기 (${pay2} 엽전)` : '아직 받을 상금이 없다', dim: !done, on: () => { if (!done) return; bag.don += pay2; bag.bounty.kills -= need; bag.bounty.level++; ctx.hud(); sfx('get'); ctx.toast(`상금 ${pay2} 엽전을 받았다!`, '다음 방이 붙었다'); closePanel(); } },
    ] });
  }
  function onKill(kind) {
    bag.bounty.kills++;
    // 잡귀가 지니던 엽전: a little pocket money from every fight (brutes carry more)
    const drop = Math.random() < (kind === 'brute' ? 0.9 : 0.45) ? (kind === 'brute' ? 3 + Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 3)) : 0;
    if (drop) { bag.don = (bag.don ?? 0) + drop; ctx.hud(); ctx.coinToast?.(drop); }
  }

  // ---------------------------------------------------------------- 도박: 투전 (높다/낮다), 윷 (패 맞히기)
  // 투전: 1~10 패 하나가 펼쳐지고, 다음 패가 높은지 낮은지 건다. 같으면 판이 먹는다. 맞히면 ×1.9.
  //   (같은 패 1/10 + 판 수수료 → 기대값 약 0.86, 오래 하면 잃는다)
  // 윷: 막대 하나가 등(평평한 면)으로 떨어질 확률 0.6. 도 15% ×5.8 · 개 35% ×2.6 · 걸 35% ×2.6 · 윷 13% ×7 · 모 2.6% ×35
  //   (모든 판의 기대값 약 0.9 — 가끔 크게 따지만 오래 하면 판이 이긴다)
  const BETS = [5, 10, 30, 100];
  const BROKE = '엽전이 모자라 걸 수 없다 · 낚시·현상금·장터에 물고기를 팔아 벌자';
  const fit = (bet) => { while (bet > 0 && BETS[bet] > (bag.don ?? 0)) bet--; return bet; }; // never sit on a stake you can't afford
  const stakes = (bet) => `판돈: ${BETS.map((b, i) => `<span class="${i === bet ? 'on' : ''} ${b > (bag.don ?? 0) ? 'no' : ''}">${b}</span>`).join('')}`;
  const moveBet = (bet, c) => { const n = (bet + (c === 'ArrowRight' ? 1 : BETS.length - 1)) % BETS.length; return BETS[n] > (bag.don ?? 0) ? (c === 'ArrowRight' ? 0 : fit(BETS.length - 1)) : n; };
  function tujeon() {
    let bet = fit(1), card = 1 + Math.floor(Math.random() * 10), msg = '';
    const play = (high) => {
      if ((bag.don ?? 0) < BETS[bet]) { msg = BROKE; sfx('blip'); return; }
      bag.don -= BETS[bet]; ctx.hud(); ctx.stats?.bet(BETS[bet]);
      const next = 1 + Math.floor(Math.random() * 10);
      const win = next !== card && (high ? next > card : next < card);
      const pick = high ? '높다' : '낮다';
      if (win) { const w = Math.round(BETS[bet] * 1.9); bag.don += w; ctx.hud(); ctx.stats?.won(w); sfx('pick'); msg = `「${pick}」에 ${BETS[bet]} · ${card} → ${next}  땄다! +${w}`; }
      else { sfx('hurt'); msg = `「${pick}」에 ${BETS[bet]} · ${card} → ${next}  ${next === card ? '같은 패, 판이 먹었다' : '잃었다'}`; }
      card = next; bet = fit(bet);
    };
    openPanel({
      title: '주막 투전판', footer: '←→ 판돈 · ↑↓ 고르기 · E 걸기 · Esc 일어나기',
      top: () => `<div class="cardbox"><i>${card}</i><span>${msg || ((bag.don ?? 0) < BETS[0] ? BROKE : '지금 패보다 다음 패가 높을지 낮을지 건다. 같은 패는 판이 먹는다.')}</span></div>${stakes(bet)}`,
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { bet = moveBet(bet, c); return true; } return false; },
      rows: () => [{ label: '다음 패가 더 높다', right: '×1.9', dim: card === 10, on: () => play(true) }, { label: '다음 패가 더 낮다', right: '×1.9', dim: card === 1, on: () => play(false) }],
    });
  }
  // 홀짝: 주모가 엽전을 한 움큼 쥐고, 홀인지 짝인지 맞힌다. ×1.9 (판의 몫 5%)
  function holjjak() {
    let bet = fit(1), msg = '';
    const play = (odd) => {
      if ((bag.don ?? 0) < BETS[bet]) { msg = BROKE; sfx('blip'); return; }
      bag.don -= BETS[bet]; ctx.hud(); ctx.stats?.bet(BETS[bet]);
      const n = 1 + Math.floor(Math.random() * 12), win = (n % 2 === 1) === odd;
      if (win) { const w = Math.round(BETS[bet] * 1.9); bag.don += w; ctx.hud(); ctx.stats?.won(w); sfx('pick'); msg = `「${odd ? '홀' : '짝'}」에 ${BETS[bet]} · 손을 펴니 엽전 ${n}닢!  땄다 +${w}`; }
      else { sfx('hurt'); msg = `「${odd ? '홀' : '짝'}」에 ${BETS[bet]} · 손을 펴니 엽전 ${n}닢… 잃었다`; }
      bet = fit(bet);
    };
    openPanel({
      title: '주막 홀짝판 · 주모', footer: '←→ 판돈 · ↑↓ 고르기 · E 걸기 · Esc 일어나기',
      top: () => `<div class="cardbox"><i>✊</i><span>${msg || ((bag.don ?? 0) < BETS[0] ? BROKE : '주모가 엽전을 한 움큼 쥐었다. 홀일까, 짝일까?')}</span></div>${stakes(bet)}`,
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { bet = moveBet(bet, c); return true; } return false; },
      rows: () => [{ label: '홀 (엽전 수가 홀수)', right: '×1.9', on: () => play(true) }, { label: '짝 (엽전 수가 짝수)', right: '×1.9', on: () => play(false) }],
    });
  }
  const YUT = [['도', 5.8], ['개', 2.6], ['걸', 2.6], ['윷', 7], ['모', 35]];
  function yut() {
    let bet = fit(1), msg = '';
    const throwYut = (pickI) => {
      if ((bag.don ?? 0) < BETS[bet]) { msg = BROKE; sfx('blip'); return; }
      bag.don -= BETS[bet]; ctx.hud(); ctx.stats?.bet(BETS[bet]);
      let flat = 0; for (let i = 0; i < 4; i++) if (Math.random() < 0.6) flat++;
      const res = flat === 0 ? 4 : flat - 1; // 0 flat = 모, 1 = 도, 2 = 개, 3 = 걸, 4 = 윷
      const sticks = '▮'.repeat(flat) + '▯'.repeat(4 - flat);
      if (res === pickI) { const w = Math.round(BETS[bet] * YUT[pickI][1]); bag.don += w; ctx.hud(); ctx.stats?.won(w); sfx(pickI >= 3 ? 'get' : 'pick'); msg = `「${YUT[pickI][0]}」에 ${BETS[bet]} · ${sticks} ${YUT[res][0]}! 땄다 +${w}`; }
      else { sfx('blip'); msg = `「${YUT[pickI][0]}」에 ${BETS[bet]} · ${sticks} ${YUT[res][0]}… 잃었다`; }
      bet = fit(bet);
    };
    openPanel({
      title: '들녘 윷판 · 윷쟁이 영감', footer: '←→ 판돈 · ↑↓ 패 고르기 · E 던지기 · Esc 일어나기',
      top: () => `<div class="cardbox"><span>${msg || ((bag.don ?? 0) < BETS[0] ? BROKE : '어느 패가 나올지 걸어 보게.')}</span></div>${stakes(bet)}`,
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { bet = moveBet(bet, c); return true; } return false; },
      rows: () => YUT.map(([n, m], i) => ({ label: `${n}가 나온다`, right: `×${m}`, on: () => throwYut(i) })),
    });
  }

  // ---------------------------------------------------------------- 목장: 말 뽑기 (말 고르기 상자)
  const HORSE_PRICE = { pony: 12, jeju: 20, black: 45, white: 220 };
  function horseDraw() {
    bag.stable = bag.stable ?? (bag.horse ? { [bag.horse]: 1 } : {});
    const ownedHorses = () => HORSES.filter((h) => (bag.stable[h.id] ?? 0) > 0);
    let view = 0; // 0 뽑기 · 1 내 말 · 2 말 팔기
    const VIEWS = ['말 뽑기', '내 말 고르기', '말 팔기'];
    openPanel({
      title: '목장 · 목자 만석',
      top: () => VIEWS.map((n, i) => `<span class="${i === view ? 'on' : ''}">${n}</span>`).join(''),
      footer: '←→ 종류 · ↑↓ 고르기 · E 정하기 · Esc 나가기',
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { view = (view + (c === 'ArrowRight' ? 1 : 2)) % 3; row = 0; return true; } return false; },
      rows: () => {
        if (view === 0) return [{ label: '말 한 필 뽑기', right: `${DRAW_PRICE} 엽전`, detail: `어떤 말이 나올지는 목자도 모른다. 조랑말 46% · 제주마 35% · 먹빛 준마 16% · 왕에게 버림받은 백마 3% · 뽑은 말은 모두 목장에 남는다${bag.horse ? ` · 타는 말: ${HORSES.find((h) => h.id === bag.horse)?.name}` : ''}`, on: () => {
          if (!pay(DRAW_PRICE)) return;
          let r = Math.random() * 100, pick = HORSES[0];
          for (const h of HORSES) { r -= h.w; if (r <= 0) { pick = h; break; } }
          bag.stable[pick.id] = (bag.stable[pick.id] ?? 0) + 1; ctx.stats?.inc('draws'); if (pick.id === 'white') ctx.stats?.inc('whites');
          const better = !bag.horse || pick.speed > (HORSES.find((h) => h.id === bag.horse)?.speed ?? 0);
          if (better) { bag.horse = pick.id; if (myHorse) { world.horses.splice(world.horses.indexOf(myHorse), 1); scene.remove(myHorse.mesh); myHorse = null; } }
          sfx(pick.id === 'white' ? 'get' : 'pick');
          if (pick.id === 'white') ctx.fanfare?.({ icon: '', kicker: '전설의 말', title: pick.name, desc: '궁궐에서 쫓겨난 백마가 당신을 따른다 · H로 부른다' });
          ctx.toast(`${pick.name}!`, better ? `${pick.desc} · 이제 이 말을 탄다 · H로 부른다` : `${pick.desc} · 목장에 맡겼다 (내 말 고르기 · 말 팔기)`);
        } }];
        if (view === 1) { const L = ownedHorses(); return L.length ? L.map((h) => ({ label: `${h.name} <em>${bag.stable[h.id]}필</em>`, right: bag.horse === h.id ? '타는 말' : 'E 타기', detail: `${h.desc} · 빠르기 ${h.speed}`, on: () => { bag.horse = h.id; if (myHorse) { world.horses.splice(world.horses.indexOf(myHorse), 1); scene.remove(myHorse.mesh); myHorse = null; } sfx('pick'); ctx.toast(`${josa(h.name, '을를')} 타기로 했다.`, 'H로 부른다'); } })) : [{ label: '아직 말이 없다', dim: true, detail: '말 뽑기에서 한 필 뽑아 보자' }]; }
        const L = ownedHorses().filter((h) => bag.stable[h.id] > (bag.horse === h.id ? 1 : 0));
        return L.length ? L.map((h) => ({ label: `${h.name} <em>${bag.stable[h.id]}필</em>`, right: `${HORSE_PRICE[h.id]} 엽전`, detail: '타는 말 한 필은 남겨 둔다 · 남는 말을 목자에게 판다', on: () => { bag.stable[h.id]--; bag.don += HORSE_PRICE[h.id]; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(h.name, '을를')} 팔았다.`, `+${HORSE_PRICE[h.id]} 엽전`); } })) : [{ label: '팔 말이 없다', dim: true, detail: '타는 말 한 필은 팔 수 없다 · 같은 말을 여러 번 뽑으면 남는 말을 팔 수 있다' }];
      },
    });
  }
  // the summoned horse (H)
  let myHorse = null;
  function summon() {
    if (!bag.horse) { ctx.toast('아직 내 말이 없다.', '오름 들녘 목장에서 말을 뽑을 수 있다'); return; }
    if (map.cave) { ctx.toast('굴속까지 말이 들어올 수는 없다.', ''); return; }
    const H = HORSES.find((h) => h.id === bag.horse);
    if (!myHorse) {
      const { body, head } = VM.horse(H.coat === 'white' ? 'white' : H.coat);
      const m = new THREE.Group(); m.add(voxMesh(body, 1 / 16, [0, 0, 0]));
      const hg = new THREE.Group(); hg.position.set(0, 12 / 16, 6 / 16); hg.add(voxMesh(head, 1 / 16, [0, 0, 0])); m.add(hg);
      m.scale.setScalar(H.id === 'pony' ? 0.95 : 1.15); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(m);
      myHorse = { mesh: m, head: hg, id: 'mine', speed: H.speed, name: H.name, tx: 0, ty: 0 };
      world.horses.push(myHorse);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!ctx.blocked(player.tx + dx, player.ty + dy)) { myHorse.tx = player.tx + dx; myHorse.ty = player.ty + dy; break; }
    myHorse.mesh.position.set(myHorse.tx + 0.5, ctx.surf(myHorse.tx + 0.5, myHorse.ty + 0.5), myHorse.ty + 0.5);
    sfx('sumbi'); ctx.toast(`휘이— ${josa(H.name, '이가')} 달려왔다.`, 'E로 올라탄다');
  }

  // ---------------------------------------------------------------- 흑우 (rideable cows in the oreum pasture)
  const cows = [];
  if (map.inland) for (const [x, y] of [[6, 30], [15, 27]]) {
    const v = VM.cow();
    const m = new THREE.Group(); m.add(voxMesh(v.body, 1 / 16, [0, 0, 0]));
    const hg = new THREE.Group(); hg.position.set(0, 11 / 16, 7 / 16); hg.add(voxMesh(v.head, 1 / 16, [0, 0, 0])); m.add(hg);
    m.scale.setScalar(1.2); m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    m.position.set(x + 0.5, 0, y + 0.5); m.rotation.y = Math.random() * 6; scene.add(m);
    const c = { mesh: m, head: hg, id: 'cow', cow: true, speed: 4.6, name: '흑우', tx: x, ty: y, phase: Math.random() * 6 };
    cows.push(c); world.horses.push(c);
  }

  function update(dt, t) {
    if (fish.on) {
      fish.t += dt;
      const dip = fish.t > fish.bite && fish.t < fish.bite + 0.75;
      if (dip && fish.window <= 0) { fish.window = 0.75; sfx('splash'); }
      if (fish.window > 0) fish.window -= dt;
      bob.position.y = dip ? -0.08 : 0.04 + Math.sin(t * 3) * 0.02;
      if (fish.t > fish.bite + 0.75 && fish.window <= 0) { ctx.toast('물고기가 미끼만 먹고 달아났다.', ''); stopFish(); }
      const hand = new THREE.Vector3(player.fx + 0.5, (player.group.position.y ?? 0) + 1.2, player.fy + 0.5);
      line.geometry.setFromPoints([hand, bob.position]);
      if (player.moving) stopFish();
    }
    for (const c of cows) if (!c.ridden) c.head.rotation.x = 0.5 + Math.sin(t * 0.6 + c.phase) * 0.4;
  }
  function fx() {
    const w = GEAR.weapon[bag.gear.weapon]?.fx ?? {}, a = GEAR.armor[bag.gear.armor]?.fx ?? {};
    const out = { ...w }; for (const [k, v] of Object.entries(a)) out[k] = (out[k] ?? 0) + v;
    if (buffs.warm) out.warm = 1;
    return out;
  }
  return {
    key, isOpen: () => !!panel, close: closePanel, market, eatMenu, tujeon, yut, horseDraw, bountyBoard, summon, onKill,
    useShield: () => { if (buffs.shield > 0) { buffs.shield--; ctx.toast(`돌하르방 부적이 막아 냈다!`, buffs.shield ? `남은 방패 ${buffs.shield}번` : '부적의 힘이 다했다'); return true; } return false; },
    gearName: () => GEAR.weapon[bag.gear.weapon]?.name ?? '',
    reward: (n) => { bag.don = (bag.don ?? 0) + n; ctx.hud(); ctx.coinToast?.(n); },
    holjjak, canFish, startFish, reel, stopFish: () => { if (fish.on) { stopFish(); ctx.toast('낚싯줄을 거뒀다.', ''); } }, fishing: () => fish.on, update, fx, buffs,
    fishSell: () => FISH.map(([name, price]) => ({ id: `fish:${name}`, name, price })),
  };
}
