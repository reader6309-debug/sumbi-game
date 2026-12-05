// 창 꾸미기: 한지 바탕 · 나무 테두리 · 놋쇠 장석, 그리고 이모지 대신 손으로 찍은 작은 픽셀 그림들
// (모든 창이 같은 결을 쓰도록 CSS 변수로 깐다)

function sheet(rows, pal, k = 1) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x * k, y * k, k, k); } }));
  return c.toDataURL();
}

// ---- small pictures (drawn at 1px, shown pixelated)
const ICONS = {
  // 정낭 세 개: 제주 집 대문에 막대 셋을 걸면 '멀리 나감 · 들어오지 말 것' — 아직 열리지 않은 일
  closed: sheet([
    '................',
    '.ab..........ab.',
    '.aac........caa.',
    '.abcccccccccccb.',
    '.aadddddddddddaa',
    '.ab..........ab.',
    '.aac........caa.',
    '.abcccccccccccb.',
    '.aadddddddddddaa',
    '.ab..........ab.',
    '.aac........caa.',
    '.abcccccccccccb.',
    '.aadddddddddddaa',
    '.ab..........ab.',
    'eaae........eaae',
    'eeee........eeee',
  ], { a: '#7c828c', b: '#40444c', c: '#a8743c', d: '#6a4422', e: '#5a5e66' }),
  // 끝낸 일: 붉은 먹으로 그은 체크
  done: sheet([
    '................',
    '.............cc.',
    '............ccd.',
    '...........ccd..',
    '..........ccd...',
    '.........ccc....',
    '.c......ccc.....',
    '.ccd...ccc......',
    '..ccd.ccc.......',
    '..cccccc........',
    '...cccd.........',
    '....cd..........',
    '................',
  ], { c: '#b8302a', d: '#7a1a16' }),
  // 따라가는 일: 청사초롱
  track: sheet([
    '.....dd.....',
    '....dddd....',
    '...rrrrrr...',
    '..rrryyrrr..',
    '..rryyyyrr..',
    '..ryyffyyr..',
    '..bbyyyybb..',
    '..bbbyybbb..',
    '..bbbbbbbb..',
    '...bbbbbb...',
    '....dddd....',
    '.....rr.....',
    '....r..r....',
  ], { d: '#3a2618', r: '#c8343a', y: '#ffd870', f: '#fff6d0', b: '#2f5aa8' }),
  todo: sheet([
    '......',
    '..aa..',
    '.abba.',
    '.abba.',
    '..aa..',
    '......',
  ], { a: '#6a4a2a', b: '#a8743c' }),
  // 어디서: 작은 붉은 깃발
  pin: sheet([
    '.pffff..',
    '.pfffff.',
    '.pffff..',
    '.pff....',
    '.p......',
    '.p......',
    '.p......',
    'ggg.....',
  ], { p: '#4a3020', f: '#c8343a', g: '#7c828c' }),
  // weather
  wind: sheet([
    '............',
    '.aaaaaaa....',
    '........a...',
    '..aaaaaa.a..',
    '.........a..',
    '.aaaaaaaa...',
    '............',
    '...aaaaaa...',
    '.........a..',
    '....aaaa.a..',
    '..........a.',
    '............',
  ], { a: '#4a6a8a' }),
  snow: sheet([
    '.....a......',
    '...a.a.a....',
    '....aaa.....',
    '.a..aaa..a..',
    '..aaaaaaa...',
    'aaaaabaaaaa.',
    '..aaaaaaa...',
    '.a..aaa..a..',
    '....aaa.....',
    '...a.a.a....',
    '.....a......',
    '............',
  ], { a: '#6a9ac8', b: '#ffffff' }),
  blizzard: sheet([
    '.a....a...a.',
    '..a..aaa..a.',
    '.aaa..a..aaa',
    '..a.......a.',
    '....a.......',
    '...aaa..a...',
    '....a..aaa..',
    'bbbbbbb.a...',
    '.......b....',
    '.bbbbbb.b...',
    '........b...',
    '............',
  ], { a: '#6a9ac8', b: '#4a6a8a' }),
  steam: sheet([
    '..a...a...a.',
    '.a...a...a..',
    '.a...a...a..',
    '..a...a...a.',
    '..a...a...a.',
    '.a...a...a..',
    '............',
    '.bbbbbbbbbb.',
    '.bccccccccb.',
    '..bccccccb..',
    '...bbbbbb...',
    '............',
  ], { a: '#d87a4a', b: '#6a4a3a', c: '#3a8ab0' }),
  mist: sheet([
    '............',
    '.aaaaaa.....',
    '............',
    '...aaaaaaaa.',
    '............',
    '.aaaa.aaaaa.',
    '............',
    '..aaaaaaa...',
    '............',
    '.aaaaa.aaa..',
    '............',
    '............',
  ], { a: '#8a98a8' }),
  sun: sheet([
    '.....a......',
    '.a...a...a..',
    '..a.....a...',
    '....bbb.....',
    '...bcccb....',
    'aa.bcccb.aa.',
    '...bcccb....',
    '....bbb.....',
    '..a.....a...',
    '.a...a...a..',
    '.....a......',
    '............',
  ], { a: '#e0a030', b: '#e8901a', c: '#ffd860' }),
  rain: sheet([
    '...bbbb.....',
    '..bccccbb...',
    '.bccccccccb.',
    'bccccccccccb',
    '.bbbbbbbbbb.',
    '..a...a...a.',
    '.a...a...a..',
    '..a...a...a.',
    '.a...a...a..',
    '............',
    '............',
    '............',
  ], { a: '#3a7ac8', b: '#6a7480', c: '#a8b0bc' }),
  storm: sheet([
    '...bbbb.....',
    '..bccccbb...',
    '.bccccccccb.',
    'bccccccccccb',
    '.bbbbybbbbb.',
    '..a.yy..a...',
    '.a.yy..a....',
    '..yyyy.a....',
    '.a..yy..a...',
    '....y.......',
    '...y........',
    '............',
  ], { a: '#3a7ac8', b: '#4a525c', c: '#7a828c', y: '#ffd040' }),
  whirl: sheet([
    '..aaaaaaaa..',
    '.a........a.',
    '...aaaaaa...',
    '..a......a..',
    '....aaaa....',
    '...a....a...',
    '.....aa.....',
    '....a..a....',
    '.....aa.....',
    '......a.....',
    '.......a....',
    '............',
  ], { a: '#5a6a7a' }),
  fist: sheet([
    '............',
    '..aaaaaaa...',
    '.abbabbabba.',
    '.abbabbabba.',
    '.aaaaaaaaaa.',
    '.abbbbbbbba.',
    'aabbbbbbbba.',
    'abbbbbbbba..',
    'abbbbbbba...',
    '.aabbbbba...',
    '...aaaaa....',
    '............',
  ], { a: '#6a3a22', b: '#d8a07a' }),
};
// weather presets used emoji; map them to the pictures
const WEATHER_PIC = { '🌬': 'wind', '❄': 'snow', '♨': 'steam', '🌀': 'whirl', '🌫': 'mist', '☀': 'sun', '🌧': 'rain', '⛈': 'storm' };
export function pic(name, cls = '') { const src = ICONS[name] ?? ICONS[WEATHER_PIC[name]]; return src ? `<img class="px ${cls}" src="${src}" alt="">` : ''; }
export function weatherPic(icon, name) { return pic(name === '눈보라' ? 'blizzard' : WEATHER_PIC[icon] ?? 'wind', 'wx'); }

