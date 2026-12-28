import test from 'node:test';
import assert from 'node:assert/strict';
import { match, InStep } from './tracking.js';
import { AirDrawing } from './modes.js';
import { Steady } from './signs.js';
import { videoType, fileName } from './save.js';

test('two hands keep their places, whatever order they are found in', () => {
  const a = { at: [400, 300] },
    b = { at: [560, 300] };
  assert.deepEqual(
    match(
      [a, b],
      [
        { at: [500, 300], size: 80 },
        { at: [410, 300], size: 80 },
      ],
    ),
    [b, a],
  );
  assert.deepEqual(
    match(
      [a],
      [
        { at: [1200, 300], size: 80 },
        { at: [410, 300], size: 80 },
      ],
    ),
    [null, a],
  );
});
test('the page follows the server, but not right after a click', () => {
  const s = new InStep(1);
  assert.ok(s.mayFollow(5));
  s.sent();
  assert.ok(!s.mayFollow(100));
  s.answered(100);
  assert.ok(!s.mayFollow(100.5));
  assert.ok(s.mayFollow(101));
});
const pinching = (id, x, y, gap = 10) => ({
  id,
  p: Array.from({ length: 21 }, (_, i) =>
    i === 4 ? [x, y] : i === 8 ? [x + gap, y] : i ? [x, y + 100] : [x, y + 200],
  ),
});
test('two hands draw two separate lines, in any order', () => {
  const st = { t: 0, add() {}, burst() {} },
    air = new AirDrawing(st);
  for (let i = 0; i < 20; i++) {
    const both = [pinching(1, 200, 100 + i * 12), pinching(2, 900, 100 + i * 12)];
    air.hands(i % 2 ? both : both.reverse());
  }
  assert.equal(air.pens.size, 2);
  for (let i = 0; i < 4; i++) air.hands([pinching(1, 200, 340, 90), pinching(2, 900, 340, 90)]);
  assert.equal(air.lines.length, 2);
  for (const l of air.lines) {
    const xs = l.p.map(q => q[0]);
    assert.ok(Math.max(...xs) - Math.min(...xs) < 20);
  }
});
test('a hand that leaves finishes its line', () => {
  const air = new AirDrawing({ t: 0, add() {}, burst() {} });
  for (let i = 0; i < 20; i++) air.hands([pinching(1, 200, 100 + i * 12)]);
  air.hands([]);
  assert.equal(air.pens.size, 0);
  assert.equal(air.lines.length, 1);
});
test('reset forgets a half-seen sign', () => {
  const s = new Steady();
  s.update('gun');
  s.update('gun');
  s.reset();
  assert.equal(s.update('gun'), null);
});
test('picks a video type the browser has, and names files by date', () => {
  assert.equal(videoType(undefined), null);
  assert.equal(videoType({ isTypeSupported: t => t === 'video/webm' })[1], 'webm');
  assert.equal(fileName('png', new Date(2027, 0, 5, 9, 3, 7)), 'pencil-play-2027-01-05-090307.png');
});
