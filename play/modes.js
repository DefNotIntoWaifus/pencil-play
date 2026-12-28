// The other modes: drawing in the air, objects that wake up, body and face.
import {
  W,
  H,
  rng,
  between,
  pick,
  clamp,
  line,
  path,
  poly,
  curve,
  oval,
  star,
  heart,
  bolt,
  sketch,
  letters,
  bubble,
} from './pencil.js';
import { dist, handSize } from './signs.js';
import { small, smoke, cloud, flame, every, mid, aim, newSeed } from './doodles.js';
const PI = Math.PI,
  F = { fill: '' };

// ---------- which shape was drawn? ----------
const N = 40;
function resample(p) {
  const L = p.reduce((s, q, i) => (i ? s + dist(q, p[i - 1]) : 0), 0),
    step = L / (N - 1),
    out = [p[0]];
  let need = step;
  for (let i = 1; i < p.length; i++) {
    let a = p[i - 1],
      d = dist(a, p[i]);
    while (d >= need && out.length < N) {
      a = mid(a, p[i], need / d);
      out.push(a);
      d -= need;
      need = step;
    }
    need -= d;
  }
  while (out.length < N) out.push(p[p.length - 1]);
  return out;
}
function normal(p) {
  const q = resample(p),
    c = [0, 1].map(i => q.reduce((s, v) => s + v[i], 0) / N),
    w = Math.max(...q.map(v => Math.abs(v[0] - c[0]))),
    h = Math.max(...q.map(v => Math.abs(v[1] - c[1]))),
    s = Math.max(w, h) || 1;
  return q.map(v => [(v[0] - c[0]) / s, (v[1] - c[1]) / s]);
}
const spin = (n, g) =>
  Array.from({ length: 60 }, (_, i) => {
    const k = i / 59,
      a = 2 * PI * n * k;
    return [Math.cos(a) * k * g, Math.sin(a) * k];
  });
const five = Array.from({ length: 6 }, (_, i) => {
  const a = -PI / 2 + (i * 4 * PI) / 5;
  return [Math.cos(a), Math.sin(a)];
});
const SHAPES = [
  ['sun', true, oval(0, 0, 1).p],
  [
    'house',
    true,
    poly([
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]).p,
  ],
  [
    'house',
    true,
    poly([
      [-1, -0.6],
      [1, -0.6],
      [1, 0.6],
      [-1, 0.6],
    ]).p,
  ],
  [
    'tree',
    true,
    poly([
      [0, -1],
      [1, 0.8],
      [-1, 0.8],
    ]).p,
  ],
  ['heart', true, heart(0, 0, 1).p],
  ['star', true, five],
  ['star', true, star(0, 0, 1).p],
  [
    'bolt',
    false,
    [
      [0.3, -1],
      [-0.4, 0.1],
      [0.35, -0.05],
      [-0.3, 1],
    ],
  ],
  [
    'bolt',
    false,
    [
      [-0.3, -1],
      [0.4, 0.1],
      [-0.35, -0.05],
      [0.3, 1],
    ],
  ],
  ['sea', false, Array.from({ length: 50 }, (_, i) => [i / 25 - 1, Math.sin((i / 49) * 6 * PI) * 0.2])],
  ['sea', false, Array.from({ length: 50 }, (_, i) => [i / 25 - 1, Math.sin((i / 49) * 4 * PI) * 0.25])],
  ['sea', false, Array.from({ length: 50 }, (_, i) => [i / 25 - 1, -Math.sin((i / 49) * 5 * PI) * 0.22])],
].map(([name, closed, p]) => ({ name, closed, p: normal(p) }));
export function nameShape(p) {
  if (p.length < 8) return null;
  const q = normal(p),
    L = p.reduce((s, v, i) => (i ? s + dist(v, p[i - 1]) : 0), 0),
    size = Math.max(...[0, 1].map(i => Math.max(...p.map(v => v[i])) - Math.min(...p.map(v => v[i]))));
  if (size < 50) return null;
  const isClosed = dist(p[0], p[p.length - 1]) < 0.3 * size && L > 2 * size;
  const mean = [0, 1].map(i => q.reduce((a, v) => a + v[i], 0) / N),
    inner = dist(q[0], mean) < dist(q[N - 1], mean) ? q[0] : q[N - 1];
  let turns = 0;
  for (let i = 1; i < N; i++) {
    if (dist(q[i], inner) < 0.12 || dist(q[i - 1], inner) < 0.12) continue;
    const d = aim(inner, q[i]) - aim(inner, q[i - 1]);
    turns += Math.atan2(Math.sin(d), Math.cos(d)) / (2 * PI);
  }
  if (!isClosed && Math.abs(turns) > 1.5) return 'snail';
  if (!isClosed && L < 1.3 * dist(p[0], p[p.length - 1])) return null; // just a line, straight or a little bent
  let best = null,
    score = 0.27;
  for (const s of SHAPES) {
    if (s.closed !== isClosed) continue;
    for (const dir of [q, [...q].reverse()])
      for (let shift = 0; shift < (s.closed ? N : 1); shift++) {
        let e = 0;
        for (let i = 0; i < N && e / N < score; i++) {
          const a = dir[(i + shift) % N],
            b = s.p[i];
          e += Math.hypot(a[0] - b[0], a[1] - b[1]);
        }
        if (e / N < score) {
          score = e / N;
          best = s.name;
        }
      }
  }
  return best;
}

