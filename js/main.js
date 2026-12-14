// Aesthetic Edge: page choreography.
// Lenis runs on the GSAP ticker; ScrollTrigger drives the prism stage
// (scene.js `state`) and the dashboard; Swiper handles the case studies.
import { initScene, state } from './scene.js';
import { initDataLayer } from './datalayer.js';

const { gsap, ScrollTrigger, Lenis, Swiper } = window;
gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => window.matchMedia('(max-width: 980px)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

document.querySelector('[data-year]').textContent = new Date().getFullYear();

/* ---------------------------------------------------------------
   1. 3D stage
---------------------------------------------------------------- */
const canvas = $('#stage');
let stageOK = true;
try {
  initScene(canvas, { mobile: mobile(), reduced });
} catch (err) {
  console.warn('WebGL stage unavailable, continuing without it.', err);
  stageOK = false;
  canvas.style.display = 'none';
}
gsap.ticker.add(() => { canvas.style.opacity = state.opacity; });

/* ---------------------------------------------------------------
   2. Smooth scroll (Lenis on the GSAP ticker)
---------------------------------------------------------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}

$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else window.scrollTo({ top: target === 0 ? 0 : target.offsetTop, behavior: 'auto' });
  });
});

/* ---------------------------------------------------------------
   3. Text splitting (React Bits style split / scroll-reveal, vanilla)
---------------------------------------------------------------- */
function splitWords(root, mask) {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span');
          w.className = 'w';
          w.textContent = part;
          if (mask) {
            const m = document.createElement('span');
            m.className = 'wm';
            m.appendChild(w);
            frag.appendChild(m);
          } else frag.appendChild(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') {
        walk(child);
      }
    });
  };
  walk(root);
  return $$('.w', root);
}
$$('.split-lines').forEach((el) => splitWords(el, true));
$$('.scroll-words').forEach((el) => splitWords(el, false));

/* ---------------------------------------------------------------
   4. Number helpers
---------------------------------------------------------------- */
function formatNum(v, el) {
  const dec = +(el.dataset.decimals || 0);
  const n = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US');
  return (el.dataset.prefix || '') + n + (el.dataset.suffix || '');
}
function countUp(el, duration = 1.8) {
  if (el._counted) return;
  el._counted = true;
  const to = parseFloat(el.dataset.to);
  if (reduced) { el.textContent = formatNum(to, el); return; }
  const o = { v: parseFloat(el.dataset.from || 0) };
  gsap.killTweensOf(el._countObj || {});
  el._countObj = o;
  gsap.to(o, { v: to, duration, ease: 'power3.out', onUpdate: () => { el.textContent = formatNum(o.v, el); } });
}
function drawPath(path, duration = 1.6, delay = 0) {
  const len = path.getTotalLength();
  gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: reduced ? 0 : duration, delay, ease: 'power2.inOut' });
}

/* ---------------------------------------------------------------
   5. Preloader + hero intro
---------------------------------------------------------------- */
function intro() {
  const countEl = $('[data-loader-count]');
  const o = { v: 0 };
  const tl = gsap.timeline();
  tl.to(o, {
    v: 100, duration: reduced ? 0.2 : 1.8, ease: 'power2.inOut',
    onUpdate: () => { countEl.textContent = String(Math.round(o.v)).padStart(3, '0'); },
  })
    .to('.loader__bar i', { scaleX: 1, duration: reduced ? 0.2 : 1.8, ease: 'power2.inOut' }, 0)
    .to('.loader', { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '+=0.15')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('.loader').remove();
      lenis?.start();
      ScrollTrigger.refresh();
    })
    // the white beam enters, hits the prism, then the spectrum fans out
    .to(state, { beam: 1, duration: 1.4, ease: 'power2.out' }, '-=0.7')
    .to(state, { rays: 1, duration: 1.6, ease: 'power3.out' }, '-=0.5')
    .to('.hero .split', { y: 0, duration: 1.2, stagger: 0.12, ease: 'expo.out' }, '-=2.3')
    .to('.hero .reveal-up', { opacity: 1, y: 0, duration: 1, stagger: 0.1, ease: 'power3.out' }, '-=1.6')
    .from('.hud__card', { opacity: 0, y: 30, duration: 1, stagger: 0.12, ease: 'power3.out' }, '-=1.2')
    .add(() => drawPath($('.hud__spark path'), 1.6), '-=0.8')
    .from('.nav', { y: -30, opacity: 0, duration: 0.9, ease: 'power3.out' }, '-=1.4');
}
// wait for fonts so the split text measures correctly
(document.fonts?.ready || Promise.resolve()).then(intro);

/* ---------------------------------------------------------------
   6. Live HUD numbers (hero)
---------------------------------------------------------------- */
const live = { sessions: 48210, leads: 127 };
setInterval(() => {
  if (document.hidden) return;
  live.sessions += Math.floor(Math.random() * 18) + 3;
  $('[data-live="sessions"]').textContent = live.sessions.toLocaleString('en-US');
  if (Math.random() > 0.55) { live.leads += 1; $('[data-live="leads"]').textContent = live.leads; }
  $('[data-live="roas"]').textContent = (4.6 + Math.random() * 0.4).toFixed(1) + 'x';
}, 1400);

