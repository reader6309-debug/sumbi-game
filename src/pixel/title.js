// 시작 화면: 월드 세 칸 중 고르기 · 새 월드 만들기(주인공 성별·이름, 월드 이름) · 검은 화면 위 첫 이야기.
import { listSlots, deleteSlot, SLOTS, josa } from './saves.js';
import { skippable } from './skip.js';
import { sfx, unlock } from './audio.js';

const AREA_NAME = { jeju: '제주 섬', village: '하도리', oreum: '김녕 들녘', cave: '김녕사굴' };
const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function showTitle({ onLoad, onNew }) {
  const el = document.createElement('div'); el.id = 'title';
  document.body.appendChild(el);
  let mode = 'press', sel = 0, form = null, confirmDel = -1;

  function slotCard(s, i) {
    const on = i === sel ? 'on' : '';
    if (!s) return `<div class="slot empty ${on}" data-i="${i}"><b>빈 칸</b><span>새 월드 만들기</span></div>`;
    const h = s.hero || {};
    return `<div class="slot ${on}" data-i="${i}">
      <div class="who ${h.gender === 'f' ? 'f' : 'm'}"></div>
      <div class="info"><b>${s.world || '이름 없는 월드'}</b>
        <span>${h.name || '…'} · ${AREA_NAME[s.state?.map] ?? '제주 섬'} · 할망의 숨결 ${s.state?.bag?.sum ?? 0}/40</span>
        <small>${s.savedAt ? `마지막 저장 ${when(s.savedAt)}` : ''}</small></div>
      ${confirmDel === i ? '<em class="del">지우려면 한 번 더 Delete</em>' : ''}</div>`;
  }
  function draw() {
    const slots = listSlots();
    if (mode === 'press') {
      el.innerHTML = `<div class="logo"><h1>숨비</h1><p>바다에 남은 숨</p></div><small class="press">아무 키나 누르세요</small><div class="foot">숨비 · by HJ · 제주의 신화와 해녀 문화에 바칩니다</div>`;
    } else if (mode === 'slots') {
      el.innerHTML = `<div class="logo small"><h1>숨비</h1></div><div class="slots">${slots.map(slotCard).join('')}</div><small class="hint">↑↓ 고르기 · E 시작 · Delete 지우기</small>`;
    } else if (mode === 'new') {
      el.innerHTML = `<div class="logo small"><h1>숨비</h1></div>
        <div class="newgame">
          <h2>새 월드</h2>
          <label>주인공</label>
          <div class="gender"><button data-g="f" class="${form.gender === 'f' ? 'on' : ''}"><i class="f"></i>여자</button><button data-g="m" class="${form.gender === 'm' ? 'on' : ''}"><i class="m"></i>남자</button></div>
          <label>이름</label><input id="ng-name" maxlength="8" placeholder="예: 바다" value="${form.name}">
          <label>월드 이름</label><input id="ng-world" maxlength="12" placeholder="예: 우리 섬" value="${form.world}">
          <div class="row"><button id="ng-back">뒤로</button><button id="ng-go" class="go">시작하기</button></div>
          <small>이름은 섬 사람들이 부를 이름이다.</small>
        </div>`;
      el.querySelectorAll('.gender button').forEach((b) => b.onclick = () => { form.gender = b.dataset.g; sfx('blip'); draw(); });
      const nm = el.querySelector('#ng-name'), wd = el.querySelector('#ng-world');
      nm.oninput = () => { form.name = nm.value.trim(); }; wd.oninput = () => { form.world = wd.value.trim(); };
      el.querySelector('#ng-back').onclick = () => { mode = 'slots'; draw(); };
      el.querySelector('#ng-go').onclick = start;
      setTimeout(() => (form.name ? wd : nm).focus(), 30);
    }
    el.querySelectorAll('.slot').forEach((c) => c.onclick = () => { sel = +c.dataset.i; choose(); });
  }
  function choose() {
    const s = listSlots()[sel];
    sfx('pick');
    if (s) { el.classList.add('out'); setTimeout(() => onLoad(sel, s), 500); }
    else { mode = 'new'; form = { gender: 'f', name: '', world: '' }; draw(); }
  }
  function start() {
    if (!form.name) { el.querySelector('#ng-name').classList.add('shake'); setTimeout(() => el.querySelector('#ng-name')?.classList.remove('shake'), 400); return; }
    const world = form.world || `${josa(form.name, '이')}의 섬`;
    sfx('get'); el.classList.add('out');
    setTimeout(() => { el.remove(); onNew(sel, { hero: { name: form.name, gender: form.gender }, world }); }, 600);
  }
  addEventListener('keydown', function onKey(e) {
    if (!el.isConnected) { removeEventListener('keydown', onKey, true); return; }
    unlock();
    if (mode === 'new') { if (e.code === 'Enter') { e.preventDefault(); start(); } e.stopImmediatePropagation(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (mode === 'press') { mode = 'slots'; sfx('chime'); draw(); return; }
    if (e.code === 'ArrowDown') { sel = (sel + 1) % SLOTS; confirmDel = -1; sfx('blip'); }
    if (e.code === 'ArrowUp') { sel = (sel + SLOTS - 1) % SLOTS; confirmDel = -1; sfx('blip'); }
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) { choose(); return; }
    if ((e.code === 'Delete' || e.code === 'Backspace') && listSlots()[sel]) { if (confirmDel === sel) { deleteSlot(sel); confirmDel = -1; sfx('burst'); } else confirmDel = sel; }
    draw();
  }, true);
  el.addEventListener('click', () => { if (mode === 'press') { unlock(); mode = 'slots'; sfx('chime'); draw(); } });
  draw();
}

// 검은 화면 위에 흐르는 첫 이야기 (젤다의 전설 오프닝에 보내는 인사)
export function prologue(hero, world, done) {
  const el = document.createElement('div'); el.id = 'prologue'; document.body.appendChild(el);
  const lines = [
    ['아주 먼 옛날, 설문대할망이 치마폭에 흙을 담아 바다 한가운데 섬을 쌓았다.', ''],
    ['세월이 흘러 조선의 어느 겨울. 섬사람들은 동지를 맞을 채비를 하고 있었다.', ''],
    ['섬에는 일만 팔천 신이 깃들었고, 사람들은 바다에 들어 숨을 참았다가 휘이— 숨비소리로 다시 살아 돌아왔다.', ''],
    ['그런데 언제부턴가, 바다 깊은 곳에서 검은 숨이 피어오르기 시작했다.', ''],
    ['섬을 지키던 신들은 하나둘 검은 꿈에 잠기고…', ''],
    [`여기는 ${world}.`, `${josa(hero.name, '은는')} 아직 아무것도 모른다.`],
    ['', '— 오랜 세월 수많은 아이들에게 모험을 건네준 「젤다의 전설」과 닌텐도에 존경을 담아 —'],
  ];
  let i = 0;
  const offSkip = skippable(() => { i = lines.length; next(); });
  const next = () => {
    if (i >= lines.length) { if (next.out) return; next.out = true; offSkip(); clearTimeout(next.h); el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 1200); return; }
    const [a, b] = lines[i++];
    el.innerHTML = `<p class="${a ? '' : 'credit'}">${a || b}</p>${a && b ? `<p class="sub">${b}</p>` : ''}<small>E 넘기기</small>`;
    sfx(i === 1 ? 'chime' : 'blip');
    clearTimeout(next.h); next.h = setTimeout(next, a ? 5200 : 5600);
  };
  addEventListener('keydown', function onKey(e) {
    if (!el.isConnected) { removeEventListener('keydown', onKey, true); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) next();
  }, true);
  next();
}