// ---------- drawings that come alive ----------
const face = (x, y, s, t, happy = 1) => {
  const blink = t % 3.1 < 0.13;
  return [
    ...[-1, 1].map(d =>
      blink
        ? line(x + d * 0.3 * s - 0.1 * s, y - 0.15 * s, x + d * 0.3 * s + 0.1 * s, y - 0.15 * s)
        : oval(x + d * 0.3 * s, y - 0.15 * s, 0.07 * s, 0.12 * s, { hatch: 2 }),
    ),
    curve([
      [x - 0.35 * s, y + 0.15 * s],
      [x, y + (0.15 + 0.28 * happy) * s],
      [x + 0.35 * s, y + 0.15 * s],
    ]),
  ];
};
const ALIVE = {
  sun: (st, d, o) => {
    const t = st.t,
      r = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6 + t * 0.4,
        k = i % 2 ? 1.55 : 1.75;
      r.push(
        line(
          Math.cos(a) * 1.18,
          Math.sin(a) * 1.18,
          Math.cos(a) * (k + 0.08 * Math.sin(t * 5 + i)),
          Math.sin(a) * (k + 0.08 * Math.sin(t * 5 + i)),
        ),
      );
    }
    return [oval(0, 0, 1, 1, F), ...face(0, 0, 1, t), ...r];
  },
  heart: (st, d) => {
    if (every(st, d, 'h', 0.45))
      st.add({
        x: d.x,
        y: d.y - d.s * 0.5,
        vy: -150,
        sway: 60,
        s: 15,
        life: 1.4,
        strokes: small.heart(),
      });
    const b = 1 + 0.1 * Math.max(0, Math.sin(st.t * 7));
    return [heart(0, 0, b, { fill: '', hatch: 12 }), ...face(0, -0.1, 0.9, st.t)];
  },
  house: (st, d) => {
    if (every(st, d, 's', 0.4)) smoke(st, d.x + d.s * 0.55, d.y - d.s * 1.75, 14);
    return [
      poly(
        [
          [0.4, -0.9],
          [0.4, -1.65],
          [0.7, -1.65],
          [0.7, -0.9],
        ],
        F,
      ),
      poly(
        [
          [-1, -0.8],
          [1, -0.8],
          [1, 1],
          [-1, 1],
        ],
        F,
      ),
      poly(
        [
          [-1.25, -0.8],
          [0, -1.7],
          [1.25, -0.8],
        ],
        { fill: '', hatch: 12 },
      ),
      poly(
        [
          [-0.2, 1],
          [-0.2, 0.25],
          [0.25, 0.25],
          [0.25, 1],
        ],
        { hatch: 8 },
      ),
      oval(0.15, 0.65, 0.04),
      ...[-0.6, 0.62].flatMap(x => [
        poly(
          [
            [x - 0.2, -0.35],
            [x + 0.2, -0.35],
            [x + 0.2, 0.02],
            [x - 0.2, 0.02],
          ],
          Math.sin(st.t * 0.8 + x) > 0 ? { hatch: 6 } : F,
        ),
        line(x, -0.35, x, 0.02),
      ]),
    ];
  },
  tree: st => {
    const w = Math.sin(st.t * 1.8) * 0.1,
      l = (y, s) =>
        poly(
          [
            [w * (1 - y), y - 0.75],
            [s + w * 0.4, y],
            [-s + w * 0.4, y],
          ],
          { fill: '', hatch: 13 },
        );
    return [
      poly(
        [
          [-0.15, 0.75],
          [0.15, 0.75],
          [0.17, 1.25],
          [-0.17, 1.25],
        ],
        { fill: '', hatch: 5 },
      ),
      l(0.8, 1),
      l(0.3, 0.78),
      l(-0.2, 0.55),
      star(w * 1.9, -1.05, 0.2, F),
    ];
  },
  star: (st, d) => {
    if (every(st, d, 's', 0.2))
      st.add({
        x: d.x + between(Math.random, -1, 1) * d.s,
        y: d.y + between(Math.random, -1, 1) * d.s,
        s: 11,
        life: 0.5,
        strokes: small.spark(),
      });
    return [
      star(0, 0, 1 + 0.07 * Math.sin(st.t * 6), { fill: '', from: -PI / 2 + Math.sin(st.t * 2) * 0.2 }),
      ...face(0, 0.05, 0.65, st.t),
    ];
  },
  bolt: (st, d) => {
    if (every(st, d, 'b', 1.6)) {
      d.mem.hit = st.t;
      st.say(pick(Math.random, ['CRACK!', 'BOOM!']), d.x, d.y + d.s * 1.2, 50, 0.6);
    }
    const s =
      st.t - (d.mem.hit ?? -9) < 0.3
        ? [bolt(0, 1, -0.5, 2.2, Math.floor(st.t * 14)), bolt(0, 1, 0.6, 2, Math.floor(st.t * 14) + 4)]
        : [];
    return [
      cloud({ fill: '', hatch: 12 }),
      poly(
        [
          [0.15, 0.1],
          [-0.35, 0.75],
          [-0.05, 0.7],
          [-0.25, 1.4],
          [0.4, 0.5],
          [0.08, 0.55],
          [0.35, 0.1],
        ],
        F,
      ),
      ...s,
    ].map(q => ({ ...q, p: q.p.map(([x, y]) => [x, y - 0.4]) }));
  },
  sea: (st, d) => {
    const wave = (y, f) =>
        curve(Array.from({ length: 13 }, (_, i) => [i / 6 - 1, y + Math.sin(i * 1.4 + st.t * f) * 0.08])),
      q = (st.t * 0.35) % 1,
      jump = Math.sin(q * PI),
      x = -1 + 2 * q,
      a = -Math.cos(q * PI) * 0.8,
      c = Math.cos(a),
      s = Math.sin(a),
      y = 0.1 - jump * 0.8;
    const fish = [
      curve(
        [
          [-0.22, 0],
          [0, -0.13],
          [0.22, 0],
          [0, 0.13],
        ],
        { closed: true, fill: '' },
      ),
      poly(
        [
          [-0.2, 0],
          [-0.38, -0.12],
          [-0.38, 0.12],
        ],
        F,
      ),
      oval(0.1, -0.03, 0.02),
    ].map(k => ({ ...k, p: k.p.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]) }));
    return [...(jump > 0.25 ? fish : []), wave(0, 3), wave(0.18, -2.5), wave(0.36, 2)];
  },
  snail: (st, d) => {
    const g = Math.sin(st.t * 3) * 0.08;
    d.x += 14 * st.dt;
    if (d.x > W + d.s * 2) d.x = -d.s * 2;
    return [
      curve(
        [
          [-1.5, 1.1],
          [-1, 0.75],
          [0.6, 0.7],
          [1.1, 0.3],
          [1.25, -0.3],
          [1.6, -0.35],
          [1.75, 0.1],
          [1.5, 0.9 + g],
          [1.2, 1.15],
          [-0.6, 1.15],
        ],
        { closed: true, fill: '' },
      ),
      line(1.35, -0.3, 1.25 + g, -0.8),
      line(1.55, -0.3, 1.7 + g, -0.8),
      oval(1.25 + g, -0.85, 0.07),
      oval(1.7 + g, -0.85, 0.07),
      curve([
        [1.45, 0.15],
        [1.55, 0.25],
        [1.68, 0.15],
      ]),
      oval(0, 0, 1, 1, F),
      curve(
        spin(2.5, 1)
          .filter((_, i) => i % 3 === 0)
          .map(([x, y]) => [x * 0.85, y * 0.85]),
      ),
    ];
  },
};
export class AirDrawing {
  constructor(st) {
    this.st = st;
    this.lines = [];
    this.pens = new Map();
    this.tips = [];
  }