/* ---------------------------------------------------------------
   7. Stage choreography: the prism travels with the journey
---------------------------------------------------------------- */
const K = () => (mobile()
  ? {
      hero:  { x: 0.3, y: 2.75, scale: 0.75, opacity: 1 },
      noise: { x: 0.6, y: 0.2, scale: 0.75, opacity: 0.3 },
      spec:  { x: 0, y: 2.75, scale: 0.68, opacity: 1 },
      res:   { x: 0, y: 2.75, scale: 0.68, opacity: 0 },
      edge:  { x: -0.4, y: 3.6, scale: 0.6, opacity: 0.8 },
    }
  : {
      hero:  { x: 2.4, y: 0.1, scale: 1, opacity: 1 },
      noise: { x: 3.4, y: 0.4, scale: 0.75, opacity: 0.35 },
      spec:  { x: 2.1, y: 0.1, scale: 1.12, opacity: 1 },
      res:   { x: 2.1, y: 0.1, scale: 1.12, opacity: 0 },
      edge:  { x: -0.4, y: 2.9, scale: 0.55, opacity: 0.6 },
    });

const SPEC_START = [0.95, 0.2, 0.2, 0.2];
const SPEC_END = [0.2, 0.2, 0.2, 0.95];
const arr = (a) => ({ 0: a[0], 1: a[1], 2: a[2], 3: a[3] });

function stageTween(trigger, start, end, from, to, focusFrom, focusTo) {
  const tl = gsap.timeline({ scrollTrigger: { trigger, start, end, scrub: true, invalidateOnRefresh: true } });
  tl.fromTo(state, { ...from }, { ...to, ease: 'none', immediateRender: false }, 0);
  if (focusFrom) tl.fromTo(state.focus, arr(focusFrom), { ...arr(focusTo), ease: 'none', immediateRender: false }, 0);
  return tl;
}

function buildStage() {
  // rebuilt automatically when crossing the mobile/desktop breakpoint
  gsap.matchMedia().add({ isMobile: '(max-width: 980px)', isDesktop: '(min-width: 981px)' }, () => {
    const k = K();
    Object.assign(state, k.hero);
    stageTween('#noise', 'top bottom', 'top top', k.hero, k.noise, [1, 1, 1, 1], [0.5, 0.5, 0.5, 0.5])
      .fromTo(state, { aim: 1 }, { aim: 0, ease: 'none', immediateRender: false }, 0); // cursor steers the light only in the hero
    stageTween('#spectrum', 'top bottom', 'top top', k.noise, k.spec, [0.5, 0.5, 0.5, 0.5], SPEC_START);
    stageTween('#results', 'top bottom', 'top 30%', k.spec, k.res, SPEC_END, [0.8, 0.8, 0.8, 0.8]);
    const edge = stageTween('#edge', 'top bottom', 'top 15%', k.res, k.edge);
    edge.fromTo(state, { converge: 0 }, { converge: 1, ease: 'none', immediateRender: false }, 0);
  });
}

/* ---------------------------------------------------------------
   8. 02 Spectrum: pinned, prism turns one face per channel
---------------------------------------------------------------- */
const channels = $$('.channel');
const dots = $$('.spectrum__dots i');
let activeChannel = -1;

function setChannel(i) {
  if (i === activeChannel) return;
  const prev = channels[activeChannel];
  activeChannel = i;
  const next = channels[i];
  dots.forEach((d, n) => d.classList.toggle('is-active', n === i));
  document.documentElement.style.setProperty('--amb-c', AMB_COLORS[i]); // tint the spectrum room
  if (prev) {
    gsap.to(prev, { opacity: 0, y: -24, duration: 0.45, ease: 'power2.in', onComplete: () => prev.classList.remove('is-active') });
  }
  next.classList.add('is-active');
  gsap.fromTo(next, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, delay: prev ? 0.3 : 0, ease: 'power3.out' });
  gsap.fromTo($$('.channel__title, .channel__text, .channel__kpi', next), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.07, delay: prev ? 0.35 : 0.05, ease: 'power3.out' });
  next.querySelector('.count')._counted = false;
  countUp(next.querySelector('.count'), 1.4);
  drawPath(next.querySelector('.draw'), 1.4, 0.3);
  if (specSeen) showWidget(i);
}