// ---- 한지 (paper) and the wooden frame with brass corner fittings
function hanji() {
  const N = 160, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#efe4c9'; g.fillRect(0, 0, N, N);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(120,90,50,${0.04 + r() * 0.05})` : `rgba(255,252,240,${0.1 + r() * 0.15})`; g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 1); }
  for (let i = 0; i < 70; i++) { // fibres
    let x = r() * N, y = r() * N, a = r() * Math.PI * 2; g.strokeStyle = r() < 0.6 ? 'rgba(150,120,80,.14)' : 'rgba(255,255,245,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 3; y += Math.sin(a) * 3; g.lineTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 14; i++) { const x = r() * N, y = r() * N, rad = 10 + r() * 26, grd = g.createRadialGradient(x, y, 0, x, y, rad); grd.addColorStop(0, 'rgba(190,160,110,.07)'); grd.addColorStop(1, 'rgba(190,160,110,0)'); g.fillStyle = grd; g.fillRect(0, 0, N, N); }
  return c.toDataURL();
}
function frame(dark) { // a 9-slice: 8px edge of wood, brass 장석 in the corners
  const P = dark ? { o: '#0e0a08', w: '#2a1e16', l: '#3a2a1e', g: '#241810', i: '#8a6a3a', n: '#140e0a' } : { o: '#22160e', w: '#5a3a22', l: '#74502e', g: '#4a2e1a', i: '#c8a060', n: '#2a1a10' };
  const B = { b: '#c8962a', h: '#f0cc6a', s: '#7a5518', d: '#4a3210' };
  const rows = [];
  const S = 17; // 8 + 1 + 8
  for (let y = 0; y < S; y++) {
    let r = '';
    for (let x = 0; x < S; x++) {
      const e = Math.min(x, y, S - 1 - x, S - 1 - y); // distance from the outside
      r += e === 0 ? 'o' : e === 1 ? 'l' : e <= 4 ? ((x + y) % 5 === 0 ? 'g' : 'w') : e === 5 ? 'i' : e === 6 ? 'n' : '.';
    }
    rows.push(r);
  }
  // brass corner fittings: an L of brass with a rounded cut and a nail
  const corner = ['bbbbbbb', 'bhhhhhs', 'bhbbbs.', 'bhbds..', 'bhs....', 'bhs....', 'bs.....'];
  const put = (cx, cy, fx, fy) => corner.forEach((cr, j) => [...cr].forEach((ch, i) => { if (ch === '.') return; const x = fx ? S - 1 - (cx + i) : cx + i, y = fy ? S - 1 - (cy + j) : cy + j; rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1); }));
  put(0, 0, false, false); put(0, 0, true, false); put(0, 0, false, true); put(0, 0, true, true);
  return sheet(rows, { ...P, ...B }, 2);
}
export function installSkin() {
  const R = document.documentElement.style;
  R.setProperty('--hanji', `url(${hanji()})`);
  R.setProperty('--frame', `url(${frame(false)})`);
  R.setProperty('--frame-dark', `url(${frame(true)})`);
  R.setProperty('--pic-closed', `url(${ICONS.closed})`);
  R.setProperty('--pic-done', `url(${ICONS.done})`);
  R.setProperty('--pic-track', `url(${ICONS.track})`);
}

