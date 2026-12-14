// Aesthetic Edge v2: the reel.
// Lenis runs on the GSAP ticker; one pinned ScrollTrigger timeline turns
// the video ring, reveals and retires each line of text, then pulls the
// camera out of the ring.
import { initRing, ring } from './ring.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => window.matchMedia('(max-width: 760px)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const REELS = [
  'Lumé — skincare launch', 'Social reel — stop the scroll', 'Performance ad — lead gen',
  'Atelier — fashion SS27', 'Golden Hour — restaurant', 'Northstack — SaaS launch',
  'Podcast — founders series', 'Coastal villas — travel',
];

/* ---------------------------------------------------------------
   1. Smooth scroll
---------------------------------------------------------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href');
  const target = id === '#top' ? 0 : $(id);
  if (target === null) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(target, { duration: 2 });
  else window.scrollTo(0, target === 0 ? 0 : target.offsetTop);
}));

/* ---------------------------------------------------------------
   2. The ring
---------------------------------------------------------------- */
const videos = $$('.reel-src video');
const canvas = $('#ring');
let reel = null;
try {
  reel = initRing(canvas, { mobile: mobile(), reduced, videos, posters: videos.map((v) => v.getAttribute('poster')) });
} catch (err) {
  console.warn('WebGL unavailable, showing the text only.', err);
  canvas.style.display = 'none';
}
const spin = { scroll: 0, intro: reduced ? 0 : 0.9 }; // ring angle = scroll part + intro settle
const nowEl = $('[data-now]');
let shown = -1;
gsap.ticker.add(() => {
  ring.rot = spin.scroll + spin.intro;
  canvas.style.opacity = ring.fade;
  reel?.frame();
  if (ring.focus !== shown) {
    shown = ring.focus;
    nowEl.textContent = `Reel ${String(shown + 1).padStart(2, '0')} — ${REELS[shown]}`;
  }
});

/* ---------------------------------------------------------------
   3. Words: split each title so every word can rise on its own
---------------------------------------------------------------- */
function splitWords(root) {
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
          frag.appendChild(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(root);
}
$$('.beat__title').forEach(splitWords);
const beats = $$('.beat');
const parts = (b) => $$('.w, .kicker, .btn', b);
gsap.set(beats.slice(1).map(parts).flat(), { opacity: 0, yPercent: 70 });
gsap.set(parts(beats[0]), { opacity: 0, yPercent: 110 });
gsap.set('.beats', { perspective: 900 });

/* ---------------------------------------------------------------
   4. Loader, then the first line rises while the ring settles
---------------------------------------------------------------- */
function whenReady() {
  const ready = videos.map((v) => new Promise((res) => {
    if (v.readyState >= 3) res();
    else { v.addEventListener('canplay', res, { once: true }); v.addEventListener('error', res, { once: true }); }
  }));
  return Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 3500))]);
}
function intro() {
  const countEl = $('[data-loader-count]');
  const o = { v: 0 };
  const loaded = whenReady();
  const tl = gsap.timeline();
  tl.to(o, { v: 82, duration: reduced ? 0.2 : 1.1, ease: 'power2.out', onUpdate: () => { countEl.textContent = String(Math.round(o.v)).padStart(2, '0'); } })
    .to('.loader__bar i', { scaleX: 0.82, duration: reduced ? 0.2 : 1.1, ease: 'power2.out' }, 0)
    .add(() => {
      tl.pause();
      loaded.then(() => {
        videos.forEach((v) => { if (!reduced) v.play().catch(() => {}); });
        tl.resume();
      });
    })
    .to(o, { v: 100, duration: 0.4, onUpdate: () => { countEl.textContent = o.v >= 100 ? '100' : String(Math.round(o.v)).padStart(2, '0'); } })
    .to('.loader__bar i', { scaleX: 1, duration: 0.4 }, '<')
    .to('.loader', { clipPath: 'inset(50% 0 50% 0)', duration: 1, ease: 'expo.inOut' }, '+=0.1')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('.loader').remove();
      lenis?.start();
      ScrollTrigger.refresh();
    })
    .to(spin, { intro: 0, duration: 2.6, ease: 'expo.out' }, '-=0.9')
    .to(parts(beats[0]), { opacity: 1, yPercent: 0, duration: 1.3, stagger: 0.06, ease: 'expo.out' }, '-=2.2')
    .from('.nav, .intro__hud, .intro__cue', { opacity: 0, duration: 1.2, ease: 'power2.out' }, '-=1.4');
}
(document.fonts?.ready || Promise.resolve()).then(intro);

