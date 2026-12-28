// What appears for each hand sign. make() invents a new version every time; draw() keeps it moving.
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

const PI = Math.PI,
  mid = (a, b, k = 0.5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const aim = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const F = { fill: '' };
export const newSeed = () => 1 + Math.floor(Math.random() * 9999);

// ---------- the stage: loose bits that fly around ----------
export class Stage {
  constructor(ctx) {
    this.ctx = ctx;
    this.t = 0;
    this.dt = 0;
    this.bits = [];
    this.hands = [];
    this.face = null;
    this.video = null;
    this.photos = [];
    this.flash = 0;
  }
  add(bit) {
    this.bits.push({ vx: 0, vy: 0, g: 0, a: 0, va: 0, s: 30, life: 1, age: 0, seed: newSeed(), ...bit });
    if (this.bits.length > 90) this.bits.shift();
  }
  say(text, x, y, size = 70, life = 0.9, more = {}) {
    this.add({
      text,
      x: clamp(x, size, W - size),
      y: clamp(y, size, H - size),
      s: size,
      life,
      a: (Math.random() - 0.5) * 0.3,
      vy: -30,
      ...more,
    });
  }
  burst(x, y, n, make, speed = 260, more = {}) {
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * i) / n + Math.random() * 0.5,
        v = speed * (0.6 + Math.random() * 0.7);
      this.add({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        va: (Math.random() - 0.5) * 6,
        strokes: make(),
        s: 14 + Math.random() * 14,
        life: 0.8,
        ...more,
      });
    }
  }
  drawBits() {
    const { ctx, t, dt } = this;
    for (const b of this.bits) {
      b.age += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt + (b.sway ?? 0) * Math.sin(b.age * 3 + b.seed) * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      const left = b.life - b.age,
        o = { t, seed: b.seed, k: clamp(b.age / 0.15), alpha: clamp(left / 0.25), pencil: false };
      if (left <= 0) {
        b.end?.(b);
        continue;
      }
      const s = b.s * (1 + (b.grow ?? 0) * b.age);
      if (b.text) letters(ctx, b.text, b.x, b.y, s, { ...o, a: b.a });
      else if (b.strokes) sketch(ctx, b.strokes, { x: b.x, y: b.y, s, a: b.a }, o);
    }
    this.bits = this.bits.filter(b => b.age < b.life);
  }
}
const every = (st, a, name, seconds) => {
  // true once per interval
  const m = a.mem;
  if (st.t - (m[name] ?? -99) < seconds) return false;
  m[name] = st.t;
  return true;
};
const small = {
  star: () => [star(0, 0, 1, F)],
  heart: () => [heart(0, 0, 1, F)],
  spark: () => [line(-1, 0, 1, 0), line(0, -1, 0, 1)],
  puff: () => [
    oval(0, 0, 1, 0.85, F),
    curve([
      [-0.4, 0.1],
      [0, -0.3],
      [0.4, 0.1],
    ]),
  ],
  drop: () => [
    path([
      [0, -1],
      [-0.15, 0.6],
    ]),
  ],
  note: () => [
    line(0.4, -0.9, 0.4, 0.6),
    oval(0.05, 0.7, 0.38, 0.28, { hatch: 3 }),
    curve([
      [0.4, -0.9],
      [0.8, -0.6],
      [0.7, -0.2],
    ]),
  ],
};

// ---------- shapes ----------
function gunShape(r) {
  const L = between(r, 1.6, 2.2),
    kind = pick(r, ['pistol', 'revolver', 'raygun']);
  const grip = (x = 0) =>
    curve(
      [
        [x - 0.28, 0.05],
        [x - 0.36, 0.5],
        [x - 0.48, 1],
        [x - 0.05, 1.05],
        [x + 0.12, 0.5],
        [x + 0.2, 0.08],
      ],
      { closed: true, fill: '', hatch: 8 },
    );
  const trigger = [
    curve([
      [0.2, 0.1],
      [0.3, 0.42],
      [0.58, 0.4],
      [0.62, 0.08],
    ]),
    curve([
      [0.36, 0.1],
      [0.42, 0.22],
      [0.36, 0.32],
    ]),
  ];
  if (kind === 'pistol')
    return {
      muzzle: L,
      s: [
        grip(),
        ...trigger,
        poly(
          [
            [-0.35, -0.3],
            [L, -0.3],
            [L, 0.06],
            [0.6, 0.06],
            [0.55, 0.14],
            [-0.32, 0.14],
          ],
          F,
        ),
        line(-0.33, -0.08, L, -0.08),
        ...[0, 1, 2, 3].map(i => line(-0.22 + i * 0.08, -0.26, -0.24 + i * 0.08, -0.1)),
        poly(
          [
            [L - 0.2, -0.3],
            [L - 0.12, -0.4],
            [L - 0.08, -0.3],
          ],
          F,
        ),
        poly(
          [
            [0.45, -0.26],
            [0.85, -0.26],
            [0.85, -0.14],
            [0.45, -0.14],
          ],
          { hatch: 6 },
        ),
        oval(-0.12, 0.62, 0.07),
      ],
    };
  if (kind === 'revolver')
    return {
      muzzle: L,
      s: [
        grip(-0.05),
        ...trigger,
        poly(
          [
            [0.7, -0.28],
            [L, -0.26],
            [L, -0.04],
            [0.7, 0],
          ],
          F,
        ),
        line(0.8, -0.16, L, -0.16),
        poly(
          [
            [-0.3, -0.3],
            [0.1, -0.32],
            [0.1, 0.14],
            [-0.3, 0.12],
          ],
          F,
        ),
        poly(
          [
            [0.1, -0.34],
            [0.72, -0.34],
            [0.72, 0.12],
            [0.1, 0.12],
          ],
          { fill: '', hatch: 10 },
        ),
        curve([
          [0.15, -0.2],
          [0.4, -0.24],
          [0.68, -0.2],
        ]),
        curve([
          [0.15, 0],
          [0.4, 0.04],
          [0.68, 0],
        ]),
        curve(
          [
            [-0.28, -0.28],
            [-0.42, -0.5],
            [-0.3, -0.55],
            [-0.18, -0.32],
          ],
          F,
        ),
        line(L - 0.1, -0.26, L - 0.1, -0.38),
      ],
    };
  return {
    muzzle: L + 0.1,
    ray: true,
    s: [
      grip(),
      ...trigger,
      oval(0.25, -0.1, 0.62, 0.36, { fill: '', hatch: 14 }),
      poly(
        [
          [0.8, -0.2],
          [L - 0.1, -0.14],
          [L - 0.1, -0.04],
          [0.8, 0.02],
        ],
        F,
      ),
      ...[0.95, 1.15, 1.35].map((x, i) => oval(x, -0.09, 0.07, 0.3 - i * 0.06, F)),
      oval(L, -0.09, 0.12, 0.12, F),
      curve([
        [-0.2, -0.42],
        [0.1, -0.75],
        [0.5, -0.45],
      ]),
    ],
  };
}
const swordShape = r => {
  const L = between(r, 3, 3.9),
    w = between(r, 0.14, 0.24);
  return {
    L,
    s: [
      poly(
        [
          [0.55, -w],
          [L - 0.4, -w],
          [L, 0],
          [L - 0.4, w],
          [0.55, w],
        ],
        F,
      ),
      line(0.6, 0, L - 0.3, 0, { calm: true }),
      line(0.8, w * 0.5, L * 0.7, w * 0.5),
      poly(
        [
          [-0.75, -0.1],
          [0.5, -0.1],
          [0.5, 0.1],
          [-0.75, 0.1],
        ],
        { fill: '', hatch: 6 },
      ),
      pick(r, [
        curve([
          [0.5, -0.75],
          [0.62, -0.3],
          [0.5, 0],
          [0.62, 0.3],
          [0.5, 0.75],
        ]),
        poly(
          [
            [0.44, -0.7],
            [0.6, -0.7],
            [0.6, 0.7],
            [0.44, 0.7],
          ],
          F,
        ),
      ]),
      oval(-0.88, 0, 0.15, 0.15, F),
    ],
  };
};
const flower = r => {
  const n = 5 + Math.floor(r() * 4),
    long = between(r, 0.5, 0.75),
    s = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * i) / n;
    s.push(
      curve(
        [
          [Math.cos(a) * 0.15, Math.sin(a) * 0.15],
          [Math.cos(a - 0.4) * long, Math.sin(a - 0.4) * long],
          [Math.cos(a) * long * 1.4, Math.sin(a) * long * 1.4],
          [Math.cos(a + 0.4) * long, Math.sin(a + 0.4) * long],
        ],
        { closed: true, fill: '' },
      ),
    );
  }
  s.push(oval(0, 0, 0.22, 0.22, { fill: '', hatch: 5 }));
  return s;
};
const cloud = (o = F) =>
  curve(
    [
      [-1.2, 0.3],
      [-1.35, -0.1],
      [-0.95, -0.4],
      [-0.6, -0.75],
      [-0.1, -0.7],
      [0.3, -0.95],
      [0.75, -0.6],
      [1.2, -0.4],
      [1.3, 0.1],
      [1, 0.35],
    ],
    { closed: true, ...o },
  );
