// The desk: one long table, one lamp, eight stops with things to play with, and a kart.
// Scrolling moves the lamp along the table. Everything here is decoration on top
// of index.html, so if anything fails the page falls back to its plain form.
import * as THREE from 'three';

const root = document.documentElement;
const ORANGE = '#ff5a1c', BLACK = '#140e11', LIGHT = '#ffd79a', CREAM = '#fff6ea';
const GAP = 9;                       // distance between two stops on the table
const FRONT = 2.2;                   // z of the table's front edge
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stops = [...document.querySelectorAll('.stop')];
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = t => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);

if (root.classList.contains('live')) start().catch(e => { console.error(e); root.classList.remove('live', 'ready'); });

async function start() {
  const canvas = document.getElementById('desk');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BLACK);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 60);

  // ---------- small helpers for building things ----------
  const mats = new Map();
  const mat = (color, extra) => {
    if (extra) return new THREE.MeshLambertMaterial({ color, ...extra });
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color }));
    return mats.get(color);
  };
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent) => {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent?.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const tube = (r1, r2, h, m, x, y, z, parent, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, parent);
  const drawing = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const redraw = (...a) => { draw(g, w, h, ...a); t.needsUpdate = true; };
    return { texture: t, canvas: c, redraw };
  };
  const at = i => { const g = new THREE.Group(); g.position.x = i * GAP; scene.add(g); return g; };

  // ---------- room ----------
  const LONG = GAP * 7 + 60, MID = GAP * 3.5;
  const wall = mesh(new THREE.PlaneGeometry(LONG, 16), ORANGE, MID, 5, -3.4, scene);
  wall.castShadow = false;
  const top = mesh(new THREE.PlaneGeometry(LONG, FRONT + 3.4), '#ffcf8c', MID, 0, (FRONT - 3.4) / 2, scene);
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  mesh(new THREE.PlaneGeometry(LONG, 20), new THREE.MeshBasicMaterial({ color: BLACK }), MID, -10.09, FRONT, scene).castShadow = false;
  mesh(new THREE.PlaneGeometry(LONG, .09), '#e2a45c', MID, -.045, FRONT + .001, scene).castShadow = false;

  // The lit patch of wall follows the lamp.
  const patch = drawing(256, 256, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); [[0, 1], [.35, .95], [.62, .55], [.85, .14], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(255,90,28,${a})`)); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  patch.redraw();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(17, 13), new THREE.MeshBasicMaterial({ map: patch.texture, transparent: true, depthWrite: false }));
  halo.position.set(0, 2.6, -3.39); scene.add(halo);

  // ---------- light ----------
  const air = new THREE.HemisphereLight('#ffe9d2', '#c9a27c', .5);
  scene.add(air);
  const hang = new THREE.Group();                 // top of the cable
  hang.position.set(0, 9.6, .35);
  scene.add(hang);
  const lamp = new THREE.Group();                 // hangs below, swings
  hang.add(lamp);
  const DROP = -6.2;                              // rim height = 9.6 - 6.2 = 3.4
  tube(.028, .028, 5.4, BLACK, 0, -2.7, 0, lamp, 8);
  tube(.1, .16, .24, BLACK, 0, DROP + 1.0, 0, lamp);
  const half = new THREE.SphereGeometry(.98, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const shade = mesh(half, mat(BLACK, { emissive: BLACK, emissiveIntensity: .7 }), 0, DROP, 0, lamp);
  const inside = new THREE.MeshBasicMaterial({ color: LIGHT, side: THREE.BackSide });
  mesh(new THREE.SphereGeometry(.95, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), inside, 0, DROP, 0, lamp);
  const glass = new THREE.MeshBasicMaterial({ color: CREAM });
  mesh(new THREE.SphereGeometry(.34, 24, 16), glass, 0, DROP + .04, 0, lamp);
  // Drawn after the beam, so the light never covers the lamp itself.
  lamp.traverse(o => { o.castShadow = o.receiveShadow = false; if (o.isMesh) { o.renderOrder = 2; o.material = o.material.clone(); o.material.transparent = true; } });
  const lit = lamp.children.filter(o => o.isMesh).slice(-2).map(o => o.material);
  const cord = new THREE.Group();
  cord.position.set(.62, DROP + .06, .5);
  lamp.add(cord);
  mesh(new THREE.CylinderGeometry(.014, .014, .62, 6), new THREE.MeshBasicMaterial({ color: BLACK }), 0, -.31, 0, cord).castShadow = false;

  const bead = mesh(new THREE.SphereGeometry(.085, 16, 12), new THREE.MeshBasicMaterial({ color: ORANGE }), 0, -.66, 0, cord);
  bead.castShadow = false;
  cord.children.forEach(o => { o.renderOrder = 3; o.material.transparent = true; });

  const spot = new THREE.SpotLight('#fff1dc', 1, 0, .98, .32, 0);
  spot.position.set(0, DROP + .35, 0);
  spot.target.position.set(0, DROP - 5, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = .6; spot.shadow.camera.far = 9;
  spot.shadow.bias = -.002; spot.shadow.normalBias = .02;
  lamp.add(spot, spot.target);
  const glow = new THREE.PointLight('#ffe2bd', 1, 8.5, .6);
  glow.position.set(0, DROP - .9, 3);
  lamp.add(glow);

  // The visible beam is a flat shape behind the things on the table, like the logo.
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1.42, -.35, 0, 1.42, -.35, 0, 3.7, -3.6, 0, -3.7, -3.6, 0], 3));
  beamGeo.setAttribute('color', new THREE.Float32BufferAttribute([.36, .3, .17, .36, .3, .17, .1, .085, .045, .1, .085, .045], 3));
  beamGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, DROP, -3.68);
  beam.renderOrder = 1;                           // after the lit patch of wall
  lamp.add(beam);

  // Glow paint. It is always on the wall, but only shows in the dark.
  const secrets = ['The night shift', '', '', 'Lights on', 'Sand at midnight', 'Good night, farm', 'Night race', ''];
  const glowPaint = secrets.map((text, i) => {
    const p = drawing(1024, 512, (c, w, h) => {
      c.fillStyle = '#d8ffb0';
      for (let k = 0; k < 46; k++) {
        const x = Math.random() * w, y = Math.random() * h, s = rand(2.5, 9);
        if (text && Math.abs(y - 385) < 65 && Math.abs(x - 512) < 330) continue;
        c.beginPath();
        for (let q = 0; q < 10; q++) { const a = q * Math.PI / 5 - Math.PI / 2, d = q % 2 ? s * .42 : s; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
        c.fill();
      }
      if (!text) return;
      c.font = '900 100px "Big Shoulders Display", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text.toUpperCase(), w / 2, 385, 620);
    });
    const m = new THREE.MeshBasicMaterial({ map: p.texture, transparent: true, opacity: 0, depthWrite: false });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), m); o.position.set(i * GAP, 3.2, -3.38); scene.add(o);
    return { m, o, redraw: p.redraw };
  });

  // Where something stands in front of the wall, the paint is on the table instead.
  ['', 'One more upload', 'Hits glow', '', '', '', '', 'Good night, you'].forEach((text, i) => {
    if (!text) return;
    const p = drawing(1024, 220, (c, w, h) => { c.fillStyle = '#d8ffb0'; c.font = '900 150px "Big Shoulders Display", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text.toUpperCase(), w / 2, h / 2 + 6, 980); });
    const m = new THREE.MeshBasicMaterial({ map: p.texture, transparent: true, opacity: 0, depthWrite: false });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(3.1, .9), m); o.rotation.x = -Math.PI / 2; o.position.set(i * GAP + .85, .012, 1.4); scene.add(o);
    glowPaint.push({ m, o, redraw: p.redraw });
  });

  // Each stop returns { act(), tick(dt, time, near) }
  const things = [];

  // ---------- 0: opening ----------
  {
    const g = at(0);
    tube(.3, .27, .62, CREAM, -1.75, .31, -1.2, g);
    [[-.08, ORANGE, .2], [.09, '#2b95ff', -.16], [0, '#ffa62e', .05]].forEach(([x, c, r]) => { const p = tube(.04, .04, 1.1, c, -1.75 + x, .85, -1.2, g, 6); p.rotation.z = r; });
    box(1.1, .13, .8, '#2b6f8f', 1.7, .065, -1.25, g).rotation.y = .2;
    box(1.0, .13, .75, CREAM, 1.72, .195, -1.25, g).rotation.y = -.1;
    box(.95, .13, .7, ORANGE, 1.66, .325, -1.25, g).rotation.y = .32;
    things[0] = { act() { kart.hop = 3.4; } };
  }

  // ---------- 1: dashboard: a monitor, and its chart standing on the table ----------
  {
    const g = at(1), tex = new THREE.TextureLoader().load('img/dashboard.webp');
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const screen = new THREE.MeshBasicMaterial({ map: tex });
    const W = 3.5, H = W / 1.652;
    box(W + .16, H + .16, .1, BLACK, 0, .72 + H / 2, -1.5, g);
    mesh(new THREE.PlaneGeometry(W, H), screen, 0, .72 + H / 2, -1.44, g).castShadow = false;
    box(.3, .8, .12, BLACK, 0, .4, -1.62, g);
    box(1.4, .06, .7, BLACK, 0, .03, -1.5, g);
    const views = [29, 156, 48.2, 123, 93.4, 39.7, 74.3, 398, 51.3, 66.2, 90.1, 10.4];
    const bars = views.map((v, i) => {
      const b = box(.2, 1, .2, v > 87.6 ? ORANGE : '#8b97c0', -1.62 + i * .295, .5, .35, g);
      b.geometry.translate(0, .5, 0); b.position.y = 0;
      b.userData.h = Math.min(v, 220) / 220 * .95;
      return b;
    });
    let t = 0;
    things[1] = {
      act() { t = 0; },
      tick(dt, time, near, on) {
        if (near) t += dt; else t = 0;
        bars.forEach((b, i) => { const k = clamp((t - i * .07) * 2.2, 0, 1); b.scale.y = Math.max(.02, b.userData.h * (still ? 1 : k < 1 ? 1 - Math.cos(k * 7) * (1 - k) ** 2 : 1)); });
        screen.color.setScalar(near ? 1 : .35);
      }
    };
  }

  // ---------- 2: Lumen Studio: a channel as a small room, seen from its open corner ----------
  {
    const g = at(2), room = new THREE.Group(), S = 3.0, E = S / 2;
    room.position.set(0, 0, -1.3); g.add(room);
    const NAVY = '#12344f', ICE = '#8fd0f5', CORAL = '#ff8b7b', PALE = '#c8ecff';
    const lights = [];                              // things that shine more when the lamp is off
    const shine = (color, glow) => { const m = mat(color, { emissive: glow }); lights.push(m); return m; };
    box(S + .16, .14, S + .16, '#0b1d2c', 0, .07, 0, room);
    box(S, .02, S, '#17405f', 0, .15, 0, room);
    box(S + .16, 2.15, .08, NAVY, 0, 1.2, -E - .04, room);
    box(.08, 2.15, S, '#0f2d45', -E - .04, 1.2, 0, room);
    box(S + .2, .06, .14, PALE, 0, 2.3, -E - .04, room);
    box(.14, .06, S + .1, PALE, -E - .04, 2.3, 0, room);
    // desk, monitor and ring light in the corner
    box(1.1, .05, .42, '#3a6787', -.72, .58, -1.18, room);
    [[-1.22, -1.34], [-.22, -1.34], [-1.22, -1.02], [-.22, -1.02]].forEach(([x, z]) => box(.04, .42, .04, PALE, x, .36, z, room));
    const screen = drawing(256, 150, (c, w, h) => {
      c.fillStyle = '#071827'; c.fillRect(0, 0, w, h);
      c.fillStyle = CORAL; c.font = '900 74px "Big Shoulders Display", Impact'; c.fillText('6.1×', 14, 84);
      [6.1, 4.8, 4.3, 3.2, 2.9, 2.2, 2, 1.6, 1.4, 1.2, 1, .8].forEach((v, i) => { c.fillStyle = v > 4 ? CORAL : v >= 2 ? ICE : '#3b6f96'; c.fillRect(134 + i * 9, 132 - v * 18, 7, v * 18); });
    });
    screen.redraw();
    box(.78, .5, .05, '#0c1f30', -.72, .92, -1.3, room);
    const face = new THREE.MeshBasicMaterial({ map: screen.texture });
    mesh(new THREE.PlaneGeometry(.72, .43), face, -.72, .92, -1.27, room).castShadow = false;
    tube(.018, .018, 1.1, PALE, -1.2, .7, -.62, room, 8);
    tube(.14, .14, .03, PALE, -1.2, .17, -.62, room);
    const halo = mesh(new THREE.TorusGeometry(.17, .028, 10, 32), new THREE.MeshBasicMaterial({ color: CREAM }), -1.2, 1.36, -.62, room);
    halo.rotation.y = .6; halo.castShadow = false;
    // the wall of posting times: brighter is better, coral is the best open hour
    const hours = drawing(448, 330, (c, w, h) => {
      c.fillStyle = '#0d2335'; c.fillRect(0, 0, w, h);
      for (let d = 0; d < 7; d++) for (let k = 0; k < 5; k++) { const v = clamp(.2 + (k === 3 ? .55 : k === 4 ? .32 : 0) + (d > 4 ? .15 : 0) + Math.sin(d * 2 + k) * .1, .12, 1); c.fillStyle = d === 5 && k === 3 ? CORAL : `rgba(143,208,245,${v})`; c.fillRect(18 + d * 60, 18 + k * 60, 52, 52); }
    });
    hours.redraw();
    const wallMat = mat('#ffffff', { map: hours.texture, emissive: '#ffffff', emissiveMap: hours.texture }); lights.push(wallMat);
    mesh(new THREE.PlaneGeometry(1.28, .94), wallMat, .72, 1.55, -E + .01, room).castShadow = false;
    // towers: one per Short, height is views
    const multiples = [1.6, .6, 4.8, 1.1, 2.2, .9, 1, 3.2, .7, .8, 1.4, .5, 6.1, .9, 1.2, 4.3, .6, 2, .8, 1.5, .7, 2.9, 1, .9];
    const dim = shine('#3b7fb0', '#16507c'), ice = shine(ICE, '#3aa0dd'), hot = shine(CORAL, '#ff5a45');
    const towers = multiples.map((v, i) => {
      const b = box(.19, 1, .19, v >= 4 ? hot : v >= 2 ? ice : dim, -.46 + (i % 6) * .33, .16, -.52 + Math.floor(i / 6) * .4, room);
      b.geometry.translate(0, .5, 0); b.userData.h = .06 + v * .235;
      return b;
    });
    const best = [12, 2, 15].map(i => towers[i]);
    // the idea board, and the sticky notes that fly to it
    box(.03, 1.24, 1.9, '#0d2335', -E + .015, 1.45, .3, room);
    const spots = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) spots.push([-E + .05, 1.85 - r * .39, 1.0 - q * .46]);
    const slip = new THREE.BoxGeometry(.03, .29, .37), plainSlip = mat('#d9ecf8'), newSlip = shine('#ffb9ae', '#ff6a55');
    spots.forEach(([x, y, z], i) => { if (i % 4 < 3 - (i >> 2)) mesh(slip, plainSlip, x, y, z, room); });
    const open = spots.filter((_, i) => i % 4 >= 3 - (i >> 2)), flying = open.map(p => { const m = mesh(slip, newSlip, ...p, room); m.visible = false; return m; });
    let grow = 0, sent = 0, fly = 9, from = best[0];
    things[2] = {
      act() {
        if (fly < 1.1) return;
        if (sent === flying.length) { sent = 0; flying.forEach(f => { f.visible = false; }); }
        from = best[sent % best.length]; fly = 0; sent++;
      },
      tick(dt, time, near, on) {
        if (!near) { grow = 0; return; }
        grow += dt; fly += dt;
        room.rotation.y = -.62 + (still ? 0 : Math.sin(time * .4) * .1);
        towers.forEach((b, i) => {
          const k = still ? 1 : clamp((grow - (i % 6 + (i / 6 | 0)) * .06) * 1.8, 0, 1), hop = b === from && fly < .5 && !still ? Math.sin(fly * 2 * Math.PI) : 0;
          b.scale.set(1 + hop * .3, Math.max(.01, b.userData.h * (k < 1 ? 1 - Math.cos(k * 7) * (1 - k) ** 2 : 1) * (1 - hop * .22)), 1 + hop * .3);
        });
        const note = flying[sent - 1];
        if (note) {
          const [x, y, z] = open[sent - 1], k = still ? 1 : clamp((fly - .2) / 1.0, 0, 1), e = ease(k);
          note.visible = k > 0;
          note.position.set(lerp(from.position.x, x, e), lerp(from.userData.h + .3, y, e) + Math.sin(e * Math.PI) * .75, lerp(from.position.z, z, e));
          note.rotation.set(0, (1 - e) * -.95, Math.sin(e * Math.PI * 3) * .25 * (1 - e)); note.scale.setScalar(1 + Math.sin(e * Math.PI) * .9);
        }
        lights.forEach(m => { m.emissiveIntensity = lerp(1.15, .4, on) + (m === hot && !still ? Math.sin(time * 2.4) * .12 : 0); });
        face.color.setScalar(lerp(1, .85, on));
      }
    };
  }

  // ---------- 3: car, stock on one side of the line and modified on the other ----------
  {
    const g = at(3), turn = new THREE.Group();
    tube(1.95, 2.0, .12, '#2a2225', 0, .06, -.6, g, 48);
    turn.position.set(0, .12, -.6); g.add(turn);
    const L = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), R = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    const outline = (pts, r) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
    const body = outline([[-1.5, .32], [-1.52, .72], [-1.42, .98], [-.1, 1.02], [.62, .98], [1.32, .84], [1.5, .66], [1.5, .32]]);
    const cabin = outline([[-1.38, .96], [-1.2, 1.5], [-.95, 1.58], [-.1, 1.56], [.72, .97]]);
    const slab = (shape, width, bevel) => { const e = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }); e.translate(0, 0, -(width - bevel * 2) / 2); return e; };
    const bodyGeo = slab(body, 1.42, .08), cabinGeo = slab(cabin, 1.2, .06);
    const roofGeo = new THREE.BoxGeometry(1.02, .06, 1.16), wheelGeo = new THREE.CylinderGeometry(.33, .33, .24, 28).rotateX(Math.PI / 2), hubGeo = new THREE.CylinderGeometry(.21, .21, .26, 5).rotateX(Math.PI / 2);
    const beams = new THREE.MeshBasicMaterial({ color: '#fff7dd' });
    const build = (plane, paint, roof, hub, low) => {
      const m = c => mat(c, { clippingPlanes: [plane], side: THREE.DoubleSide }), c = new THREE.Group(), P = m(paint), G = m('#1b2530'), K = m('#17130f');
      const up = new THREE.Group(); up.position.y = low; c.add(up);
      mesh(bodyGeo, P, 0, 0, 0, up); mesh(cabinGeo, G, 0, 0, 0, up); mesh(roofGeo, m(roof), -.55, 1.63, 0, up);
      [-.42, .06].forEach(x => box(.06, .62, 1.22, P, x, 1.27, 0, up));
      [.5, -.5].forEach(z => { box(.08, .14, .3, beams, 1.53, .74, z, up); box(.08, .2, .22, m('#d11f1f'), -1.56, .8, z, up); });
      box(.06, .16, .8, K, 1.56, .48, 0, up);
      if (low < 0) { box(.36, .05, 1.2, K, -1.42, 1.66, 0, up); box(2.2, .08, 1.5, K, 0, .3, 0, up); }
      for (const x of [-.95, .95]) for (const z of [-.62, .62]) { mesh(wheelGeo, K, x, .33, z, c); mesh(hubGeo, m(hub), x, .33, z, c); }
      turn.add(c); c.scale.setScalar(.98);
      return P;
    };
    build(L, '#c3161c', '#c3161c', '#b9bdc2', 0);
    const paint = build(R, CREAM, BLACK, ORANGE, -.09);
    const line = mesh(new THREE.PlaneGeometry(.035, 2.1), new THREE.MeshBasicMaterial({ color: CREAM }), 0, 1.12, .55, g);
    line.castShadow = false;
    const knob = mesh(new THREE.CircleGeometry(.13, 24), new THREE.MeshBasicMaterial({ color: CREAM }), 0, 1.0, .56, g);
    knob.castShadow = false;
    const paints = [CREAM, '#2b95ff', '#12bfb2', '#ffa62e', '#4b3cff', '#ff4d86'].map(c => new THREE.Color(c));
    let n = 0, sweep = 9;
    things[3] = {
      act() { n = (n + 1) % paints.length; sweep = 0; },
      tick(dt, time, near) {
        if (!near) return;
        sweep += dt;
        turn.rotation.y = still ? -.45 : -.45 + Math.sin(time * .35) * .5;
        const s = sweep < 1.4 ? Math.cos(ease(sweep / 1.4) * Math.PI * 2) * 1.7 - 1.7 + .0 : Math.sin(time * .7) * (still ? 0 : .55);
        if (sweep > .7 || still) paint.color.lerp(paints[n], .25);
        const x = g.position.x + s;
        L.constant = x; R.constant = -x;
        line.position.x = knob.position.x = s;
      }
    };
  }

  // ---------- 4: sand that makes pictures ----------
  {
    const g = at(4), N = 2600, F = 0, S = .036;
    tube(1.55, 1.65, .16, '#2a2225', 0, .08, -.6, g, 48);
    const pictures = [
      c => { c.fillStyle = LIGHT; c.beginPath(); c.moveTo(70, 100); c.lineTo(130, 100); c.lineTo(172, 200); c.lineTo(28, 200); c.fill(); c.fillStyle = ORANGE; c.fillRect(97, 6, 6, 40); c.beginPath(); c.arc(100, 100, 50, Math.PI, 0); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.arc(100, 100, 17, 0, Math.PI); c.fill(); },
      c => { c.fillStyle = '#12a5b8'; c.beginPath(); c.ellipse(92, 104, 66, 44, 0, 0, 7); c.fill(); c.fillStyle = ORANGE; c.beginPath(); c.moveTo(146, 104); c.lineTo(192, 58); c.lineTo(182, 104); c.lineTo(192, 150); c.fill(); c.beginPath(); c.moveTo(70, 66); c.lineTo(100, 26); c.lineTo(122, 68); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.arc(56, 92, 11, 0, 7); c.fill(); c.fillStyle = BLACK; c.beginPath(); c.arc(54, 92, 5, 0, 7); c.fill(); },
      c => { c.fillStyle = '#e5283c'; c.beginPath(); c.moveTo(100, 186); c.bezierCurveTo(-30, 96, 30, 8, 100, 62); c.bezierCurveTo(170, 8, 230, 96, 100, 186); c.fill(); },
      c => { c.fillStyle = ORANGE; c.font = '900 150px "Big Shoulders Display", Impact'; c.textAlign = 'center'; c.fillText('HI!', 100, 160); }
    ].map(draw => {
      const c = document.createElement('canvas'); c.width = c.height = 200;
      const x = c.getContext('2d'); draw(x);
      const d = x.getImageData(0, 0, 200, 200).data, on = [];
      for (let i = 0; i < 40000; i++) if (d[i * 4 + 3] > 200) on.push(i);
      const home = new Float32Array(N * 3), col = new Float32Array(N * 3), k = new THREE.Color();
      for (let i = 0; i < N; i++) {
        const q = on[Math.floor((i + Math.random()) / N * on.length)];
        home[i * 3] = (q % 200 + Math.random() - 100) / 200 * 2.5;
        home[i * 3 + 1] = .2 + (200 - Math.floor(q / 200) - Math.random()) / 200 * 2.45;
        home[i * 3 + 2] = -.6 + rand(-.13, .13);
        k.setRGB(d[q * 4] / 255, d[q * 4 + 1] / 255, d[q * 4 + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(rand(.8, 1.1)).toArray(col, i * 3);
      }
      return { home, col };
    });
    const sand = new THREE.InstancedMesh(new THREE.BoxGeometry(S, S, S), mat('#ffffff', {}), N);
    sand.castShadow = true; sand.frustumCulled = false; g.add(sand);
    const pos = pictures[0].home.slice(), vel = new Float32Array(N * 3), col = pictures[0].col.slice();
    sand.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
    for (let i = 0; i < N; i++) sand.instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1], i * 16);
    let n = 0, t = 9, seen = false;
    const blow = () => { t = 0; for (let i = 0; i < N * 3; i += 3) { vel[i] = pos[i] * rand(.4, 2) + rand(-1.3, 1.3); vel[i + 1] = rand(.5, 4.6); vel[i + 2] = rand(-1.6, 2.4); } };
    things[4] = {
      act() { if (still) { n = (n + 1) % pictures.length; t = 1.5; } else if (t > 1.5) { n = (n + 1) % pictures.length; blow(); } },
      tick(dt, time, near) {
        if (near && !seen && !still) { seen = true; blow(); }
        if (!near || t > 6) return;
        t += dt;
        const { home, col: want } = pictures[n], M = sand.instanceMatrix.array;
        for (let i = 0; i < N; i++) {
          const a = i * 3;
          if (t < 1.5) {
            vel[a + 1] -= 9 * dt;
            for (let k = 0; k < 3; k++) pos[a + k] += vel[a + k] * dt;
            if (pos[a + 1] < .02) { pos[a + 1] = .02 + F; vel[a] *= .7; vel[a + 2] *= .7; vel[a + 1] *= -.2; }
            pos[a + 2] = clamp(pos[a + 2], -3.3, 2.1);
          } else {
            const late = still ? 1 : clamp((t - 1.5 - home[a + 1] * .55) * 2, 0, 1), k = 1 - Math.exp(-dt * 7 * late) || 0;
            for (let j = 0; j < 3; j++) { pos[a + j] = still ? home[a + j] : lerp(pos[a + j], home[a + j], k); col[a + j] = still ? want[a + j] : lerp(col[a + j], want[a + j], k); }
          }
          M[i * 16 + 12] = pos[a]; M[i * 16 + 13] = pos[a + 1]; M[i * 16 + 14] = pos[a + 2];
        }
        sand.instanceMatrix.needsUpdate = sand.instanceColor.needsUpdate = true;
      }
    };
  }

  // ---------- 5: farm ----------
  {
    const g = at(5);
    box(4.1, .22, 3.0, '#5b9a37', 0, .11, -1.0, g);
    box(4.1, .1, 3.0, '#7a4a26', 0, .02, -.985, g);
    const water = mat('#2ba4c9', { emissive: '#0b4a63', emissiveIntensity: .4 });
    tube(.72, .72, .05, '#e2c188', -1.15, .225, -.35, g, 40);
    const pond = tube(.62, .62, .06, water, -1.15, .235, -.35, g, 40);
    const canal = box(2.0, .04, .13, water, .25, .23, -.02, g);
    const crops = [];
    for (let b = 0; b < 3; b++) {
      box(.5, .08, 1.0, '#6b3f20', .35 + b * .62, .25, -.62, g);
      for (let i = 0; i < 8; i++) { const c = mesh(new THREE.IcosahedronGeometry(.115, 0), ['#8bd13f', '#ff7a2c', '#c5407c'][b], .23 + b * .62 + (i % 2) * .24, .34, -1.0 + (i >> 1) * .25, g); crops.push(c); }
    }
    box(.85, .55, .65, CREAM, -1.25, .5, -1.65, g);
    const roof = mesh(new THREE.CylinderGeometry(.56, .56, .95, 3).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0), '#d23a22', -1.25, .98, -1.65, g);
    roof.rotation.x = -Math.PI / 6 - Math.PI / 3 * 0; roof.scale.set(1, .72, .95);
    const windows = new THREE.MeshBasicMaterial({ color: '#6b4a24' });
    [-.2, .2].forEach(x => mesh(new THREE.PlaneGeometry(.16, .2), windows, -1.25 + x, .52, -1.32, g).castShadow = false);
    const trees = [[-.25, -2.1], [.35, -2.0], [.95, -2.15], [1.6, -1.95], [-1.85, -1.0]].map(([x, z], i) => { const t = new THREE.Group(); t.position.set(x, .22, z); tube(.05, .07, .5, '#6a3d1d', 0, .25, 0, t, 7); mesh(new THREE.IcosahedronGeometry(.36, 1), i % 2 ? '#2f7d3a' : '#3f9440', 0, .72, 0, t); g.add(t); return t; });
    const mill = new THREE.Group(); mill.position.set(1.72, 1.55, -1.3); g.add(mill);
    tube(.04, .09, 1.4, CREAM, 1.72, .9, -1.4, g, 8);
    for (let i = 0; i < 4; i++) { const b = box(.13, .62, .02, CREAM, 0, 0, 0, mill); b.geometry.translate(0, .36, 0); b.rotation.z = i * Math.PI / 2; }
    const fish = mesh(new THREE.ConeGeometry(.07, .26, 6).rotateZ(-Math.PI / 2), ORANGE, 0, 0, 0, g);
    const cloud = new THREE.Group(); g.add(cloud);
    const puffMat = mat(CREAM, { transparent: true, opacity: 0 });
    [[-.45, 0, .3], [0, .1, .42], [.48, 0, .32]].forEach(([x, y, r]) => mesh(new THREE.IcosahedronGeometry(r, 2), puffMat, x, y, 0, cloud).castShadow = false);
    const D = 160, dropGeo = new THREE.BufferGeometry(), drops = new Float32Array(D * 6), seed = Array.from({ length: D }, () => [rand(-1.6, 2), rand(-2.2, .2), Math.random()]);
    dropGeo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0 });
    const rain = new THREE.LineSegments(dropGeo, rainMat); rain.frustumCulled = false; g.add(rain);
    let wet = 9;
    things[5] = {
      act() { wet = 0; },
      tick(dt, time, near, on) {
        if (!near) return;
        wet += dt;
        windows.color.set(on > .5 ? '#6b4a24' : '#ffd27a');
        const pour = still ? 0 : clamp(Math.min(wet * 2.5, 4.2 - wet), 0, 1), t = still ? 0 : time;
        mill.rotation.z = t * (1 + pour * 3);
        trees.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.3 + i) * .04 * (1 + pour * 3); });
        const ripe = still && wet < 9 ? 1.5 : 1 + clamp(wet < 6 ? (wet - 1) * .5 : 7 - wet, 0, .9);
        crops.forEach((c, i) => c.scale.setScalar(ripe * (1 + Math.sin(t * 2 + i) * .03)));
        const j = (t * .5) % 1, a = j * Math.PI;
        fish.visible = j < .5 && !still;
        fish.position.set(-1.45 + j * 1.2, .2 + Math.sin(a * 2) * .55, -.35); fish.rotation.z = Math.cos(a * 2) * 1.1;
        pond.scale.setScalar(1 + Math.sin(t * 2) * .01);
        cloud.position.set(.3 + Math.sin(t * .4) * .2, 2.75, -1.1); puffMat.opacity = pour; cloud.visible = pour > 0;
        rainMat.opacity = pour * .85; rain.visible = pour > 0;
        if (pour) seed.forEach(([x, z, s], i) => { const y = 2.6 - ((s + t * 1.6) % 1) * 2.4; drops.set([x, y, z, x, y + .16, z], i * 6); });
        dropGeo.attributes.position.needsUpdate = true;
      }
    };
  }

  // ---------- 6: track ----------
  const TRACK = { x: 6 * GAP, z: -.45, rx: 1.65, rz: 1.35 };
  {
    const g = at(6);
    const ring = mesh(new THREE.RingGeometry(.62, 1.32, 64), '#a8683a', 0, .006, TRACK.z, g);
    ring.rotation.x = -Math.PI / 2; ring.scale.set(1.62, 1.35, 1); ring.castShadow = false;
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const b = box(.24, .06, .1, i % 2 ? CREAM : ORANGE, Math.cos(a) * .98, .03, TRACK.z + Math.sin(a) * .8, g); b.rotation.y = -a + Math.PI / 2; }
    [[-.25, -.55], [.3, -.3]].forEach(([x, z]) => { const k = new THREE.Group(); k.position.set(x, 0, z); box(.34, .04, .34, BLACK, 0, .02, 0, k); mesh(new THREE.ConeGeometry(.13, .46, 20), ORANGE, 0, .27, 0, k); tube(.075, .095, .1, CREAM, 0, .26, 0, k); g.add(k); });
    [[-2.25, -2.3], [2.25, -2.35], [1.7, -2.6]].forEach(([x, z]) => { for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(.24, .11, 10, 22), i === 1 ? CREAM : '#1d1719', x, .12 + i * .21, z, g); t.rotation.x = Math.PI / 2; } });
    const flag = drawing(64, 32, (c, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? CREAM : BLACK; c.fillRect(x * 8, y * 8, 8, 8); } });
    flag.redraw();
    [-1.05, 1.05].forEach(x => tube(.035, .035, 1.6, BLACK, x, .8, -2.5, g, 8));
    mesh(new THREE.PlaneGeometry(2.1, .5), new THREE.MeshLambertMaterial({ map: flag.texture, side: THREE.DoubleSide }), 0, 1.38, -2.5, g);
    things[6] = { act() { kart.hop = 3.4; } };
  }

  // ---------- 7: an empty space, and paper for an idea ----------
  let writePaper, paperCanvas;
  {
    const g = at(7);
    const paper = drawing(900, 660, (c, w, h, text = '') => {
      c.fillStyle = CREAM; c.fillRect(0, 0, w, h);
      c.fillStyle = text ? BLACK : '#94714a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const words = (text || 'Your idea here').toUpperCase().split(/\s+/);
      let size = 190, lines;
      for (;; size -= 8) {
        c.font = `900 ${size}px "Big Shoulders Display", Impact, sans-serif`; lines = [''];
        for (const x of words) { const s = (lines.at(-1) + ' ' + x).trim(); if (c.measureText(s).width > w - 100 && lines.at(-1)) lines.push(x); else lines[lines.length - 1] = s; }
        if (size <= 40 || (lines.length * size * .95 < h - 90 && lines.every(l => c.measureText(l).width < w - 80))) break;
      }
      lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * .95 + size * .04, w - 60));
    });
    const letter = () => { paper.redraw(document.getElementById('idea').value.trim()); glowPaint.forEach(p => p.redraw()); };
    letter();
    document.fonts.load('900 40px "Big Shoulders Display"').then(letter, () => {});   // again in the right font
    writePaper = paper.redraw;
    paperCanvas = paper.canvas;
    const board = new THREE.Group(); board.position.set(0, 0, -.9); board.rotation.x = -.22; g.add(board);
    box(3.15, 2.4, .07, '#8a5227', 0, 1.22, 0, board);
    mesh(new THREE.PlaneGeometry(2.86, 2.1), new THREE.MeshLambertMaterial({ map: paper.texture }), 0, 1.16, .04, board).castShadow = false;
    box(.7, .16, .12, '#2a2225', 0, 2.36, .04, board);
    const pencil = new THREE.Group(); pencil.position.set(.2, .06, 1.0); pencil.rotation.y = .3; g.add(pencil);
    tube(.055, .055, 1.4, ORANGE, 0, 0, 0, pencil, 6).rotation.z = Math.PI / 2;
    mesh(new THREE.ConeGeometry(.055, .2, 6).rotateZ(Math.PI / 2), LIGHT, -.8, 0, 0, pencil);
    things[7] = {};
  }

  // ---------- the kart ----------
  const kart = { o: new THREE.Group(), body: new THREE.Group(), wheels: [], front: [], x: -4.5, z: .9, dir: Math.PI / 2, v: 0, y: 0, hop: 0, goal: null, roll: 0, turn: 0 };
  scene.add(kart.o); kart.o.add(kart.body);
  const heads = new THREE.SpotLight('#ffe7b8', 0, 9, .5, .6, .4);
  heads.position.set(0, .55, .7); heads.target.position.set(0, 0, 4); kart.body.add(heads, heads.target);
  const eyes = new THREE.MeshBasicMaterial({ color: '#5a4b36' });
  [-.17, .17].forEach(x => mesh(new THREE.SphereGeometry(.055, 12, 8), eyes, x, .42, 1.12, kart.body).castShadow = false);
  kart.o.scale.setScalar(.55);
  // Each record is one color of the body or of one wheel. Points are in thousandths.
  fetch('models/crosskart.json').then(r => r.json()).then(parts => {
    const hubs = new Map();
    for (const { wheel, at, color, points, normals, triangles } of parts) {
      let parent = kart.body;
      if (wheel) {
        if (!hubs.has(at.join())) { const h = new THREE.Group(), s = new THREE.Group(); h.position.fromArray(at); h.add(s); kart.o.add(h); hubs.set(at.join(), s); kart.wheels.push(s); if (wheel === 'front') kart.front.push(h); }
        parent = hubs.get(at.join());
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(points.map(v => v / 1000), 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals.map(v => v / 50), 3));
      geo.setIndex(triangles);
      mesh(geo, new THREE.MeshLambertMaterial({ color }), 0, 0, 0, parent);
    }
  }).catch(e => console.warn('kart', e));

  function drive(dt, time, stop) {
    const X = stop * GAP;
    let gx, gz, free = stop === 0 || stop === 6;
    if (kart.goal) [gx, gz] = kart.goal;
    else if (free && !still) { // laps
      const c = stop === 6 ? TRACK : { x: 0, z: .1, rx: 1.45, rz: 1.1 };
      const a = Math.atan2((kart.z - c.z) / c.rz, (kart.x - c.x) / c.rx) + .75;
      gx = c.x + Math.cos(a) * c.rx; gz = c.z + Math.sin(a) * c.rz;
    } else { gx = X + (free ? 0 : -1.6); gz = free ? .9 : 1.55; }
    if (still) { kart.x = gx; kart.z = gz; kart.dir = Math.PI / 2; }
    if (Math.abs(gx - kart.x) > 11) kart.x = gx - Math.sign(gx - kart.x) * 9;   // jumped far down the page
    const dx = gx - kart.x, dz = gz - kart.z, far = Math.hypot(dx, dz), laps = free && !kart.goal;
    let err = Math.atan2(dx, dz) - kart.dir; err = Math.atan2(Math.sin(err), Math.cos(err));
    const want = far < .3 && !laps ? 0 : laps && far < 3 ? 2.7 : clamp(far * 2.6, .9, 11) * (Math.abs(err) > 1.2 ? .45 : 1);
    kart.v = lerp(kart.v, want, 1 - Math.exp(-dt * 5));
    kart.turn = lerp(kart.turn, clamp(err * 3.2, -3.6, 3.6) * clamp(kart.v / 1.2, 0, 1.6), 1 - Math.exp(-dt * 10));
    kart.dir += kart.turn * dt;
    kart.x += Math.sin(kart.dir) * kart.v * dt;
    kart.z = clamp(kart.z + Math.cos(kart.dir) * kart.v * dt, free || stop === 7 ? -2.4 : .95, FRONT - .42);
    kart.hop -= 9.8 * dt; kart.y += kart.hop * dt; if (kart.y < 0) { kart.y = 0; kart.hop = kart.hop < -1.5 ? -kart.hop * .3 : 0; }
    kart.o.position.set(kart.x, kart.y, kart.z);
    kart.o.rotation.y = kart.dir;
    kart.body.rotation.z = -kart.turn * .035; kart.body.rotation.x = -kart.hop * .05;
    kart.wheels.forEach(w => { w.rotation.x += kart.v * dt / .19; });
    kart.front.forEach(w => { w.rotation.y = clamp(kart.turn * .16, -.5, .5); });
  }

  // ---------- confetti, for finding every sign in the dark ----------
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
  bits.visible = false; bits.frustumCulled = false; scene.add(bits);
  const fall = Array.from({ length: 150 }, (_, i) => { bits.setColorAt(i, new THREE.Color([ORANGE, LIGHT, CREAM, '#2b95ff', '#d8ffb0'][i % 5])); return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: rand(0, 6) }; });
  let party = 9;
  const celebrate = () => { party = 0; kart.hop = 5; bits.visible = true; fall.forEach(b => Object.assign(b, { x: kart.x, y: .5, z: kart.z, vx: rand(-2.6, 2.6), vy: rand(2.5, 6.4), vz: rand(-1.8, 1) })); };
  const dummy = new THREE.Object3D();
  function confetti(dt) {
    if (party > 5) { bits.visible = false; return; }
    party += dt;
    fall.forEach((b, i) => {
      b.vy = Math.max(b.vy - 7 * dt, -1.3); b.vx *= 1 - dt; b.vz *= 1 - dt; b.r += dt * 6;
      b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(.02, b.y + b.vy * dt);
      dummy.position.set(b.x, b.y, b.z); if (b.y > .02) dummy.rotation.set(b.r, b.r * .7, i); else dummy.rotation.set(Math.PI / 2, 0, i);
      dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  }

  // ---------- size ----------
  const BAR = document.querySelector('.top').offsetHeight;
  const sideways = matchMedia('(orientation: landscape) and (max-height: 480px)');   // a phone on its side: words go on the right
  const apps = document.querySelector('.apps');
  let W = 0, H = 0, SW = 0, SH = 0, step = 1, edge = .62, dist = 10;
  const PITCH = .27, aim = new THREE.Vector3();
  function size(force) {
    const w = innerWidth, h = innerHeight;
    if (!force && w === W && Math.abs(h - H) < 130) return;    // the phone's address bar sliding away
    W = w; H = h; step = stops[0].offsetHeight;
    const side = sideways.matches, row = apps.offsetHeight;
    const tallest = Math.max(...stops.map(s => s.querySelector('.words').scrollHeight));
    edge = clamp((Math.min(h, step) - row - tallest - 12) / h, .3, .66);
    root.style.setProperty('--edge', Math.round(edge * h) + 'px');
    renderer.setSize(w, h, false);
    SW = side ? Math.round(w * .54) : w; SH = side ? h - BAR : edge * h - BAR;
    const aspect = SW / SH;
    camera.aspect = aspect;
    const tan = Math.tan(camera.fov * Math.PI / 360);
    dist = Math.max(4.75 / (2 * tan * aspect), 10.2);
    camera.setViewOffset(SW, SH, 0, -BAR, w, h);             // the table's front fills the rest
    camera.updateProjectionMatrix();
  }
  let ratio = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(ratio);

  // ---------- people ----------
  let on = still ? 1 : 0, wantOn = true, pointer = 0, tilt = 0, pulled = 0, here = -1;
  const button = document.querySelector('.cord');
  let audio;
  const click = () => { try { audio ||= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(); o.type = 'square'; o.frequency.value = 1700; g.gain.setValueAtTime(.05, audio.currentTime); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .035); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .04); } catch (e) {} };
  const flip = () => { wantOn = !wantOn; pulled = 1; swing.vx += .5; button.setAttribute('aria-pressed', wantOn); click(); hunt(); };
  // The cord can be pulled down with a finger, or just tapped.
  let grab = null, drag = 0, moved = false;
  button.addEventListener('pointerdown', e => { grab = e.clientY; moved = false; try { button.setPointerCapture(e.pointerId); } catch (x) {} });
  button.addEventListener('pointermove', e => { if (grab === null) return; drag = clamp(e.clientY - grab, 0, 80); if (Math.abs(e.clientY - grab) > 6) moved = true; });
  button.addEventListener('pointerup', () => { if (grab !== null && drag > 22) flip(); grab = null; drag = 0; setTimeout(() => { moved = false; }, 60); });
  button.addEventListener('pointercancel', () => { grab = null; drag = 0; moved = false; });
  button.addEventListener('click', () => { if (!moved) flip(); moved = false; });

  // Night hunt: one glow sign at each stop, seen only with the lamp off.
  const found = new Set(), tally = document.getElementById('hunt');
  let dark = 0;
  function hunt() { tally.textContent = wantOn ? '' : found.size === 8 ? 'All 8 found!' : `Signs: ${found.size} of 8`; }
  function look(dt, stop) {
    dark = wantOn || on > .1 || Math.abs(scrollY / step - stop) > .12 ? 0 : dark + dt;
    if (dark < .45 || found.has(stop) || scrollY > step * 7.3) return;
    found.add(stop); hunt();
    if (found.size === 8 && !still) celebrate();
  }
  const act = i => things[i]?.act?.();
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(stops.indexOf(b.closest('.stop')))));
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pointer = clamp(e.clientX / SW * 2 - 1, -1, 1); });
  // Turning the phone rocks the lamp, but however the phone is held, the lamp soon hangs straight again.
  let held = null, rest = 0;
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;
    if (held === null || Math.abs(e.gamma - held) > 60) rest += e.gamma - (held ?? 0);   // first reading, or the sensor flipping over
    held = e.gamma;
  });
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  document.querySelector('.stage').addEventListener('click', e => {
    if (e.target.closest('a, button, input, label') || e.clientY > BAR + SH || e.clientX > SW) return;
    ray.setFromCamera({ x: e.clientX / SW * 2 - 1, y: 1 - (e.clientY - BAR) / SH * 2 }, plain());
    const free = here === 0 || here === 6 || here === 7;
    if (!ray.ray.intersectPlane(ground, hit)) act(here);
    else if (hit.z > .95 || (free && hit.z > -2.6)) kart.goal = [hit.x, Math.min(hit.z, FRONT - .45)];
    else act(here);
  });
  const bare = new THREE.PerspectiveCamera();
  const plain = () => { bare.copy(camera, false); bare.clearViewOffset(); bare.updateMatrixWorld(); return bare; };
  // Keyboard: bring the stop with the focused control into view.
  stops.forEach(s => s.addEventListener('focusin', () => { if (!s.classList.contains('here')) s.scrollIntoView(); }));
  const idea = document.getElementById('idea'), note = document.getElementById('copied');
  idea.addEventListener('input', () => writePaper(idea.value.trim()));
  // First tap copies the idea, second tap opens Instagram, so the note can be read.
  const send = document.getElementById('send'), ask = send.textContent;
  let copied = '';
  idea.addEventListener('input', () => { send.textContent = ask; note.textContent = ''; copied = ''; });
  send.addEventListener('click', e => {
    const text = idea.value.trim();
    if (!text || text === copied || !navigator.clipboard) return;
    e.preventDefault();
    navigator.clipboard.writeText(text).then(() => { note.textContent = 'Copied. Now paste it in a message to me.'; send.textContent = 'Open Instagram'; }, () => { note.textContent = 'Now type it in a message to me.'; send.textContent = 'Open Instagram'; });
    copied = text;
  });
  document.getElementById('picture').addEventListener('click', async () => {
    if (!idea.value.trim()) { note.textContent = 'Write your idea first.'; idea.focus(); return; }
    const file = new File([await poster(paperCanvas)], 'my-app-idea.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    // Many in-app browsers block downloads, so show the picture to press and hold.
    const shot = document.getElementById('shot'), img = shot.querySelector('img');
    URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(file); shot.showModal();
  });

  // ---------- one swipe, one stop ----------
  // Scroll-snap in desk.css covers the keyboard and the scroll bar, but it can still
  // skip a stop on a hard flick, so fingers and wheels are counted here.
  let target = 0, lastGo = -9999, settle;
  const arrive = () => { clearTimeout(settle); root.classList.remove('moving'); };
  const go = to => {
    target = clamp(to, 0, 8); lastGo = performance.now();
    root.classList.add('moving');                 // no snapping while on the way
    scrollTo({ top: target * step, behavior: still ? 'instant' : 'smooth' });
    clearTimeout(settle); settle = setTimeout(function check() {
      if (Math.abs(scrollY - target * step) > 2 && performance.now() - lastGo < 1500) settle = setTimeout(check, 100); else arrive();
    }, 350);
  };
  const base = () => root.classList.contains('moving') ? target : Math.round(scrollY / step);

  // Fingers: the desk follows, up to one stop away, then goes on or springs back.
  let swipe = null;
  addEventListener('touchstart', e => {
    swipe = null;
    if (e.touches.length > 1 || e.target.closest('.cord, dialog') || scrollY > step * 8 + 2) return;
    const t = e.touches[0];
    swipe = { x: t.clientX, y: t.clientY, top: scrollY, from: base(), move: 0, on: false };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!swipe) return;
    const t = e.touches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
    if (!swipe.on) {
      if (Math.hypot(dx, dy) < 4) return;
      if (e.touches.length > 1 || Math.abs(dx) > Math.abs(dy) || (swipe.from === 8 && dy < 0)) { swipe = null; return; }
      swipe.on = true; clearTimeout(settle); root.classList.add('moving');
    }
    if (e.cancelable) e.preventDefault();
    swipe.move = -dy;
    if (!still) scrollTo({ top: clamp(swipe.top - dy, Math.max(0, swipe.from - 1) * step, Math.min(8, swipe.from + 1) * step), behavior: 'instant' });
  }, { passive: false });
  const lift = () => {
    if (swipe?.on) go(swipe.from + (Math.abs(swipe.move) > 24 ? Math.sign(swipe.move) : 0));
    swipe = null;
  };
  addEventListener('touchend', lift); addEventListener('touchcancel', lift);

  // A wheel or trackpad sends a long stream of small moves, so count each stream as one swipe.
  let sum = 0, used = false, lastWheel = 0, lastSize = 0;
  addEventListener('wheel', e => {
    const y = scrollY / step, now = performance.now();
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.querySelector('dialog[open]')) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1), size = Math.abs(d);
    if (!d || y > 8.02 || (y > 7.98 && d > 0 && now - lastGo > 700)) return;    // reading the part below the desk
    e.preventDefault();
    const settled = now - lastGo > 600;
    if (now - lastWheel > 140 || (settled && (size > lastSize * 1.6 + 4 || (size >= 100 && now - lastGo > 900)))) { sum = 0; used = false; }
    lastWheel = now; lastSize = size; sum += d;
    if (used || !settled || Math.abs(sum) < 12) return;
    used = true;
    go(base() + Math.sign(sum));
  }, { passive: false });

  // ---------- every frame ----------
  const swing = { x: 0, z: 0, vx: 0, vz: 0 };
  let lampX = 0, lampV = 0, camX = 0, last = 0, time = 0, slow = 0, count = 0, born = 0;
  const v = new THREE.Vector3();
  function frame(dt) {
    time += dt; born += dt;
    const y = scrollY / step, n = Math.floor(y), f = clamp(y - n, 0, 1);
    const place = clamp(n + ease(f), 0, 7), stop = Math.round(place);
    if (stop !== here) { here = stop; kart.goal = null; stops.forEach((s, i) => s.classList.toggle('here', i === stop)); apps.querySelectorAll('a').forEach((a, i) => { if (i + 1 === stop) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
    root.classList.toggle('past', y > 7.25);

    // lamp: a spring along the table, and a pendulum hanging from it
    const goal = place * GAP + (still ? 0 : pointer * .9);
    if (still) lampX = camX = place * GAP;
    const a = clamp((goal - lampX) * 60 - lampV * 14, -160, 160);
    if (!still) {
      if (Math.abs(goal - lampX) > 14) lampX = goal - Math.sign(goal - lampX) * 7;
      lampV += a * dt; lampX += lampV * dt;
      if (held !== null) { rest += (held - rest) * Math.min(1, dt * 1.6); tilt = clamp((held - rest) / 45, -.6, .6); }
      swing.vx += (-swing.x * 16 - swing.vx * 1.5 - a * .055 + tilt * 4) * dt; swing.x = clamp(swing.x + swing.vx * dt, -.42, .42);
      swing.vz += (-swing.z * 14 - swing.vz * 1.5) * dt; swing.z += swing.vz * dt;
      camX = lerp(camX, place * GAP, 1 - Math.exp(-dt * 7));
      if (Math.abs(place * GAP - camX) > 14) camX = place * GAP - Math.sign(place * GAP - camX) * 5;
    }
    hang.position.x = lampX;
    lamp.rotation.set(swing.z, 0, swing.x);
    pulled = Math.max(0, pulled - dt * 4); cord.scale.y = 1 + Math.sin(pulled * Math.PI) * .35 + drag / SH * dist * .8; bead.scale.y = 1 / cord.scale.y;

    // the light comes on with a flicker
    let to = wantOn ? 1 : 0;
    if (!still && born < 1.25) to = born < .35 ? 0 : born < .43 ? .8 : born < .62 ? 0 : born < .7 ? .9 : born < .95 ? .1 : 1;
    on = still ? to : lerp(on, to, 1 - Math.exp(-dt * 26));
    spot.intensity = on * 2.35; glow.intensity = on * 1.9; halo.material.opacity = on; halo.position.x = lampX + swing.x * 5;
    air.intensity = lerp(.34, .62, on);
    air.color.set(on > .5 ? '#ffe9d2' : '#7f93d8');
    beamMat.opacity = on; beam.visible = on > .02;
    lit[1].color.set(CREAM).multiplyScalar(lerp(.2, 1, on)); lit[0].color.set(LIGHT).multiplyScalar(lerp(.12, 1, on));
    heads.intensity = (1 - on) * 9; eyes.color.set(on > .5 ? '#5a4b36' : '#fff3c9');
    glowPaint.forEach(({ m, o }) => { m.opacity = (1 - on) * (still ? .9 : .82 + Math.sin(time * 1.3) * .1); o.visible = on < .98; });
    shade.material.emissiveIntensity = lerp(.2, .7, on);

    things.forEach((t, i) => t.tick?.(dt, time, Math.abs(i - place) < 1.05, on, swing.x));
    drive(dt, time, stop); confetti(dt); look(dt, stop);

    aim.set(camX + (still ? 0 : pointer * .25), dist > 10.3 ? 1.75 + (dist - 10.2) * .16 : 1.78, 0);
    camera.position.set(aim.x, aim.y + Math.sin(PITCH) * dist, Math.cos(PITCH) * dist);
    camera.lookAt(camX, aim.y, 0);
    renderer.render(scene, camera);

    bead.getWorldPosition(v).project(plain());
    button.style.transform = `translate(${(v.x + 1) / 2 * SW}px, ${BAR + (1 - v.y) / 2 * SH}px)`;
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const real = (now - last) / 1000; last = now;
    if (document.hidden || scrollY > step * 8.1) return;
    frame(Math.min(real, .034));
    // Slow phone: draw fewer pixels, then drop the shadows.
    if (real < .5 && ++count > 30) { slow = lerp(slow, real, .05); if (slow > .036 && count > 90) { count = 31; slow = .02; if (ratio > 1) { ratio = Math.max(1, ratio - .35); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); } else if (spot.castShadow) spot.castShadow = false; } }
  }

  addEventListener('resize', () => size());
  size(true);
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('live', 'ready'));
  root.classList.add('ready');
  if (/[?&]frames/.test(location.search)) window.desk = { frame, things, kart, poster: () => poster(paperCanvas) };  // used by the checks: steps the clock by hand
  else requestAnimationFrame(t => { last = t; loop(t); });
}

// The visitor's paper under the lamp, as a tall picture for a story.
function poster(paper) {
  const c = document.createElement('canvas'), w = c.width = 1080, h = c.height = 1920, g = c.getContext('2d');
  g.fillStyle = ORANGE; g.fillRect(0, 0, w, h);
  g.fillStyle = LIGHT; g.beginPath(); g.moveTo(340, 560); g.lineTo(740, 560); g.lineTo(1240, 1500); g.lineTo(-160, 1500); g.fill();
  g.fillStyle = CREAM; g.beginPath(); g.arc(540, 560, 72, 0, Math.PI); g.fill();
  g.fillStyle = BLACK; g.fillRect(535, 0, 10, 380); g.beginPath(); g.arc(540, 560, 200, Math.PI, 0); g.fill();
  g.fillRect(0, 1500, w, 420);
  g.fillStyle = '#8a5227'; g.fillRect(90, 780, 900, 690);
  g.drawImage(paper, 125, 815, 830, 609);
  g.textAlign = 'center'; g.fillStyle = LIGHT; g.font = '900 104px "Big Shoulders Display", Impact, sans-serif';
  g.fillText('SOMEONE SHOULD BUILD THIS', w / 2, 1650, 960);
  g.fillStyle = CREAM; g.font = '700 46px "Instrument Sans", sans-serif'; g.fillText('@desklampstudio', w / 2, 1745);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
