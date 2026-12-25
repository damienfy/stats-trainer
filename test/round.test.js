const test = require('node:test');
const assert = require('node:assert/strict');
const Round = require('../src/round.js');
const T = require('../src/tools.js');
const { TOPICS, list } = require('../src/exercises.js');

test('a topic round has five questions of that topic and no early repeat', () => {
  for (const { id } of TOPICS) for (let seed = 1; seed <= 200; seed++) {
    const round = Round.plan(list, {}, id, T.createRng(seed).next);
    const available = list.filter((e) => e.topic === id).length;
    assert.equal(round.length, 5);
    assert.ok(round.every((e) => e.topic === id));
    assert.equal(new Set(round).size, Math.min(5, available));
    assert.ok(round.every((e, i) => e !== round[i - 1]));
  }
});

test('a mixed round leans towards the weak topic', () => {
  const bad = { right: 0, total: 10, recent: Array(10).fill(0) };
  const good = { right: 10, total: 10, recent: Array(10).fill(1) };
  const scores = Object.fromEntries(TOPICS.map((t) => [t.id, t.id === 'tests' ? bad : good]));
  const rng = T.createRng(3);
  let weak = 0;
  for (let i = 0; i < 400; i++) weak += Round.plan(list, scores, 'all', rng.next).filter((e) => e.topic === 'tests').length;
  assert.ok(weak / 2000 > 0.35, String(weak / 2000));
});