  clear() {
    for (const l of this.lines)
      for (const p of (l.p ?? [[l.x, l.y]]).filter((_, i) => i % 9 === 0))
        this.st.add({
          x: p[0],
          y: p[1],
          vy: between(Math.random, -200, 0),
          g: 900,
          va: 4,
          s: 7,
          life: 0.9,
          strokes: small.spark(),
        });
    this.lines = [];
    this.pens.clear();
  }

  undo() {
    this.lines.pop();
  }

  /** Forget the lines that are being drawn, for example when leaving this mode. */
  lift() {
    this.pens.clear();
    this.tips = [];
  }

  /** Called for every new camera picture. Every hand has its own pencil. */
  hands(list) {
    this.tips = [];
    for (const h of list) {
      const tip = mid(h.p[4], h.p[8]),
        gap = dist(h.p[4], h.p[8]) / handSize(h.p);
      let pen = this.pens.get(h.id);
      if (gap < (pen ? 0.42 : 0.27)) {
        if (!pen) this.pens.set(h.id, (pen = { p: [tip], seed: newSeed() }));
        pen.miss = 0;
        const last = pen.p[pen.p.length - 1],
          q = mid(last, tip, 0.6);
        if (dist(last, q) > 3) pen.p.push(q);
      } else if (pen && ++pen.miss > 2) this.finish(h.id);
      if (!this.pens.has(h.id)) this.tips.push(tip);
    }
    for (const id of [...this.pens.keys()]) if (!list.some(h => h.id === id)) this.finish(id); // that hand is gone
  }

  finish(id) {
    const { p, seed } = this.pens.get(id);
    this.pens.delete(id);
    if (p.length < 3) return;
    const kind = nameShape(p),
      xs = p.map(q => q[0]),
      ys = p.map(q => q[1]),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    this.lines.push(
      kind
        ? {
            kind,
            x: (x0 + x1) / 2,
            y: (y0 + y1) / 2,
            s: Math.max(x1 - x0, y1 - y0) / 2,
            seed,
            born: this.st.t,
            mem: {},
          }
        : { p, seed },
    );
    if (kind) this.st.burst((x0 + x1) / 2, (y0 + y1) / 2, 10, small.spark, 300, { s: 9, life: 0.5 });
    if (this.lines.length > 30) this.lines.shift();
  }
  draw() {
    const { st } = this,
      o = { t: st.t, pencil: false };
    for (const l of this.lines) {
      if (l.kind)
        sketch(
          st.ctx,
          ALIVE[l.kind](st, l),
          { x: l.x, y: l.y, s: l.s },
          { ...o, seed: l.seed, pencil: true, k: (st.t - l.born) / 1.1 },
        );
      else sketch(st.ctx, [path(l.p, { w: 1.7 })], { x: 0, y: 0, s: 1 }, { ...o, seed: l.seed });
    }
    for (const pen of this.pens.values())
      if (pen.p.length > 1)
        sketch(
          st.ctx,
          [path(pen.p, { w: 1.7 })],
          { x: 0, y: 0, s: 1 },
          { ...o, seed: pen.seed, k: 0.9999, pencil: true },
        );
    for (const [x, y] of this.tips) sketch(st.ctx, [oval(0, 0, 1, 1)], { x, y, s: 11 }, o);
  }
}

