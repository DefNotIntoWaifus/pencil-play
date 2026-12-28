import test from 'node:test';
import assert from 'node:assert/strict';
import { nameShape, bodyPose } from './modes.js';
import { heart, star, poly, oval } from './pencil.js';
const shaky = (p, n = 0, s = 160) => {
  const q = p.flatMap((a, i) =>
    i ? Array.from({ length: 6 }, (_, k) => [0, 1].map(j => p[i - 1][j] + ((a[j] - p[i - 1][j]) * (k + 1)) / 6)) : [a],
  );
  return q.map(([x, y], i) => [600 + x * s + Math.sin(i * 2.1 + n) * 7, 350 + y * s + Math.cos(i * 1.7 + n) * 7]);
};
const spiral = Array.from({ length: 40 }, (_, i) => {
  const k = i / 39,
    a = 17 * k;
  return [Math.cos(a) * k, Math.sin(a) * k];
});
for (const [name, p] of Object.entries({
  sun: oval(0, 0, 1, 0.85).p,
  heart: heart(0, 0, 1).p,
  tree: poly([
    [0, -1],
    [0.9, 0.7],
    [-1, 0.8],
  ]).p,
  house: poly([
    [-1, -0.9],
    [1, -1],
    [1, 0.9],
    [-1, 1],
  ]).p,
  star: star(0, 0, 1).p,
  bolt: [
    [0.35, -1],
    [-0.4, 0.15],
    [0.3, -0.05],
    [-0.25, 1],
  ],
  sea: Array.from({ length: 30 }, (_, i) => [i / 15 - 1, Math.sin((i / 29) * 6 * Math.PI) * 0.22]),
  snail: spiral,
}))
  test(`a shaky ${name} is recognised`, () => {
    for (const n of [0, 1, 2]) {
      assert.equal(nameShape(shaky(p, n)), name);
      assert.equal(nameShape(shaky(p, n).reverse()), name, 'backwards');
    }
  });
test('scribbles, straight lines and dots stay as drawn', () => {
  assert.equal(
    nameShape(
      shaky([
        [-1, 0],
        [1, 0.1],
      ]),
    ),
    null,
  );
  assert.equal(
    nameShape(
      shaky([
        [0, -1],
        [0, 1],
      ]),
    ),
    null,
  );
  assert.equal(
    nameShape(
      shaky([
        [0.3, -1],
        [-0.3, 1],
      ]),
    ),
    null,
  );
  assert.equal(nameShape(shaky(oval(0, 0, 1).p, 0, 10)), null);
  assert.equal(
    nameShape(
      shaky([
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [0, 1],
        [0, -1],
        [0.6, 0.4],
      ]),
    ),
    null,
  );
});
const body = arms => {
  const b = Array.from({ length: 33 }, () => [640, 200, 0.9]);
  Object.assign(b, {
    0: [640, 180, 1],
    2: [655, 165, 1],
    5: [625, 165, 1],
    7: [680, 175, 1],
    8: [600, 175, 1],
    9: [650, 205, 1],
    10: [630, 205, 1],
    11: [730, 300, 1],
    12: [550, 300, 1],
    23: [700, 580, 1],
    24: [580, 580, 1],
    25: [705, 700, 0.9],
    26: [575, 700, 0.9],
    27: [705, 800, 0.2],
    28: [575, 800, 0.2],
  });
  const [e, h] = arms;
  b[13] = [640 + e[0], e[1], 1];
  b[14] = [640 - e[0], e[1], 1];
  b[15] = [640 + h[0], h[1], 1];
  b[16] = [640 - h[0], h[1], 1];
  return b;
};
test('body poses', () => {
  assert.equal(
    bodyPose(
      body([
        [150, 180],
        [170, 50],
      ]),
    ),
    'party',
  );
  assert.equal(
    bodyPose(
      body([
        [230, 305],
        [370, 300],
      ]),
    ),
    'wings',
  );
  assert.equal(
    bodyPose(
      body([
        [230, 310],
        [220, 170],
      ]),
    ),
    'flex',
  );
  assert.equal(
    bodyPose(
      body([
        [210, 440],
        [90, 560],
      ]),
    ),
    'cape',
  );
  assert.equal(
    bodyPose(
      body([
        [110, 430],
        [120, 560],
      ]),
    ),
    'bones',
  );
});
