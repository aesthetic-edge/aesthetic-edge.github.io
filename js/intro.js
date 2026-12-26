// Aesthetic Edge Marketing: the opening film as the site's entrance. No libraries.
// Loaded in <head>, so the page never shows before the film. Without this file the page is the plain page.
// The film plays once per browser session. It does not play for a visitor who asked for reduced motion or data saving,
// on a very slow connection, or on a link to a part of the page (#book).
// Browsers do not let a page start sound by itself: the film starts silent (its captions carry it) with a "Sound on" button.
// Scrolling during the film (wheel, swipe up, arrow down), or the film's own end, washes it away in the brand colours and shows the site. The jelly
// follows the scroll: a small scroll lifts it a little and it sinks back, a real one (or a wheel notch, or a key) enters.
// With the film's sound on, the wash has two small sounds of its own (media/wash.mp3, media/plip.mp3).
// For checking: ?intro=1 always plays it, ?intro=0 never does, ?intro=flat plays it with the plain wash (no WebGL).
(() => {
  const root = document.documentElement;
  const ask = new URLSearchParams(location.search).get('intro');
  let seen = false;
  try { seen = sessionStorage.getItem('ae-intro') === '1'; } catch {}
  const net = navigator.connection;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quiet = seen || location.hash.length > 1 || calm || (net && (net.saveData || /2g/.test(net.effectiveType || '')));
  if (ask === '0' || (!ask && quiet)) return;

  root.classList.add('intro-on'); // css/intro.css covers the page and stops scrolling from the first paint
  let open = true, washing = false, el, film, wait, stall, touchY = null;
  let stage = null, acc = 0, lastIn = 0, lastWheel = -1e9, finger = false, kick = 0, vol = null; // the jelly while the scroll still holds it: see wash()
  let start; // index.html starts the page's own scripts when this resolves: the hero's effects then play in front of the visitor
  window.__intro = new Promise((r) => (start = r));

  // now === true: the film is already hidden behind the wash, so it leaves at once instead of fading
  const close = (now) => {
    if (!open) return;
    open = false;
    clearTimeout(wait);
    clearTimeout(stall);
    try { sessionStorage.setItem('ae-intro', '1'); } catch {}
    removeEventListener('keydown', key);
    removeEventListener('wheel', wheel);
    removeEventListener('touchstart', touch);
    removeEventListener('touchmove', touch);
    removeEventListener('touchend', touch);
    removeEventListener('touchcancel', touch);
    document.removeEventListener('visibilitychange', vis);
    for (const c of document.body ? document.body.children : []) c.inert = false;
    root.classList.remove('intro-on');
    start();
    if (now !== true) { unprep(); if (!washing) { untune(0); if (stage) stage.drop(); } } // the film left another way: a jelly that was only lifted goes with it
    if (!el) return;
    const drop = () => { film.pause(); film.removeAttribute('src'); film.load(); el.remove(); };
    if (now === true) return drop();
    el.classList.add('is-out');
    setTimeout(drop, 800);
  };

  // ---------- The wash: scrolling during the film enters the site through a sheet of jelly in the brand colours ----------
  // While the scroll is small the jelly only follows it: it rises as far as the scroll went, shivers, and sinks back when the
  // scroll stops. Past a point it takes over: it rises over the film, the film leaves while it covers the screen, and it slides
  // off the top of the site.
  // As it leaves, a strand hangs from its edge over the hero's floating phone, a drop breaks off, falls into the phone and
  // the phone takes it. Drawn on a WebGL canvas as a thick, clear gel: the film is seen bent through it, with highlights,
  // a bright far rim, bubbles and a shadow on what is under it. Where WebGL is missing, flat sheets do the same job.
  const GEL = { cover: 650, swap: 690, leaveFrom: 760, leave: 720, hang: 270, fall: 430, end: 1500 }; // ms
  const SHADER = `precision highp float;
uniform vec2 uR, uFA, uFB, uRipAt;
uniform float uGlowA, uS, uW, uTopBase, uTopSwell, uBotBase, uBotSwell, uStrand, uStrandW, uPhoneX, uTau, uSite, uRip, uLift;
uniform vec4 uDrop, uGRect, uGlass, uBit[8];
uniform float uBitN;
uniform sampler2D uFilm, uGlow;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float wave(float x, float seed) { return .55 * sin(x * 5.1 + seed + uS * 1.9) + .30 * sin(x * 9.7 + seed * 2.3 - uS * 2.7) + .15 * sin(x * 17.3 + seed * 4.1 + uS * 3.9); }
float sq(float v) { return v * v; }
float smax(float a, float b, float k) { float h = clamp(.5 + .5 * (a - b) / k, 0., 1.); return mix(b, a, h) + k * h * (1. - h); }
// how deep inside the jelly a point is, in pixels (below zero: outside)
float body(vec2 p) {
  float x = p.x / uR.y;
  float top = uTopBase - uTopSwell * uR.y * (.075 + .075 * wave(x, .7));
  float g = (x - uPhoneX) / uStrandW;
  float bot = uBotBase + uBotSwell * uR.y * (.05 + .06 * wave(x, 3.9)) + uStrand * uR.y * exp(-g * g);
  float d = min(p.y - top, bot - p.y) * .85;
  if (uDrop.z > 0.) { vec2 q = p - uDrop.xy; q.y /= uDrop.w; q.x *= sqrt(uDrop.w); d = smax(d, (uDrop.z - length(q)) * uW / uDrop.z, uW * .55); } // the drop is a whole dome whatever its size
  return d;
}
// the surface of the jelly: long slow swells that bend into each other, as on a thick liquid
float surf(vec2 u) {
  float a = sin(u.x * 3.1 + u.y * 4.3 + uS * .9 + 1.6 * sin(u.x * 2.3 - u.y * 1.7 + uS * .5));
  float b = sin(-u.x * 5.3 + u.y * 3.9 - uS * 1.1 + 1.2 * sin(u.y * 4.1 + u.x * 1.3 - uS * .6));
  float c = sin(u.x * 9.1 + u.y * 7.7 + uS * 1.4 + .8 * a);
  return .5 * a + .3 * b + .1 * c;
}
// how thick it is there: a rounded edge, then the moving surface
float hgt(vec2 p) {
  float x = clamp(body(p) / uW, 0., 1.), h = sqrt(1. - (1. - x) * (1. - x));
  vec2 u = p / uR.y;
  return h + x * .26 * surf(u); // deep enough to catch the light
}
// what the wet surface mirrors: a studio, with a window up on the left, a strip lamp on the right and a bright ceiling
vec3 room(vec3 R) {
  vec2 s = R.xy / max(R.z, .25);
  vec2 w = (s - vec2(-.36, -.46)) / vec2(.2, .15);
  float win = (1. - smoothstep(.84, 1., abs(w.x))) * (1. - smoothstep(.84, 1., abs(w.y))) * (1. - .45 * smoothstep(-1., 1., w.y)); // clean at its edges, a little dimmer lower down
  vec2 q = abs(s - vec2(.95, .15)) / vec2(.1, .6);
  float strip = (1. - smoothstep(.3, 1., q.x)) * (1. - smoothstep(.5, 1., q.y));
  return vec3(1., .98, .97) * win * 3.4 + vec3(1., .8, .92) * strip * 1.2 + vec3(.82, .88, 1.) * (1. - smoothstep(-1., 1., s.y)) * .4;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y), u = p / uR;
  float d = body(p);
  if (d < -uW * (1.7 + 2.6 * uLift) && uRip <= 0. && uBitN <= 0.) { gl_FragColor = vec4(0.); return; } // nothing of the jelly here, not even its shadow
  float x = clamp(d / uW, 0., 1.), aa = smoothstep(-1., 1., d);
  float h = hgt(p), e = 1.5, k = uW * 2.1 / (2. * e);
  vec2 slope = vec2(hgt(p - vec2(e, 0.)) - hgt(p + vec2(e, 0.)), hgt(p - vec2(0., e)) - hgt(p + vec2(0., e))) * k;
  vec3 n = normalize(vec3(slope, 1.)), ng = normalize(vec3(slope / 2.1, 1.)); // n: the relief made stronger, for light and bending; ng: as it is
  float dm = 0.; // how much this point belongs to the drop
  if (uDrop.z > 0.) { vec2 q = p - uDrop.xy; q.y /= uDrop.w; q.x *= sqrt(uDrop.w); dm = 1. - smoothstep(uDrop.z * 1.05, uDrop.z * 1.5, length(q)); }
  // the gel's own colour: blue to violet to pink across the screen, with streaks of sky and pink carried upward
  float g = u.x * .55 + u.y * .45 + .22 * (noise(u * vec2(2.2, 1.6) + vec2(uS * .15, -uS * .35)) - .5);
  vec3 blue = vec3(.184, .357, 1.), vio = vec3(.541, .361, 1.), pink = vec3(1., .239, .604), sky = vec3(.286, .776, 1.);
  vec3 gel = mix(mix(blue, vio, smoothstep(.05, .5, g)), pink, smoothstep(.5, .98, g));
  gel = mix(gel, sky, .38 * smoothstep(.55, .85, noise(vec2(u.x * 3.5 + uS * .1, u.y * 1.1 - uS * .7))));
  gel = mix(gel, pink, .25 * smoothstep(.6, .9, noise(vec2(u.x * 2.3 - 3., u.y * .9 - uS * .5 + 7.))));
  // light from the upper left; the hollows between the swells get less of it
  vec3 L = normalize(vec3(-.45, -.62, .64)), Hv = normalize(L + vec3(0., 0., 1.));
  float ndl = dot(n, L), nh = max(dot(n, Hv), 0.), fres = pow(1. - ng.z, 3.), th = clamp(h, 0., 1.3), sw = surf(p / uR.y);
  float light = (.5 + .74 * ndl) * (.88 + .12 * smoothstep(-.6, .6, sw));
  vec3 T = pow(gel, vec3(th * (1.15 + .6 * sw * x + .5 * dm))); // the light that gets through: clear where it is thin, deep colour where it is thick
  vec3 lit = gel * light; // the light scattered inside it
  // a few air bubbles deep inside, rising: a dark rim, light gathered on the far side, a glint
  vec2 bq = p / uR.y * 4.2 + vec2(uS * .08, uS * .32), bi = floor(bq);
  float glint = 0.;
  if (hash(bi + 11.) > .8) {
    vec2 q = (fract(bq) - (.32 + .36 * vec2(hash(bi + 3.), hash(bi + 5.)))) / (.07 + .1 * hash(bi + 9.));
    float m = length(q), deep = smoothstep(.85, 1., x), in1 = 1. - smoothstep(.93, 1., m);
    float rim = smoothstep(.72, .97, m) * in1 * deep;
    lit *= 1. - .3 * rim; T *= 1. - .3 * rim;
    glint = ((.16 * in1 * smoothstep(.2, .95, m) * max(dot(normalize(q + 1e-4), vec2(.6, .8)), 0.) + .05 * in1) + .75 * (1. - smoothstep(0., .2, length(q - vec2(-.38, -.42)))) + .25 * (1. - smoothstep(0., .09, length(q - vec2(.3, .36))))) * deep;
  }
  vec3 seen;
  float a = 1.;
  if (uSite < .5) { // over the film: the film is seen through the gel, bent like through a lens, its blue bent a little more
    vec2 bend = n.xy * uW * .9 * h * (1. - .5 * x), rp = p - bend, fu = rp * uFA + uFB, fb = (p - bend * 1.07) * uFA + uFB;
    vec3 soft = texture2D(uGlow, clamp((rp - uGRect.xy) / uGRect.zw, 0., 1.)).rgb; // beside the film: its colours, blurred, as the page shows them there
    soft = mix(mix(vec3(.894, .922, 1.), vec3(1., .882, .941), (u.x + u.y) * .5), soft, uGlowA); // under it, the page's own pale background
    vec3 film = vec3(texture2D(uFilm, clamp(fu, 0., 1.)).rg, texture2D(uFilm, clamp(fb, 0., 1.)).b);
    seen = mix(soft, film, smoothstep(0., .015, fu.x) * (1. - smoothstep(.985, 1., fu.x)) * smoothstep(0., .04, fu.y) * (1. - smoothstep(.96, 1., fu.y))) * T; // the film's edge is soft, as on the page
  } else seen = T; // over the site, which is nearly white: the same light, as if it had crossed the jelly from a white page
  vec3 col = mix(lit, seen * (.62 + .4 * light), uTau * .86);
  col = mix(col, gel * gel * .5, .6 * (1. - smoothstep(0., .13, x))); // the dark outline a thick clear body has, in its own colour
  float far = pow(max(dot(normalize(n.xy + 1e-4), -normalize(L.xy)), 0.), 3.) * smoothstep(.02, .3, x) * (1. - smoothstep(.3, .9, x));
  col += (gel * .5 + .5) * far * (.6 + .5 * dm); // light gathered on the rim away from the lamp
  col = clamp(col, 0., 1.);
  col = mix(col, col * col * (3. - 2. * col), .35); // contrast
  vec3 nr = normalize(mix(n, ng, dm)), R = vec3(2. * nr.z * nr.xy, 2. * nr.z * nr.z - 1.);
  col += room(R) * (.12 + .26 * dm + .8 * fres) * (.5 + .5 * smoothstep(0., .25, x)); // the room mirrored in the wet surface, stronger towards the rim
  col = min(col + pow(nh, 160.) * .9 + glint, vec3(1.));
  a *= aa;
  // its shadow on what is under it, away from the lamp: a dark line where it touches, a wide soft one further out, and inside it the
  // coloured light the jelly gathers. The falling drop's shadow lies further off and softer while the drop is high.
  float lf = uLift * (1. - smoothstep(uDrop.z * 2.5, uDrop.z * 6., length(p - uDrop.xy)));
  vec2 so = vec2(.013, .021) * uR.y * (1. + 1.5 * lf);
  float d1 = body(p - so * .3), d2 = body(p - so);
  float sa = (smoothstep(-uW * .22, uW * .04, d1) * .32 * (1. - .8 * lf) + smoothstep(-uW * (1. + .5 * lf), uW * (.2 + .5 * lf), d2) * .3) * (1. - aa);
  float band = exp(-sq((d2 - uW * .2) / (uW * .13))) * (1. - smoothstep(0., .12, lf)) * (1. - aa);
  vec3 sc = mix(mix(vec3(.1, .06, .34), gel * .7, .35), gel * .9 + .25, band * .7); // a shadow with the jelly's colour in it, not grey
  sa *= 1. - .3 * band;
  vec4 o = vec4(col * a + sc * sa * (1. - a), a + sa * (1. - a));
  if (uRip > 0.) { // where the drop went in, two waves run out over the phone's glass and stop at its edge: a lit crest, a dark line behind it
    vec2 gq = abs(p - uGlass.xy) - uGlass.zw + uGlass.z * .3;
    float gm = uGlass.z > 0. ? 1. - smoothstep(-uW * .14, uW * .04, length(max(gq, 0.)) + min(max(gq.x, gq.y), 0.) - uGlass.z * .3) : 1.;
    vec2 rv = (p - uRipAt) / uW;
    float rr = length(rv), fade = (1. - uRip) * (1. - uRip) * gm, side = dot(rv / max(rr, .001), normalize(L.xy));
    for (int i = 0; i < 2; i++) {
      float r = .3 + 2.7 * uRip - .55 * float(i), amp = fade * (1. - .5 * float(i)) * step(.15, r);
      float crest = exp(-sq((rr - r) / .07)) * amp * (.55 + .4 * side), dark = exp(-sq((rr - r + .11) / .08)) * amp * .26;
      o = o * (1. - dark) + vec4(vec3(.1, .06, .34) * dark, dark);
      o = o * (1. - crest) + vec4(mix(sky, vec3(1.), .7) * crest, crest);
    }
  }
  if (uBitN > 0.) { // what the landing throws up and what stays on the glass: small beads of the same jelly, each with its shadow
    for (int i = 0; i < 8; i++) {
      vec4 b = uBit[i];
      if (b.z <= 0.) continue;
      vec2 q = (p - b.xy) / b.z; q.y /= b.w; q.x *= sqrt(b.w);
      float m = dot(q, q);
      if (m > 6.) continue;
      float sh = (1. - smoothstep(.5, 1.3, length(q - vec2(.28, .46)))) * .3 * (1. - o.a);
      o += vec4(mix(vec3(.1, .06, .34), gel * .7, .35) * sh, sh);
      if (m < 1.) {
        float z = sqrt(1. - m), rim = sqrt(m), ab = 1. - smoothstep(1. - 1.6 / b.z, 1., rim), tow = dot(q / max(rim, .001), normalize(L.xy));
        vec3 c = pow(gel, vec3(.5 + .8 * z)); // deeper in the middle
        c *= 1. - .42 * smoothstep(.25, 1., m) * smoothstep(-.3, .9, tow); // darker inside the rim on the lamp's side
        c += (gel * .35 + .65) * .6 * smoothstep(.3, .95, m) * smoothstep(0., .95, -tow) * (1. - smoothstep(.88, 1., m)); // the light it gathers on the far side
        c = mix(c, gel * gel * .5, .55 * smoothstep(.8, 1., m));
        c += .95 * (1. - smoothstep(0., .22, length(q - vec2(-.36, -.4)))) + .3 * (1. - smoothstep(0., .1, length(q - vec2(.3, .38)))); // the window, and a small second glint
        o = o * (1. - ab) + vec4(min(c, vec3(1.)) * ab, ab);
      }
    }
  }
  gl_FragColor = o;
}`;
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const unit = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => { v = unit(v); return v * v * (3 - 2 * v); };
  // While the wash runs, the scroll that started it must not move the page underneath. A scroll is a stream of events that can
  // outlast the wash (a trackpad keeps sending them), so the page is let go only once that stream has stopped.
  let hushed = false, letting = false, last = 0, tries = 0;
  const still = (e) => { if (e.type !== 'keydown' || [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home'].includes(e.key)) { last = performance.now(); kick++; if (e.cancelable) e.preventDefault(); } }; // each one also shakes the jelly a little
  const hush = (on) => {
    const set = (add) => { for (const type of ['wheel', 'touchmove', 'keydown']) (add ? addEventListener : removeEventListener)(type, still, { passive: false }); };
    if (on) { if (!hushed) { hushed = true; set(true); } return; }
    if (!hushed || letting) return;
    const go = () => { if (tries++ < 25 && performance.now() - last < 170) return setTimeout(go, 80); letting = hushed = false; set(false); }; // at most 2 s more
    letting = true; go();
  };
  // The wash's own sounds, only for a visitor who turned the film's sound on. They are fetched and made ready inside that
  // press (a browser lets a page start sound only from a press), and played from the frame in which the thing happens.
  let ac = null, loud = false;
  const tones = {};
  const tune = () => {
    if (ac) return ac.resume && ac.resume().catch(() => {});
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      for (const name of ['wash', 'plip']) fetch('media/' + name + '.mp3').then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then((b) => (tones[name] = b)).catch(() => {});
    } catch { ac = null; }
  };
  const sfx = (name, gain) => {
    if (!loud || !ac || !tones[name]) return;
    try { const src = ac.createBufferSource(), vol = ac.createGain(); src.buffer = tones[name]; vol.gain.value = gain; src.connect(vol); vol.connect(ac.destination); src.start(); } catch {}
  };
  const untune = (ms) => { const a = ac; ac = null; if (a) setTimeout(() => { try { a.close(); } catch {} }, ms); };
  const enter = () => { close(true); if (el && el.isConnected) el.remove(); }; // the screen is covered: the film leaves, the site starts

  // The gel's program is built ahead, while the film plays: building it at the moment of the scroll would hold the picture
  // still for a third of a second on a first visit. Nothing here waits for the result; gel() asks for it when it is needed.
  let made = null;
  const prep = (now) => {
    if (made || !open || (washing && now !== true)) return made;
    try {
      const cv = document.createElement('canvas');
      const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return null;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
      const fs = sh(gl.FRAGMENT_SHADER, SHADER);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, 'a');
      gl.linkProgram(prog);
      const m = (made = { cv, gl, prog, fs });
      gl.flush(); // a canvas that is not on the page sends nothing to the graphics card until asked
      // once it is built, draw one small frame with it, so the first real frame has nothing left to prepare
      const done = gl.getExtension('KHR_parallel_shader_compile');
      const warm = () => {
        if (made !== m || washing) return;
        try {
          if (done && !gl.getProgramParameter(prog, done.COMPLETION_STATUS_KHR)) return setTimeout(warm, 120);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
          gl.useProgram(prog);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.flush();
        } catch {}
      };
      if (now !== true) setTimeout(warm, 120);
    } catch {}
    return made;
  };
  const unprep = () => { if (made) { const x = made.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); made = null; } }; // the film left another way

  const gel = () => {
    const was = made || prep(true);
    if (!was) return false;
    const { cv, gl, prog } = was;
    made = null;
    const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H))); // at most 2.4 million points a frame
    cv.width = Math.round(W * k);
    cv.height = Math.round(H * k);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) || gl.isContextLost()) { try { console.warn('intro wash: plain version shown.', gl.getProgramInfoLog(prog), was.fs ? gl.getShaderInfoLog(was.fs) : ''); } catch {} return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, cv.width, cv.height);
    const at = {}, U = (name) => at[name] || (at[name] = gl.getUniformLocation(prog, name));
    const tex = (slot, name) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([246, 244, 255, 255]));
      gl.uniform1i(U(name), slot);
    };
    tex(0, 'uFilm');
    tex(1, 'uGlow');
    const glow = el.querySelector('.intro__glow');
    const tiny = Object.assign(document.createElement('canvas'), { width: 8, height: 5 }), pen = tiny.getContext('2d'); // so few points that stretching it over the screen gives a smooth blur
    const send = (slot, source) => { try { gl.activeTexture(gl.TEXTURE0 + slot); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); } catch {} };
    // where a point of the screen falls in the film's picture, the way css/intro.css places it (object-fit: cover, object-position: 50% 54.5%)
    const pic = el.querySelector('.intro__still'); let lent = false; // while the film waits for a press its still is on screen, so the still is what the jelly bends; it also gives the size if the film has none yet
    const fr = film.getBoundingClientRect(), gr = glow.getBoundingClientRect(), vw = film.videoWidth || pic.naturalWidth || 16, vh = film.videoHeight || pic.naturalHeight || 9;
    const fs = Math.max(fr.width / vw, fr.height / vh), fx = fr.x + (fr.width - vw * fs) * 0.5, fy = fr.y + (fr.height - vh * fs) * (el.classList.contains('is-tall') ? 0.5 : 0.545); // as the film is placed in css/intro.css
    gl.uniform2f(U('uFA'), 1 / (k * vw * fs), 1 / (k * vh * fs));
    gl.uniform2f(U('uFB'), -fx / (vw * fs), -fy / (vh * fs));
    gl.uniform4f(U('uGRect'), gr.x * k, gr.y * k, gr.width * k, gr.height * k);
    gl.uniform1f(U('uGlowA'), parseFloat(getComputedStyle(glow).opacity) || 1);
    gl.uniform2f(U('uR'), cv.width, cv.height);
    const edge = Math.min(W, H) * 0.075 * k; // how wide the rounded edge of the jelly is
    gl.uniform1f(U('uW'), edge);
    cv.className = 'intro-wash';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.display = 'none';
    document.body.append(cv);

    const radius = Math.min(46, Math.max(20, Math.min(W, H) * 0.046));
    let swapped = false, lost = false, phone = null, aim = null, hung = 0, cut = 0, cutAt = 0, cutLen = 0, landed = 0;
    const bit = new Float32Array(32);
    const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }; // the same splash every time
    cv.addEventListener('webglcontextlost', () => { lost = true; });
    // where the drop goes: the screen of the phone in the hero's film (js/fx.js puts it in the page when the site starts)
    const target = () => {
      phone = phone || document.querySelector('.fx-phone');
      if (!phone) return null;
      const r = phone.getBoundingClientRect();
      if (!r.width || r.right < 0 || r.left > W) return null;
      const x = r.left + r.width * 0.5;
      if (landed) return { x, y: r.top + r.height * aim.part, part: aim.part, r }; // once the drop is in, what it left stays with the phone wherever the page goes
      for (const part of [0.46, 0.3]) { const y = r.top + r.height * part; if (y > H * 0.34 && y < H - 24) return { x, y, part, r }; } // its screen, or its top when the screen is below the fold
      return null;
    };
    // t: where the jelly is on its way, in ms of the wash. Once the jelly has taken over it runs like a clock (one that never
    // jumps: if the page stalls while the site starts under the jelly, the jelly waits instead of skipping ahead). Before
    // that, a spring pulls it to where the scroll says, so it overshoots a little and settles. live: time for the waves.
    let t = 0, prev = 0, live = 0, vel = 0, rate = 1, slosh = 0, sloshV = 0, awake = false, dead = false;
    const rest = () => { awake = false; prev = 0; t = vel = acc = 0; cv.style.display = 'none'; if (el) el.classList.remove('is-lifted'); if (film && vol !== null) { try { film.volume = vol; } catch {} } vol = null; }; // it sank back: the film goes on
    const frame = (clock) => {
      if (dead) return;
      const dt = prev ? Math.min(clock - prev, 34) : 0, sec = dt / 1000, before = vel;
      prev = clock;
      live += dt;
      if (lost) {
        if (!washing) { stage = false; rest(); return cv.remove(); } // from here on the plain wash
        if (!swapped) enter();
        hush(false); untune(1500);
        return cv.remove();
      }
      if (washing) { rate += (1 - rate) * Math.min(1, dt / 220); t += dt * rate; vel = 1000 * rate; }
      else {
        if (!finger && clock - lastIn > 140) acc *= Math.exp(-dt / 170); // the scroll has stopped: it lets go
        const goal = acc > 1 ? GEL.cover * Math.cbrt(Math.min(0.5, 0.05 + 0.9 * acc / H) / 4) : 0;
        vel += ((goal - t) * 150 - vel * 13) * sec;
        t = Math.max(0, t + vel * sec);
        if (film && vol !== null) { try { film.volume = vol * (1 - 0.45 * unit(acc / reach())); } catch {} }
        if (acc >= reach()) { rate = Math.min(1.7, Math.max(1, vel / 1000)); commit(); }
        else if (acc <= 1 && t < 4 && Math.abs(vel) < 30) return rest();
      }
      // the edge shivers when the jelly is pushed, pulled or let go, and with every further scroll event
      sloshV += (-slosh * 240 - sloshV * 8) * sec + (vel - before) * 0.006 + Math.min(kick, 3) * 2.2;
      kick = 0;
      slosh = Math.max(-0.6, Math.min(0.9, slosh + sloshV * sec));
      if (!swapped) {
        const stills = !pic.hidden; // the still is on screen (the film waits for a press, or was pressed and has not started yet)
        if (film.readyState >= 2 && !stills) send(0, film); else if (stills && !lent && pic.naturalWidth) { send(0, pic); lent = true; }
        try { pen.drawImage(glow, 0, 0, 8, 5); send(1, tiny); } catch {}
        if (t >= GEL.swap) { swapped = true; enter(); }
      }
      const up = unit(t / GEL.cover), off = unit((t - GEL.leaveFrom) / GEL.leave);
      const bottom = H * (1.14 - 1.34 * ease(off)), swell = Math.sin(Math.PI * off) * (1 + 0.6 * slosh);
      // the drop: the leaving jelly leaves a blob behind above the phone, on a strand that stretches and thins; the strand
      // snaps, goes back into the jelly, and the drop falls into the phone
      if (swapped && !hung && off < 0.5) aim = target() || aim;
      else if (aim) aim = target() || aim;
      let strand = 0, thin = 0.03, drop = [0, 0, 0, 1], ring = 0, lift = 0, bits = 0;
      if (aim) {
        const px = aim.x / H, from = Math.max(H * 0.14, aim.y - H * 0.34);
        const rim = bottom + swell * H * (0.05 + 0.06 * (0.55 * Math.sin(px * 5.1 + 3.9 + live * 0.0019) + 0.30 * Math.sin(px * 9.7 + 8.97 - live * 0.0027) + 0.15 * Math.sin(px * 17.3 + 15.99 + live * 0.0039))); // the jelly's lower edge above the phone, as the shader draws it
        if (!hung && off > 0.3 && rim <= from) hung = t;
        if (hung) {
          const on = t - hung;
          if (!cut && (on > GEL.hang || from - rim > H * 0.26)) { cut = t; cutAt = from + H * 0.05 * smooth(on / GEL.hang); cutLen = Math.max(0, cutAt - radius * 0.3 - rim) / H; }
          if (!cut) {
            const y = from + H * 0.05 * smooth(on / GEL.hang); // it sags a little while it hangs
            strand = Math.max(0, y - radius * 0.3 - rim) / H;
            drop = [aim.x, y, radius * (0.55 + 0.45 * smooth(on / 160)), 1];
            lift = 0.3;
          } else {
            const fell = (t - cut) / GEL.fall, sunk = (t - cut - GEL.fall) / 150;
            strand = cutLen * (1 - smooth((t - cut) / 130));
            if (fell < 1) lift = (1 - fell * fell) * (0.3 + 0.7 * smooth(fell * 3)); // it comes away from the page as it falls, and lands on it
            if (fell < 1) drop = [aim.x, cutAt + (aim.y - cutAt) * fell * fell, radius, 1 + 0.34 * Math.sin(Math.PI * Math.min(1, fell * 1.12))]; // faster and faster, a little longer than wide
            else {
              if (!landed) { // the drop is in: the phone takes it, and it is heard
                landed = t;
                sfx('plip', 0.8);
                if (phone && phone.animate) phone.animate([{ transform: 'none' }, { transform: 'translateY(6px) scale(1.04)', offset: 0.3 }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.3, 1.5, .5, 1)' });
              }
              const on = t - landed, box = aim.r, size = radius / 46;
              if (sunk < 1) drop = [aim.x, aim.y, radius * (1 - smooth(sunk)), 1 - 0.3 * smooth(sunk * 2)]; // it flattens as it goes in
              ring = unit(on / 760);
              bit.fill(0);
              // five small beads are thrown up and fall back
              [28, 62, 96, 124, 152].forEach((deg, i) => {
                const life = 380 + 160 * rnd(i + 5), speed = (0.42 + 0.3 * rnd(i)) * size, a = deg * Math.PI / 180;
                if (on > life) return;
                const r = radius * (0.15 + 0.11 * rnd(i + 9)) * smooth((on - 50) / 70) * (1 - smooth((on - life * 0.6) / (life * 0.4)));
                bit.set([(aim.x + Math.cos(a) * speed * on) * k, (aim.y - Math.sin(a) * speed * on + 0.00105 * size * on * on) * k, r * k, 1 + 0.25 * smooth(on / 120)], bits++ * 4);
              });
              // three stay on the glass: each hops to its place, shivers, slides down a little in two goes, and is taken in
              [[-0.055, -0.05, 0.36, 2100, 350, 0.06], [0.06, 0.03, 0.27, 2400, 600, 0.085], [-0.015, 0.1, 0.21, 1900, 250, 0.05]].forEach(([ox, oy, part, life, wait, slide], i) => {
                if (on > life) return;
                const hop = smooth(on / 170), down = 0.55 * smooth((on - wait) / 700) + 0.45 * smooth((on - wait - 900) / 600);
                const x = aim.x + box.width * ox * hop, y = aim.y + box.height * ((Math.max(aim.part + oy, 0.31) - aim.part) * hop + slide * down) - radius * 0.5 * Math.sin(Math.PI * hop);
                const moving = Math.sin(Math.PI * unit((on - wait) / 700)) + Math.sin(Math.PI * unit((on - wait - 900) / 600));
                const r = radius * part * smooth((on - 70) / 90) * (1 - smooth((on - life + 420) / 420));
                bit.set([x * k, y * k, r * k, 1 + 0.16 * moving + 0.22 * Math.sin(on / 38) * Math.exp(-on / 170) * hop], (5 + i) * 4);
                bits++;
              });
            }
          }
          thin = 0.03 / (1 + 7 * strand);
        }
      }
      const gone = landed && aim.r && (aim.r.bottom < 0 || aim.r.top > H); // the phone has been scrolled away
      const over = cut ? landed && (gone || t > landed + 2500) : hung ? false : t > GEL.end; // no phone on screen: it ends when the jelly has left
      gl.uniform1f(U('uS'), live / 1000);
      gl.uniform1f(U('uTopBase'), H * (1.12 - 1.30 * ease(up)) * k);
      gl.uniform1f(U('uTopSwell'), Math.pow(Math.sin(Math.PI * up), 0.8) * (1 + 0.9 * slosh));
      gl.uniform1f(U('uBotBase'), bottom * k);
      gl.uniform1f(U('uBotSwell'), swell);
      gl.uniform1f(U('uStrand'), strand);
      gl.uniform1f(U('uStrandW'), thin);
      gl.uniform1f(U('uLift'), lift);
      gl.uniform1f(U('uPhoneX'), aim ? aim.x / H : -9);
      gl.uniform1f(U('uSite'), swapped ? 1 : 0);
      gl.uniform1f(U('uTau'), swapped ? smooth((t - GEL.swap - 30) / 180) : 1 - smooth((t - (GEL.swap - 170)) / 160)); // solid for the moment the film and the site change places
      gl.uniform4f(U('uDrop'), drop[0] * k, drop[1] * k, drop[2] * k, drop[3]);
      gl.uniform1f(U('uRip'), ring > 0 && ring < 1 ? ring : 0);
      gl.uniform2f(U('uRipAt'), aim ? aim.x * k : 0, aim ? aim.y * k : 0);
      const box = landed ? aim.r : null; // the phone's glass, as it lies in its box (measured on the film: always covered by the phone)
      gl.uniform4f(U('uGlass'), box ? (box.left + box.width * 0.5) * k : 0, box ? (box.top + box.height * 0.51) * k : 0, box ? box.width * 0.118 * k : 0, box ? box.height * 0.255 * k : 0);
      gl.uniform4fv(U('uBit[0]'), bit);
      gl.uniform1f(U('uBitN'), landed ? bits : 0);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (cut && t > cut + 170 && aim.r) { // only the drop and the phone are left: nothing else of the screen is drawn
        const x0 = Math.max(0, Math.min(aim.r.left, aim.x - radius * 4)), x1 = Math.min(W, Math.max(aim.r.right, aim.x + radius * 4));
        const y0 = Math.max(0, Math.min(aim.r.top, drop[1] - radius * 4)), y1 = Math.min(H, Math.max(aim.r.bottom, aim.y + radius * 4));
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor(x0 * k), Math.floor((H - y1) * k), Math.ceil(Math.max(0, x1 - x0) * k), Math.ceil(Math.max(0, y1 - y0) * k));
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (t > GEL.end) hush(false); // the jelly has left: the page scrolls again, the drop follows the phone
      if (!over && t < 7000) requestAnimationFrame(frame);
      else { hush(false); untune(1500); cv.remove(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
    return {
      wake: () => { if (!awake && !dead) { awake = true; cv.style.display = ''; if (el) el.classList.add('is-lifted'); requestAnimationFrame(frame); } }, // the scroll cue steps aside while the jelly is up
      drop: () => { dead = true; cv.remove(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
    };
  };

  // without WebGL: three flat sheets in the same colours, one behind the other, with wavy edges that keep moving
  const flat = () => {
    const WASH = { cover: 620, hold: 690, leave: 700, lag: 75, end: 1600 }; // ms
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'intro-wash');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
    svg.innerHTML = '<defs>' + grad('intro-wash-0', ['#49c6ff', '#8a5cff']) + grad('intro-wash-1', ['#ff3d9a', '#8a5cff']) + grad('intro-wash-2', ['#2f5bff', '#8a5cff', '#ff3d9a']) + '</defs>' +
      [0, 1, 2].map((i) => `<path fill="url(#intro-wash-${i})" stroke="#fff" stroke-opacity=".5" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('');
    const sheets = [...svg.querySelectorAll('path')];
    document.body.append(svg);
    const X = [-6, 14, 32, 50, 68, 86, 106];
    const lead = [0.2, 0.75, 0.35, 1, 0.45, 0.8, 0.15]; // how far each point of an edge runs ahead: the edge is a row of soft tongues
    // one edge of one sheet at time t: where it is on its way from under the screen (112) to above it (-12), plus its wave
    const edge = (t, from, dur, sheet) => {
      const p = unit((t - from) / dur), swell = Math.sin(Math.PI * p);
      const base = 112 - 124 * ease(p);
      return X.map((x, j) => [x, base - swell * (14 * lead[(j + sheet * 2) % 7] + 5.5 * Math.sin(t / 95 + j * 1.9 + sheet * 2.1))]);
    };
    const line = (pts) => { // a smooth line through the points
      let d = '';
      for (let i = 1; i < pts.length - 1; i++) d += `Q${pts[i][0]} ${pts[i][1].toFixed(2)} ${(pts[i][0] + pts[i + 1][0]) / 2} ${((pts[i][1] + pts[i + 1][1]) / 2).toFixed(2)}`;
      const z = pts[pts.length - 1];
      return d + `L${z[0]} ${z[1].toFixed(2)}`;
    };
    const t0 = performance.now();
    let swapped = false;
    const frame = (clock) => {
      const t = clock - t0;
      sheets.forEach((path, i) => {
        const top = edge(t, i * WASH.lag, WASH.cover, i);
        const bottom = edge(t, WASH.hold + (2 - i) * WASH.lag * 1.2, WASH.leave, i + 3).reverse(); // the top sheet leaves first, the others trail behind it
        path.setAttribute('d', `M${top[0][0]} ${top[0][1].toFixed(2)}` + line(top) + `L${bottom[0][0]} ${bottom[0][1].toFixed(2)}` + line(bottom) + 'Z');
      });
      if (!swapped && t >= WASH.hold - 10) { swapped = true; enter(); }
      if (t < WASH.end) requestAnimationFrame(frame); else { hush(false); svg.remove(); untune(1500); }
    };
    requestAnimationFrame(frame);
  };

  const reach = () => innerHeight * 0.16; // this much scrolling and the jelly takes over
  // the jelly takes over: from here the wash runs by itself and the visitor is on the way in
  const commit = () => {
    if (washing) return;
    washing = true;
    if (el) el.classList.add('is-lifted');
    hush(true);
    loud = !!film && !film.muted;
    sfx('wash', 1);
    if (film && !film.muted) { const from = film.volume, t0 = performance.now(); const fade = () => { if (!open) return; try { film.volume = from * (1 - smooth((performance.now() - t0) / 560)); } catch {} if (film.volume > 0.01) requestAnimationFrame(fade); }; fade(); }
  };
  const ready = () => { if (stage === null) { try { stage = (ask !== 'flat' && gel()) || false; } catch { stage = false; } } return stage; };
  // px: how far this scroll event went, downwards. sure: enter at once (a key, a notch of a mouse wheel, a real swipe).
  const wash = (px, sure) => {
    if (!open || washing) return;
    if (calm) return close();
    if (!ready()) { if (sure || px > 4) { commit(); flat(); } return; } // without WebGL: the plain wash, at the first scroll
    if (vol === null && film && !film.muted) vol = film.volume;
    lastIn = performance.now();
    acc = sure ? Math.max(acc, reach()) : Math.max(0, acc + px);
    if (sure) commit();
    stage.wake();
  };

  const key = (e) => {
    if (e.key === 'Escape') close();
    else if (['ArrowDown', 'PageDown', 'End'].includes(e.key) || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) wash(0, true);
  };
  const wheel = (e) => {
    if (e.ctrlKey) return; // with Ctrl it is a pinch on a trackpad, not a scroll
    // A trackpad sends a close row of small steps that grow. A mouse wheel sends a large step out of nothing (100 px a notch,
    // less on a screen set to show things larger), or such steps with a pause between them. A wheel must enter at its first or
    // second notch, so when in doubt it is taken for a wheel: the mistake then is entering the site, never being kept out.
    const px = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1), size = Math.abs(e.deltaY), gap = e.timeStamp - lastWheel;
    const notch = e.deltaMode !== 0 || size >= 80 || (size >= 20 && gap > 45); // a slow scroll on a trackpad also pauses between steps, but its steps are a few px
    lastWheel = e.timeStamp;
    if (px > 4 || (px > 0 && acc > 0)) wash(px, notch); // a first step this small is not a scroll yet
    else if (px < 0 && acc > 0) wash(px, false); // scrolling back lets the jelly down again
  };
  const touch = (e) => {
    if (washing) return;
    const y = e.touches.length === 1 ? e.touches[0].clientY : null;
    if (e.type === 'touchstart') { touchY = y; return; }
    if (e.type === 'touchmove') {
      if (touchY === null || y === null) return;
      const dy = touchY - y;
      if (calm || !ready()) { if (dy > 30) wash(0, true); return; }
      if (dy > 8 || finger) { // the jelly follows the finger, up and back down
        finger = true;
        if (vol === null && film && !film.muted) vol = film.volume;
        lastIn = performance.now();
        acc = Math.max(0, dy * 1.3);
        stage.wake();
      }
      return;
    }
    // the finger is lifted: a real swipe enters, a small one lets the jelly sink back
    if (finger) { finger = false; lastIn = performance.now(); if (acc >= 52) wash(0, true); }
    touchY = null;
  };
  const vis = () => { if (document.hidden) film.pause(); else if (!el.classList.contains('is-held')) film.play().catch(() => {}); };

  const build = () => {
    const small = matchMedia('(max-width: 900px), (max-height: 600px)').matches; // by screen only: the browser's own guess of the line speed is not reliable
    // a phone held upright gets the film's upright cut, edge to edge: the same film and sound, laid out for a tall screen.
    // Only where the screen is at least 8 tall for 5 wide: on a squarer one (a tablet, a small phone under its browser's bars) that cut would lose its top and bottom.
    const up = matchMedia('(max-aspect-ratio: 5/8) and (max-width: 900px)'), pick = () => (up.matches ? 'media/intro-tall.mp4' : small ? 'media/intro-720.mp4' : 'media/intro-1080.mp4');
    el = document.createElement('div');
    el.className = up.matches ? 'intro is-tall' : 'intro';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Opening film');
    el.innerHTML =
      '<canvas class="intro__glow" width="64" height="36" aria-hidden="true"></canvas>' + // the film's own colours, blurred, wherever the film does not reach
      '<video class="intro__film" muted playsinline preload="auto"></video>' +
      '<img class="intro__still" alt="" hidden>' + // the film's still, over the film, while the film waits for a press (see held)
      '<p class="intro__logo" aria-hidden="true">Aesthetic Edge Marketing</p>' + // only on a screen held upright, where the film leaves room above it
      '<button class="intro__play" type="button" hidden>Play the film</button>' +
      '<div class="intro__bar"><button class="intro__btn intro__sound" type="button" aria-pressed="false">Sound on</button>' +
      // what scrolling does here. Words and one arrow, not a control: Skip and the keyboard already enter the site.
      '<span class="intro__btn intro__cue" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg><span></span></span>' +
      '<button class="intro__btn intro__skip" type="button">Skip</button></div>';
    film = el.querySelector('.intro__film');
    const glow = el.firstChild, pen = glow.getContext('2d');
    const paint = () => {
      if (!open) return;
      if (film.readyState >= 2 && !el.classList.contains('is-held')) pen.drawImage(film, 0, 0, glow.width, glow.height);
      if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(paint); else requestAnimationFrame(paint);
    };
    paint();
    const play = el.querySelector('.intro__play'), sound = el.querySelector('.intro__sound'), pic = el.querySelector('.intro__still');
    const setSound = (on) => { if (on) tune(); film.muted = !on; sound.setAttribute('aria-pressed', on); sound.textContent = on ? 'Sound off' : 'Sound on'; };
    sound.onclick = () => setSound(film.muted);
    film.onclick = () => (el.classList.contains('is-held') ? play.click() : setSound(film.muted)); // on the still, a tap anywhere starts the film
    el.querySelector('.intro__skip').onclick = close;
    // the film ran to its end: the site is entered through the same wash as a scroll (a plain fade for reduced motion, see wash()).
    // If the wash has not taken the film away 2.5 s later (a tab in the background draws nothing), the film leaves by itself.
    film.onended = () => { wash(0, true); setTimeout(() => { if (open) close(); }, 2500); };
    film.onerror = close;
    const cue = el.querySelector('.intro__cue'), swipe = matchMedia('(pointer: coarse)').matches;
    cue.lastChild.textContent = swipe ? 'Swipe up' : innerWidth < 560 ? 'Scroll' : 'Scroll to enter';
    if (swipe) cue.classList.add('is-up'); // a finger moves up, a wheel down
    film.onplaying = () => { clearTimeout(wait); clearTimeout(stall); pic.hidden = true; setTimeout(() => el.classList.add('is-cued'), 1500); /* the cue: once the first headline has been read */ if (!calm && ask !== 'flat' && !made && stage === null) setTimeout(prep, 400); };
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
    // the browser refused to start it (a phone that saves power, its own settings): a still of the film and a button; a press may start it with sound.
    // The still is a picture of its own, fetched with the film, not the film's poster: on an iPhone the poster way showed an empty screen
    // (seen 2026-12-26, probably Low Power Mode). It stays until the film really plays.
    const frame = () => (up.matches ? 'media/intro-tall.webp' : 'media/intro.webp');
    const show = () => { if (pic.getAttribute('src') !== frame()) pic.src = frame(); pic.hidden = false; };
    const tint = () => { if (open && pic.naturalWidth && el.classList.contains('is-held')) pen.drawImage(pic, 0, 0, glow.width, glow.height); }; // its colours beside it, as with the film
    pic.onload = tint;
    const held = () => { clearTimeout(wait); show(); el.classList.add('is-held'); tint(); play.hidden = false; play.focus(); };
    // nothing of the film may be loaded yet: if it has not started 8 s after the press (slow line), the visitor is let in
    play.onclick = () => { el.classList.remove('is-held'); play.hidden = true; film.currentTime = 0; setSound(true); clearTimeout(wait); wait = setTimeout(close, 8000); film.play().catch(close); };
    for (const c of document.body.children) c.inert = true;
    document.body.append(el);
    addEventListener('keydown', key);
    addEventListener('wheel', wheel, { passive: true });
    addEventListener('touchstart', touch, { passive: true });
    addEventListener('touchmove', touch, { passive: true });
    addEventListener('touchend', touch, { passive: true });
    addEventListener('touchcancel', touch, { passive: true });
    document.addEventListener('visibilitychange', vis);
    film.src = pick();
    pic.src = frame(); // hidden; ready if the film may not start
    // the phone is turned while the film plays: the other cut takes over at the same moment (the two share their timing)
    up.addEventListener('change', () => {
      if (!open || washing) return;
      const t = film.currentTime, m = film.muted, still = el.classList.contains('is-held');
      el.classList.toggle('is-tall', up.matches); film.src = pick(); film.muted = m;
      if (still) show(); else { film.currentTime = t; film.play().catch(close); }
    });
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
