// The game: copy the sign on the card before the time runs out.
import { W, H, clamp, curve, oval, poly, line, star, sketch, letters } from './pencil.js';
import { small, newSeed } from './doodles.js';
import { makeHand } from './testhand.js';

export const ROUND = 45,
  PER_SIGN = 8,
  CHEER = 1.1; // seconds
/** Sign, and how the made-up hand on the card is held. */
export const CARDS = {
  gun: ['gun', { turn: 60 }],
  phone: ['phone', { turn: -30 }],
  rock: ['rock'],
  web: ['web'],
  peace: ['peace'],
  lucky: ['lucky'],
  ok: ['ok'],
  pinch: ['pinch'],
  yes: ['thumb', { turn: 40 }],
  no: ['thumb', { turn: 220 }],
  sword: ['sword'],
  candles: ['four'],
  wand: ['point', { turn: 85 }],
  ball: ['point'],
  tea: ['tea'],
  ufo: ['ufo'],
};

/** Outlines of a hand in this pose, about 2 units high, for sketch(). */
export function handDrawing(pose, o = {}) {
  const { p } = makeHand(pose, { ...o, x: 0, y: 0, size: 1 });
  const xs = p.map(q => q[0]),
    ys = p.map(q => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const at = p.map(([x, y]) => [x - cx, y - cy]);
  const finger = (ids, r) => {
    // a sausage around the finger bones
    const q = ids.map(i => at[i]),
      left = [],
      right = [];
    q.forEach((c, i) => {
      const a = q[Math.max(0, i - 1)],
        b = q[Math.min(q.length - 1, i + 1)],
        n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const side = [(-(b[1] - a[1]) / n) * r, ((b[0] - a[0]) / n) * r];
      left.push([c[0] + side[0], c[1] + side[1]]);
      right.unshift([c[0] - side[0], c[1] - side[1]]);
    });
    const e = q[q.length - 1],
      d = q[q.length - 2],
      n = Math.hypot(e[0] - d[0], e[1] - d[1]) || 1;
    const tip = [e[0] + ((e[0] - d[0]) / n) * r, e[1] + ((e[1] - d[1]) / n) * r];
    return curve([...left, tip, ...right], { closed: true, fill: '' });
  };
  const palm = curve(
    [0, 1, 5, 9, 13, 17].map(i => {
      const c = [(at[0][0] + at[9][0]) / 2, (at[0][1] + at[9][1]) / 2];
      return [c[0] + (at[i][0] - c[0]) * 1.15, c[1] + (at[i][1] - c[1]) * 1.15];
    }),
    { closed: true, fill: '' },
  );
  const fingers = [17, 13, 9, 5].map(m => finger([m, m + 1, m + 2, m + 3], 0.12));
  return [palm, ...fingers, finger([1, 2, 3, 4], 0.13)];
}

const shuffled = (list, random) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export class Game {
  /** signs: SIGNS from doodles.js. store: remembers the best score (localStorage, or nothing). */
  constructor(st, signs, store, random = Math.random) {
    this.st = st;
    this.signs = signs;
    this.store = store;
    this.random = random;
    this.best = 0;
    try {
      this.best = Number(store?.getItem('best')) || 0;
    } catch {
      /* storage is switched off */
    }
    this.reset();
  }

  reset() {
    this.state = 'wait';
    this.open = null;
    this.score = 0;
    this.deck = [];
    this.card = null;
    this.winner = null;
  }

  /** Called for every new camera picture. */
  update(hands) {
    const t = this.st.t,
      open = hands.some(h => h.sign === 'magic');
    if (this.state === 'wait' || this.state === 'over') {
      if (!open || (this.state === 'over' && t - this.since < 1.5)) this.open = null;
      else if (t - (this.open ??= t) > 0.8) {
        this.reset();
        this.state = 'ready';
        this.since = t;
      }
    } else if (this.state === 'play' && !this.winner) {
      const h = hands.find(q => q.sign === this.card);
      if (h) this.hit(h);
    }
  }

  hit(h) {
    this.score++;
    this.winner = h.id;
    this.until = this.st.t + CHEER;
    const [x, y] = h.p[9];
    this.st.burst(x, y, 10, small.star, 380, { g: 400, life: 1 });
  }

  next() {
    if (!this.deck.length)
      this.deck = shuffled(
        Object.keys(CARDS).filter(k => k !== this.card),
        this.random,
      );
    this.card = this.deck.pop();
    this.winner = null;
    this.shown = this.st.t;
    this.seed = newSeed();
    this.drawing = handDrawing(...CARDS[this.card]);
  }

  /** What a hand may show: only the sign that was just right. */
  shows(h) {
    return this.state === 'play' && this.winner === h.id ? this.signs[this.card] : null;
  }

  tick() {
    const t = this.st.t;
    if (this.state === 'ready' && t - this.since > 3) {
      this.state = 'play';
      this.ends = t + ROUND;
      this.next();
    }
    if (this.state !== 'play') return;
    if (this.winner ? t > this.until : t - this.shown > PER_SIGN) this.next();
    if (t > this.ends) {
      this.state = 'over';
      this.since = t;
      this.open = null;
      this.winner = null;
      this.record = this.score > this.best;
      if (this.record) {
        this.best = this.score;
        try {
          this.store?.setItem('best', String(this.best));
        } catch {
          /* storage is switched off */
        }
      }
    }
  }

  draw() {
    this.tick();
    const { st } = this,
      { ctx, t } = st,
      o = { t, pencil: false };
    if (this.state === 'ready')
      return void letters(ctx, String(Math.max(1, 3 - Math.floor(t - this.since))), W / 2, H / 2, 260, o);
    if (this.state === 'wait' || this.state === 'over') {
      const over = this.state === 'over';
      letters(ctx, over ? `${this.score} ${this.score === 1 ? 'SIGN' : 'SIGNS'}!` : 'COPY THE SIGN', W / 2, 130, 92, o);
      if (over && this.record) letters(ctx, 'NEW RECORD!', W / 2, 225, 56, o);
      else if (this.best) letters(ctx, `BEST: ${this.best}`, W / 2, 225, 46, o);
      letters(ctx, over ? 'OPEN HAND TO PLAY AGAIN' : 'SHOW AN OPEN HAND TO START', W / 2, H - 70, 46, o);
      if (this.open !== null)
        sketch(
          ctx,
          [oval(0, 0, 1, 1)],
          { x: W / 2, y: H - 160, s: 34 },
          { ...o, k: (t - this.open) / 0.8, pencil: true },
        );
      return;
    }
    // the card
    const k = clamp((t - this.shown) / 0.7),
      x = W - 190,
      y = 230;
    sketch(
      ctx,
      [
        poly(
          [
            [-150, -190],
            [150, -190],
            [150, 190],
            [-150, 190],
          ],
          { fill: '' },
        ),
      ],
      { x, y, s: 1, a: 0.03 },
      { ...o, seed: this.seed },
    );
    sketch(ctx, this.drawing, { x, y: y - 25, s: 105 }, { ...o, seed: this.seed, k, pencil: true });
    letters(ctx, this.signs[this.card].name.toUpperCase(), x, y + 160, 32, o);
    // time left for this card, and for the whole game
    const left = this.winner ? 1 : clamp(1 - (t - this.shown) / PER_SIGN),
      all = clamp((this.ends - t) / ROUND);
    if (left > 0)
      sketch(ctx, [line(-140, 0, -140 + 280 * left, 0, { w: 2.5 })], { x, y: y + 215, s: 1 }, { ...o, seed: 3 });
    if (all > 0)
      sketch(ctx, [line(40, 34, 40 + (W - 420) * all, 34, { w: 4 })], { x: 0, y: 0, s: 1 }, { ...o, seed: 4 });
    letters(ctx, String(Math.max(0, Math.ceil(this.ends - t))), 70, 80, 48, o);
    sketch(ctx, [star(0, 0, 1, { fill: '' })], { x: 70, y: H - 70, s: 34 }, { ...o, seed: 5 });
    letters(ctx, String(this.score), 145, H - 68, 72, o);
    if (this.winner) letters(ctx, 'YES!', x, y - 25, 100, o);
  }
}
