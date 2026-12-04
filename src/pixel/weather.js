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
  sea: { name: '맑음', feel: '잔잔함', icon: '☀', snow: 0, wind: new THREE.Vector2(0.3, 0.2), cover: 0.15, gust: 0.1,
    mods: { regen: 1, run: 1, atk: 1, def: 1, ember: 1 }, note: '' },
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

export function createWeather(scene, kind) {
  const W = WEATHER[kind] ?? WEATHER.village;
  snowUniforms.uSnow.value = W.cover;
  const N = Math.round(2600 * W.snow);
  const box = new THREE.Vector3(34, 14, 26);
  const pos = new Float32Array(Math.max(1, N) * 3), seed = new Float32Array(Math.max(1, N));
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * box.x; pos[i * 3 + 1] = Math.random() * box.y; pos[i * 3 + 2] = (Math.random() - 0.5) * box.z; seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: flakeTexture(), size: 0.11, transparent: true, depthWrite: false, opacity: 0.95, color: 0xfffaf2 });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  if (N > 0) scene.add(pts);
  let gustT = 0, gust = 0;
  function update(dt, t, center) {
    if (!N) return;
    gustT -= dt; if (gustT <= 0) { gustT = 2 + Math.random() * 4; gust = Math.random() * W.gust; }
    const g = 1 + gust * (0.5 + 0.5 * Math.sin(t * 1.7));
    for (let i = 0; i < N; i++) {
      const k = i * 3, s = seed[i];
      pos[k + 1] -= (0.7 + s * 0.6) * dt;
      pos[k] += (W.wind.x * g + Math.sin(t * 1.3 + s * 20) * 0.25) * dt;
      pos[k + 2] += (W.wind.y * g + Math.cos(t * 1.1 + s * 17) * 0.2) * dt;
      // keep the flakes in a box that travels with the camera target
      let x = pos[k] - center.x, z = pos[k + 2] - center.z;
      if (pos[k + 1] < 0) { pos[k + 1] += box.y; }
      if (x > box.x / 2) pos[k] -= box.x; else if (x < -box.x / 2) pos[k] += box.x;
      if (z > box.z / 2) pos[k + 2] -= box.z; else if (z < -box.z / 2) pos[k + 2] += box.z;
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { update, W };
}
