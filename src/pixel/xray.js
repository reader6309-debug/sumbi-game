// 가림 투시: 나무 · 바위 · 집 · 돌담이 카메라와 캐릭터 사이를 가리면, 그 부분만 성글게 비쳐 캐릭터가 늘 보인다.
// (화면 문 무늬로 픽셀을 걸러 내는 방식이라 픽셀 아트 느낌을 해치지 않는다)
import * as THREE from 'three';

export const xrayUniforms = { uXP: { value: new THREE.Vector3(0, -999, 0) }, uXC: { value: new THREE.Vector3() }, uXR: { value: 1.7 } };
export function applyXray(mat) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    Object.assign(sh.uniforms, xrayUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vXW;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 xw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            xw = instanceMatrix * xw;
          #endif
          vXW = (modelMatrix * xw).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vXW; uniform vec3 uXP; uniform vec3 uXC; uniform float uXR;')
      .replace('void main() {', `void main() {
        {
          vec3 seg = uXP - uXC; float L = length(seg); vec3 dir = seg / L;
          float t = dot(vXW - uXC, dir);
          if (t > 0.0 && t < L - 0.9) {
            float d = length(vXW - (uXC + dir * t));
            float r = uXR * (0.55 + 0.45 * t / L);
            if (d < r) {
              vec2 q = floor(gl_FragCoord.xy * 0.5);
              float k = mod(q.x + q.y, 2.0);
              if (d < r * 0.65 || k > 0.5) discard;
            }
          }
        }`);
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}-xray`;
  mat.needsUpdate = true;
  return mat;
}