/* ---------------------------------------------------------------
   5. The journey through the reel (one pinned, scrubbed timeline)
---------------------------------------------------------------- */
function buildReel() {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.intro', pin: '.intro__pin', start: 'top top', end: () => '+=' + window.innerHeight * 5,
      scrub: reduced ? true : 1, invalidateOnRefresh: true,
      onUpdate: (s) => {
        const b = Math.min(4, Math.floor(s.progress * 5.2));
        $('[data-beat]').textContent = String(b + 1).padStart(2, '0');
      },
      onToggle: (s) => reel?.setActive(s.isActive || s.progress < 1),
    },
  });

  // the ring keeps turning through the whole journey
  tl.to(spin, { scroll: -Math.PI * 1.35, duration: 1 }, 0)
    .to('.hud__progress b i', { scaleX: 1, duration: 1 }, 0)
    .to('.intro__cue', { opacity: 0, duration: 0.04 }, 0);

  // a line arrives, holds, and leaves
  const IN = 0.06, OUT = 0.05;
  // while a line is on screen the reel drains to black and white
  const mono = (at, v) => tl.to(ring, { mono: v, duration: 0.05, ease: 'power1.inOut' }, at);
  const lineIn = (b, at) => tl.fromTo(parts(b), { opacity: 0, yPercent: 70, rotationX: -40 },
    { opacity: 1, yPercent: 0, rotationX: 0, duration: IN, stagger: IN / 12, ease: 'power3.out', immediateRender: false }, at);
  const lineOut = (b, at) => tl.to(parts(b), { opacity: 0, yPercent: -60, rotationX: 30, duration: OUT, stagger: OUT / 12, ease: 'power2.in' }, at);

  lineOut(beats[0], 0.03);
  [[1, 0.12, 0.3], [2, 0.34, 0.52], [3, 0.56, 0.72]].forEach(([i, a, z]) => {
    lineIn(beats[i], a);
    mono(a, 1);
    lineOut(beats[i], z);
    mono(z, 0);
  });
  tl.fromTo(ring, { textDim: 1 }, { textDim: 0.35, duration: 0.1, immediateRender: false }, 0.03);

  // the camera pulls back out through the ring; the last line lands
  tl.to(ring, { out: 1, duration: 0.24, ease: 'power2.inOut' }, 0.74)
    .to(ring, { textDim: 0.9, duration: 0.1 }, 0.8);
  lineIn(beats[4], 0.86);
  tl.to('.intro__hud', { opacity: 0, duration: 0.05 }, 0.92)
    .to({}, { duration: 0.06 }, 0.94); // a short hold before the page moves on
}

/* ---------------------------------------------------------------
   6. Reticle cursor
---------------------------------------------------------------- */
function buildCursor() {
  if (reduced || window.matchMedia('(pointer: coarse)').matches) return;
  const cur = $('.cursor');
  const xTo = gsap.quickTo(cur, 'x', { duration: 0.3, ease: 'power3' });
  const yTo = gsap.quickTo(cur, 'y', { duration: 0.3, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
  $$('a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => cur.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => cur.classList.remove('is-hover'));
  });
}

/* ---------------------------------------------------------------
   7. 02 Work up close: the stage swaps to whichever case is in view
---------------------------------------------------------------- */
function countUp(el) {
  if (el._done) return;
  el._done = true;
  const to = parseFloat(el.dataset.to), dec = +el.dataset.decimals;
  const fmt = (v) => el.dataset.prefix + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US')) + el.dataset.suffix;
  if (reduced) { el.textContent = fmt(to); return; }
  const o = { v: 0 };
  gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(o.v); } });
}
function buildWork() {
  const cases = $$('.case');
  const vids = $$('.stage__video');
  const glows = $$('.work__glow');
  const ticks = $$('.stage__ticks i');
  const nowEl = $('[data-case-now]');
  let current = -1;
  const show = (i) => {
    if (i === current) return;
    current = i;
    cases.forEach((c, k) => c.classList.toggle('is-on', k === i));
    vids.forEach((v, k) => {
      const on = k === i;
      v.classList.toggle('is-on', on);
      if (on && !reduced) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
    });
    glows.forEach((g, k) => g.classList.toggle('is-on', k === i));
    ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
    nowEl.textContent = String(i + 1).padStart(2, '0');
    $$('.count', cases[i]).forEach((el, k) => setTimeout(() => countUp(el), 150 + k * 120));
  };
  cases.forEach((c, i) => ScrollTrigger.create({
    // on phones the stage covers the top of the screen, so cases switch lower down
    trigger: c, start: () => (mobile() ? 'top 88%' : 'top 55%'), end: () => (mobile() ? 'bottom 88%' : 'bottom 55%'),
    invalidateOnRefresh: true,
    onToggle: (s) => { if (s.isActive) show(i); },
  }));
  // pause the stage when the chapter is off screen
  ScrollTrigger.create({
    trigger: '.work', start: 'top bottom', end: 'bottom top',
    onToggle: (s) => { if (!s.isActive) vids.forEach((v) => v.pause()); else if (current >= 0 && !reduced) vids[current].play().catch(() => {}); },
  });
  // the frame leans toward the cursor, very slightly
  const frame = $('.stage__frame');
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    gsap.set(frame, { transformPerspective: 1000 });
    const rx = gsap.quickTo(frame, 'rotationX', { duration: 1, ease: 'power3' });
    const ry = gsap.quickTo(frame, 'rotationY', { duration: 1, ease: 'power3' });
    $('.work__stage').addEventListener('pointermove', (e) => {
      const r = frame.getBoundingClientRect();
      rx(((e.clientY - r.top) / r.height - 0.5) * -6);
      ry(((e.clientX - r.left) / r.width - 0.5) * 8);
    });
    $('.work__stage').addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
  show(0);
}

