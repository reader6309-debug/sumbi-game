// 신당의 힘 설명 (I, 또는 오른쪽 아래 힘 칸의 ⓘ): 네 가지 힘이 무엇을 하는지, 어디서 얻는지
import { SKILLS, ICONS } from './combat.js';
import { sfx } from './audio.js';

const ORDER = ['bulssi', 'heom', 'dodam', 'yeon']; // the order you earn them in the story
export function createSkillInfo(ctx) {
  const el = document.createElement('div'); el.id = 'skillinfo'; el.className = 'hide'; document.body.appendChild(el);
  let open = false, sel = 0;
  function draw() {
    const owned = ctx.skills(), id = ORDER[sel], s = SKILLS[id], has = owned.includes(id);
    el.innerHTML = `<b>신당의 힘</b>
      <div class="tabs">${ORDER.map((k, i) => `<span class="${i === sel ? 'on' : ''} ${owned.includes(k) ? '' : 'no'}">${owned.includes(k) ? `<img src="${ICONS[k]}">${SKILLS[k].name}` : '<i>?</i>???'}</span>`).join('')}</div>
      ${has ? `<div class="head"><img src="${ICONS[id]}"><div><h3>${s.name}</h3><p>${s.desc}</p><small>얻은 곳 · ${s.shrine} · 숨 ${s.cost}${s.landCost ? ` (땅 ${s.landCost})` : ''}</small></div></div>
        <ul>${s.use.map((u) => `<li>${u}</li>`).join('')}</ul><div class="tip"><b>요령</b> ${s.tip}</div>`
      : `<div class="head locked"><i>?</i><div><h3>아직 얻지 못한 힘</h3><p>${s.shrine}의 신을 깨우면 얻는다.</p></div></div>`}
      <small class="foot">↑↓ 다른 힘 · ${owned.length > 1 ? 'Q 쓸 힘 바꾸기 · ' : ''}←→ 메뉴 · Esc 닫기</small>`;
  }
  function show() { open = true; const cur = ctx.current(); sel = Math.max(0, ORDER.indexOf(cur)); el.classList.remove('hide'); draw(); sfx('blip'); }
  function close() { open = false; el.classList.add('hide'); }
  function key(code) {
    if (code === 'Escape' || code === 'KeyI') { close(); return; }
    if (code === 'ArrowRight' || code === 'ArrowDown') sel = (sel + 1) % ORDER.length;
    if (code === 'ArrowLeft' || code === 'ArrowUp') sel = (sel + ORDER.length - 1) % ORDER.length;
    sfx('blip'); draw();
  }
  // the ⓘ on the skill slot opens it with a click too
  document.addEventListener('click', (e) => { if (e.target.closest?.('#skill .info')) { e.preventDefault(); if (open) close(); else if (!ctx.blocked()) show(); } });
  return { open: show, close, key, isOpen: () => open };
}
