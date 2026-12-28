import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, CARDS, ROUND, PER_SIGN, handDrawing } from './game.js';
import { SIGNS } from './doodles.js';
import { readSign } from './signs.js';
import { makeHand } from './testhand.js';

const setup = store => {
  const st = { t: 0, burst() {}, ctx: null };
  return [st, new Game(st, SIGNS, store)];
};
const hand = sign => ({ id: 1, sign, p: Array.from({ length: 21 }, () => [600, 300]) });
const run = (st, game, seconds, hands) => {
  for (const end = st.t + seconds; st.t < end; st.t += 1 / 30) {
    game.update(hands());
    game.tick();
  }
};

test('every card shows a hand that is read as that sign', () => {
  for (const [sign, [pose, o]] of Object.entries(CARDS)) {
    const h = makeHand(pose, o);
    assert.equal(readSign(h.w, h.p), sign);
    assert.ok(SIGNS[sign], sign);
    assert.ok(handDrawing(pose, o).every(s => s.p.every(q => q.every(Number.isFinite))));
  }
  assert.ok(!('rude' in CARDS));
});
test('an open hand starts it, right signs score, and the time runs out', () => {
  const saved = {},
    [st, game] = setup({ getItem: k => saved[k] ?? null, setItem: (k, v) => (saved[k] = v) });
  run(st, game, 1, () => []);
  assert.equal(game.state, 'wait');
  run(st, game, 1, () => [hand('magic')]);
  assert.equal(game.state, 'ready');
  run(st, game, 3.2, () => []);
  assert.equal(game.state, 'play');
  const first = game.card;
  run(st, game, 0.1, () => [hand(first)]);
  assert.equal(game.score, 1);
  assert.equal(game.shows(hand(first)), SIGNS[first]);
  run(st, game, 0.5, () => [hand(first)]);
  assert.equal(game.score, 1, 'one sign counts once');
  run(st, game, 1, () => []);
  assert.notEqual(game.card, first);
  run(st, game, ROUND, () => []);
  assert.equal(game.state, 'over');
  assert.equal(saved.best, '1');
});
test('a card that is too hard goes away without a point', () => {
  const [st, game] = setup();
  game.state = 'play';
  game.ends = 99;
  game.next();
  const card = game.card;
  run(st, game, PER_SIGN + 0.1, () => []);
  assert.notEqual(game.card, card);
  assert.equal(game.score, 0);
});
test('works when the browser does not allow saving', () => {
  const [, game] = setup({
    getItem() {
      throw new Error('no');
    },
  });
  assert.equal(game.best, 0);
});
