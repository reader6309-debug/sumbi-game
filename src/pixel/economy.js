// 섬살이: 엽전을 벌고 쓰는 방법들.
//  벌기 — 낚시(물가에서 E), 현상금 방(잡귀 사냥), 해산물·검은 조각 팔기, 도박(투전·윷)
//  쓰기 — 장터(숨결이 깃든 무기·갑옷, 음식), 갈옷집·보부상(옷·장신구), 목장 말 뽑기
//  탈것 — 내 말(H로 부르기), 들녘의 흑우(느리지만 힘이 세다)
import * as THREE from 'three';
import { pic } from './uiskin.js';
import { voxMesh } from './voxel.js';
import * as VM from './voxmodels.js';
import { WATER } from './map.js';
import { sfx } from './audio.js';
import { josa } from './saves.js';

// ---------------------------------------------------------------- 장터 물건
export const GEAR = {
  weapon: {
    bitchang: { name: '할망의 빗창', price: 0, grade: 0, dura: null, fx: {}, desc: '물질할 때 전복을 따던 쇠꼬챙이. 손에 익는다.' },
    sword: { name: '바람의 숨결이 깃든 검', price: 45, grade: 1, dura: 160, fx: { atk: 0.35, reach: 0.2 }, desc: '공격 +35% · 범위 +20% · 휘두르면 바람이 따른다' },
    bow: { name: '한라의 숨결이 깃든 활', price: 60, grade: 1, dura: 120, fx: { bow: 1 }, desc: '화살을 쏜다 · 멀리서 잡귀를 맞힌다 (3연사 마지막 화살은 관통)' },
    hwal_gold: { name: '용왕의 숨결이 깃든 작살', price: 120, grade: 2, dura: 280, fx: { atk: 0.6, reach: 0.4, thirdPlus: 1 }, desc: '공격 +60% · 범위 +40% · 3연타 마지막 일격 +1' },
    halmang: { name: '순덕 할망의 빗창', price: null, grade: 3, dura: null, fx: { atk: 0.9, reach: 0.35, thirdPlus: 1, waterBreath: -0.4 }, desc: '공격 +90% · 범위 +35% · 물속에서 숨이 덜 찬다 · 할망이 마지막 물질에 들고 간 빗창 · 사고팔 수 없다' },
    seolmun: { name: '설문대할망의 숨결이 깃든 창', price: null, from: '섬 곳곳의 신당 일곱 곳을 모두 깨우면', grade: 3, dura: 700, fx: { atk: 1.3, reach: 0.5, thirdPlus: 1 }, desc: '공격 +130% · 범위 +50% · 섬을 빚은 거인 할망의 창 · 큰 싸움을 위한 무기' },
  },
  armor: {
    none: { name: '평상복', price: 0, fx: {}, desc: '' },
    leather: { name: '흑우 가죽의 숨결이 깃든 갑옷', short: '흑우 가죽 갑옷', price: 40, grade: 1, dura: 60, fx: { def: -0.25 }, desc: '받는 피해 -25%' },
    stone: { name: '돌하르방의 숨결이 깃든 갑옷', short: '돌하르방 갑옷', price: 90, grade: 2, dura: 120, fx: { def: -0.4, knockResist: 1 }, desc: '받는 피해 -40% · 밀려나지 않는다' },
    halla: { name: '한라 산신의 숨결이 깃든 갑옷', short: '한라산신 갑옷', price: null, from: '한라산 백록담에서', grade: 3, dura: 320, fx: { def: -0.6, knockResist: 1 }, desc: '받는 피해 -60% · 밀려나지 않는다 · 큰 싸움을 위한 갑옷' },
  },
  // heal: 체력 (반 칸 단위) · sta: 숨 · extra: 기운 (숨 막대 위에 금빛으로 더 쌓이는 숨) — 음식마다 다르다
  food: {
    gyul: { name: '진상 귤', price: 3, heal: 1, sta: 25, desc: '새콤달콤 · 금방 기운이 난다' },
    bing: { name: '빙떡', price: 5, heal: 2, sta: 40, desc: '메밀 전병에 무채를 말았다' },
    omegi: { name: '오메기떡', price: 6, sta: 100, extra: 30, desc: '차조 떡 · 숨이 가득 차고 기운이 넘친다' },
    swindari: { name: '쉰다리', price: 9, sta: 60, extra: 60, desc: '보리밥을 삭힌 단술 · 오래 헤엄칠 때' },
    momguk: { name: '몸국', price: 8, heal: 4, sta: 30, warm: 1, desc: '모자반 돼지 국 · 이 지역의 추위를 잊는다' },
    // 두 번째 상: 큰 뱀을 깨우면 굴 너머 장사꾼들이 들어온다
    galchi: { name: '갈치국', price: 12, heal: 5, sta: 35, need: 'bossDone', desc: '늙은 호박과 끓인 맑은 국' },
    gosari: { name: '고사리 육개장', price: 14, heal: 6, sta: 20, need: 'bossDone', desc: '푹 끓여 걸쭉하다 · 체력 위주' },
    jeonbok: { name: '전복죽', price: 20, heal: 8, sta: 60, extra: 20, need: 'bossDone', desc: '바다의 보약' },
    // 신의 축복이 깃든 음식: 신을 하나 깨울 때마다 그 신의 음식이 장에 나온다 (많이 채우고, 일정 시간 특별한 힘)
    blessAbalone: { name: '큰 뱀이 내려준 축복받은 전복', price: 45, heal: 12, sta: 100, extra: 60, need: 'bossDone', bless: true, desc: '김녕굴 큰 뱀님이 굿에 받은 전복 · 몸이 뜨거워진다' },
    haenyeo: { name: '전설의 상군 해녀가 모은 전복', price: 90, heal: 6, sta: 100, buff: { inv: 12 }, need: 'birdDone', bless: true, desc: '순덕 할망이 숨겨 둔 전복 · 먹으면 잠시 아무것도 닿지 않는다' },
    seolmunDduk: { name: '설문대할망의 가호가 깃든 오메기떡', price: 70, heal: 4, sta: 100, extra: 40, buff: { half: 60 }, need: 'giantDone', bless: true, desc: '섬을 빚은 할망의 손 · 잠시 받는 피해가 반으로 준다' },
    halgyul: { name: '백록의 이슬을 머금은 한라 귤', price: 60, heal: 4, sta: 100, buff: { breath: 45 }, need: 'giantDone', bless: true, desc: '백록담 이슬 · 잠시 숨이 닳지 않는다 (달리기 · 헤엄 · 자맥질)' },
    yeongdeung: { name: '영등할망이 내려준 바람떡', price: 65, heal: 4, sta: 60, buff: { speed: 40, atk: 40 }, need: 'windDone', bless: true, desc: '바람의 신이 건넨 떡 · 잠시 빨라지고 빗창이 세진다' },
    golden: { name: '전복죽', price: 50, heal: 99, sta: 100, extra: 100, maxUp: 1, desc: '모두 채우고, 이번 지역에서 체력 한 칸이 늘어난다' },
    gukbap: { name: '주막 국밥', price: 0, heal: 6, sta: 50, desc: '주모가 말아 준 뜨끈한 국밥' },
    rawJeonbok: { name: '전복', price: 0, heal: 2, sta: 10, desc: '큰 잡귀가 흩어지며 남긴 날전복 · 체력 한 칸' },
    sora: { name: '소라', price: 0, heal: 1, sta: 25, desc: '물질로 딴 소라 · 구워 먹으면 쫄깃하다' },
    gusal: { name: '구살 (성게)', price: 0, heal: 1, sta: 35, desc: '물질로 딴 성게 · 노란 알이 달다 · 숨이 오래 간다' },
    pyogo: { name: '표고버섯', price: 0, heal: 2, sta: 30, desc: '한라산 숲 그늘 고목에서 딴 표고 · 구우면 고소하다' },
    deodeok: { name: '더덕', price: 0, heal: 3, sta: 25, desc: '산비탈에서 캔 뿌리 · 씹을수록 기운이 난다' },
    obunjagi: { name: '오분자기', price: 0, heal: 1, sta: 5, desc: '전복을 닮은 작은 제주 조개 · 체력 반 칸' },
    bujeok: { name: '액막이 부적', price: 25, shield: 4, desc: '심방이 써 준 액막이 부적 · 이번 지역에서 공격 네 번을 막아 준다 (F로 쓴다)' },
  },
};
const FISH = [ // name, sell price, weight, heal (half shells) and 숨 when grilled. Endangered species are always let go.
  ['자리돔', 2, 34, 1, 15], ['고등어', 3, 22, 1, 30], ['쥐치', 3, 12, 1, 20], ['벵에돔', 5, 10, 2, 20], ['옥돔', 6, 9, 3, 25], ['갈치', 7, 8, 2, 40], ['방어', 10, 4, 3, 50], ['다금바리', 22, 2, 5, 60],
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
  // 무기 칸 셋 · 갑옷 하나 · 닳는 정도 (좋은 것일수록 오래 간다 · 전설의 것은 퀘스트로만)
  const G0 = bag.gear; G0.slots ??= [G0.weapon ?? 'bitchang', null, null]; G0.sel ??= Math.max(0, G0.slots.indexOf(G0.weapon)); G0.dura ??= {};
  for (const [k, id] of G0.owned.map((q) => q.split(':'))) { const it = GEAR[k]?.[id]; if (it?.dura && G0.dura[id] == null) G0.dura[id] = it.dura; if (k === 'weapon' && !G0.slots.includes(id) && G0.slots.includes(null)) G0.slots[G0.slots.indexOf(null)] = id; }
  G0.weapon = G0.slots[G0.sel] ?? 'bitchang';
  const GRADE = [['보통', '#6a6a6a'], ['좋음', '#2a7a4a'], ['귀함', '#2a5aa8'], ['전설', '#b8862a']];
  const gradeTag = (it) => `<i class="gr" style="color:${GRADE[it.grade ?? 0][1]}">${GRADE[it.grade ?? 0][0]}</i>`;
  function giveWeapon(id, quiet) { // into an empty slot (three at most)
    const G = bag.gear; if (!G.owned.includes(`weapon:${id}`)) G.owned.push(`weapon:${id}`); const it = GEAR.weapon[id]; if (it?.dura) G.dura[id] = it.dura;
    if (!G.slots.includes(id)) { let i = G.slots.indexOf(null); if (i < 0) { i = G.sel; const old = GEAR.weapon[G.slots[i]]; if (!quiet) ctx.toast(`${josa(old.name, '을를')} 보따리에 넣었다`, '무기 칸은 셋 · 장터에서 다시 바꿔 쥘 수 있다'); } G.slots[i] = id; G.sel = i; }
    else G.sel = G.slots.indexOf(id);
    G.weapon = G.slots[G.sel]; ctx.onGear(); drawArms(); if (!quiet) ctx.toast(`${josa(it.name, '을를')} 쥐었다`, it.desc); return true;
  }
  function pickSlot(i) { const G = bag.gear; if (i < 0 || i > 2 || !G.slots[i]) return; G.sel = i; G.weapon = G.slots[i]; ctx.onGear(); drawArms(); sfx('blip'); }
  function cycleArms() { const G = bag.gear; for (let k = 1; k <= 3; k++) { const i = (G.sel + k) % 3; if (G.slots[i]) { pickSlot(i); return; } } }
  function wear(kind, n = 1) { // a blow given (weapon) or taken (armour) wears the thing down; at nothing it breaks
    const G = bag.gear, id = kind === 'weapon' ? G.weapon : G.armor, it = GEAR[kind]?.[id]; if (!it?.dura) return;
    G.dura[id] = (G.dura[id] ?? it.dura) - n;
    if (G.dura[id] === Math.floor(it.dura * 0.15)) ctx.toast(`${it.name}이 많이 닳았다`, '곧 부러질 것 같다');
    if (G.dura[id] <= 0) {
      delete G.dura[id]; G.owned.splice(G.owned.indexOf(`${kind}:${id}`), 1); sfx('hurt');
      if (kind === 'weapon') { G.slots[G.sel] = null; if (!G.slots.includes('bitchang')) { const i = G.slots.indexOf(null); G.slots[i] = 'bitchang'; } G.sel = G.slots.indexOf('bitchang'); G.weapon = 'bitchang'; } else G.armor = 'none';
      ctx.toast(`${it.name}이 부러졌다!`, kind === 'weapon' ? '할망의 빗창으로 돌아간다' : '맨몸이다'); ctx.onGear();
    }
    drawArms();
  }
  const arms = document.createElement('div'); arms.id = 'arms'; document.body.appendChild(arms);
  // 갑옷 칸: 무기 세 칸 옆, 지금 입은 것 (이름 · 등급 색 · 닳은 정도 · 막아 주는 만큼)
  const armorShort = (n) => n.replace(/의 숨결이 깃든 갑옷$/, ' 갑옷');
  function armorCell() {
    const G = bag.gear, id = G.armor ?? 'none', it = GEAR.armor[id];
    if (!it || id === 'none') return `<div class="armor empty"><small>갑옷</small><b>평상복</b><span>막아 주는 것 없음</span></div>`;
    const d = it.dura ? Math.max(0, (G.dura[id] ?? it.dura) / it.dura) : 1, def = Math.round(-(it.fx?.def ?? 0) * 100);
    return `<div class="armor"><small>갑옷</small><b style="color:${GRADE[it.grade ?? 0][1]}">${it.short ?? armorShort(it.name)}</b><span>피해 -${def}%${it.fx?.knockResist ? ' · 안 밀림' : ''}</span><i><u style="width:${d * 100}%;background:${d < 0.2 ? '#d84a3a' : d < 0.5 ? '#e8b030' : '#5ab87a'}"></u></i></div>`;
  }
  function drawArms() {
    const G = bag.gear;
    arms.innerHTML = armorCell() + G.slots.map((id, i) => { const it = id && GEAR.weapon[id]; const d = it?.dura ? Math.max(0, (G.dura[id] ?? it.dura) / it.dura) : 1;
      return `<div class="${i === G.sel ? 'on' : ''} ${it ? '' : 'empty'}"><small>${i + 1}</small>${it ? `<b style="color:${GRADE[it.grade ?? 0][1]}">${it.name.replace(/의 숨결이 깃든 /, ' ').replace('순덕 ', '')}</b><i><u style="width:${d * 100}%;background:${d < 0.2 ? '#d84a3a' : d < 0.5 ? '#e8b030' : '#5ab87a'}"></u></i>` : '<b>빈 칸</b>'}</div>`; }).join('') + `<em>R 바꾸기</em>`;
  }
  drawArms();
  bag.food = bag.food ?? {};
  bag.fish = bag.fish ?? {};
  bag.bounty = bag.bounty ?? { kills: 0, level: 0 };
  const buffs = { maxUp: 0, warm: false, shield: 0, timed: {} }; // timed: inv · half · breath · speed · atk (seconds left)
  const BUFF = { inv: ['무적', '아무것도 닿지 않는다'], half: ['반감', '받는 피해 절반'], breath: ['무한 숨', '숨이 닳지 않는다'], speed: ['바람', '빨라진다'], atk: ['힘', '공격 +60%'] };
  const open = (it) => !it.need || !!ctx.unlocked?.(it.need);
  const NEXT = { bossDone: '김녕굴 큰 뱀을 깨우면', birdDone: '용머리 해안의 큰 새를 깨우면', giantDone: '영실의 바위 거인을 깨우면', windDone: '섭지코지의 돌개바람을 잠재우면' };
  const buffEl = document.createElement('div'); buffEl.id = 'buffs'; document.body.appendChild(buffEl);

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
          for (const k of [...bag.gear.owned]) { const [sl, id] = k.split(':'); const it = GEAR[sl]?.[id]; if (!it || !it.price || bag.gear[sl] === id) continue; const wornOut = it.dura ? (bag.gear.dura[id] ?? it.dura) / it.dura : 1, p = Math.max(1, Math.floor(it.price / 2 * wornOut));
            L.push({ label: it.name, right: `${p} 엽전`, detail: `산 값의 절반 (닳은 만큼 덜) · ${it.desc}`, on: () => { bag.gear.owned.splice(bag.gear.owned.indexOf(k), 1); if (sl === 'weapon') { const si = bag.gear.slots.indexOf(id); if (si >= 0) bag.gear.slots[si] = null; drawArms(); } delete bag.gear.dura[id]; bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(it.name, '을를')} 되팔았다.`, `+${p} 엽전`); } }); }
          for (const [id, it] of Object.entries(GEAR.food)) if ((bag.food[id] ?? 0) > 0 && it.price) { const p = Math.max(1, Math.floor(it.price / 2));
            L.push({ label: `${it.name} <em>${bag.food[id]}개</em>`, right: `${p} 엽전`, detail: '음식은 절반 값에 되판다', on: () => { bag.food[id]--; bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(it.name, '을를')} 되팔았다.`, `+${p} 엽전`); } }); }
          return L.length ? L : [{ label: '되팔 물건이 없다', dim: true, detail: '쓰지 않는 무기·갑옷과 남는 음식을 절반 값에 되판다 (지금 쓰는 것은 못 판다)' }];
        }
        if (slot === 'sell') { const L = FISH.filter(([n]) => bag.fish[n] > 0).map(([n, p]) => ({ label: `${n} <em>${bag.fish[n]}마리</em>`, right: `${p} 엽전`, on: () => { bag.fish[n]--; bag.don += p; ctx.hud(); sfx('pick'); ctx.stats?.inc('sold'); ctx.toast(`${josa(n, '을를')} 팔았다.`, `+${p} 엽전`); } })); return L.length ? L : [{ label: '팔 물고기가 없다', dim: true, detail: '물가를 보고 E를 누르면 낚시를 한다' }]; }
        if (slot === 'food') { const locked = Object.values(GEAR.food).find((it) => it.price > 0 && !open(it)); const rows = Object.entries(GEAR.food).filter(([, it]) => it.price > 0 && open(it)).map(([id, it]) => ({ label: `${it.bless ? '✦ ' : ''}${it.name} <em>${bag.food[id] ?? 0}개</em>`, right: `${it.price} 엽전`, detail: `${gives(it)} · ${it.desc}`, on: () => { if (pay(it.price)) { bag.food[id] = (bag.food[id] ?? 0) + 1; ctx.stats?.inc('bought'); sfx('pick'); ctx.toast(`${josa(it.name, '을를')} 샀다.`, 'F로 먹는다'); } } })); if (locked) rows.push({ label: '??? 아직 들어오지 않은 귀한 음식', dim: true, detail: `${NEXT[locked.need]} 신의 축복이 깃든 음식이 장에 들어온다` }); return rows; }
        return Object.entries(GEAR[slot]).filter(([, it]) => it.price > 0 || slot !== 'food').map(([id, it]) => {
          if (slot === 'food') return { label: `${it.name} <em>${bag.food[id] ?? 0}개</em>`, right: `${it.price} 엽전`, detail: `${gives(it)} · ${it.desc}`, on: () => { if (pay(it.price)) { bag.food[id] = (bag.food[id] ?? 0) + 1; ctx.stats?.inc('bought'); sfx('pick'); ctx.toast(`${josa(it.name, '을를')} 샀다.`, 'F로 먹는다'); } } };
          const have = owned(slot, id), worn = bag.gear[slot] === id;
          if (it.price == null && !have) return { label: `${gradeTag(it)}${it.name}`, right: '살 수 없다', dim: true, detail: `${it.from ?? '특별한 일을 해내면'} 얻는다 · ${it.desc}` };
          return { label: `${gradeTag(it)}${it.name}`, right: worn ? '착용 중' : have ? '보유 · E 쥐기' : `${it.price} 엽전`, detail: `${it.dura ? `닳기 ${have ? (bag.gear.dura[id] ?? it.dura) : it.dura} / ${it.dura} · ` : '닳지 않는다 · '}${it.desc}`, on: () => {
            if (slot === 'weapon') { if (!have) { if (bag.gear.slots.every(Boolean)) { ctx.toast('무기 칸이 가득 찼다 (세 자루)', '되팔기로 하나 비우고 사자'); return; } if (!pay(it.price)) return; ctx.stats?.inc('bought'); sfx('get'); } giveWeapon(id); return; }
            if (!have) { if (!pay(it.price)) return; bag.gear.owned.push(`${slot}:${id}`); if (it.dura) bag.gear.dura[id] = it.dura; ctx.stats?.inc('bought'); sfx('get'); }
            bag.gear[slot] = id; ctx.onGear(); drawArms(); ctx.toast(`${josa(it.name, '을를')} 입었다.`, it.desc);
          } };
        });
      },
    });
  }

  // ---------------------------------------------------------------- 음식 (F)
  // what a food gives, the same way everywhere: ♥ 2칸 · 숨 +40 · 기운 +30
  const gives = (it) => [...Object.entries(it.buff ?? {}).map(([k, v]) => `${v}초 ${BUFF[k][0]}`), it.heal ? (it.heal >= 99 ? '체력 모두' : `체력 ${it.heal / 2}칸`) : '', it.sta ? (it.sta >= 100 ? '숨 가득' : `숨 +${it.sta}`) : '', it.extra ? `기운 +${it.extra}` : '', it.maxUp ? '최대 체력 +1칸' : '', it.warm ? '추위 막기' : '', it.shield ? `방패 ${it.shield}번` : ''].filter(Boolean).join(' · ');
  const FORAGE = { bomal: { name: '보말', heal: 1, sta: 10, desc: '갯바위 고둥 · 날로 쪽 빨아 먹는다' }, gujaenggi: { name: '구쟁기', heal: 1, sta: 20, desc: '소라 · 오독오독' }, meyeok: { name: '메역', sta: 30, desc: '미역 · 숨이 길어진다' } };
  const short = (it) => [it.heal ? `♥${it.heal >= 99 ? '가득' : it.heal / 2}` : '', it.sta ? `숨${it.sta >= 100 ? '가득' : '+' + it.sta}` : '', it.extra ? `기운+${it.extra}` : '', it.buff ? '✦' : '', it.shield ? `방패${it.shield}` : ''].filter(Boolean).join(' ');
  function feed(it) {
    const c = ctx.combat.st;
    if (it.maxUp) { buffs.maxUp++; c.hpMax += 2; }
    if (it.heal) c.hp = Math.min(c.hpMax, c.hp + it.heal);
    if (it.sta) c.breath = Math.min(c.breathMax, c.breath + it.sta);
    if (it.extra) c.extra = Math.min(100, (c.extra ?? 0) + it.extra);
    if (it.warm) buffs.warm = true;
    for (const [k, v] of Object.entries(it.buff ?? {})) buffs.timed[k] = Math.max(buffs.timed[k] ?? 0, v);
    if (it.buff?.inv) ctx.combat.st.inv = Math.max(ctx.combat.st.inv, 0.1);
    ctx.combat.redraw();
  }
  function eatRows() {
    return [
      ...Object.entries(GEAR.food).filter(([id]) => (bag.food[id] ?? 0) > 0).map(([id, it]) => ({ label: `${it.name} <em>${bag.food[id]}개</em>`, right: short(it), detail: `${gives(it)} · ${it.desc}`, on: () => eat(id) })),
      ...FISH.filter(([n]) => bag.fish[n] > 0).map(([n, , , h, sta]) => ({ label: `${n} 구이 <em>${bag.fish[n]}마리</em>`, right: short({ heal: h, sta }), detail: `${gives({ heal: h, sta })} · 모닥불에 구운 물고기`, on: () => eatFish(n, h, sta) })),
      ...Object.entries(FORAGE).filter(([k]) => (bag[k] ?? 0) > 0).map(([k, it]) => ({ label: `${it.name} <em>${bag[k]}개</em>`, right: short(it), detail: `${gives(it)} · ${it.desc} · 갈옷집에 팔 수도 있다`, on: () => eatForage(k) })),
    ];
  }
  function eatMenu() {
    if (!eatRows().length) { ctx.toast('먹을 것이 없다.', '장터에서 사거나, 물가에서 낚시를 하거나, 갯가에서 보말을 줍자'); return; }
    openPanel({ title: '보따리 · 먹기', footer: '↑↓ 고르기 · E 먹기 · Esc 닫기 · 숨 막대 아래 금빛 = 기운 (먼저 쓰인다)', rows: eatRows });
  }
  function done() { if (!eatRows().length) closePanel(); }
  function eatFish(n, h, sta) {
    bag.fish[n]--; ctx.stats?.add('food', `${n} 구이`); feed({ heal: h, sta }); sfx('pick');
    ctx.toast(`${n} 구이를 먹었다. 고소하다!`, gives({ heal: h, sta })); done();
  }
  function eatForage(k) {
    const it = FORAGE[k]; bag[k]--; ctx.hud(); ctx.stats?.add('food', it.name); feed(it); sfx('pick');
    ctx.toast(`${josa(it.name, '을를')} 먹었다.`, gives(it)); done();
  }
  function eat(id) {
    const it = GEAR.food[id]; if (!(bag.food[id] > 0)) return;
    bag.food[id]--; ctx.stats?.add('food', it.name);
    if (it.shield) { buffs.shield += it.shield; ctx.combat.redraw(); sfx('get'); ctx.toast(`${josa(it.name, '을를')} 몸에 지녔다.`, `방패 ${buffs.shield}번`); done(); return; }
    feed(it); sfx(it.extra ? 'get' : 'pick'); ctx.toast(`${josa(it.name, '을를')} 먹었다.`, gives(it)); done();
  }
  // 주모 국밥: eaten on the spot
  function gukbap() {
    const P = 5; if (!pay(P)) return;
    ctx.stats?.inc('bought'); ctx.stats?.add('food', '주막 국밥'); feed(GEAR.food.gukbap); sfx('pick');
    ctx.toast('뜨끈한 국밥 한 그릇을 비웠다.', `${gives(GEAR.food.gukbap)} · ${P} 엽전`);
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
  // 노름판은 손님 편이다 (Henry: 따는 쪽으로). 투전: 같은 패면 판돈을 돌려준다 · 맞히면 ×2 (쉬운 쪽에 걸면 기대값 1.1 남짓)
  // 홀짝: 주모 손이 서툴러 어느 쪽에 걸든 58% 맞는다 · ×1.9 → 기대값 1.10
  // 윷: 막대 하나가 등으로 떨어질 확률 0.6. 도 15% ×7 · 개 35% ×3.2 · 걸 35% ×3.2 · 윷 13% ×8.5 · 모 2.6% ×42 (기대값 1.07~1.11)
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
      if (next === card) { bag.don += BETS[bet]; ctx.hud(); sfx('blip'); msg = `${card} → ${next}  같은 패 · 판돈을 돌려받았다`; return; }
      const win = high ? next > card : next < card;
      const pick = high ? '높다' : '낮다';
      if (win) { const w = BETS[bet] * 2; bag.don += w; ctx.hud(); ctx.stats?.won(w); sfx('pick'); msg = `「${pick}」에 ${BETS[bet]} · ${card} → ${next}  땄다! +${w}`; }
      else { sfx('hurt'); msg = `「${pick}」에 ${BETS[bet]} · ${card} → ${next}  잃었다`; }
      card = next; bet = fit(bet);
    };
    openPanel({
      title: '주막 투전판', footer: '←→ 판돈 · ↑↓ 고르기 · E 걸기 · Esc 일어나기',
      top: () => `<div class="cardbox"><i>${card}</i><span>${msg || ((bag.don ?? 0) < BETS[0] ? BROKE : '지금 패보다 다음 패가 높을지 낮을지 건다. 같은 패면 판돈을 돌려준다.')}</span></div>${stakes(bet)}`,
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { bet = moveBet(bet, c); return true; } return false; },
      rows: () => [{ label: '다음 패가 더 높다', right: '×2', dim: card === 10, on: () => play(true) }, { label: '다음 패가 더 낮다', right: '×2', dim: card === 1, on: () => play(false) }],
    });
  }
  // 홀짝: 주모가 엽전을 한 움큼 쥐고, 홀인지 짝인지 맞힌다. ×1.9 (손님에게 조금 기운 판)
  function holjjak() {
    let bet = fit(1), msg = '';
    const play = (odd) => {
      if ((bag.don ?? 0) < BETS[bet]) { msg = BROKE; sfx('blip'); return; }
      bag.don -= BETS[bet]; ctx.hud(); ctx.stats?.bet(BETS[bet]);
      const win = Math.random() < 0.58, n = 2 * (1 + Math.floor(Math.random() * 6)) - ((win === odd) ? 1 : 0);
      if (win) { const w = Math.round(BETS[bet] * 1.9); bag.don += w; ctx.hud(); ctx.stats?.won(w); sfx('pick'); msg = `「${odd ? '홀' : '짝'}」에 ${BETS[bet]} · 손을 펴니 엽전 ${n}닢!  땄다 +${w}`; }
      else { sfx('hurt'); msg = `「${odd ? '홀' : '짝'}」에 ${BETS[bet]} · 손을 펴니 엽전 ${n}닢… 잃었다`; }
      bet = fit(bet);
    };
    openPanel({
      title: '주막 홀짝판 · 주모', footer: '←→ 판돈 · ↑↓ 고르기 · E 걸기 · Esc 일어나기',
      top: () => `<div class="cardbox"><i>${pic('fist')}</i><span>${msg || ((bag.don ?? 0) < BETS[0] ? BROKE : '주모가 엽전을 한 움큼 쥐었다. 홀일까, 짝일까?')}</span></div>${stakes(bet)}`,
      key: (c) => { if (c === 'ArrowRight' || c === 'ArrowLeft') { bet = moveBet(bet, c); return true; } return false; },
      rows: () => [{ label: '홀 (엽전 수가 홀수)', right: '×1.9', on: () => play(true) }, { label: '짝 (엽전 수가 짝수)', right: '×1.9', on: () => play(false) }],
    });
  }
  const YUT = [['도', 7], ['개', 3.2], ['걸', 3.2], ['윷', 8.5], ['모', 42]];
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
    let html = '';
    for (const k of Object.keys(buffs.timed)) { buffs.timed[k] -= dt; if (buffs.timed[k] <= 0) { delete buffs.timed[k]; ctx.toast(`${BUFF[k][0]}의 힘이 다했다.`, ''); } else html += `<span class="b-${k}${buffs.timed[k] < 5 ? ' end' : ''}"><b>${BUFF[k][0]}</b>${Math.ceil(buffs.timed[k])}초</span>`; }
    if (buffEl.innerHTML !== html) buffEl.innerHTML = html;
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
    const T2 = buffs.timed;
    if (T2.inv) out.godmode = 1;
    if (T2.half) out.def = (out.def ?? 0) + (1 + (out.def ?? 0)) * -0.5; // halves whatever the armor already lets through
    if (T2.breath) out.noBreath = 1;
    if (T2.speed) out.speed = (out.speed ?? 0) + 0.3;
    if (T2.atk) out.atk = (out.atk ?? 0) + 0.6;
    return out;
  }
  return {
    key, isOpen: () => !!panel, close: closePanel, market, giveWeapon, pickSlot, cycleArms, wear, drawArms, GEAR, eatMenu, gukbap, tujeon, yut, horseDraw, bountyBoard, summon, onKill,
    useShield: () => { if (buffs.shield > 0) { buffs.shield--; ctx.toast(`액막이 부적이 막아 냈다!`, buffs.shield ? `앞으로 ${buffs.shield}번 더 막는다` : '부적의 힘이 다했다'); return true; } return false; },
    gearName: () => GEAR.weapon[bag.gear.weapon]?.name ?? '',
    reward: (n) => { bag.don = (bag.don ?? 0) + n; ctx.hud(); ctx.coinToast?.(n); },
    holjjak, canFish, startFish, reel, stopFish: () => { if (fish.on) { stopFish(); ctx.toast('낚싯줄을 거뒀다.', ''); } }, fishing: () => fish.on, update, fx, buffs,
    fishSell: () => FISH.map(([name, price]) => ({ id: `fish:${name}`, name, price })),
  };
}
