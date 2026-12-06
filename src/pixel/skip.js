// 건너뛰기: 게임 안의 모든 연출(프롤로그 · 컷신 · 튜토리얼 자막 · 힘 얻는 장면 · 엔딩)은 같은 방법으로 넘긴다 — Esc를 길게.
// 연출이 시작될 때 skippable(넘길 때 할 일)을 부르고, 끝나면 돌려받은 함수를 부른다. 맨 위(가장 최근)의 것 하나만 넘어간다.
import { sfx } from './audio.js';

const stack = [];
const HOLD = 0.7; // seconds
let el = null, hold = 0, holding = false, swallow = false, last = 0;
function ensure() {
  if (el) return;
  el = document.createElement('div'); el.id = 'skiphint';
  el.innerHTML = '<kbd>Esc</kbd><span>길게 눌러 건너뛰기</span><i><b></b></i>';
  document.body.appendChild(el);
}
// the skip only exists while something is actually being shown: a cutscene, a power-gain scene, the prologue, the tutorial's
// captions, the ending. In ordinary play there is nothing to skip, so no hint and Esc belongs to the settings as usual.
function presenting() {
  const b = document.body;
  return b.classList.contains('cinema') || b.classList.contains('cutting') || !!document.querySelector('#lb.on, #get.on, #prologue, #credits, #intro .cap.on');
}
// the game itself says whether a scene is playing right now (a cutscene, a power-gain scene, the start page, the tutorial,
// the ending). Outside those the hint can never show and Esc is never taken, whatever the list above still holds.
let gate = () => true;
export function setSkipGate(fn) { gate = fn; }
const live = () => { if (!stack.length || !presenting()) return false; try { return !!gate(); } catch (e) { return false; } };
function show() {
  if (!el) return;
  const on = live(); el.classList.toggle('on', on);
  if (!on) { el.classList.remove('holding'); const b = el.querySelector('b'); if (b) b.style.width = '0%'; }
}
export function skippable(fn, alive = null) { // alive(): optional check — once it says no, the entry quietly leaves (no stale hint over gameplay)
  ensure();
  const h = { fn, alive }; stack.push(h); show();
  return () => { const i = stack.indexOf(h); if (i >= 0) stack.splice(i, 1); show(); };
}
export const skipActive = () => stack.length > 0;
// the game says 'the player has the controls now': nothing can be on screen to skip, so nothing stays in the stack
export function clearSkips() { stack.length = 0; hold = 0; holding = false; show(); }
export function syncSkip() { show(); } // called by the game every frame as well, so the hint can never be left behind

// capture phase, registered first: while something can be skipped, Esc belongs to the skip and to nothing else.
// After a skip the held Esc is swallowed until it is let go, so it never falls through into the settings.
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (swallow || live()) { e.preventDefault(); e.stopImmediatePropagation(); }
  if (!swallow && live()) holding = true;
}, true);
addEventListener('keyup', (e) => {
  if (e.code !== 'Escape') return;
  if (swallow || live()) { e.preventDefault(); e.stopImmediatePropagation(); }
  holding = false; swallow = false;
}, true);
addEventListener('blur', () => { holding = false; });

function tick(now) {
  requestAnimationFrame(tick); // first, so nothing below can ever stop the hint being kept in step
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  for (let i = stack.length - 1; i >= 0; i--) { let ok = true; try { ok = !stack[i].alive || stack[i].alive(); } catch (e) { ok = false; } if (!ok) { stack.splice(i, 1); show(); } }
  show();
  if (live() && el) {
    hold = holding ? hold + dt / HOLD : Math.max(0, hold - dt * 3);
    el.querySelector('b').style.width = `${Math.min(1, hold) * 100}%`;
    el.classList.toggle('holding', hold > 0.02);
    if (hold >= 1) {
      hold = 0; holding = false; swallow = true; sfx('iris');
      const h = stack.pop(); show();
      try { h.fn(); } catch (err) { console.error(err); }
    }
  } else hold = 0;
}
requestAnimationFrame(tick);
