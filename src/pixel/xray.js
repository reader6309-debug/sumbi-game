// 가림 투시: 나무 · 바위 · 억새 · 집이 카메라와 캐릭터 사이에 서면, 그 물건 전체가 반쯤 비쳐 캐릭터가 늘 보인다.
// (구멍을 뚫는 대신 물건 하나를 통째로 성글게 거른다 — 픽셀 아트 느낌을 해치지 않는 화면 문 무늬)
import * as THREE from 'three';

export const xrayUniforms = { uXP: { value: new THREE.Vector3(0, -999, 0) }, uXC: { value: new THREE.Vector3() }, uXR: { value: 1.25 } };
export function applyXray(mat) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    Object.assign(sh.uniforms, xrayUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vXO; varying float vXY;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 xw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            xw = instanceMatrix * xw;
          #endif
          vXY = (modelMatrix * xw).y; }
        { vec4 xo = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            xo = instanceMatrix * xo;
          #endif
          vXO = (modelMatrix * xo).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vXO; varying float vXY; uniform vec3 uXP; uniform vec3 uXC; uniform float uXR;')
      .replace('void main() {', `void main() {
        {
          // is this whole object standing between the camera and the hero? (judged on the ground plane)
          vec2 a = uXC.xz, b = uXP.xz, p = vXO.xz; vec2 ab = b - a; float L = length(ab);
          float t = dot(p - a, ab) / (L * L);
          float d = length(p - (a + ab * clamp(t, 0.0, 1.0)));
          if (t > 0.35 && t < 1.0 - 0.6 / L && d < uXR && vXO.y < uXP.y + 3.0 && vXY > uXP.y - 0.55) { // only the part high enough to hide the hero
            vec2 q = floor(gl_FragCoord.xy * 0.5);
            if (mod(q.x + q.y, 2.0) > 0.5 || mod(q.y, 2.0) > 0.5) discard; // keep a quarter of the pixels
          }
        }`);
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}-xray2`;
  mat.needsUpdate = true;
  return mat;
}
