// 통계 (K): 마인크래프트 통계 창처럼, 이 세계에서 한 일을 전부 센다.
//  일반 · 음식 · 잡은 것 · 이동 · 엽전과 도박 · 신당의 힘
import { sfx } from './audio.js';

const FOE_NAME = { grunt: '잡귀', jar: '항아리 귀신', brute: '거적 덩치', bat: '검은 숨 날개', snake: '김녕굴 큰 뱀', bird: '검은 숨의 큰 새', giant: '오백장군 바위 거인', whirl: '검은 돌개바람', root: '검은 숨의 근원' };
const SKILL_NAME = { bulssi: '불씨 던지기', dodam: '돌담 세우기', yeon: '방패연 날기', heom: '자맥질' };
const PICK_NAME = { bomal: '보말', gujaenggi: '구쟁기', meyeok: '메역', wisp: '흩어진 숨결' };

export function createStats(ctx) {
  const { bag } = ctx;
  bag.stats ??= {};
  const S = bag.stats;
  for (const k of ['food', 'fish', 'kills', 'skills', 'picks', 'areas']) S[k] ??= {};
  const inc = (k, n = 1) => { S[k] = (S[k] ?? 0) + n; };
  const add = (group, k, n = 1) => { S[group][k] = (S[group][k] ?? 0) + n; };

  // ---- the panel
  const el = document.createElement('div'); el.id = 'stats'; el.className = 'hide'; document.body.appendChild(el);
  let open = false, tab = 0, scroll = 0;
  const TABS = ['일반', '음식', '잡은 것', '이동', '엽전 · 도박', '신당의 힘'];
  const n = (v) => Math.round(v ?? 0).toLocaleString('ko-KR');
  const dist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(1)} m`); // 1 tile = 1 m
  const time = (s) => { s = Math.floor(s ?? 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}시간 ${m}분` : `${m}분 ${s % 60}초`; };
  const list = (obj, names = {}) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => [names[k] ?? k, n(v)]);
  function rows() {
    if (tab === 0) return [
      ['플레이한 시간', time(S.time)], ['죽은 횟수', n(S.deaths)], ['받은 피해', `${(S.hurt ?? 0) / 2} 칸`], ['빗창 휘두른 횟수', n(S.swings)],
      ['물리친 검은 숨', n(Object.values(S.kills).reduce((a, b) => a + b, 0))], ['정화한 신성한 존재', n(S.bosses)],
      ['깨운 신당', n(bag.dang)], ['모은 할망의 숨결', `${bag.sum ?? 0} / 40`], ['말 건 횟수', n(S.talks)], ['잠잔 횟수', n(S.sleeps)],
      ['가 본 지역', `${Object.keys(S.areas).length} 곳`], ['도감', `${(() => { try { return ctx.dexPct?.() ?? 0; } catch { return 0; } })()}%`],
    ];
    if (tab === 1) { const L = list(S.food); return L.length ? [['먹은 음식 합계', n(Object.values(S.food).reduce((a, b) => a + b, 0))], ...L] : [['아직 아무것도 먹지 않았다', 'F로 먹는다']]; }
    if (tab === 2) {
      const F = list(S.fish), K = list(S.kills, FOE_NAME), P = list(S.picks, PICK_NAME);
      return [['— 낚은 물고기', n(Object.values(S.fish).reduce((a, b) => a + b, 0))], ...F, ['— 물리친 것', ''], ...(K.length ? K : [['아직 없다', '']]), ['— 주운 것', ''], ...(P.length ? P : [['아직 없다', '']])];
    }
    if (tab === 3) return [
      ['걸은 거리', dist(S.walk ?? 0)], ['달린 거리', dist(S.run ?? 0)], ['헤엄친 거리', dist(S.swim ?? 0)], ['말 타고 간 거리', dist(S.ride ?? 0)],
      ['소 타고 간 거리', dist(S.cow ?? 0)], ['모두 합쳐', dist((S.walk ?? 0) + (S.run ?? 0) + (S.swim ?? 0) + (S.ride ?? 0) + (S.cow ?? 0))],
      ['지역을 오간 횟수', n(S.travels)],
    ];
    if (tab === 4) return [
      ['지금 가진 엽전', n(bag.don)], ['번 엽전', n(S.earned)], ['쓴 엽전', n(S.spent)],
      ['도박 판 수', n(S.bets)], ['이긴 판', n(S.betWins)], ['진 판', n(S.betLosses)], ['도박으로 딴 엽전', n(S.betGain)], ['도박으로 잃은 엽전', n(S.betLoss)],
      ['도박 결산', `${(S.betGain ?? 0) - (S.betLoss ?? 0) >= 0 ? '+' : ''}${n((S.betGain ?? 0) - (S.betLoss ?? 0))}`],
      ['말 뽑기', n(S.draws)], ['뽑은 백마', n(S.whites)], ['산 물건', n(S.bought)], ['판 물건', n(S.sold)],
    ];
    const K = list(S.skills, SKILL_NAME);
    return K.length ? K : [['아직 신당의 힘을 쓰지 않았다', 'C로 쓴다']];
  }
  function draw() {
    const R = rows(); scroll = Math.max(0, Math.min(scroll, Math.max(0, R.length - 12)));
    el.innerHTML = `<b>통계</b><span class="sub">${ctx.worldName?.() ?? ''}</span>
      <div class="tabs">${TABS.map((t, i) => `<span class="${i === tab ? 'on' : ''}">${t}</span>`).join('')}</div>
      <div class="rows">${R.slice(scroll, scroll + 12).map(([k, v], i) => `<div class="${String(k).startsWith('—') ? 'head' : ''} ${(i + scroll) % 2 ? 'odd' : ''}"><span>${k}</span><em>${v}</em></div>`).join('')}</div>
      <small>↑↓ 넘기기 · ←→ 종류 · Tab 닫기${R.length > 12 ? ` · ${scroll + 1}–${Math.min(R.length, scroll + 12)} / ${R.length}` : ''}</small>`;
  }
  function show() { open = true; tab = 0; scroll = 0; el.classList.remove('hide'); draw(); sfx('blip'); }
  function close() { open = false; el.classList.add('hide'); }
  function key(code) {
    if (code === 'Escape' || code === 'KeyK') { close(); return; }
    if (code === 'ArrowRight') { tab = (tab + 1) % TABS.length; scroll = 0; }
    if (code === 'ArrowLeft') { tab = (tab + TABS.length - 1) % TABS.length; scroll = 0; }
    if (code === 'ArrowDown') scroll++;
    if (code === 'ArrowUp') scroll = Math.max(0, scroll - 1);
    draw();
  }
  // money in/out without touching every shop: watch the purse once a frame (gambling is tallied on its own)
  let lastDon = bag.don ?? 0, stake = 0;
  function watchPurse() { const d = (bag.don ?? 0) - lastDon; if (d > 0) inc('earned', d); else if (d < 0) inc('spent', -d); lastDon = bag.don ?? 0; }
  function bet(n) { stake = n; lastDon -= n; inc('bets'); inc('betLosses'); inc('betLoss', n); }
  function won(w) { lastDon += w; S.betLosses--; inc('betWins'); S.betLoss -= stake; inc('betGain', w - stake); }
  function tick(dt) { inc('time', dt); watchPurse(); }
  return { inc, add, open: show, close, isOpen: () => open, key, atTop: () => scroll === 0, bet, won, tick, S, redraw: () => open && draw() };
}
