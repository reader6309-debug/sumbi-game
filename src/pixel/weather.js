// 지역마다 다른 제주의 겨울 날씨.
//  갯가 마을: 북서풍이 세차게 불고 눈발이 옆으로 날린다. 바닷바람에 눈은 조금만 쌓인다.
//  오름 들녘(중산간): 눈이 함빡 내리고 들판과 돌담, 지붕 위에 하얗게 쌓인다.
//  용암동굴: 날씨가 닿지 않는다. 늘 서늘하고 고요하다.
import * as THREE from 'three';

export const WEATHER = {
  // mods: breath recovery, running cost, damage dealt, damage taken (×)
  village: { name: '북서풍 · 눈발', feel: '쌀쌀함', icon: '🌬', snow: 0.45, wind: new THREE.Vector2(2.6, 1.6), cover: 0.46, gust: 1.0,
    mods: { regen: 0.85, run: 1.15, atk: 1.0, def: 1.0, ember: 0.8 }, note: '바닷바람 · 숨 회복 조금 느림 · 불씨가 바람에 짧게 날아감' },
  oreum: { name: '함박눈', feel: '추움', icon: '❄', snow: 1.0, wind: new THREE.Vector2(0.8, 0.5), cover: 0.68, gust: 0.4,
    mods: { regen: 0.7, run: 1.35, atk: 0.9, def: 1.25, ember: 1.0 }, note: '추위 · 숨 회복 느림 · 달리면 숨이 빨리 참 · 손이 곱아 공격 약해짐 · 더 아프게 맞음' },
  cave: { name: '굴속', feel: '따뜻함', icon: '♨', snow: 0, wind: new THREE.Vector2(0, 0), cover: 0, gust: 0,
    mods: { regen: 1.2, run: 0.9, atk: 1.1, def: 0.85, ember: 1.2 }, note: '땅의 온기 · 숨 회복 빠름 · 몸이 풀려 공격 강해짐 · 불씨가 세짐' },
  cliff: { name: '바닷바람', feel: '세참', icon: '🌬', snow: 0.3, wind: new THREE.Vector2(3.4, 1.2), cover: 0.25, gust: 1.2,
    mods: { regen: 0.9, run: 1.1, atk: 1.0, def: 1.0, ember: 0.85 }, note: '바닷바람 · 숨 회복 조금 느림 · 불씨가 조금 짧게 날아감' },
  yeongsil: { name: '눈보라', feel: '몹시 추움', icon: '❄', snow: 1.3, wind: new THREE.Vector2(1.6, 0.6), cover: 0.85, gust: 0.7,
    mods: { regen: 0.65, run: 1.4, atk: 0.9, def: 1.25, ember: 1.0 }, note: '한라산 추위 · 숨 회복 느림 · 공격 약해짐 · 더 아프게 맞음 · 몸국을 먹으면 추위를 잊는다' },
  wind: { name: '돌개바람', feel: '거셈', icon: '🌀', snow: 0.35, wind: new THREE.Vector2(-4.5, 0.4), cover: 0.2, gust: 1.6,
    mods: { regen: 0.9, run: 1.2, atk: 1.0, def: 1.05, ember: 0.7 }, note: '거꾸로 부는 바람 · 불씨가 짧게 날아감 · 달리면 숨이 빨리 참' },
  final: { name: '검은 안개', feel: '서늘함', icon: '🌫', snow: 0.15, wind: new THREE.Vector2(0.6, 0.3), cover: 0.1, gust: 0.3,
    mods: { regen: 1.0, run: 1.0, atk: 1.0, def: 1.1, ember: 1.0 }, note: '검은 숨이 짙다 · 조금 더 아프게 맞음' },
  // ---- 열린 섬의 기후 (지역마다 다르다)
  coast: { name: '북서풍 · 눈발', feel: '쌀쌀함', icon: '🌬', snow: 0.5, wind: new THREE.Vector2(2.6, 1.6), cover: 0.42, gust: 1.0, fog: [90, 320],
    mods: { regen: 0.85, run: 1.15, atk: 1.0, def: 1.0, ember: 0.8 }, note: '제주 북쪽 바닷가의 겨울 · 숨 회복 조금 느림 · 불씨가 바람에 짧게 날아감' },
  midsnow: { name: '함박눈', feel: '추움', icon: '❄', snow: 1.0, wind: new THREE.Vector2(0.8, 0.5), cover: 0.72, gust: 0.4, fog: [70, 240],
    mods: { regen: 0.7, run: 1.3, atk: 0.9, def: 1.2, ember: 1.0 }, note: '중산간의 눈 · 숨 회복 느림 · 손이 곱아 공격 약해짐 · 몸국을 먹으면 추위를 잊는다' },
  blizzard: { name: '눈보라', feel: '몹시 추움', icon: '❄', snow: 1.15, wind: new THREE.Vector2(3.0, 1.0), cover: 0.8, gust: 1.2, fog: [58, 210],
    mods: { regen: 0.55, run: 1.5, atk: 0.85, def: 1.3, ember: 0.9 }, note: '한라산 높은 곳 · 앞이 잘 안 보인다 · 숨이 아주 빨리 찬다 · 몸국과 따뜻한 음식을 챙기자' },
  humid: { name: '곶자왈 안개', feel: '눅눅함', icon: '🌫', snow: 0, rain: 0, mist: 1, wind: new THREE.Vector2(0.2, 0.1), cover: 0.05, gust: 0.1, fog: [30, 130],
    mods: { regen: 1.0, run: 1.1, atk: 1.0, def: 1.0, ember: 0.7 }, note: '겨울에도 따뜻하고 습한 숲 · 이끼와 고사리 · 불씨가 눅눅해 약해진다' },
  mild: { name: '포근한 남쪽 볕', feel: '따뜻함', icon: '☀', snow: 0, wind: new THREE.Vector2(0.4, -0.2), cover: 0, gust: 0.2, fog: [110, 360],
    mods: { regen: 1.15, run: 0.95, atk: 1.05, def: 1.0, ember: 1.1 }, note: '한라산이 북풍을 막아 주는 남쪽 · 겨울에도 동백이 핀다 · 숨 회복 빠름' },
  rain: { name: '겨울비', feel: '축축함', icon: '🌧', snow: 0, rain: 0.8, wind: new THREE.Vector2(0.6, 0.9), cover: 0, gust: 0.4, fog: [60, 220],
    mods: { regen: 0.95, run: 1.05, atk: 1.0, def: 1.0, ember: 0.6 }, note: '남쪽 바다의 겨울비 · 불씨가 비에 쉽게 꺼진다' },
  storm: { name: '비바람', feel: '거셈', icon: '⛈', snow: 0, rain: 1.4, wind: new THREE.Vector2(-3.6, 2.2), cover: 0, gust: 1.8, fog: [50, 190],
    mods: { regen: 0.85, run: 1.25, atk: 0.95, def: 1.05, ember: 0.5 }, note: '동쪽 끝 바다의 비바람 · 달리면 숨이 빨리 참 · 불씨가 거의 날아가지 않는다' },
  sea: { name: '맑음', feel: '잔잔함', icon: '☀', snow: 0, wind: new THREE.Vector2(0.3, 0.2), cover: 0.15, gust: 0.1,
    mods: { regen: 1, run: 1, atk: 1, def: 1, ember: 1 }, note: '' },
  // 숨결 마흔 줌이 모두 돌아온 섬: 검은 기운이 걷히고 하늘이 내내 맑다 (눈은 땅에 조금만 남는다)
  clear: { name: '맑음', feel: '포근함', icon: '☀', snow: 0, rain: 0, mist: 0, wind: new THREE.Vector2(0.5, 0.3), cover: 0.22, gust: 0.15, fog: [150, 440],
    mods: { regen: 1.15, run: 0.95, atk: 1.0, def: 1.0, ember: 1.1 }, note: '검은 기운이 모두 걷힌 섬 · 잡귀가 나오지 않는다 · 숨 회복 빠름' },
  // 이세계: 시공 너머, 검은 숨이 태어난 곳. 바람도 눈도 없다
  rift: { name: '시공의 틈', feel: '낯섦', icon: '✦', snow: 0, rain: 0, mist: 0, wind: new THREE.Vector2(0.1, 0.05), cover: 0, gust: 0, fog: [60, 220],
    mods: { regen: 1.0, run: 1.0, atk: 1.0, def: 1.0, ember: 1.0 }, note: '바람도 눈도 없는 곳 · 시간이 멈춘 듯 고요하다' },
};

