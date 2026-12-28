// index.html?demo : shows everything with made-up hands, no camera needed. With ?demo&still it waits for play('gun', 2) and so on.
import { W, H } from './pencil.js';
import { makeHand } from './testhand.js';
import { CARDS } from './game.js';
const n = p => p.map(([x, y, v]) => (v === undefined ? [x / W, y / H] : [x / W, y / H, v]));
const hand = (name, o) => {
  const h = makeHand(name, { x: 500, y: 520, size: 120, ...o });
  return { p: n(h.p), w: h.w };
};
export const fakeFace = (s = {}, x = 640, y = 330, w = 240) => ({
  p: Object.fromEntries(
    Object.entries({
      earL: [-0.5, 0],
      earR: [0.5, 0],
      top: [0, -0.62],
      chin: [0, 0.72],
      eyeL: [-0.21, -0.05],
      eyeR: [0.21, -0.05],
      nose: [0, 0.16],
      lip: [0, 0.34],
      mouth: [0, 0.4],
    }).map(([k, q]) => [k, [(x + q[0] * w) / W, (y + q[1] * w) / H]]),
  ),
  s: { smile: 0, open: 0, shutL: 0, shutR: 0, up: 0, frown: 0, pucker: 0, ...s },
});
const bodyOf = (e, h) => {
  const b = Array.from({ length: 33 }, () => [640, 200, 0.1]);
  Object.assign(b, {
    0: [640, 210, 1],
    2: [625, 198, 1],
    5: [655, 198, 1],
    7: [600, 205, 1],
    8: [680, 205, 1],
    9: [628, 232, 1],
    10: [652, 232, 1],
    11: [560, 310, 1],
    12: [720, 310, 1],
    13: [640 - e[0], e[1], 1],
    14: [640 + e[0], e[1], 1],
    15: [640 - h[0], h[1], 1],
    16: [640 + h[0], h[1], 1],
    23: [590, 560, 1],
    24: [690, 560, 1],
    25: [580, 700, 1],
    26: [700, 700, 1],
  });
  return { mode: 'body', body: n(b) };
};
const S = (...hands) => ({ mode: 'signs', hands }),
  wave = t => Math.sin(t * 5) * 90;
