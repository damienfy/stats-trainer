const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/stats.js');
const T = require('../src/tools.js');
const { TOPICS, list } = require('../src/exercises.js');

const SEEDS = 500;
const near = (a, b, tol, label) => assert.ok(Math.abs(a - b) <= tol, `${label}: ${a} vs ${b}`);

// Golden-section search: finds a maximum without using the closed formula.
function argmax(f, lo, hi) {
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 100; i++) {
    const a = hi - g * (hi - lo);
    const b = lo + g * (hi - lo);
    if (f(a) > f(b)) hi = b; else lo = a;
  }
  return (lo + hi) / 2;
}
const logLik = (xs, logDensity) => (theta) => S.sum(xs.map((x) => logDensity(x, theta)));
const mmSolve = (target, meanOf, lo, hi) => argmax((t) => -((meanOf(t) - target) ** 2), lo, hi);
const z = (p) => S.normInv(p);

// Second route to every answer, from the raw parameters only.
const recompute = {
  'linear-combination': ({ mu, v, a, b, ask }) => {
    const et = a * mu + b * mu;
    const et2 = (a * a + b * b) * (v + mu * mu) + 2 * a * b * mu * mu; // E(T²)
    return { bias: et - mu, variance: et2 - et * et, MSE: et2 - 2 * mu * et + mu * mu }[ask];
  },
  'unbiased-constant': ({ a, k }) => argmax((c) => -((a + k * c - 1) ** 2), -1, 2),
  'shrunken-mean': ({ n, k, mu, v }) => {
    const et = (n * mu) / (n + k);
    const et2 = (n * v + (n * mu) ** 2) / (n + k) ** 2;
    return et2 - 2 * mu * et + mu * mu;
  },
  compare: ({ rows }) => {
    const mse = rows.map((r) => r.variance + r.bias * r.bias);
    return [0, 1, 2].sort((i, j) => mse[i] - mse[j])[0];
  },
  'exponential-ml': ({ xs }) => argmax(logLik(xs, (x, l) => Math.log(l) - l * x), 1e-6, 10),
  uniform: ({ xs, method }) => method === 'maximum likelihood'
    ? [...xs].sort((a, b) => b - a)[0]
    : mmSolve(S.mean(xs), (t) => t / 2, 0, 100),
  'geometric-ml': ({ xs }) =>
    argmax(logLik(xs, (x, p) => Math.log(p) + (x - 1) * Math.log(1 - p)), 1e-6, 1 - 1e-6),
  'poisson-invariance': ({ xs }) =>
    Math.exp(-argmax(logLik(xs, (x, l) => x * Math.log(l) - l), 1e-6, 10)),
  'power-density': ({ xs, method }) => method === 'maximum likelihood'
    ? argmax(logLik(xs, (x, t) => Math.log(t) + (t - 1) * Math.log(x)), 1e-6, 100)
    : mmSolve(S.mean(xs), (t) => t / (t + 1), 0, 100),
  'discrete-table': ({ a, b, counts, method }) => {
    const top = 1 / (a + b);
    if (method === 'maximum likelihood') return argmax((t) =>
      counts[0] * Math.log(1 - (a + b) * t) + counts[1] * Math.log(a * t) + counts[2] * Math.log(b * t), 1e-9, top - 1e-9);
    return mmSolve((counts[1] + 2 * counts[2]) / S.sum(counts), (t) => a * t + 2 * b * t, 0, 1);
  },
  'tail-probability': ({ mu, sigma, n, limit, side }) => {
    const below = S.normCdf(((limit - mu) * Math.sqrt(n)) / sigma);
    return side === 'below' ? below : 1 - below;
  },
  'central-limit': ({ mu, sigma, n, lo, hi }) =>
    S.normCdf(((hi - mu) * Math.sqrt(n)) / sigma) - S.normCdf(((lo - mu) * Math.sqrt(n)) / sigma),
  'mean-quantile': ({ mu, sigma, n, p, above }) => mu + (z(above ? p : 1 - p) * sigma) / Math.sqrt(n),
  'standard-error-size': ({ sigma, target }) => { let n = 1; while (sigma * sigma > target * target * n + 1e-9) n++; return n; },
  'z-interval': ({ xbar, sigma, n, p, upper }) => xbar + (z(upper ? p : 1 - p) * sigma) / Math.sqrt(n),
  't-interval': ({ xs, p, upper }) =>
    S.mean(xs) + S.tInv(upper ? p : 1 - p, xs.length - 1) * Math.sqrt(S.variance(xs) / xs.length),
  'proportion-interval': ({ x, n, p, upper }) => x / n + z(upper ? p : 1 - p) * Math.sqrt((x * (n - x)) / n ** 3),
  'margin-size': ({ sigma, margin, z: q }) => { let n = 1; while ((q * sigma) ** 2 > margin * margin * n + 1e-7) n++; return n; },
  'width-scaling': ({ width, k }) => width * k ** -0.5,
  'z-p-value': ({ mu, sigma, n, xbar, side }) => {
    const below = S.normCdf(((xbar - mu) * Math.sqrt(n)) / sigma);
    return { '<': below, '>': 1 - below, '≠': 2 * Math.min(below, 1 - below) }[side];
  },
  't-statistic': ({ xs, mu0 }) => (S.sum(xs.map((x) => x - mu0)) / Math.sqrt(xs.length)) / S.sd(xs),
  't-decision': ({ t, df }) => {
    const p = 2 * S.tCdf(-Math.abs(t), df);
    return p < 0.01 ? 0 : p < 0.05 ? 1 : p < 0.1 ? 2 : 3;
  },
  'rejection-limit': ({ mu, sigma, n, p, up }) => mu + (z(up ? p : 1 - p) * sigma) / Math.sqrt(n),
  'goodness-of-fit': ({ observed, expected }) => {
    // Σ O²/E − n, an equivalent form.
    return S.sum(observed.map((o, i) => (o * o) / expected[i])) - S.sum(observed);
  },
  'expected-count': ({ table, i, j }) => {
    const n = S.sum(table.flat());
    return n * (S.sum(table[i]) / n) * (S.sum(table.map((r) => r[j])) / n);
  },
  'independence-statistic': ({ table: [[a, b], [c, d]] }) =>
    ((a + b + c + d) * (a * d - b * c) ** 2) / ((a + b) * (c + d) * (a + c) * (b + d)),
  'independence-decision': ({ r, k, stat }) => (1 - S.chi2Cdf(stat, (r - 1) * (k - 1)) < 0.05 ? 0 : 1),
};

