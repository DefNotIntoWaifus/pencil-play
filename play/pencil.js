// A small pencil. Shapes are lists of strokes; every stroke is redrawn with a new wobble
// several times a second, so the drawing "boils" like hand-made animation.
export const W = 1280,
  H = 720;
const INK = [38, 38, 44],
  PAPER = '#f7f2e7';
const BOIL = 8; // new wobbles per second

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (r, a, b) => a + r() * (b - a);
export const pick = (r, list) => list[Math.floor(r() * list.length)];
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function noise(a, b, c) {
  // -1..1, always the same for the same numbers
  let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 3, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

// ---------- strokes ----------
export const line = (x1, y1, x2, y2, o) => ({
  p: [
    [x1, y1],
    [x2, y2],
  ],
  ...o,
});
export const path = (p, o) => ({ p, ...o });
export const poly = (p, o) => ({ p: [...p, p[0]], closed: true, ...o });
export function curve(p, o = {}) {
  // smooth line through the points
  const q = o.closed ? [p[p.length - 1], ...p, p[0], p[1]] : [p[0], ...p, p[p.length - 1]],
    out = [];
  for (let i = 1; i < q.length - 2; i++)
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]];
      out.push(
        [0, 1].map(
          j =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  out.push(q[q.length - 2]);
  return { p: out, ...o };
}
export function oval(x, y, rx, ry = rx, o = {}) {
  // a person's circle: overlaps a bit at the end
  const p = [],
    from = o.from ?? -2,
    turn = o.turn ?? 6.7;
  const n = Math.max(10, Math.ceil((24 * Math.abs(turn)) / 6.3));
  for (let i = 0; i <= n; i++) {
    const a = from + (turn * i) / n,
      r = o.turn ? 1 : 1 + 0.05 * (i / n - 0.5);
    p.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]);
  }
  return { p, closed: !o.turn, ...o };
}
export function star(x, y, r, o = {}) {
  const p = [],
    n = o.points ?? 5,
    inner = o.inner ?? 0.45,
    a0 = o.from ?? -Math.PI / 2;
  for (let i = 0; i < n * 2; i++) {
    const a = a0 + (i * Math.PI) / n,
      q = i % 2 ? r * inner : r;
    p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
  }
  return poly(p, o);
}
export function heart(x, y, r, o = {}) {
  const p = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * 2 * Math.PI;
    p.push([
      x + r * Math.sin(a) ** 3,
      y - (r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 16,
    ]);
  }
  return { p, closed: true, ...o };
}
export function bolt(x1, y1, x2, y2, seed, size = 0.18, o = {}) {
  // a jagged line
  const p = [[x1, y1]],
    n = 7,
    dx = x2 - x1,
    dy = y2 - y1;
  for (let i = 1; i < n; i++) {
    const k = noise(seed, i, 5) * size;
    p.push([x1 + (dx * i) / n - dy * k, y1 + (dy * i) / n + dx * k]);
  }
  p.push([x2, y2]);
  return { p, ...o };
}

// ---------- drawing ----------
let grain = null;
function pencilInk(ctx, boil) {
  if (!grain) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'),
      d = g.createImageData(128, 128),
      r = rng(4);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = r();
      [d.data[i], d.data[i + 1], d.data[i + 2]] = INK;
      d.data[i + 3] = v < 0.16 ? 45 : v < 0.45 ? 170 : 255; // gaps where the paper shows through
    }
    g.putImageData(d, 0, 0);
    grain = ctx.createPattern(c, 'repeat');
  }
  grain.setTransform(new DOMMatrix().translate((boil * 37) % 128, (boil * 59) % 128));
  return grain;
}

function evenly(p, step) {
  // points at an even distance, so the wobble is even too
  const out = [p[0]];
  let left = step;
  for (let i = 1; i < p.length; i++) {
    let [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    let d = Math.hypot(bx - ax, by - ay);
    while (d >= left && d > 0) {
      ax += ((bx - ax) * left) / d;
      ay += ((by - ay) * left) / d;
      out.push([ax, ay]);
      d -= left;
      left = step;
    }
    left -= d;
    if (i === p.length - 1 || corner(p, i)) {
      out.push(p[i]);
      left = step;
    }
  }
  return out;
}
function corner(p, i) {
  const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
  const u = [b[0] - a[0], b[1] - a[1]],
    v = [c[0] - b[0], c[1] - b[1]];
  return u[0] * v[0] + u[1] * v[1] < 0.75 * Math.hypot(...u) * Math.hypot(...v);
}
const lengthOf = p => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return l;
};

