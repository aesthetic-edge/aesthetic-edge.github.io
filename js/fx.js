// Aesthetic Edge Marketing: scroll and load effects. No libraries.
// Each effect is one line in FX. Set a line to false and that effect is gone: the page is then the plain page without it.
// Nothing here runs for visitors who asked for reduced motion.
// For checking: ?fx=off switches all off, ?fx=burst,trip leaves only those on, ?fx=ring plays the incoming call,
// ?fx=booked plays the booking form folding into its slot.
const FX = {
  burst: true, // "leads." bursts into light that lands on "patients."
  flood: true, // the dot of the exclusivity tag floods the screen
  board: true, // thirty day tiles flip over
  trip: true,  // the six steps on a rail, one card at a time
  call: true,  // the voice line next to the demo form
  phone: true, // the hero's four cards as a 3D phone film (media/phone.mp4 and phone-hd.mp4, stills: media/phone.webp and phone-hd.webp)
  map: true,   // the dome-of-light film in the exclusivity panel (media/map.mp4, still: media/map.webp)
  aurora: true, // the colour clouds of the page as one slow moving aurora that leans towards the pointer
  // the visitor as the lead: one point of light that goes through the page and ends as a slot in a calendar
  you: true,   // one piece of the burst does not land: it stays next to the header's button for the whole visit
  drop: true,  // after the sixth station the light leaves the rail and lands in the demo form's phone field (needs trip)
  day1: true,  // tile 1 leaves the board and lands on the booking form (needs board)
  slot: true,  // a booking request that really went out: the form folds into one slot with the visitor's name
  // small things
  buzz: true,  // a button rings twice, like an incoming call, when the pointer or the keyboard reaches it
  nums: true,  // the "30" rolls in like a date strip; each step's number snaps in as its card comes to the front
  file: true,  // "Your visit so far" in the footer: what this visitor really did on the page, with the time
};