// 나무 판에 먹으로 쓴 글씨 / 현무암에 새긴 글씨 (표지판·표석 앞면에 붙이는 그림)
export function paintSign(THREE, text, stone) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const g = cv.getContext('2d');
  const draw = () => {
    let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (stone) {
      g.fillStyle = '#4c5058'; g.fillRect(0, 0, 512, 160);
      for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,22,26,.5)' : 'rgba(140,146,156,.25)'; const z = 2 + Math.floor(r() * 5); g.fillRect(Math.floor(r() * 128) * 4, Math.floor(r() * 40) * 4, z, z); }
    } else {
      g.fillStyle = '#a8744a'; g.fillRect(0, 0, 512, 160);
      for (let y = 0; y < 160; y += 4) { g.fillStyle = `rgba(${r() < 0.5 ? '70,40,20' : '200,150,100'},${0.08 + r() * 0.16})`; g.fillRect(0, y, 512, 4); }
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,34,16,.3)'; g.fillRect(Math.floor(r() * 120) * 4, Math.floor(r() * 36) * 4, 12, 8); }
      g.fillStyle = 'rgba(40,22,10,.5)'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 150, 512, 10); g.fillRect(0, 0, 10, 160); g.fillRect(502, 0, 10, 160);
    }
    g.font = '700 76px Galmuri11, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = Math.min(1, 460 / Math.max(1, g.measureText(text).width)); g.setTransform(fit, 0, 0, 1, 256 * (1 - fit), 0);
    if (stone) { g.fillStyle = 'rgba(10,10,12,.85)'; g.fillText(text, 256, 85); g.fillStyle = '#c9ccd2'; g.fillText(text, 256, 81); }
    else { g.fillStyle = 'rgba(255,225,180,.28)'; g.fillText(text, 256, 84); g.fillStyle = '#2a160a'; g.fillText(text, 256, 81); }
  };
  draw();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  document.fonts?.load('700 76px Galmuri11').then(() => { draw(); t.needsUpdate = true; }).catch(() => {});
  return t;
}
