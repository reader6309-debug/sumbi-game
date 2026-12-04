// Small portraits for the 도감: the real voxel models, rendered once off-screen and cached as images.
import * as THREE from 'three';

const N = 96;
let rt = null, scene = null, cam = null;
const cache = new Map();

function setup() {
  rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType });
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6a5a7a, 1.6));
  const sun = new THREE.DirectionalLight(0xffd8a8, 2.4); sun.position.set(2, 4, 3); scene.add(sun);
  cam = new THREE.PerspectiveCamera(26, 1, 0.05, 50);
}

// obj: a THREE.Object3D (not added anywhere). Fits it to the frame, renders, returns a data URL.
export function thumb(renderer, key, make, { yaw = -0.5, pitch = 0.18, pad = 1.15 } = {}) {
  if (cache.has(key)) return cache.get(key);
  if (!rt) setup();
  const obj = make();
  obj.rotation.y = yaw;
  scene.add(obj); obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const r = Math.max(sz.x, sz.y, sz.z) * 0.5 * pad;
  const d = r / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  cam.position.set(c.x, c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch)); cam.lookAt(c);
  const prevT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevS = renderer.shadowMap.enabled;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(scene, cam);
  const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
  renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA); renderer.shadowMap.enabled = prevS;
  scene.remove(obj);
  obj.traverse((o) => { if (o.isMesh) o.geometry?.dispose(); });
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // flip + linear → sRGB
    const s = ((N - 1 - y) * N + x) * 4, t = (y * N + x) * 4;
    for (let k = 0; k < 3; k++) img.data[t + k] = Math.round(255 * Math.pow(px[s + k] / 255, 1 / 2.2));
    img.data[t + 3] = px[s + 3];
  }
  g.putImageData(img, 0, 0);
  const url = cv.toDataURL(); cache.set(key, url); return url;
}

