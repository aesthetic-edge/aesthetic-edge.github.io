// Aesthetic Edge Marketing: the opening film as the site's entrance. No libraries.
// Loaded in <head>, so the page never shows before the film. Without this file the page is the plain page.
// The film plays once per browser session. It does not play for a visitor who asked for reduced motion or data saving,
// on a very slow connection, or on a link to a part of the page (#book).
// Browsers do not let a page start sound by itself: the film starts silent (its captions carry it) with a "Sound on" button.
// For checking: ?intro=1 always plays it, ?intro=0 never does.
(() => {
  const root = document.documentElement;
  const ask = new URLSearchParams(location.search).get('intro');
  let seen = false;
  try { seen = sessionStorage.getItem('ae-intro') === '1'; } catch {}
  const net = navigator.connection;
  const quiet = seen || location.hash.length > 1 || matchMedia('(prefers-reduced-motion: reduce)').matches || (net && (net.saveData || /2g/.test(net.effectiveType || '')));
  if (ask === '0' || (ask !== '1' && quiet)) return;

  root.classList.add('intro-on'); // css/intro.css covers the page and stops scrolling from the first paint
  let open = true, el, film, wait, stall;
  let start; // index.html starts the page's own scripts when this resolves: the hero's effects then play in front of the visitor
  window.__intro = new Promise((r) => (start = r));

  const close = () => {
    if (!open) return;
    open = false;
    clearTimeout(wait);
    clearTimeout(stall);
    try { sessionStorage.setItem('ae-intro', '1'); } catch {}
    removeEventListener('keydown', key);
    document.removeEventListener('visibilitychange', vis);
    for (const c of document.body ? document.body.children : []) c.inert = false;
    root.classList.remove('intro-on');
    start();
    if (!el) return;
    el.classList.add('is-out');
    setTimeout(() => { film.pause(); film.removeAttribute('src'); film.load(); el.remove(); }, 800);
  };
  const key = (e) => { if (e.key === 'Escape') close(); };
  const vis = () => { if (document.hidden) film.pause(); else if (!el.classList.contains('is-held')) film.play().catch(() => {}); };

  const build = () => {
    const small = matchMedia('(max-width: 900px), (max-height: 600px)').matches; // by screen only: the browser's own guess of the line speed is not reliable
    el = document.createElement('div');
    el.className = 'intro';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Opening film');
    el.innerHTML =
      '<video class="intro__film" muted playsinline preload="auto"></video>' +
      '<p class="intro__logo" aria-hidden="true">Aesthetic Edge Marketing</p>' + // only on a screen held upright, where the film leaves room above it
      '<button class="intro__play" type="button" hidden>Play the film</button>' +
      '<div class="intro__bar"><button class="intro__btn intro__sound" type="button" aria-pressed="false">Sound on</button>' +
      '<button class="intro__btn intro__skip" type="button">Skip</button></div>';
    film = el.firstChild;
    const play = el.querySelector('.intro__play'), sound = el.querySelector('.intro__sound');
    const setSound = (on) => { film.muted = !on; sound.setAttribute('aria-pressed', on); sound.textContent = on ? 'Sound off' : 'Sound on'; };
    sound.onclick = () => setSound(film.muted);
    film.onclick = () => setSound(film.muted);
    el.querySelector('.intro__skip').onclick = close;
    film.onended = close;
    film.onerror = close;
    film.onplaying = () => { clearTimeout(wait); clearTimeout(stall); };
    // the line cannot keep up: the second time the large film has to wait (or after 4 s of waiting) the light one takes over at the same moment;
    // if the light one waits 6 s, the visitor is let in
    let waits = 0;
    const lighter = () => { const t = film.currentTime, m = film.muted; film.src = 'media/intro-720.mp4'; film.currentTime = t; film.muted = m; film.play().catch(close); };
    film.onwaiting = () => {
      clearTimeout(stall);
      if (!open || el.classList.contains('is-held')) return;
      const big = /1080/.test(film.src);
      if (big && ++waits >= 2) return lighter();
      stall = setTimeout(() => { if (open) (big ? lighter : close)(); }, big ? 4000 : 6000);
    };
    // the browser refused to start it (power saving, its own settings): show a still and a button; a press may start it with sound
    const held = () => { clearTimeout(wait); film.poster = 'media/intro.webp'; film.currentTime = 3.2; el.classList.add('is-held'); play.hidden = false; play.focus(); }; // 3.2 s: the headline, as the still
    play.onclick = () => { el.classList.remove('is-held'); play.hidden = true; film.currentTime = 0; setSound(true); film.play().catch(close); };
    for (const c of document.body.children) c.inert = true;
    document.body.append(el);
    addEventListener('keydown', key);
    document.addEventListener('visibilitychange', vis);
    film.src = small ? 'media/intro-720.mp4' : 'media/intro-1080.mp4';
    wait = setTimeout(close, 8000); // nothing on screen after 8 s (slow line): let the visitor in
    film.play().catch(held);
    el.tabIndex = -1;
    el.focus({ preventScroll: true }); // the keyboard starts inside the film: Tab reaches Sound and Skip, Esc closes
  };

  // the page's scripts, fetched while the film plays
  for (const src of ['js/main.js', 'js/fx.js']) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: src }));
  const go = () => { try { build(); } catch { close(); } };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
