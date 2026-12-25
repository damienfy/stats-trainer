const test = require('node:test');
const assert = require('node:assert/strict');
const Scores = require('../src/scores.js');

const play = (topic, results, start = {}) => results.reduce((s, r) => Scores.record(s, topic, r), start);

test('record counts answers, keeps the last ten and leaves the original alone', () => {
  const before = play('a', Array(9).fill(true));
  const after = play('a', [false, true, false], before);
  assert.deepEqual([after.a.right, after.a.total, after.a.recent.length], [10, 12, 10]);
  assert.deepEqual(after.a.recent.slice(-3), [0, 1, 0]);
  assert.equal(before.a.total, 9);
});

test('weakest needs three answers and at least one mistake', () => {
  assert.equal(Scores.weakest({}, ['a', 'b']), null);
  assert.equal(Scores.weakest(play('a', [false, false]), ['a', 'b']), null);
  assert.equal(Scores.weakest(play('a', [true, true, true]), ['a', 'b']), null);
  const s = play('b', [false, true, false], play('a', [true, false, true]));
  assert.equal(Scores.weakest(s, ['a', 'b']), 'b');
});

test('weak topics are drawn more often, and no topic disappears', () => {
  const s = play('weak', Array(10).fill(false), play('strong', Array(10).fill(true)));
  const count = { strong: 0, weak: 0 };
  for (let i = 0; i < 1000; i++) count[Scores.drawTopic(s, ['strong', 'weak'], i / 1000)]++;
  assert.ok(count.weak > 3 * count.strong && count.strong > 50, JSON.stringify(count));
});

test('damaged storage is ignored', () => {
  for (const text of [null, '', 'oops', '3', '{"a":{"right":5,"total":2,"recent":[]}}', '{"a":1}'])
    assert.deepEqual(Scores.parse(text, ['a']), {});
  const s = play('a', [true, false]);
  assert.deepEqual(Scores.parse(JSON.stringify({ ...s, other: 1 }), ['a']), s);
});
