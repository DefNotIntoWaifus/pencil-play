import test from 'node:test';
import assert from 'node:assert/strict';
import { readSign, readPair, Steady } from './signs.js';
import { makeHand } from './testhand.js';
const read = (n, o) => {
  const h = makeHand(n, o);
  return readSign(h.w, h.p);
};

const ANY_WAY = {
  gun: 'gun',
  gun2: 'gun',
  phone: 'phone',
  rock: 'rock',
  web: 'web',
  rude: 'rude',
  tea: 'tea',
  candles: 'candles',
  candles3: 'candles',
  four: 'candles',
  sword: 'sword',
  peace: 'peace',
  lucky: 'lucky',
  ufo: 'ufo',
  magic: 'magic',
  ok: 'ok',
  pinch: 'pinch',
};
for (const [pose, sign] of Object.entries(ANY_WAY))
  test(`${pose} reads as ${sign}, either hand, any direction`, () => {
    for (const mirror of [false, true])
      for (const turn of [-90, -45, 0, 45, 90, 180])
        assert.equal(read(pose, { mirror, turn }), sign, `${mirror} ${turn}`);
  });
test('one finger: up is the ball, sideways is the wand', () => {
  assert.equal(read('point'), 'ball');
  assert.equal(read('point', { turn: 90 }), 'wand');
});
test('thumb: up, down and sideways differ', () => {
  assert.equal(read('thumb', { turn: 40 }), 'yes');
  assert.equal(read('thumb', { turn: 220 }), 'no');
  assert.equal(read('thumb', { turn: -45 }), 'car');
});
const hand = (n, o) => {
  const h = makeHand(n, o);
  return { ...h, sign: readSign(h.w, h.p) };
};
test('two hands: energy, photo, binoculars, heart, and two guns stay two guns', () => {
  assert.equal(readPair(hand('magic', { x: 500 }), hand('magic', { x: 800, mirror: true })), 'energy');
  assert.equal(readPair(hand('magic', { x: 150 }), hand('magic', { x: 1100, mirror: true })), null);
  assert.equal(readPair(hand('gun', { x: 400, turn: 45 }), hand('gun', { x: 800, turn: 225 })), 'photo');
  assert.equal(readPair(hand('gun', { x: 300, turn: -30, mirror: true }), hand('gun', { x: 900, turn: 30 })), null);
  const a = hand('ok', { x: 500 }),
    b = hand('ok', { x: 800, mirror: true }),
    ring = h => h.p[8];
  assert.equal(readPair(a, b, { eyeL: ring(a), eyeR: ring(b), w: 300 }), 'binoculars');
  assert.equal(readPair(a, b, null), null);
  const c = hand('gun', { x: 560 }),
    d = hand('gun', { x: 720, mirror: true });
  c.p[8] = [635, 300];
  d.p[8] = [645, 300];
  c.p[4] = [632, 420];
  d.p[4] = [648, 420];
  assert.equal(readPair(c, d), 'heart');
});
test('a sign must be steady before it counts', () => {
  const s = new Steady();
  assert.equal(s.update('gun'), null);
  assert.equal(s.update('gun'), null);
  assert.equal(s.update('gun'), 'gun');
  assert.equal(s.update('rock'), 'gun');
  assert.equal(s.update('gun'), 'gun');
  for (let i = 0; i < 4; i++) assert.equal(s.update(null), 'gun');
  assert.equal(s.update(null), null);
});