const flame = (t, i, big = 1) => {
  const f = Math.sin(t * 13 + i * 2) * 0.12,
    g = Math.sin(t * 9 + i) * 0.1;
  return [
    curve(
      [
        [0, 0],
        [-0.3 * big, -0.35 * big],
        [-0.12 + g, -0.7 * big],
        [f, -1.25 * big],
        [0.18 + g, -0.65 * big],
        [0.3 * big, -0.3 * big],
      ],
      { closed: true, fill: '' },
    ),
    curve(
      [
        [0, -0.08],
        [-0.1, -0.3 * big],
        [f * 0.5, -0.6 * big],
        [0.11, -0.28 * big],
      ],
      { closed: true, hatch: 5 },
    ),
  ];
};
const smoke = (st, x, y, s = 14) =>
  st.add({
    x,
    y,
    s,
    vy: -70,
    vx: (Math.random() - 0.5) * 30,
    grow: 0.9,
    sway: 40,
    life: 1.1,
    strokes: small.puff(),
  });

function ringOf(h) {
  return mid(h.p[4], h.p[8]);
}
const palmOf = h => mid(h.p[0], h.p[9], 0.62);

// ---------- one hand ----------
export const SIGNS = {
  gun: {
    name: 'Gun',
    icon: '👉',
    how: 'Thumb up, first finger out. Drop your thumb to fire.',
    make: r => gunShape(r),
    draw(st, h, a) {
      const p = h.p,
        dir = aim(p[5], p[8]),
        up = Math.sign(Math.cos(dir) * (p[4][1] - p[5][1]) - Math.sin(dir) * (p[4][0] - p[5][0])) || -1;
      if (!h.trigger || a.mem.flip === undefined) a.mem.flip = up < 0 ? 1 : -1;
      const m = a.mem,
        f = m.flip;
      m.kick = (m.kick ?? 0) * Math.exp(-st.dt * 9);
      const at = mid(p[5], p[2], 0.3),
        angle = dir - f * m.kick * 0.5,
        back = m.kick * h.S * 0.35;
      const M = { x: at[0] - Math.cos(angle) * back, y: at[1] - Math.sin(angle) * back, s: h.S, a: angle, fy: f };
      const end = [
        M.x + Math.cos(angle) * a.shape.muzzle * h.S + Math.sin(angle) * 0.15 * f * h.S,
        M.y + Math.sin(angle) * a.shape.muzzle * h.S - Math.cos(angle) * 0.15 * f * h.S,
      ];
      if (h.trigger && !m.held && a.k > 0.7) {
        m.kick = 1;
        m.shot = st.t;
        const v = [Math.cos(angle), Math.sin(angle)],
          face = st.face;
        const atFace =
          face &&
          v[0] * (face.mid[0] - end[0]) + v[1] * (face.mid[1] - end[1]) > 0 &&
          Math.abs(v[0] * (face.mid[1] - end[1]) - v[1] * (face.mid[0] - end[0])) < face.w * 0.7;
        if (atFace)
          st.add({
            x: end[0],
            y: end[1],
            s: h.S * 0.5,
            life: 1.6,
            grow: 0.2,
            strokes: [line(0, 0, 0, 1.6), ...flower(rng(newSeed()))],
          }); // aimed at a face: only a flower comes out
        else {
          st.say(
            a.shape.ray ? pick(Math.random, ['ZAP!', 'PEW!', 'ZIUU!']) : pick(Math.random, ['BANG!', 'POW!', 'PUM!']),
            end[0] + v[0] * 90,
            end[1] + v[1] * 90 - 70,
            78,
          );
          st.add({
            x: end[0],
            y: end[1],
            s: h.S * 0.6,
            a: angle,
            life: 0.16,
            strokes: [star(0.6, 0, 1, { points: 9, inner: 0.5, fill: '' }), star(0.5, 0, 0.5, { points: 7, fill: '' })],
          });
          st.add({
            x: end[0],
            y: end[1],
            s: 22,
            a: angle,
            vx: v[0] * 1900,
            vy: v[1] * 1900,
            life: 1,
            strokes: a.shape.ray
              ? [oval(0, 0, 1.2, 0.5, F), oval(-2.2, 0, 0.6, 0.3, F)]
              : [
                  curve(
                    [
                      [-0.8, -0.35],
                      [0.3, -0.35],
                      [0.9, 0],
                      [0.3, 0.35],
                      [-0.8, 0.35],
                    ],
                    { closed: true, fill: '' },
                  ),
                  line(-1.6, 0, -4, 0),
                  line(-1.6, 0.35, -3, 0.35),
                ],
          });
          if (!a.shape.ray)
            st.add({
              x: M.x,
              y: M.y,
              s: 12,
              vx: -v[0] * 200,
              vy: -420,
              g: 1500,
              va: 14,
              life: 1,
              strokes: [
                poly(
                  [
                    [-0.5, -0.3],
                    [0.5, -0.3],
                    [0.5, 0.3],
                    [-0.5, 0.3],
                  ],
                  F,
                ),
              ],
            });
        }
      }
      m.held = h.trigger;
      if (st.t - (m.shot ?? -9) < 1.2 && every(st, a, 'smoke', 0.13)) smoke(st, ...end);
      sketch(st.ctx, a.shape.s, M, a);
    },
  },

  phone: {
    name: 'Phone',
    icon: '🤙',
    how: 'Thumb and little finger out. Hold it to your ear.',
    make: r => ({
      s: [
        curve(
          [
            [-1.15, 0.28],
            [-1.1, -0.15],
            [-0.7, -0.42],
            [0, -0.5],
            [0.7, -0.42],
            [1.1, -0.15],
            [1.15, 0.28],
            [0.72, 0.3],
            [0.62, 0],
            [0, -0.14],
            [-0.62, 0],
            [-0.72, 0.3],
          ],
          { closed: true, fill: '', hatch: between(r, 9, 14) },
        ),
        oval(-0.93, 0.32, 0.26, 0.1, F),
        oval(0.93, 0.32, 0.26, 0.1, F),
        ...[-0.08, 0, 0.08].map(x => line(0.93 + x, 0.28, 0.93 + x, 0.35)),
      ],
    }),
    draw(st, h, a) {
      const p = h.p,
        c = mid(p[4], p[20]),
        dir = aim(p[4], p[20]),
        s = (dist(p[4], p[20]) / 2) * 1.02;
      const side = Math.cos(dir) * (p[0][1] - c[1]) - Math.sin(dir) * (p[0][0] - c[0]) > 0 ? 1 : -1;
      const near = st.face && Math.min(dist(p[4], st.face.earL), dist(p[4], st.face.earR)) < st.face.w * 0.75;
      const ring = !near && st.t % 1.6 < 0.7,
        shake = ring ? Math.sin(st.t * 60) * 3 : 0;
      const e = p[20],
        cord = [],
        sway = Math.sin(st.t * 2) * 25 - (h.v[0] ?? 0) * 0.06;
      const len = Math.max(140, H + 30 - e[1]);
      for (let i = 0; i <= 90; i++) {
        const k = i / 90,
          w = i * 0.9;
        cord.push([e[0] + Math.cos(w) * 15 + sway * Math.sin(k * PI), e[1] + k * len + Math.sin(w) * 11]);
      }
      sketch(st.ctx, [path(cord, { calm: true })], { x: 0, y: 0, s: 1 }, { ...a, pencil: false });
      sketch(st.ctx, a.shape.s, { x: c[0] + shake, y: c[1], s, a: dir, fy: side }, a);
      if (ring) {
        const o = { ...a, pencil: false };
        for (const r of [0.5, 0.75, 1])
          sketch(st.ctx, [oval(0, 0, r, r, { from: -2.4, turn: 1.6 })], { x: p[4][0], y: p[4][1], s: h.S }, o);
        if (every(st, a, 'ring', 1.6))
          st.say(pick(Math.random, ['RING!', 'RING RING!']), p[4][0], p[4][1] - h.S, 52, 0.8);
      }
      if (near) {
        const say = ['HELLO?', 'WHO IS IT?', 'NO WAY!', 'PIZZA?', 'YES, MUM', 'BLA BLA BLA', 'WRONG NUMBER'],
          f = st.face;
        a.mem.since ??= st.t;
        const q = (st.t - a.mem.since) / 2.2;
        bubble(
          st.ctx,
          say[Math.floor(q) % say.length],
          f.mouth[0] + f.w * (c[0] > f.mid[0] ? -1.3 : 1.3),
          f.top[1],
          ...f.mouth,
          { ...a, k: clamp((q % 1) * 4) },
        );
      } else a.mem.since = undefined;
    },
  },

  rock: {
    name: 'Rock',
    icon: '🤘',
    how: 'First and little finger up. Shake it.',
    make: () => ({}),
    draw(st, h, a) {
      const p = h.p,
        b = Math.floor(st.t * 12),
        up = [p[9][0] - p[0][0], p[9][1] - p[0][1]],
        n = Math.hypot(...up) || 1;
      const o = { ...a, pencil: false };
      sketch(
        st.ctx,
        [bolt(...p[8], ...p[20], b, 0.3, { w: 1.3 }), bolt(...p[20], ...p[8], b + 50, 0.22)],
        { x: 0, y: 0, s: 1 },
        o,
      );
      for (const [i, q] of [
        [1, p[8]],
        [2, p[20]],
      ])
        sketch(
          st.ctx,
          [
            bolt(
              ...q,
              q[0] + (up[0] / n) * h.S * 2.2 + Math.sin(b * i) * 70,
              q[1] + (up[1] / n) * h.S * 2.2,
              b + i * 9,
              0.2,
              { w: 1.6 },
            ),
          ],
          { x: 0, y: 0, s: 1 },
          { ...o, seed: a.seed + i },
        );
      const fast = Math.hypot(...h.v) > 500;
      if (every(st, a, 'note', fast ? 0.09 : 0.28))
        st.add({
          x: p[9][0],
          y: p[9][1],
          vx: between(Math.random, -200, 200),
          vy: between(Math.random, -330, -160),
          sway: 90,
          va: between(Math.random, -1, 1),
          s: between(Math.random, 22, 38),
          life: 1.5,
          strokes: small.note(),
        });
      if (fast && every(st, a, 'yell', 0.9))
        st.say(pick(Math.random, ['ROCK!', 'YEAH!', 'LOUDER!']), p[9][0], p[9][1] - h.S * 2, 84);
    },
  },

  web: {
    name: 'Web',
    icon: '🤟',
    how: 'Thumb, first and little finger out. It shoots a web.',
    make: r => {
      const n = 9,
        rings = 4,
        s = [],
        a = i => (2 * PI * i) / n + (i % n) * 0.05 * r();
      for (let i = 0; i < n; i++) s.push(line(0, 0, Math.cos(a(i)) * 1.15, Math.sin(a(i)) * 1.15));
      for (let k = 1; k <= rings; k++)
        for (let i = 0; i < n; i++) {
          const R = k / rings,
            u = a(i),
            v = a(i + 1) + (i === n - 1 ? 0.0 : 0),
            m = (u + (v < u ? v + 2 * PI : v)) / 2;
          s.push(
            curve([
              [Math.cos(u) * R, Math.sin(u) * R],
              [Math.cos(m) * R * 0.8, Math.sin(m) * R * 0.8],
              [Math.cos(v) * R, Math.sin(v) * R],
            ]),
          );
        }
      return { s };
    },
    draw(st, h, a) {
      const p = h.p,
        m = a.mem,
        w = p[0];
      if (!m.end) {
        const d = [p[9][0] - w[0], p[9][1] - w[1]],
          n = Math.hypot(...d) || 1,
          u = [d[0] / n, d[1] / n];
        const far = Math.min(
          u[0] > 0 ? (W - 90 - w[0]) / u[0] : (90 - w[0]) / (u[0] || -1e-6),
          u[1] > 0 ? (H - 90 - w[1]) / u[1] : (90 - w[1]) / (u[1] || -1e-6),
        );
        m.end = [w[0] + u[0] * Math.max(far, 150), w[1] + u[1] * Math.max(far, 150)];
        m.at = st.t;
        st.say('THWIP!', w[0] + u[0] * 160, w[1] + u[1] * 160 + 60, 60, 0.7);
      }
      const go = clamp((st.t - m.at) / 0.22),
        e = mid(w, m.end, go),
        L = dist(w, e),
        dir = aim(w, e),
        wave = [[], []];
      for (let i = 0; i <= 40; i++) {
        const x = (L * i) / 40,
          y = Math.sin(i * 0.8) * 5,
          sag = Math.sin((i / 40) * PI) * 12;
        wave[0].push([x, y + sag]);
        wave[1].push([x, -y + sag]);
      }
      const o = { ...a, k: a.leaving ? a.k : 1, pencil: false, alpha: a.leaving ? a.k : 1 };
      sketch(
        st.ctx,
        wave.map(q => path(q, { calm: true })),
        { x: w[0], y: w[1], s: 1, a: dir },
        o,
      );
      if (go >= 1)
        sketch(
          st.ctx,
          a.shape.s,
          { x: e[0], y: e[1], s: 190 },
          { ...o, k: a.leaving ? a.k : clamp((st.t - m.at - 0.22) / 0.35) },
        );
    },
  },

  peace: {
    name: 'Peace',
    icon: '✌️',
    how: 'Two fingers apart. Flowers grow and a butterfly comes.',
    make: r => ({
      f: [flower(r), flower(r)],
      n: [between(r, 0.8, 1.3), between(r, 0.8, 1.3)],
    }),
    draw(st, h, a) {
      [
        [6, 8],
        [10, 12],
      ].forEach(([q, w], i) => {
        const dir = aim(h.p[q], h.p[w]),
          t = h.p[w],
          L = a.shape.n[i] * h.S,
          lean = Math.sin(st.t * 2 + i * 2) * 0.12,
          end = [t[0] + Math.cos(dir + lean) * L, t[1] + Math.sin(dir + lean) * L],
          m = mid(t, end),
          side = [-Math.sin(dir) * 26, Math.cos(dir) * 26];
        sketch(
          st.ctx,
          [
            curve([t, [m[0] + side[0] * 0.4, m[1] + side[1] * 0.4], end]),
            curve(
              [
                m,
                [m[0] + side[0] * 1.4, m[1] + side[1] * 1.4 - 12],
                [m[0] + side[0] * 2.2, m[1] + side[1] * 2.2 - 6],
                [m[0] + side[0] * 1.2, m[1] + side[1] * 1.2 + 9],
              ],
              { closed: true, fill: '' },
            ),
          ],
          { x: 0, y: 0, s: 1 },
          { ...a, k: a.k * 2, seed: a.seed + i },
        );
        sketch(
          st.ctx,
          a.shape.f[i],
          { x: end[0], y: end[1], s: h.S * 0.42 * clamp(a.k * 2 - 0.7, 0.01, 1), a: lean * 3 + st.t * 0.15 },
          { ...a, k: clamp(a.k * 2 - 0.8), seed: a.seed + i + 5 },
        );
      });
      const c = palmOf(h),
        x = c[0] + Math.cos(st.t * 1.1) * h.S * 2.3,
        y = c[1] - h.S * 1.2 + Math.sin(st.t * 2.3) * h.S * 0.9,
        f = 0.25 + 0.75 * Math.abs(Math.sin(st.t * 11));
      const wing = d => [
        curve(
          [
            [0, 0],
            [d * 0.5 * f, -0.9],
            [d * f, -0.7],
            [d * 0.85 * f, -0.1],
          ],
          { closed: true, fill: '', hatch: 9 },
        ),
        curve(
          [
            [0, 0.05],
            [d * 0.7 * f, 0.1],
            [d * 0.6 * f, 0.65],
            [d * 0.2 * f, 0.55],
          ],
          { closed: true, fill: '' },
        ),
      ];
      sketch(
        st.ctx,
        [
          ...wing(-1),
          ...wing(1),
          oval(0, 0.05, 0.07, 0.4, { hatch: 3 }),
          curve([
            [0, -0.3],
            [-0.1, -0.6],
            [-0.25, -0.7],
          ]),
          curve([
            [0, -0.3],
            [0.1, -0.6],
            [0.25, -0.7],
          ]),
        ],
        { x, y, s: 44, a: Math.sin(st.t) * 0.4 },
        { ...a, pencil: false },
      );
    },
  },

  lucky: {
    name: 'Good luck',
    icon: '🤞',
    how: 'Cross your first two fingers.',
    make: r => ({
      s: [
        curve([
          [0, 0],
          [0.12, 0.7],
          [between(r, -0.1, 0.4), 1.4],
        ]),
        ...[0, 1, 2, 3].flatMap(i => {
          const c = Math.cos((i * PI) / 2 + 0.8),
            s = Math.sin((i * PI) / 2 + 0.8),
            q = heart(0, -0.52, 0.46).p.map(([x, y]) => [x, y]);
          return [
            { p: q.map(([x, y]) => [x * c - y * s, x * s + y * c]), closed: true, fill: '', hatch: 12 },
            line(0, 0, 0.55 * s, -0.55 * c),
          ];
        }),
      ],
    }),
    draw(st, h, a) {
      const t = mid(h.p[8], h.p[12]);
      sketch(st.ctx, a.shape.s, { x: t[0], y: t[1] - h.S * 1.25, s: h.S * 0.85, a: Math.sin(st.t * 1.8) * 0.18 }, a);
      if (every(st, a, 'sp', 0.35))
        st.add({
          x: t[0] + between(Math.random, -1.3, 1.3) * h.S,
          y: t[1] - h.S * between(Math.random, 0.2, 2.2),
          s: 13,
          life: 0.6,
          strokes: small.spark(),
        });
      if (every(st, a, 'say', 2.5)) st.say('GOOD LUCK!', t[0], t[1] - h.S * 2.7, 48, 1.6);
    },
  },

  ok: {
    name: 'Bubbles',
    icon: '👌',
    how: 'Make a ring to blow bubbles. Pop them with a finger.',
    make: () => ({}),
    draw(st, h, a) {
      const c = ringOf(h),
        r = Math.max(dist(h.p[6], h.p[3]) * 0.4, h.S * 0.22),
        blow = st.face?.pucker > 0.45;
      sketch(
        st.ctx,
        [
          oval(0, 0, 1, 1, { w: 1.3 }),
          curve([
            [-0.5, 0],
            [-0.2, 0.2 * Math.sin(st.t * 9)],
            [0.2, -0.2 * Math.sin(st.t * 9)],
            [0.5, 0],
          ]),
        ],
        { x: c[0], y: c[1], s: r },
        a,
      );
      if (a.k > 0.5 && every(st, a, 'b', blow ? 0.12 : 0.4))
        st.add({
          kind: 'bubble',
          x: c[0],
          y: c[1],
          vx: between(Math.random, -110, 110),
          vy: between(Math.random, -170, -60),
          sway: 60,
          g: -20,
          s: between(Math.random, 16, 52),
          life: between(Math.random, 2.2, 4),
          strokes: [
            oval(0, 0, 1, 1),
            curve([
              [-0.6, -0.2],
              [-0.45, -0.55],
              [-0.1, -0.72],
            ]),
            oval(0.45, 0.45, 0.08),
          ],
          end: b => pop(st, b),
        });
    },
  },

  pinch: {
    name: 'Balloon',
    icon: '🤏',
    how: 'Pinch, with the other fingers closed, to hold a balloon. Let go and it flies away.',
    make: r => ({
      s: [
        pick(r, [oval(0, -0.1, 0.85, 1.05, F), heart(0, -0.05, 1.05, F), star(0, 0, 1.25, { inner: 0.62, fill: '' })]),
        poly(
          [
            [0, 0.98],
            [-0.13, 1.2],
            [0.13, 1.2],
          ],
          F,
        ),
        curve([
          [-0.5, -0.3],
          [-0.38, -0.65],
          [-0.1, -0.8],
        ]),
      ],
    }),
    draw(st, h, a) {
      const c = ringOf(h),
        m = a.mem,
        s = h.S * 0.8,
        want = [c[0], c[1] - h.S * 2.7];
      m.b ??= [c[0], c[1] - 30];
      m.v ??= [0, 0];
      for (const i of [0, 1]) {
        m.v[i] += ((want[i] - m.b[i]) * 22 - m.v[i] * 3.2) * st.dt;
        m.b[i] += m.v[i] * st.dt;
      }
      const tilt = clamp((m.b[0] - c[0]) / 300, -0.6, 0.6),
        knot = [m.b[0] - Math.sin(tilt) * s * 1.2, m.b[1] + Math.cos(tilt) * s * 1.2];
      if (!a.leaving) {
        sketch(
          st.ctx,
          [curve([c, [mid(c, knot)[0] - m.v[0] * 0.05 + Math.sin(st.t * 3) * 9, mid(c, knot)[1]], knot])],
          { x: 0, y: 0, s: 1 },
          { ...a, pencil: false },
        );
        sketch(st.ctx, a.shape.s, { x: m.b[0], y: m.b[1], s, a: tilt }, a);
      } else if (!m.gone) {
        m.gone = true;
        st.add({
          kind: 'bubble',
          x: m.b[0],
          y: m.b[1],
          s,
          a: tilt,
          vy: -120,
          g: -260,
          sway: 90,
          life: 3.5,
          strokes: [
            ...a.shape.s,
            curve([
              [0, 1.2],
              [0.15, 1.8],
              [-0.1, 2.4],
              [0.1, 3],
            ]),
          ],
          end: () => {},
        });
      }
    },
  },

  yes: {
    name: 'Thumbs up',
    icon: '👍',
    how: 'Stars and applause.',
    make: () => ({}),
    draw(st, h, a) {
      const t = h.p[4];
      if (every(st, a, 's', 0.8)) {
        st.burst(t[0], t[1] - 20, 8, pick(Math.random, [small.star, small.star, small.heart]), 330, {
          g: 500,
          life: 1.1,
        });
        st.say(pick(Math.random, ['YES!', 'NICE!', 'GREAT!', 'BRAVO!']), t[0], t[1] - h.S * 1.1, 72, 0.75);
      }
      const b = 1 + 0.08 * Math.sin(st.t * 14),
        rays = [];
      for (let i = 0; i < 9; i++) {
        const q = -PI + (PI * i) / 8;
        rays.push(line(Math.cos(q) * 0.55, Math.sin(q) * 0.55, Math.cos(q) * 0.9, Math.sin(q) * 0.9));
      }
      sketch(st.ctx, rays, { x: t[0], y: t[1], s: h.S * b }, { ...a, pencil: false });
    },
  },

  no: {
    name: 'Thumbs down',
    icon: '👎',
    how: 'It starts to rain.',
    make: () => ({
      s: [
        cloud({ fill: '', hatch: 12 }),
        curve([
          [-0.6, -0.1],
          [-0.3, -0.3],
          [0, -0.1],
        ]),
        curve([
          [0.2, -0.2],
          [0.5, -0.4],
          [0.8, -0.15],
        ]),
      ],
    }),
    draw(st, h, a) {
      const c = [palmOf(h)[0], Math.max(90, Math.min(...h.p.map(q => q[1])) - h.S * 0.9)],
        x = c[0] + Math.sin(st.t) * 14;
      sketch(st.ctx, a.shape.s, { x, y: c[1], s: h.S * 1.15 }, a);
      if (a.k > 0.8 && every(st, a, 'r', 0.05))
        st.add({
          x: x + between(Math.random, -1.1, 1.1) * h.S,
          y: c[1] + h.S * 0.45,
          vy: 620,
          vx: -60,
          s: 15,
          life: 0.6,
          strokes: small.drop(),
        });
      if (every(st, a, 'l', 2.4)) {
        st.add({
          x: x + between(Math.random, -0.5, 0.5) * h.S,
          y: c[1] + h.S * 0.4,
          s: h.S * 1.4,
          life: 0.35,
          strokes: [
            poly(
              [
                [0, 0],
                [-0.35, 0.75],
                [-0.08, 0.7],
                [-0.3, 1.5],
                [0.35, 0.5],
                [0.05, 0.55],
                [0.3, 0],
              ],
              F,
            ),
          ],
        });
        st.say(pick(Math.random, ['BOOO!', 'NOPE', 'MEH...']), x, c[1] - h.S * 0.9, 54, 1);
      }
    },
  },

  car: {
    name: 'Hitchhike',
    icon: '👍➡️',
    how: 'Thumb to the side. A car drives by.',
    make: r => ({
      v: between(r, 330, 520),
      s: [
        pick(r, [
          curve(
            [
              [-1.5, 0.3],
              [-1.45, -0.15],
              [-0.9, -0.25],
              [-0.55, -0.75],
              [0.35, -0.78],
              [0.8, -0.25],
              [1.4, -0.12],
              [1.5, 0.3],
            ],
            { closed: true, fill: '' },
          ),
          poly(
            [
              [-1.5, 0.3],
              [-1.5, -0.85],
              [0.9, -0.85],
              [1.3, -0.2],
              [1.5, -0.15],
              [1.5, 0.3],
            ],
            F,
          ),
        ]),
        poly(
          [
            [-0.42, -0.6],
            [0.0, -0.62],
            [0.0, -0.25],
            [-0.65, -0.25],
          ],
          { hatch: 9 },
        ),
        poly(
          [
            [0.12, -0.62],
            [0.35, -0.6],
            [0.65, -0.25],
            [0.12, -0.25],
          ],
          { hatch: 9 },
        ),
        line(-1.4, 0.05, 1.4, 0.05),
        oval(1.38, 0.02, 0.08, 0.1, F),
      ],
    }),
    draw(st, h, a) {
      const m = a.mem,
        d = (m.d ??= h.p[4][0] > h.p[2][0] ? 1 : -1);
      m.x ??= d > 0 ? -190 : W + 190;
      m.x += d * a.shape.v * st.dt;
      if (m.x > W + 260 || m.x < -260) m.x = d > 0 ? -190 : W + 190;
      const y = H - 120 + Math.sin(st.t * 22) * 2.5,
        wheel = x => {
          const q = st.t * 9;
          return [
            oval(x, 0.34, 0.3, 0.3, F),
            oval(x, 0.34, 0.1),
            line(x + Math.cos(q) * 0.28, 0.34 + Math.sin(q) * 0.28, x - Math.cos(q) * 0.28, 0.34 - Math.sin(q) * 0.28),
          ];
        };
      sketch(st.ctx, [line(0, H - 58, W, H - 58)], { x: 0, y: 0, s: 1 }, { ...a, pencil: false });
      sketch(
        st.ctx,
        [...a.shape.s, ...wheel(-0.85), ...wheel(0.85)],
        { x: m.x, y, s: 95, fx: d },
        { ...a, pencil: false },
      );
      if (every(st, a, 'p', 0.16)) smoke(st, m.x - d * 150, y + 25, 13);
      if (Math.abs(m.x - h.p[4][0]) < 40 && every(st, a, 'h', 2)) st.say('HONK HONK!', m.x, y - 150, 56, 1.1);
    },
  },

  sword: {
    name: 'Sword',
    icon: '✊',
    how: 'Close your fist. Two swords can clash.',
    make: swordShape,
    draw(st, h, a) {
      const p = h.p,
        c = mid(mid(p[5], p[17]), mid(p[6], p[18]), 0.5),
        dir = aim(p[17], p[5]),
        m = a.mem;
      const tip = [c[0] + Math.cos(dir) * a.shape.L * h.S, c[1] + Math.sin(dir) * a.shape.L * h.S];
      h.blade = a.k > 0.8 ? [c, tip] : null;
      m.trail = [...(m.trail ?? []), tip].slice(-9);
      const L = m.trail.slice(1).reduce((s, q, i) => s + dist(q, m.trail[i]), 0);
      if (L > 260) {
        sketch(
          st.ctx,
          [
            curve(m.trail.filter((_, i) => i % 2 === 0)),
            curve(m.trail.filter((_, i) => i % 2 === 0).map(q => mid(q, c, 0.15))),
          ],
          { x: 0, y: 0, s: 1 },
          { ...a, pencil: false },
        );
        if (L > 420 && every(st, a, 'w', 0.5)) st.say(pick(Math.random, ['SWOOSH', 'SHING!']), tip[0], tip[1], 50, 0.5);
      }
      sketch(st.ctx, a.shape.s, { x: c[0], y: c[1], s: h.S, a: dir }, a);
      if (every(st, a, 'gl', 1.7)) {
        const q = mid(c, tip, 0.7);
        st.add({
          x: q[0],
          y: q[1],
          s: 24,
          life: 0.4,
          va: 3,
          strokes: [star(0, 0, 1, { points: 4, inner: 0.2, fill: '' })],
        });
      }
    },
  },

  magic: {
    name: 'Magic circle',
    icon: '✋',
    how: 'Open hand. Bring two open hands closer for a ball of energy.',
    make: r => ({
      n: 3 + Math.floor(r() * 4),
      marks: Array.from({ length: 12 }, () => pick(r, [0, 1, 2, 3])),
      v: between(r, 0.5, 1.1),
    }),
    draw(st, h, a) {
      const c = palmOf(h),
        q = st.t * a.shape.v,
        n = a.shape.n,
        marks = [];
      a.shape.marks.forEach((k, i) => {
        const g = (i * PI) / 6,
          x = Math.cos(g) * 1.31,
          y = Math.sin(g) * 1.31,
          d = 0.1;
        marks.push(
          [
            line(x - d, y - d, x + d, y + d),
            oval(x, y, d * 0.8),
            poly([
              [x, y - d],
              [x + d, y + d],
              [x - d, y + d],
            ]),
            path([
              [x - d, y],
              [x, y - d],
              [x, y + d],
              [x + d, y],
            ]),
          ][k],
        );
      });
      const tri = f =>
        Array.from({ length: n }, (_, i) => [
          Math.cos(f + (2 * PI * i) / n) * 1.12,
          Math.sin(f + (2 * PI * i) / n) * 1.12,
        ]);
      const o = { ...a, pencil: a.k < 1 },
        M = { x: c[0], y: c[1], s: h.S * 0.95 };
      sketch(st.ctx, [oval(0, 0, 1.5), oval(0, 0, 1.14), ...marks], { ...M, a: q }, o);
      sketch(st.ctx, [poly(tri(0)), poly(tri(PI / n))], { ...M, a: -q * 1.4 }, { ...o, seed: a.seed + 1 });
      if (every(st, a, 'sp', 0.12)) {
        const g = Math.random() * 2 * PI;
        st.add({
          x: c[0] + Math.cos(g) * h.S * 1.45,
          y: c[1] + Math.sin(g) * h.S * 1.45,
          vx: Math.cos(g + 1.2) * 190,
          vy: Math.sin(g + 1.2) * 190,
          s: 9,
          life: 0.6,
          strokes: small.spark(),
        });
      }
    },
  },

  candles: {
    name: 'Candles',
    icon: '🖖3️⃣',
    how: 'Three or four fingers. Blow them out.',
    make: () => ({}),
    draw(st, h, a) {
      const m = a.mem,
        tips = [8, 12, 16, 20, 4]
          .filter(i => dist(h.p[i], h.p[0]) > 1.35 * h.S || (i === 4 && dist(h.p[4], h.p[5]) > 0.6 * h.S))
          .slice(0, 4),
        f = st.face;
      if (f && f.pucker > 0.5 && !m.out) {
        m.out = st.t;
        st.say('FFFUUU', f.mouth[0], f.mouth[1] + f.w * 0.4, 46, 0.8);
        for (const i of tips) for (let q = 0; q < 3; q++) smoke(st, h.p[i][0], h.p[i][1] - 10 - q * 14);
      }
      if (m.out && st.t - m.out > 2.5) m.out = 0;
      tips.forEach((i, n) => {
        const [x, y] = h.p[i],
          base = aim(h.p[i - 1], h.p[i]) + PI / 2;
        sketch(
          st.ctx,
          [
            curve(
              [
                [-0.5, 0.3],
                [-0.42, -0.2],
                [0, -0.35],
                [0.42, -0.2],
                [0.5, 0.3],
                [0.3, 0.55],
                [0.15, 0.25],
                [-0.05, 0.6],
                [-0.25, 0.25],
              ],
              { closed: true, fill: '' },
            ),
            line(0, -0.3, 0.03, -0.6),
          ],
          { x, y, s: h.S * 0.22, a: base },
          { ...a, seed: a.seed + n },
        );
        if (!m.out)
          sketch(
            st.ctx,
            flame(st.t, n),
            { x, y: y - h.S * 0.1, s: h.S * 0.55 * clamp(a.k * 1.5 - 0.3, 0.01, 1) },
            { ...a, pencil: false, seed: a.seed + n + 9 },
          );
      });
    },
  },

  wand: {
    name: 'Magic wand',
    icon: '☝️➡️',
    how: 'Point sideways and wave.',
    make: r => ({ L: between(r, 1.6, 2.3), kind: pick(r, ['star', 'heart']) }),
    draw(st, h, a) {
      const p = h.p,
        dir = aim(p[5], p[8]),
        L = a.shape.L,
        tip = [p[8][0] + Math.cos(dir) * L * h.S, p[8][1] + Math.sin(dir) * L * h.S];
      sketch(
        st.ctx,
        [
          poly(
            [
              [-1, -0.07],
              [L - 0.1, -0.05],
              [L - 0.1, 0.05],
              [-1, 0.07],
            ],
            F,
          ),
          a.shape.kind === 'star'
            ? star(L + 0.15, 0, 0.42, { fill: '', from: st.t, hatch: 11 })
            : heart(L + 0.15, 0, 0.36, { fill: '', hatch: 11 }),
        ],
        { x: p[8][0], y: p[8][1], s: h.S, a: dir },
        a,
      );
      if (every(st, a, 'sp', Math.hypot(...h.v) > 250 ? 0.035 : 0.16))
        st.add({
          x: tip[0] + between(Math.random, -20, 20),
          y: tip[1] + between(Math.random, -20, 20),
          vx: between(Math.random, -60, 60),
          vy: between(Math.random, -40, 60),
          g: 160,
          va: 3,
          s: between(Math.random, 7, 19),
          life: 1,
          strokes: pick(Math.random, [small.spark, small.star])(),
        });
    },
  },

  ball: {
    name: 'Spinning ball',
    icon: '☝️',
    how: 'One finger up. Keep it balanced.',
    make: () => ({}),
    draw(st, h, a) {
      const t = h.p[8],
        m = a.mem,
        s = h.S * 0.75,
        q = st.t * 5;
      m.v = (m.v ?? 0) * Math.exp(-st.dt * 3) + h.v[0] * st.dt * 0.004;
      const lean = clamp(m.v, -0.5, 0.5),
        c = [t[0] + Math.sin(lean) * s, t[1] - Math.cos(lean) * s - 6 - Math.abs(Math.sin(st.t * 3)) * 5];
      const seam = f => {
        const x = Math.sin(f),
          front = Math.cos(f) > 0;
        return front
          ? [
              curve([
                [0, -0.98],
                [x * 0.75, -0.6],
                [x, 0],
                [x * 0.75, 0.6],
                [0, 0.98],
              ]),
            ]
          : [];
      };
      sketch(
        st.ctx,
        [
          oval(0, 0, 1, 1, { fill: '' }),
          curve([
            [-1, 0],
            [-0.4, 0.13],
            [0.4, 0.13],
            [1, 0],
          ]),
          ...[0, 1, 2, 3].flatMap(i => seam(q + (i * PI) / 2)),
        ],
        { x: c[0], y: c[1], s, a: lean + 0.15 },
        { ...a, pencil: a.k < 1 },
      );
      sketch(
        st.ctx,
        [oval(0, 0, 1.3, 0.3, { from: 0.3, turn: 1.1 }), oval(0, 0, 1.3, 0.3, { from: 3.5, turn: 0.9 })],
        { x: c[0], y: c[1], s, a: lean },
        { ...a, pencil: false },
      );
    },
  },

  tea: {
    name: 'Fancy tea',
    icon: '🤙☕',
    how: 'Only the little finger up.',
    make: r => ({
      s: [
        curve(
          [
            [0.72, -0.3],
            [1.15, -0.35],
            [1.15, 0.2],
            [0.55, 0.28],
          ],
          { w: 1.4 },
        ),
        curve(
          [
            [-0.8, -0.5],
            [-0.72, 0.1],
            [-0.4, 0.55],
            [0.4, 0.55],
            [0.72, 0.1],
            [0.8, -0.5],
          ],
          F,
        ),
        oval(0, -0.5, 0.8, 0.17, { fill: '', hatch: 7 }),
        curve([
          [-1.1, 0.6],
          [-0.6, 0.75],
          [0.6, 0.75],
          [1.1, 0.6],
        ]),
        ...(r() > 0.5
          ? [heart(0, 0.05, 0.22, { hatch: 5 })]
          : [
              curve([
                [-0.6, 0],
                [-0.3, 0.15],
                [0, 0],
                [0.3, 0.15],
                [0.6, 0],
              ]),
            ]),
      ],
    }),
    draw(st, h, a) {
      const c = mid(h.p[4], h.p[6]),
        d = h.p[17][0] > h.p[5][0] ? -1 : 1,
        x = c[0] + d * h.S * 0.75,
        y = c[1];
      sketch(st.ctx, a.shape.s, { x, y, s: h.S * 0.72, fx: -d, a: Math.sin(st.t * 1.4) * 0.06 }, a);
      const o = { ...a, pencil: false };
      [-0.35, 0, 0.35].forEach((q, i) =>
        sketch(
          st.ctx,
          [curve([0, 1, 2, 3, 4].map(k => [q + Math.sin(st.t * 3 + k * 1.5 + i) * 0.12, -0.8 - k * 0.24]))],
          { x, y, s: h.S * 0.72 },
          { ...o, seed: a.seed + i },
        ),
      );
      if (every(st, a, 's', 3))
        st.say(pick(Math.random, ['HOW LOVELY', 'INDEED', 'SIR...']), x, y - h.S * 1.9, 44, 1.6);
    },
  },

  ufo: {
    name: 'Alien',
    icon: '🖖',
    how: 'Split your fingers into a V. A UFO comes for you.',
    make: r => ({
      s: [
        curve(
          [
            [-0.55, -0.1],
            [-0.45, -0.6],
            [0, -0.8],
            [0.45, -0.6],
            [0.55, -0.1],
          ],
          F,
        ),
        oval(0, -0.38, 0.2, 0.22, F),
        oval(-0.08, -0.4, 0.05, 0.07, { hatch: 2 }),
        oval(0.08, -0.4, 0.05, 0.07, { hatch: 2 }),
        curve(
          [
            [-1.4, 0.1],
            [-0.7, -0.15],
            [0.7, -0.15],
            [1.4, 0.1],
            [0.7, 0.38],
            [-0.7, 0.38],
          ],
          { closed: true, fill: '', hatch: between(r, 12, 18) },
        ),
      ],
    }),
    draw(st, h, a) {
      const c = palmOf(h),
        x = c[0] + Math.sin(st.t * 1.3) * 50,
        y = Math.max(95, c[1] - h.S * 2.7) + Math.sin(st.t * 2.1) * 12,
        s = h.S * 0.95;
      sketch(
        st.ctx,
        [
          line(-0.5, 0.4, -1.1, 2.3),
          line(0.5, 0.4, 1.1, 2.3),
          ...[0, 1, 2].map(i => {
            const q = (st.t * 0.7 + i / 3) % 1;
            return oval(0, 2.3 - q * 1.8, 1.05 - q * 0.5, 0.13);
          }),
        ],
        { x, y, s },
        { ...a, pencil: false },
      );
      sketch(
        st.ctx,
        [
          ...a.shape.s,
          ...[-0.9, -0.45, 0, 0.45, 0.9].map((q, i) =>
            oval(q, 0.13, 0.08, 0.08, Math.floor(st.t * 5) % 5 === i ? { hatch: 2 } : F),
          ),
        ],
        { x, y, s, a: Math.sin(st.t * 1.7) * 0.1 },
        a,
      );
      if (every(st, a, 's', 2))
        st.say(pick(Math.random, ['BEEP BOOP', 'HELLO HUMAN', 'WIIIUUU']), x, y - h.S * 1.1, 42, 1.3);
    },
  },

  rude: {
    name: 'Censored',
    icon: '🖕',
    how: 'You know this one.',
    make: () => ({}),
    draw(st, h, a) {
      const p = h.p,
        b = Math.floor(st.t * 7),
        n = 26,
        s = [],
        top = p[12],
        bottom = p[9],
        c = mid(top, bottom),
        dir = aim(bottom, top),
        L = dist(top, bottom) * 0.72,
        r = rng(a.seed + b);
      for (let i = 0; i <= n; i++) s.push([-L + (2 * L * i) / n, (i % 2 ? 1 : -1) * h.S * between(r, 0.28, 0.42)]);
      sketch(
        st.ctx,
        [
          path(s, { w: 3.6 }),
          path(
            s.map(([x, y]) => [x + 5, -y]),
            { w: 3 },
          ),
        ],
        { x: c[0], y: c[1], s: 1, a: dir },
        { ...a, pencil: false },
      );
      if (every(st, a, 's', 0.7))
        st.say(
          pick(Math.random, ['#@%!', '$&*#!', 'BEEEP!', '%#@&!']),
          top[0] + between(Math.random, -90, 90),
          top[1] - 70,
          64,
          0.7,
        );
    },
  },
};

