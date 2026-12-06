// 두 번째 엔딩: 이세계에서 돌아온 아침, 할망 집 앞에서.
//  축하합니다 → 크레딧 → 만든 이의 편지. Esc를 길게 누르면 크레딧을 건너 편지로, 편지에서는 E로 닫는다.
import { skippable } from './skip.js';
import { playMusic, sfx } from './audio.js';

const LETTER = [
  '이 섬에 와 준 당신에게.',
  '「숨비」는 제주의 신화와 땅을 배경으로 만든 게임입니다. 설문대할망이 치마폭에 흙을 날라 쌓았다는 섬, 일만팔천 신이 산다는 섬, 해녀들이 숨을 참고 바다에 들었다가 "호오이—" 숨비소리를 내며 올라오던 섬이요.',
  '게임 속 검은 숨은 이제 모두 사라졌습니다. 그런데 진짜 제주는 지금도 아픔을 겪고 있습니다. 4·3의 상처는 아직 다 아물지 않았고, 올해에도 이 섬에서 도움을 청하고도 지켜지지 못한 사람들이 있었습니다.',
  '그래도 제주를 멀리하지는 말아 주세요. 무서운 소식을 피하기만 하는 대신, 무엇이 있었는지 정확히 알고, 기억하고, 함께 바꿔 주세요. 그래야 이 섬이 다시는 위험에 처하지 않고, 이 섬의 사람과 신화와 바다와 돌담이 오래도록 그 자리에 있을 수 있습니다.',
  '우리의 소중한 제주를, 우리의 문화유산을 함께 지켜 나가요.',
];

export function playEnding2({ hero, world, onDone }) {
  playMusic('ending2', { loop: false, fade: 2.5 }); // Tanner Helland — Deserve to be Loved (CC BY 4.0)
  document.body.classList.add('cinema');
  const el = document.createElement('div'); el.id = 'credits2';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = `
    <div class="congrats"><h1>축하합니다</h1><p>게임을 클리어하셨습니다</p><small>검은 숨이 태어난 곳까지 다녀온 ${esc(hero?.name ?? '바다')}에게</small></div>
    <div class="roll">
      <h2>숨비</h2><p class="sub">바다에 남은 숨</p>
      <h3>만든 이</h3><p>HJ</p>
      <h3>음악</h3><p>Tanner Helland — free-music (CC BY 4.0)<br><span>엔딩 크레딧 · 「Deserve to be Loved」</span></p>
      <h3>글꼴</h3><p>Galmuri — Minseo Lee (OFL)</p>
      <h3>Shout out to</h3><p>닌텐도 · 「젤다의 전설」<br><span>모험이 무엇인지 처음 알려 준 게임들에게</span></p>
      <h3>고마운 분들</h3><p>제주의 해녀 삼춘들<br>섬의 일만팔천 신<br>그리고 ${esc(world)}의 ${esc(hero?.name ?? '바다')}</p>
      <p class="thanks">지금까지 이 게임을 플레이해 주셔서<br>정말 감사합니다.</p>
      <p class="note">이 게임은 개인이 만든 창작물이며, 닌텐도와는 관계가 없습니다.</p>
    </div>
    <div class="letter"><div class="paper">${LETTER.map((p, i) => `<p${i === 0 ? ' class="to"' : ''}>${esc(p)}</p>`).join('')}<p class="sign">— HJ</p><em>E 닫기</em></div></div>`;
  document.body.appendChild(el);
  const st = { phase: 'congrats', done: false, t: 0 };
  const T = [];
  // begin once the island is actually on screen (the first frames after a page change can be slow): the words should never be missed
  const begin = () => { if (!window.__ready) { T.push(setTimeout(begin, 200)); return; } T.push(setTimeout(() => { el.classList.add('on'); sfx('get'); T.push(setTimeout(() => toRoll(), 6500)); }, 500)); };
  begin();
  function toRoll() { if (st.phase !== 'congrats') return; st.phase = 'roll'; el.classList.add('rolling'); T.push(setTimeout(() => toLetter(), 47000)); }
  function toLetter() { if (st.phase === 'letter' || st.done) return; st.phase = 'letter'; st.t = performance.now(); el.classList.remove('rolling'); el.classList.add('reading'); sfx('chime'); }
  function finish() {
    if (st.done) return; st.done = true; T.forEach(clearTimeout); offSkip(); removeEventListener('keydown', onKey, true);
    el.classList.add('out'); document.body.classList.remove('cinema');
    setTimeout(() => { el.remove(); onDone?.(); }, 1400);
  }
  // Esc (long): straight to the letter. The letter itself: E (after a moment, so a held key does not close it unread)
  const offSkip = skippable(() => { T.forEach(clearTimeout); if (st.phase !== 'letter') toLetter(); }, () => !st.done && st.phase !== 'letter');
  function onKey(e) {
    if (st.done || e.code === 'Escape') return; // (Esc belongs to the skip)
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat && ['KeyE', 'Enter', 'Space'].includes(e.code) && st.phase === 'letter' && performance.now() - st.t > 2500) finish();
    if (e.type === 'keydown' && !e.repeat && ['KeyE', 'Enter', 'Space'].includes(e.code) && st.phase === 'congrats') toRoll();
  }
  addEventListener('keydown', onKey, true);
  return { busy: () => !st.done, phase: () => st.phase, toLetter, finish };
}