// Snow settling on every upward-facing surface (voxels and ground), patchy so it reads as real cover.
export const snowUniforms = { uSnow: { value: 0 } };
export function applySnow(mat, kind = 'vox') {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    sh.uniforms.uSnow = snowUniforms.uSnow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowN; varying vec3 vSnowP;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 snowM = modelMatrix;
        #ifdef USE_INSTANCING
          snowM = modelMatrix * instanceMatrix;
        #endif
        vSnowN = normalize(mat3(snowM) * objectNormal);
        vSnowP = (snowM * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow; varying vec3 vSnowN; varying vec3 vSnowP;\nfloat snowHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat snowNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(snowHash(i), snowHash(i+vec2(1,0)), f.x), mix(snowHash(i+vec2(0,1)), snowHash(i+vec2(1,1)), f.x), f.y); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float up = smoothstep(${kind === 'ground' ? '0.6, 0.95' : '0.55, 0.9'}, vSnowN.y);
          float patches = snowNoise(vSnowP.xz * ${kind === 'ground' ? '0.55' : '1.3'}) * 0.65 + snowNoise(vSnowP.xz * 6.0) * 0.35;
          float px = snowHash(floor(vSnowP.xz * 16.0)); // pixel-sized speckle so it stays crisp like the rest
          float cover = up * smoothstep(1.0 - uSnow, 1.0 - uSnow + 0.12, patches * 0.85 + px * 0.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98) * (0.94 + px * 0.06), cover);
        }`);
  };
  mat.customProgramCacheKey = () => `snow-${kind}`;
  mat.needsUpdate = true;
  return mat;
}

function flakeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
  const t = new THREE.CanvasTexture(c); return t;
}

function streakTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 32;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 32);
  gr.addColorStop(0, 'rgba(200,220,240,0)'); gr.addColorStop(1, 'rgba(220,235,255,.9)');
  g.fillStyle = gr; g.fillRect(1, 0, 2, 32);
  return new THREE.CanvasTexture(c);
}
function mistTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(235,245,240,.55)'); gr.addColorStop(1, 'rgba(235,245,240,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// one weather that can change as you travel: snow, rain and mist each fade toward the region's amount
export function createWeather(scene, kind) {
  const P0 = WEATHER[kind] ?? WEATHER.village;
  const W = { ...P0, wind: P0.wind.clone(), mods: { ...P0.mods }, kind };
  snowUniforms.uSnow.value = W.cover;
  const box = new THREE.Vector3(34, 14, 26);
  function layer(n, mat, fall) {
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * box.x; pos[i * 3 + 1] = Math.random() * box.y; pos[i * 3 + 2] = (Math.random() - 0.5) * box.z; seed[i] = Math.random(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setDrawRange(0, 0);
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    return { n, pos, seed, geo, pts, fall, amt: 0 };
  }
  const snowL = layer(3900, new THREE.PointsMaterial({ map: flakeTexture(), size: 0.11, transparent: true, depthWrite: false, opacity: 0.95, color: 0xfffaf2 }), (s) => 0.7 + s * 0.6);
  const rainL = layer(3600, new THREE.PointsMaterial({ map: streakTexture(), size: 0.42, transparent: true, depthWrite: false, opacity: 0.6, color: 0xcfe0f0 }), (s) => 11 + s * 5);
  const mistL = layer(220, new THREE.PointsMaterial({ map: mistTexture(), size: 3.4, transparent: true, depthWrite: false, opacity: 0.35, color: 0xe8f2ec }), (s) => 0.05 + s * 0.05);
  const want = { snow: P0.snow ?? 0, rain: P0.rain ?? 0, mist: P0.mist ?? 0 };
  snowL.amt = want.snow; rainL.amt = want.rain; mistL.amt = want.mist;
  // switch to another climate (fades in over a few seconds)
  function set(k) {
    const P = WEATHER[k]; if (!P || W.kind === k) return false;
    W.kind = k; for (const key of ['name', 'feel', 'icon', 'note', 'gust', 'fog']) W[key] = P[key];
    W.wind.copy(P.wind); Object.assign(W.mods, P.mods); W.coverTo = P.cover;
    want.snow = P.snow ?? 0; want.rain = P.rain ?? 0; want.mist = P.mist ?? 0;
    return true;
  }
  let gustT = 0, gust = 0, flash = 0;
  function step(L, dt, t, center, g) {
    const n = Math.round(L.n * Math.min(1, L.amt / 1.5)); L.geo.setDrawRange(0, n); if (!n) return;
    const { pos, seed } = L;
    for (let i = 0; i < n; i++) {
      const k = i * 3, s = seed[i];
      pos[k + 1] -= L.fall(s) * dt;
      pos[k] += (W.wind.x * g * (L === rainL ? 1.4 : 1) + Math.sin(t * 1.3 + s * 20) * 0.25) * dt;
      pos[k + 2] += (W.wind.y * g + Math.cos(t * 1.1 + s * 17) * 0.2) * dt;
      const x = pos[k] - center.x, z = pos[k + 2] - center.z;
      if (pos[k + 1] < center.y - 1) pos[k + 1] += box.y; else if (pos[k + 1] > center.y + box.y) pos[k + 1] -= box.y;
      if (x > box.x / 2) pos[k] -= box.x; else if (x < -box.x / 2) pos[k] += box.x;
      if (z > box.z / 2) pos[k + 2] -= box.z; else if (z < -box.z / 2) pos[k + 2] += box.z;
    }
    L.geo.attributes.position.needsUpdate = true;
  }
  function update(dt, t, center) {
    gustT -= dt; if (gustT <= 0) { gustT = 2 + Math.random() * 4; gust = Math.random() * W.gust; }
    const g = 1 + gust * (0.5 + 0.5 * Math.sin(t * 1.7));
    const f = Math.min(1, dt * 0.5);
    snowL.amt += (want.snow - snowL.amt) * f; rainL.amt += (want.rain - rainL.amt) * f; mistL.amt += (want.mist - mistL.amt) * f;
    if (W.coverTo != null) snowUniforms.uSnow.value += (W.coverTo - snowUniforms.uSnow.value) * Math.min(1, dt * 0.15);
    for (const L of [snowL, rainL, mistL]) step(L, dt, t, center, g);
    mistL.pts.material.opacity = 0.35 * Math.min(1, mistL.amt);
    // lightning far off in a storm
    flash = Math.max(0, flash - dt * 3);
    if (W.kind === 'storm' && Math.random() < dt * 0.06) flash = 1;
  }
  return { update, W, set, flash: () => flash, hide: (on) => { for (const L of [snowL, rainL, mistL]) L.pts.visible = !on; } };
}
