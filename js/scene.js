// Aesthetic Edge: the prism stage.
// One white beam (the brand) enters a glass prism (the studio) and leaves
// as four coloured rays (the channels). main.js drives `state` from scroll.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const CHANNEL_COLORS = ['#4de1ff', '#ffb547', '#ff4fa3', '#9b7bff'];
const RAY_ANGLES = [-0.06, -0.17, -0.28, -0.39]; // fan, radians, downward to the right

// Everything scroll can change. main.js tweens these values.
export const state = {
  x: 2.2, y: 0.1, scale: 1,   // rig placement
  spin: 0,                    // prism spin around its long axis (Y), radians
  turn: 0,                    // prism turn around Z, in "faces" (1 = 120deg)
  beam: 0,                    // incoming white beam, 0..1 reveal
  rays: 0,                    // outgoing rays, 0..1 reveal
  focus: [1, 1, 1, 1],        // per-ray intensity
  converge: 0,                // 0 = spectrum, 1 = rays merge into one white beam
  opacity: 1,                 // whole stage fade (applied on the canvas element)
  aim: 1,                     // 0..1 how much the cursor steers the incoming light (hero only)
  hover: -1,                  // index of the ray under the cursor, -1 = none
};

const rayVertex = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const rayFragment = /* glsl */`
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uReveal;
  uniform float uTime;
  uniform float uFadeIn;
  varying vec2 vUv;
  void main() {
    float d = abs(vUv.y - 0.5) * 2.0;
    float core = exp(-d * d * 60.0);
    float glow = exp(-d * d * 6.0) * 0.35;
    float head = smoothstep(uReveal, uReveal - 0.08, vUv.x);            // grows along its length
    float tail = smoothstep(0.0, uFadeIn, vUv.x) * (1.0 - smoothstep(0.7, 1.0, vUv.x));
    float flicker = 0.92 + 0.08 * sin(uTime * 3.0 + vUv.x * 18.0);
    float a = (core + glow) * head * tail * uIntensity * flicker;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

function makeRay(color, length, width, fadeIn) {
  const geo = new THREE.PlaneGeometry(length, width);
  geo.translate(length / 2, 0, 0); // starts at origin, points +X
  const mat = new THREE.ShaderMaterial({
    vertexShader: rayVertex,
    fragmentShader: rayFragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: 1 },
      uReveal: { value: 0 },
      uTime: { value: 0 },
      uFadeIn: { value: fadeIn },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

export function initScene(canvas, { mobile = false, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 1); // output lands at the page background after tone mapping + bloom
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 11);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ---- Rig: prism + beams move together
  const rig = new THREE.Group();
  scene.add(rig);

  // Triangular glass prism, triangle facing the camera, apex up
  const prismGeo = new THREE.CylinderGeometry(1.25, 1.25, 1.6, 3, 1);
  prismGeo.rotateX(Math.PI / 2);
  prismGeo.rotateZ(Math.PI);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transmission: 1,
    thickness: 1.6,
    ior: 1.6,
    dispersion: 6,
    iridescence: 0.25,
    iridescenceIOR: 1.3,
    clearcoat: 0.3,
    clearcoatRoughness: 0.05,
    envMapIntensity: 0.25,
    specularIntensity: 0.6,
    attenuationColor: new THREE.Color('#cfd8ff'),
    attenuationDistance: 6,
  });
  const prism = new THREE.Mesh(prismGeo, glass);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(prismGeo),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
  );
  prism.add(edges);
  rig.add(prism);

  // Soft inner glow sprite behind the prism (where the light splits)
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(200,210,255,.35)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glow.scale.set(2.6, 2.6, 1);
  glow.position.set(0.05, 0, -0.9);
  rig.add(glow);

  // Incoming white beam (from far left, rising slightly into the left face)
  // The beam always ends at the entry point on the left face; its angle can be steered by the cursor.
  const ENTRY = new THREE.Vector2(-0.35, -0.05);
  const BEAM_LEN = 16, BEAM_REST = 0.12;
  const beam = makeRay('#ffffff', BEAM_LEN, 0.24, 0.25);
  beam.position.z = -0.3;
  rig.add(beam);
  let beamAngle = BEAM_REST;

  // Four outgoing rays from the right face
  const rays = CHANNEL_COLORS.map((col, i) => {
    const r = makeRay(col, 14, 0.42, 0.04);
    r.position.set(0.45, -0.05, -0.3);
    r.rotation.z = RAY_ANGLES[i];
    rig.add(r);
    return r;
  });
  const white = new THREE.Color('#ffffff');
  const baseCols = CHANNEL_COLORS.map((c) => new THREE.Color(c));

  // Floating dust
  const COUNT = mobile ? 220 : 520;
  const pos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.03, color: 0xbfc6ff, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);

  // ---- Post: bloom makes the rays read as light
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), mobile ? 0.7 : 0.9, 0.5, 0.45);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- Pointer parallax
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, ax: 0, ay: 0, cx: -1, cy: -1, has: false };
  const finePointer = window.matchMedia('(pointer: fine)').matches && !reduced;
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    pointer.cx = e.clientX; pointer.cy = e.clientY; pointer.has = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.has = false; });

  // cursor -> point on the z=0 plane -> rig space -> angle into the entry point
  const v3 = new THREE.Vector3(), dir3 = new THREE.Vector3();
  function cursorAngle() {
    v3.set(pointer.ax, -pointer.ay, 0.5).unproject(camera);
    dir3.copy(v3).sub(camera.position).normalize();
    const d = -camera.position.z / dir3.z;
    v3.copy(camera.position).addScaledVector(dir3, d);
    rig.updateMatrixWorld();
    rig.worldToLocal(v3);
    const dx = Math.max(ENTRY.x - v3.x, 1.2); // light always arrives from the left
    const ang = THREE.MathUtils.clamp(Math.atan((ENTRY.y - v3.y) / dx), -0.5, 0.6);
    // to the right of the prism the cursor is exploring the rays: let the light settle
    const weight = THREE.MathUtils.clamp((ENTRY.x - v3.x) / 2.5, 0, 1);
    return THREE.MathUtils.lerp(BEAM_REST, ang, weight);
  }

  // which ray is under the cursor (screen-space distance to each ray's line)
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
  function rayUnderCursor() {
    if (!pointer.has) return -1;
    const w = window.innerWidth, h = window.innerHeight;
    let best = -1, bestD = 26;
    rays.forEach((r, i) => {
      a3.set(0.3, 0, 0); r.localToWorld(a3).project(camera);
      b3.set(7, 0, 0); r.localToWorld(b3).project(camera);
      const ax = (a3.x + 1) / 2 * w, ay = (1 - a3.y) / 2 * h;
      const bx = (b3.x + 1) / 2 * w, by = (1 - b3.y) / 2 * h;
      const vx = bx - ax, vy = by - ay;
      const t = ((pointer.cx - ax) * vx + (pointer.cy - ay) * vy) / (vx * vx + vy * vy);
      if (t < 0 || t > 1.4) return;
      const d = Math.hypot(ax + vx * t - pointer.cx, ay + vy * t - pointer.cy);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    // keep the composition on narrow screens
    camera.position.z = w <= 980 || w / h < 0.8 ? 15 : 11; // matches the CSS + stage breakpoint
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); loop(); }
  });

  function update(t) {
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;

    rig.position.set(state.x, state.y, 0);
    rig.scale.setScalar(state.scale);
    rig.rotation.x = pointer.sy * 0.08;
    rig.rotation.y = pointer.sx * 0.14;

    const idle = reduced ? 0 : Math.sin(t * 0.4) * 0.06;
    prism.rotation.z = state.turn * (Math.PI * 2 / 3) + idle;
    prism.rotation.y = state.spin + (reduced ? 0 : Math.sin(t * 0.3) * 0.22);

    // cursor-aimed light (hero): smooth the cursor, then the beam angle
    const aim = finePointer ? state.aim : 0;
    pointer.ax += (pointer.x - pointer.ax) * 0.12;
    pointer.ay += (pointer.y - pointer.ay) * 0.12;
    const target = aim > 0.001 && pointer.has ? THREE.MathUtils.lerp(BEAM_REST, cursorAngle(), aim) : BEAM_REST;
    beamAngle += (target - beamAngle) * 0.09;
    beam.rotation.z = beamAngle;
    beam.position.x = ENTRY.x - BEAM_LEN * Math.cos(beamAngle);
    beam.position.y = ENTRY.y - BEAM_LEN * Math.sin(beamAngle);
    const dev = beamAngle - BEAM_REST; // how far the light is steered
    state.hover = aim > 0.5 && state.rays > 0.9 ? rayUnderCursor() : -1;

    beam.material.uniforms.uReveal.value = state.beam * 1.1;
    beam.material.uniforms.uTime.value = t;
    glow.material.opacity = Math.min(1, state.beam * 1.2) * (0.55 + 0.15 * Math.sin(t * 2));

    const c = state.converge;
    rays.forEach((r, i) => {
      const u = r.material.uniforms;
      u.uReveal.value = state.rays * 1.1;
      u.uTime.value = t;
      const lit = state.hover === i ? 2.1 : state.hover >= 0 ? 0.55 : 1;
      u.uIntensity.value = state.focus[i] * (1 - c * 0.55) * lit * (1 + Math.abs(dev) * 0.8);
      u.uColor.value.copy(baseCols[i]).lerp(white, c);
      // steering the light bends and widens the spectrum
      const spread = THREE.MathUtils.clamp(1 + dev * 1.6, 0.45, 1.9);
      r.rotation.z = (RAY_ANGLES[i] * spread - dev * 0.75) * (1 - c) + (-0.02) * c;
    });

    dust.rotation.y = t * 0.01;
    dust.position.y = Math.sin(t * 0.2) * 0.2;
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (state.opacity <= 0.01) return; // stage hidden: skip the GPU work
    update(clock.getElapsedTime());
    composer.render();
  }
  loop();

  return { state, renderer };
}
