/* =================================================================
   Data layer: one fixed 2D canvas behind the content.
   - a sky of tiny live charts drifting in depth (reacts to the cursor)
   - live data streams in the quieter chapters
   - the prism's four rays bending into the revenue chart (Results)
   - a dotted globe with sample lead pings (Results)
   Restraint rules: hairlines in ink at low opacity, colour only on
   events, one event label on screen at a time, slow motion.
   ================================================================= */
const COLORS = ['#4de1ff', '#ffb547', '#ff4fa3', '#9b7bff'];
const INK = '237, 236, 240';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

// [sky, streams] intensity per chapter: one lead effect per chapter
const WEIGHTS = {
  top: [0.35, 0], noise: [0.6, 0.45], spectrum: [0.3, 0], results: [0.4, 0],
  method: [1, 1], work: [0.9, 0.75], forecast: [0.35, 0], edge: [0.3, 0],
};
const CITIES = [
  ['London', 51.5, -0.1], ['New York', 40.7, -74], ['Berlin', 52.5, 13.4], ['Toronto', 43.7, -79.4],
  ['Sydney', -33.9, 151.2], ['Dubai', 25.2, 55.3], ['Singapore', 1.35, 103.8], ['São Paulo', -23.5, -46.6],
  ['Paris', 48.9, 2.35], ['Austin', 30.3, -97.7], ['Amsterdam', 52.4, 4.9], ['Tel Aviv', 32.1, 34.8],
  ['Tokyo', 35.7, 139.7], ['Cape Town', -33.9, 18.4], ['Madrid', 40.4, -3.7], ['Chicago', 41.9, -87.6],
];
const STREAM_EVENTS = ['+1 lead', '+1 demo', 'CPA −8%', '+212 sessions', 'ROAS 5.1x', '+1 sign-up'];

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ink = (a) => `rgba(${INK}, ${a})`;
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function toXYZ(lat, lon) {
  const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
}

