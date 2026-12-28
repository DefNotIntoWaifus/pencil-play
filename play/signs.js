// Which sign is a hand making? Works from the 21 hand points, in any direction.
//   w: points in 3D (to see which fingers are stretched)   p: points on the picture (for up / down / sideways)
const sub = (a, b) => a.map((v, i) => v - b[i]);
const len = v => Math.hypot(...v);
export const dist = (a, b) => len(sub(a, b));
const angle = (u, v) => {
  const c = u.reduce((s, a, i) => s + a * v[i], 0) / (len(u) * len(v) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

/** Size of the hand on the picture. */
export const handSize = p => Math.max(dist(p[0], p[9]), dist(p[0], p[5]), dist(p[0], p[17]), 1.5 * dist(p[5], p[17]));

export function fingers(w) {
  const palm = dist(w[0], w[9]);
  const up = m =>
    angle(sub(w[m + 1], w[m]), sub(w[m + 3], w[m + 2])) < 60 && dist(w[m + 3], w[0]) > 1.08 * dist(w[m + 1], w[0]);
  const thumb =
    angle(sub(w[3], w[2]), sub(w[4], w[3])) < 50 &&
    dist(w[4], w[5]) > 0.52 * palm &&
    dist(w[4], w[17]) > 1.03 * dist(w[3], w[17]);
  return [thumb, up(5), up(9), up(13), up(17)];
}

export function readSign(w, p) {
  const palm = dist(w[0], w[9]),
    size = handSize(p);
  const [t, i, m, r, l] = fingers(w),
    key = [t, i, m, r, l].map(Number).join('');
  const spread = (a, b) => angle(sub(w[a + 3], w[a]), sub(w[b + 3], w[b]));

  const touching = dist(p[4], p[8]) < 0.32 * size && dist(w[4], w[8]) < 0.5 * palm;
  if (touching && dist(w[8], w[0]) > 1.02 * palm) return m + r + l >= 2 ? 'ok' : 'pinch';

  switch (key) {
    case '11000':
      return 'gun';
    case '11100':
      return spread(5, 9) < 14 ? 'gun' : 'candles';
    case '01000':
      return p[8][1] - p[5][1] < -0.8 * dist(p[8], p[5]) ? 'ball' : 'wand';
    case '10001':
      return 'phone';
    case '01001':
      return 'rock';
    case '11001':
      return 'web';
    case '00100':
      return 'rude';
    case '00001':
      return 'tea';
    case '01110':
      return 'candles';
    case '00000':
      return 'sword';
    case '01100': {
      const across = sub(w[17], w[5]),
        l2 = len(across);
      const side = q => sub(q, w[5]).reduce((s, v, k) => s + v * across[k], 0) / l2;
      if (side(w[8]) > side(w[12]) + 0.02 * palm) return 'lucky';
      return spread(5, 9) > 11 ? 'peace' : null;
    }
    case '01111':
    case '11111': {
      const mr = spread(9, 13);
      if (mr > 16 && mr > 1.5 * Math.max(spread(5, 9), spread(13, 17))) return 'ufo';
      return t ? 'magic' : 'candles';
    }
    case '10000': {
      const y = (p[4][1] - p[2][1]) / (dist(p[4], p[2]) || 1);
      return y < -0.6 ? 'yes' : y > 0.6 ? 'no' : 'car';
    }
    case '00111':
    case '10111':
      return 'ok';
  }
  return null;
}

/** Signs made with both hands. a and b: {p, sign}; face may be missing. */
export function readPair(a, b, face) {
  const s = (handSize(a.p) + handSize(b.p)) / 2,
    near = (i, d) => dist(a.p[i], b.p[i]) < d * s;
  const tips = (a.p[8][1] + b.p[8][1]) / 2,
    thumbs = (a.p[4][1] + b.p[4][1]) / 2;
  if (near(8, 0.5) && near(4, 0.5) && thumbs - tips > 0.4 * s) return 'heart';
  if (a.sign === 'gun' && b.sign === 'gun') {
    const up = h => (h.p[4][1] - h.p[2][1]) / (dist(h.p[4], h.p[2]) || 1);
    if (up(a) * up(b) < -0.15) return 'photo';
  }
  if (face && [a, b].every(h => h.sign === 'ok' || h.sign === 'pinch')) {
    const eyes = [face.eyeL, face.eyeR],
      ring = h => [(h.p[4][0] + h.p[8][0]) / 2, (h.p[4][1] + h.p[8][1]) / 2];
    if ([a, b].every(h => Math.min(...eyes.map(e => dist(e, ring(h)))) < 0.45 * face.w)) return 'binoculars';
  }
  if (a.sign === 'magic' && b.sign === 'magic') {
    const d = dist(a.p[9], b.p[9]);
    if (d < 4 * s && Math.abs(a.p[9][1] - b.p[9][1]) < 1.3 * s) return 'energy';
  }
  return null;
}

/** Waits until a sign is steady, so drawings do not flicker. */
export class Steady {
  constructor(start = 3, stop = 5) {
    this.start = start;
    this.stop = stop;
    this.sign = null;
    this.next = null;
    this.n = 0;
  }
  reset() {
    this.sign = this.next = null;
    this.n = 0;
  }
  update(raw) {
    if (raw === this.sign) {
      this.n = 0;
      this.next = raw;
      return this.sign;
    }
    this.n = raw === this.next ? this.n + 1 : 1;
    this.next = raw;
    if (this.n >= (raw === null ? this.stop : this.start)) {
      this.sign = raw;
      this.n = 0;
    }
    return this.sign;
  }
}