let specSeen = false;
let specST = null;
function buildSpectrum() {
  // widgets only perform once the section is actually on screen
  ScrollTrigger.create({
    trigger: '#spectrum', start: 'top 55%',
    onEnter: () => { specSeen = true; showWidget(activeChannel); },
    onLeaveBack: () => { specSeen = false; showWidget(-1); },
  });
  gsap.set(channels, { opacity: 0 });
  setChannel(0);
  specST = ScrollTrigger.create({
    trigger: '#spectrum',
    pin: '.spectrum__pin',
    start: 'top top',
    end: () => '+=' + window.innerHeight * 3.2,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      const p = self.progress;
      const f = p * 4;
      state.turn = p * 3;
      state.spin = p * Math.PI * 0.35;
      specP = p;
      setChannel(Math.min(3, Math.floor(f)));
    },
  });
}

// While pinned, the spectrum owns the rays. Written on the ticker, after every
// scroll-driven tween has rendered, so a fast jump can't leave stale values.
let specP = 0;
gsap.ticker.add(() => {
  if (specP <= 0 || specP >= 1) return;
  const f = specP * 4;
  for (let i = 0; i < 4; i++) state.focus[i] = 0.2 + 1.5 * Math.max(0, 1 - Math.abs(f - (i + 0.5)));
});

/* ---------------------------------------------------------------
   9. Reveals, scroll words, counters, charts
---------------------------------------------------------------- */
function buildReveals() {
  ScrollTrigger.batch('main section:not(.hero) .reveal-up', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, ease: 'power3.out' }),
  });

  $$('.split-lines').forEach((el) => {
    gsap.to($$('.w', el), {
      y: 0, duration: 1.1, stagger: 0.05, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });

  $$('.scroll-words').forEach((el) => {
    gsap.to($$('.w', el), {
      opacity: 1, stagger: 0.08, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 40%', scrub: true },
    });
  });

  // dashboard: every tile "fetches" its data first, then reveals
  const tiles = $$('.board__kpis .kpi, .board__grid .panel');
  if (!reduced) tiles.forEach((t) => t.classList.add('is-loading'));
  const loaded = (tile, delay, fn) => {
    if (reduced) { fn(); return; }
    setTimeout(() => { tile.classList.remove('is-loading'); markSynced(); fn(); }, delay);
  };
  ScrollTrigger.create({
    trigger: '.board', start: 'top 75%', once: true,
    onEnter: () => {
      boardFetching();
      $$('.board__kpis .kpi').forEach((k, i) => loaded(k, 750 + i * 170, () => {
        countUp($('.count', k), 2);
        gsap.to($('.kpi__bar i', k), { scaleX: 1, duration: 1.8, ease: 'power3.out' });
      }));
    },
  });
  ScrollTrigger.create({
    trigger: '.panel--chart', start: 'top 75%', once: true,
    onEnter: () => loaded($('.panel--chart'), 1100, () => {
      drawPath($('.linechart__line'), 2.4);
      gsap.to('.linechart__area', { opacity: 1, duration: 1.4, delay: 1.2 });
      gsap.to('.linechart__dot', { opacity: 1, duration: 0.4, delay: 2.3 });
    }),
  });
  ScrollTrigger.create({
    trigger: '.panel--mix', start: 'top 80%', once: true,
    onEnter: () => loaded($('.panel--mix'), 900, () => gsap.to('.mix b i', { scaleX: 1, duration: 1.6, stagger: 0.12, ease: 'power3.out' })),
  });
  ScrollTrigger.create({
    trigger: '.rings', start: 'top 80%', once: true,
    onEnter: () => loaded($('.panel--rings'), 1000, () => $$('.ring').forEach((r, i) => {
      const v = +r.dataset.value;
      gsap.to($('.ring__fg', r), { strokeDashoffset: 314.16 * (1 - v / 100), duration: 2, delay: i * 0.15, ease: 'power3.out' });
      countUp($('.count', r), 2);
    })),
  });
  ScrollTrigger.create({
    trigger: '.panel--feed', start: 'top 85%', once: true,
    onEnter: () => loaded($('.panel--feed'), 1200, () => {}),
  });

  // nav + rail
  ScrollTrigger.create({ start: 80, onToggle: (s) => $('.nav').classList.toggle('is-scrolled', s.isActive) });
  gsap.to('.rail__fill', { scaleY: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
  $$('[data-chapter]').forEach((sec) => {
    const li = $(`[data-rail="${sec.dataset.chapter}"]`);
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (s) => { if (s.isActive) { $$('.rail__steps li').forEach((x) => x.classList.remove('is-active')); li?.classList.add('is-active'); } },
    });
  });
}

/* ---------------------------------------------------------------
   10. Live feed
---------------------------------------------------------------- */
const FEED = [
  ['var(--paid)', 'New lead from Google Ads, "growth audit" campaign', '+1 lead'],
  ['var(--seo)', 'Keyword "best skincare routine" moved to position 3', '#3'],
  ['var(--social)', 'Creator video passed 100K views', '100K'],
  ['var(--content)', 'Welcome email flow converted', '4.2%'],
  ['var(--paid)', 'Meta ad set CPA dropped', '-12%'],
  ['var(--seo)', 'AI answer cited the client blog', 'cited'],
  ['var(--social)', 'Reel saved 2,140 times', '2.1K'],
  ['var(--content)', 'Case study page converted a demo request', '+1 demo'],
];
let feedI = 0;
function pushFeed() {
  const list = $('[data-feed]');
  const [c, text, val] = FEED[feedI++ % FEED.length];
  const li = document.createElement('li');
  li.style.setProperty('--c', c);
  li.innerHTML = `<i></i><span></span><b></b>`;
  li.children[1].textContent = text;
  li.children[2].textContent = val;
  list.prepend(li);
  if (!reduced) gsap.from(li, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.6, ease: 'power3.out' });
  while (list.children.length > 6) list.lastElementChild.remove();
}
for (let i = 0; i < 4; i++) pushFeed();
setInterval(() => { if (!document.hidden) pushFeed(); }, 2200);

