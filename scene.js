import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

/* Dotted 3D wave field — a grid of dots displaced in a vertex shader.
   Floor + ceiling, ripples follow the cursor, camera drifts with scroll. */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 760px)').matches;

// Palette from the site's CSS variables
const ACCENT = new THREE.Color(0x8B8FE0), GREEN = new THREE.Color(0x5FD095), AMBER = new THREE.Color(0xE8A33D);

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
const pixelRatio = Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 10);

/* ---- dot grid geometry ---- */
const COLS = isMobile ? 80 : 150;
const ROWS = isMobile ? 50 : 100;
const SIZE_X = 48, SIZE_Z = 42;
const positions = new Float32Array(COLS * ROWS * 3);
let k = 0;
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    positions[k++] = (i / (COLS - 1) - 0.5) * SIZE_X;
    positions[k++] = 0;
    positions[k++] = 7 - (j / (ROWS - 1)) * SIZE_Z;
  }
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

/* ---- shaders ---- */
const VERT = `
uniform float uTime;
uniform vec2  uMouse;
uniform float uAmp;
uniform float uPx;
varying float vH;
varying float vFade;
void main() {
  vec3 p = position;
  float w = sin(p.x * 0.35 + uTime * 0.8) * 0.6
          + cos(p.z * 0.30 + uTime * 0.6) * 0.6
          + sin((p.x + p.z) * 0.2 + uTime * 0.4) * 0.5;
  float d = distance(p.xz, uMouse);
  float ripple = exp(-d * d * 0.06) * sin(d * 2.2 - uTime * 4.0) * 1.1;
  p.y += w * uAmp + ripple;
  vH = p.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.1);
  gl_PointSize = max(uPx * 30.0 / depth, 1.2);
  vFade = clamp(1.0 - (depth - 8.0) / 34.0, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
uniform vec3  uColor;
uniform float uAlpha;
varying float vH;
varying float vFade;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.1, d);
  float h = smoothstep(-1.2, 1.8, vH);
  vec3 col = mix(uColor * 0.65, vec3(1.0), h * 0.35);
  gl_FragColor = vec4(col, a * vFade * (0.35 + 0.65 * h) * uAlpha);
}`;

function makeLayer(y, flip, alpha) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(999, 999) },
      uAmp: { value: 1 },
      uPx: { value: pixelRatio },
      uColor: { value: ACCENT.clone() },
      uAlpha: { value: alpha },
    },
  });
  const pts = new THREE.Points(geometry, mat);
  pts.position.y = y;
  if (flip) pts.scale.y = -1;
  pts.frustumCulled = false;
  scene.add(pts);
  return mat;
}
const floor = makeLayer(-3, false, 1.0);
const ceiling = makeLayer(9, true, 0.45);
const layers = [floor, ceiling];

/* ---- interaction ---- */
const ndc = new THREE.Vector2(0, 0);
const target = new THREE.Vector3();
const mouseSmooth = new THREE.Vector2(999, 999);
const mouseTarget = new THREE.Vector2(999, 999);
const raycaster = new THREE.Raycaster();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 3); // y = -3
let pointerSeen = false;
let camLook = { x: 0, y: -1 };

window.addEventListener('pointermove', (e) => {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  pointerSeen = true;
}, { passive: true });

let scrollP = 0;
const readScroll = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  scrollP = max > 0 ? window.scrollY / max : 0;
};
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

const tmp = new THREE.Color();
const clock = new THREE.Clock();
let time = 0;

function tick() {
  requestAnimationFrame(tick);
  if (!visible) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  time += dt * (reduceMotion ? 0.15 : 1);

  // cursor -> point on the floor plane, smoothed, drives the ripple
  if (pointerSeen) {
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(floorPlane, target)) mouseTarget.set(target.x, target.z);
    if (mouseSmooth.x > 900) mouseSmooth.copy(mouseTarget);
    mouseSmooth.lerp(mouseTarget, 0.12);
  }

  // colour drifts down the page: indigo -> green -> amber
  if (scrollP < 0.5) tmp.copy(ACCENT).lerp(GREEN, scrollP * 2);
  else tmp.copy(GREEN).lerp(AMBER, (scrollP - 0.5) * 2);

  layers.forEach((m) => {
    m.uniforms.uTime.value = time;
    m.uniforms.uMouse.value.copy(mouseSmooth);
    m.uniforms.uAmp.value = 1 + scrollP * 0.9;
    m.uniforms.uColor.value.copy(tmp);
  });

  // camera glides through the field as you scroll, with a little mouse parallax
  const px = pointerSeen ? ndc.x : 0, py = pointerSeen ? ndc.y : 0;
  camera.position.x += (Math.sin(scrollP * Math.PI * 2) * 3 + px * 0.8 - camera.position.x) * 0.04;
  camera.position.y += (3 - scrollP * 1.5 + py * 0.4 - camera.position.y) * 0.04;
  camera.position.z = 10 - scrollP * 3;
  camLook.x += (px * 1.2 - camLook.x) * 0.04;
  camLook.y += (-1 + py * 0.4 - camLook.y) * 0.04;
  camera.lookAt(camLook.x, camLook.y, 0);

  renderer.render(scene, camera);
}
tick();
