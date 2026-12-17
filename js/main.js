// Aesthetic Edge v2: the reel.
// Lenis runs on the GSAP ticker; one pinned ScrollTrigger timeline turns
// the video ring, reveals and retires each line of text, then pulls the
// camera out of the ring.
import { initRing, ring } from './ring.js';
import { initAmbient } from './ambient.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// optional effects, listed on <body data-fx="..."> (or ?fx=a,b while testing)
const fxParam = new URLSearchParams(location.search).get('fx');
const FX = new Set((fxParam ?? document.body.dataset.fx ?? '').split(/[ ,]+/).filter(Boolean));
document.body.dataset.fx = [...FX].join(' ');
if (!FX.has('street')) document.querySelector('.street')?.remove();
const mobile = () => window.matchMedia('(max-width: 760px)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const REELS = [
  'Lumé — injectables clinic', 'Always-on social', 'Performance ads — skincare',
  'Atelier Skin — skin clinic', 'Golden Hour — med spa', 'Halo Aesthetics — laser launch',
  'Doctor series — clinic content', 'Coastal Skin — serums',
];

/* ---------------------------------------------------------------
   1. Smooth scroll
---------------------------------------------------------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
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
const lens = { v: 0 };
let lensNow = '';
gsap.ticker.add(() => {
  const px = lens.v * (mobile() ? 3 : 7);
  const f = px > 0.15 ? 'blur(' + px.toFixed(1) + 'px)' : '';
  if (f !== lensNow) { lensNow = f; canvas.style.filter = f; }
  ring.rot = spin.scroll + spin.intro;
  canvas.style.opacity = ring.fade;
  reel?.frame();
  if (ring.focus !== shown) {
    shown = ring.focus;
    nowEl.textContent = `Campaign ${String(shown + 1).padStart(2, '0')} — ${REELS[shown]}`;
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
// Written text: letters appear one by one behind a caret, without moving the layout
function typeIn(el, speed = 0.03, delay = 0) {
  if (reduced || !el) return;
  if (!el._tc) {
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const word = document.createElement('span');
          word.className = 'tw';
          [...part].forEach((ch) => { const c = document.createElement('span'); c.className = 'tc'; c.textContent = ch; word.appendChild(c); });
          frag.appendChild(word);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    });
    walk(el);
    el._tc = $$('.tc', el);
  }
  const cs = el._tc;
  gsap.killTweensOf(cs);
  el._caretOff?.kill();
  cs.forEach((c) => c.classList.remove('is-caret'));
  gsap.set(cs, { opacity: 0 });
  gsap.to(cs, {
    opacity: 1, duration: 0.01, ease: 'none', delay,
    stagger: { each: speed, onStart() { cs.forEach((c) => c.classList.remove('is-caret')); this.targets()[0].classList.add('is-caret'); } },
    onComplete: () => { el._caretOff = gsap.delayedCall(1.4, () => cs.forEach((c) => c.classList.remove('is-caret'))); },
  });
}
// A pen stroke drawn under the last word of the italic phrase
function swash(title, delay = 0) {
  const ws = $$('em .w', title);
  const w = ws[ws.length - 1];
  if (!w || reduced) return;
  w.insertAdjacentHTML('beforeend', '<svg class="swash" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 9 C 22 3, 44 13, 62 7 S 90 3, 98 8" pathLength="1"/></svg>');
  gsap.fromTo($('.swash path', w), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, delay, ease: 'power2.inOut' });
}
// After it lands, a title keeps breathing: every word drifts on its own
function alive(title) {
  $$('.w', title).forEach((w, i) => w.style.setProperty('--i', i));
  title.classList.add('is-alive');
}
$$('.beat__title').forEach(splitWords);
const beats = $$('.beat');
const parts = (b) => $$('.w, .kicker, .btn', b);
gsap.set(beats.slice(1).map(parts).flat(), { opacity: 0 });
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
// Under the entrance cover, draw one small film the way the stage draws it and one line of blurred type.
// The graphics card prepares those effects there, while nothing is scrolling, instead of on first sight.
function warmUp() {
  const box = document.createElement('div');
  box.className = 'warm';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div class="stage__frame"><video class="stage__video" muted loop playsinline></video></div><p class="warm__type">Aesthetic</p>';
  const v = box.querySelector('video');
  v.muted = true;
  v.src = 'media/tile0.mp4';
  // one data card too, drawn the way the chapters draw theirs
  const card = $('.work .float');
  if (card) { const c = card.cloneNode(true); c.removeAttribute('style'); c.classList.add('is-in', 'warm__card'); box.appendChild(c); }
  // and a small copy of the street, so its gradients and masks are known before the scroll reaches them
  const st = $('.street__pin');
  if (st) { const c = st.cloneNode(true); c.className = 'street__pin warm__street'; c.querySelectorAll('video').forEach((x) => x.remove()); c.removeAttribute('style'); c.querySelectorAll('[style]').forEach((x) => x.removeAttribute('style')); box.appendChild(c); }
  document.body.appendChild(box);
  v.play().catch(() => {});
  const t1 = setTimeout(() => v.classList.add('is-on'), 350);
  const t2 = setTimeout(() => v.classList.remove('is-on'), 1700);
  return () => { clearTimeout(t1); clearTimeout(t2); v.pause(); v.removeAttribute('src'); v.load(); box.remove(); };
}
/* silk ribbon: one band of silk runs down the page, twists as it flows and ties the chapters together */
function buildFiber() {
  if (!FX.has('fiber')) return;
  const c = document.createElement('canvas');
  c.className = 'fiber';
  c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  const g = c.getContext('2d');
  let W = 0, H = 0, vel = 0, dark = 1;
  const size = () => {
    if (innerWidth === W && (c.clientHeight === H || matchMedia('(pointer: coarse)').matches)) return; // on phones width only: the address bar must not clear the canvas
    const d = Math.min(devicePixelRatio, 1.5);
    W = innerWidth; H = c.clientHeight;
    c.width = W * d; c.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const spineAt = (y, sy, t) => { const u = (y + sy) * 0.0009; return W * (0.5 + 0.34 * Math.sin(u * 2.1 + 0.6 + t * 0.05) * Math.cos(u * 0.7)); };
  const STEP = 10;
  const draw = (t) => {
    if (!reduced && document.body.classList.contains('is-loading')) return;
    const sy = lenis ? lenis.scroll : scrollY;
    vel += (Math.min(Math.abs(lenis?.velocity ?? 0), 70) - vel) * 0.06;
    // light chapters get a darker silk, dark ones a pale, pearly one
    const bg = (document.body.style.backgroundColor.match(/[\d.]+/g) || [5, 5, 6]).map(Number);
    dark += ((bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 < 150 ? 1 : 0) - dark) * 0.08;
    const mix = (a, b) => a.map((v, i) => Math.round(b[i] + (v - b[i]) * dark)).join(', ');
    const lit = mix([255, 232, 226], [120, 78, 70]), shade = mix([196, 178, 214], [70, 52, 58]);
    // in after the reel, gone before the last screens
    const left = Math.max(0, document.documentElement.scrollHeight - innerHeight - sy) / H;
    const vis = ss(0.5, 1.3, sy / H) * ss(1.2, 2.4, left);
    g.clearRect(0, 0, W, H);
    if (vis < 0.01) return;
    const hw = (mobile() ? 26 : 54) * (1 + vel * 0.004); // half the width of the band
    let prev = null;
    for (let y = -STEP * 2; y <= H + STEP * 2; y += STEP) {
      const u = (y + sy) * 0.0009;
      const x = spineAt(y, sy, t);
      const s = Math.sin(u * 5.2 + t * 0.35); // the twist: -1..1, the band turns through edge-on at 0
      const lean = Math.cos(u * 3.1 + t * 0.2) * 0.35; // the band rarely lies flat across the page
      const cur = { a: [x - hw * s, y - hw * s * lean], b: [x + hw * s, y + hw * s * lean], s };
      if (prev) {
        const face = Math.abs((prev.s + cur.s) / 2); // face-on catches the light, edge-on goes thin and dark
        const col = face > 0.55 ? lit : shade;
        g.fillStyle = 'rgba(' + col + ', ' + ((0.05 + 0.16 * face) * vis).toFixed(3) + ')';
        g.beginPath();
        g.moveTo(prev.a[0], prev.a[1]); g.lineTo(prev.b[0], prev.b[1]); g.lineTo(cur.b[0], cur.b[1]); g.lineTo(cur.a[0], cur.a[1]);
        g.closePath(); g.fill();
      }
      prev = cur;
    }
    // a fine sheen along one edge
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(' + lit + ', ' + (0.42 * vis).toFixed(3) + ')';
    g.beginPath();
    for (let y = -STEP * 2; y <= H + STEP * 2; y += STEP) {
      const u = (y + sy) * 0.0009;
      const s = Math.sin(u * 5.2 + t * 0.35), lean = Math.cos(u * 3.1 + t * 0.2) * 0.35;
      const px = spineAt(y, sy, t) + hw * s, py = y + hw * s * lean;
      if (y === -STEP * 2) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  };
  size();
  addEventListener('resize', size);
  if (reduced) { draw(0); addEventListener('scroll', () => draw(0), { passive: true }); }
  else gsap.ticker.add(draw);
}
function intro() {
  const loaded = whenReady();
  // measuring every scroll position is heavy: `later` moves it off the moving frames of the entrance
  const start = (later) => {
    document.body.classList.remove('is-loading');
    lenis?.start();
    if (later === true) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => ScrollTrigger.refresh()), 2600);
    else ScrollTrigger.refresh();
  };
  const land = (tl, at) => tl
    .to(spin, { intro: 0, duration: 2.6, ease: 'expo.out' }, at)
    .to(parts(beats[0]), { opacity: 1, yPercent: 0, duration: 1.3, stagger: 0.06, ease: 'expo.out' }, '<0.4')
    .from('.wordmark, .nav__meta, .nav .btn, .intro__hud, .intro__cue', { opacity: 0, duration: 1.2, ease: 'power2.out' }, '<0.5');
  const loader = $('.loader');
  if (reduced) {
    loaded.then(() => { loader.remove(); $('.loader-wash')?.remove(); start(); land(gsap.timeline(), 0); });
    return;
  }
  const cool = warmUp();
  const name = $('.loader__name'), tag = $('.loader__tag');
  // split the name into letters that rise into place
  $$('.ln', name).forEach((part) => {
    const text = part.textContent;
    part.textContent = '';
    [...text].forEach((ch) => { const s = document.createElement('span'); s.className = 'lc'; s.textContent = ch; part.appendChild(s); });
  });
  // the reel plays behind the cover from the first frame, so the letters open onto moving film
  videos.forEach((v) => v.play().catch(() => {}));
  // the camera goes through the upright of the E in "Edge"
  const door = () => {
    const e = $('b .lc', name).getBoundingClientRect(), n = name.getBoundingClientRect();
    return (e.left + e.width * 0.2 - n.left) + 'px ' + (e.top + e.height * 0.52 - n.top) + 'px';
  };
  ring.boost = 1;
  spin.intro = 1.7;
  // the film fades up inside the letters once its first pictures are decoded, instead of popping in tile by tile
  ring.fade = 0;
  ring.lift = 1;
  const pics = videos.map((v) => { const im = new Image(); im.src = v.getAttribute('poster'); return im.decode().catch(() => {}); });
  const filmIn = Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 2500))])
    .then(() => new Promise((done) => gsap.to(ring, { fade: 1, duration: 1.8, ease: 'power2.inOut', delay: 0.35, onComplete: done })));
  const tl = gsap.timeline();
  tl.to(spin, { intro: 0.9, duration: 2.4, ease: 'none' }, 0)
    .to($$('.lc', name), { y: 0, duration: 1.1, stagger: 0.04, ease: 'expo.out' }, 0.15)
    .add(() => typeIn(tag, 0.04), 0.9)
    .to({}, { duration: 0.9 }, 1.5)
    .add(() => {
      tl.pause();
      Promise.all([loaded, filmIn]).then(() => tl.resume());
    })
    .addLabel('open')
    .add(cool, 'open')
    .to(tag, { opacity: 0, duration: 0.3, ease: 'power2.out' }, 'open')
    .to('.loader-wash', { opacity: 0, duration: 0.7, ease: 'power2.in' }, 'open+=0.1')
    .set(name, { transformOrigin: door }, 'open')
    .to(name, { scale: 90, duration: 1.7, ease: 'power3.in' }, 'open+=0.05')
    .to(loader, { opacity: 0, duration: 0.55, ease: 'power1.in' }, 'open+=1.2')
    .add(() => start(true), 'open+=1.1')
    .add(() => { loader.remove(); $('.loader-wash')?.remove(); }, 'open+=1.8');
  tl.to(ring, { boost: 0, duration: 1.6, ease: 'power2.inOut' }, 'open+=1.1');
  tl.to(ring, { lift: 0, duration: 1.5, ease: 'power2.inOut' }, 'open+=0.2');
  land(tl, 'open+=1.25');
}
(document.fonts?.ready || Promise.resolve()).then(intro);