// ---------- objects wake up ----------
const LINES = {
  person: ['HI!', 'A HUMAN!', 'NICE HAIR', 'WHAT ARE YOU DOING?'],
  cup: ['REFILL ME', "I'M HOT!", 'COFFEE?'],
  bottle: ['DRINK WATER!', 'GLUG GLUG', "DON'T DROP ME"],
  'cell phone': ['PUT ME DOWN', '1% BATTERY', 'NO SIGNAL'],
  laptop: ['47 TABS OPEN', 'I NEED SLEEP', 'UPDATE ME... LATER'],
  tv: ['STOP STARING', 'NOTHING ON TONIGHT'],
  keyboard: ['CLICK CLACK', 'THAT TICKLES!', 'CLEAN ME'],
  mouse: ['SQUEAK', 'CHEESE?'],
  book: ['READ ME!', 'ONCE UPON A TIME'],
  chair: ['OOF, HEAVY', 'SIT!'],
  clock: ["YOU'RE LATE", 'TICK TOCK'],
  scissors: ['SNIP SNIP', 'RUN? NO!'],
  banana: ["I'M A PHONE", 'SLIPPERY!'],
  apple: ['ONE A DAY', 'NOT THE LAPTOP KIND'],
  cat: ['I OWN YOU', 'FEED ME'],
  dog: ['BALL? BALL!', 'WALKIES?'],
  backpack: ['SO HEAVY', 'ADVENTURE!'],
  'potted plant': ['WATER, PLEASE', 'I GREW 1 MM'],
  remote: ["I'M NEVER LOST", 'CLICK'],
  'wine glass': ['CHEERS!', 'FANCY'],
  fork: ['STAB', 'DINNER?'],
  spoon: ['SOUP?'],
  bowl: ['CEREAL!'],
  'teddy bear': ['HUG?'],
  couch: ['STAY A WHILE'],
  bed: ['5 MORE MINUTES'],
  tie: ['TOO FORMAL'],
};
export class Objects {
  constructor(st) {
    this.st = st;
    this.list = [];
  }
  update(found) {
    for (const o of this.list) o.seen = false;
    for (const f of found) {
      const [x, y, w, h] = f.box,
        c = [x + w / 2, y + h / 2];
      let o = this.list.filter(q => !q.seen && q.name === f.name).sort((a, b) => dist(a.c, c) - dist(b.c, c))[0];
      if (!o || dist(o.c, c) > Math.max(w, h, 160)) {
        const seed = newSeed(),
          r = rng(seed);
        this.list.push(
          (o = {
            name: f.name,
            seed,
            k: 0,
            now: [x, y, w, h],
            c,
            mem: {},
            eyes: between(r, 0.8, 1.3),
            brow: between(r, -1, 1),
            say: Math.floor(r() * 9),
            born: this.st.t + r() * 2,
            last: 0,
          }),
        );
      }
      Object.assign(o, { seen: true, want: [x, y, w, h], c, last: this.st.t });
    }
  }
  draw() {
    const { st } = this,
      talk = this.list.length ? Math.floor(st.t / 2.6) % this.list.length : 0;
    this.list = this.list.filter(o => o.k > 0 || st.t - o.last < 0.8);
    this.list.forEach((o, n) => {
      o.k = clamp(o.k + (st.t - o.last < 0.8 ? st.dt / 0.9 : -st.dt / 0.25), 0, 1);
      const e = 1 - Math.exp(-st.dt * 12);
      o.now = o.now.map((v, i) => v + (o.want[i] - v) * e);
      const [x, y, w, h] = o.now,
        cx = x + w / 2,
        s = clamp(Math.min(w, h) * 0.42, 24, 105),
        t = st.t + o.seed,
        hop = Math.abs(Math.sin(t * 3)) * 5,
        opt = { t: st.t, seed: o.seed, k: o.k };
      const person = o.name === 'person',
        talking = n === talk;
      if (person) {
        // people get a party hat instead of a new face
        const hs = clamp(w * 0.16, 28, 75);
        sketch(
          st.ctx,
          [
            curve(
              [
                [-1, 0],
                [0, 0.22],
                [1, 0],
                [0, -2.3],
              ],
              { closed: true, fill: '', hatch: 14 },
            ),
            star(0, -2.4, 0.4, F),
            ...[-0.5, -1.1].map(q =>
              curve([
                [-0.75 - q * 0.3, q + 0.25],
                [0, q + 0.42],
                [0.75 + q * 0.3, q + 0.25],
              ]),
            ),
          ],
          { x: cx, y: y + 4, s: hs, a: Math.sin(t * 2) * 0.1 },
          opt,
        );
      } else {
        const look = [Math.sin(t * 0.9) * 0.1, Math.cos(t * 0.7) * 0.07],
          blink = t % 3.7 < 0.13,
          my = y + h * 0.45 - hop,
          mouth = talking
            ? oval(0, 0.62, 0.22, 0.1 + 0.1 * Math.abs(Math.sin(t * 13)), { hatch: 4 })
            : curve([
                [-0.35, 0.5],
                [0, 0.5 + 0.25 * o.eyes],
                [0.35, 0.5],
              ]);
        const limb = [],
          L = s / s,
          half = w / 2 / s,
          low = (y + h - my) / s,
          step = Math.sin(t * 6) * 0.15,
          wave = Math.sin(t * 7) * 0.3;
        limb.push(
          curve([
            [-half * 0.5, low - 0.1],
            [-half * 0.5 - 0.1, low + 0.4 * L],
            [-half * 0.5 + step, low + 0.75],
          ]),
          curve([
            [-half * 0.5 + step, low + 0.75],
            [-half * 0.5 + step - 0.3, low + 0.8],
          ]),
          curve([
            [half * 0.5, low - 0.1],
            [half * 0.5 + 0.1, low + 0.4],
            [half * 0.5 - step, low + 0.75],
          ]),
          curve([
            [half * 0.5 - step, low + 0.75],
            [half * 0.5 - step + 0.3, low + 0.8],
          ]),
        );
        limb.push(
          curve([
            [-half + 0.05, 0.5],
            [-half - 0.35, 0.8],
            [-half - 0.5, 0.5 + wave * 0.3],
          ]),
          curve([
            [half - 0.05, 0.4],
            [half + 0.45, 0.2],
            [half + 0.55 + wave * 0.4, -0.45],
          ]),
          ...[-1, 0, 1].map(q => line(half + 0.55 + wave * 0.4, -0.45, half + 0.55 + wave * 0.4 + q * 0.15, -0.68)),
        );
        sketch(
          st.ctx,
          [
            ...limb,
            ...[-1, 1].flatMap(d =>
              blink
                ? [line(d * 0.42 - 0.25, 0, d * 0.42 + 0.25, 0)]
                : [
                    oval(d * 0.42, 0, 0.34, 0.4 * o.eyes, F),
                    oval(d * 0.42 + look[0], look[1], 0.13, 0.16, { hatch: 2 }),
                  ],
            ),
            ...[-1, 1].map(d =>
              line(d * 0.15, -0.5 * o.eyes - 0.1 + o.brow * 0.1, d * 0.7, -0.5 * o.eyes - 0.1 - o.brow * 0.1, {
                w: 1.5,
              }),
            ),
            mouth,
          ],
          { x: cx, y: my, s },
          opt,
        );
      }
      if (talking && o.k > 0.7) {
        const side = cx > W * 0.6 ? -1 : 1,
          list = LINES[o.name] ?? [`I'M A ${o.name.toUpperCase()}`, 'HELLO!', 'WHO MOVED ME?'],
          q = st.t / 2.6;
        bubble(
          st.ctx,
          list[(o.say + Math.floor(q)) % list.length],
          cx + side * (w * 0.3 + 150),
          y - 40,
          cx + side * s * 0.4,
          y + (person ? h * 0.2 : h * 0.35),
          { ...opt, k: clamp((q % 1) * 5), size: 30, pencil: false },
        );
      }
    });
  }
}