const playing = (t, game) => {
  // starts the game, then copies every card after a second
  const G = (...hands) => ({ mode: 'game', hands });
  if (!game || t < 1.2) return G(hand('magic', { x: 400 }));
  if (game.state !== 'play' || game.st.t - game.shown < 1) return G();
  const [pose, o] = CARDS[game.card];
  return G(hand(pose, { ...o, x: 480, y: 460 }));
};
const shapes = {
  sun: [0, i => [Math.cos(i * 6.28), Math.sin(i * 6.28)]],
  heart: [
    0,
    i => {
      const a = i * 6.283;
      return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
    },
  ],
  house: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ],
  tree: [
    [0, -1],
    [1, 0.8],
    [-1, 0.8],
    [0, -1],
  ],
  star: [0, 1, 2, 3, 4, 5].map(i => [Math.sin(i * 2.5133), -Math.cos(i * 2.5133)]),
  bolt: [
    [0.3, -1],
    [-0.4, 0.1],
    [0.35, -0.05],
    [-0.3, 1],
  ],
  sea: [0, i => [i * 2 - 1, Math.sin(i * 18.8) * 0.2]],
  snail: [0, i => [Math.cos(i * 17) * i, Math.sin(i * 17) * i]],
  scribble: [
    [-1, -0.3],
    [1, 0.3],
    [-0.6, 0.6],
    [0.4, -0.7],
  ],
};
/** The place on a shape after part k (0 to 1) of it, about -1 to 1 in size. */
const pointOn = (name, k) => {
  const d = shapes[name];
  if (typeof d[1] === 'function') return d[1](k);
  const i = Math.min(d.length - 2, Math.floor(k * (d.length - 1))),
    f = k * (d.length - 1) - i;
  return [0, 1].map(j => d[i][j] + (d[i + 1][j] - d[i][j]) * f);
};
/** A hand that draws a shape between two moments, and is open before and after. */
const drawing = (t, name, x, y, s, from, to, mirror) => {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from))),
    q = pointOn(name, k),
    spot = [x + q[0] * s, y + q[1] * s];
  const pose = t > from - 0.3 && t < to + 0.1 ? 'pinch' : 'magic',
    h = makeHand(pose, { x: 0, y: 0, size: 90, mirror });
  const tip = pose === 'pinch' ? [(h.p[4][0] + h.p[8][0]) / 2, (h.p[4][1] + h.p[8][1]) / 2] : [0, -90];
  return { p: n(h.p.map(([a, b]) => [a - tip[0] + spot[0], b - tip[1] + spot[1]])), w: h.w };
};
export const SCENES = {
  game: (t, world) => playing(t, world?.game),
  gamewait: () => ({ mode: 'game', hands: [] }),
  draw: t => ({
    mode: 'draw',
    hands: [drawing(t, 'sun', 330, 250, 120, 0.6, 3), drawing(t, 'house', 900, 330, 120, 0.9, 3.6, true)],
  }),
  gun: t => S(hand(t > 1.3 && t < 1.6 ? 'point' : 'gun', { turn: 80, x: 330 })),
  gunface: t => ({
    ...S(hand(t > 1.3 && t < 1.6 ? 'point' : 'gun', { turn: 92, x: 200, y: 330 })),
    face: fakeFace({}, 1000, 300),
  }),
  phone: () => S(hand('phone', { turn: -70, x: 760 })),
  phoneface: () => ({
    ...S(hand('phone', { turn: 20, x: 365, y: 400, mirror: true, size: 100 })),
    face: fakeFace({}, 330, 330),
  }),
  rock: t => S(hand('rock', { x: 600 + wave(t * 2) })),
  web: () => S(hand('web', { turn: 45, x: 350 })),
  peace: () => S(hand('peace', { y: 620, x: 640 })),
  lucky: () => S(hand('lucky', { y: 620, x: 640 })),
  ok: () => S(hand('ok')),
  pinch: () => S(hand('pinch', { y: 650 })),
  yes: () => S(hand('thumb', { turn: 40 })),
  no: () => S(hand('thumb', { turn: 220, y: 400 })),
  car: () => S(hand('thumb', { turn: 130, y: 300 })),
  sword: t => S(hand('sword', { x: 420 + wave(t), y: 480, turn: 90 + wave(t) / 2 })),
  swords: t =>
    S(
      hand('sword', { x: 420, y: 480, turn: 125 + wave(t) / 3 }),
      hand('sword', { x: 820, y: 480, turn: -125 - wave(t) / 3, mirror: true }),
    ),
  magic: () => S(hand('magic', { x: 640, y: 480 })),
  candles: () => S(hand('candles', { y: 600 })),
  blow: t => ({ ...S(hand('candles', { y: 600, x: 350 })), face: fakeFace({ pucker: t > 1.8 ? 0.8 : 0 }, 900) }),
  wand: t => S(hand('point', { turn: 85, x: 330, y: 400 + wave(t) })),
  ball: () => S(hand('point', { y: 620 })),
  tea: () => S(hand('tea')),
  ufo: () => S(hand('ufo', { y: 660, x: 640 })),
  rude: () => S(hand('rude')),
  heart: () => {
    const a = hand('gun', { x: 560 }),
      b = hand('gun', { x: 720, mirror: true });
    a.p[8] = [635 / W, 300 / H];
    b.p[8] = [645 / W, 300 / H];
    a.p[4] = [632 / W, 420 / H];
    b.p[4] = [648 / W, 420 / H];
    return S(a, b);
  },
  energy: t =>
    t < 2.2 ? S(hand('magic', { x: 420, size: 110 }), hand('magic', { x: 830, size: 110, mirror: true })) : S(),
  photo: () => S(hand('gun', { x: 400, y: 560, turn: 45 }), hand('gun', { x: 860, y: 170, turn: 225 })),
  binoculars: () => ({
    ...S(hand('ok', { x: 645, y: 445 }), hand('ok', { x: 635, y: 445, mirror: true })),
    face: fakeFace({}, 640, 330, 300),
  }),
  shh: () => ({ ...S(hand('point', { x: 675, y: 640 })), face: fakeFace() }),
  objects: () => ({
    mode: 'objects',
    objects: [
      { name: 'cup', box: [0.1, 0.45, 0.13, 0.25] },
      { name: 'laptop', box: [0.4, 0.4, 0.28, 0.35] },
      { name: 'person', box: [0.76, 0.2, 0.2, 0.75] },
    ],
  }),
  bones: t => bodyOf([170, 430], [190 + wave(t) / 3, 540]),
  party: () => bodyOf([170, 190], [190, 60]),
  wings: t => bodyOf([200, 315], [340, 310 + wave(t) / 2]),
  flex: () => bodyOf([230, 320], [220, 170]),
  cape: () => bodyOf([190, 440], [70, 560]),
  hat: () => ({ mode: 'face', face: fakeFace() }),
  smile: () => ({ mode: 'face', face: fakeFace({ smile: 0.8 }) }),
  fire: () => ({ mode: 'face', face: fakeFace({ open: 0.7 }) }),
  kiss: () => ({ mode: 'face', face: fakeFace({ pucker: 0.8 }) }),
  wow: () => ({ mode: 'face', face: fakeFace({ up: 0.8 }) }),
  sleep: () => ({ mode: 'face', face: fakeFace({ shutL: 0.8, shutR: 0.8 }) }),
  wink: t => ({ mode: 'face', face: fakeFace({ shutL: t > 2 ? 0.8 : 0 }) }),
  angry: () => ({ mode: 'face', face: fakeFace({ frown: 0.8 }) }),
};
// ---------- the pretend camera ----------
const camera = document.createElement('canvas');
camera.width = 960;
camera.height = 540;
const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];
/** Paints a simple person in the same pose as the made-up points, so you can see what makes each drawing appear. */
function paintCamera(d) {
  const g = camera.getContext('2d'),
    at = p => [p[0] * camera.width, p[1] * camera.height];
  const way = (pts, close) => {
    g.beginPath();
    pts.forEach(p => g.lineTo(...p));
    if (close) g.closePath();
  };
  const limb = (pts, width, colour) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    way(pts);
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#9fb3b8';
  g.fillRect(0, 0, 960, 540);
  if (d.mode === 'objects') {
    for (const [
      i,
      {
        box: [x, y, w, h],
      },
    ] of d.objects.entries()) {
      g.fillStyle = ['#b9674d', '#5d6f86', '#5f8a6b'][i % 3];
      g.beginPath();
      g.roundRect(x * 960, y * 540, w * 960, h * 540, 18);
      g.fill();
    }
    return;
  }
  if (d.body) {
    const b = d.body.map(at),
      shirt = '#5f8a6b',
      w = Math.abs(b[11][0] - b[12][0]);
    for (const leg of [
      [23, 25],
      [24, 26],
    ])
      limb(
        leg.map(i => b[i]),
        w * 0.4,
        '#4c5a6e',
      );
    limb([b[11], b[12], b[24], b[23], b[11]], w * 0.3, shirt);
    g.fillStyle = shirt;
    g.fill();
    for (const arm of [
      [11, 13, 15],
      [12, 14, 16],
    ])
      limb(
        arm.map(i => b[i]),
        w * 0.24,
        '#d8b08c',
      );
    g.fillStyle = '#d8b08c';
    g.beginPath();
    g.ellipse(b[0][0], b[0][1], w * 0.33, w * 0.42, 0, 0, 7);
    g.fill();
    return;
  }
  const f = d.face && Object.fromEntries(Object.entries(d.face.p).map(([k, p]) => [k, at(p)]));
  const [x, y, w] = f ? [(f.earL[0] + f.earR[0]) / 2, f.earL[1], f.earR[0] - f.earL[0]] : [480, 230, 150];
  g.fillStyle = f ? '#5f8a6b' : '#94a8ad';
  g.beginPath();
  g.ellipse(x, y + w * 2, w * 1.25, w * 1.1, 0, 0, 7);
  g.fill();
  g.fillStyle = f ? '#d8b08c' : '#94a8ad';
  g.beginPath();
  g.ellipse(x, y + w * 0.05, w * 0.5, w * 0.68, 0, 0, 7);
  g.fill();
  for (const { p } of d.hands ?? []) {
    const q = p.map(at),
      s = Math.hypot(q[9][0] - q[0][0], q[9][1] - q[0][1]);
    for (const [grow, colour] of [
      [4, '#a87c5a'],
      [0, '#e3bd9b'],
    ]) {
      limb(
        [0, 1, 5, 9, 13, 17, 0].map(i => q[i]),
        s * 0.24 + grow,
        colour,
      );
      g.fillStyle = colour;
      g.fill();
      for (const ids of FINGERS)
        limb(
          ids.map(i => q[i]),
          s * 0.2 + grow,
          colour,
        );
    }
  }
}

