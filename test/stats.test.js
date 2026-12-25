const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/stats.js');

const near = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${actual} should be within ${tol} of ${expected}`);

// Independent check: Simpson integration of the density.
function integrate(f, a, b, n = 20000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

test('mean, variance and sd use the n - 1 denominator', () => {
  near(S.mean([2, 4, 9]), 5);
  near(S.variance([2, 4, 9]), 13);
  near(S.sd([2, 4, 9]), Math.sqrt(13));
});

test('lnGamma matches factorials and Γ(1/2)', () => {
  near(S.lnGamma(6), Math.log(120));
  near(S.lnGamma(0.5), Math.log(Math.sqrt(Math.PI)));
});

test('normal quantiles match published tables', () => {
  near(S.normInv(0.95), 1.644854, 1e-6);
  near(S.normInv(0.975), 1.959964, 1e-6);
  near(S.normInv(0.995), 2.575829, 1e-6);
  near(S.normCdf(1), 0.841345, 1e-6);
});

test('t quantiles match published tables', () => {
  near(S.tInv(0.975, 1), 12.706, 5e-4);
  near(S.tInv(0.975, 10), 2.228, 5e-4);
  near(S.tInv(0.95, 5), 2.015, 5e-4);
  near(S.tInv(0.995, 24), 2.797, 5e-4);
});

test('chi-squared quantiles match published tables', () => {
  near(S.chi2Inv(0.95, 1), 3.841, 5e-4);
  near(S.chi2Inv(0.95, 4), 9.488, 5e-4);
  near(S.chi2Inv(0.99, 10), 23.209, 5e-4);
});

test('cumulative functions equal the integral of their density', () => {
  for (const z of [-2.3, -0.4, 1.7]) near(S.normCdf(z), integrate(S.normPdf, -12, z));
  for (const df of [3, 8, 30])
    for (const t of [0.6, 2.5]) near(S.tCdf(t, df), 0.5 + integrate((x) => S.tPdf(x, df), 0, t));
  for (const df of [3, 4, 9])
    for (const x of [1.5, 14]) near(S.chi2Cdf(x, df), integrate((u) => S.chi2Pdf(u, df), 0, x), 1e-6);
});

test('quantile functions invert cumulative functions', () => {
  for (const p of [0.001, 0.2, 0.5, 0.9, 0.999]) {
    near(S.normCdf(S.normInv(p)), p);
    near(S.tCdf(S.tInv(p, 2), 2), p);
    near(S.chi2Cdf(S.chi2Inv(p, 6), 6), p);
  }
  assert.ok(Number.isNaN(S.normInv(0)));
  assert.ok(Number.isNaN(S.tInv(1.2, 4)));
});

test('chi-squared statistic on a table worked by hand', () => {
  const table = [[10, 20], [30, 40]];
  assert.deepEqual(S.expectedCounts(table), [[12, 18], [28, 42]]);
  near(S.chi2Stat([10, 20, 30, 40], [12, 18, 28, 42]), 4 / 12 + 4 / 18 + 4 / 28 + 4 / 42);
});
