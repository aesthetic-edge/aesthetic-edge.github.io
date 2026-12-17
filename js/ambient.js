// Ambient depth behind the chapters: a pearl that drifts from chapter to chapter,
// drops of clear serum at different depths, and a band of silk down the page.
// Lit by a photographed studio (media/studio.hdr, Poly Haven, CC0), drawn on one
// fixed canvas behind the text; their soft shadows fall on the page itself.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export function initAmbient({ mobile, reduced }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ambient';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const shadows = !mobile;
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let ready = false; // nothing is drawn until the light has arrived: building a stand-in first cost a second pause under the entrance
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.z = 14;
  const key = new THREE.DirectionalLight(0xfff3ec, 1.6);
  key.position.set(-4, 6, 9);
  if (shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0004;
  }
  scene.add(key, key.target);

  const time = { value: 0 };
  const envMap = { value: null };
  // a breathing surface: the pearl and the drops are never quite round
  const WOBBLE = `float wob = sin(position.y * 2.3 + uT * 0.9) * sin(position.x * 1.9 + uT * 0.7) + sin(position.z * 2.7 - uT * 0.6) * 0.5;`;
  const breathe = (shader, amp) => {
    shader.uniforms.uT = time;
    shader.vertexShader = 'uniform float uT;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       ${WOBBLE}
       transformed += normal * wob * ${amp.toFixed(3)};`);
  };

  // the studio: reflections for everything, and the picture seen through the drops
  new RGBELoader().load('media/studio.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    envMap.value = hdr;
    pmrem.dispose();
    warm();
  }, undefined, () => { // the studio did not load: a plain room lights the pearl and the silk, the drops stay away
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    ready = true;
  });
  // the first draw compiles every shader and uploads every texture: done here, out of sight,
  // it would otherwise freeze the page for a second when the first chapter scrolls in
  const warm = () => {
    drops.forEach((m) => { m.visible = true; });
    weave(0, 0);
    // ready only after that draw: until then the layer stays out, and it fades in from nothing whenever the light arrives
    renderer.compileAsync(scene, camera).then(() => (window.requestIdleCallback || setTimeout)(() => { renderer.render(scene, camera); ready = true; dispatchEvent(new Event('ambient-ready')); }));
  };

  // B: the pearl. Nacre is layered: fine wavy bands change the colour play and break up the shine.
  const nacre = (() => {
    const w = 256, h = 128, c = document.createElement('canvas'); // a small map is enough for a pearl this size, and a quarter of the work while the page loads
    c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h);
    const waves = Array.from({ length: 7 }, (_, i) => [Math.random() * 6.28, 2 + i * 3.1, 0.6 + Math.random() * 1.6]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w * 6.283, v = y / h * 3.1416;
      let n = 0;
      for (let k = 0; k < waves.length; k++) { const wv = waves[k]; n += Math.sin(v * wv[1] + Math.sin(u * wv[2] + wv[0]) * 1.4 + wv[0]) / wv[1]; }
      const val = Math.max(0, Math.min(255, 128 + n * 70));
      const o = (y * w + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = val; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })();
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xe7dcd6, roughness: 0.2, metalness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 1, iridescenceIOR: 1.55, iridescenceThicknessRange: [220, 700], iridescenceThicknessMap: nacre,
    sheen: 0.7, sheenColor: new THREE.Color(0xf6cdd6), sheenRoughness: 0.32,
    bumpMap: nacre, bumpScale: 0.6, envMapIntensity: 1.35,
  });
  pearlMat.onBeforeCompile = (s) => breathe(s, 0.04);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 64 : 112, mobile ? 48 : 80), pearlMat);
  pearl.castShadow = shadows;
  scene.add(pearl);

  // A: drops of serum. Real refraction of the studio through the drop, its reflection at the rim,
  // and a hot specular glint; the clear middle lets the page show through.
  const dropGeo = new THREE.SphereGeometry(1, 64, 48);
  const p = dropGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { // pull the top of each sphere into the tip of a drop
    const y = p.getY(i), k = Math.max(0, y), pinch = 1 - k * k * 0.82;
    p.setXYZ(i, p.getX(i) * pinch, y + k * k * 0.9, p.getZ(i) * pinch);
  }
  dropGeo.computeVertexNormals();
  const dropMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: time, uEnv: envMap, uTint: { value: new THREE.Color(0xfbe3df) }, uLight: { value: key.position.clone().normalize() } },
    vertexShader: `
      uniform float uT;
      varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 transformed = position;
        ${WOBBLE}
        transformed += normal * wob * 0.025;
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D uEnv; uniform vec3 uTint; uniform vec3 uLight;
      varying vec3 vN; varying vec3 vW;
      vec3 env(vec3 d) {
        vec2 uv = vec2(atan(d.z, d.x) * 0.15915 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31831 + 0.5);
        return texture2D(uEnv, uv).rgb;
      }
      void main() {
        vec3 V = normalize(vW - cameraPosition);
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float fr = 0.04 + 0.96 * pow(1.0 - max(dot(-V, N), 0.0), 5.0);
        vec3 R = reflect(V, N);
        // each colour bends a little differently: a hint of dispersion at the edges
        vec3 refr = vec3(env(refract(V, N, 0.745)).r, env(refract(V, N, 0.752)).g, env(refract(V, N, 0.76)).b) * uTint;
        vec3 refl = env(R);
        float spec = pow(max(dot(R, uLight), 0.0), 220.0) * 8.0;
        vec3 col = mix(refr, refl, fr) + spec;
        float lum = dot(refr, vec3(0.299, 0.587, 0.114));
        gl_FragColor = vec4(col, clamp(0.06 + lum * 0.42 + fr * 0.95 + spec, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const DROPS = (mobile
    ? [[1, 0.18, -2, 0.24, 1.35], [1, 0.72, 0, 0.18, 1.7]]
    : [[1, 0.2, -3, 0.36, 1.3], [1, 0.62, 1, 0.2, 1.75], [1, 0.85, -6, 0.16, 2.1], [1, 0.08, -5, 0.4, 1.1]]);
  const drops = DROPS.map(([side, y0, z, s, speed], i) => {
    const m = new THREE.Mesh(dropGeo, dropMat);
    m.scale.setScalar(s);
    m.userData = { side, y0, z, speed, ph: i * 1.7 };
    scene.add(m);
    return m;
  });

  // C: the silk. A real band of cloth: it twists, curls at its edges and shines along the weave.
  const SEG = mobile ? 140 : 220, ACROSS = 7;
  const silkGeo = new THREE.PlaneGeometry(1, 1, ACROSS - 1, SEG - 1); // positions are rewritten every frame
  const silkPos = silkGeo.attributes.position;
  const silkMat = new THREE.MeshPhysicalMaterial({
    color: 0xd2a797, roughness: 0.42, metalness: 0, sheen: 1, sheenColor: new THREE.Color(0xfff0ea), sheenRoughness: 0.22,
    anisotropy: 0.75, anisotropyRotation: Math.PI / 2, clearcoat: 0.15, clearcoatRoughness: 0.4,
    side: THREE.DoubleSide, transparent: true, opacity: 0.78, envMapIntensity: 1.1,
  });
  const silk = new THREE.Mesh(silkGeo, silkMat);
  silk.castShadow = shadows;
  silk.frustumCulled = false;
  scene.add(silk);

  // where their shadows land: an invisible sheet just above the page
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: 0.16 }));
  catcher.position.z = -8;
  catcher.receiveShadow = shadows;
  scene.add(catcher);

  // the pearl's place in each chapter, in screen terms: x -1..1, y -1..1, size
  const STOPS = [
    ['.work', 0.8, 0.46, 0.7], ['.services', 0.72, -0.1, 0.95], ['.process', -0.84, 0.55, 0.5],
    ['.numbers', 0.3, 0.7, 0.45], ['.contact', 0.82, 0.4, 0.65],
  ].map(([sel, ...v]) => ({ el: document.querySelector(sel), v, top: 0, bottom: 0 })).filter((s) => s.el);
  // where the chapters sit on the page, measured when the layout changes rather than on every frame
  const footer = document.querySelector('.footer');
  let footTop = Infinity;
  const measure = () => {
    const y = scrollY;
    STOPS.forEach((s) => { const r = s.el.getBoundingClientRect(); s.top = r.top + y; s.bottom = r.bottom + y; });
    footTop = footer ? footer.getBoundingClientRect().top + y : Infinity;
  };
  measure();
  new ResizeObserver(measure).observe(document.body);
  window.ScrollTrigger?.addEventListener('refresh', measure);

  let W = 0, H = 0, halfW = 1, halfH = 1;
  const size = () => {
    if (innerWidth === W && (innerHeight === H || matchMedia('(pointer: coarse)').matches)) return;
    W = innerWidth; H = innerHeight;
    // soft, out-of-focus shapes: on a large or dense screen they are drawn at no more than about three million pixels
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.5, Math.sqrt(3e6 / (W * H))));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    const sc = key.shadow.camera;
    sc.left = -halfW * 1.6; sc.right = halfW * 1.6; sc.top = halfH * 1.6; sc.bottom = -halfH * 1.6;
    sc.updateProjectionMatrix();
  };
  size();
  addEventListener('resize', size);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!mobile) addEventListener('pointermove', (e) => { mouse.tx = e.clientX / W * 2 - 1; mouse.ty = e.clientY / H * 2 - 1; }, { passive: true });

  const at = { x: STOPS[0]?.v[0] ?? 0.7, y: STOPS[0]?.v[1] ?? 0.4, s: STOPS[0]?.v[2] ?? 1 };
  let vis = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => k * k * (3 - 2 * k);

  const weave = (t, scroll) => {
    const hw = mobile ? 0.32 : 0.5; // half the width of the band, in world units
    const top = halfH + 1.2, len = (halfH + 1.2) * 2;
    for (let i = 0; i < SEG; i++) {
      const wy = top - (i / (SEG - 1)) * len;
      const py = (halfH - wy) / (2 * halfH) * H + scroll; // the page pixel this part of the band belongs to
      const u = py * 0.0009;
      const cx = (0.34 * Math.sin(u * 2.1 + 0.6 + t * 0.05) * Math.cos(u * 0.7)) * 2 * halfW;
      const th = u * 5.2 + t * 0.35; // the twist
      const lean = Math.cos(u * 3.1 + t * 0.2) * 0.35;
      const cz = -2.5 + Math.sin(u * 1.7 + t * 0.15) * 1.2;
      for (let j = 0; j < ACROSS; j++) {
        const s = j / (ACROSS - 1) * 2 - 1;
        const curl = (1 - s * s) * 0.14; // the cloth bows a little across its width
        const ox = Math.cos(th) * hw * s - Math.sin(th) * curl;
        const oz = Math.sin(th) * hw * s + Math.cos(th) * curl;
        silkPos.setXYZ(i * ACROSS + j, cx + ox, wy + ox * lean, cz + oz);
      }
    }
    silkPos.needsUpdate = true;
    silkGeo.computeVertexNormals();
  };

  const frame = (t, scroll) => {
    if (!ready) return;
    time.value = t;
    // nothing over the reel; in once the first chapter rises, out at the footer
    const first = (STOPS[0]?.top ?? 0) - scroll;
    const foot = footTop - scroll;
    const target = smooth(Math.min(1, Math.max(0, (H - first) / (H * 0.6)))) * smooth(Math.min(1, Math.max(0, (foot - H * 0.15) / (H * 0.5))));
    vis = lerp(vis, target, 0.08);
    canvas.style.opacity = vis.toFixed(3);
    if (vis < 0.005) return;

    // pearl: glide toward the stop of the chapter that holds the middle of the screen, blending at the seams
    let a = STOPS[0].v, b = a, k = 0;
    for (let i = 0; i < STOPS.length; i++) {
      if (STOPS[i].top - scroll <= H * 0.5) { a = STOPS[i].v; b = (STOPS[i + 1] || STOPS[i]).v; k = smooth(Math.min(1, Math.max(0, (H * 0.5 - (STOPS[i].bottom - scroll) + H * 0.35) / (H * 0.7)))); }
    }
    // on a phone the text fills the width: the pearl keeps to the lower corner
    const tx = mobile ? 0.78 : lerp(a[0], b[0], k), ty = mobile ? 0.78 : lerp(a[1], b[1], k), ts = lerp(a[2], b[2], k) * (mobile ? 0.6 : 1);
    at.x = lerp(at.x, tx, 0.04); at.y = lerp(at.y, ty, 0.04); at.s = lerp(at.s, ts, 0.04);
    mouse.x = lerp(mouse.x, mouse.tx, 0.05); mouse.y = lerp(mouse.y, mouse.ty, 0.05);
    pearl.position.set(at.x * halfW + mouse.x * 0.35, -at.y * halfH + Math.sin(t * 0.6) * 0.18 - mouse.y * 0.25, 0);
    pearl.scale.setScalar(at.s);
    pearl.rotation.set(t * 0.07, t * 0.11 + scroll * 0.0006, 0);

    // drops: drift up faster than the page, wrap round, sway, and lean away from the pointer
    drops.forEach((m) => {
      const d = m.userData;
      const span = halfH * 2 + 3;
      const yy = ((d.y0 * span - scroll * 0.0045 * d.speed + t * 0.12 * d.speed) % span + span) % span - span / 2;
      const depth = 1 + d.z * -0.06;
      m.position.set(d.side * halfW * (0.9 + 0.04 * Math.sin(t * 0.3 + d.ph)) * depth - mouse.x * 0.5 * (d.z + 6) * 0.1, yy, d.z);
      m.rotation.set(Math.sin(t * 0.4 + d.ph) * 0.25, t * 0.2 + d.ph, Math.sin(t * 0.5 + d.ph) * 0.18 + mouse.x * 0.15);
    });
    weave(t, scroll);
    drops.forEach((m) => { m.visible = !!envMap.value; }); // the drops need the studio to see through
    renderer.render(scene, camera);
  };

  return {
    frame,
    // one still frame for reduced motion
    still: () => frame(0, 0),
  };
}