export function pop(st, b) {
  st.burst(b.x, b.y, 6, small.spark, 150, { s: 8, life: 0.3 });
}

// ---------- two hands ----------
const box = hs => {
  const x = hs.flatMap(h => [h.p[2][0], h.p[4][0], h.p[8][0]]),
    y = hs.flatMap(h => [h.p[2][1], h.p[4][1], h.p[8][1]]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
export const PAIRS = {
  heart: {
    name: 'Heart',
    icon: '🫶',
    how: 'Both hands in a heart.',
    make: () => ({}),
    draw(st, [h, g], a) {
      const c = mid(mid(h.p[8], g.p[8]), mid(h.p[4], g.p[4])),
        q = (st.t * 1.4) % 1,
        beat = 1 + 0.13 * Math.exp(-q * 7) + 0.08 * Math.exp(-Math.abs(q - 0.25) * 14),
        s = Math.max(dist(h.p[8], h.p[4]), 60) * 1.25;
      sketch(
        st.ctx,
        [
          heart(0, 0, 1, { fill: '', hatch: 14, w: 1.3 }),
          curve([
            [-0.65, -0.3],
            [-0.5, -0.6],
            [-0.25, -0.65],
          ]),
        ],
        { x: c[0], y: c[1], s: s * beat },
        a,
      );
      if (every(st, a, 'h', 0.13))
        st.add({
          x: c[0] + between(Math.random, -1, 1) * s,
          y: c[1],
          vx: between(Math.random, -120, 120),
          vy: between(Math.random, -300, -140),
          sway: 70,
          s: between(Math.random, 10, 32),
          life: 1.7,
          strokes: small.heart(),
        });
    },
  },

  energy: {
    name: 'Energy ball',
    icon: '🤲',
    how: 'Two open hands. Pull them apart to grow it, then close them to let it blow.',
    make: () => ({}),
    draw(st, [h, g], a) {
      const A = palmOf(h),
        B = palmOf(g),
        c = mid(A, B),
        m = a.mem,
        d = dist(A, B),
        b = Math.floor(st.t * 11),
        r = rng(b),
        scr = [];
      if (a.leaving) {
        if (!m.done && m.r) {
          m.done = true;
          st.say('BOOOM!', ...m.c, 130, 1.1);
          st.burst(...m.c, 16, small.star, 620, { s: 26, life: 0.9 });
          st.burst(...m.c, 8, small.puff, 260, { s: 40, grow: 1 });
        }
        return;
      }
      m.c = c;
      m.r = clamp(d * 0.33, 40, 230) * (1 + 0.05 * Math.sin(st.t * 17));
      for (let i = 0; i < 26; i++) {
        const q = i * 2.4 + r(),
          e = Math.sqrt(r()) * 0.85;
        scr.push([Math.cos(q) * e, Math.sin(q) * e]);
      }
      sketch(
        st.ctx,
        [oval(0, 0, 1, 1, { fill: '', from: r() * 6 }), curve(scr), oval(0, 0, 1.12, 1.08, { from: r() * 6, turn: 3 })],
        { x: c[0], y: c[1], s: m.r },
        { ...a, pencil: a.k < 1 },
      );
      [
        [h, 0],
        [g, 3],
      ].forEach(([q, n]) =>
        [8, 12, 16].forEach((i, j) => {
          if ((b + j + n) % 3)
            sketch(
              st.ctx,
              [bolt(...q.p[i], c[0] + (q.p[i][0] - c[0]) * 0.35, c[1] + (q.p[i][1] - c[1]) * 0.35, b + i + n, 0.25)],
              { x: 0, y: 0, s: 1 },
              { ...a, pencil: false, seed: a.seed + i + n },
            );
        }),
      );
    },
  },

  photo: {
    name: 'Photo',
    icon: '🖼️',
    how: 'Make a frame with both hands and hold it. It takes a pencil photo.',
    make: () => ({}),
    draw(st, hs, a) {
      const m = a.mem;
      if (a.leaving) return;
      const [x0, y0, x1, y1] = (m.box = (m.box ?? box(hs)).map((v, i) => v + (box(hs)[i] - v) * 0.25)),
        w = x1 - x0,
        y = y1 - y0,
        L = Math.min(w, y) * 0.22;
      m.from ??= st.t;
      const left = 1.8 - (st.t - m.from),
        c = (x, y, a, b) =>
          path(
            [
              [x + a * L, y],
              [x, y],
              [x, y + b * L],
            ],
            { w: 1.8 },
          );
      sketch(
        st.ctx,
        [
          c(x0, y0, 1, 1),
          c(x1, y0, -1, 1),
          c(x1, y1, -1, -1),
          c(x0, y1, 1, -1),
          line(x0 + w / 2 - 12, y0 + y / 2, x0 + w / 2 + 12, y0 + y / 2),
          line(x0 + w / 2, y0 + y / 2 - 12, x0 + w / 2, y0 + y / 2 + 12),
        ],
        { x: 0, y: 0, s: 1 },
        a,
      );
      if (!m.taken && left > 0) letters(st.ctx, String(Math.ceil(left / 0.6)), x0 + w / 2, y0 + y / 2 - 60, 80, a);
      if (!m.taken && left <= 0 && w > 60 && y > 60) {
        m.taken = true;
        st.flash = 1;
        st.say('CLICK!', x0 + w / 2, y1 + 60, 60);
        takePhoto(st, x0, y0, w, y);
      }
    },
  },

  binoculars: {
    name: 'Binoculars',
    icon: '👌👌',
    how: 'A ring in front of each eye.',
    make: () => ({}),
    draw(st, hs, a) {
      const [l, r] = hs.map(ringOf).sort((p, q) => p[0] - q[0]),
        c = mid(l, r),
        s = dist(l, r) / 2 || 60,
        q = Math.sin(st.t * 1.5) * 0.3;
      sketch(
        st.ctx,
        [
          poly(
            [
              [-0.3, -0.4],
              [0.3, -0.4],
              [0.3, 0.3],
              [-0.3, 0.3],
            ],
            { fill: '', hatch: 9 },
          ),
          ...[-1, 1].flatMap(d => [
            oval(d, 0, 0.78, 0.78, F),
            oval(d, 0, 0.58, 0.58, F),
            oval(d + q, 0.05, 0.2, 0.2, { hatch: 3 }),
            curve([
              [d - 0.35, -0.2],
              [d - 0.2, -0.4],
              [d + 0.02, -0.46],
            ]),
          ]),
        ],
        { x: c[0], y: c[1], s, a: aim(l, r) },
        a,
      );
      if (every(st, a, 's', 2.2))
        st.say(pick(Math.random, ['I SEE YOU', 'LAND HO!', 'INTERESTING...']), c[0], c[1] - s * 1.7, 50, 1.4);
    },
  },
};

// ---------- hand and face ----------
export const SHH = {
  name: 'Shhh',
  icon: '🤫',
  how: 'Finger on your lips.',
  make: () => ({}),
  draw(st, h, a) {
    const f = st.face;
    if (!f) return;
    const k = 1 + 0.05 * Math.sin(st.t * 5);
    letters(st.ctx, 'SHHHH...', f.mid[0], Math.max(70, f.top[1] - f.w * 0.35), 92 * k, a);
    sketch(
      st.ctx,
      [-1, 1].flatMap(d =>
        [0, 1, 2].map(i =>
          curve([
            [d * (0.35 + i * 0.13), -0.16],
            [d * (0.42 + i * 0.13), 0],
            [d * (0.35 + i * 0.13), 0.16],
          ]),
        ),
      ),
      { x: f.mouth[0], y: f.mouth[1], s: f.w, a: f.a },
      { ...a, pencil: false },
    );
  },
};

// ---------- pencil photos ----------
export function pencilPicture(src, x, y, w, h, outW, outH) {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const g = c.getContext('2d', { willReadFrequently: true });
  const gray = (p, i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
  g.drawImage(src, x, y, w, h, 0, 0, outW, outH);
  const sharp = g.getImageData(0, 0, outW, outH),
    d = sharp.data;
  // Blurred by making it small and big again: older Safari has no blur filter.
  const tiny = document.createElement('canvas');
  tiny.width = Math.max(1, Math.round(outW / 7));
  tiny.height = Math.max(1, Math.round(outH / 7));
  const tg = tiny.getContext('2d');
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(c, 0, 0, tiny.width, tiny.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(tiny, 0, 0, outW, outH);
  const soft = g.getImageData(0, 0, outW, outH).data;
  for (let i = 0; i < d.length; i += 4) {
    const s = gray(soft, i);
    let v = Math.min(1, (gray(d, i) + 4) / (s + 4));
    v = v ** 3.2 * (0.72 + 0.28 * Math.min(1, s / 110)) - Math.random() * 0.07;
    d[i] = 38 + 209 * v;
    d[i + 1] = 38 + 204 * v;
    d[i + 2] = 44 + 187 * v;
  }
  g.putImageData(sharp, 0, 0);
  return c;
}
function takePhoto(st, x, y, w, h) {
  if (!st.video) return;
  const W2 = 210,
    H2 = Math.round(clamp((210 * h) / w, 110, 230));
  const kx = st.video.width / W,
    ky = st.video.height / H;
  st.photos.push({
    pic: pencilPicture(st.video, x * kx, y * ky, w * kx, h * ky, W2, H2),
    x: x + w / 2,
    y: y + h / 2,
    s: Math.max(1, w / W2),
    a: 0,
    seed: newSeed(),
  });
  if (st.photos.length > 4) st.photos.shift();
}
export function drawPhotos(st) {
  st.photos.forEach((f, i) => {
    const k = 1 - Math.exp(-st.dt * 4),
      X = W - 135,
      Y = 140 + i * 165;
    f.x += (X - f.x) * k;
    f.y += (Y - f.y) * k;
    f.s += (0.72 - f.s) * k;
    f.a += ((i % 2 ? 0.07 : -0.08) - f.a) * k;
    const w = f.pic.width,
      h = f.pic.height;
    sketch(
      st.ctx,
      [
        poly(
          [
            [-w / 2 - 14, -h / 2 - 14],
            [w / 2 + 14, -h / 2 - 14],
            [w / 2 + 14, h / 2 + 44],
            [-w / 2 - 14, h / 2 + 44],
          ],
          F,
        ),
      ],
      { x: f.x, y: f.y, s: f.s, a: f.a },
      { t: st.t, seed: f.seed },
    );
    st.ctx.save();
    st.ctx.translate(f.x, f.y);
    st.ctx.rotate(f.a);
    st.ctx.scale(f.s, f.s);
    st.ctx.drawImage(f.pic, -w / 2, -h / 2);
    st.ctx.restore();
  });
  if (st.flash > 0) {
    st.ctx.save();
    st.ctx.globalAlpha = st.flash;
    st.ctx.fillStyle = '#fff';
    st.ctx.fillRect(0, 0, W, H);
    st.ctx.restore();
    st.flash -= st.dt * 4;
  }
}

// ---------- who is drawing what ----------
export class Hands {
  constructor(st, steady) {
    this.st = st;
    this.steady = steady;
    this.actors = new Map();
    this.old = [];
  }
  /** key: which hand (or 'pair'); def: what to draw, or null. */
  set(key, def, who) {
    let a = this.actors.get(key);
    if (a && a.def !== def) {
      a.leaving = true;
      this.old.push(a);
      if (this.old.length > 16) this.old.shift();
      this.actors.delete(key);
      a = null;
    }
    if (def && !a) {
      const seed = newSeed();
      this.actors.set(key, (a = { def, seed, k: 0, mem: {}, shape: def.make(rng(seed)) }));
      this.found?.(def);
    }
    if (a) a.who = who;
  }
  draw() {
    const { st } = this;
    for (const a of this.actors.values()) a.k = Math.min(1, a.k + st.dt / 0.75);
    for (const a of this.old) a.k -= st.dt / 0.22;
    this.old = this.old.filter(a => a.k > 0);
    for (const a of [...this.old, ...this.actors.values()]) {
      a.t = st.t;
      a.def.draw(st, a.who, a);
    }
    const bl = st.hands.map(h => h.blade).filter(Boolean);
    if (bl.length === 2) {
      const x = cross(...bl[0], ...bl[1]);
      if (x && st.t - (this.clash ?? -9) > 0.45) {
        this.clash = st.t;
        st.burst(...x, 10, small.spark, 420, { s: 13, life: 0.45, g: 700 });
        st.say(pick(Math.random, ['CLANG!', 'CLASH!', 'TING!']), x[0], x[1] - 70, 70, 0.6);
      }
    }
    for (const h of st.hands)
      for (const b of st.bits)
        if (b.kind === 'bubble' && b.age > 0.5 && h.sign !== 'ok' && dist(h.p[8], [b.x, b.y]) < b.s + 14) {
          b.life = 0;
          b.end = null;
          pop(st, b);
          st.say('POP', b.x, b.y, 34, 0.4);
        }
  }
}
function cross(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]],
    s = [d[0] - c[0], d[1] - c[1]],
    q = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(q) < 1e-6) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / q,
    u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / q;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a[0] + t * r[0], a[1] + t * r[1]] : null;
}
export { small, smoke, flower, cloud, flame, every, mid, aim, handSize };
