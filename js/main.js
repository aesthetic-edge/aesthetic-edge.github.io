// Aesthetic Edge Marketing: forms, hero film, 3D scroll sequences, the big sentence, treatment switch. No libraries.

// Endpoints: empty until the real ones exist. While empty, nothing is sent.
const DEMO_WEBHOOK = ''; // TODO: demo webhook
const LEAD_WEBHOOK = ''; // TODO: lead webhook

const $ = (s, el = document) => el.querySelector(s);
const usDigits = (v) => v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

// ---------- Motion ----------
const fades = document.querySelectorAll('[data-fade], [data-stagger]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
  // a block several screens tall can never be 15% visible: show it at once
  fades.forEach((el) => (el.offsetHeight > innerHeight * 3 ? el.classList.add('is-in') : io.observe(el)));
} else fades.forEach((el) => el.classList.add('is-in'));

const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('is-stuck', scrollY > 10), { passive: true });

// ---------- 3D sequence: Blender frames drawn to a canvas, moved by the scroll ----------
// data-flow="first,count". The <img> inside is the still for no-JS and reduced motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v) => Math.min(1, Math.max(0, v));

// ---------- Hero film: a Blender loop with see-through background ----------
// A video cannot carry transparency in every browser, so the file holds the picture in its top half and the
// matte in its bottom half, and a two-line shader puts them together. The feed beside it follows the phone's screen.
const stage = $('.flow--loop');
if (stage && !calm) {
  const feed = $('.feed');
  const rows = feed ? [...feed.querySelectorAll('.ev')] : [];
  const cuts = [2.75, 4.9, 6]; // seconds: the call, the calendar, the fee notice (see _3d/flow.py)
  const gl = $('canvas', stage).getContext('webgl');
  const film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', src: stage.dataset.film });
  rows[0]?.classList.add('is-now'); // never an empty box while the film loads
  const still = () => feed?.classList.add('is-all'); // no film: the picture stays and the list shows whole
  if (!gl) still();
  else {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }'],
     [gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D t; varying vec2 uv; void main() { gl_FragColor = vec4(texture2D(t, vec2(uv.x, uv.y * .5)).rgb, texture2D(t, vec2(uv.x, .5 + uv.y * .5)).g); }'],
    ].forEach(([type, src]) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh); });
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers the canvas
    const at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const paint = () => {
      if (film.readyState >= 2) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        stage.classList.add('is-live');
        const n = cuts.filter((t) => film.currentTime >= t).length;
        rows.forEach((row, i) => row.classList.toggle('is-now', i === n));
      }
      if (!film.paused) (film.requestVideoFrameCallback ? film.requestVideoFrameCallback(paint) : requestAnimationFrame(paint));
    };
    film.addEventListener('play', paint);
    film.addEventListener('error', still);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) film.play().catch(still); // refused, e.g. a phone saving power
      else film.pause();
    }).observe(stage);
  }
}

// ---------- The big sentence: its words arrive one by one as it comes up the screen ----------
const say = $('.say');
if (say && !calm) {
  const words = [];
  const texts = [];
  for (const tw = document.createTreeWalker(say, NodeFilter.SHOW_TEXT); tw.nextNode();) texts.push(tw.currentNode);
  texts.forEach((t) => {
    const parts = t.data.split(/(\s+)/).map((part) => {
      if (!part.trim()) return part;
      const w = Object.assign(document.createElement('span'), { className: 'w', textContent: part });
      words.push(w);
      return w;
    });
    t.replaceWith(...parts);
  });
  say.classList.add('is-split');
  const mark = $('.hl', say);
  let on = -1, waiting = false;
  const reveal = () => {
    waiting = false;
    const n = Math.round(clamp((innerHeight * 0.92 - say.getBoundingClientRect().top) / (innerHeight * 0.55)) * words.length);
    if (n === on) return;
    on = n;
    words.forEach((w, i) => w.classList.toggle('is-on', i < n));
    mark?.classList.toggle('is-on', n === words.length);
  };
  reveal();
  addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(reveal); } }, { passive: true });
}

