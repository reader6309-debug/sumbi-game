// 퀘스트 목록 (J): every task with where to go and how to do it. Guidance (beacon, trail, minimap arrow)
// only follows the quest you choose to track — wandering stays free.
import { sfx } from './audio.js';
import { pic } from './uiskin.js';
// 큰 것 (boss) mark: a horned red mask
const BOSS = '<svg class="bossmark" viewBox="0 0 16 16" width="16" height="16"><path d="M1.5 1.5l3.2 4h6.6l3.2-4v6.2c0 3.9-2.9 6.8-6.5 6.8S1.5 11.6 1.5 7.7z" fill="#b51616"/><path d="M4.2 7.4l2.6 1.2M11.8 7.4l-2.6 1.2" stroke="#ffe9a8" stroke-width="1.5"/><path d="M5.4 11.2h5.2" stroke="#2a0606" stroke-width="1.3"/></svg>';

export function createQuestLog(ctx) {
  const el = document.createElement('div'); el.id = 'qlog'; el.className = 'hide'; document.body.appendChild(el);
  let open = false, row = 0;
  const AREA = { village: '바닷가 마을', oreum: '오름 들녘', cave: '김녕굴', cliff: '용머리 해안', yeongsil: '영실', wind: '섭지코지', final: '우도' };

  // 가까운 순: how far each task's place really is from where you stand (counted when the list opens — you can't walk while it's open)
  let far = new Map();
  function measure() { far = new Map(); for (const q of ctx.list()) if (!q.done && !q.locked) { const d = ctx.dist?.(q); if (d != null && isFinite(d)) far.set(q.id, d); } }
  function sorted() {
    const all = ctx.list();
    const rank = (q) => (q.boss && !q.done && !q.locked ? -1 : 0) + (q.done ? 3e6 : q.locked ? 2e6 : 0) + (q.boss && !q.done && !q.locked ? 0 : far.has(q.id) ? far.get(q.id) : 1e6 + q.est); // the boss once it's open, then nearest first
    return all.sort((a, b) => rank(a) - rank(b));
  }
  function render() {
    const L = sorted(); row = Math.min(row, L.length - 1);
    const cur = L[row], tracked = ctx.tracked();
    const todo = L.filter((q) => !q.done && !q.locked).length;
    el.innerHTML = `<b>퀘스트</b><span class="pct">할 수 있는 일 ${todo}개 · 가까운 순</span>
      <div class="cols"><ul>${L.map((q, i) => `<li class="${i === row ? 'on' : ''} ${q.done ? 'done' : q.locked ? 'locked' : ''} ${q.main && !q.done ? 'main' : ''} ${q.boss && !q.done ? 'boss' : ''}">
        <i>${q.boss && !q.done ? BOSS : pic(q.done ? 'done' : q.locked ? 'closed' : q.id === tracked ? 'track' : 'todo')}</i><span>${q.title}${q.boss && !q.done ? ' <b class="info">i</b>' : ''}</span><em>${q.done ? '완료' : q.locked ? '잠김' : (far.has(q.id) ? (far.get(q.id) < 3 ? '바로 여기' : `${far.get(q.id).toLocaleString()}걸음`) : `${AREA[q.area] ?? ''} · 약 ${q.est}분`)}</em></li>`).join('')}</ul>
      <div class="detail">${cur ? `<h4>${cur.title}</h4>
        <p class="where">${pic('pin')} ${AREA[cur.area] ?? ''} · ${cur.where}</p>
        ${cur.aura && !cur.done ? `<p class="aura"><b class="info">i</b> ${cur.aura}</p>` : ''}
        ${cur.locked ? `<p class="lock">${pic('closed')} ${cur.locked}</p>` : ''}
        <ol>${cur.how.map((h) => `<li>${h}</li>`).join('')}</ol>
        ${cur.progress ? `<p class="prog">${cur.progress}</p>` : ''}
        ${cur.reward ? `<p class="prog">얻는 힘 · ${cur.reward}</p>` : ''}
        ${cur.done ? '<p class="ok">이미 끝낸 일이다.</p>' : cur.locked ? '' : cur.main && ctx.storyLocked?.() ? '<p class="trk">이야기 퀘스트 · 길 안내가 언제나 켜져 있다</p>' : cur.id === tracked ? '<p class="trk">★ 추적 중 · E를 다시 누르면 추적을 멈춘다</p>' : '<p class="trk">E · 이 퀘스트를 추적한다 (빛기둥·빛 발자국·미니맵이 길을 알려 준다)</p>'}` : ''}</div></div>
      <small>↑↓ 고르기 · E 추적 켜기/끄기 · Tab 닫기</small>`;
  }
  function show() { open = true; row = 0; measure(); const t = ctx.tracked(); const L = sorted(); const i = L.findIndex((q) => q.id === t); if (i >= 0) row = i; render(); el.classList.remove('hide'); sfx('blip'); }
  function close() { open = false; el.classList.add('hide'); }
  function key(code) {
    const L = sorted();
    if (code === 'Escape' || code === 'KeyJ') { close(); return; }
    if (code === 'ArrowDown') row = Math.min(L.length - 1, row + 1);
    else if (code === 'ArrowUp') row = Math.max(0, row - 1);
    else if (['KeyE', 'Space', 'Enter', 'KeyZ'].includes(code)) {
      const q = L[row];
      if (!q || q.done) { sfx('blip'); }
      else if (q.locked) { sfx('blip'); ctx.toast('아직 할 수 없다.', q.locked); }
      else if (ctx.tracked() === q.id) { ctx.setTracked(null); sfx('blip'); ctx.toast('추적을 멈췄다.', '자유롭게 돌아다니자 · J로 다시 고를 수 있다'); }
      else { ctx.setTracked(q.id); sfx('chime'); ctx.toast(`추적 · ${q.title}`, `${q.where} · 빛기둥과 빛 발자국을 따라가자`); close(); return; }
    }
    render();
  }
  return { open: show, close, isOpen: () => open, key, atTop: () => row === 0 };
}