/* ---------------------------------------------------------------
   8. 03 What we do: rows open one at a time; a video follows the cursor
---------------------------------------------------------------- */
function buildServices() {
  const rows = $$('.svc');
  let refreshT;
  const settle = () => { clearTimeout(refreshT); refreshT = setTimeout(() => ScrollTrigger.refresh(), 850); };
  rows.forEach((row) => {
    const btn = $('.svc__head', row);
    btn.addEventListener('click', () => {
      const open = !row.classList.contains('is-open');
      rows.forEach((r) => { r.classList.remove('is-open'); $('.svc__head', r).setAttribute('aria-expanded', 'false'); });
      if (open) { row.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
      settle(); // later chapters moved: re-measure their triggers
    });
  });

  // hairlines draw in as the list arrives
  if (!reduced) {
    gsap.fromTo(rows, { '--line-s': 0 }, {
      '--line-s': 1, duration: 1.4, stagger: 0.08, ease: 'expo.out',
      scrollTrigger: { trigger: '.svc-list', start: 'top 80%', once: true },
    });
    gsap.from($$('.svc__head', document), {
      opacity: 0, y: 30, duration: 1.1, stagger: 0.08, ease: 'expo.out',
      scrollTrigger: { trigger: '.svc-list', start: 'top 80%', once: true },
    });
  }

  // floating video preview (fine pointers only)
  if (reduced || !window.matchMedia('(pointer: fine)').matches) return;
  const pv = $('.svc-preview');
  const vids = $$('video', pv);
  const xTo = gsap.quickTo(pv, 'x', { duration: 0.6, ease: 'power3' });
  const yTo = gsap.quickTo(pv, 'y', { duration: 0.6, ease: 'power3' });
  const rot = gsap.quickTo(pv, 'rotation', { duration: 0.8, ease: 'power3' });
  let lastX = 0, active = -1;
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    vids.forEach((v, k) => {
      v.classList.toggle('is-on', k === i);
      if (k === i) v.play().catch(() => {}); else v.pause();
    });
  };
  const list = $('.svc-list');
  list.addEventListener('pointerenter', () => gsap.to(pv, { opacity: 1, scale: 1, duration: 0.5, ease: 'expo.out' }));
  list.addEventListener('pointerleave', () => {
    gsap.to(pv, { opacity: 0, scale: 0.6, duration: 0.4, ease: 'power3.in' });
    vids.forEach((v) => v.pause());
    active = -1;
  });
  list.addEventListener('pointermove', (e) => {
    xTo(e.clientX + 40);
    yTo(e.clientY - 170);
    rot(gsap.utils.clamp(-8, 8, (e.clientX - lastX) * 0.6));
    lastX = e.clientX;
  });
  rows.forEach((row, i) => row.addEventListener('pointerenter', () => setActive(+row.dataset.preview)));
}