(() => {
  const ask = new URLSearchParams(location.search).get('fx');
  if (ask === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const only = ask && ask !== 'ring' && ask !== 'booked' ? ask.split(',') : null;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const nav = $('#nav');
  const navH = () => (nav ? nav.offsetHeight : 0);
  // how the effects hand the light on to each other; every one of them also works when the others are off
  const hooks = {}; // spark(rect): the burst has landed · flip(board): the tiles start to turn · away(bool): the rail scene has the light
  let scene = null; // set by the rail scene (4), read by the drop (10)

  // one scroll loop for every effect
  const ticks = [];
  let queued = false;
  const frame = () => { queued = false; for (const f of ticks) f(); };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);

  // ---------- 1. "leads." bursts into light that lands on "patients." ----------
  function burst() {
    const h1 = $('.hero h1'), to = h1 && $('.flow', h1);
    const text = h1 && [...h1.childNodes].find((n) => n.nodeType === 3 && n.data.includes('leads.'));
    if (!to || !text) return false;
    const tail = text.splitText(text.data.indexOf('leads.'));
    tail.splitText(6);
    const from = make('span', 'fx-from');
    tail.replaceWith(from);
    from.append(tail);

    const start = () => {
      if (scrollY > innerHeight * 0.4 || document.hidden) return;
      const box = h1.parentElement, pad = 90;
      const br = box.getBoundingClientRect();
      const W = Math.ceil(br.width + pad * 2), H = Math.ceil(h1.getBoundingClientRect().bottom - br.top + pad * 2);
      const cs = getComputedStyle(h1);
      // where the ink of a word is, as points inside the canvas
      const points = (node, italic) => {
        const r = node.getBoundingClientRect();
        const w = Math.ceil(r.width) + 12, h = Math.ceil(r.height) + 12;
        const c = make('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.font = `${italic ? 'italic ' : ''}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing;
        const m = x.measureText(node.textContent);
        const up = m.fontBoundingBoxAscent || r.height * 0.8, down = m.fontBoundingBoxDescent || r.height * 0.2;
        x.fillText(node.textContent, 6, 6 + (r.height - up - down) / 2 + up);
        const d = x.getImageData(0, 0, w, h).data, out = [];
        for (let py = 0; py < h; py += 2) for (let px = 0; px < w; px += 2)
          if (d[(py * w + px) * 4 + 3] > 120) out.push([r.left - br.left + pad + px - 6, r.top - br.top + pad + py - 6]);
        return out;
      };
      const src = points(from, false), dst = points(to, true);
      if (src.length < 20 || dst.length < 20) return;

      const dpr = Math.min(devicePixelRatio || 1, 2);
      const cv = make('canvas', 'fx-burst__c');
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.cssText = `left:${-pad}px;top:${-pad}px;width:${W}px;height:${H}px`;
      cv.setAttribute('aria-hidden', 'true');
      box.append(cv);
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);

      const n = Math.min(2800, Math.max(700, dst.length));
      const minX = Math.min(...dst.map((p) => p[0])), spanX = Math.max(...dst.map((p) => p[0])) - minX || 1;
      const groups = [[], [], [], [], [], []], spread = clamp(br.width / 700, 0.45, 1);
      for (let i = 0; i < n; i++) {
        const s = src[(Math.random() * src.length) | 0], t = dst[(i * 7919) % dst.length];
        const a = Math.random() * Math.PI * 2, m = (40 + Math.random() * 130) * spread;
        const dx = t[0] - s[0], dy = t[1] - s[1], len = Math.hypot(dx, dy) || 1;
        groups[Math.min(5, ((t[0] - minX) / spanX * 6) | 0)].push({
          sx: s[0], sy: s[1], ex: s[0] + Math.cos(a) * m, ey: s[1] + Math.sin(a) * m * 0.7 - 20,
          tx: t[0] + (i >= dst.length ? Math.random() * 2 - 1 : 0), ty: t[1],
          nx: -dy / len, ny: dx / len, amp: (Math.random() - 0.5) * 110 * spread, d: 0.2 + Math.random() * 0.3, z: 1.4 + Math.random() * 1.2,
        });
      }
      // blue, violet, pink across the word; every piece starts as ink
      const ink = [20, 18, 43];
      const tint = (i) => { const t = i / 5, a = t < 0.5 ? [[47, 91, 255], [138, 92, 255], t * 2] : [[138, 92, 255], [255, 61, 154], t * 2 - 1]; return a[0].map((v, k) => v + (a[1][k] - v) * a[2]); };
      const tints = groups.map((_, i) => tint(i));

      const T = 2300, t0 = performance.now();
      from.classList.add('is-out');
      setTimeout(() => from.classList.remove('is-out'), T * 0.6);
      setTimeout(() => { to.classList.add('is-hit'); setTimeout(() => to.classList.remove('is-hit'), 1000); }, T * 0.7);
      setTimeout(() => hooks.spark?.(to.getBoundingClientRect()), T * 0.72);
      (function draw(now) {
        const t = clamp((now - t0) / T);
        g.clearRect(0, 0, W, H);
        g.globalAlpha = t < 0.08 ? t / 0.08 : t > 0.84 ? (1 - t) / 0.16 : 1;
        const k = clamp((t - 0.15) / 0.35), e1 = 1 - Math.pow(1 - clamp(t / 0.4), 3);
        groups.forEach((group, i) => {
          g.fillStyle = `rgb(${tints[i].map((v, c) => Math.round(ink[c] + (v - ink[c]) * k)).join(',')})`;
          for (const p of group) {
            const u = clamp((t - p.d) / (0.8 - p.d)), e2 = u * u * (3 - 2 * u), sw = Math.sin(e2 * Math.PI) * p.amp;
            const mx = p.sx + (p.ex - p.sx) * e1, my = p.sy + (p.ey - p.sy) * e1;
            g.fillRect(mx + (p.tx - mx) * e2 + sw * p.nx, my + (p.ty - my) * e2 + sw * p.ny, p.z, p.z);
          }
        });
        if (t < 1) requestAnimationFrame(draw); else cv.remove();
      })(t0);
    };
    // the fonts swap in after the first paint: the words must be measured in their final shapes
    document.fonts.ready.then(() => setTimeout(start, 700));
  }

  // ---------- 2. The dot of the exclusivity tag floods the screen ----------
  function flood() {
    const sec = $('#exclusivity'), tag = sec && $('.tag', sec);
    if (!tag) return false;
    const disc = make('i', 'fx-flood__disc');
    disc.setAttribute('aria-hidden', 'true');
    sec.prepend(disc);
    let was = -1;
    ticks.push(() => {
      const r = sec.getBoundingClientRect(), d = tag.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
      const cx = d.left + 4.5, cy = d.top + d.height / 2; // the dot is the first 9px of the tag
      const from = vh * 0.84 - (cy - r.top), to = Math.max(vh * 0.08, navH() + 24);
      const p = clamp((from - r.top) / (from - to));
      const rad = p * p * (Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy)) + 24);
      nav?.classList.toggle('is-dark', r.bottom > navH() * 0.5 && (p >= 1 || Math.hypot(vw - cx, cy - navH() / 2) < rad));
      // 0 closed, 1 growing, 2 full but the section's top edge is still on screen (the dark stays above it), 3 the section fills the top
      // (2 and 3 keep the same clip: taking it off held the scroll for 0.14s)
      const state = p <= 0 ? 0 : p < 1 ? 1 : r.top > 0 ? 2 : 3;
      if (state === was && state !== 1) return;
      was = state;
      sec.style.clipPath = state >= 2 ? 'inset(-100vh 0 0 0)' : `circle(${rad.toFixed(1)}px at ${(cx - r.left).toFixed(1)}px ${(cy - r.top).toFixed(1)}px)`;
      disc.style.visibility = state === 1 || state === 2 ? 'visible' : 'hidden';
    });
  }

  // ---------- 3. Thirty day tiles flip over ----------
  function board() {
    const lead = $('#offer .lead');
    if (!lead) return false;
    const b = make('div', 'fx-board');
    b.setAttribute('aria-hidden', 'true');
    const mix = (t) => { const a = t < 0.5 ? [[47, 91, 255], [138, 92, 255], t * 2] : [[138, 92, 255], [255, 61, 154], t * 2 - 1]; return `rgb(${a[0].map((v, i) => Math.round(v + (a[1][i] - v) * a[2])).join(',')})`; };
    for (let i = 0; i < 30; i++) {
      const tile = make('i', '', `<b></b><b>${i + 1}</b>`);
      tile.style.setProperty('--i', i);
      tile.lastChild.style.background = mix(i / 29);
      b.append(tile);
    }
    lead.after(b);
    new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { b.classList.add('is-in'); io.disconnect(); hooks.flip?.(b); } }), { threshold: 0.6 }).observe(b);
  }

  // ---------- 4. The six steps on a rail ----------
  function trip() {
    const sec = $('#service'), head = sec && $('.head', sec), cards = sec && $('.cards', sec);
    if (!head || !cards) return false;
    const list = [...cards.children], n = list.length;
    const wrap = make('div', 'fx-tripw'), pin = make('div', 'fx-trip__pin');
    const rail = make('div', 'fx-rail', '<i class="fx-rail__fill"></i>' + list.map((_, i) => `<b class="fx-rail__n" style="--i:${i}">${i + 1}</b>`).join('') + '<i class="fx-rail__dot"></i>');
    rail.setAttribute('aria-hidden', 'true');
    head.before(wrap);
    wrap.append(pin);
    pin.append(head, rail, cards);
    const fill = $('.fx-rail__fill', rail), dot = $('.fx-rail__dot', rail), nodes = [...rail.querySelectorAll('.fx-rail__n')];
    let on = false, extra = 0, cw = 0, rw = 0, lastW = 0, top = 0;
    scene = { wrap, last: nodes[n - 1], glow: 1, state: () => (on ? { top, extra } : null) }; // glow: the drop (10) shrinks the rail's light as it leaves

    // the scene needs the heading, the rail and one card to fit under the header; if they don't, the six cards stay a plain grid
    const measure = () => {
      if (innerWidth === lastW) return; // a phone's address bar changes the height all the time: only a new width counts
      lastW = innerWidth;
      root.classList.add('fx-trip');
      cards.removeAttribute('data-stagger');
      wrap.style.height = '';
      const pinH = pin.offsetHeight;
      on = pinH <= innerHeight - navH() - 8;
      if (!on) {
        root.classList.remove('fx-trip');
        cards.setAttribute('data-stagger', '');
        cards.classList.add('is-in');
        list.forEach((c) => { c.removeAttribute('style'); c.classList.remove('is-on'); });
        pin.style.top = '';
        return;
      }
      extra = Math.round(innerHeight * 1.0);
      top = Math.max(navH(), Math.round((innerHeight - pinH) / 2));
      pin.style.top = top + 'px';
      wrap.style.height = pinH + extra + 'px';
      cw = list[0].offsetWidth;
      rw = rail.offsetWidth;
    };
    measure();
    addEventListener('resize', measure);
    document.fonts.ready.then(() => { lastW = 0; measure(); queue(); });

    ticks.push(() => {
      if (!on) return;
      const r = wrap.getBoundingClientRect();
      if (r.bottom < -300 || r.top > innerHeight + 300) return;
      let pos = clamp((clamp((top - r.top) / extra) - 0.04) / 0.86) * (n - 1);
      const f = pos % 1; // rest on each card, move quickly between two
      pos = pos - f + (f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f));
      const now = Math.round(pos);
      fill.style.transform = `scaleX(${(pos / (n - 1)).toFixed(4)})`;
      dot.style.transform = `translateX(${(pos / (n - 1) * rw).toFixed(1)}px) scale(${scene.glow})`;
      nodes.forEach((node, i) => { node.classList.toggle('is-on', i <= pos + 0.02); node.classList.toggle('is-now', i === now); });
      list.forEach((c, i) => {
        const d = i - pos, a = Math.abs(d), turn = clamp(d, -1, 1);
        c.style.transform = `translate3d(${(d * (cw + 22)).toFixed(1)}px,0,${(-Math.min(a, 1) * 130).toFixed(1)}px) rotateY(${(turn * 20).toFixed(2)}deg)`;
        c.style.opacity = clamp(d < 0 ? 1 + d * 1.25 : 1 - d * 0.32, 0, 1).toFixed(3);
        c.style.zIndex = 10 - Math.round(a);
        c.classList.toggle('is-on', i === now);
      });
    });
  }

  // ---------- 5. The voice line next to the demo form ----------
  function call() {
    const form = $('#demo-form'), text = $('#demo > div');
    if (!form || !text) return false;
    const c = make('div', 'fx-call', '<span class="fx-call__av"><svg><use href="#i-spark"/></svg></span><div class="fx-call__who"><b>Aesthetic Edge</b><small>AI assistant</small></div><div class="fx-call__wave"></div><span class="fx-call__btn"><svg><use href="#i-phone"/></svg></span>');
    c.setAttribute('aria-hidden', 'true');
    const wave = $('.fx-call__wave', c), label = $('small', c), bars = [];
    for (let i = 0; i < 30; i++) { const b = make('i'); b.style.setProperty('--i', i); wave.append(b); bars.push(b); }
    text.append(c);
    // typing gives the line energy; it settles back by itself
    let energy = 0, running = false, t = 0;
    const loop = () => {
      energy *= 0.95; t += 0.21;
      if (energy < 0.03) { running = false; c.classList.remove('is-live'); bars.forEach((b) => (b.style.transform = '')); return; }
      bars.forEach((b, i) => (b.style.transform = `scaleY(${Math.min(1, 0.14 + energy * (0.2 + 0.7 * Math.abs(Math.sin(t + i * 0.7) * Math.sin(t * 0.63 + i * 1.9)))).toFixed(3)})`));
      requestAnimationFrame(loop);
    };
    const kick = (v) => { energy = Math.min(1, energy + v); if (!running) { running = true; c.classList.add('is-live'); requestAnimationFrame(loop); } };
    form.addEventListener('input', () => kick(0.5));
    // rings only when the demo request really went out (js/main.js sends "fx:sent" from its success branch)
    const ring = () => {
      c.classList.add('is-ring');
      label.textContent = 'Calling you now…';
      const id = setInterval(() => kick(0.7), 350);
      setTimeout(() => { clearInterval(id); c.classList.remove('is-ring'); label.textContent = 'AI assistant'; }, 6000);
    };
    form.addEventListener('fx:sent', ring);
    if (ask === 'ring') setTimeout(() => { c.scrollIntoView({ block: 'center' }); ring(); }, 1200);
  }

  // ---------- Films on a see-through background (used by 6 and 7) ----------
  // A video cannot carry a see-through background in every browser, so a two-line shader makes one while it plays.
  // 'matte': the file holds the picture in its top half and its matte in the bottom half. The matte's faint part is the
  // shadow the things in the film throw; as rendered it is grey and patchy, so it is drawn softened, lighter and violet.
  // 'light': the picture is light on black; the darker a point, the more of the page shows through it.
  // Both are drawn a little crisper than the file is (S): a film is compressed and rarely shown at exactly its own size.
  // Until a film plays, and if it cannot, the still next to the canvas shows. Returns the video, or null without WebGL on a graphics card.
  const PICTURE = { matte: 'texture2D(t, vec2(q.x, q.y * .5)).rgb', light: 'texture2D(t, q).rgb' }; // where the picture is in the file
  const SHADE = {
    // s: the shadow around this point, averaged over 16 points near it; the solid things do not count, or each would get a halo.
    // z turns the 16 points differently at every pixel: with the same 16 everywhere, each edge would show 16 faint echoes
    matte: 'float a = M(uv), s = 0., w = 0., z = 6.283 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); for (int i = 0; i < 16; i++) { float n = float(i), m = M(uv + (.012 + .04 * fract(n * .618)) * vec2(cos(n * 2.4 + z), sin(n * 2.4 + z))), q = 1. - smoothstep(.3, .75, m); s += m * q; w += q; } s *= 1.15 / max(w, .001);'
      + ' float k = smoothstep(.3, .75, a); vec4 c = vec4(S(uv) + vec3(.16, .1, .42) * s * (1. - k), mix(s, a, k));',
    light: 'vec3 p = S(uv); float m = max(p.r, max(p.g, p.b)); vec4 c = vec4(p, max(m, smoothstep(0., .22, m)));',
  };
  function film(box, src, kind, loop) {
    // not where WebGL would run on the processor instead of a graphics card: the still is the better picture there
    const gl = $('canvas', box).getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const v = Object.assign(document.createElement('video'), { muted: true, loop, playsInline: true, preload: 'none', src });
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }'],
     // the picture fades out before the edge of its frame, so no edge shows on the page
     [gl.FRAGMENT_SHADER, '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D t; uniform vec2 px; varying vec2 uv; float M(vec2 q) { return texture2D(t, vec2(q.x, .5 + clamp(q.y, .003, .997) * .5)).g; }'
       + ' vec3 P(vec2 q) { return ' + PICTURE[kind] + '; }'
       // S: the picture at a point, pushed away from the average of the four points around it
       + ' vec3 S(vec2 q) { vec3 p = P(q); return clamp(p + .6 * (p - .25 * (P(q + vec2(px.x, 0.)) + P(q - vec2(px.x, 0.)) + P(q + vec2(0., px.y)) + P(q - vec2(0., px.y)))), 0., 1.); } void main() { ' + SHADE[kind] + ' vec2 e = min(uv, 1. - uv); gl_FragColor = c * smoothstep(0., .07, min(e.x, e.y)); }'],
    ].forEach(([type, code]) => { const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(prog, sh); });
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.uniform2f(gl.getUniformLocation(prog, 'px'), 1 / gl.canvas.width, 1 / gl.canvas.height); // one pixel of the film
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers the canvas
    const at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const perFrame = !!v.requestVideoFrameCallback;
    let next = 0; // the one waiting frame callback: never two loops at once
    const stop = () => { if (next) (perFrame ? v.cancelVideoFrameCallback(next) : cancelAnimationFrame(next)); next = 0; };
    const paint = () => {
      next = 0;
      if (v.readyState >= 2) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        box.classList.add('is-live');
      }
      if (!v.paused && !v.ended) next = perFrame ? v.requestVideoFrameCallback(paint) : requestAnimationFrame(paint);
    };
    v.addEventListener('play', () => { stop(); paint(); });
    v.addEventListener('pause', stop);
    return v;
  }

  // ---------- 6. The hero's four cards as a 3D phone film ----------
  function phone() {
    const pings = $('.pings');
    if (!pings) return false;
    const box = make('div', 'fx-phone');
    box.setAttribute('aria-hidden', 'true');
    pings.after(box);
    // The film comes in two sizes: 800 px for an ordinary screen and 1200 px for a dense one (phones, high-resolution laptops),
    // where 800 would be stretched and soft. The large one is not sent to a visitor who asked to save data or to a weak
    // device. The still follows the same width, through srcset.
    const wide = box.offsetWidth || 720; // the box is in the page and its class is on already, so this is its real width
    const big = wide * (devicePixelRatio || 1) > 900 && !navigator.connection?.saveData && !(navigator.deviceMemory < 4) && !(navigator.hardwareConcurrency < 4);
    const px = big ? 1200 : 800;
    box.innerHTML = '<img src="media/phone.webp" srcset="media/phone.webp 800w, media/phone-hd.webp 1200w" sizes="' + wide + 'px" alt="" width="800" height="800" decoding="async">'
      + '<canvas width="' + px + '" height="' + px + '"></canvas>';
    $('img', box).addEventListener('error', () => { root.classList.remove('fx-phone-on'); box.remove(); }); // no still: the four cards come back
    const v = film(box, big ? 'media/phone-hd.mp4' : 'media/phone.mp4', 'matte', true);
    if (!v) return;
    let seen = false;
    if (big) {
      // A phone that cannot play the large film gets the ordinary one, on the same canvas: when it says so beforehand, or when the film fails.
      const small = () => { if (/-hd/.test(v.src)) { v.src = 'media/phone.mp4'; if (seen) v.play().catch(() => {}); } };
      v.addEventListener('error', small);
      navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="avc1.640032"', width: 1200, height: 2400, bitrate: 400000, framerate: 24 } })
        .then((r) => { if (!r.supported || !r.smooth) small(); }, () => {});
    }
    new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) v.play().catch(() => {}); // refused, e.g. a phone saving power: the still stays
      else v.pause();
    }).observe(box);
  }

  // ---------- 7. The exclusivity film: a dome of light closes over one district ----------
  // It shows the idea of one clinic per area. It does not answer the ZIP form and says nothing about any real area:
  // a full ZIP only plays the dome closing again, and the form still hands the ZIP to the booking form.
  function map() {
    const lock = $('.excl .lock');
    if (!lock) return false;
    const side = make('div', 'fx-side'), box = make('div', 'fx-map', '<img src="media/map.webp" alt="" width="1280" height="960" decoding="async" loading="lazy"><canvas width="1280" height="960"></canvas>');
    box.setAttribute('aria-hidden', 'true');
    lock.before(side);
    side.append(box, lock);
    $('img', box).addEventListener('error', () => { side.replaceWith(lock); root.classList.remove('fx-map-on'); }); // no still: the panel as it was
    const v = film(box, 'media/map.mp4', 'light', false);
    if (!v) return;
    v.addEventListener('ended', () => box.classList.remove('is-live')); // the still is the film's last picture: it takes over
    const play = (from) => { v.currentTime = from; v.play().catch(() => {}); };
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      play(0);
    }, { threshold: 0.6 }).observe(box);
    $('#zip')?.addEventListener('input', (e) => { if (/^\d{5}$/.test(e.target.value.trim())) play(1.5); }); // 1.5 s: just before the dome closes
  }

  // ---------- 8. The living aurora ----------
  // The page's colour clouds as one picture behind everything. It drifts by itself, leans towards the pointer or finger,
  // and changes its colours per part. The graphics card works out every point of it (five soft ovals laid over the page's
  // background colour), so the colour runs smooth on a screen of any size, and a little noise, too fine to see, keeps it
  // from settling into steps. It is drawn at half the screen's size, about 30 times a second.
  // Without WebGL, or where WebGL would run on the processor instead of a graphics card (slow, and it would cost the
  // scroll), this returns false and the page keeps its own still colour clouds.
  function aurora() {
    if (!$('.stage')) return false;
    const cv = make('canvas', 'fx-aurora');
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    cv.setAttribute('aria-hidden', 'true');
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }'],
     // c: a cloud's middle, its turn and its size; k: its colour and strength; s: how it is stretched; asp: the screen's height over its width
     [gl.FRAGMENT_SHADER, `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec4 c[5]; uniform vec4 k[5]; uniform vec2 s[5]; uniform vec3 bg; uniform float asp; varying vec2 uv;
void main() {
  vec2 p = vec2(uv.x, uv.y * asp); vec3 o = bg;
  for (int i = 0; i < 5; i++) {
    vec2 d = p - c[i].xy; float cs = cos(c[i].z), sn = sin(c[i].z);
    d = vec2(cs * d.x + sn * d.y, cs * d.y - sn * d.x) * s[i];
    float t = length(d) / c[i].w;
    o = mix(o, k[i].rgb, k[i].a * (t < .45 ? 1. - t / .9 : max(0., (1. - t) / 1.1)));
  }
  gl_FragColor = vec4(o + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
}`],
    ].forEach(([type, code]) => { const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(prog, sh); });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers the canvas
    const at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const U = (name) => gl.getUniformLocation(prog, name);
    const uC = U('c'), uK = U('k'), uAsp = U('asp');
    // the clouds are laid over the page's own background colour, so the picture has no see-through part
    const hex = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(root).getPropertyValue('--bg').trim());
    gl.uniform3fv(U('bg'), hex ? [0, 2, 4].map((n) => parseInt(hex[1].slice(n, n + 2), 16) / 255) : [251 / 255, 250 / 255, 1]);
    const PINK = [255, 61, 154], SKY = [73, 198, 255], BLUE = [47, 91, 255], VIO = [138, 92, 255];
    // per part: its element, the colours of the five clouds, how strong
    const parts = [[$('.stage'), [PINK, SKY, BLUE, VIO, PINK], 1], [$('#service'), [VIO, SKY, BLUE, SKY, VIO], 0.5], [$('#offer'), [PINK, VIO, BLUE, PINK, SKY], 0.5]].filter((p) => p[0]);
    // the clouds: where each rests (share of the screen), its size (share of the width), how stretched, its own pace
    const clouds = [[0.88, 0.08, 0.4, 1.3, 0.11], [0.52, 0.58, 0.22, 1.5, 0.17], [0.06, 0.98, 0.38, 1.3, 0.13], [0.72, 1.02, 0.26, 1.6, 0.09], [0.5, 0.5, 0.16, 1.1, 0.2]];
    gl.uniform2fv(U('s'), clouds.flatMap((c) => [1 / c[3], Math.sqrt(c[3])]));
    let asp = 1, blank = false, dead = false, last = 0;
    const size = () => {
      const w = Math.ceil(innerWidth / 2), h = Math.ceil(innerHeight / 2);
      // a phone's address bar comes and goes while the page scrolls and changes the height a little each time:
      // the picture keeps its size through that (it is stretched to fit anyway), or the clouds would jump
      if (w === cv.width && Math.abs(h - cv.height) < h * 0.25) return;
      cv.width = w; cv.height = h;
      gl.viewport(0, 0, w, h);
      asp = Math.max(0.375, Math.min(2.25, h / w)); // a very wide or very tall screen stretches the clouds rather than losing them
      gl.uniform1f(uAsp, asp);
      blank = false; last = 0; // a new size empties the picture: draw it again before the screen shows it
    };
    size();
    addEventListener('resize', size);
    document.body.prepend(cv);
    // the graphics card took the picture away (it can, on a busy phone): the page's own still clouds come back
    cv.addEventListener('webglcontextlost', () => { dead = true; root.classList.remove('fx-aurora-on'); cv.remove(); });
    const col = parts[0][1].map((c) => c.slice());
    const C = new Float32Array(20), K = new Float32Array(20);
    let strength = 1, px = 0.7, py = 0.3, tx = 0.7, ty = 0.3;
    addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth; ty = e.clientY / innerHeight; }, { passive: true });
    const draw = (now) => {
      if (dead) return;
      requestAnimationFrame(draw);
      if (document.hidden || now - last < 31) return; // about 30 pictures a second is plenty for something this slow
      last = now;
      const mid = innerHeight / 2;
      const here = parts.find(([el]) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
      strength += ((here ? here[2] : 0) - strength) * 0.06;
      if (here) col.forEach((c, i) => c.forEach((v, k) => (c[k] = v + (here[1][i][k] - v) * 0.05)));
      px += (tx - px) * 0.05; py += (ty - py) * 0.05;
      const off = strength < 0.01; // nothing to show (the dark part, the end of the page): one plain picture, then it rests
      if (off && blank) return;
      blank = off;
      const t = now / 1000;
      clouds.forEach(([bx, by, r, , pace], i) => {
        const lean = i === 4 ? 1 : 0.14; // the last cloud goes all the way to the pointer, the others lean a little
        // each cloud wanders by itself all the time, scroll or no scroll: two swings of different lengths on each axis, so its path
        // does not repeat for minutes. A swing takes 5 to 12 seconds and carries it up to a quarter of the screen.
        const w = t * pace * 1.8;
        C.set([bx + (px - bx) * lean + 0.19 * Math.sin(w * 3.4 + i * 1.9) + 0.08 * Math.sin(w * 2.1 + i * 4.1), (by + (py - by) * lean + 0.16 * Math.cos(w * 2.8 + i * 2.7) + 0.07 * Math.cos(w * 1.7 + i * 0.6)) * asp,
          0.8 * Math.sin(w * 1.6 + i * 1.3) - 0.25, r * (1 + 0.16 * Math.sin(w * 4.2 + i))], i * 4);
        K.set([col[i][0] / 255, col[i][1] / 255, col[i][2] / 255, off ? 0 : (i === 4 ? 0.2 : 0.5) * strength], i * 4);
      });
      gl.uniform4fv(uC, C); gl.uniform4fv(uK, K);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    requestAnimationFrame(draw);
  }

  // ---------- 9. The visitor as one point of light ----------
  // One piece of the burst does not land on "patients.": it flies up and stays at the corner of the header's button.
  // It steps aside while the rail scene has the light (10), and leaves for good when the booking form really went out.
  function you() {
    const btn = nav && $('.btn', nav);
    if (!btn) return false;
    const dot = make('i', 'fx-you');
    dot.setAttribute('aria-hidden', 'true');
    // it sits over the header, not inside it: the header blurs what is behind it, and anything that moves inside it makes it do that work again
    document.body.append(dot);
    const place = () => { const r = btn.getBoundingClientRect(); dot.style.left = r.right - 10 + 'px'; dot.style.top = Math.max(0, r.top) - 4 + 'px'; };
    place();
    addEventListener('resize', place);
    document.fonts.ready.then(place);
    let here = false;
    const arrive = (from) => {
      if (here) return;
      here = true;
      dot.classList.add('is-here');
      const r = dot.getBoundingClientRect();
      if (from && from.bottom > navH() && !document.hidden) {
        const dx = from.right - 14 - r.left, dy = from.top + from.height * 0.3 - r.top;
        dot.animate([
          { transform: `translate(${dx}px,${dy}px) scale(2.6)`, opacity: 0 },
          { opacity: 1, offset: 0.1 },
          { transform: `translate(${dx * 0.35}px,${dy * 0.8 - 26}px) scale(2)`, offset: 0.5 },
          { transform: 'none' },
        ], { duration: 1200, easing: 'cubic-bezier(.45,0,.2,1)' });
      } else dot.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    };
    hooks.spark = arrive;
    setTimeout(arrive, 4200); // no burst (switched off, or the page opened further down): the point simply appears
    hooks.away = (v) => dot.classList.toggle('is-away', v);
    $('#lead-form')?.addEventListener('fx:sent', () => dot.classList.add('is-gone'));
  }

  // ---------- 10. The light leaves the rail and lands in the demo form's phone field ----------
  // After the sixth station the scene lets go. From there the light comes down with the scrolling and reaches the phone field
  // when that field is at the middle of the screen; three rings go out from it. (The voice line's own ringing stays for a real call.)
  function drop() {
    const field = $('#d-mobile');
    if (!scene || !field) return false;
    const el = make('i', 'fx-drop', '<b></b><b></b><b></b><s></s>');
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    const ease = (t) => t * t * (3 - 2 * t);
    let shown = false, hit = false, away = false;
    // out of use it waits off screen, already painted: showing a hidden layer in the middle of a scroll held the scroll for 0.17s
    const show = (v) => { if (v === shown) return; shown = v; if (!v) { el.style.transform = ''; scene.glow = 1; } };
    const own = (v) => { if (v !== away) { away = v; hooks.away?.(v); } };
    ticks.unshift(() => { // first in the loop: it only reads the layout, before the other effects write to it
      const st = scene.state(), vh = innerHeight;
      const w = st && scene.wrap.getBoundingClientRect();
      if (!st || w.top > vh || w.bottom < -vh * 1.5) { show(false); own(false); return; }
      const f = field.getBoundingClientRect(), s = st.top - st.extra - w.top; // s: how far the page went since the scene let go
      own(w.top < vh * 0.75 && f.bottom > navH());
      if (s <= 0 || f.bottom < navH()) { show(false); if (s <= 0 && hit) { hit = false; el.classList.remove('is-hit'); } return; }
      const n = scene.last.getBoundingClientRect();
      const sx = n.left + n.width / 2, sy = n.top + n.height / 2, tx = f.right - 22, ty = f.top + f.height / 2;
      const dist = ty - sy, p = clamp(s / Math.max(160, dist + sy + s - vh * 0.5));
      // on one column the way down is the page's right margin, so the light never crosses the text
      // (side by side there is nothing under the rail's end, and the light turns towards the field over the second half of the way)
      const one = innerWidth <= 900, side = one ? innerWidth - 10 : sx, turn = one ? 0.88 : 0.45;
      const x = p < turn ? sx + (side - sx) * ease(clamp(p / 0.12)) : side + (tx - side) * ease((p - turn) / (1 - turn));
      el.style.transform = `translate3d(${x.toFixed(1)}px,${(sy + dist * p).toFixed(1)}px,0)`;
      scene.glow = +clamp(1 - p * 6).toFixed(2);
      show(true);
      if (p >= 1 && !hit) { hit = true; el.classList.add('is-hit'); }
      else if (p < 0.6 && hit) { hit = false; el.classList.remove('is-hit'); }
    });
  }

  // ---------- 11. Day 1 leaves the board and lands on the booking form ----------
  // It flies only when the tile and the form are both on screen (on one column: when the form comes up while the board is still there).
  // Otherwise the tile is simply on the form when the visitor gets to it.
  function day1() {
    const form = $('#lead-form');
    if (!form || !root.classList.contains('fx-board-on')) return false;
    const tab = make('i', 'fx-tab', '1');
    tab.setAttribute('aria-hidden', 'true');
    form.append(tab);
    let tile = null, done = false;
    const go = () => {
      if (done || !tile) return;
      const to = tab.getBoundingClientRect(), from = tile.getBoundingClientRect();
      if (to.bottom < navH() || to.top > innerHeight * 0.9) return;
      done = true;
      tile.classList.add('is-gone');
      if (from.bottom < navH() || from.top > innerHeight) { tab.classList.add('is-in'); return; }
      // the flying tile is its own element on the page: the form's card cuts off everything that leaves it
      const fly = make('i', 'fx-fly', '1');
      fly.setAttribute('aria-hidden', 'true');
      fly.style.cssText = `left:${from.left + scrollX}px;top:${from.top + scrollY}px;width:${from.width}px;height:${from.height}px;font-size:${getComputedStyle(tile.lastChild).fontSize}`;
      document.body.append(fly);
      const dx = to.left + to.width / 2 - from.left - from.width / 2, dy = to.top + to.height / 2 - from.top - from.height / 2, k = tab.offsetWidth / from.width;
      fly.animate([
        { transform: 'perspective(700px) translate(0,0) scale(1) rotateY(0deg) rotate(0deg)' },
        { transform: `perspective(700px) translate(${dx * 0.2}px,${dy * 0.2 - 50}px) scale(${k * 1.5}) rotateY(180deg) rotate(0deg)`, offset: 0.42 },
        { transform: `perspective(700px) translate(${dx}px,${dy}px) scale(${k}) rotateY(360deg) rotate(8deg)` },
      ], { duration: 1000, easing: 'cubic-bezier(.5,0,.25,1)' }).onfinish = () => { fly.remove(); tab.classList.add('is-in'); };
    };
    hooks.flip = (b) => setTimeout(() => { tile = b.firstChild; go(); }, 2200); // the last tile has turned by then
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) go(); if (done) io.disconnect(); }, { rootMargin: '0px 0px -10% 0px' }).observe(tab);
  }

  // ---------- 12. The booking form folds into one slot in a week ----------
  // Plays only when the request really went out (js/main.js sends "fx:sent" from its success branch).
  // The slot carries the name the visitor typed and no day or hour: nothing is scheduled yet,
  // and the form's own message stays underneath and says what happens next.
  function slot() {
    const form = $('#lead-form'), name = form && form.elements.name, status = $('#lead-status');
    if (!name) return false;
    let who = ''; // the form is emptied before "fx:sent" arrives, so the name is kept while it is typed
    const keep = () => { if (name.value.trim()) who = name.value.trim(); };
    name.addEventListener('input', keep);
    name.addEventListener('change', keep);
    const play = (label) => {
      if (form.classList.contains('is-booked')) return;
      [...form.children].filter((el) => el !== status && !el.matches('.fx-tab')).forEach((el, i) => {
        el.style.setProperty('--i', i);
        el.inert = true; // folded away: nothing in it can take the focus
        el.classList.add('fx-fold');
      });
      const fr = form.getBoundingClientRect();
      const free = status && status.offsetHeight ? Math.round(fr.bottom - status.getBoundingClientRect().top) + 4 : 0; // the message keeps its place
      const rows = Math.round(clamp((fr.height - free) / 58, 3, 12));
      const box = make('div', 'fx-slot', '<div class="fx-slot__grid">' + '<i></i>'.repeat(rows * 5) + '<div class="fx-slot__pill"><span></span></div></div>');
      box.setAttribute('aria-hidden', 'true');
      if (free) { box.style.bottom = free + 'px'; box.style.paddingBottom = '10px'; }
      box.style.setProperty('--rows', rows);
      box.style.setProperty('--at', Math.floor((rows - 1) / 2));
      $('span', box).textContent = label.slice(0, 40); // as text, never as markup: it is what the visitor typed
      form.append(box);
      form.classList.add('is-booked');
    };
    form.addEventListener('fx:sent', () => play(who || 'Your call'));
    if (ask === 'booked') setTimeout(() => { $('#book').scrollIntoView({ block: 'center' }); play('Your name'); }, 1200);
  }

  // ---------- 13. Buttons ring like an incoming call ----------
  // One ring for the whole page, made once. It is not part of the button: a button cuts off whatever leaves it.
  function buzz() {
    const el = make('i', 'fx-buzz', '<b></b><b></b>');
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    const of = (t) => (t && t.closest ? t.closest('.btn') : null);
    let last = null, at = 0;
    const play = (btn) => {
      const now = performance.now();
      if (!btn || btn.disabled || (btn === last && now - at < 1500)) return;
      last = btn; at = now;
      const r = btn.getBoundingClientRect(), g = 13; // the rings end 13px outside the button, the same on every side
      el.style.cssText = `width:${r.width}px;height:${r.height}px;transform:translate3d(${r.left}px,${r.top}px,0)`;
      [...el.children].forEach((b, i) => b.animate(
        [{ transform: 'none', opacity: 0.9 }, { transform: `scale(${(r.width + g * 2) / r.width},${(r.height + g * 2) / r.height})`, opacity: 0 }],
        { duration: 520, delay: i * 190, easing: 'cubic-bezier(.2,.7,.3,1)' }));
    };
    addEventListener('pointerover', (e) => { const b = of(e.target); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) play(b); });
    addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') play(of(e.target)); });
    addEventListener('focusin', (e) => { const b = of(e.target); if (b && b.matches(':focus-visible')) play(b); });
  }

  // ---------- 14. Numbers ----------
  // The "30" of the offer stays real text. For one second a copy of it rolls in its place, two columns of digits, and then the text is back.
  function nums() {
    const lead = $('#offer .lead');
    const node = lead && [...lead.childNodes].find((n) => n.nodeType === 3 && /\b30\b/.test(n.data));
    if (!node) return false;
    const tail = node.splitText(node.data.search(/\b30\b/));
    tail.splitText(2);
    const roll = make('span', 'fx-roll'), real = make('span', 'fx-roll__t');
    tail.replaceWith(roll);
    real.append(tail);
    roll.append(real);
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      // the rolling digits are in the page only while they roll, so the sentence never reads as anything but "30"
      const col = (ds) => '<i>' + ds.map((d) => `<b>${d}</b>`).join('') + '</i>';
      const cols = make('span', 'fx-roll__c', col([0, 1, 2, 3]) + col([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0]));
      cols.setAttribute('aria-hidden', 'true');
      roll.style.setProperty('--h', roll.getBoundingClientRect().height + 'px');
      roll.append(cols);
      roll.classList.add('is-rolling');
      setTimeout(() => { roll.classList.remove('is-rolling'); cols.remove(); }, 1500);
    }, { threshold: 1, rootMargin: '0px 0px -12% 0px' }).observe(roll);
    // the step numbers: only the digit moves, not its coloured box
    document.querySelectorAll('.card__n').forEach((n) => { const d = make('span'); d.textContent = n.textContent; n.replaceChildren(d); });
  }

  // ---------- 15. The visitor's own file, in the footer ----------
  // Every line is something this visitor really did on this page, with the time on their own clock. Nothing is stored or sent.
  // "requested" and "booked" follow "fx:sent" (js/main.js), so they come on only when a form really went out.
  function file() {
    const small = $('.footer .footer__small'), at = small && small.parentElement;
    if (!at) return false;
    const rows = [['Arrived'], ['Reached the six steps', '', 1], ['Demo call requested', '#demo'], ['ZIP entered', '#exclusivity'], ['Reached the offer', '', 1], ['Consultation requested', '#book']]; // 1: left out on a phone, to keep the footer short
    const box = make('section', 'wrap fx-file', '<p class="fx-file__t">Your visit so far</p><ol>' + rows.map(([t, to, wide]) => `<li${wide ? ' class="fx-file__w"' : ''}>${to ? `<a href="${to}">${t}</a>` : `<span>${t}</span>`}<small>not yet</small></li>`).join('') + '</ol>');
    box.setAttribute('aria-label', 'Your visit so far');
    at.before(box);
    const items = [...box.querySelectorAll('li')];
    const done = (i) => {
      if (items[i].classList.contains('is-done')) return;
      items[i].classList.add('is-done');
      items[i].lastChild.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    };
    const seen = (el, i) => { if (el) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { done(i); io.disconnect(); } }).observe(el); };
    done(0);
    seen($('#service .cards'), 1);
    seen($('#offer'), 4);
    $('#demo-form')?.addEventListener('fx:sent', () => done(2));
    $('#lead-form')?.addEventListener('fx:sent', () => done(5));
    // read before the page's own code moves the ZIP on to the booking form
    document.addEventListener('submit', (e) => { if (e.target.id === 'zip-form' && /^\d{5}$/.test(($('#zip')?.value || '').trim())) done(3); }, true);
  }

  const all = { burst: [burst, 'fx-burst'], flood: [flood, 'fx-flood'], board: [board, 'fx-board-on'], trip: [trip, 'fx-trip'], call: [call, 'fx-call-on'], phone: [phone, 'fx-phone-on'], map: [map, 'fx-map-on'], aurora: [aurora, 'fx-aurora-on'], you: [you, 'fx-you-on'], drop: [drop, 'fx-drop-on'], day1: [day1, 'fx-day1-on'], slot: [slot, 'fx-slot-on'], buzz: [buzz, 'fx-buzz-on'], nums: [nums, 'fx-nums-on'], file: [file, 'fx-file-on'] };
  for (const [name, [build, cls]] of Object.entries(all)) {
    if (!FX[name] || (only && !only.includes(name))) continue;
    root.classList.add(cls);
    try { if (build() === false) root.classList.remove(cls); } catch (e) { root.classList.remove(cls); console.error('fx ' + name, e); }
  }
  queue();
})();
