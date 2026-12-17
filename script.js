/* UI behaviour — plain JS, no dependencies.
   The 3D scene lives in scene.js and is loaded last, so if the CDN or WebGL
   fails the rest of the page still works. */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover)').matches;

document.getElementById('year').textContent = new Date().getFullYear();

/* scroll reveal — with safety fallback so content is never stuck hidden */
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.05, rootMargin: '0px 0px -5% 0px' });
  reveals.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 0.06 + 's'; io.observe(el); });
} else {
  reveals.forEach(el => el.classList.add('in'));
}
setTimeout(() => reveals.forEach(el => el.classList.add('in')), 2500);

/* scroll progress bar + active nav link */
const bar = document.getElementById('progress');
const links = [...document.querySelectorAll('.nav-links a')];
const targets = links.map(a => document.querySelector(a.getAttribute('href')));
function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
  const y = window.scrollY + window.innerHeight * 0.35;
  let active = -1;
  targets.forEach((t, i) => { if (t && t.offsetTop <= y) active = i; });
  links.forEach((a, i) => a.classList.toggle('active', i === active));
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* typewriter: "work" <-> "Pan India" */
const typeEl = document.getElementById('typeWord');
if (typeEl && !reduceMotion) {
  const words = ['work', 'Pan India'];
  let wi = 0;
  const typeSpeed = 90, deleteSpeed = 55, holdTime = 1800;
  const del = (done) => {
    const t = typeEl.textContent;
    if (!t.length) return done();
    typeEl.textContent = t.slice(0, -1);
    setTimeout(() => del(done), deleteSpeed);
  };
  const type = (word, done) => {
    let i = 0;
    (function step() {
      typeEl.textContent = word.slice(0, ++i);
      if (i < word.length) setTimeout(step, typeSpeed); else done();
    })();
  };
  const loop = () => setTimeout(() => del(() => {
    wi = (wi + 1) % words.length;
    type(words[wi], loop);
  }), holdTime);
  loop();
}

/* flip clock demo (live time, flips a unit when its digits change) */
const pad = n => n.toString().padStart(2, '0');
const units = { h: document.getElementById('fh'), m: document.getElementById('fm'), s: document.getElementById('fs') };
function setUnit(el, val) {
  if (el.textContent === val) return;
  el.textContent = val;
  if (reduceMotion) return;
  el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip');
}
function tick() {
  const now = new Date();
  setUnit(units.h, pad(now.getHours()));
  setUnit(units.m, pad(now.getMinutes()));
  setUnit(units.s, pad(now.getSeconds()));
}
tick();
setInterval(tick, 1000);

/* 3D tilt on project cards + photo, cursor glow */
if (canHover && !reduceMotion) {
  document.querySelectorAll('.tilt').forEach(card => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.transform = `rotateY(${(x - 0.5) * 10}deg) rotateX(${(0.5 - y) * 10}deg) translateZ(6px)`;
      card.style.setProperty('--mx', x * 100 + '%');
      card.style.setProperty('--my', y * 100 + '%');
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  const photo = document.getElementById('photo');
  if (photo) {
    photo.addEventListener('pointermove', (e) => {
      const r = photo.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      photo.style.transform = `perspective(600px) rotateY(${(x - 0.5) * 18}deg) rotateX(${(0.5 - y) * 18}deg)`;
    });
    photo.addEventListener('pointerleave', () => { photo.style.transform = ''; });
  }

  const glow = document.getElementById('cursorGlow');
  window.addEventListener('pointermove', (e) => {
    glow.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
  }, { passive: true });
}

/* 3D scene — loaded last and fully optional */
import('./scene.js').catch(err => {
  console.warn('3D scene unavailable, continuing without it:', err);
  document.getElementById('scene')?.remove();
});