let clock = 0;
function frame(world, name, t) {
  const d = SCENES[name](t, world);
  paintCamera(d);
  world.onFrame(d);
}
function begin(world, name) {
  const first = SCENES[name](0);
  world.setMode(first.mode === 'signs' ? 'face' : 'signs');
  world.setMode(first.mode);
  world.st.bits = [];
  world.st.photos = [];
  world.air.lines = [];
  world.doodles.old = [];
  world.setMessage('');
}
/** Plays a scene at once and leaves the last picture on the canvas. */
export function play(world, name, seconds) {
  begin(world, name);
  const real = performance.now;
  try {
    performance.now = () => clock * 1000;
    for (let i = 0, t = 0; t < seconds; i++) {
      t += 1 / 60;
      clock += 1 / 60;
      if (i % 3 === 0) frame(world, name, t);
      world.step(clock);
    }
  } finally {
    performance.now = real;
  }
}
/** Shows every scene, one after the other, until somebody presses a button of a mode. */
function show(world) {
  const names = Object.keys(SCENES).filter(n => n !== 'gamewait' && n !== 'rude');
  let i = -1,
    since = -99,
    only = null,
    last = 0;
  const loop = ms => {
    if (!window.showing) return;
    const now = ms / 1000;
    if (now - since > ({ game: 14, draw: 8 }[names[i]] ?? 3.5)) {
      do i = (i + 1) % names.length;
      while (only && SCENES[names[i]](0).mode !== only);
      since = now;
      begin(world, names[i]);
    }
    if (now - last > 0.05) {
      last = now;
      frame(world, names[i], now - since);
    }
    world.step(now);
    requestAnimationFrame(loop);
  };
  document.querySelectorAll('[data-mode]').forEach(
    b =>
      (b.onclick = () => {
        only = b.dataset.mode;
        since = -99;
      }),
  );
  window.showing = true;
  requestAnimationFrame(loop);
}
export function run(world) {
  world.setVideo(camera);
  paintCamera({ mode: 'signs' });
  window.world = world;
  window.SCENES = Object.keys(SCENES);
  window.play = (name, s) => {
    window.showing = false;
    play(world, name, s);
  };
  window.runFor = s => {
    for (let t = 0; t < s; t += 1 / 60) {
      clock += 1 / 60;
      world.step(clock);
    }
  };
  /** A page with many scenes, for checking them at a glance. sheet(['gun:2', 'phone']) */
  window.sheet = (names, s = 2, cols = 3) => {
    document.querySelector('#sheet')?.remove();
    const c = document.querySelector('canvas'),
      o = document.createElement('canvas'),
      w = 640,
      h = 360,
      bad = [];
    o.width = w * cols;
    o.height = h * Math.ceil(names.length / cols);
    const g = o.getContext('2d');
    g.fillStyle = '#191919';
    g.fillRect(0, 0, o.width, o.height);
    names.forEach((x, i) => {
      const [n, sec] = x.split(':');
      try {
        window.play(n, +(sec ?? s));
      } catch (e) {
        bad.push(n + ': ' + e.stack.slice(0, 120));
      }
      g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    });
    o.id = 'sheet';
    document.body.append(o);
    o.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#111';
    return bad;
  };
  if (!new URLSearchParams(location.search).has('still')) show(world);
}
