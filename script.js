import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = window.matchMedia("(max-width: 760px)").matches;

/* ---------- 3D SCENE ---------- */
const canvas = document.getElementById("bg");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true });
} catch (e) {
  console.warn("WebGL not available, skipping 3D background.", e);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07070d, 0.045);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9);

  // Lights
  scene.add(new THREE.AmbientLight(0x404060, 1.2));
  const l1 = new THREE.PointLight(0x5eead4, 60, 30); l1.position.set(5, 4, 5); scene.add(l1);
  const l2 = new THREE.PointLight(0x8b5cf6, 70, 30); l2.position.set(-6, -3, 4); scene.add(l2);
  const l3 = new THREE.PointLight(0xf472b6, 40, 30); l3.position.set(0, 6, -4); scene.add(l3);

  // Hero object: glossy torus knot + wireframe shell + glowing core
  const hero = new THREE.Group();
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.6, 0.46, isMobile ? 140 : 280, isMobile ? 18 : 36, 2, 3),
    new THREE.MeshPhysicalMaterial({
      color: 0x14142a, metalness: 0.9, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1,
      emissive: 0x1a1040, emissiveIntensity: 0.6,
    })
  );
  const wire = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.6, 0.5, 120, 16, 2, 3),
    new THREE.MeshBasicMaterial({ color: 0x5eead4, wireframe: true, transparent: true, opacity: 0.22 })
  );
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, wireframe: true })
  );
  hero.add(knot, wire, core);
  scene.add(hero);

  // Orbiting floating shapes
  const floaters = [];
  const geos = [
    new THREE.OctahedronGeometry(0.28),
    new THREE.TetrahedronGeometry(0.3),
    new THREE.BoxGeometry(0.38, 0.38, 0.38),
    new THREE.TorusGeometry(0.25, 0.07, 12, 28),
  ];
  const colors = [0x5eead4, 0x8b5cf6, 0xf472b6];
  const floaterCount = isMobile ? 8 : 16;
  for (let i = 0; i < floaterCount; i++) {
    const m = new THREE.Mesh(
      geos[i % geos.length],
      new THREE.MeshStandardMaterial({
        color: colors[i % 3], metalness: 0.6, roughness: 0.25,
        emissive: colors[i % 3], emissiveIntensity: 0.35,
      })
    );
    const radius = 3.6 + Math.random() * 3.2;
    const angle = Math.random() * Math.PI * 2;
    m.userData = { radius, angle, speed: 0.1 + Math.random() * 0.25, y: (Math.random() - 0.5) * 6, spin: Math.random() * 0.02 + 0.005 };
    floaters.push(m);
    scene.add(m);
  }

  // Particle field
  const pCount = isMobile ? 700 : 1800;
  const pos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 40;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 5;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xaab4ff, size: 0.045, transparent: true, opacity: 0.8, sizeAttenuation: true })
  );
  scene.add(stars);

  // Interaction state
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });
  let scrollP = 0;
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? window.scrollY / max : 0;
    document.getElementById("progress").style.width = scrollP * 100 + "%";
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  let visible = true;
  document.addEventListener("visibilitychange", () => (visible = !document.hidden));

  function tick() {
    requestAnimationFrame(tick);
    if (!visible) return;
    const t = clock.getElapsedTime();
    const speed = reduceMotion ? 0.1 : 1;

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    // Hero object glides across the screen as you scroll
    const side = isMobile ? 0 : Math.sin(scrollP * Math.PI * 2) * 3.2 + 2.4 * (1 - scrollP);
    const targetY = isMobile ? 2.4 - scrollP * 4 : -scrollP * 1.5;
    hero.position.x += (side - hero.position.x) * 0.05;
    hero.position.y += (targetY + Math.sin(t * 0.8) * 0.15 - hero.position.y) * 0.05;
    const s = isMobile ? 0.65 : 1 - scrollP * 0.25;
    hero.scale.setScalar(s);
    hero.rotation.x = t * 0.18 * speed + mouse.y * 0.5 + scrollP * 4;
    hero.rotation.y = t * 0.25 * speed + mouse.x * 0.6 + scrollP * 6;
    core.rotation.x = -t * 0.9 * speed;
    core.rotation.y = t * 0.7 * speed;
    core.scale.setScalar(1 + Math.sin(t * 2) * 0.08);

    floaters.forEach((m) => {
      const d = m.userData;
      d.angle += d.speed * 0.01 * speed;
      m.position.set(
        Math.cos(d.angle) * d.radius + hero.position.x * 0.4,
        d.y + Math.sin(t + d.radius) * 0.3,
        Math.sin(d.angle) * d.radius - 2
      );
      m.rotation.x += d.spin * speed;
      m.rotation.y += d.spin * 1.3 * speed;
    });

    stars.rotation.y = t * 0.012 * speed + mouse.x * 0.04;
    stars.rotation.x = mouse.y * 0.03 + scrollP * 0.6;

    // Camera parallax + gentle dolly with scroll
    camera.position.x += (mouse.x * 0.8 - camera.position.x) * 0.04;
    camera.position.y += (-mouse.y * 0.5 - camera.position.y) * 0.04;
    camera.position.z = 9 - scrollP * 2.5;
    camera.lookAt(0, 0, 0);

    l1.position.x = Math.cos(t * 0.6) * 6;
    l2.position.y = Math.sin(t * 0.5) * 5;

    renderer.render(scene, camera);
  }
  tick();
}

/* ---------- TYPING EFFECT ---------- */
const roles = ["PHP Developer", "Laravel & MySQL", "WordPress / Elementor Builder", "REST API Engineer"];
const typedEl = document.getElementById("typed");
if (reduceMotion) {
  typedEl.textContent = roles[0];
} else {
  let ri = 0, ci = 0, deleting = false;
  const type = () => {
    const word = roles[ri];
    typedEl.textContent = word.slice(0, ci);
    if (!deleting && ci < word.length) { ci++; setTimeout(type, 85); }
    else if (!deleting) { deleting = true; setTimeout(type, 1400); }
    else if (ci > 0) { ci--; setTimeout(type, 45); }
    else { deleting = false; ri = (ri + 1) % roles.length; setTimeout(type, 300); }
  };
  type();
}

/* ---------- SCROLL REVEAL + COUNTERS ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    e.target.querySelectorAll("[data-count]").forEach(countUp);
    io.unobserve(e.target);
  });
}, { threshold: 0.15 });
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = (i % 3) * 0.08 + "s";
  io.observe(el);
});

function countUp(el) {
  const target = +el.dataset.count, suffix = el.dataset.suffix || "";
  let n = 0;
  const step = () => {
    n += Math.max(1, target / 40);
    if (n >= target) { el.textContent = target + suffix; return; }
    el.textContent = Math.floor(n) + suffix;
    requestAnimationFrame(step);
  };
  step();
}

/* ---------- 3D TILT ON PROJECT CARDS ---------- */
if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
  document.querySelectorAll(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.transform = `rotateY(${(x - 0.5) * 12}deg) rotateX(${(0.5 - y) * 12}deg) translateZ(8px)`;
      card.style.setProperty("--mx", x * 100 + "%");
      card.style.setProperty("--my", y * 100 + "%");
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