// ---------- Treatment switch: the chosen treatment's ad comes up on the phone ----------
const picks = [...document.querySelectorAll('.pick')];
const ads = [...document.querySelectorAll('.flow--treat img')];
picks.forEach((btn, i) => btn.addEventListener('click', () => {
  picks.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  ads.forEach((ad, j) => ad.classList.toggle('is-on', j === i));
}));
// on phones the three card phones stay still pictures: three more canvases there cost frames
const flows = calm ? [] : [...document.querySelectorAll(innerWidth < 700 ? '[data-flow]:not(.flow--card)' : '[data-flow]')];
if (flows.length) {
  // 640px frames for everything but the full-screen dive on a big screen: the small pieces are shown small,
  // and a graphics card with 100 MB of 800px frames in it stalls for half a second making room
  const small = innerWidth < 700;
  const cache = [];
  let line = Promise.resolve();
  const frame = (i, lo) => {
    if (!cache[i]) {
      cache[i] = Object.assign(new Image(), { src: (lo ? 'media/flow/s/' : 'media/flow/') + 'f' + String(i).padStart(3, '0') + '.webp' });
      const img = cache[i];
      line = line.then(() => img.decode().catch(() => {})); // decode ahead of the scroll, one at a time: 48 at once stalls the page
    }
    return cache[i];
  };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  const items = flows.map((el) => {
    const [first, count] = el.dataset.flow.split(',').map(Number);
    const canvas = $('canvas', el);
    const dive = el.closest('.dive');
    const lo = small || !dive;
    if (lo) canvas.width = canvas.height = 640;
    return { el, first, count, lo, ctx: canvas.getContext('2d'), dive, fill: dive && $('.dive__fill', dive), near: false, seen: false, t0: 0, shown: -1 };
  });

  // How far along (0-1): the dive by its pinned stretch. The others run on their own clock, not the scroll:
  // 2.2 s forward, a hold, 1.2 s back, a hold (7 s in all), starting when the piece comes into view
  const ease = (x) => x * x * (3 - 2 * x);
  function progress(it, now) {
    if (it.dive) {
      const r = it.dive.getBoundingClientRect();
      return clamp((innerHeight * 0.3 - r.top) / (r.height - innerHeight * 0.7)); // starts as the dark band comes up
    }
    const t = ((now - it.t0) / 1000) % 7;
    return t < 2.2 ? ease(t / 2.2) : t < 4.5 ? 1 : t < 5.7 ? 1 - ease((t - 4.5) / 1.2) : 0;
  }

  function draw(now) {
    queued = false;
    if (items.some((it) => it.seen && !it.dive)) queue(); // the clock keeps running only while one of them is on screen
    for (const it of items) {
      if (!it.near || (!it.dive && !it.seen)) continue;
      let p = progress(it, now);
      if (it.dive) {
        // frames first; then the flooded screen spreads to the full width and becomes the next part's background
        const cover = Math.max(1, innerWidth / innerHeight) * 1.04;
        it.el.style.transform = `scale(${(1 + (cover - 1) * clamp((p - 0.66) / 0.2)).toFixed(3)})`;
        it.fill.style.opacity = clamp((p - 0.8) / 0.17).toFixed(3);
        p = clamp(p / 0.7);
      }
      const i = it.first + Math.round(p * (it.count - 1));
      const img = frame(i, it.lo);
      if (i === it.shown) continue;
      if (!img.complete || !img.naturalWidth) { img.onload = queue; continue; } // keep the last frame until this one arrives
      it.ctx.clearRect(0, 0, it.ctx.canvas.width, it.ctx.canvas.height);
      it.ctx.drawImage(img, 0, 0, it.ctx.canvas.width, it.ctx.canvas.height);
      it.shown = i;
      it.el.classList.add('is-live');
    }
  }

  // Fetch a range only when its block is about to be seen
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    const it = items.find((x) => x.el === e.target);
    it.near = e.isIntersecting;
    if (it.near) { for (let i = 0; i < it.count; i++) frame(it.first + i, it.lo); queue(); }
    else for (let i = 0; i < it.count; i++) delete cache[it.first + i]; // free the decoded frames; the canvas keeps its picture
  }), { rootMargin: '60% 0px' });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const it = items.find((x) => x.el === e.target);
    if (e.isIntersecting && !it.seen) it.t0 = performance.now();
    it.seen = e.isIntersecting;
    queue();
  }), { threshold: 0.35 });
  items.forEach((it) => { near.observe(it.el); if (!it.dive) seen.observe(it.el); });
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
}