// hand-drawn pixel badges for things without a model (bats, the snake, places)
const P = (w, draw) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); draw(g, (x, y, col, ww = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }); return c.toDataURL(); };
export const BADGES = {
  bat: () => P(24, (g, px) => { const k = '#241c2e'; px(10, 9, k, 4, 5); px(10, 8, k); px(13, 8, k); for (let i = 0; i < 7; i++) { px(9 - i, 9 + (i % 2), k, 1, 3 - (i > 4)); px(14 + i, 9 + (i % 2), k, 1, 3 - (i > 4)); } px(11, 10, '#ff6a8a'); px(12, 10, '#ff6a8a'); }),
  snake: () => P(24, (g, px) => { const gold = ['#e0b040', '#b88a28', '#f4d070']; const pts = [[4, 18], [6, 16], [8, 15], [10, 16], [12, 17], [14, 16], [15, 14], [15, 12], [14, 10], [13, 8], [14, 6], [16, 5]]; pts.forEach(([x, y], i) => px(x - 1, y - 1, gold[i % 3], 3, 3)); px(15, 3, '#2a2230', 5, 4); px(16, 4, '#ff6a8a'); px(18, 4, '#ff6a8a'); px(20, 6, '#d8303a', 2, 1); }),
  bird: () => P(24, (g, px) => { const k = '#1e1628'; px(9, 9, k, 6, 5); px(14, 8, k, 3, 3); px(17, 9, '#e0a030', 2, 1); px(15, 8, '#ff3a5a'); for (let i = 0; i < 8; i++) { px(8 - i, 9 - (i >> 1), k, 1, 2); px(15 + (i >> 2), 13 + (i >> 1), k); } px(4, 12, '#5a2a8a', 3, 1); }),
  giant: () => P(24, (g, px) => { const s = ['#5a5e68', '#6e7380', '#3e424a']; px(8, 5, s[1], 8, 6); px(6, 11, s[0], 12, 7); px(7, 18, s[2], 4, 5); px(13, 18, s[2], 4, 5); px(3, 11, s[0], 3, 9); px(18, 11, s[0], 3, 9); px(10, 7, '#ffb040', 1, 1); px(13, 7, '#ffb040', 1, 1); px(11, 12, '#ff8a30', 1, 5); }),
  whirl: () => P(24, (g, px) => { for (let i = 0; i < 8; i++) { const w = 3 + i * 1.6; px(Math.round(12 - w / 2 + Math.sin(i) * 1.5), 4 + i * 2, i % 2 ? '#3a2a50' : '#1a1426', Math.round(w), 2); } px(11, 11, '#c88af0', 2, 2); }),
  root: () => P(24, (g, px) => { const k = '#140e1c'; px(9, 3, k, 6, 5); px(6, 8, k, 12, 13); px(8, 4, '#0e0a14', 8, 1); px(10, 5, '#ff3a5a'); px(13, 5, '#ff3a5a'); px(2, 12, k, 4, 3); px(18, 12, k, 4, 3); px(9, 12, '#6a3aa8', 1, 1); px(14, 16, '#6a3aa8', 1, 1); }),
  places: (id) => P(24, (g, px) => {
    const sky = { village: '#9ac8e8', oreum: '#c8d8e8', cave: '#2a2430', cliff: '#7ab0d8', yeongsil: '#dce6f0', wind: '#b8d0e8', final: '#2a2838', haesin: '#7ab0d8', bonhyang: '#d8e4ec', deungbul: '#3a3448', ilwe: '#e8d8c8', lookout: '#b8d0f0', memorial: '#5a5868' }[id] ?? '#cccccc';
    px(0, 0, sky, 24, 24);
    if (id === 'village') { px(0, 16, '#3a7ab0', 24, 8); px(4, 10, '#c8a060', 8, 6); px(3, 8, '#8a6a3a', 10, 3); px(14, 11, '#3a3a40', 6, 5); px(13, 9, '#c8a060', 8, 3); }
    else if (id === 'oreum') { for (let x = 0; x < 24; x++) { const h = 8 + Math.round(6 * Math.abs(Math.sin(x / 5))); px(x, 24 - h, '#f4f4f0', 1, h); px(x, 24 - h + 2, '#a8b890', 1, h - 2); } }
    else if (id === 'cave') { px(0, 0, '#141018', 24, 24); px(6, 6, '#3a2e2a', 12, 14); px(9, 9, '#ff9a4a', 6, 8); px(10, 11, '#ffd08a', 4, 4); }
    else if (id === 'cliff') { px(0, 14, '#3a7ab0', 24, 10); px(2, 8, '#c8a060', 14, 7); px(14, 10, '#c8a060', 6, 4); px(17, 8, '#5a5654', 3, 3); }
    else if (id === 'yeongsil') { px(0, 16, '#f4f4f0', 24, 8); for (const x of [3, 8, 13, 18]) px(x, 6 + (x % 3), '#55585f', 3, 11); }
    else if (id === 'wind') { px(0, 15, '#a8b890', 24, 9); for (let i = 0; i < 4; i++) px(4 + i * 4, 6 + i, '#ffffff', 10 - i * 2, 1); px(18, 9, '#6a6a6a', 3, 7); }
    else if (id === 'final') { px(0, 15, '#2a3a5a', 24, 9); px(5, 9, '#1a1424', 14, 7); px(8, 6, '#1a1424', 8, 4); px(11, 7, '#9a4ad8', 2, 2); }
    else if (id === 'memorial') { px(0, 16, '#e8e8ec', 24, 8); px(9, 11, '#5a5654', 6, 6); px(10, 8, '#6a6664', 4, 3); for (const [x, y] of [[3, 15], [20, 15], [6, 18], [17, 18]]) px(x, y, '#c8283a', 2, 2); }
    else if (id === 'lookout') { px(0, 14, '#f4f4f0', 24, 10); px(8, 8, '#f4f4f0', 8, 6); px(11, 5, '#d8303a', 1, 4); px(12, 5, '#f4d040', 3, 2); }
    else { // a 당: sacred tree + stone altar
      px(0, 18, '#e8e8ec', 24, 6); px(10, 8, '#6a4a2e', 3, 11); px(5, 3, '#4a6a3a', 13, 7); px(4, 5, '#5a7a4a', 15, 3);
      const col = { haesin: '#3a7ad8', bonhyang: '#d8303a', deungbul: '#ffb04a', ilwe: '#f4d040' }[id];
      px(7, 10, col, 2, 4); px(15, 10, col, 2, 4); px(8, 18, '#5a5654', 8, 3);
    }
  }),
};
