const test = require('node:test');
const assert = require('node:assert/strict');
const Curve = require('../src/curve.js');
const T = require('../src/tools.js');
const { list } = require('../src/exercises.js');

test('every figure stays inside the drawing', () => {
  for (const type of list) for (let seed = 1; seed <= 100; seed++) {
    const { figure } = type.build(T.createRng(seed));
    if (!figure) continue;
    const svg = Curve.draw(figure);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/, `${type.id} ${seed}`);
    for (const [, x, y] of svg.matchAll(/(-?[\d.]+),(-?[\d.]+)/g))
      assert.ok(x >= 0 && x <= 560 && y >= 0 && y <= 200, `${type.id} ${seed}: ${x},${y}`);
  }
});

test('the shaded area follows the request', () => {
  const two = Curve.draw({ dist: 'normal', shade: [[-Infinity, -2], [2, Infinity]], marks: [-2, 2] });
  assert.equal(two.match(/class="area"/g).length, 2);
  assert.match(two, />−2<\/text>/);
});
