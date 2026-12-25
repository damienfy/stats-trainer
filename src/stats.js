// Statistical functions. Plain script: sets window.Stats in the browser
// (so the page also works when opened from disk) and module.exports in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Stats = api;
})(globalThis, function () {
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const mean = (xs) => sum(xs) / xs.length;

  /** Sample variance, with the n - 1 denominator. */
  function variance(xs) {
    const m = mean(xs);
    return sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1);
  }
  const sd = (xs) => Math.sqrt(variance(xs));

  // Lanczos approximation of ln Γ(x), for x > 0.
  const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  function lnGamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
    const z = x - 1;
    let a = LANCZOS[0];
    for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
  }

  /** Regularised lower incomplete gamma function P(a, x). */
  function gammaP(a, x) {
    if (x <= 0) return 0;
    const front = Math.exp(a * Math.log(x) - x - lnGamma(a));
    if (x < a + 1) {
      let term = 1 / a;
      let total = term;
      for (let n = 1; n < 1000; n++) {
        term *= x / (a + n);
        total += term;
        if (term < total * 1e-16) break;
      }
      return total * front;
    }
    // Continued fraction (modified Lentz) for the upper tail.
    let b = x + 1 - a;
    let c = 1e300;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i < 1000; i++) {
      const an = -i * (i - a);
      b += 2;
      d = 1 / (an * d + b || 1e-300);
      c = b + an / c || 1e-300;
      h *= d * c;
      if (Math.abs(d * c - 1) < 1e-15) break;
    }
    return 1 - front * h;
  }

  /** Regularised incomplete beta function I_x(a, b). */
  function betaI(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x > (a + 1) / (a + b + 2)) return 1 - betaI(1 - x, b, a);
    const front = Math.exp(
      lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
    ) / a;
    let c = 1;
    let d = 1 / (1 - ((a + b) * x) / (a + 1) || 1e-300);
    let h = d;
    for (let m = 1; m < 1000; m++) {
      const even = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
      d = 1 / (1 + even * d || 1e-300);
      c = 1 + even / c || 1e-300;
      h *= d * c;
      const odd = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
      d = 1 / (1 + odd * d || 1e-300);
      c = 1 + odd / c || 1e-300;
      h *= d * c;
      if (Math.abs(d * c - 1) < 1e-15) break;
    }
    return front * h;
  }

  function normCdf(z) {
    const half = 0.5 * gammaP(0.5, (z * z) / 2);
    return z >= 0 ? 0.5 + half : 0.5 - half;
  }
  const normPdf = (z) => Math.exp(-(z * z) / 2) / Math.sqrt(2 * Math.PI);

  function tCdf(t, df) {
    const t2 = t * t;
    // Near 0, df / (df + t²) rounds to 1, so use the complementary form there.
    const tail = t2 < df
      ? 0.5 - 0.5 * betaI(t2 / (df + t2), 0.5, df / 2)
      : 0.5 * betaI(df / (df + t2), df / 2, 0.5);
    return t >= 0 ? 1 - tail : tail;
  }
  const tPdf = (t, df) =>
    Math.exp(lnGamma((df + 1) / 2) - lnGamma(df / 2)) /
    Math.sqrt(df * Math.PI) * (1 + (t * t) / df) ** (-(df + 1) / 2);

  const chi2Cdf = (x, df) => gammaP(df / 2, x / 2);
  const chi2Pdf = (x, df) =>
    x <= 0 ? 0 : Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.LN2 - lnGamma(df / 2));

  // Quantiles: widen a bracket until it contains p, then bisect.
  function invert(cdf, p, lo, hi) {
    if (!(p > 0 && p < 1)) return NaN;
    while (cdf(hi) < p) hi *= 2;
    while (cdf(lo) > p) lo *= 2;
    for (let i = 0; i < 200 && hi - lo > 1e-13 * Math.max(1, Math.abs(lo)); i++) {
      const mid = (lo + hi) / 2;
      if (cdf(mid) < p) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  const normInv = (p) => invert(normCdf, p, -8, 8);
  const tInv = (p, df) => invert((x) => tCdf(x, df), p, -8, 8);
  const chi2Inv = (p, df) => invert((x) => chi2Cdf(x, df), p, 0, df + 10);

  /** Expected counts of a contingency table under independence. */
  function expectedCounts(table) {
    const rows = table.map(sum);
    const cols = table[0].map((_, j) => sum(table.map((r) => r[j])));
    const total = sum(rows);
    return rows.map((r) => cols.map((c) => (r * c) / total));
  }
  /** Pearson statistic for two arrays of the same length. */
  const chi2Stat = (observed, expected) =>
    sum(observed.map((o, i) => (o - expected[i]) ** 2 / expected[i]));

  return {
    sum, mean, variance, sd, lnGamma,
    normCdf, normPdf, normInv, tCdf, tPdf, tInv, chi2Cdf, chi2Pdf, chi2Inv,
    expectedCounts, chi2Stat,
  };
});