test('every topic has at least four exercise types, with unique ids', () => {
  for (const topic of TOPICS) assert.ok(list.filter((e) => e.topic === topic.id).length >= 4, topic.id);
  assert.equal(new Set(list.map((e) => e.id)).size, list.length);
  assert.deepEqual(list.map((e) => e.id).sort(), Object.keys(recompute).sort());
});

for (const type of list) {
  test(`${type.topic} / ${type.id}: answers agree with a second method`, () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const e = type.build(T.createRng(seed));
      const label = `seed ${seed}`;
      assert.ok(Number.isFinite(e.answer), label);
      // Half the accepted margin, so rounded table values cannot hide a mistake.
      near(recompute[type.id](e.params), e.answer, Math.max(e.tolerance / 2, 1e-6), label);
      assert.ok(T.isCorrect(e.answer, e), label);
      if (e.choices) assert.ok(e.choices[e.answer], label);
      assert.deepEqual(type.build(T.createRng(seed)), e);
    }
  });

  test(`${type.topic} / ${type.id}: text is complete`, () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const e = type.build(T.createRng(seed));
      const texts = [e.question, ...(e.data || []), ...(e.given || []), ...(e.choices || []),
        ...(e.table ? [e.table.head, ...e.table.rows].flat() : []), ...e.steps.flatMap((s) => [s.en, s.fr])];
      assert.ok(e.steps.length >= 1);
      for (const text of texts) {
        assert.equal(typeof text, 'string');
        assert.doesNotMatch(text, /NaN|undefined|Infinity|\d\.\d{6,}/, `seed ${seed}: ${text}`);
        // |t| is the only place where a vertical bar should remain.
        const html = T.toHtml(text).replaceAll('|<i>t</i>|', '');
        assert.doesNotMatch(html, /[{}*|]|\[\[|\]\]/, `seed ${seed}: ${text}`);
      }
    }
  });

  test(`${type.topic} / ${type.id}: the last steps contain the answer`, () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const e = type.build(T.createRng(seed));
      if (e.choices) continue;
      const shown = [T.fmt(e.answer), T.fmt(e.answer, 3)];
      for (const lang of ['en', 'fr']) {
        assert.ok(e.steps.some((s) => shown.some((v) => s[lang].includes(v))), `seed ${seed} ${lang}: ${shown}`);
      }
    }
  });
}