export function initDataLayer(canvas, { reduced, isMobile, getVelocity }) {
  const ctx = canvas.getContext('2d');
  const fine = window.matchMedia('(pointer: fine)').matches;
  let W = 0, H = 0, mobile = isMobile();
  let chapter = 'top';
  const wt = { sky: WEIGHTS.top[0], streams: 0 };
  const pointer = { x: -9999, y: -9999 };
  let items = [], streams = [], globe = null, label = null, prevPing = null;
  let last = performance.now(), time = 0;

  const resultsHead = document.querySelector('#results .section-head');
  const chartPanel = document.querySelector('.panel--chart');
  // element boxes cached in page coordinates (no layout reads inside the frame loop)
  const boxes = { head: null, chart: null };
  function cacheBoxes() {
    const abs = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top + window.scrollY, left: b.left, width: b.width, height: b.height }; };
    boxes.head = abs(resultsHead); boxes.chart = abs(chartPanel);
  }
  const live = (b, scroll) => b && { top: b.top - scroll, left: b.left, width: b.width, height: b.height, bottom: b.top - scroll + b.height };

  /* ---------- build ---------- */
  function build() {
    mobile = isMobile();
    const kinds = ['spark', 'bars', 'ring', 'spark', 'tick'];
    items = Array.from({ length: mobile ? 10 : 26 }, (_, i) => {
      const kind = kinds[i % kinds.length];
      const n = kind === 'bars' ? 6 : 14;
      const vals = Array.from({ length: n }, () => rand(0.25, 0.85));
      return {
        kind, z: rand(0.25, 1), x: rand(0.03, 0.97), y: Math.random(),
        vals, target: vals.slice(), next: rand(0, 2.5), c: COLORS[i % 4], hot: 0, num: Math.round(rand(120, 980)),
      };
    });
    streams = Array.from({ length: mobile ? 1 : 3 }, (_, i) => ({
      y: 0.3 + i * 0.2, c: COLORS[[0, 2, 3][i]], pts: Array.from({ length: 90 }, (_, k) => 0.5 + Math.sin(k * 0.3 + i) * 0.04),
      off: 0, phase: rand(0, 10), spike: -1, spikeText: '',
    }));
    const N = mobile ? 420 : 900;
    const dots = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      dots.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }
    globe = { dots, rot: 0.6, tilt: 0.38, pings: [], next: 1.2, arcs: [] };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mobile !== isMobile()) build();
  }

  /* ---------- the one event label ---------- */
  function showLabel(text, c, getPos, dur = 2.4, sub = '') {
    if (label && label.until > time) return false;
    label = { text, c, getPos, until: time + dur, t0: time, sub };
    return true;
  }
  function drawLabel() {
    if (!label || label.until <= time) return;
    const p = label.getPos();
    if (!p) return;
    const age = time - label.t0, left = label.until - time;
    const a = clamp(Math.min(age / 0.35, left / 0.5), 0, 1);
    const [x, y] = p;
    ctx.strokeStyle = ink(0.25 * a); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 26); ctx.stroke();
    ctx.font = `500 11px ${MONO}`;
    // flip to the left of the leader line when it would run off screen
    const flip = x + 6 + ctx.measureText(label.text).width > W - 12;
    const tx = flip ? Math.min(x - 6, W - 12) : Math.max(x + 6, 12);
    ctx.textAlign = flip ? 'right' : 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = hexA(label.c, 0.95 * a);
    ctx.fillText(label.text, tx, y - 28);
    if (label.sub) {
      ctx.fillStyle = ink(0.45 * a); ctx.font = `400 10px ${MONO}`;
      ctx.fillText(label.sub, tx, y - 42);
    }
  }

  /* ---------- sky of tiny charts ---------- */
  function drawSky(dt, scroll) {
    const span = H * 1.4;
    for (const it of items) {
      // live data: a new value every couple of seconds, eased in
      it.next -= dt;
      if (it.next <= 0) {
        it.next = rand(1.4, 3.2);
        const lastV = it.target[it.target.length - 1];
        it.target.shift();
        it.target.push(clamp(lastV + rand(-0.14, 0.18), 0.15, 0.95));
        if (it.kind === 'tick') { it.num += Math.round(rand(-6, 14)); it.txt = null; }
        if (it.kind === 'ring') it.target[0] = rand(0.35, 0.9);
      }
      for (let k = 0; k < it.vals.length; k++) it.vals[k] = lerp(it.vals[k], it.target[k], 1 - Math.exp(-dt * 3));

      const s = (mobile ? 0.7 : 1) * lerp(38, 104, it.z);
      const x = it.x * W;
      let y = (it.y * span - scroll * 0.14 * it.z) % span;
      if (y < 0) y += span;
      y -= H * 0.2;
      if (y < -s || y > H + s) continue;

      // cursor reaction: nearby charts light up and their bars rise
      const d = Math.hypot(pointer.x - x, pointer.y - y);
      it.hot = lerp(it.hot, d < 170 ? 1 - d / 170 : 0, 1 - Math.exp(-dt * 6));
      const a = (0.05 + 0.11 * it.z) * wt.sky + it.hot * 0.4;
      if (a < 0.01) continue;
      const stroke = it.hot > 0.15 ? hexA(it.c, a) : ink(a);
      ctx.lineWidth = it.z > 0.7 ? 1.1 : 0.8;
      ctx.strokeStyle = stroke; ctx.fillStyle = stroke;

      if (it.kind === 'spark') {
        const h = s * 0.42, n = it.vals.length;
        ctx.beginPath();
        for (let k = 0; k < n; k++) {
          const px = x - s / 2 + (k / (n - 1)) * s, py = y + h / 2 - it.vals[k] * h;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
        ctx.beginPath(); ctx.arc(x + s / 2, y + h / 2 - it.vals[n - 1] * h, 1.6, 0, Math.PI * 2); ctx.fill();
      } else if (it.kind === 'bars') {
        const n = it.vals.length, gap = s / n, bw = gap * 0.45, h = s * 0.5 * (1 + it.hot * 0.5);
        for (let k = 0; k < n; k++) {
          const bh = it.vals[k] * h;
          ctx.fillRect(x - s / 2 + k * gap, y + s * 0.25 - bh, bw, bh);
        }
      } else if (it.kind === 'ring') {
        const r = s * 0.2;
        ctx.strokeStyle = ink(a * 0.4);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = stroke;
        ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + it.vals[0] * Math.PI * 2); ctx.stroke();
      } else {
        ctx.font = `400 ${Math.round(lerp(9, 12, it.z))}px ${MONO}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        it.txt = it.txt || `▲ ${it.num.toLocaleString('en-US')}`;
        ctx.fillText(it.txt, x, y);
      }
    }
  }

  /* ---------- live data streams ---------- */
  function drawStreams(dt, vel) {
    if (wt.streams < 0.01) return;
    const n = streams[0].pts.length, gap = W / (n - 2);
    const speed = reduced ? 0 : 34 + Math.min(Math.abs(vel), 30) * 5; // px per second, capped
    for (const st of streams) {
      st.off += dt * speed;
      while (st.off >= gap) {
        st.off -= gap;
        st.pts.shift();
        st.phase += 0.35;
        let v = 0.5 + Math.sin(st.phase) * 0.05 + Math.sin(st.phase * 0.37) * 0.07 + rand(-0.015, 0.015);
        if (st.spike < 0 && Math.random() < 0.018 && (!label || label.until <= time)) {
          v = 0.5 + 0.32; st.spike = n - 1; st.spikeText = STREAM_EVENTS[Math.floor(Math.random() * STREAM_EVENTS.length)];
          const ref = st;
          showLabel(st.spikeText, st.c, () => (ref.spike >= 0 ? ptOf(ref, ref.spike) : null), 2.6);
        } else if (st.spike >= 0) st.spike -= 1;
        st.pts.push(v);
      }
    }
    function ptOf(st, i) {
      const amp = H * (mobile ? 0.08 : 0.11);
      return [i * gap - st.off, H * st.y - (st.pts[i] - 0.5) * amp];
    }
    for (const st of streams) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = ink(0.13 * wt.streams);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const [px, py] = ptOf(st, i);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
      if (st.spike >= 0) {
        const [px, py] = ptOf(st, st.spike);
        ctx.fillStyle = hexA(st.c, 0.9 * wt.streams);
        ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  /* ---------- rays bend into the revenue chart ---------- */
  function drawHandoff(scroll) {
    const r = live(boxes.chart, scroll);
    if (!r || mobile) return; // on phones the curves would cross the text
    const p = clamp(1 - (r.top - H * 0.62) / (H * 0.62), 0, 1);
    if (p <= 0 || p >= 1) return;
    const fade = Math.pow(Math.sin(Math.PI * p), 0.8) * 0.45;
    for (let i = 0; i < 4; i++) {
      const sx = W + 12, sy = H * (0.34 + i * 0.055);
      const ex = r.left + r.width * (0.18 + i * 0.21), ey = r.top + r.height * (0.78 - i * 0.16);
      const c1x = lerp(sx, ex, 0.45), c1y = sy, c2x = lerp(sx, ex, 0.8), c2y = ey - H * 0.12;
      const head = clamp(p * 1.15 - i * 0.05, 0, 1);
      ctx.strokeStyle = hexA(COLORS[i], fade); ctx.lineWidth = 1.2;
      ctx.beginPath();
      let hx = sx, hy = sy;
      for (let k = 0; k <= 40; k++) {
        const t = (k / 40) * head, u = 1 - t;
        hx = u * u * u * sx + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex;
        hy = u * u * u * sy + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey;
        k ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy);
      }
      ctx.stroke();
      ctx.fillStyle = hexA(COLORS[i], fade * 1.4);
      ctx.beginPath(); ctx.arc(hx, hy, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ---------- dotted globe with sample lead pings ---------- */
  function drawGlobe(dt, vel, scroll) {
    const hr = live(boxes.head, scroll);
    if (!hr) return;
    const R = mobile ? W * 0.36 : Math.min(W * 0.21, H * 0.36);
    const cx = mobile ? W * 0.8 : W * 0.75;
    const cy = mobile ? hr.top + R * 0.5 : hr.top + hr.height * 0.6;
    globe.onscreen = cy + R > 0 && cy - R < H;
    if (!globe.onscreen) return;
    const vis = clamp((H - (cy - R)) / (H * 0.45), 0, 1) * clamp((cy + R) / (H * 0.45), 0, 1) * (mobile ? 0.6 : 1);
    const g = globe;
    if (!reduced) g.rot += dt * (0.07 + Math.min(Math.abs(vel), 30) * 0.004);
    const cr = Math.cos(g.rot), sr = Math.sin(g.rot), ct = Math.cos(g.tilt), stt = Math.sin(g.tilt);
    const proj = (v) => {
      const x1 = v[0] * cr - v[2] * sr, z1 = v[0] * sr + v[2] * cr;
      const y2 = v[1] * ct - z1 * stt, z2 = v[1] * stt + z1 * ct;
      return [cx + x1 * R, cy - y2 * R, z2];
    };

    // outline + dots
    ctx.strokeStyle = ink(0.1 * vis); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    // dots batched into a few brightness buckets: one fill per bucket
    const B = 6, buckets = Array.from({ length: B + 1 }, () => []);
    for (const d of g.dots) {
      const q = proj(d);
      buckets[q[2] > 0 ? 1 + Math.min(B - 1, Math.floor(q[2] * B)) : 0].push(q);
    }
    for (let b = 0; b <= B; b++) {
      if (!buckets[b].length) continue;
      const a = b === 0 ? 0.05 : 0.16 + 0.5 * ((b - 0.5) / B);
      const s = b === 0 ? 1.1 : 1.7;
      ctx.fillStyle = ink(a * vis);
      ctx.beginPath();
      for (const q of buckets[b]) ctx.rect(q[0] - s / 2, q[1] - s / 2, s, s);
      ctx.fill();
    }

    // new ping every few seconds on the side facing us
    if (!reduced && vis > 0.5) {
      g.next -= dt;
      if (g.next <= 0) {
        g.next = rand(2.2, 3.4);
        const front = CITIES.filter((c) => proj(toXYZ(c[1], c[2]))[2] > 0.25);
        if (front.length) {
          const city = front[Math.floor(Math.random() * front.length)];
          const c = COLORS[Math.floor(Math.random() * 4)];
          const ping = { v: toXYZ(city[1], city[2]), c, t: 0 };
          g.pings.push(ping);
          if (prevPing && !mobile) g.arcs.push({ a: prevPing.v, b: ping.v, c, t: 0 });
          prevPing = ping;
          showLabel(`New lead · ${city[0]}`, c, () => { if (!g.onscreen) return null; const q = proj(ping.v); return q[2] > 0 ? [q[0], q[1]] : null; }, 2.4, 'sample');
        }
      }
    }
    // arcs (great circle, lifted off the surface)
    g.arcs = g.arcs.filter((ar) => (ar.t += dt) < 3);
    for (const ar of g.arcs) {
      const draw = clamp(ar.t / 1.1, 0, 1), fade = clamp((3 - ar.t) / 1, 0, 1);
      const dot = clamp(ar.a[0] * ar.b[0] + ar.a[1] * ar.b[1] + ar.a[2] * ar.b[2], -1, 1);
      const om = Math.acos(dot), so = Math.sin(om) || 1;
      ctx.strokeStyle = hexA(ar.c, 0.55 * fade * vis); ctx.lineWidth = 1;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= 32; k++) {
        const t = (k / 32) * draw;
        const ka = Math.sin((1 - t) * om) / so, kb = Math.sin(t * om) / so;
        const lift = 1 + Math.sin(Math.PI * t) * 0.18;
        const v = [(ar.a[0] * ka + ar.b[0] * kb) * lift, (ar.a[1] * ka + ar.b[1] * kb) * lift, (ar.a[2] * ka + ar.b[2] * kb) * lift];
        const [x, y, z] = proj(v);
        if (z < -0.1) { started = false; continue; }
        started ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        started = true;
      }
      ctx.stroke();
    }
    // pings: a dot and one expanding ring
    g.pings = g.pings.filter((p) => (p.t += dt) < 2.4);
    for (const p of g.pings) {
      const [x, y, z] = proj(p.v);
      if (z <= 0) continue;
      const k = p.t / 2.4;
      ctx.fillStyle = hexA(p.c, (1 - k) * 0.95 * vis);
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(p.c, (1 - k) * 0.6 * vis);
      ctx.beginPath(); ctx.arc(x, y, 2.4 + k * 16, 0, Math.PI * 2); ctx.stroke();
    }
    // honest tag (phones rely on the dashboard's own "Sample data" pill)
    if (mobile) return;
    ctx.font = `400 9px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = ink(0.3 * vis);
    ctx.fillText('LIVE LEAD MAP · SAMPLE DATA', cx, cy + R + 18);
  }

  /* ---------- loop ---------- */
  function frame() {
    const now = performance.now();
    const dt = reduced ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now; time += dt || 0.016;
    const vel = getVelocity();
    const [ts, tst] = WEIGHTS[chapter] || WEIGHTS.top;
    const ease = 1 - Math.exp(-(dt || 0.016) * 2.2);
    wt.sky = lerp(wt.sky, ts, ease); wt.streams = lerp(wt.streams, tst, ease);

    ctx.clearRect(0, 0, W, H);
    const scroll = window.scrollY;
    drawSky(dt, scroll);
    drawStreams(dt, vel);
    drawGlobe(dt, vel, scroll);
    drawHandoff(scroll);
    drawLabel();
  }

  build();
  resize();
  window.addEventListener('resize', resize);
  cacheBoxes();
  window.ScrollTrigger?.addEventListener('refresh', cacheBoxes);
  if (fine && !mobile) {
    window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
    document.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; });
  }
  window.gsap.ticker.add(frame);

  return {
    setChapter(key) { chapter = key; },
  };
}
