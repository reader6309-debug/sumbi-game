// 설정: 키 바꾸기와 소리 크기 (Esc 또는 P). 바꾼 키는 이 컴퓨터에 저장된다.
import { setVolume, getVolume, sfx } from './audio.js';

// 움직임은 언제나 방향키 네 개 (↑↓←→): 바꿀 수 없다. 나머지 키만 바꾼다.
const MOVE = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
export const ACTIONS = [
  { id: 'run', name: '달리기', def: 'ShiftLeft' }, { id: 'act', name: '말 걸기 · 줍기', def: 'KeyE' },
  { id: 'attack', name: '빗창', def: 'KeyX' }, { id: 'skill', name: '신당의 힘', def: 'KeyC' },
  { id: 'cycle', name: '힘 바꾸기', def: 'KeyQ' }, { id: 'closet', name: '옷장', def: 'KeyV' }, { id: 'dex', name: '도감', def: 'KeyB' }, { id: 'quest', name: '퀘스트', def: 'KeyJ' }, { id: 'stats', name: '통계', def: 'KeyK' }, { id: 'skinfo', name: '힘 설명', def: 'KeyI' },
  { id: 'map', name: '지도', def: 'KeyM' }, { id: 'mute', name: '소리 끄기', def: 'KeyN' },
];
const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Space: '스페이스', Enter: 'Enter', Tab: 'Tab', Backspace: '←Back' };
const label = (code) => NAMES[code] ?? (code || '').replace(/^Key/, '').replace(/^Digit/, '');

