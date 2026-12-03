// HUD: 전복 껍데기 hearts, 숨 gauge, clock, bag, prompts, toasts, and the dialogue box
// (Jeju dialect on top, 표준어 gloss beneath).
const $ = (s) => document.querySelector(s);

function shellSVG(fill) {
  // an abalone shell: ear-shaped, a spiral, and the row of respiratory holes
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  return `<svg viewBox="0 0 40 34"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#bff3ea"/><stop offset=".45" stop-color="#d9c7f2"/><stop offset="1" stop-color="#7fc6d9"/></linearGradient></defs>
    <path d="M6 20 C4 9 14 2 25 4 C35 6 38 15 35 22 C32 30 20 33 12 30 C8 28 7 24 6 20 Z"
      fill="${fill ? `url(#${id})` : 'rgba(20,30,32,.5)'}" stroke="#f4ecd8" stroke-width="1.6"/>
    <path d="M29 20 C27 14 20 14 19 19 C18 23 23 25 25 22" fill="none" stroke="${fill ? '#6a7f8a' : 'rgba(244,236,216,.4)'}" stroke-width="1.3"/>
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${10 + i * 5.2}" cy="${10 - i * 0.9 + (i > 2 ? i * 0.6 : 0)}" r="1.25" fill="${fill ? '#3e5560' : 'rgba(244,236,216,.35)'}"/>`).join('')}
  </svg>`;
}

export const UI = {
  hearts(n, max) { $('#hearts').innerHTML = Array.from({ length: max }, (_, i) => shellSVG(i < n)).join(''); },
  breath(v, visible) { $('#breath i').style.width = `${Math.round(v * 100)}%`; $('#breath').style.opacity = visible ? 1 : 0.25; },
  clock(date, hours) {
    const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
    const ampm = h < 12 ? '오전' : '오후';
    const hh = ((h + 11) % 12) + 1;
    $('#clock-time').textContent = `${ampm} ${hh}:${String(m).padStart(2, '0')}`;
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    $('#clock-date').textContent = `${date.getMonth() + 1}월 ${date.getDate()}일 (${days[date.getDay()]})`;
  },
  bag(items) {
    $('#bag').innerHTML = items.map((it) => `<div class="item ${it.cls || ''}"><b>${it.n}</b>${it.label}</div>`).join('');
  },
  prompt(text) {
    const p = $('#prompt');
    if (text) { p.innerHTML = `<kbd>E</kbd>${text}`; p.classList.add('on'); } else p.classList.remove('on');
  },
  toast(text, sub = '', ms = 3200) {
    const t = $('#toast');
    t.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
    t.classList.add('on');
    clearTimeout(UI._tt);
    UI._tt = setTimeout(() => t.classList.remove('on'), ms);
  },
  fade(on) { $('#fade').classList.toggle('on', on); },
};

// ---- dialogue ----
let queue = null, idx = 0, onEnd = null, speaker = '';
export const Dialog = {
  get open() { return !!queue; },
  start(who, lines, done) {
    queue = lines; idx = 0; onEnd = done; speaker = who;
    $('#dialog').classList.remove('hidden');
    Dialog.show();
  },
  show() {
    const [jeju, gloss] = queue[idx];
    $('#dialog .who').textContent = speaker;
    $('#dialog .jeju').textContent = jeju;
    $('#dialog .gloss').textContent = gloss ? `(${gloss})` : '';
  },
  next() {
    if (!queue) return;
    idx++;
    if (idx >= queue.length) {
      queue = null; $('#dialog').classList.add('hidden');
      const f = onEnd; onEnd = null; f && f();
    } else Dialog.show();
  },
};