// Classic mistakes, computed from the same data: none may be marked right.
const mistakes = {
  'linear-combination': ({ v, a, b, ask }) => (ask === 'MSE' ? [(a * a + b * b) * v] : ask === 'variance' ? [(a + b) * v] : []),
  'shrunken-mean': ({ n, k, v }) => [(n * v) / (n + k) ** 2, v / n],
  'exponential-ml': ({ xs }) => (Math.abs(S.mean(xs) - 1) < 0.05 ? [] : [S.mean(xs)]),
  uniform: ({ xs, method }) => [method === 'maximum likelihood' ? 2 * S.mean(xs) : Math.max(...xs)],
  'power-density': ({ xs, method }) => [method === 'maximum likelihood'
    ? S.mean(xs) / (1 - S.mean(xs)) : -xs.length / S.sum(xs.map(Math.log))],
  'tail-probability': ({ mu, sigma, limit, side }) => {
    const below = S.normCdf((limit - mu) / sigma); // forgets √n
    return [side === 'below' ? below : 1 - below];
  },
  't-interval': ({ xs, p, upper }) => [S.mean(xs) + (upper ? 1 : -1) * z(p) * S.sd(xs) / Math.sqrt(xs.length)],
  'z-p-value': ({ mu, sigma, n, xbar, side }) => {
    const one = 1 - S.normCdf(Math.abs((xbar - mu) * Math.sqrt(n)) / sigma);
    return [side === '≠' ? one : 2 * one];
  },
  't-statistic': ({ xs, mu0 }) => [((S.mean(xs) - mu0) * xs.length) / Math.sqrt((xs.length - 1) * S.variance(xs))],
};
for (const [id, wrong] of Object.entries(mistakes)) {
  test(`${id}: classic mistakes are not accepted`, () => {
    const type = list.find((e) => e.id === id);
    for (let seed = 1; seed <= SEEDS; seed++) {
      const e = type.build(T.createRng(seed));
      for (const value of wrong(e.params)) assert.ok(!T.isCorrect(value, e), `seed ${seed}: ${value} vs ${e.answer}`);
    }
  });
}

test('the hint, which is the first step, never gives a numeric answer away', () => {
  for (const type of list) for (let seed = 1; seed <= SEEDS; seed++) {
    const e = type.build(T.createRng(seed));
    if (e.choices || e.steps.length < 2) continue;
    assert.ok(!e.steps[0].en.endsWith(` = ${T.fmt(e.answer)}.`), `${type.id} seed ${seed}`);
  }
});

test('the MSE of a shrunken mean match a simulation', () => {
  const rng = T.createRng(7);
  const [n, k, mu, v] = [8, 2, 5, 20];
  const errors = Array.from({ length: 100000 }, () => {
    let total = 0;
    for (let i = 0; i < n; i++) total += mu + Math.sqrt(v) * rng.normal();
    return (total / (n + k) - mu) ** 2;
  });
  near(S.mean(errors), recompute['shrunken-mean']({ n, k, mu, v }), 0.05, 'simulated MSE');
});
