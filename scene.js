import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 760px)').matches;

// Palette taken from the site's CSS variables
const ACCENT = 0x8B8FE0, AMBER = 0xE8A33D, GREEN = 0x5FD095, BG = 0x0B0E14;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(BG, 0.04);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 9);

/* lights */
scene.add(new THREE.AmbientLight(0x404868, 1.3));
const key = new THREE.PointLight(ACCENT, 80, 30); key.position.set(5, 4, 5); scene.add(key);
const fill = new THREE.PointLight(GREEN, 40, 30); fill.position.set(-6, -3, 4); scene.add(fill);
const rim = new THREE.PointLight(AMBER, 45, 30); rim.position.set(0, 6, -4); scene.add(rim);

/* hero object: glossy torus knot + wireframe shell + glowing core */
const hero = new THREE.Group();
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.6, 0.46, isMobile ? 140 : 280, isMobile ? 18 : 36, 2, 3),
  new THREE.MeshPhysicalMaterial({
    color: 0x151a2b, metalness: 0.9, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1,
    emissive: 0x1b1f45, emissiveIntensity: 0.7,
  })
);
const wire = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.6, 0.5, 120, 16, 2, 3),
  new THREE.MeshBasicMaterial({ color: ACCENT, wireframe: true, transparent: true, opacity: 0.25 })
);
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.55, 1),
  new THREE.MeshBasicMaterial({ color: GREEN, wireframe: true })
);
hero.add(knot, wire, core);
scene.add(hero);

/* orbiting shapes */
const floaters = [];
const geos = [
  new THREE.OctahedronGeometry(0.26),
  new THREE.TetrahedronGeometry(0.3),
  new THREE.BoxGeometry(0.36, 0.36, 0.36),
  new THREE.TorusGeometry(0.24, 0.07, 12, 28),
];
const palette = [ACCENT, GREEN, AMBER];
const count = isMobile ? 8 : 16;
for (let i = 0; i < count; i++) {
  const c = palette[i % 3];
  const m = new THREE.Mesh(geos[i % geos.length], new THREE.MeshStandardMaterial({
    color: c, metalness: 0.6, roughness: 0.3, emissive: c, emissiveIntensity: 0.3,
  }));
  m.userData = {
    radius: 3.8 + Math.random() * 3.4, angle: Math.random() * Math.PI * 2,
    speed: 0.1 + Math.random() * 0.25, y: (Math.random() - 0.5) * 6, spin: Math.random() * 0.02 + 0.005,
  };
  floaters.push(m); scene.add(m);
}

/* particle field */
const pCount = isMobile ? 600 : 1600;
const pos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 40;
  pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
  pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 5;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const stars = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0xa9aee8, size: 0.045, transparent: true, opacity: 0.75, sizeAttenuation: true,
}));
scene.add(stars);

/* interaction */
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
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

const colA = new THREE.Color(ACCENT), colB = new THREE.Color(GREEN), colC = new THREE.Color(AMBER);
const tmp = new THREE.Color();
const clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  if (!visible) return;
  const t = clock.getElapsedTime();
  const sp = reduceMotion ? 0.1 : 1;

  mouse.x += (mouse.tx - mouse.x) * 0.05;
  mouse.y += (mouse.ty - mouse.y) * 0.05;

  // hero object sits to the right of the text, then drifts side to side as you scroll
  const targetX = isMobile ? 0 : 2.9 * Math.cos(scrollP * Math.PI * 3);
  const targetY = isMobile ? 2.5 - scrollP * 3 : -scrollP * 1.2;
  hero.position.x += (targetX - hero.position.x) * 0.05;
  hero.position.y += (targetY + Math.sin(t * 0.8) * 0.15 - hero.position.y) * 0.05;
  hero.scale.setScalar(isMobile ? 0.6 : 1 - scrollP * 0.2);
  hero.rotation.x = t * 0.18 * sp + mouse.y * 0.5 + scrollP * 4;
  hero.rotation.y = t * 0.25 * sp + mouse.x * 0.6 + scrollP * 6;
  core.rotation.x = -t * 0.9 * sp;
  core.rotation.y = t * 0.7 * sp;
  core.scale.setScalar(1 + Math.sin(t * 2) * 0.08);

  // accent colour shifts as you move down the page: indigo -> green -> amber
  if (scrollP < 0.5) tmp.copy(colA).lerp(colB, scrollP * 2);
  else tmp.copy(colB).lerp(colC, (scrollP - 0.5) * 2);
  wire.material.color.copy(tmp);
  key.color.copy(tmp);

  floaters.forEach((m) => {
    const d = m.userData;
    d.angle += d.speed * 0.01 * sp;
    m.position.set(
      Math.cos(d.angle) * d.radius + hero.position.x * 0.4,
      d.y + Math.sin(t + d.radius) * 0.3,
      Math.sin(d.angle) * d.radius - 2
    );
    m.rotation.x += d.spin * sp;
    m.rotation.y += d.spin * 1.3 * sp;
  });

  stars.rotation.y = t * 0.012 * sp + mouse.x * 0.04;
  stars.rotation.x = mouse.y * 0.03 + scrollP * 0.6;

  camera.position.x += (mouse.x * 0.8 - camera.position.x) * 0.04;
  camera.position.y += (-mouse.y * 0.5 - camera.position.y) * 0.04;
  camera.position.z = 9 - scrollP * 2.5;
  camera.lookAt(0, 0, 0);

  key.position.x = Math.cos(t * 0.6) * 6;
  fill.position.y = Math.sin(t * 0.5) * 5;

  renderer.render(scene, camera);
}
tick();