/* ---------------------------------------------------------------
   11. 04 Method: horizontal pinned track (desktop), stacked (mobile)
---------------------------------------------------------------- */
function buildMethod() {
  const mm = gsap.matchMedia();
  mm.add('(min-width: 981px)', () => {
    const track = $('.method__track');
    const dist = () => track.scrollWidth - window.innerWidth;
    const move = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '#method', pin: '.method__pin', start: 'top top',
        end: () => '+=' + dist(), scrub: true, invalidateOnRefresh: true,
      },
    });
    gsap.to('.method__line i', {
      scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: '#method', start: 'top top', end: () => '+=' + dist(), scrub: true, invalidateOnRefresh: true },
    });
    $$('.step').forEach((s) => {
      gsap.from(s, {
        opacity: 0.2, y: 50, ease: 'power2.out',
        scrollTrigger: { trigger: s, containerAnimation: move, start: 'left 92%', end: 'left 60%', scrub: true },
      });
    });
  });
  mm.add('(max-width: 980px)', () => {
    $$('.step').forEach((s) => gsap.from(s, { opacity: 0, y: 40, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 88%', once: true } }));
  });
}

/* ---------------------------------------------------------------
   12. Swiper: case studies + testimonial marquee
---------------------------------------------------------------- */
function buildSwipers() {
  new Swiper('.work__swiper', {
    slidesPerView: 1.08,
    spaceBetween: 16,
    grabCursor: true,
    speed: 800,
    navigation: { prevEl: '.work__prev', nextEl: '.work__next' },
    breakpoints: { 760: { slidesPerView: 2.1, spaceBetween: 20 }, 1280: { slidesPerView: 2.7, spaceBetween: 24 } },
  });

  const wrap = $('.voices__swiper .swiper-wrapper');
  [...wrap.children].forEach((s) => wrap.appendChild(s.cloneNode(true))); // enough slides for a seamless loop
  new Swiper('.voices__swiper', {
    slidesPerView: 'auto',
    spaceBetween: 20,
    loop: true,
    speed: reduced ? 0 : 9000,
    allowTouchMove: false,
    autoplay: reduced ? false : { delay: 0, disableOnInteraction: false },
  });
}

/* ---------------------------------------------------------------
   13. Cursor + magnetic buttons
---------------------------------------------------------------- */
function buildPointer() {
  if (reduced || window.matchMedia('(pointer: coarse)').matches) return;
  const cur = $('.cursor');
  const xTo = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
  $$('a, button, label, input').forEach((el) => {
    el.addEventListener('pointerenter', () => cur.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => cur.classList.remove('is-hover'));
  });
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.28, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.5, ease: 'power3.out' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });
}

/* ---------------------------------------------------------------
   14. Contact form (no backend yet)
---------------------------------------------------------------- */
function buildForm() {
  const form = $('.contact');
  const note = $('.contact__note');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.elements.name;
    const email = form.elements.email;
    let ok = true;
    [name, email].forEach((f) => {
      const bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value));
      f.classList.toggle('is-invalid', bad);
      if (bad) ok = false;
    });
    if (!ok) { note.textContent = 'Please add your name and a valid email.'; return; }
    // TODO: send to email / CRM endpoint before launch
    note.textContent = `Thanks, ${name.value.trim().split(' ')[0]}. Your growth audit is on its way within 48 hours.`;
    form.reset();
    // celebrate: the four rays flare once
    gsap.fromTo(state.focus, { 0: 2.4, 1: 2.4, 2: 2.4, 3: 2.4 }, { 0: 0.8, 1: 0.8, 2: 0.8, 3: 0.8, duration: 1.6, ease: 'power2.out' });
  });
}

