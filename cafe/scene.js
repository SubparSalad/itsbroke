// The café. Draws agents where their recorded status puts them. No network, no AI calls.
window.createCafe = function (canvas, { onPick, onProject, onNear, onWalk, onLife = () => {}, audience = 'director' }) {
  const OPEN = audience === 'public'; // a public page has no inbox, idea board, vault, server or Arcade links
  const T = THREE;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  scene.background = new T.Color(0x140b2e);
  scene.fog = new T.Fog(0x140b2e, 34, 62);
  const camera = new T.PerspectiveCamera(32, 1, 0.5, 120);

  // ---------- helpers ----------
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const mats = {};
  const mat = (c, o = {}) => {
    const k = c + JSON.stringify(o);
    return mats[k] || (mats[k] = new T.MeshStandardMaterial({ roughness: 0.8, ...o, color: lin(c), ...(o.emissive !== undefined && { emissive: lin(o.emissive) }) }));
  };
  const glow = (c, i = 1.6) => mat(c, { emissive: c, emissiveIntensity: i, roughness: 0.4 });
  const unit = new T.BoxGeometry(1, 1, 1);
  function box(x, y, z, w, h, d, m, parent = scene, shadow = true) { // y is the bottom
    const b = new T.Mesh(unit, typeof m === 'number' ? mat(m) : m);
    b.scale.set(w, h, d); b.position.set(x, y + h / 2, z);
    b.castShadow = shadow; b.receiveShadow = true;
    parent.add(b); return b;
  }
  function cyl(x, y, z, r1, r2, h, m, parent = scene, seg = 16) {
    const c = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), typeof m === 'number' ? mat(m) : m);
    c.position.set(x, y + h / 2, z); c.castShadow = true; c.receiveShadow = true; parent.add(c); return c;
  }
  function ball(x, y, z, r, m, parent = scene) {
    const s = new T.Mesh(new T.SphereGeometry(r, 18, 14), typeof m === 'number' ? mat(m) : m);
    s.position.set(x, y, z); s.castShadow = true; parent.add(s); return s;
  }
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.35, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();
  function halo(x, y, z, w, h, color, op = .5, parent = scene) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, opacity: op, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    s.position.set(x, y, z); s.scale.set(w, h, 1); parent.add(s); return s;
  }
  function panel(w, h, px, draw, lit = true) {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: !lit, fog: false }));
    m.redraw = d => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); (d || draw)(g, c.width, c.height); tex.needsUpdate = true; };
    m.redraw(); return m;
  }
  function neon(text, w, h, color, font = 'Press Start 2P') {
    return panel(w, h, 1024, (g, W, H) => {
      let s = H * .62; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${s}px ${font}, VT323, sans-serif`;
      s *= Math.min(1, W * .88 / g.measureText(text).width); g.font = `${s}px ${font}, VT323, sans-serif`;
      g.shadowColor = color; g.fillStyle = color;
      for (const b of [60, 28, 12]) { g.shadowBlur = b; g.fillText(text, W / 2, H / 2); }
      g.shadowBlur = 0; g.globalAlpha = .55; g.fillStyle = '#fff'; g.fillText(text, W / 2, H / 2); g.globalAlpha = 1;
    });
  }
  const signs = [];

  // ---------- room ----------
  const P3 = Math.PI / 3, HX = 13, HZ = 8, FZ = 19, MZ = (FZ - HZ) / 2, DZ = FZ + HZ, WING = !OPEN && (window.CafePlaces || []).length > 0, WX0 = 13.3, WX1 = 26.4, D0 = 6.7, D1 = 9.15, WZ = WING ? window.CafePlaces.reduce((n, p) => n + p.depth, -HZ) : FZ; // back wall at -HZ, front at FZ
  const solids = []; // furniture you walk around: [x, z, width, depth, upstairs]
  const solid = (x, z, w, d, up = false) => solids.push([x, z, w / 2, d / 2, up]);
  const hot = [];    // things you can click or walk up to
  function target(act, x, y, z, w, h, d, label) { if (OPEN && !['project', 'desk'].includes(act.kind)) return null; const m = new T.Mesh(unit, new T.MeshBasicMaterial({ visible: false })); m.scale.set(w, h, d); m.position.set(x, y, z); m.userData = { act, label }; m.keep = true; scene.add(m); hot.push(m); return m; }
  box(0, -.3, MZ, HX * 2 + .6, .3, DZ + .6, 0x2b1722);
  const floorTex = panel(1, 1, 1024, (g, W) => {
    const n = 16, s = W / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? '#4a2a36' : '#3d2230'; g.fillRect(i * s, j * s, s, s);
      g.fillStyle = `rgba(0,0,0,${((i * 7 + j * 13) % 5) * .025})`; g.fillRect(i * s, j * s, s, s);
    }
  }).material.map;
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(1.625, DZ / 16);
  const floor = new T.Mesh(new T.PlaneGeometry(HX * 2, DZ), new T.MeshStandardMaterial({ map: floorTex, roughness: .5, metalness: .12 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, .005, MZ); floor.receiveShadow = true; scene.add(floor);
  const wallM = mat(0x5a2b3f), wainscot = mat(0x331a26);
  box(0, 0, -HZ - .15, HX * 2 + .6, 6.2, .3, wallM); box(0, 0, -HZ + .04, HX * 2, 1.1, .08, wainscot);
  box(-HX - .15, 0, MZ, .3, 6.2, DZ, wallM); box(-HX + .04, 0, MZ, .08, 1.1, DZ, wainscot);
  // Front wall, right wall and ceiling face inward only, so they vanish when you look in from outside.
  const inward = (w, h, x, y, z, rx, ry, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat(c)); m.rotation.set(rx, ry, 0); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  inward(HX * 2, 6.2, 0, 3.1, FZ, 0, Math.PI, 0x5a2b3f); if (!WING) inward(DZ, 6.2, HX, 3.1, MZ, 0, -Math.PI / 2, 0x5a2b3f);
  else { for (const [a, b, lo] of [[-HZ, D0, 0], [D1, FZ, 0], [D0, D1, 2.5]]) inward(b - a, 6.2 - lo, HX, (6.2 + lo) / 2, (a + b) / 2, 0, -Math.PI / 2, 0x5a2b3f); } inward(HX * 2, DZ, 0, 6.2, MZ, Math.PI / 2, 0, 0x2a1522);
  inward(2.2, 3, 0, 1.5, FZ - .02, 0, Math.PI, 0x20101a);
  // health strip: runs round the room, colour set by the data
  const healthM = new T.MeshBasicMaterial({ color: 0x5fd4c4, toneMapped: false });
  box(0, 5.55, -HZ + .06, HX * 2, .09, .1, healthM, scene, false);
  box(-HX + .06, 5.55, MZ, .1, .09, DZ, healthM, scene, false);
  const healthHalo = [halo(-6, 5.5, -HZ + .3, 16, 1.6, 0x5fd4c4, .35), halo(6, 5.5, -HZ + .3, 16, 1.6, 0x5fd4c4, .35)];

  // rainy window on the left wall
  const win = panel(6.4, 2.7, 1024, (g, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#131a38'); s.addColorStop(1, '#5b2a55'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let x = 0; x < W;) { const w = 50 + rnd() * 70, h = H * (.3 + rnd() * .5); g.fillStyle = '#150f26'; g.fillRect(x, H - h, w, h);
      for (let i = 8; i < w - 10; i += 15) for (let j = 12; j < h; j += 20) if (rnd() > .62) { g.fillStyle = rnd() > .3 ? '#ffcf8a' : '#7fe3e0'; g.globalAlpha = .75; g.fillRect(x + i, H - h + j, 7, 9); g.globalAlpha = 1; } x += w + 4; }
    g.strokeStyle = 'rgba(190,210,255,.22)'; g.lineWidth = 2; for (let i = 0; i < 150; i++) { const x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 26); g.stroke(); }
    g.fillStyle = '#26121d'; for (const f of [0, .333, .666, 1]) g.fillRect(f * (W - 14), 0, 14, H); g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14);
  }, false);
  win.rotation.y = Math.PI / 2; win.position.set(-HX + .1, 3.1, 3.2); scene.add(win);

  // floor lettering names each zone in place
  function decal(text, x, z, w, color) {
    const p = panel(w, w / 5, 1024, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * .5}px VT323, sans-serif`; g.fillStyle = color; g.fillText(text, W / 2, H / 2); }, false);
    p.rotation.x = -Math.PI / 2; p.position.set(x, .03, z); p.material.opacity = .85; p.material.depthWrite = false; scene.add(p); signs.push(p);
  }
  function rug(x, z, w, d, c, edge) { box(x, .006, z, w, .012, d, edge, scene, false); box(x, .012, z, w - .24, .012, d - .24, c, scene, false); }

  // ---------- Director's office: raised, back left ----------
  box(-9.6, 0, -5.4, 6.8, 1.7, 5.2, 0x2e1824);
  box(-9.6, 1.7, -5.4, 6.8, .06, 5.2, 0x7a4632);
  box(-9.6, 1.5, -2.78, 6.8, .06, .06, new T.MeshBasicMaterial({ color: 0xffb66b, toneMapped: false }), scene, false);
  halo(-9.6, 1.5, -2.6, 8, 1, 0xffa050, .35);
  const glass = new T.MeshStandardMaterial({ color: 0xffd9b0, transparent: true, opacity: .1, roughness: .1, depthWrite: false });
  for (const [x, z, w, d] of [[-9.6, -2.85, 6.8, .05], [-6.25, -6, .05, 4]]) { box(x, 1.76, z, w, 1.15, d, glass, scene, false); box(x, 2.9, z, w, .06, d + .03, 0x1b0f17); }
  for (let i = 0; i < 5; i++) box(-6.07 + i * .25, 0, -3.35, .27, 1.5 - i * .32, 1.1, 0x452635);
  box(-10, 1.76, -5.3, 3, .1, 1.25, 0x6b3b26).position.y = 2.6; box(-11.3, 1.76, -5.3, .12, .8, 1.1, 0x3b2018); box(-8.7, 1.76, -5.3, .12, .8, 1.1, 0x3b2018);
  box(-10, 2.65, -5.15, 1, .6, .06, 0x15101a); 
  cyl(-8.9, 2.65, -5.4, .05, .12, .4, 0x2a5a4a); ball(-8.9, 3.1, -5.4, .2, glow(0x8fe0b0, .9));
  box(-10, 1.76, -6.7, .95, .5, .9, 0x6a2036); box(-10, 2.2, -7.1, .95, 1.1, .16, 0x7d2742);
  box(-12.2, 1.76, -7.6, 1.2, 2.4, .5, 0x3b2018); for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) box(-12.65 + i * .18, 2 + s * .72, -7.4, .13, .42 + (i % 3) * .06, .3, [0xc75146, 0x5fa8a0, 0xe0a458, 0x8a5a9e][(i + s) % 4]);

  solid(-10, -5.3, 3, 1.25, true); solid(-10, -6.8, 1, 1, true); solid(-12.2, -7.6, 1.2, .6, true);
  decal("Director's office", -9.6, -2.1, 4.4, '#ffc794');
  // in-tray: one sheet per decision that is waiting
  box(-10.95, 2.65, -5.2, .62, .05, .8, 0x2a1620); const tray = new T.Group(); tray.position.set(-10.95, 2.7, -5.2); scene.add(tray);
  target({ kind: 'inbox' }, -10.95, 2.9, -5.2, .9, .7, 1, 'Open the approvals inbox');

  // ---------- status wall: real counts, drawn from the data ----------
  box(1.2, 1.55, -HZ + .1, 9.3, 3.5, .16, 0x120a10);
  const wall = panel(9, 3.2, 1536, () => {}); wall.position.set(1.2, 3.3, -HZ + .2); scene.add(wall); target({ kind: 'desk' }, 1.2, 3.3, -HZ + .25, 9.2, 3.4, .1, 'Read the Director\'s desk');
  const wallHalo = halo(1.2, 3.2, -HZ + .5, 13, 6, 0x5fd4c4, .16);

  // ---------- main floor ----------
  rug(.6, -.6, 12, 8.4, 0x3a2146, 0x8a4a78);
  decal('Main floor', .6, 4.2, 4.6, '#d79bc4');
  const desks = [];
  for (const z of [-3.6, -.8, 2]) for (const x of [-3.6, -.8, 2, 4.8]) {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g); solid(x, z, 2.1, .95);
    box(0, .72, 0, 2.1, .08, .95, 0x8a5236, g); for (const s of [-1, 1]) box(s * .98, 0, 0, .08, .72, .85, 0x2a1620, g);
    box(0, .8, -.26, .3, .1, .2, 0x1a1016, g); box(0, .88, -.28, 1.12, .7, .07, 0x1a1016, g);
    const scr = new T.Mesh(new T.PlaneGeometry(1.02, .6), new T.MeshBasicMaterial({ color: lin(0x1c1624), toneMapped: false })); scr.position.set(0, 1.23, -.24); g.add(scr);
    box(0, .8, .2, .75, .035, .24, 0x2d2030, g); cyl(.72, .8, .15, .065, .055, .15, 0xe6d3bd, g);
    const h = halo(0, 1.2, 0, 2.4, 1.8, 0x5fd4c4, 0, g);
    const chair = new T.Group(); chair.position.set(0, 0, .95); g.add(chair);
    cyl(0, 0, 0, .28, .3, .06, 0x1a1016, chair); cyl(0, .06, 0, .05, .05, .4, 0x1a1016, chair); box(0, .45, 0, .56, .1, .54, 0x35203a, chair); box(0, .6, .28, .54, .5, .08, 0x35203a, chair);
    desks.push({ x, z: z + .95, scr, halo: h, g });
  }
  const screenTex = (() => {
    const p = panel(1.02, .6, 256, (g, W, H) => { g.fillStyle = '#0e2b2c'; g.fillRect(0, 0, W, H); const c = ['#7ff0dc', '#ffd08a', '#ff8fb0', '#a8d8ff'];
      for (let i = 0; i < 9; i++) { let x = 12 + (i % 3) * 12; for (let k = 0; k < 3; k++) { const w = 18 + ((i * 37 + k * 53) % 46); g.fillStyle = c[(i + k) % 4]; g.fillRect(x, 12 + i * 15, w, 7); x += w + 8; } } });
    return p.material.map;
  })();

  // ---------- break room: front left ----------
  rug(-9.6, 3.6, 6, 7.2, 0x5a2f28, 0xb5734a);
  decal('Break room', -9.2, 6.4, 3.8, '#f0b98a');
  box(-12.35, 0, 1.6, .9, 1.05, 3, 0x6b3b26); box(-12.35, 1.05, 1.6, 1.05, .08, 3.15, 0xd9b48f);
  box(-12.4, 1.13, 1, .6, .7, .6, 0xb8b0b0); box(-12.08, 1.3, 1, .04, .16, .3, glow(0xff5a4a, 1.2)); for (let i = 0; i < 4; i++) cyl(-12.3, 1.13, 1.7 + i * .25, .08, .06, .17, [0xf4e3cf, 0xff6f7d, 0x5fd4c4, 0xf4e3cf][i]);
  const sofa = (x, z, r) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g); box(0, .1, 0, 2.6, .38, .95, 0xa8443f, g); box(0, .4, -.42, 2.6, .62, .25, 0x953a38, g); for (const s of [-1, 1]) box(s * 1.28, .1, 0, .24, .62, .95, 0x953a38, g); box(-.6, .48, .06, 1.12, .12, .74, 0xc0554c, g); box(.6, .48, .06, 1.12, .12, .74, 0xc0554c, g); };
  solid(-9.4, 1.6, 2.7, 1); solid(-11.6, 4.6, 1, 2.7); solid(-12.35, 1.6, .95, 3.1); solid(-9.3, 3.9, 1.4, 1.4);
  sofa(-9.4, 1.6, 0); sofa(-11.6, 4.6, Math.PI / 2);
  cyl(-9.3, 0, 3.9, .12, .3, .42, 0x2a1620); cyl(-9.3, .42, 3.9, .78, .78, .08, 0x8a5236, scene, 28); cyl(-9.1, .5, 3.8, .08, .06, .15, 0xf4e3cf);
  const plant = (x, z, s = 1) => { solid(x, z, .5 * s, .5 * s); cyl(x, 0, z, .26 * s, .2 * s, .45 * s, 0xc0704a); for (let i = 0; i < 7; i++) { const l = ball(x + Math.cos(i * .9) * .2 * s, (.75 + (i % 3) * .2) * s, z + Math.sin(i * .9) * .2 * s, .2 * s, 0x3f7a55); l.scale.set(.7, 1.6, .7); } };
  plant(-12.3, 7.2, 1.2); plant(-6.2, .3, 1); plant(-6.6, 9.4, 1.1); plant(7.6, 9.4, 1.1); plant(12.3, 12.9, 1.2);

  if (window.CafeLife) target({ kind: 'gossip' }, -9.3, .6, 3.9, 1.7, 1, 1.7, 'Listen to the office gossip');
  // ---------- barcade: back right ----------
  rug(10, -4.7, 5.6, 5.8, 0x232a55, 0x5f7de0);
  decal('Barcade', 10, -2.35, 3.4, '#9fb4ff');
  [[9.1, 0xff4d6d], [10.25, 0x5fd4c4], [11.4, 0xffc04d], [12.5, 0xb07cff]].forEach(([x, c], i) => {
    const g = new T.Group(); g.position.set(x, 0, -7.1); scene.add(g); solid(x, -7, 1.1, 1.5);
    box(0, 0, 0, 1.05, 2.3, .95, 0x20142a, g); box(0, 0, .3, 1.05, .95, .8, 0x2c1c38, g); for (const s of [-1, 1]) box(s * .54, 0, .1, .05, 2.35, 1.25, mat(c, { roughness: .5 }), g);
    box(0, 2, .5, 1, .3, .1, glow(c, 1.3), g); const s = panel(.82, .66, 128, (q, W, H) => { q.fillStyle = '#080612'; q.fillRect(0, 0, W, H); q.fillStyle = '#' + c.toString(16).padStart(6, '0'); for (let k = 0; k < 14; k++) q.fillRect((k * 37 + i * 11) % W, (k * 23) % H, 12, 8); q.fillStyle = '#fff'; q.fillRect(W / 2 - 8, H - 18, 16, 8); });
    s.position.set(0, 1.5, .5); s.rotation.x = -.16; g.add(s); ball(-.22, 1.08, .55, .06, 0xff4d6d, g); halo(0, 1.6, .9, 2.2, 2.6, c, .22, g);
  });
  const sign = neon('SWEATSHOP', 8, 1.5, '#ff4d7d'); sign.rotation.y = Math.PI / 2; sign.position.set(-HX + .14, 4.95, 3.2); scene.add(sign); signs.push(sign);
  const arc = neon('ARCADE', 4.4, 1.1, '#6fe6ff'); arc.position.set(9.6, 4, -HZ + .14); scene.add(arc); signs.push(arc);
  // doorway to the Arcade
  box(6.55, 0, -HZ + .12, .16, 3.1, .3, 0x20142a); box(8.15, 0, -HZ + .12, .16, 3.1, .3, 0x20142a); box(7.35, 3, -HZ + .12, 1.76, .16, .3, 0x20142a);
  const door = panel(1.44, 3, 256, (g, W, H) => { const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, '#26348f'); k.addColorStop(.6, '#7a3fd0'); k.addColorStop(1, '#ff5f9a'); g.fillStyle = k; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(12,6,24,.55)'; for (let i = 0; i < 5; i++) g.fillRect(24 + i * 44, H * .52 - (i % 2) * 26, 32, H); g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 5; i++) g.fillRect(29 + i * 44, H * .57 - (i % 2) * 26, 22, 26); });
  door.position.set(7.35, 1.5, -HZ + .14); scene.add(door); halo(7.35, 1.5, -HZ + .7, 3.4, 4.6, 0x9a6bff, .4);
  target({ kind: 'arcade' }, 7.35, 1.5, -HZ + .3, 1.7, 3.1, .3, 'Go to the Arcade');
  solid(10, -4.1, 1, 1);
  cyl(10, 0, -4.1, .06, .3, .95, 0x20142a); cyl(10, .95, -4.1, .6, .6, .07, 0xb05a3c, scene, 24);

  // ---------- debug pit: front right ----------
  rug(10, 3.9, 5.6, 6.4, 0x2a1016, 0xe0524a);
  decal('Debug pit', 10, 6.4, 3.4, '#ff9a8a');
  const pit = [];
  for (const [x, z] of [[8.6, 2.5], [11.2, 2.5], [8.6, 4.7], [11.2, 4.7]]) {
    solid(x, z - .7, 1.7, .7);
    box(x, .8, z - .7, 1.7, .08, .7, 0x4a2a30); box(x - .75, 0, z - .7, .08, .8, .6, 0x20101a); box(x + .75, 0, z - .7, .08, .8, .6, 0x20101a);
    box(x - .4, .88, z - .8, .72, .5, .06, 0x140c12); box(x + .4, .88, z - .8, .72, .5, .06, 0x140c12); pit.push([x, z + .15]);
  }
  box(12.7, 0, 1.3, .3, 2.2, 1.1, 0x20101a); for (let i = 0; i < 6; i++) box(12.53, .3 + i * .3, 1.3, .04, .06, .8, glow(i % 3 ? 0x7a2a2a : 0xff5a4a, .9), scene, false);

  // ---------- project gallery: a hanging wall just inside the entrance ----------
  rug(.5, 11.3, 13, 3.6, 0x1f3a3c, 0x6fb3a6);
  decal('Project gallery', .5, 12.6, 5, '#9fe0d2');
  box(.5, 0, 9.3, 12.6, 3, .22, 0x3d2433); box(.5, 3, 9.3, 12.8, .1, .34, 0x20101a); solid(.5, 9.3, 12.8, .36);
  const gallery = new T.Group(); scene.add(gallery);
  // ---------- idea board ----------
  decal('Idea board', 10.4, 12.2, 3.6, '#ffd89a');
  box(10.4, .9, 9.3, 4.2, 2.2, .12, 0x7a4a2c); for (const s of [-1, 1]) box(10.4 + s * 1.9, 0, 9.3, .1, .9, .5, 0x2a1620); solid(10.4, 9.3, 4.2, .4);
  const board = panel(4, 2, 1024, () => {}); board.position.set(10.4, 2, 9.38); scene.add(board);
  target({ kind: 'ideas' }, 10.4, 2, 9.42, 4.2, 2.2, .1, 'Read the idea board');
  // ---------- server room: front left. The screen lists real report times; the rack lamps are decoration ----------
  rug(-8, 16.7, 8.4, 4.2, 0x14262e, 0x4fc3d8); decal('Server room', -8, 18.2, 4, '#9fe6f2');
  for (let i = 0; i < 4; i++) { const x = -11.4 + i * 1.15; box(x, 0, 15.1, 1, 2.5, .9, 0x131a22); for (let j = 0; j < 7; j++) { box(x, .28 + j * .3, 15.56, .84, .2, .03, 0x0a0f14); box(x - .3 + (j * 3 + i) % 4 * .16, .35 + j * .3, 15.59, .07, .05, .02, glow((i * 5 + j * 3) % 4 ? 0x4fe0c0 : 0xffb95a, 1.3), scene, false); } solid(x, 15.1, 1.05, .9); }
  box(-5.3, 0, 15.1, .1, 1, .1, 0x20101a); box(-5.3, .9, 15.1, 3, 1.9, .1, 0x0c1319); solid(-5.3, 15.1, 3, .3);
  const server = panel(2.85, 1.75, 1024, () => {}); server.position.set(-5.3, 1.85, 15.17); scene.add(server); halo(-7.6, 1.6, 15.9, 9, 3.6, 0x4fc3d8, .14);
  target({ kind: 'server' }, -7.7, 1.5, 15.4, 8, 2.6, .5, 'Check the server room');
  // ---------- vault: front right. One crate per registered build ----------
  rug(8, 16.7, 8.4, 4.2, 0x2e2416, 0xd9ab4e); decal('Vault', 8, 18.2, 2.4, '#ffe0a0');
  box(4.9, 0, 15, 2, 2.6, .5, 0x4d4a55); { const w = cyl(4.9, 0, 0, .82, .82, .16, 0x8b8894, scene, 32); w.rotation.x = Math.PI / 2; w.position.set(4.9, 1.35, 15.32); const k = cyl(4.9, 0, 0, .16, .16, .24, 0xd9ab4e); k.rotation.x = Math.PI / 2; k.position.set(4.9, 1.35, 15.42); for (let i = 0; i < 3; i++) { const b = box(4.9, 1.3, 15.46, 1.1, .08, .06, 0xd9ab4e); b.rotation.z = i * P3; } }
  for (const y of [0, .85, 1.7, 2.55]) box(9.2, y, 15, 5.6, .08, .8, 0x5a4330); for (const x of [6.4, 9.2, 12]) box(x, 0, 15, .1, 2.6, .8, 0x3d2c1f); solid(4.9, 15, 2, .7); solid(9.2, 15, 5.7, .9);
  const crates = new T.Group(); scene.add(crates); const vaultSign = panel(5, .5, 1024, () => {}); vaultSign.position.set(9.2, 2.9, 15.3); scene.add(vaultSign);
  target({ kind: 'vault' }, 8.4, 1.4, 15.2, 9, 2.8, .6, 'Open the vault');
  box(0, .006, 17.6, 3, .02, 1.6, 0x5a1f33, scene, false);
  // ---------- meeting booth ----------
  rug(-9.8, 11.2, 5.2, 3.8, 0x2c2350, 0x8a78d8); decal('Meeting booth', -9.8, 12.75, 3.8, '#c0b2ff');
  for (const s of [-1, 1]) { box(-9.8 + s * 1.75, 0, 11, .7, .48, 2.2, 0x4b3a8c); box(-9.8 + s * 2.08, .48, 11, .2, .95, 2.2, 0x3d2f75); solid(-9.8 + s * 1.85, 11, .85, 2.3); }
  box(-9.8, 0, 11, .16, .7, .16, 0x20142a); box(-9.8, .7, 11, 1.6, .07, 1.9, 0x8a5236); solid(-9.8, 11, 1.6, 1.9);
  target({ kind: 'roundtable' }, -9.8, .9, 11, 4.4, 1.4, 2.3, 'Sit in on the roundtable');

  // ---------- bake still furniture into a few meshes, so phones draw it quickly ----------
  function bake(root) {
  root.updateMatrixWorld(true); const home = new T.Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map(), gone = [];
  root.traverse(o => { if (o.isMesh && !o.keep && o.material.isMeshStandardMaterial && !o.material.map && !o.material.transparent) { const k = o.material.uuid + o.castShadow; if (!batches.has(k)) batches.set(k, []); batches.get(k).push(o); gone.push(o); } });
  for (const list of batches.values()) {
    const parts = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(o.matrixWorld).applyMatrix4(home); });
    const g = new T.BufferGeometry(); for (const key of ['position', 'normal']) { const a = new Float32Array(parts.reduce((n, p) => n + p.attributes[key].array.length, 0)); let at = 0; for (const p of parts) { a.set(p.attributes[key].array, at); at += p.attributes[key].array.length; } g.setAttribute(key, new T.BufferAttribute(a, 3)); }
    const m = new T.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; m.keep = true; root.add(m);
  }
  gone.forEach(o => o.parent.remove(o));
  }
  bake(scene);

  // ---------- the back wing: one bay per file in places/, through the doorway in the right wall ----------
  // Hidden while the main café is on show, so it costs nothing until someone goes there.
  const wing = new T.Group(), bays = []; wing.visible = false;
  if (WING) {
    const wide = WX1 - WX0, WD = WZ + HZ, WM = (WZ - HZ) / 2, mid = (WX0 + WX1) / 2, face = (w, h, x, y, z, rx, ry, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat(c)); m.rotation.set(rx, ry, 0); m.position.set(x, y, z); m.receiveShadow = true; wing.add(m); };
    box(mid, -.3, WM, wide, .3, WD, 0x2b1722, wing); const ft = floorTex.clone(); ft.repeat.set(wide / 16, WD / 16); ft.needsUpdate = true;
    const f = new T.Mesh(new T.PlaneGeometry(wide, WD), new T.MeshStandardMaterial({ map: ft, roughness: .5, metalness: .12 })); f.rotation.x = -Math.PI / 2; f.position.set(mid, .005, WM); f.receiveShadow = true; wing.add(f);
    for (const [a, b, lo] of [[-HZ, D0, 0], [D1, WZ, 0], [D0, D1, 2.5]]) face(b - a, 3.6 - lo, WX0, (3.6 + lo) / 2, (a + b) / 2, 0, Math.PI / 2, 0x4a2438);
    face(WD, 3.6, WX1, 1.8, WM, 0, -Math.PI / 2, 0x4a2438); face(wide, 3.6, mid, 1.8, WZ, 0, Math.PI, 0x4a2438); face(wide, WD, mid, 3.6, WM, Math.PI / 2, 0, 0x2a1522);
    // doorway
    for (const z of [D0, D1]) box(13.15, 0, z, .36, 2.5, .14, 0x20142a, wing); box(13.15, 2.5, (D0 + D1) / 2, .36, .14, D1 - D0 + .14, 0x20142a, wing);
    const over = neon('BACK WING', 2.3, .5, '#ffd34d', 'VT323'); over.rotation.y = -Math.PI / 2; over.position.set(HX - .06, 2.95, (D0 + D1) / 2); scene.add(over); signs.push(over); { const w = box(HX - .03, .1, (D0 + D1) / 2, 0.02, 2.38, D1 - D0 - .1, new T.MeshBasicMaterial({ color: 0x2a1522 }), scene, false); w.keep = true; bays.blind = w; }
    let z0 = -HZ; const X0 = 15.4, RW = 10.8;
    for (const p of window.CafePlaces) {
      const D = p.depth, room = new T.Group(), tint = p.tint; room.position.set(X0, 0, z0); wing.add(room); const at = z0;
      const wallC = p.wall || 0x4a2438; { const m = new T.Mesh(new T.PlaneGeometry(RW + .2, 3.6), mat(wallC)); m.position.set(RW / 2, 1.8, .07); m.receiveShadow = true; room.add(m); } // the main wall of the bay, seen from inside it
      if (at > -HZ) { box(RW / 2, 0, 0, RW, 1.15, .12, 0x331a26, room); box(RW / 2, 1.15, 0, RW, .06, .2, 0x20101a, room); solid(X0 + RW / 2, at, RW, .2); }
      const kit = { T, group: room, W: RW, D, mat, glow, wrap: (...q) => wrap(...q),
        box: (x, y, z, w, h, d, m, parent = room, shadow = true) => box(x, y, z, w, h, d, m, parent, shadow), cyl: (x, y, z, a, b, h, m, parent = room, seg) => cyl(x, y, z, a, b, h, m, parent, seg), ball: (x, y, z, q, m, parent = room) => ball(x, y, z, q, m, parent), halo: (x, y, z, w, h, c, o, parent = room) => halo(x, y, z, w, h, c, o, parent),
        panel: (x, y, z, w, h, px, draw, lit = false, parent = room) => { const m = panel(w, h, px, draw, lit); m.position.set(x, y, z); parent.add(m); signs.push(m); return m; },
        neon: (text, x, y, z, w, h, color, font) => { const m = neon(text, w, h, color, font); m.position.set(x, y, z); room.add(m); signs.push(m); return m; },
        decal: (text, x, z, w, color) => { const m = panel(w, w / 5, 1024, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * .5}px VT323, sans-serif`; g.fillStyle = color; g.fillText(text, W / 2, H / 2); }, false); m.rotation.x = -Math.PI / 2; m.position.set(x, .03, z); m.material.opacity = .85; m.material.depthWrite = false; room.add(m); signs.push(m); return m; },
        rug: (x, z, w, d, c, edge) => { box(x, .006, z, w, .012, d, edge, room, false); box(x, .012, z, w - .24, .012, d - .24, c, room, false); },
        solid: (x, z, w, d) => solid(X0 + x, at + z, w, d), target: (label, x, y, z, w, h, d, act = { kind: p.id }) => { const m = target(act, X0 + x, y, at + z, w, h, d, label); m.wing = room; return m; } };
      let made = {}; try { made = p.build(kit) || {}; } catch (e) { console.warn('Bay not built', p.id, e); }
      wing.updateMatrixWorld(true); bake(room); bays.push({ p, made, room, sig: '', x: X0 + RW / 2, z: at + D / 2, z1: at + D, tint }); z0 += D;
    }
    bake(wing); scene.add(wing);
  }

  // ---------- lights ----------
  scene.add(new T.HemisphereLight(0xb79ad8, 0x4a2440, .5));
  const key = new T.DirectionalLight(0xffb27a, .5); key.position.set(9, 18, 15.8); key.target.position.set(0, 0, 2.8); scene.add(key.target); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -24, far: 64 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key);
  const lamp = (x, y, z, c, i, d) => { const l = new T.PointLight(c, i, d, 1.6); l.position.set(x, y, z); scene.add(l); return l; };
  const movers = [lamp(-9.8, 4.3, -5.2, 0xffa050, 4.2, 10), lamp(-9.4, 3.2, 3.4, 0xff9048, 4.6, 11), lamp(10.2, 2.8, -4.6, 0x6f7dff, 5.6, 11), lamp(10, 3, 4, 0xff5038, 3.8, 10), lamp(-7.6, 3, 16.8, 0x58c8e8, 3.4, 9), lamp(8.4, 3.2, 17, 0xffb860, 3.6, 9),
    lamp(.5, 3.6, 12, 0xffd9a8, 2.6, 11), lamp(9.8, 3.4, 12, 0xffc070, 2, 9), lamp(-9.8, 3, 11.4, 0x9a86ff, 2.6, 9)];
  // The wing borrows the café's lamps while you are in it: every extra lamp would slow both down.
  const homeLamps = movers.map(l => [l.position.clone(), l.color.clone(), l.intensity, l.distance]); let borrowed = false;
  function lightWing(on) { if (on === borrowed) return; borrowed = on; movers.forEach((l, i) => { const [p, c, k, d] = homeLamps[i], b = bays[i]; if (on && b) { l.position.set(b.x, 3, b.z + .6); l.color.copy(lin(b.tint || 0xffb070)); l.intensity = 4.4; l.distance = 10; } else { l.position.copy(p); l.color.copy(c); l.intensity = k; l.distance = d; } }); }
  const floorLamps = [lamp(-2, 3.7, -1, 0x5fd4c4, 3.6, 13), lamp(4, 3.7, -1, 0x5fd4c4, 3.6, 13)];
  const shadeM = mat(0x2a1620, { side: T.DoubleSide }); const bulbM = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const lampHalos = [];
  for (const [x, z] of [[-3.6, .8], [.6, .8], [4.8, .8]]) { const c = cyl(x, 5.3, z, .1, .5, .34, shadeM); c.castShadow = false; const b = ball(x, 5.32, z, .13, bulbM); b.castShadow = false; cyl(x, 5.6, z, .012, .012, .9, 0x120a10).castShadow = false; lampHalos.push(halo(x, 5.3, z, 2.2, 2.2, 0x5fd4c4, .45)); }

  // light spilling onto the street, so the building does not float in black
  { const g = new T.Mesh(new T.PlaneGeometry(76, 72), new T.MeshBasicMaterial({ map: haloTex, color: lin(0x8a2f6a), transparent: true, opacity: .55, depthWrite: false, fog: false })); g.rotation.x = -Math.PI / 2; g.position.set(0, -.32, 5.5); scene.add(g); }
  // dust drifting through the lamplight
  const DUST = 90, dustAt = new Float32Array(DUST * 3); for (let i = 0; i < DUST; i++) { dustAt[i * 3] = ((i * 7.31) % 25) - 12.5; dustAt[i * 3 + 1] = .5 + (i * 1.37) % 4.4; dustAt[i * 3 + 2] = ((i * 4.77) % 26) - 7.5; }
  const dust = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: haloTex, color: 0xffd9a8, size: .07, transparent: true, opacity: .6, depthWrite: false, blending: T.AdditiveBlending })); dust.geometry.setAttribute('position', new T.BufferAttribute(dustAt, 3)); dust.frustumCulled = false; scene.add(dust);
  // ---------- agents ----------
  const LIFE = !OPEN && window.CafeLife || null; // moods and errands come from life.js; without it people only drift between spots
  const bubbles = {}, bubble = k => bubbles[k] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = k === '!' ? '#ff5566' : '#f8ecdf'; g.beginPath(); g.arc(64, 56, 48, 0, 7); g.fill(); g.beginPath(); g.moveTo(30, 84); g.lineTo(22, 122); g.lineTo(62, 98); g.fill(); g.fillStyle = k === '!' ? '#fff' : '#2a1218'; if (k === '…') for (const x of [40, 64, 88]) { g.beginPath(); g.arc(x, 57, 8, 0, 7); g.fill(); } else { g.font = '700 70px VT323, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, 64, 60); } const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
  const crowd = new Map();
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const shirts = [0x3fa79b, 0xe0a045, 0xd1495b, 0x7b6cd9, 0xe8d5b7, 0x4f8fd0, 0xc96bb0, 0x86a84a], skins = [0xf1c9a5, 0xd9a074, 0xa86f4a, 0x74482f, 0xf5d6bd], hairs = [0x2a1a18, 0x6b3a22, 0xd8a24a, 0x8c8c96, 0xc0453f, 0x3a5a8c];
  const cap = (r, h, m, p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); cyl(0, -h, 0, r, r, h, m, g, 10); ball(0, 0, 0, r, m, g); ball(0, -h, 0, r, m, g); return g; };
  // A look is worked out from the agent's id, so it never changes and needs no storage.
  const wear = ['headphones', 'cap', 'beanie', 'glasses', 'bun', 'scarf', 'plain'];
  const habits = ['coffee', 'games', 'art', 'sofa', 'plants', 'chat'];
  const given = new Map(); // a written persona wins over the worked-out look
  const look = id => ({ ...worked(id), ...given.get(id) });
  function worked(id) { const h = hash('cafe:' + id), k = n => Math.floor(h / 7 ** n); return { shirt: shirts[h % 8], skin: skins[k(1) % 5], hair: hairs[k(2) % 6], wear: wear[k(3) % 7], habit: habits[k(4) % 6], accent: shirts[k(5) % 8], h }; }
  function person(a) {
    const L = look(a.id), { h, shirt, skin, hair } = L, g = new T.Group();
    const hips = new T.Group(); g.add(hips); hips.position.y = .62;
    const legs = [-1, 1].map(s => cap(.1, .46, [0x2f2a44, 0x4a3328, 0x26384a][h % 3], hips, s * .13, 0, 0));
    cyl(0, .02, 0, .2, .26, .52, shirt, hips); ball(0, .54, 0, .2, shirt, hips); ball(0, .04, 0, .255, shirt, hips);
    const arms = [-1, 1].map(s => { const k = cap(.075, .36, shirt, hips, s * .28, .48, 0); ball(0, -.42, 0, .085, skin, k); return k; });
    const cup = cyl(0, -.47, .1, .055, .045, .13, 0xf4e3cf, arms[1]); cup.rotation.x = 1.2; cup.visible = false;
    const head = new T.Group(); head.position.y = .92; hips.add(head); ball(0, 0, 0, .25, skin, head);
    const hh = ball(0, .06, -.045, .262, hair, head); hh.scale.set(1.02, .95, 1); if (h % 5 === 1) { const l = ball(0, -.1, -.13, .2, hair, head); l.scale.y = 1.3; }
    const eyes = [-1, 1].map(s => ball(s * .085, 0, .222, .03, 0x1a1014, head));
    const torus = (r, t, arc, c, p) => { const m = new T.Mesh(new T.TorusGeometry(r, t, 8, 22, arc), mat(c)); p.add(m); return m; };
    { const m = torus(.045, .009, Math.PI, 0x5a2320, head); m.rotation.set(.25, 0, Math.PI); m.position.set(0, -.075, .236); m.castShadow = false; }
    if (L.wear === 'headphones') { for (const s of [-1, 1]) ball(s * .26, 0, 0, .085, L.accent, head); torus(.275, .025, Math.PI, 0x20141c, head); }
    if (L.wear === 'cap') { const c = ball(0, .1, -.02, .27, L.accent, head); c.scale.y = .75; const b = cyl(0, .13, .24, .17, .17, .03, L.accent, head); b.scale.z = 1.1; }
    if (L.wear === 'beanie') { const c = ball(0, .11, -.03, .28, L.accent, head); c.scale.y = .9; ball(0, .37, -.03, .07, 0xf4e3cf, head); }
    if (L.wear === 'glasses') for (const s of [-1, 1]) { const t = torus(.065, .014, Math.PI * 2, 0x1a1014, head); t.position.set(s * .09, 0, .235); }
    if (L.wear === 'bun') ball(0, .29, -.14, .12, hair, head);
    if (L.wear === 'scarf') { const t = torus(.17, .065, Math.PI * 2, L.accent, hips); t.rotation.x = Math.PI / 2; t.position.y = .68; }
    const ring = new T.Mesh(new T.RingGeometry(.42, .52, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; g.add(ring);
    g.traverse(o => { o.userData.act = { kind: 'agent', id: a.id }; }); scene.add(g);
    const tall = .94 + (h % 13) / 100; hips.scale.set(1, tall, 1);
    const bub = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })); bub.scale.set(.42, .42, 1); bub.raycast = () => {}; g.add(bub);
    return { g, hips, legs, arms, head, eyes, cup, ring, bub, need: LIFE && LIFE.start((h % 100) / 10), queue: [], look: L, path: [], pose: 'stand', seed: (h % 100) / 10, pace: 1.5 + (h % 7) * .12 };
  }
  // Where a recorded status puts someone: [x, z, pose, facing, habit]. Off-duty people drift between spots in their own area.
  const P = Math.PI, spots = {
    fix: pit.map(([x, z]) => [x, z, 'inspect', P]),
    blocked: [[-4.6, -5.4, 'wait', -1.2], [-3.7, -6.4, 'wait', -1.2], [-5.2, -6.7, 'wait', -1.2], [-5.4, -1.7, 'wait', -2.4], [-7.2, -1.6, 'wait', P]],
    idle: [[-10, 1.75, 'sofa', 0, 'sofa'], [-8.8, 1.75, 'sofa', 0, 'chat'], [-11.45, 4, 'sofa', P / 2, 'sofa'], [-11.45, 5.2, 'sofa', P / 2, 'chat'], [-11.5, .8, 'look', -P / 2, 'coffee'], [-11.5, 2.4, 'drink', -P / 2, 'coffee'], [-11.6, 7, 'tend', -P / 2, 'plants'], [-8.1, 4.4, 'drink', -1.9, 'chat'], [-9, 5.4, 'drink', 2.9, 'coffee'], [-6.8, .9, 'tend', 2.3, 'plants'], [-7.4, 6, 'stand', -.9, 'art']],
    complete: [[9.1, -5.85, 'play', P, 'games'], [10.25, -5.85, 'play', P, 'games'], [11.4, -5.85, 'play', P, 'games'], [12.4, -5.85, 'play', P, 'games'], [10.9, -3.6, 'drink', -2.1, 'chat'], [9, -3.8, 'drink', 1.8, 'coffee'], [10.1, -3, 'stand', P, 'sofa'], [-3.2, 10.8, 'look', P, 'art'], [1.6, 10.9, 'look', P, 'art'], [10.2, 10.6, 'look', P, 'plants'], [12.2, -3, 'stand', -2.4, 'sofa']],
  };
  const colors = { ok: 0x5fd4c4, warn: 0xffa53d, bad: 0xff3b4e, off: 0x9a8a98 };
  const deskOf = new Map();
  const spotOf = new Map(); // agent id -> { area, i }
  const area = s => s === 'error' || s === 'bug_hunting' ? 'fix' : spots[s] ? s : 'idle';
  const posts = {
    coffee: [[-11.5, .8, 'drink', -P / 2], [-11.5, 2.4, 'drink', -P / 2], [-11.5, 1.6, 'drink', -P / 2], [-7.3, 3.2, 'drink', -1.4]],
    nap: [[-10, 1.75, 'nap', 0], [-8.8, 1.75, 'nap', 0], [-11.45, 4, 'nap', P / 2], [-11.45, 5.2, 'nap', P / 2]],
    chat: [[-8.1, 4.5, 'chat', -2.0], [-9.3, 5.2, 'chat', P], [-10.35, 4.6, 'chat', 2.1], [-8.3, 3.1, 'chat', -.9], [10.95, -3.6, 'chat', -2.1], [9.05, -3.7, 'chat', 1.9], [10, -3, 'chat', P]],
    play: spots.complete.slice(0, 4), art: [[-3.2, 10.8, 'look', P], [-.8, 10.9, 'look', P], [1.6, 10.9, 'look', P], [4, 10.8, 'look', P]],
    plants: [[-11.6, 7, 'tend', -P / 2], [-6.8, .9, 'tend', 2.3], [-6.9, 8.7, 'tend', .4]], ideas: [[9.6, 10.7, 'look', P], [11.2, 10.7, 'look', P]],
    report: [[-.6, -6.3, 'inspect', P], [1.2, -6.3, 'inspect', P], [3, -6.3, 'inspect', P]],
    fret: [[-3.6, -5.2, 'fret', -1.2], [-5.6, -.9, 'fret', -2.4], [-2.6, -6.2, 'fret', -1.6], [-7.4, -.9, 'fret', P]],
  };
  const busy = (x, z, me) => [...crowd].some(([id, p]) => id !== me && Math.hypot(p.at.x - x, p.at.z - z) < .55);
  const nameOf = id => state.agents.find(q => q.id === id)?.name || 'a colleague';
  function hostFor(me) { const c = [...crowd].filter(([id, p]) => id !== me && p.data && p.data.status === 'working' && !p.data.asleep && !p.path.length && p.at.pose === 'type' && !busy(p.at.x + .85, p.at.z + .25, me)); return c.length ? c[Math.floor(Math.random() * c.length)] : null; }
  function tell(id, p) { p.said = { text: p.path.length ? p.errand.go : p.errand.at, icon: p.errand.icon }; onLife(id, p.said); }
  function begin(id, p) { // take the next errand off the list and set out
    const a = { ...p.data, habit: p.look.habit }, ask = prev => LIFE.choose(a, p.need, prev); let e = p.queue.shift() || ask(p.errand?.k), to = null;
    for (let n = 0; n < 4 && !to; n++) {
      if (e.k === LIFE.base(a)) to = p.home;
      else if (e.k === 'visit') { const h = hostFor(id); if (h) { const [hid, q] = h; e = { ...LIFE.make('visit', Math.random, nameOf(hid)), secs: e.secs }; to = { x: q.at.x + .85, z: q.at.z + .25, pose: 'chat', ry: -P / 2 }; } }
      else { const free = (posts[e.k] || []).filter(s => !busy(s[0], s[1], id)); if (free.length) { const s = free[Math.floor(Math.random() * free.length)]; to = { x: s[0], z: s[1], pose: s[2], ry: s[3] }; } }
      if (!to) e = LIFE.base(a) ? LIFE.make(LIFE.base(a), Math.random) : ask(e.k);
    }
    if (!to) { p.until = clock + 10; return; }
    p.errand = e; p.away = to !== p.home; p.until = Infinity;
    if (to.x === p.at.x && to.z === p.at.z) { p.at = to; p.pose = to.pose; arrive(id, p); } else { send(p, to); tell(id, p); }
    if (!p.queue.length) p.queue.push(ask(e.k));
  }
  function arrive(id, p) { p.until = clock + p.errand.secs; tell(id, p); }
  let company = 0;
  function live(id, p, dt) {
    const doing = p.path.length ? null : p.errand?.k; if (company === 0) p.near = !p.path.length && [...crowd.values()].some(q => q !== p && !q.path.length && q.g.position.distanceTo(p.g.position) < 2.4);
    LIFE.tick(p.need, doing, p.near, dt);
    if (!p.path.length && clock > p.until && id !== selected && !p.notice) begin(id, p);
    const s = p.path.length ? null : p.errand?.k === 'nap' || p.errand?.k === 'asleep' ? 'Z' : p.errand?.k === 'fret' || p.data.status === 'error' ? '!' : p.errand?.k === 'chat' || p.errand?.k === 'visit' ? '…' : null;
    if (s !== p.sign) { p.sign = s; if (s) { p.bub.material.map = bubble(s); p.bub.material.needsUpdate = true; } } p.bub.material.opacity = s ? .95 : 0; if (s) { const sit = SEATED.includes(p.pose); p.bub.position.set(.42, (sit ? 1.75 : 1.8) + Math.sin(clock * 1.6 + p.seed) * .05, .1); }
  }
  const taken = (k, i, me) => LIFE && busy(spots[k][i][0], spots[k][i][1], me) || [...spotOf].some(([id, s]) => id !== me && s.area === k && s.i === i);
  function pickSpot(id, k, avoid = -1) { // favourite spots first, then any free one
    const free = spots[k].map((s, i) => i).filter(i => i !== avoid && !taken(k, i, id)); if (!free.length) return Math.max(0, avoid);
    const L = look(id), liked = free.filter(i => spots[k][i][4] === L.habit);
    if (avoid < 0) return (liked.length ? liked : free)[L.h % (liked.length || free.length)];
    const pool = liked.length && Math.random() < .55 ? liked : free; return pool[Math.floor(Math.random() * pool.length)];
  }
  const spotAt = (k, i) => { const s = spots[k][i]; return { x: s[0], z: s[1], pose: s[2], ry: s[3] }; };
  function assign(agents) {
    const out = new Map(), ids = new Set(agents.map(a => a.id));
    for (const id of [...deskOf.keys()]) if (!agents.some(a => a.id === id && a.status === 'working')) deskOf.delete(id);
    for (const id of [...spotOf.keys()]) if (!ids.has(id)) spotOf.delete(id);
    let extras = 0; const standing = () => { const k = extras++; return { x: -5.6 + (k % 12) * 1.1, z: 4.7 + (Math.floor(k / 12) % 5) * .85, pose: 'stand', ry: Math.PI }; }; // when every desk or seat is taken
    for (const a of agents) {
      if (a.status === 'working') {
        spotOf.delete(a.id);
        if (!deskOf.has(a.id)) { const order = [5, 6, 1, 2, 4, 7, 9, 10, 0, 3, 8, 11], used = new Set(deskOf.values()); const d = order.find(i => !used.has(i)); if (d !== undefined) deskOf.set(a.id, d); }
        const d = desks[deskOf.get(a.id)]; out.set(a.id, d ? { x: d.x, z: d.z, pose: LIFE && a.asleep ? 'asleep' : a.live ? 'type' : 'away', ry: Math.PI } : standing()); continue;
      }
      const k = area(a.status); let s = spotOf.get(a.id); if (!s || s.area !== k) spotOf.set(a.id, s = { area: k, i: pickSpot(a.id, k) });
      const to = spotAt(k, s.i), extra = [...spotOf].filter(([id, q]) => id !== a.id && q.area === k && q.i === s.i && out.has(id)).length; out.set(a.id, extra ? standing() : to);
    }
    return out;
  }

  // ---------- floor plan: heights, collisions and paths ----------
  const inOffice = (x, z) => x < -6.2 && z < -2.8, onStairs = (x, z) => x >= -6.2 && x < -4.95 && z > -3.95 && z < -2.8;
  const ground = (x, z) => inOffice(x, z) ? 1.76 : onStairs(x, z) ? 1.76 * (1 - (x + 6.2) / 1.25) : 0;
  const indoors = (x, z, r) => z > -HZ + r + .1 && (z < FZ - r && x > -HX + r && x < HX - r || WING && z < WZ - r && x > WX0 + r && x < WX1 - r) || WING && x > HX - r - .01 && x < WX0 + r + .01 && z > D0 + r && z < D1 - r;
  const XR = WING ? WX1 : HX;
  const hits = (x, z, r, up) => !indoors(x, z, r) || solids.some(s => s[4] === up && Math.abs(x - s[0]) < s[2] + r && Math.abs(z - s[1]) < s[3] + r);
  const GX = 52, GZ = 53, cx = i => -12.75 + (i % GX) * .5, cz = i => -7.75 + Math.floor(i / GX) * .5;
  const walkable = Array.from({ length: GX * GZ }, (_, i) => !hits(cx(i), cz(i), .2, false) && ground(cx(i), cz(i)) < .05);
  const cell = (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < walkable.length; i++) if (walkable[i]) { const d = (cx(i) - x) ** 2 + (cz(i) - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  function route(ax, az, bx, bz) { // breadth-first over the floor grid, then straightened
    const a = cell(ax, az), b = cell(bx, bz), from = new Int32Array(GX * GZ).fill(-1), q = [a]; from[a] = a;
    for (let n = 0; n < q.length && from[b] < 0; n++) { const c = q[n], x = c % GX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const t = c + dx + dz * GX; if (x + dx < 0 || x + dx >= GX || t < 0 || t >= from.length || from[t] >= 0 || !walkable[t] || (dx && dz && (!walkable[c + dx] || !walkable[c + dz * GX]))) continue; from[t] = c; q.push(t); } }
    const cells = []; if (from[b] >= 0) for (let c = b; c !== a; c = from[c]) cells.unshift([cx(c), cz(c)]);
    const clear = (p, r) => { const d = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.ceil(d / .2); for (let i = 1; i < n; i++) if (hits(p[0] + (r[0] - p[0]) * i / n, p[1] + (r[1] - p[1]) * i / n, .2, false) || ground(p[0] + (r[0] - p[0]) * i / n, p[1] + (r[1] - p[1]) * i / n) > .05) return false; return true; };
    const out = [], pts = [[cx(a), cz(a)], ...cells]; for (let i = 0; i < pts.length;) { out.push(pts[i]); let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; i = Math.max(j, i + 1); }
    return [...out, [bx, bz]].map(p => new T.Vector3(p[0], 0, p[1]));
  }
  function send(p, to) { p.at = to; const f = p.g.position; if (motion) { p.path = route(f.x, f.z, to.x, to.z); p.pose = 'walk'; } else { f.set(to.x, 0, to.z); p.path = []; p.pose = to.pose; p.g.rotation.y = to.ry; } }
  const white = new T.Color(1, 1, 1), dark = lin(0x1c1624);
  let motion = true, dirty = 3, selected = null, state = { agents: [] };
  const sampleOf = q => !!q.sample;
  function update(next) {
    for (const a of next.agents) if (a.look && !given.has(a.id)) { const { shirt, accent, skin, hair, wear: w, habit } = a.look, L = Object.fromEntries(Object.entries({ shirt, accent, skin, hair }).filter(q => Number.isInteger(q[1]))); if (wear.includes(w)) L.wear = w; if (habits.includes(habit)) L.habit = habit; given.set(a.id, L); const old = crowd.get(a.id); if (old) { scene.remove(old.g); crowd.delete(a.id); } }
    state = next; const place = assign(next.agents), records = next.records || {};
    for (const [id, p] of crowd) if (!place.has(id)) { scene.remove(p.g); crowd.delete(id); }
    next.agents.forEach(a => {
      let p = crowd.get(a.id); const to = place.get(a.id);
      if (!p) { p = person(a); crowd.set(a.id, p); p.g.position.set(to.x, 0, to.z); p.at = to; p.pose = to.pose; p.g.rotation.y = to.ry; }
      else if (LIFE && p.data && p.data.status === a.status && !!p.data.asleep === !!a.asleep && (p.away || !LIFE.base(a))) { /* out on an errand: home can wait */ }
      else if (p.at.x !== to.x || p.at.z !== to.z) { send(p, to); p.away = false; }
      else if (!p.path.length) { p.at = to; p.pose = to.pose; }
      if (LIFE) {
        const was = p.data, k = LIFE.base(a) || (['sofa'].includes(to.pose) ? 'nap' : to.pose === 'play' ? 'play' : to.pose === 'drink' ? 'coffee' : to.pose === 'tend' ? 'plants' : 'art'); p.home = to; p.data = a;
        if (!was || was.status !== a.status || !!was.asleep !== !!a.asleep) { p.queue = []; p.away = false; p.errand = LIFE.make(k, Math.random); if (!was) p.errand.secs = LIFE.base(a) ? 25 + p.seed * 9 : 6 + p.seed * 3; p.until = Infinity; if (p.path.length) tell(a.id, p); else arrive(a.id, p); p.queue.push(LIFE.choose({ ...a, habit: p.look.habit }, p.need, k)); }
        if (was && a.report && was.report && a.report !== was.report && motion) { p.queue.unshift(LIFE.make('report', Math.random)); if (p.until !== Infinity) p.until = clock; }
      }
      p.data = a;
    });
    desks.forEach((d, i) => { const a = next.agents.find(q => q.live && deskOf.get(q.id) === i); d.scr.material.map = a ? screenTex : null; d.scr.material.color.copy(a ? white : dark); d.scr.material.needsUpdate = true; d.halo.material.opacity = a ? .34 : 0; });
    const c = colors[next.health] || colors.ok;
    healthM.color.set(c); [...healthHalo, ...lampHalos, wallHalo].forEach(h => h.material.color.set(c)); floorLamps.forEach(l => l.color.set(c)); bulbM.color.set(c).lerp(new T.Color(0xffffff), .6);
    wall.redraw((g, W, H) => {
      const hex = '#' + c.toString(16).padStart(6, '0'); g.fillStyle = '#0d1518'; g.fillRect(0, 0, W, H);
      g.textBaseline = 'alphabetic'; g.fillStyle = hex; g.font = '700 58px VT323, sans-serif'; g.fillText(next.wall.title, 54, 96, W - 108);
      const n = next.wall.cells.length, cw = (W - 108) / n;
      next.wall.cells.forEach((q, i) => { const x = 54 + i * cw; g.fillStyle = q.hot ? hex : '#f6ead9'; g.font = '700 190px VT323, sans-serif'; g.fillText(q.n, x, 330, cw - 20); g.fillStyle = '#c9b8b0'; g.font = '500 42px VT323, sans-serif'; g.fillText(q.label, x, 396, cw - 24); });
      g.fillStyle = '#c9b8b0'; g.font = '500 42px VT323, sans-serif'; g.fillText(next.wall.foot, 54, H - 48, W - 108);
    });
    for (const b of bays) { const d = records.places?.[b.p.id]; if (d === undefined) continue; const sig = JSON.stringify([d, sampleOf(records), Object.keys(records.art || {})]); if (sig === b.sig) continue; b.sig = sig; try { b.made.update?.(d, { sample: sampleOf(records), art: records.art || {} }); } catch (e) { console.warn('Bay not updated', b.p.id, e); } }
    furnish(records); dirty = 3; renderer.shadowMap.needsUpdate = true;
  }

  // ---------- things on the walls, drawn from the records ----------
  let hung = '';
  function wrap(g, text, x, y, w, lh, max) { const words = String(text).split(/\s+/); let line = '', n = 0; for (const k of words) { if (line && g.measureText(line + ' ' + k).width > w) { if (++n >= max) { g.fillText(line + '…', x, y, w); return y + lh; } g.fillText(line, x, y, w); y += lh; line = k; } else line = line ? line + ' ' + k : k; } g.fillText(line, x, y, w); return y + lh; }
  let stored = '';
  function backRooms({ reports = [], builds = [], sample = false }) {
    server.redraw((g, W, H) => { g.fillStyle = '#081418'; g.fillRect(0, 0, W, H); g.textBaseline = 'top'; g.fillStyle = '#7fe8f5'; g.font = '700 56px VT323, sans-serif'; g.fillText(sample ? 'SAMPLE: last reports' : 'Last reports', 40, 34); g.font = '500 40px VT323, sans-serif';
      if (!reports.length) { g.fillStyle = '#9db4b8'; g.fillText('Nothing to show', 40, 130); } reports.slice(0, 8).forEach((q, i) => { const y = 122 + i * 60; g.fillStyle = { ok: '#5fd4c4', warn: '#ffa53d', bad: '#ff5566' }[q.c] || '#8a9aa0'; g.fillRect(40, y + 8, 22, 22); g.fillStyle = '#e8f4f2'; g.fillText(q.name, 84, y, 470); g.fillStyle = '#9db4b8'; g.fillText(q.when, 590, y, W - 630); }); });
    const sig = JSON.stringify([builds, sample]); if (sig === stored) return; stored = sig;
    crates.children.slice().forEach(c => crates.remove(c)); builds.slice(0, 18).forEach((b, i) => box(6.9 + (i % 6) * .92 + (i % 6 > 2 ? .1 : 0), .08 + Math.floor(i / 6) * .85, 15, .7, .56, .56, b.good ? 0x4f9a6a : 0x8a6a48, crates));
    vaultSign.redraw((g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe0a0'; g.font = '700 58px VT323, sans-serif'; g.fillText(OPEN ? 'Vault' : builds.length ? `${sample ? 'SAMPLE: ' : ''}${builds.length} ${builds.length === 1 ? 'build' : 'builds'} stored` : 'No builds stored yet', W / 2, H / 2, W - 40); g.textAlign = 'left'; });
  }
  function furnish({ projects = [], ideas = [], waiting = 0, sample = false, art = {}, reports, builds }) {
    backRooms({ reports, builds, sample });
    const sig = JSON.stringify([projects, ideas, waiting, sample, Object.keys(art)]); if (sig === hung) return; hung = sig;
    tray.children.slice().forEach(c => tray.remove(c)); for (let i = 0; i < Math.min(waiting, 12); i++) { const s = box(((i * 7) % 5 - 2) * .012, .012 * i, 0, .46, .01, .62, i === waiting - 1 ? 0xffd34d : 0xf9ead6, tray); s.rotation.y = ((i * 5) % 7 - 3) * .03; }
    for (const c of gallery.children.slice()) { const i = hot.indexOf(c); if (i >= 0) hot.splice(i, 1); const k = signs.indexOf(c); if (k >= 0) signs.splice(k, 1); gallery.remove(c); c.material.map?.dispose(); c.geometry !== unit && c.geometry.dispose(); }
    const n = Math.min(projects.length, 9), gap = Math.min(2.35, 12.2 / Math.max(n, 1)), w = gap * .8, hgt = Math.min(2.35, w * 1.32);
    projects.slice(0, 9).forEach((p, i) => {
      const x = .5 + (i - (n - 1) / 2) * gap, h = hash(p.title), pal = [['#152a4a', '#ff8a5c', '#ffd38a'], ['#3a1030', '#ff5a7a', '#ffd0b0'], ['#10383a', '#56d6bd', '#f7efc6'], ['#33205e', '#b691ff', '#ffd1ee'], ['#4a2410', '#ffb347', '#fff0cf'], ['#1d2f1f', '#a7d36a', '#f3f1cd']][h % 6];
      const f = box(x, 1.62 - hgt / 2 - .07, 9.45, w + .14, hgt + .14, .07, 0xc9954a, gallery, false);
      const c = panel(w, hgt, 420, (g, W, H) => {
        const img = art[p.id]; g.fillStyle = pal[0]; g.fillRect(0, 0, W, H); g.fillStyle = pal[1]; const k = img ? -1 : (h >>> 3) % 4;
        if (img) { const b = H * .58, z = Math.max(W / img.width, b / img.height), iw = W / z, ih = b / z; g.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, 0, 0, W, b); }
        if (k === 0) { g.beginPath(); g.arc(W * .5, H * .36, W * .3, 0, 7); g.fill(); g.fillStyle = pal[0]; for (let j = 0; j < 5; j++) g.fillRect(0, H * (.37 + j * .045), W, 5 + j * 2); }
        if (k === 1) for (let j = 0; j < 7; j++) { const bh = H * (.12 + ((h >>> j) % 5) * .07); g.globalAlpha = .55 + (j % 3) * .2; g.fillRect(W * (.08 + j * .125), H * .58 - bh, W * .1, bh); }
        if (k === 2) { g.save(); g.translate(W / 2, H * .34); for (let j = 0; j < 12; j++) { g.rotate(Math.PI / 6); g.fillRect(W * .1, -5, W * .24, 10); } g.restore(); }
        if (k === 3) for (let j = 5; j > 0; j--) { g.fillStyle = j % 2 ? pal[1] : pal[0]; g.beginPath(); g.moveTo(W * .5, H * (.34 - j * .05)); g.lineTo(W * (.5 + j * .085), H * (.34 + j * .045)); g.lineTo(W * (.5 - j * .085), H * (.34 + j * .045)); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = pal[2]; g.font = '700 50px VT323, sans-serif'; g.textBaseline = 'top'; const y = wrap(g, p.title, 28, H * .63, W - 56, 52, 2);
        g.font = '500 28px VT323, sans-serif'; g.fillText([p.status, String(p.category || '').replace('_', ' '), p.managed === 'external' && 'run elsewhere'].filter(Boolean).join(', '), 28, y + 8, W - 56);
        if (sample) { g.fillStyle = '#ffd34d'; g.fillRect(0, 0, W, 44); g.fillStyle = '#2a1218'; g.font = '700 28px VT323, sans-serif'; g.fillText('SAMPLE', 28, 9); }
      }, false); c.position.set(x, 1.62, 9.5); gallery.add(c); signs.push(c);
      const t = target({ kind: 'project', id: p.id }, x, 1.62, 9.5, w, hgt, .12, 'Look at ' + p.title); gallery.add(t);
    });
    board.redraw((g, W, H) => {
      g.fillStyle = '#b07a48'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(70,35,15,.18)'; for (let i = 0; i < 500; i++) g.fillRect((i * 197) % W, (i * 89) % H, 4, 4);
      g.textBaseline = 'top'; if (!ideas.length) { g.fillStyle = '#f9ead6'; g.fillRect(W / 2 - 230, H / 2 - 70, 460, 140); g.fillStyle = '#2a1218'; g.font = '500 34px VT323, sans-serif'; g.fillText(OPEN ? 'Ideas go here' : 'No ideas recorded yet', W / 2 - 180, H / 2 - 18); }
      ideas.slice(0, 8).forEach((d, i) => { g.save(); g.translate(26 + (i % 4) * 250, 24 + Math.floor(i / 4) * 246); g.rotate(((i * 5) % 7 - 3) * .012); g.fillStyle = ['#ffe07a', '#ff9fb0', '#9fe5d6', '#c9b8ff'][i % 4]; g.fillRect(0, 0, 222, 214); g.fillStyle = '#2a1218'; g.font = '500 28px VT323, sans-serif'; wrap(g, (sample ? 'SAMPLE: ' : '') + d, 16, 28, 192, 33, 5); g.fillStyle = '#d1495b'; g.beginPath(); g.arc(111, 10, 9, 0, 7); g.fill(); g.restore(); });
    });
  }

  const SEATED = ['type', 'away', 'sofa', 'nap', 'asleep'];
  function posePerson(p, t) {
    const sit = SEATED.includes(p.pose), m = motion ? 1 : 0, s = p.seed;
    p.hips.position.y = sit ? .62 : .58 + .0; p.hips.position.z = 0; p.hips.rotation.x = p.pose === 'nap' ? -.32 : p.pose === 'asleep' ? .42 : 0;
    p.legs.forEach((l, i) => { l.rotation.x = sit ? -1.45 : p.pose === 'walk' ? Math.sin(t * 8 + i * Math.PI) * .55 : 0; });
    const A = (l, r) => { p.arms[0].rotation.x = l; p.arms[1].rotation.x = r; };
    p.cup.visible = p.pose === 'drink'; { const b = (t + s * 1.7) % (3.4 + s * .13); p.eyes.forEach(e => { e.scale.y = m && b < .13 ? .12 : 1; }); }
    p.head.rotation.set(0, 0, 0); p.arms[0].rotation.z = p.arms[1].rotation.z = 0; p.g.position.y = 0;
    if (p.cheer > t) { A(-2.8 + Math.sin(t * 9 + s) * .3 * m, -2.8 + Math.sin(t * 9 + s + 1) * .3 * m); p.g.position.y = Math.abs(Math.sin(t * 7 + s)) * .16 * m; }
    else if (p.pose === 'type') { A(-1.15 + Math.sin(t * 9 + s) * .09 * m, -1.15 + Math.sin(t * 11 + s * 2) * .09 * m); p.head.rotation.x = .1; p.head.rotation.y = Math.sin(t * .5 + s) * .22 * m; }
    else if (p.pose === 'nap') { A(-.35, -.35); p.head.rotation.x = -.25 + Math.sin(t * 1.3 + s) * .05 * m; p.head.rotation.z = .28; p.eyes.forEach(e => { e.scale.y = .12; }); }
    else if (p.pose === 'asleep') { A(-1.75, -1.75); p.head.rotation.x = .5 + Math.sin(t * 1.2 + s) * .04 * m; p.head.rotation.z = .2; p.eyes.forEach(e => { e.scale.y = .12; }); }
    else if (p.pose === 'fret') { A(-2.75, -2.75); p.arms[0].rotation.z = -.42; p.arms[1].rotation.z = .42; p.head.rotation.x = .25; p.head.rotation.y = Math.sin(t * 5 + s) * .28 * m; }
    else if (p.pose === 'chat') { A(-.55 + Math.sin(t * 2.1 + s) * .45 * m, -.8 + Math.sin(t * 2.7 + s * 2) * .5 * m); p.head.rotation.y = Math.sin(t * .8 + s) * .3 * m; p.head.rotation.x = Math.sin(t * 3 + s) * .06 * m; }
    else if (p.pose === 'away') { A(-.9, -.9); p.head.rotation.x = .5; }
    else if (p.pose === 'walk') A(Math.sin(t * 8 + Math.PI) * .5, Math.sin(t * 8) * .5);
    else if (p.pose === 'play') { A(-1.05 + Math.sin(t * 6 + s) * .16 * m, -1.05 + Math.sin(t * 7 + s) * .12 * m); p.head.rotation.z = Math.sin(t * 2 + s) * .06 * m; }
    else if (p.pose === 'drink') { const sip = Math.max(0, Math.sin(t * .45 + s) - .75) * 4 * m; A(-.05, -1.1 - sip * .9); p.head.rotation.x = -sip * .15; p.head.rotation.y = Math.sin(t * .4 + s) * .35 * m; }
    else if (p.pose === 'look') { A(.25, .25); p.arms[0].rotation.z = -.25; p.arms[1].rotation.z = .25; p.head.rotation.x = -.12; p.head.rotation.y = Math.sin(t * .35 + s) * .3 * m; }
    else if (p.pose === 'tend') { A(-1.25 + Math.sin(t * 1.6 + s) * .2 * m, -.95 + Math.sin(t * 1.3) * .15 * m); p.head.rotation.x = .25; }
    else if (p.pose === 'inspect') { A(-1.2, -1.75 + Math.sin(t * 3 + s) * .12 * m); p.head.rotation.x = .18; }
    else if (p.pose === 'wait') { A(0, -2.7 + Math.sin(t * 4 + s) * .12 * m); p.arms[1].rotation.z = .15; }
    else { A(-.1, -.95 + Math.sin(t * .7 + s) * .35 * m); p.head.rotation.y = Math.sin(t * .6 + s) * .4 * m; }
  }

  // ---------- camera ----------
  // confetti for a recorded milestone
  const bits = new T.InstancedMesh(new T.PlaneGeometry(.13, .08), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), 150); bits.visible = false; bits.frustumCulled = false; scene.add(bits);
  const flakes = [], dummy = new T.Object3D(); { const cs = [0xff4d7d, 0xffd34d, 0x5fd4c4, 0x8f8cff, 0xffa53d].map(k => new T.Color(k)); for (let i = 0; i < 150; i++) { flakes.push({}); bits.setColorAt(i, cs[i % 5]); } }
  let party = 0;
  function throwConfetti(x, z) { party = 4.5; bits.visible = true; for (const f of flakes) { const a = Math.random() * 7, q = Math.random() * 1.6; Object.assign(f, { x, y: 1.6, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: 3 + Math.random() * 3.2, r: Math.random() * 6, s: 2 + Math.random() * 6 }); } }
  function fall(dt) { party -= dt; if (party <= 0) { bits.visible = false; return; } flakes.forEach((f, i) => { f.vy = Math.max(-1.3, f.vy - 6.5 * dt); f.x += f.vx * dt; f.z += f.vz * dt; f.y = Math.max(.04, f.y + f.vy * dt); f.r += f.y > .05 ? f.s * dt : 0; dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(f.y > .05 ? f.r : Math.PI / 2, f.r * .7, 0); dummy.scale.setScalar(Math.min(1, party)); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); }); bits.instanceMatrix.needsUpdate = true; }
  const views = { server: [-7.8, 1.2, 15.4, .2, .3, 13], vault: [8, 1.2, 15.4, -.2, .3, 13], all: [.4, 0, 7, .66, .74, 53], floor: [.6, .8, -.5, .28, .7, 19], office: [-9.4, 2.2, -4.6, .5, .5, 13], pit: [10, .8, 3.4, .35, .7, 13], breakroom: [-9.6, .7, 3.4, .75, .6, 14], barcade: [9.6, 1.4, -5.4, .1, .36, 14], wall: [1.2, 3, -7, .05, .16, 14], gallery: [.5, 1.6, 9.5, .12, .2, 12], ideas: [10.4, 1.8, 9.4, 0, .2, 9], booth: [-9.8, .8, 11, .45, .6, 11] };
  const stand = { server: [-7, 18, .1], vault: [8.4, 18.2, 0], all: [.6, 8.1, 0], floor: [.6, 5.6, 0], office: [-11.2, -6.9, -2.45, -.16], pit: [10, 7.6, 0], breakroom: [-6.6, 5, 1], barcade: [9.6, -1.4, 0], wall: [1.2, .7, 0], gallery: [.5, 12.2, 0], ideas: [10.4, 12.4, 0], booth: [-9.8, 13.1, 0] };
  if (WING) { views.wing = [20, 0, (WZ - HZ) / 2, .5, .85, 46]; stand.wing = [14.3, 7.95, -Math.PI / 2]; for (const b of bays) { views[b.p.id] = b.p.view || [b.x, 1.1, b.z, .16, .5, 14]; stand[b.p.id] = [b.x, b.z1 - .7, 0]; } }
  let zone = 'all', cam = [...views.all], goal = [...views.all], W = 0, H = 0;
  let intro = 0; const from = [.6, 1.7, 9.6, .02, .1, 15];
  const fit = () => { const a = W / H; return a < 1.55 ? Math.pow(1.55 / a, .82) : 1; };
  function placeCam() { if (walk) { camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); camera.position.set(me.x, me.y + 1.55 + (motion && !fly ? Math.sin(me.stride) * .028 * Math.min(1, Math.hypot(me.vx, me.vz) / 3) : 0), me.z); scene.fog.near = 22; scene.fog.far = 60; return; } const [x, y, z, az, el, d0] = cam, d = d0 * fit(); camera.position.set(x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d); camera.lookAt(x, y, z); scene.fog.near = d + 6; scene.fog.far = d + 40; }
  const clampGoal = () => { goal[3] = Math.max(-.35, Math.min(1.3, goal[3])); goal[4] = Math.max(.12, Math.min(1.25, goal[4])); goal[5] = Math.max(7, Math.min(52, goal[5])); dirty = 3; };
  // ---------- walking ----------
  let walk = false, fly = false, near = null, stick = [0, 0]; const keys = new Set(), me = { x: 0, y: 0, z: 8.1, yaw: 0, pitch: 0, vx: 0, vz: 0, stride: 0 };
  const lens = () => { if (!walk && W > 1000) camera.setViewOffset(W, H, -W * .055, 0, W, H); else camera.clearViewOffset(); camera.fov = walk ? (W < H ? 78 : 62) : 32; camera.near = walk ? .08 : .5; camera.updateProjectionMatrix(); dirty = 3; };
  const goTo = k => { const s = stand[k] || stand.all; Object.assign(me, { x: s[0], z: s[1], yaw: s[2], pitch: s[3] || (k === 'wall' ? .12 : 0), y: ground(s[0], s[1]), vx: 0, vz: 0 }); dirty = 3; };
  function step(dt) {
    const on = (...k) => k.some(q => keys.has(q)) ? 1 : 0, turn = on('arrowleft') - on('arrowright'); me.yaw += turn * dt * 1.9;
    let f = on('w', 'arrowup') - on('s', 'arrowdown') - stick[1], s = on('d') - on('a') + stick[0]; const n = Math.hypot(f, s); if (n > 1) { f /= n; s /= n; }
    const want = keys.has('shift') ? 6 : 3.6, v0 = want * dt, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw), ease = motion ? 1 - Math.exp(-dt * 11) : 1; me.vx += ((-sin * f + cos * s) * want - me.vx) * ease; me.vz += ((-cos * f - sin * s) * want - me.vz) * ease; if (!f && !s && Math.hypot(me.vx, me.vz) < .04) me.vx = me.vz = 0;
    const dx = me.vx * dt, dz = me.vz * dt; me.stride += Math.hypot(dx, dz) * 3.4;
    if (fly) { me.x = Math.max(-HX + .4, Math.min(XR - .4, me.x + dx)); me.z = Math.max(-HZ + .5, Math.min(Math.max(FZ, WZ) - .4, me.z + dz)); me.y = Math.max(-1, Math.min(me.x > HX ? 1.8 : 4.2, me.y + Math.sin(me.pitch) * f * v0 + (on(' ') - on('c')) * v0)); }
    else { const free = (x, z) => { const g = ground(x, z); return Math.abs(g - ground(me.x, me.z)) < .45 && !hits(x, z, .27, g > 1); }; const stuck = !free(me.x, me.z); if (stuck || free(me.x + dx, me.z)) me.x = Math.max(-HX + .3, Math.min(XR - .3, me.x + dx)); if (stuck || free(me.x, me.z + dz)) me.z = Math.max(-HZ + .4, Math.min(Math.max(FZ, WZ) - .3, me.z + dz)); me.y += (ground(me.x, me.z) - me.y) * Math.min(1, dt * 12); }
    return n > 0 || turn !== 0 || on(' ', 'c');
  }
  function lookNear() { // the closest thing in front of you within reach
    let best = null, score = 0; const see = (act, label, x, z, reach) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (d > reach || d < .01) return; const facing = (dx * -Math.sin(me.yaw) + dz * -Math.cos(me.yaw)) / d; if (facing < .55) return; const k = facing / (d + .6); if (k > score) { score = k; best = { act, label }; } };
    for (const [id, p] of crowd) see({ kind: 'agent', id }, null, p.g.position.x, p.g.position.z, 3);
    for (const o of hot) if (!(o.userData.act.kind === 'inbox' && me.y < 1)) see(o.userData.act, o.userData.label, Math.max(o.position.x - o.scale.x / 2, Math.min(o.position.x + o.scale.x / 2, me.x)), o.position.z, o.userData.act.kind === 'desk' ? 8 : 3.4);
    const same = JSON.stringify(best) === JSON.stringify(near); near = best; if (!same) onNear(best);
  }
  const typing = e => e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (!walk || typing(e)) return; const k = e.key.toLowerCase(), button = /BUTTON|A/.test(e.target.tagName);
    if (k === 'escape') { if (!e.defaultPrevented) api.walk(false); return; } if (k === 'f') { api.fly(!fly); return; } if (k === 'e' && near) { onPick(near.act); return; }
    if (['w', 'a', 's', 'd', 'c', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) || (k === ' ' && fly && !button)) { keys.add(k); if (k !== 'shift') e.preventDefault(); } });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (walk) { me.yaw += dx * .0045; me.pitch = Math.max(-1.2, Math.min(1.2, me.pitch + dy * .004)); dirty = 3; return; } goal[3] -= dx * .005; if (e.pointerType === 'mouse') goal[4] += dy * .004; clampGoal(); });
  const ray = new T.Raycaster(), v = new T.Vector3();
  canvas.addEventListener('pointerup', e => { if (drag && drag.m < 6) { const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, camera); const hit = ray.intersectObjects([...[...crowd.values()].map(p => p.g), ...hot.filter(o => !o.wing || wing.visible && o.wing.visible)], true)[0]; onPick(hit ? hit.object.userData.act : null); } drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); goal[5] *= 1 + e.deltaY * .003; clampGoal(); } }, { passive: false });

  let visible = true, last = 0, clock = 0, beat = 0;
  new IntersectionObserver(q => { visible = q[0].isIntersecting; dirty = 3; }).observe(canvas);
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden || !W || now - last < 30) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const moving = cam.some((c, i) => Math.abs(c - goal[i]) > .002);
    if (!motion && !moving && !dirty && !(walk && (keys.size || stick[0] || stick[1]))) return;
    if (dirty) dirty--;
    if (motion) clock += dt;
    if (intro > 0) { intro = motion && !walk ? Math.max(0, intro - dt / 3.2) : 0; const e = 1 - Math.pow(intro, 3); cam = from.map((c, i) => c + (goal[i] - c) * (e * e * (3 - 2 * e))); }
    else cam = cam.map((c, i) => motion ? c + (goal[i] - c) * (1 - Math.exp(-dt * 4.5)) : goal[i]);
    if (motion) { for (let i = 0; i < DUST; i++) { dustAt[i * 3] += Math.sin(clock * .3 + i) * dt * .06; dustAt[i * 3 + 1] += dt * .05; if (dustAt[i * 3 + 1] > 5) dustAt[i * 3 + 1] = .4; } dust.geometry.attributes.position.needsUpdate = true; } if (walk) { step(dt); if ((beat = (beat + 1) % 5) === 0) lookNear(); } placeCam();
    if (WING) { const inside = walk ? me.x > 13.15 : goal[0] > 13; wing.visible = inside || (walk ? me.x > 7 : cam[0] > 13.2); bays.blind.visible = !wing.visible; lightWing(inside); for (const b of bays) b.room.visible = walk || !bays.some(q => q.p.id === zone) || b.p.id === zone; if (wing.visible && motion) for (const b of bays) if (b.room.visible) b.made.tick?.(clock, dt); }
    if (party > 0) fall(dt);
    let walked = false; company = (company + 1) % 30;
    for (const [id, p] of crowd) {
      if (p.path.length) { walked = true; const to = p.path[0], g = p.g.position; v.subVectors(to, g); v.y = 0; const d = v.length(), step = dt * p.pace; if (d <= step) { g.copy(to); p.path.shift(); if (!p.path.length) { p.pose = p.at.pose; p.g.rotation.y = p.at.ry; if (LIFE) arrive(id, p); } } else { p.g.rotation.y = Math.atan2(v.x, v.z); g.addScaledVector(v.normalize(), step); } }
      else if (!LIFE && motion && spotOf.has(id) && id !== selected) { // off duty: move to another spot now and then
        const s = spotOf.get(id); if (s.area === 'idle' || s.area === 'complete') { p.next ??= clock + 12 + p.seed * 4; if (clock > p.next) { p.next = clock + 25 + Math.random() * 40; s.i = pickSpot(id, s.area, s.i); const to = spotAt(s.area, s.i); if (to.x !== p.at.x || to.z !== p.at.z) send(p, to); } }
      }
      if (LIFE && motion && p.errand) live(id, p, dt);
      const facing = walk && near && near.act.kind === 'agent' && near.act.id === id && !p.path.length; p.notice = Math.max(0, Math.min(1, (p.notice || 0) + (facing ? dt : -dt) * 4));
      if (!p.path.length) { let d = 0; if (p.notice) { d = Math.atan2(me.x - p.g.position.x, me.z - p.g.position.z) - p.at.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); } p.look2 = d * p.notice; p.sits = SEATED.includes(p.pose); p.g.rotation.y = p.at.ry + (p.sits ? Math.max(-.7, Math.min(.7, p.look2)) : p.look2); }
      posePerson(p, clock);
      if (p.notice) { p.head.rotation.y = p.head.rotation.y * (1 - p.notice) + (p.sits ? Math.max(-.9, Math.min(.9, p.look2 - Math.max(-.7, Math.min(.7, p.look2)))) : 0) * p.notice; p.head.rotation.x = (1 - p.notice) * p.head.rotation.x - .12 * p.notice; if (facing && !p.greeted) { p.greeted = true; p.wave = clock + 1.8; } if (p.wave > clock && motion) { p.arms[1].rotation.x = -2.8; p.arms[1].rotation.z = .25 + Math.sin(clock * 13) * .3; } } else p.greeted = false;
      p.ring.material.opacity = id === selected ? .95 : 0; p.ring.material.color.set(colors.ok);
    }
    if (walked || (now % 200 < 34)) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    const pts = []; for (const [id, p] of crowd) { v.copy(p.g.position); v.y = 2.0; const far = !walk && goal[0] > 13 || walk && (me.x > HX) !== (v.x > HX) ? true : walk ? Math.hypot(v.x - me.x, v.z - me.z) > 11 : cam[5] < 24 && Math.hypot(v.x - goal[0], v.z - goal[2]) > 7.5; v.project(camera); if (far) v.z = 2; pts.push({ id, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }); }
    onProject(pts, W, H, walk || cam[5] < 24);
  }
  new ResizeObserver(() => { const r = canvas.parentElement.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false); camera.aspect = W / H; lens(); }).observe(canvas.parentElement);
  requestAnimationFrame(frame);
  const api = {
    update,
    select(id) { selected = id; dirty = 3; const p = crowd.get(id); if (p) { goal[0] = p.at.x; goal[1] = 1; goal[2] = p.at.z; goal[5] = 15; dirty = 3; } },
    where: () => ({ ...me, near, people: Object.fromEntries([...crowd].map(([id, p]) => [id, [p.g.position.x, p.g.position.z, p.pose, p.path.length]])) }),
    route, blocked: (x, z) => hits(x, z, .15, false) || ground(x, z) > .05,
    walk(on) { walk = on; keys.clear(); stick = [0, 0]; fly = false; near = null; if (on) goTo(zone); lens(); onNear(null); onWalk(walk, fly); },
    fly(on) { fly = on; onWalk(walk, fly); dirty = 3; },
    stick(x, y) { stick = [x, y]; dirty = 3; },
    life(id) { const p = crowd.get(id); return LIFE && p && p.errand ? { ...p.need, now: p.said?.text || p.errand.at, icon: p.errand.icon, next: motion ? p.queue.map(e => e.at.replace('{who}', 'a colleague')) : [] } : null; },
    errand(id, k) { const p = crowd.get(id); if (LIFE && p && motion) { p.queue.unshift(LIFE.make(k, Math.random)); p.until = clock; } },
    habit: id => ({ coffee: 'at the coffee counter', games: 'by the cabinets', art: 'looking at the gallery', sofa: 'on the sofa', plants: 'with the plants', chat: 'where the people are' })[look(id).habit],
    focus(k) { zone = k; if (walk) return goTo(k); goal = [...(views[k] || views.all)]; dirty = 3; },
    zoom(f) { goal[5] *= f; clampGoal(); },
    turn(a) { goal[3] += a; clampGoal(); },
    motion(on) { motion = on; dirty = 3; },
    enter() { if (motion && !walk) { intro = 1; cam = [...from]; } },
    listener() { return walk ? { x: me.x, y: me.y, z: me.z } : { x: goal[0], y: Math.max(0, goal[5] - 12) * .35, z: goal[2] }; },
    cheer(id) { const p = crowd.get(id); if (!p || !motion) return false; const g = p.g.position; throwConfetti(g.x, g.z); for (const q of crowd.values()) if (!q.path.length && q.g.position.distanceTo(g) < 4) q.cheer = clock + 4; return true; },
    refreshText() { stored = hung = ''; bays.forEach(b => { b.sig = ''; }); signs.forEach(s => s.redraw()); update(state); },
  };
  return api;
};
