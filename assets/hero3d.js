/* Hero scene: the AP org, live.
 *
 * The same shape as the org canvas in the product: Orchestrator, Finance, the AP
 * Employee and its agents, joined by lit ropes. An invoice travels in from
 * Outlook, is read, checked, approved and booked into Zoho Books, and each box it
 * reaches lights up.
 *
 * Rules it keeps:
 *  - Text on the page never depends on this file. If WebGL is missing or this
 *    throws, the container shows a still image instead.
 *  - prefers-reduced-motion draws one still frame and stops.
 *  - Nothing renders while the hero is off screen.
 *  - Pixel ratio is capped (lower on phones), and it never captures scroll.
 */
import * as THREE from '/assets/three.module.min.js?v=1';

const host = document.getElementById('scene');
const still = document.getElementById('scene-still');
const loading = document.getElementById('scene-loading');

function fail(err) {
  if (err) console.warn("hero3d:", err && err.message ? err.message : err);
  if (still) still.hidden = false;
  if (loading) loading.hidden = true;
}

start().catch(fail);

async function start() {
  if (!host) return;
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return fail();

  try { await document.fonts.load('600 40px "IBM Plex Sans"'); await document.fonts.load('500 24px "IBM Plex Mono"'); } catch (e) {}

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 820px)').matches;

  const C = {
    bg: 0x0b0b18, violet: 0x7b5cff, teal: 0x22d3bd, silver: 0xc9ccd8,
    amber: 0xf2a33a, ink: 0x15152a, line: 0x2a2a48,
  };

  const renderer = new THREE.WebGLRenderer({ antialias: !phone, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.bg, 18, 36);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const target = new THREE.Vector3(0, 0.35, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(4, 8, 10); scene.add(key);
  const rim = new THREE.PointLight(C.violet, 18, 30); rim.position.set(-6, 4, -4); scene.add(rim);
  const rim2 = new THREE.PointLight(C.teal, 14, 30); rim2.position.set(6, -2, 3); scene.add(rim2);

  // floor grid, fading into the fog
  const grid = new THREE.GridHelper(36, 36, C.line, C.line);
  grid.position.y = -3.1; grid.material.transparent = true; grid.material.opacity = 0.35;
  scene.add(grid);

  // ---- nodes -------------------------------------------------------------
  function labelTexture(title, role, accent) {
    const W = 512, H = 192, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const r = 22;
    g.fillStyle = '#12122a';
    g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, H, r) : g.rect(0, 0, W, H); g.fill();
    g.fillStyle = accent; g.fillRect(0, 0, 10, H);
    g.fillStyle = '#9a9ab8'; g.font = '500 30px "IBM Plex Mono", monospace';
    g.fillText(role.toUpperCase(), 40, 66);
    g.fillStyle = '#ffffff'; g.font = '600 56px "IBM Plex Sans", sans-serif';
    g.fillText(title, 40, 140);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const nodes = {};
  const W = 2.5, H = 0.94, D = 0.22;
  function node(id, title, role, color, x, y, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, D),
      new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.92 })
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.04, H - 0.04),
      new THREE.MeshBasicMaterial({ map: labelTexture(title, role, hex(color)), transparent: true })
    );
    face.position.z = D / 2 + 0.002;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })
    );
    g.add(body, face, edges);
    g.position.set(x, y, z);
    g.userData = { edges, base: color, glow: 0, y0: y, phase: Math.random() * 6.28 };
    scene.add(g);
    nodes[id] = g;
    return g;
  }

  node('orch', 'Orchestrator', 'Top of the org', C.silver, 0, 3.15, -2.4);
  node('fin', 'Finance', 'Department', C.violet, 0, 1.75, -1.2);
  node('ap', 'AP Employee', 'AI employee', C.violet, 0, 0.3, 0);
  node('reader', 'Invoice Reader', 'Agent', C.teal, -3.05, -1.35, 0.7);
  node('exc', 'Exceptions', 'Agent', C.teal, 0, -1.6, 1.15);
  node('aud', 'Run Auditor', 'Agent', C.teal, 3.05, -1.35, 0.7);
  node('outlook', 'Outlook', 'Inbox · read-only', C.silver, -5.4, 0.55, -0.9);
  node('zoho', 'Zoho Books', 'Bills', C.silver, 5.4, 0.55, -0.9);

  // ---- ropes -------------------------------------------------------------
  const ropes = {};
  function anchor(id, side) {
    const p = nodes[id].position.clone();
    if (side === 'top') p.y += H / 2;
    if (side === 'bottom') p.y -= H / 2;
    if (side === 'left') p.x -= W / 2;
    if (side === 'right') p.x += W / 2;
    return p;
  }
  function rope(id, a, b, color, bend = 0.6) {
    const mid = a.clone().lerp(b, 0.5); mid.z += bend; mid.y += 0.15;
    const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.6), mid, b.clone().lerp(mid, 0.6), b]);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.018, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 })
    );
    scene.add(mesh);
    ropes[id] = { curve, mesh, base: 0.5 };
  }
  rope('o-f', anchor('orch', 'bottom'), anchor('fin', 'top'), C.silver, 0.2);
  rope('f-a', anchor('fin', 'bottom'), anchor('ap', 'top'), C.violet, 0.2);
  rope('a-r', anchor('ap', 'bottom'), anchor('reader', 'top'), C.teal);
  rope('a-e', anchor('ap', 'bottom'), anchor('exc', 'top'), C.teal, 0.3);
  rope('a-u', anchor('ap', 'bottom'), anchor('aud', 'top'), C.teal);
  rope('in', anchor('outlook', 'right'), anchor('reader', 'left'), C.silver, 0.9);
  rope('out', anchor('ap', 'right'), anchor('zoho', 'left'), C.violet, 0.9);

  // ---- the invoice -------------------------------------------------------
  const glowTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const packet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C.teal, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  packet.scale.set(0.55, 0.55, 1);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  packet.add(core);
  scene.add(packet);

  // Each leg: which rope, which way, how long, which box lights on arrival, packet colour.
  const LEGS = [
    { r: 'in', dir: 1, t: 1.6, hit: 'reader', col: C.silver },
    { r: 'a-r', dir: -1, t: 1.1, hit: 'ap', col: C.teal },
    { r: 'a-u', dir: 1, t: 1.0, hit: 'aud', col: C.teal },
    { r: 'a-u', dir: -1, t: 0.9, hit: 'ap', col: C.teal },
    { r: 'out', dir: 1, t: 1.5, hit: 'zoho', col: C.violet },
  ];
  let leg = 0, legT = 0, pause = 0.5;

  // ---- sizing, parallax, scroll -----------------------------------------
  let mx = 0, my = 0, sx = 0, sy = 0, scrollK = 0;
  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the whole org (about 14.5 units wide, 6.5 tall) with a little air.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(13.4 / (2 * half * camera.aspect), 7.0 / (2 * half));
    camera.userData.dist = dist;
    camera.updateProjectionMatrix();
  }
  size();
  new ResizeObserver(size).observe(host);
  if (!phone) {
    addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  }
  addEventListener('scroll', () => {
    const r = host.getBoundingClientRect();
    scrollK = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  }, { passive: true });

  function placeCamera() {
    sx += (mx - sx) * 0.05; sy += (my - sy) * 0.05;
    const d = camera.userData.dist * (1 - scrollK * 0.18);
    const ang = -0.18 + sx * 0.35 + scrollK * 0.25;
    camera.position.set(Math.sin(ang) * d, 1.4 - sy * 1.2 + scrollK * 1.5, Math.cos(ang) * d);
    camera.lookAt(target);
  }

  const tmp = new THREE.Color();
  function tick(dt, t) {
    // packet travel
    if (pause > 0) { pause -= dt; packet.visible = false; }
    else {
      const L = LEGS[leg], R = ropes[L.r];
      legT += dt / L.t;
      const u = Math.min(1, legT), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      packet.position.copy(R.curve.getPointAt(L.dir > 0 ? e : 1 - e));
      packet.material.color.setHex(L.col);
      packet.visible = true;
      R.mesh.material.opacity = 0.95;
      if (u >= 1) {
        nodes[L.hit].userData.glow = 1;
        legT = 0; leg = (leg + 1) % LEGS.length;
        if (leg === 0) pause = 1.4;
      }
    }
    // ropes settle back, boxes breathe and glow down
    for (const k in ropes) { const R = ropes[k]; R.mesh.material.opacity += (R.base - R.mesh.material.opacity) * Math.min(1, dt * 2.2); }
    for (const k in nodes) {
      const n = nodes[k], u = n.userData;
      n.position.y = u.y0 + Math.sin(t * 0.8 + u.phase) * 0.05;
      u.glow = Math.max(0, u.glow - dt * 1.4);
      u.edges.material.opacity = 0.55 + u.glow * 0.45;
      tmp.setHex(u.base).lerp(new THREE.Color(0xffffff), u.glow * 0.6);
      u.edges.material.color.copy(tmp);
      const s = 1 + u.glow * 0.05; n.scale.set(s, s, s);
    }
  }

  const clock = new THREE.Clock();
  let running = false, raf = 0;
  function frame() {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
    tick(dt, t); placeCamera(); renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function ready() {
    host.classList.add('ready');
    if (loading) loading.hidden = true;
  }

  if (reduce) {
    packet.visible = false; placeCamera(); renderer.render(scene, camera); ready();
    new ResizeObserver(() => { placeCamera(); renderer.render(scene, camera); }).observe(host);
    return;
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; clock.getDelta(); frame(); }
    else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
  }).observe(host);
  placeCamera(); renderer.render(scene, camera); ready();
}
