/* =================================================================
   The video ring: marketing videos on a cylinder around the camera.
   Scroll turns the ring; at the end the camera pulls out through it.
   Restraint: only the tiles in focus keep their colour.
   ================================================================= */
import * as THREE from 'three';

export const ring = {
  rot: 0,       // ring rotation, radians
  out: 0,       // 0 = camera inside the ring, 1 = pulled out above it
  textDim: 0,   // 0..1 dims the tiles while a line of text is on screen
  mono: 0,      // 0..1 drains colour while text is on screen; colour returns between lines
  boost: 0,     // 0..1 lights every tile evenly (the entrance looks through the name at the whole reel)
  fade: 1,      // whole canvas opacity (applied by main.js)
  lift: 0,      // 0..1 lowers the ring so its upper row sits on the horizon (the entrance name looks onto film, not the gap between rows)
  focus: 0,     // index of the video facing the camera (read only)
};

const vert = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const frag = /* glsl */`
  uniform sampler2D map;
  uniform float uDim;
  uniform float uGray;
  uniform float uAspect;
  uniform float uSheen;
  varying vec2 vUv;
  float roundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    vec4 c = texture2D(map, vUv);
    float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    vec3 col = mix(c.rgb, vec3(l), uGray);
    // rounded corners
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = roundedBox(p, vec2(uAspect * 0.5, 0.5), 0.035);
    float aa = max(fwidth(d), 0.0008);
    float a = 1.0 - smoothstep(-aa, aa, d);
    // a soft diagonal sheen, like light across glass, that slides as the ring turns
    float band = exp(-pow((vUv.x * 0.8 + vUv.y * 0.35 - uSheen) * 5.0, 2.0));
    col += vec3(0.07) * band * (1.0 - uGray * 0.6);
    // gentle falloff toward the edges, as a lens would
    col *= 1.0 - 0.18 * smoothstep(0.25, 0.75, length((vUv - 0.5) * vec2(1.0, 0.8)));
    // the back of a tile reads as dark glass
    float back = gl_FrontFacing ? 1.0 : 0.07;
    gl_FragColor = vec4(col * uDim * back, a);
    #include <colorspace_fragment>
  }
`;

export function initRing(canvas, { mobile, reduced, videos, posters }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.75 : 2));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  renderer.setClearColor(0x050506, 0); // clear, so the fibre line behind the page shows between the tiles
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  const group = new THREE.Group();
  scene.add(group);

  // one texture per video, shared by every tile that shows it
  const loader = new THREE.TextureLoader();
  const textures = posters.map((src) => {
    const t = loader.load(src);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  });
  const videoTex = videos.map((v) => {
    const t = new THREE.VideoTexture(v);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    // mipmaps keep distant tiles crisp instead of shimmering (desktop only: it costs a little each frame)
    if (!mobile) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    return t;
  });
  const N = videos.length;
  const live = new Array(N).fill(false);
  videos.forEach((v, i) => v.addEventListener('playing', () => { live[i] = true; }, { once: true }));

  const R = mobile ? 6.4 : 9;
  const W = mobile ? 1.7 : 1.8, H = W * 16 / 9;
  const ROWS = [{ y: -H * 0.56, off: 0 }, { y: H * 0.56, off: 0.5 }];
  const PER = mobile ? 12 : 16;
  const geo = new THREE.PlaneGeometry(W, H);
  const tiles = [];
  ROWS.forEach((row, r) => {
    for (let i = 0; i < PER; i++) {
      const vid = (i * 3 + r * 5) % N; // spread the videos so neighbours differ
      const mat = new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag, transparent: true, side: THREE.DoubleSide,
        uniforms: { map: { value: textures[vid] }, uDim: { value: 1 }, uGray: { value: 0 }, uAspect: { value: W / H }, uSheen: { value: 0 } },
      });
      const m = new THREE.Mesh(geo, mat);
      const a = ((i + row.off) / PER) * Math.PI * 2;
      m.position.set(Math.sin(a) * R, row.y, -Math.cos(a) * R);
      m.lookAt(0, row.y, 0);
      m.userData = { a, vid };
      group.add(m);
      tiles.push(m);
    }
  });

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!mobile && !reduced) {
    window.addEventListener('pointermove', (e) => {
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 74 : 55;
    camera.updateProjectionMatrix();
    // a 4K screen would otherwise ask for four times the pixels of a laptop: the film tiles stay sharp at six million
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.75 : 2, Math.sqrt(6e6 / (w * h))));
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);
  resize();

  const look = new THREE.Vector3();
  let active = true;
  const lerp = THREE.MathUtils.lerp;
  const smooth = THREE.MathUtils.smoothstep;

  function frame() {
    if (!active || document.hidden) return;
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;

    const o = ring.out;
    group.rotation.y = ring.rot;
    group.position.y = -ring.lift * H * 0.56;
    // phones sit near the back of the ring so more of the front arc fits the narrow screen
    camera.position.set(pointer.sx * 0.6, lerp(0, 7, o) - pointer.sy * 0.4, lerp(mobile ? 3.4 : 0, mobile ? 24 : 21, o));
    look.set(pointer.sx * 2, lerp(0, -1, o), lerp(-10, 0, o));
    camera.lookAt(look);

    // focus: tiles facing the camera are bright and in colour, the rest recede
    let best = -2;
    tiles.forEach((m) => {
      const ang = m.userData.a + ring.rot;
      const facing = Math.cos(ang); // 1 = straight ahead (camera looks down -z)
      const inside = 1 - o;
      const f = lerp(1, facing, inside);
      const u = m.material.uniforms;
      u.uDim.value = lerp(lerp(0.07, 0.95, ring.boost), 1, Math.pow(smooth(f, -0.1, 0.99), 1.6)) * (1 - ring.textDim * 0.5) * lerp(1, 0.75, o);
      u.uGray.value = (Math.max(lerp(1, 0, smooth(f, 0.45, 0.95)) * inside, ring.mono) + o * 0.85) * (1 - ring.boost);
      u.uSheen.value = 0.55 + Math.sin(ang) * 0.9;
      if (live[m.userData.vid]) u.map.value = videoTex[m.userData.vid];
      if (facing > best && m.position.y < 0.1) { best = facing; ring.focus = m.userData.vid; }
    });
    renderer.render(scene, camera);
  }

  return {
    frame,
    setActive(on) {
      if (on === active) return;
      active = on;
      videos.forEach((v) => (on && !reduced ? v.play().catch(() => {}) : v.pause()));
    },
  };
}