function wobbly(p, seed, boil, amount) {
  return p.map(([x, y], i) => {
    const a = i >> 1,
      f = (i & 1) / 2;
    const n = k => (noise(seed, a, k) * (1 - f) + noise(seed, a + 1, k) * f) * amount;
    return [x + n(1) + n(boil * 2 + 3) * 0.8, y + n(2) + n(boil * 2 + 4) * 0.8];
  });
}
function trace(ctx, p, upTo = p.length) {
  ctx.beginPath();
  ctx.moveTo(...p[0]);
  for (let i = 1; i < upTo; i++) ctx.lineTo(...p[i]);
}

/** Draw strokes. m: {x, y, s: size, a: angle, fx/fy: -1 to mirror}. o.k: how much is drawn so far, 0..1. */
export function sketch(ctx, strokes, m, o = {}) {
  const k = clamp(o.k ?? 1);
  if (k <= 0 || !strokes.length || !(m.s > 0)) return;
  const seed = o.seed ?? 1,
    boil = Math.floor((o.t ?? 0) * BOIL) % 997;
  const c = Math.cos(m.a ?? 0),
    s = Math.sin(m.a ?? 0),
    fx = m.fx ?? 1,
    fy = m.fy ?? 1;
  const put = ([x, y]) => {
    x *= m.s * fx;
    y *= m.s * fy;
    return [m.x + x * c - y * s, m.y + x * s + y * c];
  };
  const items = strokes.map((st, i) => {
    const p = st.p.map(put),
      L = lengthOf(p),
      rough = clamp(L / 130, 0.35, 1); // small shapes: finer steps, less wobble
    return {
      st,
      rough,
      len: L + 12,
      p: wobbly(evenly(p, clamp(L / 16, 3, 11)), seed * 31 + i, boil, (st.calm ? 0.7 : 1.7) * rough),
    };
  });
  let ink = k * items.reduce((a, b) => a + b.len, 0),
    tip = null;
  for (const it of items) {
    it.done = k >= 1 ? 1 : clamp(ink / it.len);
    ink -= it.len;
    it.n = Math.ceil(it.done * (it.p.length - 1)) + 1;
    if (it.done > 0 && it.done < 1) tip = it.p[it.n - 1];
  }
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const alpha = o.alpha ?? 1;
  ctx.globalAlpha = alpha * 0.9;
  ctx.strokeStyle = PAPER; // light edge, so pencil shows on a dark room
  for (const it of items)
    if (it.done > 0 && !it.st.noEdge) {
      ctx.lineWidth = 8 + 3 * (it.st.w ?? 1);
      trace(ctx, it.p, it.n);
      ctx.stroke();
    }
  const lead = pencilInk(ctx, boil);
  items.forEach((it, i) => {
    if (it.done <= 0) return;
    const { st, p, n } = it,
      w = (st.w ?? 1) * (o.w ?? 1);
    if (st.fill !== undefined && it.done > 0.5) {
      ctx.globalAlpha = alpha * clamp(it.done * 2 - 1);
      ctx.fillStyle = st.fill || PAPER;
      trace(ctx, p);
      ctx.fill();
    }
    if (st.hatch && it.done > 0.6) shade(ctx, p, st.hatch, seed + i, boil, lead, alpha * clamp((it.done - 0.6) * 2.5));
    ctx.strokeStyle = lead;
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = 2.7 * w;
    trace(ctx, p, n);
    ctx.stroke();
    if (!st.calm) {
      // a second, looser line
      const q = wobbly(p, seed * 17 + i + 400, boil, 1.8 * it.rough);
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 1.4 * w;
      trace(ctx, q, n);
      ctx.stroke();
    }
  });
  if (tip && o.pencil !== false) pencil(ctx, tip[0], tip[1]);
  ctx.restore();
}