/* ---------------------------------------------------------------
   5. The journey through the reel (one pinned, scrubbed timeline)
---------------------------------------------------------------- */
function buildReel() {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.intro', pin: '.intro__pin', start: 'top top', end: () => '+=' + window.innerHeight * 3,
      scrub: reduced ? true : 0.5, invalidateOnRefresh: true,
      onUpdate: (s) => {
        const b = s.progress < 0.15 ? 0 : s.progress < 0.67 ? 1 : 2;
        $('[data-beat]').textContent = String(b + 1).padStart(2, '0');
      },
      onToggle: (s) => reel?.setActive(s.isActive || s.progress < 1),
    },
  });

  // the ring keeps turning through the whole journey
  tl.to(spin, { scroll: -Math.PI * 1.35, duration: 1 }, 0)
    .to('.hud__progress b i', { scaleX: 1, duration: 1 }, 0)
    .to('.intro__cue', { opacity: 0, duration: 0.04 }, 0);

  // every line arrives and leaves in its own way: it falls, condenses out of
  // a cloud, blows in on the wind, or drifts apart
  const IN = 0.09, OUT = 0.08;
  const soft = mobile();
  const blur = (px) => (soft ? 'blur(0px)' : 'blur(' + px + 'px)');
  const R = gsap.utils.random;
  const vh = () => window.innerHeight;
  const SHOWN = { opacity: 1, x: 0, y: 0, yPercent: 0, rotationX: 0, rotation: 0, skewX: 0, scale: 1, filter: 'blur(0px)' };
  const POSE = { x: 0, y: 0, yPercent: 0, rotationX: 0, rotation: 0, skewX: 0, scale: 1 };
  const gone = (o) => ({ ...SHOWN, opacity: 0, ...o });
  const ft = (els, from, to, at) => tl.fromTo(els, from, { immediateRender: false, ...to }, at);
  const words = (b) => $$('.w', b);
  const extras = (b) => $$('.kicker, .btn', b);
  const extrasIn = (b, at) => ft(extras(b), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: IN, ease: 'power2.out' }, at + IN * 0.4);
  const extrasOut = (b, at) => ft(extras(b), { opacity: 1, y: 0 }, { opacity: 0, y: -16, duration: OUT * 0.6, ease: 'power1.in' }, at);
  // while a line is on screen the reel drains to black and white
  const mono = (at, v) => tl.to(ring, { mono: v, duration: 0.05, ease: 'power1.inOut' }, at);

  const ARRIVE = {
    // settles down from just above, coming into focus
    fall: (b, at) => ft(words(b), gone({ y: -46, filter: blur(10) }),
      { ...SHOWN, duration: IN, stagger: IN / 10, ease: 'power3.out' }, at),
    // condenses out of a soft haze
    cloud: (b, at) => ft(words(b), gone({ scale: 1.12, x: () => R(-18, 18), filter: blur(16) }),
      { ...SHOWN, duration: IN, stagger: { each: IN / 14, from: 'center' }, ease: 'power2.out' }, at),
    // glides in from the side
    wind: (b, at) => ft(words(b), gone({ x: 70, filter: blur(6) }),
      { ...SHOWN, duration: IN, stagger: IN / 10, ease: 'power3.out' }, at),
    // eases forward out of the depth
    depth: (b, at) => ft(words(b), gone({ scale: 0.9, y: 30, filter: blur(8) }),
      { ...SHOWN, duration: IN, stagger: IN / 10, ease: 'power3.out' }, at),
  };
  const LEAVE = {
    // lifts and thins out like a cloud
    cloud: (b, at) => ft(words(b), SHOWN, gone({ scale: 1.14, x: () => R(-22, 22), y: -30, filter: blur(18),
      duration: OUT, stagger: { each: OUT / 14, from: 'edges' }, ease: 'power1.in' }), at),
    // sinks away softly
    fall: (b, at) => ft(words(b), SHOWN, gone({ y: 50, filter: blur(10), duration: OUT, stagger: OUT / 10, ease: 'power2.in' }), at),
    // glides off to the other side
    wind: (b, at) => ft(words(b), SHOWN, gone({ x: -70, filter: blur(8), duration: OUT, stagger: OUT / 10, ease: 'power2.in' }), at),
    // lifts up and away
    roll: (b, at) => ft(words(b), SHOWN, gone({ yPercent: -45, filter: blur(6), duration: OUT, stagger: OUT / 10, ease: 'power2.in' }), at),
  };
  function vw() { return window.innerWidth; }

  LEAVE.cloud(beats[0], 0.05);
  extrasOut(beats[0], 0.05);
  [[1, 0.15, 0.47, 'cloud', 'wind']].forEach(([i, a, z, how, out]) => {
    ARRIVE[how](beats[i], a);
    mono(a, 1);
    LEAVE[out](beats[i], z);
    mono(z, 0);
  });
  // close-up: while a line holds, the camera pushes in on its key words,
  // the rest of the line falls away and the reel behind goes softly out of focus
  const box = (b) => {
    // where the italic phrase sits inside its line, ignoring any transform in flight
    const ws = $$('em .w', b);
    let l = Infinity, t = Infinity, r = -Infinity, btm = -Infinity;
    ws.forEach((w) => {
      let x = 0, y = 0, n = w;
      while (n && n !== b) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + w.offsetWidth); btm = Math.max(btm, y + w.offsetHeight);
    });
    return { cx: (l + r) / 2, cy: (t + btm) / 2, w: r - l };
  };
  const closeUp = (b, at, back) => {
    const key = $$('em .w', b);
    const rest = words(b).filter((w) => !key.includes(w));
    const zoom = () => Math.max(1.15, Math.min(1.85, (vw() * 0.86) / Math.max(1, box(b).w)));
    const origin = () => { const o = box(b); return o.cx + 'px ' + o.cy + 'px'; };
    const D = 0.05, U = 0.027;
    const dx = () => b.offsetWidth / 2 - box(b).cx, dy = () => b.offsetHeight / 2 - box(b).cy;
    ft(b, { scale: 1, x: 0, y: 0, transformOrigin: origin }, { scale: zoom, x: dx, y: dy, transformOrigin: origin, duration: D, ease: 'power2.inOut' }, at);
    ft(rest, { opacity: 1, filter: 'blur(0px)' }, { opacity: 0.08, filter: blur(8), duration: D, ease: 'power2.inOut' }, at);
    ft(lens, { v: 0 }, { v: 1, duration: D, ease: 'power2.inOut' }, at);
    ft(b, { scale: zoom, x: dx, y: dy }, { scale: 1, x: 0, y: 0, duration: U, ease: 'power2.inOut' }, back);
    ft(rest, { opacity: 0.08, filter: blur(8) }, { opacity: 1, filter: 'blur(0px)', duration: U, ease: 'power2.inOut' }, back);
    ft(lens, { v: 1 }, { v: 0, duration: U, ease: 'power2.inOut' }, back);
  };
  closeUp(beats[1], 0.29, 0.425);

  tl.fromTo(ring, { textDim: 1 }, { textDim: 0.35, duration: 0.14, immediateRender: false }, 0.05);

  // the camera pulls back out through the ring; the last line lands
  tl.to(ring, { out: 1, duration: 0.3, ease: 'power2.inOut' }, 0.56)
    .to(ring, { textDim: 0.9, duration: 0.14 }, 0.66);
  ARRIVE.depth(beats[2], 0.67);
  extrasIn(beats[2], 0.7);
  tl.to('.intro__hud', { opacity: 0, duration: 0.05 }, 0.92);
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
      if (on && !reduced) v.play().catch(() => {}); else v.pause();
    });
    glows.forEach((g, k) => g.classList.toggle('is-on', k === i));
    ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
    nowEl.textContent = String(i + 1).padStart(2, '0');
    typeIn($('.case__line', cases[i]), 0.022, 0.35);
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
  // the first case is written when the reader actually reaches it
  ScrollTrigger.create({ trigger: cases[0], start: 'top 75%', once: true, onEnter: () => typeIn($('.case__line', cases[current]), 0.022, 0.2) });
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
      '--line-s': 1, duration: 1.4, stagger: 0.08, ease: 'expo.out', clearProps: 'transform',
      scrollTrigger: { trigger: '.svc-list', start: 'top 80%', once: true },
    });
    gsap.from($$('.svc__head', document), {
      opacity: 0, y: 30, duration: 1.1, stagger: 0.08, ease: 'expo.out', clearProps: 'transform',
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
let processHook = () => {};
function buildProcess() {
  const track = $('.process__track');
  const rail = $('.process__rail i');
  const steps = $$('.step');
  const light = (p) => steps.forEach((s, i) => {
    const on = p >= i / steps.length - 0.02;
    if (on && !s._typed) { s._typed = true; typeIn($('.step__line', s), 0.018, 0.2); }
    s.classList.toggle('is-on', on);
  });
  if (reduced) { steps.forEach((s) => s.classList.add('is-on')); gsap.set(rail, { scaleX: 1, scaleY: 1 }); return; }
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    ScrollTrigger.create({
      trigger: track, start: 'top 78%', once: true,
      onEnter: () => steps.forEach((s, i) => gsap.delayedCall(i * 0.16, () => s.classList.add('is-on'))),
    });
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
  const face = $('.face');
  if (face && !reduced) {
    gsap.set($$('.fl', face), { strokeDashoffset: 1 });
    gsap.set($$('.fg, .ft, .fp', face), { opacity: 0 });
    gsap.timeline({ scrollTrigger: { trigger: '.stats', start: 'top 72%', once: true } })
      .to($$('.fl', face), { strokeDashoffset: 0, duration: 1.7, stagger: 0.07, ease: 'power2.inOut' })
      .to($$('.fg, .ft', face), { opacity: 1, duration: 0.8, stagger: 0.08 }, '-=1.6')
      .to($$('.fp', face), { opacity: 1, duration: 0.5, stagger: 0.14 }, '-=1');
  }
  $$('.stat').forEach((stat) => {
    const count = $('.count', stat);
    const svg = $('.spark', stat);
    if (reduced) { (FX.has('flap') ? flapTo : countUp)(count); return; }
    gsap.set(svg, { '--draw': 1, '--area': 0 });
    gsap.from([$('.stat__label', stat), $('.stat__num', stat), $('.stat__foot', stat)], {
      opacity: 0, y: 40, duration: 1.2, stagger: 0.08, ease: 'expo.out', clearProps: 'transform',
      scrollTrigger: { trigger: stat, start: 'top 82%', once: true },
    });
    ScrollTrigger.create({
      trigger: stat, start: 'top 75%', once: true,
      onEnter: () => {
        (FX.has('flap') ? flapTo : countUp)(count);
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
    yPercent: 110, opacity: 0, rotationX: -40, duration: 1.3, stagger: 0.06, ease: 'expo.out', clearProps: 'transform',
    scrollTrigger: { trigger: title, start: 'top 80%', once: true },
  });
  gsap.fromTo('.footer__mark', { yPercent: 40, opacity: 0.2 }, {
    yPercent: 0, opacity: 1, ease: 'none',
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
  });
}

/* ---------------------------------------------------------------
   12. Flowing tones: the page colour blends from chapter to chapter
---------------------------------------------------------------- */
const TONES = {
  dark: ['#050506', '#eeebe5', '#a5a29c', '#66645f', 'rgba(238,235,229,.12)'],
  warm: ['#110c09', '#f2e9de', '#b5a594', '#7a6b5d', 'rgba(242,233,222,.13)'],
  paper: ['#ebe6dd', '#100f0d', '#4b4842', '#8d887f', 'rgba(16,15,13,.14)'],
  poster: ['#ead9d1', '#1c1412', '#4d3a35', '#8f7770', 'rgba(28,20,18,.16)'], // blush, the colour of the clinic world
  blue: ['#060a11', '#e5ebf2', '#93a0ae', '#5a6674', 'rgba(150,185,220,.15)'],
};
const CHAPTERS = [
  ['.intro', 'dark', 'Intro'], ['.work', 'warm', 'Work'], ['.street', 'dark', 'Street'],
  ['.services', FX.has('poster') ? 'poster' : 'paper', 'Services'], ['.process', FX.has('print') ? 'paper' : 'blue', 'Process'], ['.numbers', 'dark', 'Numbers'], ['.contact', 'dark', 'Contact'],
];
const toRGBA = (c) => {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
  return c.match(/[\d.]+/g).map(Number);
};
function buildTones() {
  const list = CHAPTERS.map(([s, t]) => ({ el: $(s), c: TONES[t].map(toRGBA) })).filter((x) => x.el);
  const VARS = ['--bg', '--ink', '--ink-2', '--ink-3', '--line'];
  const css = (c) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${+c[3].toFixed(3)})`;
  const paint = (el, cols) => { const key = cols.join('|'); if (el._tone === key) return; el._tone = key; VARS.forEach((v, i) => el.style.setProperty(v, cols[i])); };
  // every chapter starts in its own colours; the document itself keeps the defaults
  list.forEach((x) => paint(x.el, x.c.map(css)));
  const chrome = $$('.nav, .cursor');
  let last = '';
  let sts = [];
  const apply = () => {
    let k = 0, p = 0;
    sts.forEach((st, i) => { if (st.progress > 0) { k = i + 1; p = st.progress; } });
    const a = list[Math.max(0, k - 1)].c, b = list[k].c, t = k ? p : 0;
    // the page colour is one element, so it blends on every frame
    document.body.style.backgroundColor = css(a[0].map((v, j) => v + (b[0][j] - v) * t));
    // the text colours are inherited by a whole chapter: changing them restyles every element in it,
    // so they move in eight steps across the seam instead of on every frame
    const tq = Math.round(t * 8) / 8;
    const out = a.map((ca, i) => css(ca.map((v, j) => v + (b[i][j] - v) * tq)));
    const key = out.join('|') + k;
    if (key === last) return;
    last = key;
    paint(list[Math.max(0, k - 1)].el, out);
    paint(list[k].el, out);
    // the chapter after that waits in the tone this seam ends on, which is where its own seam starts: nothing pops, and it is restyled once
    if (list[k + 1]) paint(list[k + 1].el, b.map(css));
    chrome.forEach((el) => paint(el, out));
    // chapters away from the seam go back to their own colours
    list.forEach((x, i) => { if (Math.abs(i - k) > 1) paint(x.el, x.c.map(css)); });
  };
  sts = list.slice(1).map((x) => ScrollTrigger.create({ trigger: x.el, start: 'top 70%', end: 'top 15%', onUpdate: apply, onRefresh: apply }));
  apply();
}

/* ---------------------------------------------------------------
   14. Floating captions: drift with the scroll, numbers tick while on screen
---------------------------------------------------------------- */
function buildFloats() {
  const floats = $$('.float');
  const fine = window.matchMedia('(pointer: fine)').matches;
  // each numeric caption becomes a small dashboard card: label, change, value, trend line
  const minis = [];
  floats.forEach((f, n) => {
    const inner = f.firstElementChild;
    const b = $('b[data-live="count"], b[data-live="jitter"]', inner);
    if (!b) return;
    const label = [...inner.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(' ').trim();
    const up = (2.1 + ((n * 3.7) % 9)).toFixed(1);
    inner.classList.add('fcard');
    inner.innerHTML = '<span class="fcard__top"><i></i><span>' + label + '</span><em class="fcard__delta">&#9650; ' + up + '%</em></span>'
      + '<span class="fcard__row"></span><span class="fcard__foot"><span>Last 24h</span><span>Live</span></span>';
    const row = $('.fcard__row', inner);
    row.appendChild(b);
    row.insertAdjacentHTML('beforeend', '<svg class="fcard__spark" viewBox="0 0 80 26" preserveAspectRatio="none"><path class="fs-area"/><path class="fs-line"/></svg>');
    const vals = [];
    let v = 10;
    for (let i = 0; i < 18; i++) { v += 0.6 + Math.sin(i * 1.3 + n) * 1.6 + ((i * 7 + n * 5) % 5) * 0.35; vals.push(v); }
    minis.push({ f, line: $('.fs-line', inner), area: $('.fs-area', inner), vals, cur: null });
  });
  const miniYs = (vals) => { const lo = Math.min(...vals), r = (Math.max(...vals) - lo) || 1; return vals.map((x) => 23 - ((x - lo) / r) * 20); };
  const miniDraw = (m, ys) => {
    const dx = 80 / (ys.length - 1);
    const d = ys.map((y, i) => (i ? 'L' : 'M') + (i * dx).toFixed(1) + ' ' + y.toFixed(1)).join(' ');
    m.line.setAttribute('d', d);
    m.area.setAttribute('d', d + ' L80 26 L0 26 Z');
  };
  minis.forEach((m) => { m.cur = miniYs(m.vals); miniDraw(m, m.cur); });
  if (!reduced && minis.length) setInterval(() => {
    if (document.hidden) return;
    minis.forEach((m) => {
      if (!m.f.classList.contains('is-in')) return;
      m.vals.push(m.vals[m.vals.length - 1] + 0.5 + (Math.random() - 0.4) * 3);
      m.vals.shift();
      const from = m.cur.slice(), to = miniYs(m.vals), o = { t: 0 };
      gsap.to(o, { t: 1, duration: 1.8, ease: 'sine.inOut', onUpdate: () => { m.cur = from.map((y, i) => y + (to[i] - y) * o.t); miniDraw(m, m.cur); } });
    });
  }, 1800);
  floats.forEach((f, i) => {
    const inner = f.firstElementChild;
    inner.style.setProperty('--t', (8 + (i * 1.7) % 5).toFixed(1) + 's');
    if (reduced) { f.classList.add('is-in'); return; }
    gsap.to(f, {
      y: () => -f.dataset.depth * 110, ease: 'none',
      scrollTrigger: { trigger: f.closest('section'), start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
    });
  });
  // captions lean away from the cursor, nearer ones more
  if (!reduced && fine) {
    const movers = floats.map((f) => ({ d: +f.dataset.depth, x: gsap.quickTo(f, 'x', { duration: 1.4, ease: 'power3' }) }));
    window.addEventListener('pointermove', (e) => {
      const k = e.clientX / window.innerWidth - 0.5;
      movers.forEach((m) => m.x(-k * 46 * m.d));
    }, { passive: true });
  }

  const live = $$('[data-live]');
  const seen = new Set();
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const fmt = (el, v) => {
    const kind = el.dataset.live;
    if (kind === 'count') return Math.round(v).toLocaleString('en-US');
    return v.toFixed(+el.dataset.dec) + el.dataset.suf;
  };
  // numbers glide to their next value instead of jumping
  const glide = (el, to, dur) => {
    const o = { v: el._v ?? 0 };
    el._v = to;
    el._tw?.kill();
    el._tw = gsap.to(o, { v: to, duration: dur, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(el, o.v); } });
  };
  // a caption loads when it comes into view: the frame wipes in, the figure runs up from zero
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const f = e.target;
    f.classList.toggle('is-in', e.isIntersecting);
    $$('[data-live]', f).forEach((el) => {
      if (!e.isIntersecting) { seen.delete(el); return; }
      seen.add(el);
      const kind = el.dataset.live;
      if (kind === 'count' || kind === 'jitter') { const to = el._v || +el.dataset.v; el._v = 0; glide(el, to, 1.6); }
    });
  }), { threshold: 0.6 });
  if (!reduced) floats.forEach((f) => io.observe(f)); else live.forEach((el) => seen.add(el));
  const tick = () => seen.forEach((el) => {
    const kind = el.dataset.live;
    if (kind === 'clock') el.textContent = clock.format(new Date());
    else if (kind === 'count') glide(el, el._v + Math.round(5 + Math.random() * 55), 0.85);
    else if (kind === 'jitter') glide(el, +el.dataset.v + (Math.random() - 0.5) * (+el.dataset.dec ? 0.3 : 3), 0.85);
  });
  $$('[data-live="clock"]').forEach((el) => { el.textContent = clock.format(new Date()); });
  if (!reduced) setInterval(tick, 1000);
  const track = $('[data-live="track"]');
  const prevHook = processHook;
  processHook = (p) => { prevHook(p); if (track) track.textContent = String(Math.round(p * 100)).padStart(2, '0') + '%'; };
}

/* ---------------------------------------------------------------
   14b. Chapter titles: each one arrives its own way, with weight
---------------------------------------------------------------- */
function buildTitles() {
  if (reduced) return;
  const R = gsap.utils.random;
  const soft = mobile();
  const blur = (px) => (soft ? 'blur(0px)' : 'blur(' + px + 'px)');
  const make = (sel, fn, opt = {}) => {
    const title = $(sel);
    if (!title) return;
    splitWords(title);
    const w = $$('.w', title);
    const kicker = title.parentElement.querySelector('.kicker');
    gsap.set(w, { opacity: 0 });
    if (kicker) gsap.set(kicker, { opacity: 0 });
    ScrollTrigger.create({
      trigger: title, start: 'top 92%', once: true,
      onEnter: () => {
        if (kicker) { gsap.set(kicker, { opacity: 1 }); typeIn(kicker, 0.035); }
        fn(w);
        if (opt.swash) swash(title, 1.3);
        gsap.delayedCall(2.6, () => { alive(title); opt.then?.(title); });
      },
    });
  };
  const clean = 'transform,filter';
  // 02: the words settle down from above
  make('.work__title', (w) => gsap.fromTo(w, { opacity: 0, y: -60, filter: blur(10) },
    { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.6, stagger: 0.1, ease: 'power4.out', clearProps: clean }), { swash: true });
  // 03: blown in from the side, settles hard
  make('.services__title', (w) => gsap.fromTo(w, { opacity: 0, x: 80, skewX: 0, filter: blur(6) },
    { opacity: 1, x: 0, skewX: 0, filter: 'blur(0px)', duration: 1.6, stagger: 0.07, ease: 'power4.out', clearProps: clean }), { then: rotate });
  // 04: condenses out of a cloud
  make('.process__title', (w) => gsap.fromTo(w, { opacity: 0, scale: 1.1, x: () => R(-16, 16), y: 0, filter: blur(16) },
    { opacity: 1, scale: 1, x: 0, y: 0, filter: 'blur(0px)', duration: 1.7, stagger: { each: 0.07, from: 'center' }, ease: 'power3.out', clearProps: clean }));
  // 05: springs up and settles
  make('.numbers__title', (w) => gsap.fromTo(w, { opacity: 0, y: 60, scale: 0.96 },
    { opacity: 1, y: 0, scale: 1, duration: 1.7, stagger: 0.07, ease: 'power4.out', clearProps: clean }), { swash: true });

  // 06: kicker typed, pen stroke, idle life (the words themselves rise in buildContact)
  const ct = $('.contact__title');
  if (ct) {
    const ck = $('.contact__inner > .kicker');
    gsap.set(ck, { opacity: 0 });
    ScrollTrigger.create({ trigger: ct, start: 'top 80%', once: true, onEnter: () => {
      gsap.set(ck, { opacity: 1 }); typeIn(ck, 0.035);
      swash(ct, 1.4);
      gsap.delayedCall(2.8, () => alive(ct));
    } });
  }

  // 03: the last phrase keeps rewriting itself
  function rotate(title) {
    const em = $('em', title);
    if (!em) return;
    const PHRASES = [em.textContent.trim(), 'to be heard.', 'to be chosen.', 'to be wanted.'];
    em.innerHTML = '<span class="rot"></span><i class="rot__caret"></i>';
    const out = $('.rot', em);
    out.textContent = PHRASES[0];
    let k = 0;
    const live = () => $('.services').classList.contains('is-live') && !document.hidden;
    const write = (text, n = 0) => {
      out.textContent = text.slice(0, n);
      if (n < text.length) gsap.delayedCall(0.055 + Math.random() * 0.05, write, [text, n + 1]);
      else gsap.delayedCall(2.6, erase);
    };
    const erase = () => {
      if (!live()) { gsap.delayedCall(1, erase); return; }
      const t = out.textContent;
      if (t.length) { out.textContent = t.slice(0, -1); gsap.delayedCall(0.028, erase); }
      else { k = (k + 1) % PHRASES.length; gsap.delayedCall(0.35, write, [PHRASES[k]]); }
    };
    gsap.delayedCall(2.2, erase);
  }
}

/* ---------------------------------------------------------------
   15. Chapter voices: Swiss bars that breathe, a blueprint chart, a live dashboard
---------------------------------------------------------------- */
function buildServiceBars() {
  $$('.svc__head').forEach((head, r) => {
    const bars = document.createElement('span');
    bars.className = 'svc__bars';
    bars.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 7; i++) {
      const b = document.createElement('i');
      const h = 35 + ((i * 37 + r * 23) % 65);
      b.style.cssText = `--h:${h}%;--t:${(1.1 + ((i * 13 + r * 7) % 10) / 9).toFixed(2)}s;--dl:${(-(i * 0.37 + r * 0.21)).toFixed(2)}s`;
      bars.appendChild(b);
    }
    head.insertBefore(bars, $('.svc__icon', head));
  });
  ScrollTrigger.create({ trigger: '.services', start: 'top bottom', end: 'bottom top', toggleClass: 'is-live' });
}

function buildProcessChart() {
  const svg = $('.process__chart');
  const line = $('.pc-line', svg), area = $('.pc-area', svg), marksG = $('.pc-marks', svg);
  const track = $('.process__track');
  const steps = $$('.step');
  const VALUES = ['×1.0', '×1.6', '×2.8', '×4.2'];
  const curve = (t) => Math.pow(t, 1.7);
  let fr = [];
  const draw = () => {
    const pad = parseFloat(getComputedStyle(track).paddingLeft);
    const W = Math.max(10, track.scrollWidth - pad * 2);
    const H = svg.getBoundingClientRect().height || 90;
    svg.setAttribute('width', W);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const y = (t) => H - 6 - curve(t) * (H - 18);
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      pts.push([t * W, y(t) + Math.sin(i * 1.7) * 2.2 * (1 - t)]);
    }
    const d = pts.map(([a, b], i) => (i ? 'L' : 'M') + a.toFixed(1) + ' ' + b.toFixed(1)).join(' ');
    line.setAttribute('d', d);
    area.setAttribute('d', d + ` L${W} ${H} L0 ${H} Z`);
    fr = steps.map((s) => Math.min(1, (s.offsetLeft - pad) / W));
    const grid = [0.25, 0.5, 0.75].map((g) => `<line class="pc-grid" x1="0" x2="${W}" y1="${(H * g).toFixed(1)}" y2="${(H * g).toFixed(1)}"/>`).join('')
      + `<text class="pc-axis" x="0" y="-8">REACH INDEX · WEEKLY</text>`;
    marksG.innerHTML = grid + steps.map((s, i) => {
      const x = (fr[i] * W).toFixed(1), yy = y(fr[i]).toFixed(1);
      return `<g class="pc-mark"><circle cx="${x}" cy="${yy}" r="3.5"/><text x="${+x + 10}" y="${+yy - 8}">REACH ${VALUES[i] || ''}</text></g>`;
    }).join('');
  };
  draw();
  ScrollTrigger.addEventListener('refreshInit', draw);
  if (reduced) { line.style.strokeDashoffset = 0; $$('.pc-mark', svg).forEach((m) => m.classList.add('is-on')); return; }
  processHook = (p) => {
    // the track has moved p of the way: a mark lights when the line reaches it
    $$('.pc-mark', svg).forEach((m, i) => m.classList.toggle('is-on', p >= fr[i] - 0.01));
    const head = $('.pc-head', svg);
    const pt = line.getPointAtLength(line.getTotalLength() * Math.min(1, Math.max(0, p)));
    head.setAttribute('cx', pt.x.toFixed(1));
    head.setAttribute('cy', pt.y.toFixed(1));
    head.classList.toggle('is-on', p > 0.005 && p < 0.995);
  };
}

function buildLiveCharts() {
  const charts = $$('.stat').map((stat) => {
    const svg = $('.spark', stat);
    const lineEl = $('.spark__line', svg), areaEl = $('.spark__area', svg), dot = $('.spark__dot', svg);
    const nums = lineEl.getAttribute('d').match(/-?[\d.]+/g).map(Number);
    const vals = [];
    for (let i = 1; i < nums.length; i += 2) vals.push(64 - nums[i]);
    const label = $('.stat__label', stat);
    const liveEl = document.createElement('span');
    liveEl.className = 'stat__live';
    liveEl.textContent = '+' + (Math.random() * 0.9 + 0.05).toFixed(2) + '%';
    label.appendChild(liveEl);
    const chart = document.createElement('div');
    chart.className = 'chart';
    chart.setAttribute('aria-hidden', 'true');
    chart.innerHTML = '<div class="chart__head mono"><span>Trend</span><span class="chart__tabs"><i>7D</i><i>30D</i><i class="is-on">12M</i></span></div>'
      + '<div class="chart__plot"><span class="chart__tip mono"></span></div>'
      + '<div class="chart__axis mono"><span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Now</span></div>';
    svg.replaceWith(chart);
    $('.chart__plot', chart).prepend(svg);
    const tip = $('.chart__tip', chart);
    const cnt = $('.count', stat);
    tip.textContent = cnt.dataset.prefix + cnt.dataset.to + cnt.dataset.suffix;
    return { svg, lineEl, areaEl, dot, vals, cur: null, liveEl, tip };
  });
  const W = 240, H = 64;
  const norm = (vals) => {
    const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
    return vals.map((v) => H - 6 - ((v - lo) / r) * (H - 14));
  };
  const render = (c, ys) => {
    const dx = W / (ys.length - 1);
    const d = ys.map((y, i) => (i ? 'L' : 'M') + (i * dx).toFixed(1) + ' ' + y.toFixed(1)).join(' ');
    c.lineEl.setAttribute('d', d);
    c.areaEl.setAttribute('d', d + ` L${W} ${H} L0 ${H} Z`);
    c.dot.setAttribute('cx', W);
    c.dot.setAttribute('cy', ys[ys.length - 1].toFixed(1));
    c.tip.style.top = (ys[ys.length - 1] / H * 100).toFixed(1) + '%';
  };
  charts.forEach((c) => { c.cur = norm(c.vals); render(c, c.cur); });
  if (reduced) return;
  let on = false;
  ScrollTrigger.create({ trigger: '.stats', start: 'top bottom', end: 'bottom top', onToggle: (s) => { on = s.isActive; } });
  setInterval(() => {
    if (!on || document.hidden) return;
    charts.forEach((c, k) => {
      const last = c.vals[c.vals.length - 1];
      c.vals.push(last + 0.8 + (Math.random() - 0.42) * 7);
      c.vals.shift();
      const from = c.cur.slice(), to = norm(c.vals);
      const o = { t: 0 };
      gsap.to(o, {
        t: 1, duration: 2.4, ease: 'sine.inOut', delay: k * 0.15,
        onUpdate: () => { c.cur = from.map((y, i) => y + (to[i] - y) * o.t); render(c, c.cur); },
      });
      const p = { v: parseFloat(c.liveEl.textContent) };
      gsap.to(p, { v: Math.random() * 0.9 + 0.05, duration: 1.2, ease: 'power2.out', onUpdate: () => { c.liveEl.textContent = '+' + p.v.toFixed(2) + '%'; } });
    });
  }, 2400);
}

/* ---------------------------------------------------------------
   16. Flow: everything eases in softly and drifts a little with the scroll
---------------------------------------------------------------- */
function buildFlow() {
  if (reduced) return;
  // soft arrivals: rise, fade and come into focus, one after another
  const groups = [
    ['.services__lead'], ['.work__head > p:not(.kicker)'],
    ['.contact__lead, .contact__direct > div'], ['.brief > *'],
    ['.footer__top > *'], ['.marquee'],
  ];
  groups.forEach(([sel]) => {
    const els = $$(sel);
    if (!els.length) return;
    gsap.set(els, { opacity: 0, y: 34 });
    ScrollTrigger.batch(els, {
      start: 'top 94%', once: true,
      onEnter: (batch) => gsap.to(batch, {
        opacity: 1, y: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out', clearProps: 'transform',
      }),
    });
  });
  // slow drift: big figures and the stage move a touch slower than the page
  const drift = (sel, amt, trig) => $$(sel).forEach((el) => gsap.fromTo(el, { y: amt }, {
    y: -amt, ease: 'none',
    scrollTrigger: { trigger: trig ? el.closest(trig) : el, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
  }));
  drift('.stat__num .count', 26, '.stat');
  drift('.footer__nav', 14);
  if (!mobile()) {
    drift('.case__client', 22, '.case');
    drift('.svc-list', 18);
  }
}

/* ----------------------------------------------------------------
   Optional effects
---------------------------------------------------------------- */
// split-flap board: every character is a tile that flips through the set until it lands
function flapTo(el) {
  if (el._done) return;
  el._done = true;
  const dec = +el.dataset.decimals, to = parseFloat(el.dataset.to);
  const text = el.dataset.prefix + (dec ? to.toFixed(dec) : Math.round(to).toLocaleString('en-US')) + el.dataset.suffix;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const SET = '0123456789$%+xMB.';
  const cells = [...text].map((ch) => {
    const c = document.createElement('span');
    c.className = 'flap';
    c.setAttribute('aria-hidden', 'true');
    c.textContent = reduced ? ch : SET[Math.floor(Math.random() * SET.length)];
    el.appendChild(c);
    return c;
  });
  if (reduced) return;
  cells.forEach((c, i) => {
    let n = 7 + i * 5;
    const tick = () => {
      n--;
      c.textContent = n > 0 ? SET[Math.floor(Math.random() * SET.length)] : text[i];
      c.animate([{ transform: 'rotateX(-85deg)' }, { transform: 'rotateX(0deg)' }], { duration: 110, easing: 'ease-out' });
      if (n > 0) setTimeout(tick, 70);
    };
    setTimeout(tick, 120 + i * 60);
  });
}

// marker notes: a creative director's pen circles the figure and scribbles next to it
function buildMarker() {
  if (!FX.has('marker')) return;
  document.fonts?.load('600 30px Caveat').catch(() => {});
  const NOTES = ['in six weeks', 'zero discounts', 'bookings, not clicks'];
  $$('.case').forEach((c, i) => {
    const dd = $('.case__stats dd', c);
    if (!dd) return;
    dd.insertAdjacentHTML('beforeend',
      '<svg class="mk" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M18 64 C 20 20, 110 6, 190 10 C 262 14, 292 40, 284 70 C 274 106, 170 116, 96 110 C 40 105, 8 88, 22 52 C 30 34, 60 22, 96 18"/></svg>'
      + '<span class="mk-note" aria-hidden="true"><svg viewBox="0 0 60 40"><path pathLength="1" d="M54 34 C 36 34, 16 24, 8 6 M8 6 l -3 13 M8 6 l 12 5"/></svg>' + (NOTES[i] || '') + '</span>');
  });
}

// the street: the camera walks past three ads on a night street
function buildStreet() {
  const sec = $('.street');
  if (!sec) return;
  const world = $('.street__world', sec), far = $('.street__far', sec), near = $('.street__near', sec);
  const vids = $$('video', sec);
  if (reduced) return;
  const dist = () => Math.max(0, world.scrollWidth - innerWidth);
  const tl = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: sec, pin: '.street__pin', start: 'top top', end: () => '+=' + innerHeight * 1.7,
      scrub: 0.5, invalidateOnRefresh: true,
    },
  });
  // the screens start a screen early, so the first frames are decoded before they are seen
  ScrollTrigger.create({
    trigger: sec, start: 'top 220%', end: 'bottom top',
    onToggle: (s) => vids.forEach((v) => { if (s.isActive) v.play().catch(() => {}); else v.pause(); }),
  });
  tl.to(world, { x: () => -dist() }, 0)
    .to(far, { '--gx': () => -dist() * 0.6 + 'px' }, 0)
    .to(near, { x: () => -dist() * 1.8 }, 0)
    .to('.street__head', { opacity: 0, duration: 0.12 }, 0.1);
}

buildReel();
buildWork();
buildMarker();
buildStreet();
buildServices();
buildServiceBars();
buildProcess();
buildNumbers();
buildContact();
buildFloats();
buildLiveCharts();
buildTitles();
buildFlow();
buildTones();
buildCursor();
buildFiber();
// chapters that are off screen stop their looping CSS animations: each one costs a style pass on every frame
const offIO = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '25% 0px' });
$$('main > section, .footer').forEach((el) => offIO.observe(el));
// the pearl and the serum drops behind the chapters
// set up in its own turn, after the page has started: it is not seen before the first chapter, and building it here made the entrance wait
const startAmbient = () => {
  try {
    const amb = initAmbient({ mobile: mobile(), reduced });
    if (reduced) { amb.still(); addEventListener('scroll', () => amb.frame(0, scrollY), { passive: true }); }
    else gsap.ticker.add((t) => amb.frame(t, lenis ? lenis.scroll : scrollY));
  } catch (err) { console.warn('Ambient layer off:', err); }
};
if (window.requestIdleCallback) requestIdleCallback(startAmbient, { timeout: 2500 }); else setTimeout(startAmbient, 600);
let resizeT;
let lastW = window.innerWidth;
window.addEventListener('resize', () => {
  if (window.innerWidth === lastW) return;
  lastW = window.innerWidth;
  clearTimeout(resizeT); resizeT = setTimeout(() => ScrollTrigger.refresh(), 250);
});
ScrollTrigger.config({ ignoreMobileResize: true });