/* ---------------------------------------------------------------
   Build
---------------------------------------------------------------- */
/* ---------------------------------------------------------------
   15. Floating layer: depth parallax, mouse depth, charts that wake up
---------------------------------------------------------------- */
function wrapFloaters() {
  // .fl (scroll y via GSAP) > .fl__m (mouse depth, CSS vars) > .fl__in (idle bob)
  $$('.fl').forEach((fl) => {
    const inner = document.createElement('div');
    inner.className = 'fl__in';
    inner.style.setProperty('--bob', (5.5 + Math.random() * 3).toFixed(1) + 's');
    inner.style.setProperty('--delay', (-Math.random() * 6).toFixed(1) + 's');
    while (fl.firstChild) inner.appendChild(fl.firstChild);
    const m = document.createElement('div');
    m.className = 'fl__m';
    m.style.setProperty('--d', fl.dataset.depth || 12);
    m.appendChild(inner);
    fl.appendChild(m);
  });
  $$('.widget').forEach((w) => {
    const inner = document.createElement('div');
    inner.className = 'fl__in';
    inner.style.setProperty('--bob', '6.5s');
    while (w.firstChild) inner.appendChild(w.firstChild);
    w.appendChild(inner);
  });
}

// run a card's "coming alive" sequence: bars grow, lines draw, donuts fill, numbers count
function wake(root, replay = false) {
  $$('.fbars i', root).forEach((b, i) => gsap.fromTo(b, { scaleY: 0 }, { scaleY: 1, duration: reduced ? 0 : 1.1, delay: 0.15 + i * 0.06, ease: 'back.out(1.6)' }));
  $$('.fdraw', root).forEach((p) => drawPath(p, 1.4, 0.2));
  $$('.fdonut .fg', root).forEach((c) => gsap.fromTo(c, { strokeDashoffset: 113.1 }, { strokeDashoffset: 113.1 * (1 - c.dataset.value / 100), duration: reduced ? 0 : 1.6, ease: 'power3.out' }));
  $$('.count', root).forEach((el) => { if (replay) el._counted = false; countUp(el, 1.6); });
}

const widgets = $$('.widget');
function showWidget(i) {
  widgets.forEach((w, n) => {
    if (n === i) {
      gsap.killTweensOf(w);
      gsap.set(w, { visibility: 'visible' });
      gsap.fromTo(w, { opacity: 0, y: 60, scale: 0.85, rotation: -5 }, { opacity: 1, y: 0, scale: 1, rotation: 0, duration: 0.9, delay: 0.25, ease: 'back.out(1.5)' });
      wake(w, true);
    } else if (w.style.visibility === 'visible') {
      gsap.killTweensOf(w);
      gsap.to(w, { opacity: 0, y: -40, scale: 0.9, rotation: 4, duration: 0.4, ease: 'power2.in', onComplete: () => gsap.set(w, { visibility: 'hidden' }) });
    }
  });
}

