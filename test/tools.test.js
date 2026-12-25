const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/tools.js');

test('the same seed gives the same numbers', () => {
  const draw = (seed) => { const r = T.createRng(seed); return [r.next(), r.int(1, 100), r.normal()]; };
  assert.deepEqual(draw(42), draw(42));
  assert.notDeepEqual(draw(42), draw(43));
});

test('random helpers stay in range and normal draws are standard', () => {
  const r = T.createRng(1);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    seen.add(r.int(1, 6));
    const s = r.step(0.1, 0.7, 0.1);
    assert.ok(s >= 0.1 && s <= 0.7 && String(s).length <= 3, `bad step ${s}`);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
  const xs = Array.from({ length: 50000 }, r.normal);
  const mean = xs.reduce((a, b) => a + b) / xs.length;
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
  assert.ok(Math.abs(mean) < 0.02 && Math.abs(variance - 1) < 0.03);
});

test('numbers are formatted without trailing zeros', () => {
  assert.equal(T.fmt(0.5), '0.5');
  assert.equal(T.fmt(-2.34567), '−2.3457');
  assert.equal(T.fmt(-0.00001), '0');
  assert.equal(T.fmtB(-2), '(−2)');
  assert.equal(T.round(1.005, 2), 1.01);
  assert.equal(T.round(1e-7, 6), 0);
});

test('answers can use commas, percentages, fractions and a real minus sign', () => {
  for (const [text, value] of [['0.25', 0.25], ['0,25', 0.25], [' .25 ', 0.25], ['25%', 0.25],
    ['1/4', 0.25], ['−3', -3], ['-1.5', -1.5], ['12.', 12]]) assert.equal(T.parseAnswer(text), value, text);
  for (const text of ['', 'abc', '1/0', '1.2.3', '1e5', '3 apples']) assert.ok(Number.isNaN(T.parseAnswer(text)), text);
});

test('the bar over X and x does not depend on the font', () => {
  assert.match(T.toHtml('X̄ and x̄'), /class="bar">X<.*class="bar low">x</);
});

test('markup is escaped before it becomes HTML', () => {
  assert.equal(T.toHtml('a < b & x_{1}^{2}'), 'a &lt; b &amp; x<sub>1</sub><sup>2</sup>');
  assert.match(T.toHtml('[[*n*|Σx_{i}]]'), /class="frac"><span><i>n<\/i><\/span>.*Σx<sub>i<\/sub>/);
});