// Cards lean toward the pointer (mouse only)
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  // Dark cards: a soft light under the pointer
  document.querySelectorAll('.hero__card, .card--deep, .final').forEach((card) => {
    const light = Object.assign(document.createElement('i'), { className: 'sheen' });
    light.setAttribute('aria-hidden', 'true');
    let raf = 0, placed = false;
    card.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        if (!placed) { card.prepend(light); card.classList.add('has-sheen'); placed = true; }
        light.style.transform = `translate(${(e.clientX - r.left).toFixed(0)}px, ${(e.clientY - r.top).toFixed(0)}px)`;
      });
    });
  });
  document.querySelectorAll('.cards--3 > .card, .pair > .card, .fit > .card').forEach((card) => {
    let raf = 0;
    card.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.classList.add('is-tilt');
        card.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateZ(8px)`;
      });
    });
    card.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); card.classList.remove('is-tilt'); card.style.transform = ''; });
  });
}

// ---------- Forms (index page only) ----------
// Resolves true when the message went out (or there is no endpoint yet)
async function send(url, data, statusEl, form, okMsg) {
  if (!url) { statusEl.textContent = okMsg; form.reset(); return true; }
  const btn = $('button', form);
  btn.disabled = true;
  statusEl.textContent = 'Sending…';
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!res.ok) throw new Error(res.status);
    statusEl.textContent = okMsg;
    form.reset();
    return true;
  } catch {
    statusEl.textContent = 'That did not go through. Try again in a moment.';
    return false;
  } finally {
    btn.disabled = false;
  }
}

// Hero ZIP: check it, hand it to the final form
const zipForm = $('#zip-form');
const leadForm = $('#lead-form');
zipForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const zipStatus = $('#zip-status');
  const zip = zipForm.zip.value.trim();
  if (!/^\d{5}$/.test(zip)) { zipStatus.textContent = 'Enter a 5-digit ZIP code.'; zipForm.zip.focus(); return; }
  zipStatus.textContent = '';
  leadForm.zip.value = zip;
  $('#cta').scrollIntoView();
  leadForm.clinic.focus({ preventScroll: true });
});

// Live demo
const demoForm = $('#demo-form');
demoForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const demoStatus = $('#demo-status');
  const f = demoForm.elements;
  const digits = usDigits(f.mobile.value);
  let error = '';
  if (!f.first_name.value.trim()) error = 'Add your first name.';
  else if (digits.length !== 10) error = 'Enter a 10-digit US mobile number.';
  else if (!f.treatment.value) error = 'Choose a treatment.';
  else if (!f.consent.checked) error = 'Tick the box to agree to the demo call.';
  if (error) { demoStatus.textContent = error; return; }
  send(DEMO_WEBHOOK, { first_name: f.first_name.value.trim(), mobile: '+1' + digits, treatment: f.treatment.value, consent: true },
    demoStatus, demoForm, 'Keep your phone close. We’re calling you now.');
});

// Final form: checks run in the order of the fields
leadForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const leadStatus = $('#lead-status');
  const f = leadForm.elements;
  const digits = usDigits(f.mobile.value);
  const filled = (v) => v.trim() !== '';
  const checks = [
    ['clinic', filled, 'Add your clinic name.'],
    ['city', filled, 'Add your city.'],
    ['zip', (v) => /^\d{5}$/.test(v.trim()), 'Enter a 5-digit ZIP code.'],
    ['state', filled, 'Choose a state.'],
    ['treatment', filled, 'Choose a treatment.'],
    ['revenue', filled, 'Choose a revenue range.'],
    ['bottleneck', filled, 'Choose your biggest challenge.'],
    ['name', filled, 'Add your name.'],
    ['email', (v) => /^\S+@\S+\.\S+$/.test(v.trim()), 'Enter a valid email.'],
    ['mobile', () => digits.length === 10, 'Enter a 10-digit US mobile number.'],
  ];
  const bad = checks.find(([name, ok]) => !ok(f[name].value));
  if (bad) { leadStatus.textContent = bad[2]; f[bad[0]].focus(); return; }
  const data = Object.fromEntries(new FormData(leadForm));
  data.mobile = '+1' + digits;
  data.consent = true; // given by submitting: see the text above the button
  // TODO: booking link (open the calendar after this message)
  send(LEAD_WEBHOOK, data, leadStatus, leadForm, 'Thanks. We’re checking your area.').then((ok) => ok && landPin());
});

// Sent: the fields give way to the model town, and the pin lands on it (frames 152-175, played once)
function landPin() {
  leadForm.classList.add('is-done');
  leadForm.scrollIntoView({ block: 'center' });
  if (calm) return; // the still inside already shows the pin landed
  const el = $('.done .flow', leadForm);
  const ctx = $('canvas', el).getContext('2d');
  const dir = innerWidth < 700 ? 'media/flow/s/' : 'media/flow/';
  const imgs = Array.from({ length: 24 }, (_, i) => Object.assign(new Image(), { src: dir + 'f' + (152 + i) + '.webp' }));
  Promise.all(imgs.map((im) => im.decode().catch(() => {}))).then(() => {
    const t0 = performance.now();
    requestAnimationFrame(function step(t) {
      const i = Math.min(23, Math.max(0, Math.floor((t - t0) / 70)));
      if (imgs[i].naturalWidth) {
        ctx.clearRect(0, 0, 800, 800);
        ctx.drawImage(imgs[i], 0, 0, 800, 800);
        el.classList.add('is-live');
      }
      if (i < 23) requestAnimationFrame(step);
    });
  });
}