// ---------- body ----------
export const BODY = [
  ['Arms up', 'fireworks'],
  ['Arms straight out', 'wings, flap them'],
  ['Flex an arm', 'big muscles'],
  ['Hands on hips', 'super hero cape'],
  ['Anything else', 'a dancing skeleton'],
];
export function bodyPose(b) {
  const ok = (...i) => i.every(k => b[k][2] > 0.5);
  if (!ok(11, 12)) return null;
  const w = dist(b[11], b[12]) || 1,
    bend = (a, q, c) => {
      const d = (Math.abs(aim(b[q], b[a]) - aim(b[q], b[c])) * 180) / PI;
      return d > 180 ? 360 - d : d;
    };
  if (ok(15, 16) && b[15][1] < b[0][1] && b[16][1] < b[0][1] && bend(11, 13, 15) > 100 && bend(12, 14, 16) > 100)
    return 'party';
  const flex = [
    [11, 13, 15],
    [12, 14, 16],
  ].filter(
    ([s, e, h]) => ok(e, h) && bend(s, e, h) < 95 && b[h][1] < b[e][1] - 0.25 * w && b[e][1] < b[s][1] + 0.55 * w,
  );
  if (flex.length) return 'flex';
  if (
    ok(13, 14, 15, 16) &&
    [
      [11, 13, 15],
      [12, 14, 16],
    ].every(([s, e, h]) => bend(s, e, h) > 135 && Math.abs(b[h][0] - b[s][0]) > 0.9 * w)
  )
    return 'wings';
  if (
    ok(13, 14, 15, 16, 23, 24) &&
    [
      [13, 15, 23],
      [14, 16, 24],
    ].every(([e, h, hip]) => dist(b[h], b[hip]) < 0.65 * w && Math.abs(b[e][0] - (b[11][0] + b[12][0]) / 2) > 0.75 * w)
  )
    return 'cape';
  return 'bones';
}
const bone = (p, q, s, o) => {
  const a = aim(p, q),
    n = [-Math.sin(a) * s, Math.cos(a) * s],
    u = [Math.cos(a) * s, Math.sin(a) * s],
    k = (c, i, j) => [c[0] + n[0] * i + u[0] * j, c[1] + n[1] * i + u[1] * j];
  return curve(
    [
      k(p, 0.5, 1),
      k(p, 1.3, 0.2),
      k(p, 0.9, -0.7),
      k(p, 0, -0.2),
      k(p, -0.9, -0.7),
      k(p, -1.3, 0.2),
      k(p, -0.5, 1),
      k(q, -0.5, -1),
      k(q, -1.3, -0.2),
      k(q, -0.9, 0.7),
      k(q, 0, 0.2),
      k(q, 0.9, 0.7),
      k(q, 1.3, -0.2),
      k(q, 0.5, -1),
    ],
    { closed: true, fill: '', ...o },
  );
};
export class Body {
  constructor(st) {
    this.st = st;
    this.k = 0;
    this.mem = {};
    this.seed = 1;
  }
  draw(b, pose) {
    const { st } = this;
    if (pose !== this.pose) {
      this.pose = pose;
      this.k = 0;
      this.seed = newSeed();
      this.mem = {};
    }
    if (!b || !pose) return;
    this.k = Math.min(1, this.k + st.dt / 1);
    const o = { t: st.t, seed: this.seed, k: this.k },
      A = { x: 0, y: 0, s: 1 },
      ok = (...i) => i.every(k => b[k][2] > 0.5),
      L = b[11],
      R = b[12],
      w = dist(L, R),
      neck = mid(L, R),
      tilt = aim(R, L),
      hips = ok(23, 24) ? mid(b[23], b[24]) : [neck[0], neck[1] + w * 1.5],
      ears = dist(b[7], b[8]) || w * 0.4;
    const pt = i => [b[i][0], b[i][1]];
    if (pose === 'bones') {
      const s = w * 0.055,
        all = [];
      for (const [i, j] of [
        [11, 13],
        [13, 15],
        [12, 14],
        [14, 16],
        [23, 25],
        [25, 27],
        [24, 26],
        [26, 28],
      ])
        if (ok(i, j)) all.push(bone(pt(i), pt(j), s * 1.4));
      const ribs = [];
      for (let i = 0; i < 5; i++) {
        const y = 0.16 + i * 0.17,
          x = 0.4 - Math.abs(i - 1.5) * 0.045;
        ribs.push(
          ...[-1, 1].map(d =>
            curve([
              [0, y],
              [d * x * 0.7, y - 0.07],
              [d * x, y + 0.06],
              [d * x * 0.55, y + 0.13],
            ]),
          ),
        );
      }
      sketch(st.ctx, [bone(R, L, s), ...all, bone(neck, hips, s)], A, { ...o, pencil: true });
      sketch(
        st.ctx,
        ribs,
        { x: neck[0], y: neck[1], s: dist(neck, hips) * 0.85, a: aim(neck, hips) - PI / 2 },
        { ...o, pencil: false },
      );
      const c = mid(pt(7), pt(8)),
        a = Math.abs(aim(pt(8), pt(7))) > PI / 2 ? aim(pt(7), pt(8)) : aim(pt(8), pt(7)),
        jaw = ok(9, 10) ? 0.06 * Math.abs(Math.sin(st.t * 6)) : 0;
      sketch(
        st.ctx,
        [
          curve(
            [
              [-0.62, 0.25],
              [-0.75, -0.3],
              [-0.45, -0.85],
              [0, -1],
              [0.45, -0.85],
              [0.75, -0.3],
              [0.62, 0.25],
              [0.38, 0.4],
              [0.36, 0.8 + jaw],
              [-0.36, 0.8 + jaw],
              [-0.38, 0.4],
            ],
            { closed: true, fill: '' },
          ),
          oval(-0.3, -0.05, 0.2, 0.22, { hatch: 3 }),
          oval(0.3, -0.05, 0.2, 0.22, { hatch: 3 }),
          poly(
            [
              [0, 0.18],
              [0.09, 0.36],
              [-0.09, 0.36],
            ],
            { hatch: 3 },
          ),
          line(-0.32, 0.58, 0.32, 0.58),
          ...[-0.2, -0.07, 0.07, 0.2].map(x => line(x, 0.46, x, 0.74 + jaw)),
        ],
        { x: c[0], y: c[1], s: Math.max(ears, w * 0.38) * 0.85, a },
        { ...o, pencil: false },
      );
      if (every(st, this, 'n', 0.5))
        st.add({
          x: neck[0] + between(Math.random, -1.3, 1.3) * w,
          y: neck[1],
          vy: -200,
          sway: 80,
          s: 22,
          life: 1.2,
          strokes: small.note(),
        });
    } else if (pose === 'party') {
      for (const i of [15, 16])
        sketch(
          st.ctx,
          Array.from({ length: 9 }, (_, q) => {
            const a = (2 * PI * q) / 9 + st.t;
            return line(
              Math.cos(a) * 0.3,
              Math.sin(a) * 0.3,
              Math.cos(a) * (0.6 + 0.15 * Math.sin(st.t * 9 + q)),
              Math.sin(a) * 0.6,
            );
          }),
          { x: b[i][0], y: b[i][1], s: w * 0.5 },
          { ...o, pencil: false },
        );
      if (every(st, this, 'f', 0.45)) {
        const x = between(Math.random, 150, W - 150),
          y = between(Math.random, 90, 320);
        st.burst(x, y, 12, pick(Math.random, [small.spark, small.star, small.heart]), 330, { g: 260, life: 1.1 });
      }
      if (every(st, this, 's', 1.8))
        st.say(pick(Math.random, ['YEAAAH!', 'PARTY!', 'WOOO!', 'GOOOL!']), neck[0], b[0][1] - w * 1.3, 96, 1.2);
    } else if (pose === 'wings') {
      const down = (b[15][1] + b[16][1] - L[1] - R[1]) / 2;
      this.mem.flap = (down - (this.mem.d ?? down)) / Math.max(st.dt, 0.01);
      this.mem.d = down;
      for (const [s, h] of [
        [pt(11), pt(15)],
        [pt(12), pt(16)],
      ]) {
        const d = Math.sign(h[0] - s[0]),
          len = Math.abs(h[0] - s[0]) * 1.5,
          f = Math.sin(st.t * 5) * 0.06,
          tip = [1, (h[1] - s[1]) / len - 0.12 + f],
          n = 7,
          e = [[0, 0], [0.35, -0.18 + tip[1] * 0.3], tip];
        for (let i = 0; i < n; i++) {
          const k = 1 - i / n;
          e.push([k * 1.02 - 0.02, tip[1] * k + 0.2 + (1 - k) * 0.42], [k - 0.1, tip[1] * k + 0.16 + (1 - k) * 0.3]);
        }
        sketch(
          st.ctx,
          [
            curve(e, { closed: true, fill: '' }),
            ...[1, 2, 3, 4, 5].map(i => {
              const k = i / 6;
              return curve([
                [k, tip[1] * k - 0.02],
                [k - 0.03, tip[1] * k + 0.12],
                [k - 0.05, tip[1] * k + 0.2 + (1 - k) * 0.25],
              ]);
            }),
          ],
          { x: s[0], y: s[1], s: len, fx: d },
          o,
        );
      }
      if (Math.abs(this.mem.flap) > 250 && every(st, this, 'fe', 0.1))
        st.add({
          x: neck[0] + between(Math.random, -2, 2) * w,
          y: neck[1],
          vy: 90,
          sway: 130,
          va: 1.5,
          s: 30,
          life: 2,
          strokes: [
            curve(
              [
                [-1, 0.2],
                [-0.3, -0.25],
                [0.7, -0.15],
                [1, 0],
                [0.4, 0.25],
                [-0.4, 0.25],
              ],
              { closed: true, fill: '' },
            ),
            line(-1.3, 0.3, 0.8, 0),
          ],
        });
      if (every(st, this, 's', 3))
        st.say(pick(Math.random, ["I'M FLYING!", 'FLAP FLAP', 'WHOOSH']), neck[0], b[0][1] - w, 62, 1.4);
    } else if (pose === 'flex') {
      for (const [s, e, h] of [
        [11, 13, 15],
        [12, 14, 16],
      ])
        if (ok(e, h) && b[h][1] < b[e][1] - 0.2 * w) {
          const p = pt(s),
            q = pt(e),
            a = aim(p, q),
            l = dist(p, q),
            f = Math.sin(a + PI / 2) < 0 ? 1 : -1,
            big = 1 + 0.16 * Math.sin(st.t * 6);
          sketch(
            st.ctx,
            [
              curve(
                [
                  [-0.1, 0.1],
                  [0.04, 0.42 * big],
                  [0.24, 0.7 * big],
                  [0.48, 0.8 * big],
                  [0.72, 0.68 * big],
                  [0.92, 0.36],
                  [1.06, -0.1],
                  [0.6, -0.3],
                  [0.1, -0.22],
                ],
                { closed: true, fill: '', hatch: 22 },
              ),
              curve([
                [0.25, 0.5],
                [0.45, 0.62 * big],
                [0.65, 0.5],
              ]),
              curve([
                [0.2, -0.05],
                [0.5, 0.03],
                [0.85, -0.04],
              ]),
              ...[-1, 0, 1].map(i =>
                line(0.5 + i * 0.3, 1 + 0.1 * (1 - Math.abs(i)), 0.5 + i * 0.42, 1.25 + 0.1 * (1 - Math.abs(i))),
              ),
            ],
            { x: p[0], y: p[1], s: l, a, fy: f },
            o,
          );
        }
      if (every(st, this, 's', 1.5))
        st.say(pick(Math.random, ['STRONG!', 'BEAST!', '+500 KG', 'GRRRR!']), neck[0], b[0][1] - w * 0.95, 80, 1);
    } else if (pose === 'cape') {
      const g = i => Math.sin(st.t * 4 + i) * 0.12,
        len = (dist(neck, hips) * 1.9) / w,
        c = d =>
          curve(
            [
              [d * 0.5, -0.05],
              [d * (0.85 + g(0)), len * 0.35],
              [d * (1.05 + g(1)), len * 0.7],
              [d * (1.25 + g(2)), len],
              [d * (0.95 + g(3)), len * 0.93],
              [d * 0.75, len * 0.6],
              [d * 0.58, 0.3],
            ],
            { closed: true, fill: '', hatch: 16 },
          );
      sketch(
        st.ctx,
        [
          c(-1),
          c(1),
          poly(
            [
              [-0.32, 0.28],
              [0.32, 0.28],
              [0.42, 0.48],
              [0, 0.95],
              [-0.42, 0.48],
            ],
            F,
          ),
          star(0, 0.54, 0.2, { hatch: 4 }),
        ],
        { x: neck[0], y: neck[1], s: w, a: Math.abs(tilt) > PI / 2 ? tilt + PI : tilt },
        o,
      );
      sketch(
        st.ctx,
        [
          curve(
            [
              [-1, -0.2],
              [-0.5, -0.42],
              [0, -0.25],
              [0.5, -0.42],
              [1, -0.2],
              [0.75, 0.3],
              [0.35, 0.28],
              [0, 0.05],
              [-0.35, 0.28],
              [-0.75, 0.3],
            ],
            { closed: true, fill: '', hatch: 9 },
          ),
          oval(-0.45, -0.03, 0.2, 0.11, F),
          oval(0.45, -0.03, 0.2, 0.11, F),
        ],
        {
          x: mid(pt(2), pt(5))[0],
          y: mid(pt(2), pt(5))[1],
          s: Math.max(ears, w * 0.35) * 0.55,
          a: Math.abs(aim(pt(5), pt(2))) > PI / 2 ? aim(pt(2), pt(5)) : aim(pt(5), pt(2)),
        },
        { ...o, pencil: false },
      );
      if (every(st, this, 's', 2.8))
        st.say(pick(Math.random, ['TA-DAAA!', 'NEVER FEAR!', 'SUPER!']), neck[0], b[0][1] - w, 72, 1.5);
    }
  }
}