function buildFloaters() {
  // depth parallax: each floater travels at its own speed (and may tilt) through its section
  $$('.fl[data-speed]').forEach((fl) => {
    const s = +fl.dataset.speed;
    const spin = +(fl.dataset.spin || 0);
    gsap.fromTo(fl, { y: s * 140, rotation: -spin }, {
      y: -s * 140, rotation: spin, ease: 'none',
      scrollTrigger: { trigger: fl.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // the ad clutter dissolves while the real message is read
  gsap.to('.fl--noise', {
    opacity: 0, filter: 'blur(12px)', scale: 0.8, stagger: 0.06, ease: 'none',
    scrollTrigger: { trigger: '.noise__text', start: 'top 65%', end: 'bottom 35%', scrub: true },
  });

  // charts and chips pop in and wake up the first time they enter
  $$('.fl').forEach((fl) => {
    const card = fl.querySelector('[data-alive], .mchip');
    if (!card) return;
    gsap.set(card, { opacity: 0, scale: 0.6, y: 40 });
    ScrollTrigger.create({
      trigger: fl, start: 'top 92%', end: 'bottom top',
      onToggle: (s) => { card._vis = s.isActive; },
      onEnter: () => {
        if (card._woke) return;
        card._woke = true;
        gsap.to(card, { opacity: 1, scale: 1, y: 0, duration: 1.1, ease: 'back.out(1.7)' });
        wake(card);
      },
    });
  });

  // stay alive: visible charts keep moving like live data
  const TOASTS = ['New qualified lead', 'Demo booked', 'Cart recovered', 'Review: 5 stars', 'New subscriber'];
  let toastI = 0;
  setInterval(() => {
    if (document.hidden || reduced) return;
    $$('.fl [data-alive]').forEach((card) => {
      if (!card._vis || !card._woke) return;
      $$('.fbars i', card).forEach((b) => gsap.to(b, { scaleY: gsap.utils.random(0.55, 1.12), duration: 1.4, ease: 'power2.inOut' }));
      if (card.classList.contains('toast')) {
        card.querySelector('span').textContent = TOASTS[++toastI % TOASTS.length];
        gsap.fromTo(card, { scale: 0.85, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(2)' });
      }
    });
    const live = widgets[activeChannel];
    if (live) {
      $$('.fbars i', live).forEach((b) => gsap.to(b, { scaleY: gsap.utils.random(0.6, 1.08), duration: 1.4, ease: 'power2.inOut' }));
      const likes = live.querySelector('.post .fcard__row > b.count');
      if (likes && likes._countObj && !gsap.isTweening(likes._countObj)) {
        likes._countObj.v += Math.floor(gsap.utils.random(12, 80));
        likes.textContent = formatNum(likes._countObj.v, likes);
      }
    }
  }, 2600);

  // mouse depth for the whole layer
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    const root = document.documentElement;
    window.addEventListener('pointermove', (e) => {
      root.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    }, { passive: true });
  }
}

/* ---------------------------------------------------------------
   16. Cursor-aimed light: hover a ray to see its channel, click to go there
---------------------------------------------------------------- */
const CH_NAMES = ['Search & SEO', 'Paid media', 'Social & creators', 'Content & brand'];
const CH_COLORS = ['var(--seo)', 'var(--paid)', 'var(--social)', 'var(--content)'];

function goToChannel(i) {
  if (!specST) return;
  const y = specST.start + (specST.end - specST.start) * ((i + 0.5) / 4);
  if (lenis) lenis.scrollTo(y, { duration: 2.2 });
  else window.scrollTo(0, y);
}

function buildRayAim() {
  if (reduced || !window.matchMedia('(pointer: fine)').matches) return;
  const label = $('.ray-label');
  const cur = $('.cursor');
  const hint = $('.aim-hint');
  let last = -2, mx = 0, my = 0;
  window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  gsap.ticker.add(() => {
    label.style.left = mx + 'px';
    label.classList.toggle('is-left', mx > window.innerWidth - 280);
    label.style.top = my + 'px';
    const h = state.hover;
    if (h === last) return;
    last = h;
    const on = h >= 0;
    label.classList.toggle('is-on', on);
    document.body.classList.toggle('on-ray', on);
    cur.classList.toggle('is-ray', on);
    if (on) {
      label.style.setProperty('--c', CH_COLORS[h]);
      cur.style.setProperty('--c', CH_COLORS[h]);
      label.querySelector('span').textContent = CH_NAMES[h];
    }
  });
  window.addEventListener('click', (e) => {
    if (state.hover < 0 || e.target.closest('a, button, input, label')) return;
    goToChannel(state.hover);
  });
  // the hint appears after the intro and leaves once the visitor has played with the light
  gsap.to(hint, { opacity: 1, duration: 1, delay: 4.4 });
  let moves = 0;
  const onMove = () => {
    if (++moves < 90) return;
    gsap.to(hint, { opacity: 0, duration: 0.8 });
    window.removeEventListener('pointermove', onMove);
  };
  window.addEventListener('pointermove', onMove, { passive: true });
}

/* ---------------------------------------------------------------
   17. Headlines split into the spectrum with scroll speed and on hover
---------------------------------------------------------------- */
function buildRefract() {
  if (reduced) return;
  const root = document.documentElement;
  const sTo = gsap.quickTo(root, '--s', { duration: 0.45, ease: 'power3.out' });
  if (lenis) lenis.on('scroll', ({ velocity }) => sTo(Math.min(Math.abs(velocity) * 0.35, 12)));
  // settle back to clean white when scrolling stops
  let idle;
  window.addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(() => sTo(0), 120); }, { passive: true });

  $$('.refract').forEach((el) => {
    el.addEventListener('pointerenter', () => {
      gsap.fromTo(el, { '--s': 9 }, {
        '--s': 0, duration: 1.1, ease: 'elastic.out(1, 0.5)',
        onComplete: () => el.style.removeProperty('--s'),
      });
    });
  });
}

/* ---------------------------------------------------------------
   18. A beam of light cuts across the screen at every new chapter
---------------------------------------------------------------- */
function buildSweeps() {
  if (reduced) return;
  const parts = [$('.sweep__beam'), $('.sweep__core')];
  let dir = -1;
  const run = (title) => {
    dir *= -1;
    const w = window.innerWidth;
    const from = dir > 0 ? -0.75 * w : 1.25 * w;
    const to = dir > 0 ? 1.25 * w : -0.75 * w;
    gsap.killTweensOf(parts);
    gsap.fromTo(parts, { x: from, rotation: 18 * dir, opacity: 1 }, {
      x: to, duration: 1.2, ease: 'power2.inOut', stagger: 0.04,
      onComplete: () => gsap.set(parts, { opacity: 0 }),
    });
    if (title) {
      gsap.fromTo(title, { '--s': 16, filter: 'brightness(1.9)' }, {
        '--s': 0, filter: 'brightness(1)', duration: 1.4, delay: 0.4, ease: 'power3.out',
        onComplete: () => { title.style.removeProperty('--s'); title.style.removeProperty('filter'); },
      });
    }
  };
  $$('[data-chapter]:not(.hero)').forEach((sec) => {
    const title = sec.querySelector('.refract, .noise__text');
    ScrollTrigger.create({ trigger: sec.querySelector('.chapter') || sec, start: 'top 82%', onEnter: () => run(title) });
  });
}

/* ---------------------------------------------------------------
   19. Growth simulator (illustrative model, not a promise)
---------------------------------------------------------------- */
// cost per lead and value per lead by industry: typical ranges, replace with the agency's own numbers
const SIM_IND = {
  ecom: { cpl: 18, value: 95 },
  saas: { cpl: 120, value: 1400 },
  local: { cpl: 35, value: 260 },
  hosp: { cpl: 24, value: 180 },
};
// how each channel ramps over the months: paid is fast, SEO and content compound
const SIM_CH = [
  { mult: 1.3, ramp: (m) => 0.12 + 1.15 * (1 - Math.exp(-m / 5)) },
  { mult: 1.0, ramp: (m) => 0.62 + 0.4 * (1 - Math.exp(-m / 2)) },
  { mult: 0.9, ramp: (m) => 0.35 + 0.75 * (1 - Math.exp(-m / 3.5)) },
  { mult: 1.1, ramp: (m) => 0.22 + 0.95 * (1 - Math.exp(-m / 4.5)) },
];

function simModel(ind, budget, on) {
  const n = on.filter(Boolean).length || 1;
  const eff = Math.pow(budget / 10000, -0.12); // diminishing returns
  const data = SIM_CH.map((c, i) => Array.from({ length: 12 }, (_, m) => (on[i] ? (budget / n) / SIM_IND[ind].cpl * c.mult * c.ramp(m + 1) * eff : 0)));
  const total = data.reduce((s, d) => s + d.reduce((a, b) => a + b, 0), 0);
  const m12 = data.reduce((s, d) => s + d[11], 0);
  const rev = total * SIM_IND[ind].value;
  return { data, m12, rev, roas: rev / (budget * 12) };
}

function smoothPath(pts) {
  // Catmull-Rom through the points, as cubic beziers
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function buildSimulator() {
  const root = $('.sim');
  if (!root) return;
  const areas = $$('[data-sim-areas] path', root);
  const top = $('[data-sim-top]', root);
  const dot = $('[data-sim-dot]', root);
  const range = $('#sim-budget');
  const budgetEl = $('[data-sim-budget]', root);
  const kLeads = $('[data-sim="leads"]', root);
  const kRev = $('[data-sim="rev"]', root);
  const kRoas = $('[data-sim="roas"]', root);
  const legend = $$('.sim__legend li', root);
  const chBoxes = $$('input[name="ch"]', root);

  const W = 600, H = 280, PAD = 26;
  const shown = { data: SIM_CH.map(() => new Array(12).fill(0)), max: 1, leads: 0, rev: 0, roas: 0 };
  let started = false;

  const read = () => ({
    ind: $('input[name="ind"]:checked', root).value,
    budget: +range.value,
    on: chBoxes.map((b) => b.checked),
  });

  function draw() {
    const base = new Array(12).fill(0);
    areas.forEach((path, i) => {
      const topPts = [], basePts = [];
      for (let m = 0; m < 12; m++) {
        const x = (m / 11) * W;
        basePts.push([x, H - (base[m] / shown.max) * (H - PAD)]);
        base[m] += shown.data[i][m];
        topPts.push([x, H - (base[m] / shown.max) * (H - PAD)]);
      }
      const back = basePts.slice().reverse();
      path.setAttribute('d', `${smoothPath(topPts)} L${back[0][0]} ${back[0][1]} ${smoothPath(back).replace(/^M[^C]+/, '')} Z`);
    });
    const totalPts = base.map((v, m) => [(m / 11) * W, H - (v / shown.max) * (H - PAD)]);
    top.setAttribute('d', smoothPath(totalPts));
    dot.style.top = (totalPts[11][1] / H) * 100 + '%';
    kLeads.textContent = Math.round(shown.leads).toLocaleString('en-US');
    kRev.textContent = '$' + (shown.rev >= 1e6 ? (shown.rev / 1e6).toFixed(2) + 'M' : Math.round(shown.rev / 1000) + 'K');
    kRoas.textContent = shown.roas.toFixed(1) + 'x';
  }

  function update(instant) {
    const { ind, budget, on } = read();
    budgetEl.textContent = '$' + budget.toLocaleString('en-US');
    range.style.setProperty('--fill', ((budget - 2000) / 48000) * 100 + '%');
    legend.forEach((li, i) => li.classList.toggle('is-off', !on[i]));
    if (!started) return;
    const r = simModel(ind, budget, on);
    const maxTotal = Math.max(...Array.from({ length: 12 }, (_, m) => r.data.reduce((s, d) => s + d[m], 0)));
    const from = { data: shown.data.map((d) => d.slice()), max: shown.max, leads: shown.leads, rev: shown.rev, roas: shown.roas };
    const to = { data: r.data, max: maxTotal * 1.12, leads: r.m12, rev: r.rev, roas: r.roas };
    const p = { t: 0 };
    gsap.killTweensOf(shown);
    gsap.to(p, {
      t: 1, duration: instant || reduced ? 0 : 0.9, ease: 'power3.inOut', overwrite: true,
      onUpdate: () => {
        const t = p.t;
        shown.data = from.data.map((d, i) => d.map((v, m) => v + (to.data[i][m] - v) * t));
        // the scale moves a little behind the data, so growth feels like growth
        shown.max = from.max + (to.max - from.max) * Math.min(1, t * 1.15);
        shown.leads = from.leads + (to.leads - from.leads) * t;
        shown.rev = from.rev + (to.rev - from.rev) * t;
        shown.roas = from.roas + (to.roas - from.roas) * t;
        draw();
      },
    });
  }

  range.addEventListener('input', () => update());
  $$('input[name="ind"]', root).forEach((r) => r.addEventListener('change', () => update()));
  chBoxes.forEach((b) => b.addEventListener('change', () => {
    if (!chBoxes.some((x) => x.checked)) b.checked = true; // keep at least one channel
    update();
  }));

  // the chart grows from zero the first time it is seen
  shown.max = 1;
  draw();
  update();
  ScrollTrigger.create({
    trigger: '.sim__out', start: 'top 75%', once: true,
    onEnter: () => {
      started = true;
      shown.max = simModel(read().ind, +range.value, read().on).m12 * 1.3; // start with a scale that makes the rise visible
      update();
    },
  });

  // carry the choices into the contact form
  $('.sim__cta', root).addEventListener('click', () => {
    const map = ['seo', 'paid', 'social', 'content'];
    const on = read().on;
    $$('.contact input[name="need"]').forEach((cb) => { cb.checked = on[map.indexOf(cb.value)]; });
    const edge = $('#edge');
    if (lenis) lenis.scrollTo(edge, { duration: 1.6, onComplete: () => $('#f-name').focus({ preventScroll: true }) });
    else { edge.scrollIntoView(); $('#f-name').focus({ preventScroll: true }); }
  });
}

/* ---------------------------------------------------------------
   20. Ambient backgrounds: crossfade to each chapter's own room
---------------------------------------------------------------- */
const AMB_COLORS = ['#4de1ff', '#ffb547', '#ff4fa3', '#9b7bff'];
function buildAmbient() {
  const layers = {};
  $$('.amb').forEach((a) => { layers[a.dataset.amb] = a; });
  let current = null;
  const show = (key) => {
    if (key === current || !layers[key]) return;
    current = key;
    dataLayer.setChapter(key);
    Object.entries(layers).forEach(([k, el]) => gsap.to(el, {
      opacity: k === key ? 1 : 0, duration: reduced ? 0 : 1.6, ease: 'power2.inOut', overwrite: true,
    }));
  };
  show('top');
  $$('[data-chapter]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (s) => { if (s.isActive) show(sec.dataset.chapter); },
    });
  });
  // grid, lines and dots drift slowly with the scroll
  if (!reduced) {
    gsap.to(document.documentElement, { '--amb-y': '-600px', ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
  }
}

wrapFloaters();
gsap.set(widgets, { opacity: 0, visibility: 'hidden' });

// pins first (in page order) so later triggers measure with pin spacing
buildSpectrum();
buildMethod();
if (stageOK) buildStage();
buildReveals();
buildFloaters();
buildSimulator();
buildSweeps();
buildRefract();
buildRayAim();
/* ---------------------------------------------------------------
   21. Sync status: "Fetching data", then "Synced Ns ago" with a quiet refresh
---------------------------------------------------------------- */
let lastSync = 0;
const syncEl = $('[data-sync]');
const statusEl = $('.board__status');
function boardFetching() {
  if (reduced) { markSynced(); return; }
  statusEl.classList.add('is-fetching');
  syncEl.textContent = 'Fetching data…';
}
function markSynced() {
  lastSync = performance.now();
  statusEl.classList.remove('is-fetching');
  syncEl.textContent = 'Synced just now';
  const dot = $('.board__dot');
  dot.classList.remove('is-pulse'); void dot.offsetWidth; dot.classList.add('is-pulse');
}
setInterval(() => {
  if (!lastSync || document.hidden) return;
  const s = Math.round((performance.now() - lastSync) / 1000);
  if (s >= 12 && !reduced) {
    syncEl.textContent = 'Refreshing…';
    setTimeout(() => {
      markSynced();
      const d = $('.linechart__dot');
      d.classList.remove('is-pulse'); void d.getBoundingClientRect(); d.classList.add('is-pulse');
    }, 700);
    lastSync = performance.now() + 1e6; // wait for the refresh to finish
    return;
  }
  if (s >= 0 && s < 1e5) syncEl.textContent = s < 2 ? 'Synced just now' : `Synced ${s}s ago`;
}, 1000);

const dataLayer = initDataLayer($('#data'), { reduced, isMobile: mobile, getVelocity: () => (lenis ? lenis.velocity : 0) });
buildAmbient();
buildSwipers();
buildPointer();
buildForm();

let resizeT;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => ScrollTrigger.refresh(), 250);
});