/* ---------------------------------------------------------------
   9. 04 How we work: the track slides sideways, the rail draws, steps light up
---------------------------------------------------------------- */
function buildProcess() {
  const track = $('.process__track');
  const rail = $('.process__rail i');
  const steps = $$('.step');
  const light = (p) => steps.forEach((s, i) => s.classList.toggle('is-on', p >= i / steps.length - 0.02));
  if (reduced) { steps.forEach((s) => s.classList.add('is-on')); gsap.set(rail, { scaleX: 1, scaleY: 1 }); return; }
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '.process', pin: '.process__pin', start: 'top top',
        end: () => '+=' + (dist() + innerHeight * 0.6), scrub: 1, invalidateOnRefresh: true,
        onUpdate: (s) => light(s.progress),
      },
    });
    tl.to(track, { x: () => -dist(), ease: 'none', duration: 1 }, 0)
      .to(rail, { scaleX: 1, ease: 'none', duration: 1 }, 0);
  });
  mm.add('(max-width: 900px)', () => {
    gsap.to(rail, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: track, start: 'top 70%', end: 'bottom 70%', scrub: true },
    });
    steps.forEach((s) => ScrollTrigger.create({
      trigger: s, start: 'top 75%', onToggle: (st) => s.classList.toggle('is-on', st.isActive || st.progress > 0),
      end: 'max',
    }));
  });
}

/* ---------------------------------------------------------------
   10. 05 The numbers: count up and draw the line as each one arrives
---------------------------------------------------------------- */
function buildNumbers() {
  $$('.stat').forEach((stat) => {
    const count = $('.count', stat);
    const svg = $('.spark', stat);
    if (reduced) { countUp(count); return; }
    gsap.set(svg, { '--draw': 1, '--area': 0 });
    gsap.from([$('.stat__label', stat), $('.stat__num', stat), $('.stat__foot', stat)], {
      opacity: 0, y: 40, duration: 1.2, stagger: 0.08, ease: 'expo.out',
      scrollTrigger: { trigger: stat, start: 'top 82%', once: true },
    });
    ScrollTrigger.create({
      trigger: stat, start: 'top 75%', once: true,
      onEnter: () => {
        countUp(count);
        gsap.to(svg, { '--draw': 0, duration: 1.8, ease: 'power2.inOut' });
        gsap.to(svg, { '--area': 1, duration: 1, delay: 1.2, ease: 'power1.out' });
      },
    });
  });
  // the marquee only runs while it is on screen
  const lists = $$('.marquee ul');
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onToggle: (s) => lists.forEach((l) => { l.style.animationPlayState = s.isActive ? 'running' : 'paused'; }),
  });
}

/* ---------------------------------------------------------------
   11. 06 Contact: a short brief, checked in the browser.
   PLACEHOLDER: nothing is sent yet. Wire an endpoint (Formspree etc.) in send().
---------------------------------------------------------------- */
function buildContact() {
  const form = $('.brief');
  const done = $('.brief__done');
  const err = $('.brief__error');
  const send = async (data) => { /* TODO: POST data to the real endpoint */ return data; };
  form.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('is-bad'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.elements.name, email = form.elements.email;
    const bad = [];
    if (!name.value.trim()) bad.push(name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) bad.push(email);
    form.querySelectorAll('.field').forEach((f) => f.classList.remove('is-bad'));
    bad.forEach((el) => el.closest('.field').classList.add('is-bad'));
    if (!form.querySelector('input[name="budget"]:checked')) {
      err.textContent = bad.length ? 'Add your name, a valid email and a budget' : 'Pick a budget range';
      (bad[0] || form.querySelector('input[name="budget"]')).focus();
      return;
    }
    if (bad.length) { err.textContent = 'Add your name and a valid email'; bad[0].focus(); return; }
    err.textContent = '';
    await send(new FormData(form));
    const swap = () => { form.hidden = true; done.hidden = false; ScrollTrigger.refresh(); };
    if (reduced) return swap();
    gsap.to(form, { opacity: 0, y: -20, duration: 0.5, ease: 'power2.in', onComplete: () => {
      swap();
      gsap.from(done.children, { opacity: 0, y: 30, duration: 1, stagger: 0.1, ease: 'expo.out' });
    } });
  });

  if (reduced) return;
  // closing line rises word by word; the giant wordmark slides up as the page ends
  const title = $('.contact__title');
  splitWords(title);
  gsap.from($$('.w', title), {
    yPercent: 110, opacity: 0, rotationX: -40, duration: 1.3, stagger: 0.06, ease: 'expo.out',
    scrollTrigger: { trigger: title, start: 'top 80%', once: true },
  });
  gsap.fromTo('.footer__mark', { yPercent: 40, opacity: 0.2 }, {
    yPercent: 0, opacity: 1, ease: 'none',
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
  });
}

buildReel();
buildWork();
buildServices();
buildProcess();
buildNumbers();
buildContact();
buildCursor();
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => ScrollTrigger.refresh(), 250); });