// ---------- face ----------
export const FACE = [
  ['Open your mouth', 'breathe fire'],
  ['Smile', 'sunglasses drop down'],
  ['Kiss', 'flying hearts'],
  ['Eyebrows up', 'surprise'],
  ['Close your eyes', 'fall asleep'],
  ['Wink', 'a sparkle'],
  ['Frown', 'steam from your ears'],
  ['Always', 'a new hat and moustache each time'],
];
const HATS = [
  r => [
    curve(
      [
        [-1.05, 0],
        [0, 0.16],
        [1.05, 0],
        [0, -0.1],
      ],
      { closed: true, fill: '', hatch: 6 },
    ),
    poly(
      [
        [-0.62, -0.05],
        [-0.7, -1.15],
        [0.7, -1.15],
        [0.62, -0.05],
      ],
      { fill: '', hatch: 11 },
    ),
    poly(
      [
        [-0.63, -0.12],
        [-0.65, -0.34],
        [0.65, -0.34],
        [0.63, -0.12],
      ],
      F,
    ),
  ],
  r => [
    poly(
      [
        [-0.75, 0.05],
        [-0.9, -0.75],
        [-0.42, -0.35],
        [0, -0.95],
        [0.42, -0.35],
        [0.9, -0.75],
        [0.75, 0.05],
      ],
      F,
    ),
    curve([
      [-0.74, -0.1],
      [0, 0],
      [0.74, -0.1],
    ]),
    oval(-0.9, -0.8, 0.08, 0.08, F),
    oval(0, -1.02, 0.1, 0.1, F),
    oval(0.9, -0.8, 0.08, 0.08, F),
    oval(0, -0.25, 0.13, 0.15, { hatch: 3 }),
  ],
  r => [
    curve(
      [
        [-1.15, 0.05],
        [0, 0.22],
        [1.15, 0.05],
        [0, -0.1],
      ],
      { closed: true, fill: '' },
    ),
    curve(
      [
        [-0.68, 0],
        [-0.35, -0.9],
        [0.15, -1.6],
        [0.6, -1.75],
        [0.35, -1.2],
        [0.7, 0],
      ],
      { closed: true, fill: '', hatch: 14 },
    ),
    star(-0.1, -0.5, 0.16, F),
    star(0.2, -0.95, 0.11, F),
  ],
  r => [
    ...[-1, 1].flatMap(d => [
      poly(
        [
          [d * 0.3, -0.05],
          [d * 0.85, -0.95],
          [d * 0.95, 0.15],
        ],
        F,
      ),
      poly(
        [
          [d * 0.48, -0.12],
          [d * 0.8, -0.65],
          [d * 0.84, 0.02],
        ],
        { hatch: 6 },
      ),
    ]),
  ],
  r => [
    curve(
      [
        [-0.8, 0.1],
        [-0.85, -0.5],
        [0, -0.95],
        [0.85, -0.5],
        [0.8, 0.1],
      ],
      { closed: true, fill: '' },
    ),
    curve(
      [
        [0.7, 0.05],
        [1.35, -0.02],
        [1.5, 0.15],
        [0.6, 0.2],
      ],
      { closed: true, fill: '', hatch: 6 },
    ),
    curve([
      [0, -0.92],
      [-0.25, -0.4],
      [-0.2, 0.05],
    ]),
    curve([
      [0, -0.92],
      [0.3, -0.4],
      [0.25, 0.05],
    ]),
    oval(0, -0.95, 0.07),
  ],
];
const BEARDS = [
  r => [
    curve(
      [
        [0, -0.02],
        [0.15, -0.1],
        [0.34, -0.02],
        [0.52, -0.16],
        [0.4, 0.1],
        [0.15, 0.1],
        [0, 0.05],
        [-0.15, 0.1],
        [-0.4, 0.1],
        [-0.52, -0.16],
        [-0.34, -0.02],
        [-0.15, -0.1],
      ],
      { closed: true, fill: '', hatch: 4 },
    ),
  ],
  r => [...[-1, 1].flatMap(d => [-0.1, 0.02, 0.14].map(y => line(d * 0.2, y * 0.6, d * 0.75, y * 1.6 - 0.03)))],
  r => [
    curve(
      [
        [-0.3, 0.06],
        [-0.28, -0.08],
        [0, -0.04],
        [0.28, -0.08],
        [0.3, 0.06],
      ],
      { closed: true, fill: '', hatch: 3 },
    ),
  ],
  r => [
    curve([
      [0, 0],
      [0.2, -0.08],
      [0.3, 0.1],
      [0.33, 0.55],
    ]),
    curve([
      [0, 0],
      [-0.2, -0.08],
      [-0.3, 0.1],
      [-0.33, 0.55],
    ]),
  ],
];
export class Face {
  constructor(st) {
    this.st = st;
    this.k = 0;
    this.mem = {};
    this.g = 0;
  }
  restyle() {
    const r = rng(newSeed());
    this.seed = newSeed();
    this.hat = pick(r, HATS)(r);
    this.beard = pick(r, BEARDS)(r);
    this.k = 0;
  }
  draw(f) {
    const { st, mem: m } = this;
    if (!f) {
      this.away = (this.away ?? 0) + st.dt;
      if (this.away > 1) this.hat = null;
      return;
    }
    this.away = 0;
    if (!this.hat) this.restyle();
    this.k = Math.min(1, this.k + st.dt / 1.3);
    const o = { t: st.t, seed: this.seed, k: this.k },
      q = { ...o, k: 1, pencil: false },
      M = p => ({ x: p[0], y: p[1], s: f.w, a: f.a }),
      up = [Math.sin(f.a), -Math.cos(f.a)],
      go = (p, k) => [p[0] + up[0] * f.w * k, p[1] + up[1] * f.w * k],
      e = f.s;
    const smile = e.smile,
      open = e.open,
      shut = e.shutL > 0.55 && e.shutR > 0.55;
    m.shut = shut ? (m.shut ?? 0) + st.dt : 0;
    sketch(
      st.ctx,
      this.hat,
      { ...M(go(f.top, 0.06 + (e.up > 0.5 ? 0.16 : 0))), s: f.w * 0.62, a: f.a + Math.sin(st.t * 2) * 0.02 },
      o,
    );
    if (open < 0.3)
      sketch(st.ctx, this.beard, { ...M(mid(f.nose, f.lip, 0.62)), s: f.w * 0.62 }, { ...o, k: this.k * 1.5 - 0.5 });
    this.g = clamp(this.g + (smile > 0.5 && open < 0.35 ? st.dt * 2.2 : -st.dt * 3));
    if (this.g > 0) {
      const y = 1 - (1 - this.g) ** 3,
        eyes = mid(f.eyeL, f.eyeR),
        c = go(eyes, 1.6 * (1 - y));
      sketch(
        st.ctx,
        [
          curve(
            [
              [-0.44, -0.09],
              [-0.05, -0.09],
              [-0.07, 0.1],
              [-0.2, 0.15],
              [-0.38, 0.12],
            ],
            { closed: true, fill: '#3a3a40', hatch: 5 },
          ),
          curve(
            [
              [0.44, -0.09],
              [0.05, -0.09],
              [0.07, 0.1],
              [0.2, 0.15],
              [0.38, 0.12],
            ],
            { closed: true, fill: '#3a3a40', hatch: 5 },
          ),
          line(-0.06, -0.07, 0.06, -0.07, { w: 1.8 }),
          line(-0.44, -0.07, -0.52, -0.1),
          line(0.44, -0.07, 0.52, -0.1),
        ],
        M(c),
        q,
      );
      if (this.g === 1 && every(st, this, 'cool', 2.5))
        st.say(pick(Math.random, ['COOL', 'SMOOTH', 'LIKE A BOSS']), f.mid[0] + f.w * 1.1, f.mid[1], 60, 1.4);
    }
    if (open > 0.35) {
      const d = f.mid[0] < W / 2 ? 1 : -1,
        b = open * 2.6,
        a = d > 0 ? PI / 2 - 0.15 : -PI / 2 + 0.15;
      sketch(
        st.ctx,
        [
          curve(
            [
              [-0.07, 0],
              [-0.28, -0.4 * b],
              [-0.42 + 0.06 * Math.sin(st.t * 15), -0.85 * b],
              [-0.2, -0.75 * b],
              [-0.1 + 0.05 * Math.sin(st.t * 11), -1.15 * b],
              [0.08, -0.8 * b],
              [0.26 + 0.06 * Math.sin(st.t * 13), -1 * b],
              [0.3, -0.5 * b],
              [0.07, 0],
            ],
            { closed: true, fill: '', hatch: 18 },
          ),
          curve([
            [-0.03, -0.05],
            [-0.13, -0.35 * b],
            [0, -0.65 * b],
            [0.12, -0.35 * b],
            [0.03, -0.05],
          ]),
        ],
        { x: f.mouth[0], y: f.mouth[1], s: f.w, a },
        q,
      );
      if (every(st, this, 'fp', 0.07))
        st.add({
          x: f.mouth[0] + d * f.w * b * 0.8,
          y: f.mouth[1],
          vx: d * between(Math.random, 150, 420),
          vy: between(Math.random, -180, 60),
          s: between(Math.random, 14, 30),
          grow: 0.8,
          life: 0.8,
          strokes: Math.random() < 0.5 ? small.puff() : flame(st.t, Math.random() * 9),
        });
      if (every(st, this, 'roar', 1.8))
        st.say(
          pick(Math.random, ['ROOOAR!', 'AAAAH!', 'GRAAAH!']),
          f.mouth[0] + d * f.w * 1.6,
          f.mouth[1] - f.w * 0.8,
          84,
          1,
        );
    }
    if (e.pucker > 0.55 && open < 0.3 && every(st, this, 'kiss', 0.22))
      st.add({
        x: f.mouth[0],
        y: f.mouth[1],
        vx: between(Math.random, -260, 260),
        vy: between(Math.random, -240, -80),
        sway: 60,
        s: between(Math.random, 14, 34),
        grow: 0.5,
        life: 1.6,
        strokes: small.heart(),
      });
    if (e.up > 0.5) {
      sketch(
        st.ctx,
        Array.from({ length: 7 }, (_, i) => {
          const a = -PI + (PI * i) / 6;
          return line(
            Math.cos(a) * 0.85,
            Math.sin(a) * 0.85,
            Math.cos(a) * (1.08 + 0.05 * Math.sin(st.t * 20 + i)),
            Math.sin(a) * 1.08,
          );
        }),
        M(f.mid),
        q,
      );
      if (every(st, this, 'wow', 1.4))
        st.say(pick(Math.random, ['?!', 'WOW!', 'WHAAAT?!', 'OH!']), f.mid[0] + f.w * 1.15, f.top[1], 84, 1);
    }
    if (m.shut > 0.8) {
      if (every(st, this, 'z', 0.6))
        st.say('Z', f.mid[0] + f.w * 0.55, f.top[1] + 10, between(Math.random, 36, 80), 1.9, {
          vx: 55,
          vy: -75,
          sway: 40,
        });
      const b = 0.16 + 0.08 * Math.sin(st.t * 2.4);
      sketch(
        st.ctx,
        [
          oval(0.16, 0.1, b, b, F),
          curve([
            [0.12, 0.03],
            [0.16, -0.0],
            [0.22, 0.02],
          ]),
        ],
        M(f.nose),
        q,
      );
    }
    const wink = Math.abs(e.shutL - e.shutR) > 0.4;
    if (wink && !m.wink && smile < 0.9) {
      const p = e.shutL > e.shutR ? f.eyeL : f.eyeR;
      st.add({
        x: p[0],
        y: p[1],
        s: f.w * 0.28,
        life: 0.6,
        va: 2,
        strokes: [star(0, 0, 1, { points: 4, inner: 0.22, fill: '' })],
      });
      st.burst(...p, 6, small.star, 240, { s: 11, life: 0.6 });
      st.say(';)', p[0] + f.w * 0.5, p[1] - f.w * 0.4, 64, 0.8);
    }
    m.wink = wink;
    if (e.frown > 0.5 && smile < 0.3) {
      for (const [p, d] of [
        [f.earL, -1],
        [f.earR, 1],
      ])
        if (every(st, this, 'st' + d, 0.11))
          st.add({
            x: p[0],
            y: p[1],
            vx: d * between(Math.random, 160, 300),
            vy: between(Math.random, -120, -20),
            s: 14,
            grow: 1.6,
            life: 0.8,
            strokes: small.puff(),
          });
      sketch(
        st.ctx,
        [
          curve([
            [0.02, -0.1],
            [0.0, 0],
            [-0.1, 0.02],
          ]),
          curve([
            [0.05, -0.1],
            [0.07, 0],
            [0.17, 0.02],
          ]),
          curve([
            [0.02, 0.17],
            [0.0, 0.07],
            [-0.1, 0.05],
          ]),
          curve([
            [0.05, 0.17],
            [0.07, 0.07],
            [0.17, 0.05],
          ]),
        ],
        { ...M(go(f.top, -0.12)), x: go(f.top, -0.12)[0] + f.w * 0.2 },
        q,
      );
      if (every(st, this, 'ang', 2))
        st.say(pick(Math.random, ['GRRR!', 'HMPF!']), f.mid[0], f.top[1] - f.w * 0.75, 66, 1.1);
    }
  }
}