export function createSettings({ onChange, onSave, onTitle, canSave = () => false, inTutorial = () => false, onQuit, onSkipTutorial, onHome, canHome = () => false, gfx = () => true, onGfx }) {
  let bind = {};
  try { bind = JSON.parse(localStorage.getItem('sumbi_keys') || '{}'); } catch (e) { bind = {}; }
  for (const k of Object.keys(bind)) if (MOVE[k] || /^Arrow|^Escape$|^Enter$/.test(bind[k] ?? '')) delete bind[k]; // old saves could have moved the arrows away
  try { const v = parseFloat(localStorage.getItem('sumbi_vol')); if (!isNaN(v)) setVolume(v); } catch (e) { /* ignore */ }
  const key = (a) => bind[a.id] ?? a.def;
  const el = document.createElement('div'); el.id = 'settings'; el.className = 'hide'; document.body.appendChild(el);
  let row = 0, waiting = false;
  const rows = () => [...(canSave() ? [{ save: true }, { title: true }] : inTutorial() ? [{ skipTut: true }, { quit: true }] : []), ...ACTIONS.map((a) => ({ a })), { vol: true }, { gfx: true }, ...(canHome() ? [{ home: true }] : [])];
  function draw() {
    el.innerHTML = `<b>설정</b><div class="list">` + rows().map((r, i) => {
      const on = i === row ? 'on' : '';
      if (r.vol) return `<div class="${on}"><span>소리 크기</span><em>${'■'.repeat(Math.round(getVolume() * 10))}${'□'.repeat(10 - Math.round(getVolume() * 10))}</em></div>`;
      if (r.save) return `<div class="${on} big"><span>게임 저장</span><em>E</em></div>`;
      if (r.title) return `<div class="${on} big"><span>저장하고 시작 화면으로</span><em></em></div>`;
      if (r.skipTut) return `<div class="${on} big"><span>튜토리얼 건너뛰기</span><em></em></div>`;
      if (r.quit) return `<div class="${on} big"><span>시작 화면으로 나가기</span><em></em></div>`;
      if (r.gfx) return `<div class="${on}"><span>화질</span><em>◀ ${gfx() ? '절전 · 시원하고 배터리 오래' : '고화질 · 더 선명하게'} ▶</em></div>`;
      if (r.home) return `<div class="${on} big"><span>집으로 돌아가기</span><em>하도리 할망 집</em></div>`;
      return `<div class="${on}"><span>${r.a.name}</span><em>${waiting && i === row ? '키를 누르세요…' : label(key(r.a))}</em></div>`;
    }).join('') + `</div><small>↑↓ 고르기 (꾹 누르면 쭉) · E 정하기 · ←→ 소리 · Esc 닫기</small>`;
    el.querySelector('.list > .on')?.scrollIntoView({ block: 'nearest' });
  }
  const open = () => { row = 0; waiting = false; el.classList.remove('hide'); draw(); };
  const close = () => { el.classList.add('hide'); waiting = false; stopHold(); };
  const isOpen = () => !el.classList.contains('hide');
  function save() { try { localStorage.setItem('sumbi_keys', JSON.stringify(bind)); localStorage.setItem('sumbi_vol', String(getVolume())); } catch (e) { /* ignore */ } onChange?.(); }
  // 방향키를 꾹 누르고 있으면 쭉: 처음 한 칸, 잠깐 쉬었다가 같은 빠르기로 계속 (컴퓨터마다 다른 키 반복 대신)
  let holdCode = null, holdTimer = 0;
  function stopHold() { clearTimeout(holdTimer); holdTimer = 0; holdCode = null; }
  function startHold(code) {
    stopHold(); holdCode = code;
    const t0 = performance.now(), gap = code === 'ArrowLeft' || code === 'ArrowRight' ? 110 : 75;
    let done = 0; // steps counted by time, so a slow frame never makes it stutter or fall behind
    const tick = () => {
      if (!isOpen() || waiting || holdCode !== code) { stopHold(); return; }
      const due = Math.max(0, Math.floor((performance.now() - t0 - 260) / gap) + 1);
      while (done < due && holdCode === code) { done++; handle(code, true); }
      if (holdCode === code) holdTimer = setTimeout(tick, 30);
    };
    holdTimer = setTimeout(tick, 260);
  }
  addEventListener('keyup', (e) => { if (e.code === holdCode) stopHold(); });
  addEventListener('blur', stopHold);
  // raw key while the panel is open
  function handle(code, held = false) {
    if (waiting) {
      if (/^Arrow|^Enter$/.test(code)) { sfx('blip'); draw(); return; } // the arrows always move; Enter stays for menus
      if (code !== 'Escape') {
        const a = rows()[row].a;
        for (const b of ACTIONS) if (b !== a && key(b) === code) bind[b.id] = key(a); // swap with whatever used it
        bind[a.id] = code; save();
      }
      waiting = false; draw(); return;
    }
    if (code === 'Escape' || code === 'KeyP') { close(); return; }
    const n = rows().length;
    if (code === 'ArrowDown') { if (row >= n - 1) { if (held) { stopHold(); return; } row = 0; } else row++; } // a fresh press at either end goes round; holding stops at the end
    if (code === 'ArrowUp') { if (row <= 0) { if (held) { stopHold(); return; } row = n - 1; } else row--; }
    if (!held && code.startsWith('Arrow')) startHold(code);
    const r = rows()[row];
    if (r.gfx && (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyE' || code === 'Enter') && !held) { onGfx?.(!gfx()); sfx('pick'); draw(); return; }
    if (r.vol && (code === 'ArrowLeft' || code === 'ArrowRight')) { setVolume(Math.max(0, Math.min(1, getVolume() + (code === 'ArrowRight' ? 0.1 : -0.1)))); sfx('pick'); save(); }
    if (['KeyE', 'Enter', 'Space'].includes(code)) { if (r.save) { close(); onSave?.(); return; } if (r.title) { onTitle?.(); return; } if (r.skipTut) { close(); onSkipTutorial?.(); return; } if (r.quit) { onQuit?.(); return; } if (r.home) { close(); onHome?.(); return; } if (r.a) waiting = true; }
    draw();
  }
  // translate a pressed key into the game's default key for that action
  function remap(code) {
    if (!code) return '';
    if (code.startsWith('Arrow')) return code; // movement is never rebound
    for (const a of ACTIONS) if (key(a) === code) return a.def;
    if (ACTIONS.some((a) => a.def === code && bind[a.id] && bind[a.id] !== code)) return 'Unbound'; // its action moved elsewhere
    return code;
  }
  function helpText() { // short, grouped, only what you need while playing
    const k = Object.fromEntries(ACTIONS.map((a) => [a.id, label(key(a))]));
    return `방향키로 걷고 ${k.run}로 달리기  ·  ${k.act} 말 걸기·줍기  ·  ${k.attack} 공격  ·  ${k.skill} 힘 쓰기 (${k.cycle} 바꾸기)  ·  F 먹기  ·  H 말 부르기  ·  Tab 메뉴  ·  Esc 설정`;
  }
  const keyLabel = (id) => (MOVE[id] ? label(MOVE[id]) : label(key(ACTIONS.find((a) => a.id === id))));
  return { open, close, isOpen, handle, remap, helpText, keyLabel };
}