function shade(ctx, p, gap, seed, boil, lead, alpha) {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const step = gap === true ? 9 : gap,
    h = y1 - y0;
  if ((x1 - x0 + h) / step > 300) return;
  ctx.save();
  trace(ctx, p);
  ctx.closePath();
  ctx.clip();
  ctx.globalAlpha = alpha * 0.6;
  ctx.strokeStyle = lead;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = x0 - h, i = 0; x < x1; x += step, i++) {
    ctx.moveTo(x + noise(seed, i, boil) * 2, y1);
    ctx.lineTo(x + h + noise(seed, i, boil + 9) * 3, y0);
  }
  ctx.stroke();
  ctx.restore();
}

function pencil(ctx, x, y) {
  // the pencil that is doing the drawing
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.9);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#333';
  const part = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(q => ctx.lineTo(...q));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  part(
    [
      [0, 0],
      [17, -7],
      [17, 7],
    ],
    '#ead9b5',
  );
  part(
    [
      [0, 0],
      [6, -2.5],
      [6, 2.5],
    ],
    '#333',
  );
  part(
    [
      [17, -7],
      [78, -7],
      [78, 7],
      [17, 7],
    ],
    '#e7b53c',
  );
  part(
    [
      [78, -7],
      [90, -7],
      [90, 7],
      [78, 7],
    ],
    '#d98a86',
  );
  ctx.restore();
}

/** Hand lettering, one letter at a time. */
export function letters(ctx, text, x, y, size, o = {}) {
  const chars = [...text],
    k = clamp(o.k ?? 1),
    boil = Math.floor((o.t ?? 0) * BOIL) % 997,
    seed = o.seed ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.a ?? 0);
  ctx.font = `bold ${size}px "Bradley Hand","Segoe Print","Comic Sans MS",cursive`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const widths = chars.map(ch => ctx.measureText(ch).width),
    all = widths.reduce((a, b) => a + b, 0);
  const shown = Math.ceil(k * chars.length),
    lead = pencilInk(ctx, boil);
  for (const pass of [0, 1]) {
    let at = -all / 2;
    for (let i = 0; i < shown; i++) {
      ctx.save();
      ctx.translate(
        at + noise(seed, i, boil) * size * 0.02,
        noise(seed, i, boil + 5) * size * 0.03 + noise(seed, i, 1) * size * 0.06,
      );
      ctx.rotate(noise(seed, i, 2) * 0.09 + noise(seed, i, boil + 8) * 0.02);
      ctx.globalAlpha = o.alpha ?? 1;
      if (pass === 0) {
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = size * 0.26;
        ctx.strokeText(chars[i], 0, 0);
      } else {
        ctx.fillStyle = lead;
        ctx.fillText(chars[i], 0, 0);
        ctx.strokeStyle = lead;
        ctx.lineWidth = size * 0.035;
        ctx.strokeText(chars[i], size * 0.015, 0);
      }
      ctx.restore();
      at += widths[i];
    }
  }
  ctx.restore();
  return all;
}

/** A speech bubble with its tail pointing at (tx, ty). */
export function bubble(ctx, text, x, y, tx, ty, o = {}) {
  const size = o.size ?? 32,
    w = text.length * size * 0.33 + 34,
    h = size * 0.95 + 6;
  x = clamp(x, w + 10, W - w - 10);
  y = clamp(y, h + 10, H - h - 10);
  const a = Math.atan2(ty - y, tx - x),
    d = Math.hypot(tx - x, ty - y);
  const edge = da => [Math.cos(a + da) * w * 0.93, Math.sin(a + da) * h * 0.93];
  const reach = [Math.cos(a) * d * 0.8, Math.sin(a) * d * 0.8];
  const k = o.k ?? 1;
  sketch(
    ctx,
    [oval(0, 0, w, h, { fill: '' }), path([edge(-0.22), reach, edge(0.22)], { fill: '' })],
    { x, y, s: 1 },
    { ...o, k: k * 1.6 },
  );
  letters(ctx, text, x, y, size, { ...o, k: clamp(k * 2 - 0.8) });
}
