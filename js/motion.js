// Motion. Only runs with GSAP loaded and when motion is welcome;
// without it the page is already complete, visible and stacked top to bottom.
window.addEventListener('load', () => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const css = getComputedStyle(document.documentElement);
  const toneVar = { white: '--bg', mint: '--mint', lime: '--lime-soft', aqua: '--aqua-soft' };
  // The page colour follows the section; ribbons and shapes step back behind dense text
  const setTone = (el) => {
    gsap.to('.bg', { backgroundColor: css.getPropertyValue(toneVar[el.dataset.tone] || '--bg').trim(), duration: 0.8, ease: 'power2.out', overwrite: true });
    gsap.to('.flow, .floaters', { opacity: +el.dataset.flow || 1, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
  };

  // Headline lines become masked words (once; harmless if motion never runs)
  $$('.h2').forEach((h) => $$(':scope > span:not(.hl)', h).forEach((line) => {
    line.innerHTML = line.textContent.trim().split(/\s+/).map((w) => `<span class="w"><i>${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</i></span>`).join(' ');
  }));

  // In-page links go through goTo, so they also reach panels inside the sideways scene
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const el = a && a.getAttribute('href').length > 1 && $(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    goTo(el);
  });

  const mm = gsap.matchMedia();
  mm.add({ ok: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 900px) and (min-height: 600px)', fine: '(hover: hover) and (pointer: fine)' }, (ctx) => {
    const { ok, wide, fine } = ctx.conditions;
    if (!ok) return;
    const ac = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: ac.signal, passive: true });
    const off = [() => ac.abort()];
    const every = (seconds, fn) => gsap.timeline({ repeat: -1 }).call(fn).to({}, { duration: seconds });
    const loopsOf = new Map(); // part of the page -> its endless tweens
    const rest = (el, ...tweens) => loopsOf.set(el, (loopsOf.get(el) || []).concat(tweens));

    // ---------- Scrolling is the browser's own: it stays smooth when the page is busy. ----------
    // Lenis (scroll driven by script) is kept behind ?lenis for comparison only.
    if (window.Lenis && fine && location.search.includes('lenis')) {
      lenis = new Lenis({ lerp: 0.11 });
      lenis.on('scroll', ScrollTrigger.update);
      const raf = (t) => lenis.raf(t * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      off.push(() => { gsap.ticker.remove(raf); lenis.destroy(); lenis = null; });
    }

    // ---------- The sideways scene: five panels in one pinned screen ----------
    const hs = $('.hscroll');
    const track = $('.hscroll__track');
    const panels = $$('.hscroll__track > *');
    const dots = $$('.hscroll__dots i');
    let hTween = null;
    let introDist = 0;
    let pinST = null;
    if (wide) {
      hs.classList.add('is-h');
      if (panels.every((p) => p.scrollHeight <= hs.clientHeight + 2)) {
        const dist = () => track.scrollWidth - hs.clientWidth;
        let cur = -1;
        const sync = (self) => {
          const i = Math.round(self.progress * (panels.length - 1));
          if (i === cur) return;
          cur = i;
          setTone(panels[i]);
          dots.forEach((d, j) => d.classList.toggle('on', j === i));
        };
        introDist = innerHeight;
        const sideDist = () => innerHeight * 1.5;
        pinST = ScrollTrigger.create({ trigger: hs, pin: true, anticipatePin: 1, start: 'top top', end: () => '+=' + (introDist + sideDist()) });

        // Opening: the stickers burst outwards while the zero grows until its hole is the whole screen
        const cover = $('.offer', hs);
        const zoom = $('.zoom', cover);
        const o = $('.zero__o', cover);
        const m = {};
        const measure = () => { // layout positions, so running transforms do not skew them
          const pos = (el) => { let x = 0, y = 0; for (let n = el; n && n !== cover; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; };
          const po = pos(o), pz = pos(zoom);
          m.cx = po.x + o.offsetWidth / 2;
          m.cy = po.y + o.offsetHeight / 2;
          m.hw = o.offsetWidth * 0.13;                       // the hole of the zero, a little inside its real edge
          m.hh = parseFloat(getComputedStyle(o).fontSize) * 0.21;
          const dx = Math.max(m.cx, cover.offsetWidth - m.cx), dy = Math.max(m.cy, cover.offsetHeight - m.cy);
          m.S = Math.hypot(dx / m.hw, dy / m.hh) * 1.08;      // scale at which the hole covers the far corner
          gsap.set(zoom, { transformOrigin: `${m.cx - pz.x}px ${m.cy - pz.y}px` });
        };
        measure();
        const z = { s: 1, open: 0 };
        const paint = () => {
          gsap.set(zoom, { scale: z.s });
          const rx = z.open * z.s * m.hw, ry = z.open * z.s * m.hh;
          const n = (v) => v.toFixed(1);
          cover.style.clipPath = rx > 0.5
            ? 'path(evenodd, "M0 0H' + cover.offsetWidth + 'V' + cover.offsetHeight + 'H0Z M' + n(m.cx - rx) + ' ' + n(m.cy) + 'a' + n(rx) + ' ' + n(ry) + ' 0 1 0 ' + n(2 * rx) + ' 0a' + n(rx) + ' ' + n(ry) + ' 0 1 0 ' + n(-2 * rx) + ' 0Z")'
            : 'none';
        };
        gsap.set(track, { autoAlpha: 0 });
        gsap.set('.hscroll__dots', { autoAlpha: 0 });
        const side = $$(':scope > .in > div:last-child > :not(.offer__sticks)', cover);
        const burst = [[-0.55, -0.6, -140], [0.5, -0.7, 120], [-0.35, 0.65, 90], [0.6, 0.55, -160]];
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: () => pinST.start, end: () => pinST.start + introDist, scrub: 0.5, invalidateOnRefresh: true,
          onRefresh: () => { measure(); paint(); },
          onUpdate: (s) => { cover.classList.toggle('is-zooming', s.progress > 0.02); cover.classList.toggle('is-gone', s.progress >= 1); } } })
          .to({}, { duration: 0.1 })
          .to(side, { opacity: 0, y: -60, duration: 0.22, stagger: 0.03, ease: 'power2.in' }, 0.1)
          .to($('.label', cover), { opacity: 0, duration: 0.15 }, 0.12)
          .to($$('.offer__sticks .stick', cover), { x: (i) => burst[i][0] * innerWidth, y: (i) => burst[i][1] * innerHeight, rotation: (i) => burst[i][2], scale: 2.4, duration: 0.5, stagger: 0.04, ease: 'power2.in' }, 0.14)
          .set(track, { autoAlpha: 1 }, 0.24)
          .call(() => setTone(panels[0]), null, 0.24)
          .to(z, { s: () => m.S, duration: 0.75, ease: 'power3.in', onUpdate: paint }, 0.25)
          .to(z, { open: 1, duration: 0.3, ease: 'power2.out' }, 0.3)
          .set(cover, { autoAlpha: 0 }, 1)
          .to('.hscroll__dots', { autoAlpha: 1, duration: 0.05 }, 0.95);
        off.push(() => { cover.style.clipPath = ''; cover.classList.remove('is-zooming', 'is-gone'); });

        hTween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: {
          start: () => pinST.start + introDist, end: () => pinST.start + introDist + sideDist(), scrub: 0.5, invalidateOnRefresh: true,
          onUpdate: sync, onEnter: (s) => { cur = -1; sync(s); }, onEnterBack: (s) => { cur = -1; sync(s); },
        } });
        window.hPos = (el) => {
          const p = el.closest('.hscroll__track > *');
          if (!p) return null;
          const st = hTween.scrollTrigger;
          return st.start + Math.min(1, (p.offsetLeft - panels[0].offsetLeft) / dist()) * (st.end - st.start);
        };
        off.push(() => { hs.classList.remove('is-h'); window.hPos = null; });
      } else {
        hs.classList.remove('is-h'); // a panel is taller than the screen: stay stacked
      }
    }
    // Where an element's entrance should fire: down the page, or sideways inside the scene
    const when = (el, vertical = 'top 86%') => {
      const p = hTween && el.closest('.hscroll__track > *');
      if (!p) return { trigger: el, start: vertical, once: true };
      if (p === panels[0]) return { start: () => pinST.start + introDist * 0.6, once: true }; // as the zero opens
      return { trigger: el, containerAnimation: hTween, start: 'left 82%', once: true };
    };

    // ---------- Page colour, ribbons, floating shapes ----------
    $$('[data-tone]').forEach((sec) => {
      if (hTween && sec.closest('.hscroll')) return;
      ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onEnter: () => setTone(sec), onEnterBack: () => setTone(sec) });
    });
    const flow = $('.flow');
    gsap.to(flow, { y: () => -(flow.getBoundingClientRect().height - innerHeight), ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.8, invalidateOnRefresh: true } });
    gsap.to('.floaters i', { y: (i) => -(160 + i * 110), ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 1.2 } });

    // ---------- Headlines and general entrances ----------
    $$('.h2').forEach((h) => {
      const tl = gsap.timeline({ scrollTrigger: when(h) });
      const words = $$('.w > i', h);
      if (words.length) tl.from(words, { yPercent: 115, rotation: 6, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
      const hl = $('.hl', h);
      if (hl) tl.from(hl, { scale: 0.3, opacity: 0, rotation: 12, duration: 0.7, ease: 'back.out(2)', clearProps: 'all' }, words.length ? '-=0.55' : 0);
    });
    $$('[data-rise]:not(.h2):not(.fit > div):not(.moments li)').forEach((el) => (hTween && el.closest('.hscroll > .offer')) || gsap.from(el, { y: 60, opacity: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: when(el, 'top 90%') }));
    $$('[data-pop]').forEach((el, i) => (hTween && el.closest('.hscroll > .offer')) || gsap.from(el, { scale: 0, opacity: 0, y: 80, rotation: gsap.utils.random(-50, 50), duration: 0.9, delay: (i % 4) * 0.09, ease: 'back.out(2.2)', clearProps: 'transform,opacity', scrollTrigger: when(el, 'top 92%') }));

    // ---------- Bands: always running, faster while the page moves ----------
    const loops = $$('.band').map((b, i) => {
      const unit = (b.classList.contains('band--ink') ? 1 : 4) / b.children.length * 100; // one repeat of the text
      const t = i % 2 ? gsap.fromTo(b, { xPercent: -unit }, { xPercent: 0, duration: 18, ease: 'none', repeat: -1 })
                      : gsap.fromTo(b, { xPercent: 0 }, { xPercent: -unit, duration: 18, ease: 'none', repeat: -1 });
      rest(b, t);
      return t;
    });
    const speed = { v: 1 };
    const applySpeed = () => loops.forEach((t) => t.timeScale(speed.v));
    const leans = $$('.band').map((b) => [b, gsap.quickTo(b, 'skewX', { duration: 0.5, ease: 'power3.out' })]);
    const lean = (deg) => leans.forEach(([b, to]) => b.classList.contains('is-off') || to(deg));
    const pace = gsap.quickTo(speed, 'v', { duration: 0.6, ease: 'power2.out', onUpdate: applySpeed });
    const calm = gsap.delayedCall(0.15, () => { pace(1); lean(0); }).pause();
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => {
      const v = s.getVelocity();
      lean(gsap.utils.clamp(-14, 14, v / -260));
      pace(1 + Math.min(Math.abs(v) / 300, 7));
      calm.restart(true);
    } });

    // ---------- Problem: the three moments swing in ----------
    gsap.from('.moments li', { y: 110, opacity: 0, rotation: (i) => [-5, 4, -3][i], stagger: 0.14, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.moments', start: 'top 86%', once: true } });

    // ---------- Team: stopwatch runs on a loop, timeline rows light up ----------
    const watch = $('.watch .go');
    const time = $('#watch-time');
    const clock = { p: 0 };
    const run = gsap.timeline({ repeat: -1, repeatDelay: 1.6, paused: true }).fromTo(clock, { p: 0 }, { p: 1, duration: 3.4, ease: 'power1.inOut', onUpdate: () => {
      watch.style.setProperty('--off', 100 - clock.p * 100);
      time.textContent = '0:' + String(Math.round(clock.p * 60)).padStart(2, '0');
    } });
    ScrollTrigger.create({ trigger: '.team', start: 'top 85%', end: 'bottom 10%', onToggle: (s) => (s.isActive ? run.play() : run.pause()) });
    gsap.from('.tl li', { opacity: 0.35, y: 24, stagger: 0.4, ease: 'none', scrollTrigger: { trigger: '.tl', start: 'top 90%', end: 'bottom 78%', scrub: 0.6 } });
    gsap.from('.team', { scale: 0.86, y: 120, rotation: -2.5, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.team', start: 'top bottom', end: 'top 45%', scrub: 0.5 } });

    // ---------- Demo: the form card unrolls ----------
    gsap.from('.demo .form', { clipPath: 'inset(0% 0% 100% 0% round 28px)', duration: 1.2, ease: 'expo.out', clearProps: 'clipPath', scrollTrigger: { trigger: '.demo .form', start: 'top 82%', once: true } });

    // ---------- Offer and the final form open as a flood of green ----------
    const flood = { trigger: '.offer', start: 'top 90%', end: 'top 14%', scrub: 0.5 };
    gsap.fromTo('.offer', { clipPath: 'circle(9% at 26% 50%)' }, { clipPath: 'circle(125% at 26% 50%)', ease: 'none', scrollTrigger: flood });
    gsap.from('[data-zero]', { scale: 0.3, rotation: -18, transformOrigin: '30% 60%', ease: 'none', scrollTrigger: { ...flood } });
    gsap.fromTo('.city', { clipPath: 'circle(10% at 50% 100%)' }, { clipPath: 'circle(150% at 50% 100%)', ease: 'none', scrollTrigger: { trigger: '.city', start: 'top 96%', end: 'top 30%', scrub: 0.5 } });

    // ---------- Panels: ads, treatments, steps, comparison, fit ----------
    const fan = $('.fan');
    const ads = $$('.ad');
    const fanned = innerWidth > 860;
    gsap.from(ads, { ...(fanned ? { '--x': '0%', '--r': '0deg' } : {}), scale: 0.5, opacity: 0, duration: 1.2, ease: 'back.out(1.5)', stagger: 0.1, scrollTrigger: when(fan, 'top 80%') });
    if (fanned) ads.forEach((ad, i) => rest($('#ads'), gsap.to(ad, { y: -16, duration: 2.2 + i * 0.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.3 })));

    const rows = $$('.rows li');
    gsap.from('.rows li b', { xPercent: -10, opacity: 0, stagger: 0.1, duration: 0.9, ease: 'expo.out', scrollTrigger: when($('.rows'), 'top 84%') });
    if (hTween) { // nothing scrolls down past the rows here, so the highlight walks by itself
      let r = 0;
      rest($('#treatments'), every(1.5, () => { rows.forEach((li, j) => li.classList.toggle('is-on', j === r)); r = (r + 1) % rows.length; }));
    }

    const steps = $$('.steps li');
    const stepsAt = when($('.steps'), 'top 80%');
    gsap.fromTo('.steps__line', { '--p': 0 }, { '--p': 1, duration: 1.6, ease: 'power2.inOut', scrollTrigger: stepsAt });
    gsap.from(steps, { y: 80, opacity: 0, stagger: 0.12, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { ...stepsAt } });
    $('.steps').classList.add('is-cycling');
    let sIdx = 0;
    rest($('#how'), every(1.3, () => { steps.forEach((li, j) => li.classList.toggle('is-now', j === sIdx)); sIdx = (sIdx + 1) % steps.length; }));
    off.push(() => { $('.steps').classList.remove('is-cycling'); steps.forEach((li) => li.classList.remove('is-now')); });

    gsap.from('.cmp tbody tr', { opacity: 0, x: -50, stagger: 0.07, duration: 0.7, ease: 'expo.out', scrollTrigger: when($('.cmp'), 'top 84%') });
    $$('.fit > div').forEach((card, i) => gsap.from(card, { y: 120, opacity: 0, rotation: i ? 7 : -7, duration: 1.1, delay: i * 0.12, ease: 'back.out(1.4)', scrollTrigger: when(card, 'top 90%') }));

    // ---------- FAQ and footer ----------
    gsap.from('.faq details', { opacity: 0, y: 30, stagger: 0.04, duration: 0.7, ease: 'expo.out', scrollTrigger: { trigger: '.faq__list', start: 'top 86%', once: true } });
    gsap.from('.footer__word', { xPercent: 8, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    // ---------- Wide screens: the hero headline lifts as you leave ----------
    if (wide) gsap.to('.h1', { yPercent: -22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.4 } });

    // ---------- Pointer: follower, magnetic buttons, tilting cards, drifting shapes ----------
    if (fine) {
      const dot = $('.cursor');
      const dx = gsap.quickTo(dot, 'x', { duration: 0.25, ease: 'power3.out' });
      const dy = gsap.quickTo(dot, 'y', { duration: 0.25, ease: 'power3.out' });
      const fx = gsap.quickTo('.floaters', 'x', { duration: 1.2, ease: 'power2.out' });
      const fy = gsap.quickTo('.floaters', 'y', { duration: 1.2, ease: 'power2.out' });
      const sx = gsap.quickTo('.hero__sticks', 'x', { duration: 0.8, ease: 'power2.out' });
      const sy = gsap.quickTo('.hero__sticks', 'y', { duration: 0.8, ease: 'power2.out' });
      on(window, 'pointermove', (e) => {
        dot.classList.add('is-on');
        dx(e.clientX); dy(e.clientY);
        const nx = e.clientX / innerWidth - 0.5;
        const ny = e.clientY / innerHeight - 0.5;
        fx(nx * -70); fy(ny * -70);
        sx(nx * 46); sy(ny * 34);
      });
      on(document, 'pointerover', (e) => dot.classList.toggle('is-link', !!e.target.closest('a, button, summary, input, select, .ad')));
      on(document.documentElement, 'pointerleave', () => dot.classList.remove('is-on'));
      off.push(() => dot.classList.remove('is-on', 'is-link'));

      $$('.btn').forEach((b) => {
        const bx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3.out' });
        const by = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3.out' });
        on(b, 'pointermove', (e) => { const r = b.getBoundingClientRect(); bx((e.clientX - r.left - r.width / 2) * 0.28); by((e.clientY - r.top - r.height / 2) * 0.4); });
        on(b, 'pointerleave', () => { bx(0); by(0); });
      });

      $$('.ad, .fit > div').forEach((card) => {
        gsap.set(card, { transformPerspective: 900 });
        const rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
        const ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
        const max = card.classList.contains('ad') ? 14 : 5;
        on(card, 'pointermove', (e) => { const r = card.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 2 * max); rx(((e.clientY - r.top) / r.height - 0.5) * -2 * max); });
        on(card, 'pointerleave', () => { rx(0); ry(0); });
      });

      $$('.poster--deep').forEach((p) => {
        on(p, 'pointermove', (e) => { const r = p.getBoundingClientRect(); p.style.setProperty('--mx', e.clientX - r.left + 'px'); p.style.setProperty('--my', e.clientY - r.top + 'px'); p.style.setProperty('--lit', 1); });
        on(p, 'pointerleave', () => p.style.setProperty('--lit', 0));
      });
    }

    // Parts that are off screen rest: their loops and CSS animations stop costing frames
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      e.target.classList.toggle('is-off', !e.isIntersecting);
      (loopsOf.get(e.target) || []).forEach((t) => (e.isIntersecting ? t.play() : t.pause()));
    }), { rootMargin: '15%' });
    $$('main > :not(.hscroll), .hscroll > .offer, .hscroll__track > *, .footer').forEach((el) => io.observe(el));
    off.push(() => { io.disconnect(); $$('.is-off').forEach((el) => el.classList.remove('is-off')); });

    // Everything is measured again once the scene and its pin are in place
    gsap.delayedCall(0.2, () => ScrollTrigger.refresh());

    return () => off.forEach((fn) => fn());
  });
});
