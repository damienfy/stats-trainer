// Exercise generators. Each build(rng) returns:
//   question, choices?, given?, table?, data?  what the student sees
//   precision?                          decimals to give
//   answer, tolerance                   a number, or the index of the right choice
//   steps [{en, fr}], figure?           the worked solution
//   params                              raw inputs, so tests can recompute the answer
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(
    node ? require('./stats.js') : root.Stats,
    node ? require('./tools.js') : root.Tools
  );
  if (node) module.exports = api;
  else root.Exercises = api;
})(globalThis, function (S, { round, fmt, fmtB }) {
  const TOPICS = [
    { id: 'estimators', name: 'Bias, variance and MSE' },
    { id: 'likelihood', name: 'Likelihood and moments' },
    { id: 'mean', name: 'Distribution of the mean' },
    { id: 'intervals', name: 'Confidence intervals' },
    { id: 'tests', name: 'Tests on a mean' },
    { id: 'chi2', name: 'Chi-squared test', unconfirmed: true },
  ];

  // About 1%: accepts sensible rounding, not a different method.
  const tol = (x) => Math.max(0.0006, 0.01 * Math.abs(x));
  // Probabilities read from a z table rounded to two decimals.
  const PROB_TOL = 0.003;

  const CONTEXTS = [
    { what: 'the time to serve a customer', unit: 'minutes', mean: [8, 30], sds: [2, 3, 4, 5] },
    { what: 'the weight of a bag of rice', unit: 'grams', mean: [480, 520], sds: [6, 8, 10, 12] },
    { what: 'the daily distance of a delivery bike', unit: 'km', mean: [30, 60], sds: [5, 6, 8, 10] },
    { what: 'the score in a language test', unit: 'points', mean: [55, 80], sds: [8, 10, 12, 15] },
    { what: 'the weekly spending on groceries', unit: 'francs', mean: [70, 120], sds: [12, 15, 18, 20] },
  ];

  const LEVELS = [
    { level: 90, p: 0.95, z: 1.645 },
    { level: 95, p: 0.975, z: 1.96 },
    { level: 99, p: 0.995, z: 2.576 },
  ];

  // Two methods must give visibly different answers, or a mistake would pass.
  const tooClose = (x, y) => Math.abs(x - y) < 0.03 * Math.max(Math.abs(x), Math.abs(y));

  const listSum = (xs) => xs.map((x) => fmt(x)).join(' + ');
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  // Small sample with one decimal and a visible spread.
  function sample(rng, n, mean, sd) {
    let xs;
    do xs = Array.from({ length: n }, () => round(mean + sd * rng.normal(), 1));
    while (S.sd(xs) < sd / 3 || xs.some((x) => x <= 0));
    return xs;
  }

  // Shared solution steps for a small sample.
  function sampleSteps(xs) {
    const n = xs.length;
    const m = S.mean(xs);
    const ss = S.variance(xs) * (n - 1);
    return [
      {
        en: `Sample mean: x̄ = [[${listSum(xs)}|${n}]] = ${fmt(m)}.`,
        fr: `Moyenne de l’échantillon : x̄ = [[${listSum(xs)}|${n}]] = ${fmt(m)}.`,
      },
      {
        en: `Sample variance, dividing by *n* − 1: *s*^{2} = [[Σ(x_{i} − x̄)^{2}|n − 1]] = [[${fmt(ss)}|${n - 1}]] = ${fmt(S.variance(xs))}, so *s* = ${fmt(S.sd(xs))}.`,
        fr: `Variance de l’échantillon, en divisant par *n* − 1 : *s*^{2} = [[Σ(x_{i} − x̄)^{2}|n − 1]] = [[${fmt(ss)}|${n - 1}]] = ${fmt(S.variance(xs))}, donc *s* = ${fmt(S.sd(xs))}.`,
      },
    ];
  }

  const list = [];
  const add = (topic, id, title, build) => list.push({ topic, id, title, build });

  // ---------------------------------------------------------------- estimators

  const MSE_RULE = {
    en: 'MSE = variance + bias^{2}.',
    fr: 'MSE = variance + biais^{2}.',
  };

  add('estimators', 'linear-combination', 'Weighted sum of two observations', (rng) => {
    let mu, v, a, b, bias, variance;
    do {
      mu = rng.int(2, 12);
      v = rng.int(2, 16);
      a = rng.step(0.2, 0.8, 0.1);
      b = rng.step(0.1, 0.7, 0.1);
      bias = (a + b - 1) * mu;
      variance = (a * a + b * b) * v;
    } while (tooClose(variance, variance + bias * bias));
    const ask = rng.pick(['bias', 'variance', 'MSE', 'MSE']);
    const answer = { bias, variance, MSE: variance + bias * bias }[ask];
    const steps = [];
    if (ask !== 'variance') steps.push({
      en: `Expectation: E(T) = ${fmt(a)}μ + ${fmt(b)}μ = ${fmt(a + b)}μ. Bias = E(T) − μ = ${fmt(a + b - 1)} × ${mu} = ${fmt(bias)}.`,
      fr: `Espérance : E(T) = ${fmt(a)}μ + ${fmt(b)}μ = ${fmt(a + b)}μ. Biais = E(T) − μ = ${fmt(a + b - 1)} × ${mu} = ${fmt(bias)}.`,
    });
    if (ask !== 'bias') steps.push({
      en: `The observations are independent, so variances add, with squared weights: Var(T) = (${fmt(a)}^{2} + ${fmt(b)}^{2}) × ${v} = ${fmt(variance)}.`,
      fr: `Les observations sont indépendantes : les variances s’additionnent, avec les poids au carré. Var(T) = (${fmt(a)}^{2} + ${fmt(b)}^{2}) × ${v} = ${fmt(variance)}.`,
    });
    if (ask === 'MSE') steps.push({
      en: `${MSE_RULE.en} Here: ${fmt(variance)} + ${fmtB(bias)}^{2} = ${fmt(answer)}.`,
      fr: `${MSE_RULE.fr} Ici : ${fmt(variance)} + ${fmtB(bias)}^{2} = ${fmt(answer)}.`,
    });
    return {
      question: `X_{1} and X_{2} are independent, with mean μ = ${mu} and variance σ^{2} = ${v}. You estimate μ with T = ${fmt(a)}X_{1} + ${fmt(b)}X_{2}. What is the ${ask} of T?`,
      answer, tolerance: tol(answer), steps, params: { mu, v, a, b, ask },
    };
  });

  add('estimators', 'unbiased-constant', 'Constant that removes the bias', (rng) => {
    const a = rng.step(0.1, 0.8, 0.1);
    const k = rng.pick([2, 3, 4, 5]);
    const answer = (1 - a) / k;
    return {
      question: `X̄ and Y are two statistics with E(X̄) = μ and E(Y) = ${k}μ. For which value of *c* is T = ${fmt(a)}X̄ + *c*Y an unbiased estimator of μ?`,
      precision: 3,
      answer, tolerance: tol(answer),
      steps: [
        { en: 'Unbiased means E(T) = μ for every value of μ.', fr: 'Sans biais veut dire E(T) = μ pour toute valeur de μ.' },
        { en: `E(T) = ${fmt(a)}μ + *c* × ${k}μ = (${fmt(a)} + ${k}*c*)μ.`, fr: `E(T) = ${fmt(a)}μ + *c* × ${k}μ = (${fmt(a)} + ${k}*c*)μ.` },
        { en: `Solve ${fmt(a)} + ${k}*c* = 1: *c* = [[1 − ${fmt(a)}|${k}]] = ${fmt(answer)}.`, fr: `On résout ${fmt(a)} + ${k}*c* = 1 : *c* = [[1 − ${fmt(a)}|${k}]] = ${fmt(answer)}.` },
      ],
      params: { a, k },
    };
  });

  add('estimators', 'shrunken-mean', 'Mean pulled towards zero', (rng) => {
    let n, k, mu, v, bias, variance;
    do {
      n = rng.pick([4, 5, 8, 9, 10, 16, 20]);
      k = rng.pick([1, 2]);
      mu = rng.int(2, 10);
      v = rng.int(4, 40);
      bias = (n / (n + k) - 1) * mu;
      variance = (n * v) / (n + k) ** 2;
      // Neither Var(T) nor σ²/n alone may look like the MSE.
    } while ([variance, v / n].some((x) => tooClose(x, variance + bias * bias)));
    const answer = variance + bias * bias;
    return {
      question: `X_{1}, …, X_{${n}} are independent with mean μ = ${mu} and variance σ^{2} = ${v}. You estimate μ with T = [[ΣX_{i}|${n + k}]]: the sum is divided by ${n + k} instead of ${n}. What is the MSE of T?`,
      precision: 3,
      answer, tolerance: tol(answer),
      steps: [
        { en: `Bias: E(T) = [[${n}μ|${n + k}]], so bias = [[${n}|${n + k}]] × ${mu} − ${mu} = ${fmt(bias)}.`, fr: `Biais : E(T) = [[${n}μ|${n + k}]], donc biais = [[${n}|${n + k}]] × ${mu} − ${mu} = ${fmt(bias)}.` },
        { en: `Variance: Var(ΣX_{i}) = ${n} × ${v}, so Var(T) = [[${n} × ${v}|${n + k}^{2}]] = ${fmt(variance)}.`, fr: `Variance : Var(ΣX_{i}) = ${n} × ${v}, donc Var(T) = [[${n} × ${v}|${n + k}^{2}]] = ${fmt(variance)}.` },
        { en: `${MSE_RULE.en} Here: ${fmt(variance)} + ${fmtB(bias)}^{2} = ${fmt(answer)}.`, fr: `${MSE_RULE.fr} Ici : ${fmt(variance)} + ${fmtB(bias)}^{2} = ${fmt(answer)}.` },
      ],
      params: { n, k, mu, v },
    };
  });

  add('estimators', 'compare', 'Choose the best of three estimators', (rng) => {
    let rows, mses;
    do {
      rows = [
        { bias: 0, variance: rng.step(3, 9, 0.5) },
        { bias: rng.pick([-1, 1]) * rng.step(0.5, 2, 0.5), variance: rng.step(1.5, 6, 0.5) },
        { bias: rng.pick([-1, 1]) * rng.step(1, 2.5, 0.5), variance: rng.step(0.5, 4, 0.5) },
      ];
      mses = rows.map((r) => r.variance + r.bias ** 2);
    } while (new Set(mses).size < 3);
    const answer = mses.indexOf(Math.min(...mses));
    const names = ['T_{1}', 'T_{2}', 'T_{3}'];
    return {
      question: 'Three estimators of the same parameter have these biases and variances. Which one has the smallest mean squared error?',
      table: { head: ['Estimator', 'Bias', 'Variance'], rows: rows.map((r, i) => [names[i], fmt(r.bias), fmt(r.variance)]) },
      choices: names, answer, tolerance: 0,
      steps: [
        MSE_RULE,
        ...rows.map((r, i) => {
          const line = `MSE(${names[i]}) = ${fmt(r.variance)} + ${fmtB(r.bias)}^{2} = ${fmt(mses[i])}.`;
          return { en: line, fr: line };
        }),
        {
          en: `The smallest is ${names[answer]}. ${answer === 0 ? 'Here the unbiased estimator wins, but that is not automatic.' : 'A little bias can be worth it when the variance drops enough.'}`,
          fr: `Le plus petit est ${names[answer]}. ${answer === 0 ? 'Ici, l’estimateur sans biais gagne, mais ce n’est pas automatique.' : 'Un petit biais peut valoir la peine si la variance baisse assez.'}`,
        },
      ],
      params: { rows },
    };
  });

  // ---------------------------------------------------------------- likelihood

  add('likelihood', 'exponential-ml', 'Exponential rate by maximum likelihood', (rng) => {
    const n = rng.int(4, 6);
    const xs = Array.from({ length: n }, () => rng.step(0.2, 6, 0.1));
    const total = S.sum(xs);
    const answer = n / total;
    return {
      question: `Waiting times follow the density f(x) = λe^{−λx} for x > 0. You observe these values. What is the maximum likelihood estimate of λ?`,
      data: xs.map((x) => fmt(x)),
      precision: 3,
      answer, tolerance: tol(answer),
      steps: [
        { en: 'Likelihood: L(λ) = λ^{n} e^{−λΣx}. Log-likelihood: ℓ(λ) = *n* ln λ − λΣx_{i}.', fr: 'Vraisemblance : L(λ) = λ^{n} e^{−λΣx}. Log-vraisemblance : ℓ(λ) = *n* ln λ − λΣx_{i}.' },
        { en: 'Set the derivative to zero: [[n|λ]] − Σx_{i} = 0, so λ̂ = [[n|Σx_{i}]] = [[1|x̄]].', fr: 'On annule la dérivée : [[n|λ]] − Σx_{i} = 0, donc λ̂ = [[n|Σx_{i}]] = [[1|x̄]].' },
        { en: `Σx_{i} = ${fmt(total)}, so λ̂ = [[${n}|${fmt(total)}]] = ${fmt(answer)}.`, fr: `Σx_{i} = ${fmt(total)}, donc λ̂ = [[${n}|${fmt(total)}]] = ${fmt(answer)}.` },
      ],
      params: { xs },
    };
  });

  add('likelihood', 'uniform', 'Upper bound of a uniform distribution', (rng) => {
    const theta = rng.int(5, 20);
    let xs;
    do xs = Array.from({ length: 5 }, () => rng.step(0.2, theta, 0.1));
    while (Math.abs(2 * S.mean(xs) - Math.max(...xs)) < 0.5);
    const method = rng.pick(['maximum likelihood', 'method of moments']);
    const ml = method === 'maximum likelihood';
    const m = S.mean(xs);
    const answer = ml ? Math.max(...xs) : 2 * m;
    return {
      question: `X is uniform on [0, θ]. You observe these values. What is the ${method} estimate of θ?`,
      data: xs.map((x) => fmt(x)),
      answer, tolerance: ml ? 0 : tol(answer),
      steps: ml ? [
        { en: 'The density is [[1|θ]] on [0, θ], so L(θ) = [[1|θ^{n}]] if every observation is at most θ, and 0 otherwise.', fr: 'La densité vaut [[1|θ]] sur [0, θ], donc L(θ) = [[1|θ^{n}]] si toutes les observations sont au plus égales à θ, et 0 sinon.' },
        { en: 'L decreases as θ grows: take the smallest value of θ that is still possible. A derivative does not help here.', fr: 'L diminue quand θ augmente : on prend le plus petit θ encore possible. La dérivée n’aide pas ici.' },
        { en: `θ̂ = the largest observation = ${fmt(answer)}.`, fr: `θ̂ = la plus grande observation = ${fmt(answer)}.` },
      ] : [
        { en: 'Method of moments: set the theoretical mean equal to the sample mean. For this uniform, E(X) = [[θ|2]].', fr: 'Méthode des moments : on égalise la moyenne théorique et la moyenne de l’échantillon. Pour cette loi uniforme, E(X) = [[θ|2]].' },
        { en: `x̄ = [[${listSum(xs)}|5]] = ${fmt(m)}.`, fr: `x̄ = [[${listSum(xs)}|5]] = ${fmt(m)}.` },
        { en: `[[θ|2]] = x̄, so θ̂ = 2x̄ = ${fmt(answer)}.`, fr: `[[θ|2]] = x̄, donc θ̂ = 2x̄ = ${fmt(answer)}.` },
      ],
      params: { xs, method },
    };
  });

  add('likelihood', 'geometric-ml', 'Number of trials until a success', (rng) => {
    const xs = Array.from({ length: rng.int(5, 7) }, () => rng.int(1, 8));
    if (S.sum(xs) === xs.length) xs[0] = 3;
    const n = xs.length;
    const total = S.sum(xs);
    const answer = n / total;
    return {
      question: `X counts the trials needed to get a first success: P(X = x) = *p*(1 − *p*)^{x−1} for x = 1, 2, 3, … You observe these values. What is the maximum likelihood estimate of *p*?`,
      data: xs.map((x) => fmt(x)),
      precision: 3,
      answer, tolerance: tol(answer),
      steps: [
        { en: 'Log-likelihood: ℓ(*p*) = *n* ln *p* + (Σx_{i} − *n*) ln(1 − *p*).', fr: 'Log-vraisemblance : ℓ(*p*) = *n* ln *p* + (Σx_{i} − *n*) ln(1 − *p*).' },
        { en: 'Derivative equal to zero: [[n|p]] = [[Σx_{i} − n|1 − p]], which gives p̂ = [[n|Σx_{i}]].', fr: 'Dérivée nulle : [[n|p]] = [[Σx_{i} − n|1 − p]], ce qui donne p̂ = [[n|Σx_{i}]].' },
        { en: `p̂ = [[${n}|${total}]] = ${fmt(answer)}: successes divided by trials.`, fr: `p̂ = [[${n}|${total}]] = ${fmt(answer)} : les succès divisés par les essais.` },
      ],
      params: { xs },
    };
  });

  add('likelihood', 'poisson-invariance', 'Probability estimated with a Poisson model', (rng) => {
    const n = rng.pick([5, 8, 10]);
    let xs;
    do xs = Array.from({ length: n }, () => rng.pick([0, 0, 1, 1, 2, 2, 3, 4]));
    while (S.mean(xs) < 0.5 || S.mean(xs) > 2.5);
    const m = S.mean(xs);
    const answer = Math.exp(-m);
    return {
      question: `The number of calls per hour follows a Poisson distribution with parameter λ. You count the calls during ${n} hours. What is the maximum likelihood estimate of the probability of an hour with no call?`,
      data: xs.map((x) => fmt(x)),
      precision: 3,
      answer, tolerance: tol(answer),
      steps: [
        { en: 'For a Poisson model, ℓ(λ) = Σx_{i} ln λ − *n*λ + constant. Its maximum is at λ̂ = x̄.', fr: 'Pour une loi de Poisson, ℓ(λ) = Σx_{i} ln λ − *n*λ + constante. Le maximum est en λ̂ = x̄.' },
        { en: `λ̂ = [[${S.sum(xs)}|${n}]] = ${fmt(m)}.`, fr: `λ̂ = [[${S.sum(xs)}|${n}]] = ${fmt(m)}.` },
        { en: `P(X = 0) = e^{−λ}. The estimate of a function of λ is that function of λ̂ (invariance): e^{−${fmt(m)}} = ${fmt(answer)}.`, fr: `P(X = 0) = e^{−λ}. L’estimation d’une fonction de λ est cette fonction appliquée à λ̂ (invariance) : e^{−${fmt(m)}} = ${fmt(answer)}.` },
      ],
      params: { xs },
    };
  });

  add('likelihood', 'power-density', 'Density θx^{θ−1} on (0, 1)', (rng) => {
    let xs, logs, m;
    do {
      xs = Array.from({ length: 5 }, () => rng.step(0.15, 0.95, 0.01));
      logs = S.sum(xs.map(Math.log));
      m = S.mean(xs);
    } while (tooClose(-5 / logs, m / (1 - m)));
    const method = rng.pick(['maximum likelihood', 'method of moments']);
    const ml = method === 'maximum likelihood';
    const answer = ml ? -5 / logs : m / (1 - m);
    return {
      question: `X has density f(x) = θx^{θ−1} for 0 < x < 1, with θ > 0. You observe these values. What is the ${method} estimate of θ?`,
      data: xs.map((x) => fmt(x)),
      precision: 3,
      answer, tolerance: tol(answer),
      steps: ml ? [
        { en: 'Log-likelihood: ℓ(θ) = *n* ln θ + (θ − 1)Σ ln x_{i}.', fr: 'Log-vraisemblance : ℓ(θ) = *n* ln θ + (θ − 1)Σ ln x_{i}.' },
        { en: 'Derivative equal to zero: [[n|θ]] + Σ ln x_{i} = 0, so θ̂ = −[[n|Σ ln x_{i}]].', fr: 'Dérivée nulle : [[n|θ]] + Σ ln x_{i} = 0, donc θ̂ = −[[n|Σ ln x_{i}]].' },
        { en: `Σ ln x_{i} = ${fmt(logs)}, so θ̂ = ${fmt(answer)}.`, fr: `Σ ln x_{i} = ${fmt(logs)}, donc θ̂ = ${fmt(answer)}.` },
      ] : [
        { en: 'Theoretical mean: E(X) = the integral of θx^{θ} from 0 to 1 = [[θ|θ + 1]].', fr: 'Moyenne théorique : E(X) = l’intégrale de θx^{θ} de 0 à 1 = [[θ|θ + 1]].' },
        { en: 'Set it equal to x̄ and solve for θ: θ̂ = [[x̄|1 − x̄]].', fr: 'On l’égalise à x̄ et on isole θ : θ̂ = [[x̄|1 − x̄]].' },
        { en: `x̄ = ${fmt(m)}, so θ̂ = [[${fmt(m)}|${fmt(1 - m)}]] = ${fmt(answer)}.`, fr: `x̄ = ${fmt(m)}, donc θ̂ = [[${fmt(m)}|${fmt(1 - m)}]] = ${fmt(answer)}.` },
      ],
      params: { xs, method },
    };
  });

  add('likelihood', 'discrete-table', 'Three-value distribution', (rng) => {
    let a, b, k, e, counts, n, m, byMl, byMoments;
    do {
      a = rng.int(1, 3);
      b = rng.int(1, 3);
      k = a + b;
      e = a + 2 * b;
      counts = [rng.int(5, 20), rng.int(3, 12), rng.int(3, 12)];
      n = S.sum(counts);
      m = (counts[1] + 2 * counts[2]) / n;
      byMl = (counts[1] + counts[2]) / (k * n);
      byMoments = m / e;
    } while (tooClose(byMl, byMoments));
    const method = rng.pick(['maximum likelihood', 'method of moments']);
    const ml = method === 'maximum likelihood';
    const answer = ml ? byMl : byMoments;
    const co = (x) => (x === 1 ? '' : x);
    return {
      question: `X takes the values 0, 1 and 2 with the probabilities below, where θ is unknown. The last row shows how often each value appeared in ${n} observations. What is the ${method} estimate of θ?`,
      precision: 3,
      table: { head: ['x', '0', '1', '2'], rows: [['P(X = x)', `1 − ${k}θ`, `${co(a)}θ`, `${co(b)}θ`], ['Count', ...counts.map(String)]] },
      answer, tolerance: tol(answer),
      steps: ml ? [
        { en: `Likelihood: L(θ) = (1 − ${k}θ)^{${counts[0]}} × (${co(a)}θ)^{${counts[1]}} × (${co(b)}θ)^{${counts[2]}}.`, fr: `Vraisemblance : L(θ) = (1 − ${k}θ)^{${counts[0]}} × (${co(a)}θ)^{${counts[1]}} × (${co(b)}θ)^{${counts[2]}}.` },
        { en: `Log-likelihood, up to a constant: ${counts[0]} ln(1 − ${k}θ) + ${counts[1] + counts[2]} ln θ.`, fr: `Log-vraisemblance, à une constante près : ${counts[0]} ln(1 − ${k}θ) + ${counts[1] + counts[2]} ln θ.` },
        { en: `Derivative equal to zero: [[${counts[1] + counts[2]}|θ]] = [[${k * counts[0]}|1 − ${k}θ]], so θ̂ = [[${counts[1] + counts[2]}|${k} × ${n}]] = ${fmt(answer)}.`, fr: `Dérivée nulle : [[${counts[1] + counts[2]}|θ]] = [[${k * counts[0]}|1 − ${k}θ]], donc θ̂ = [[${counts[1] + counts[2]}|${k} × ${n}]] = ${fmt(answer)}.` },
      ] : [
        { en: `Theoretical mean: E(X) = 1 × ${co(a)}θ + 2 × ${co(b)}θ = ${e}θ.`, fr: `Moyenne théorique : E(X) = 1 × ${co(a)}θ + 2 × ${co(b)}θ = ${e}θ.` },
        { en: `Sample mean: x̄ = [[${counts[1]} + 2 × ${counts[2]}|${n}]] = ${fmt(m)}.`, fr: `Moyenne de l’échantillon : x̄ = [[${counts[1]} + 2 × ${counts[2]}|${n}]] = ${fmt(m)}.` },
        { en: `Set ${e}θ = x̄: θ̂ = [[${fmt(m)}|${e}]] = ${fmt(answer)}.`, fr: `On pose ${e}θ = x̄ : θ̂ = [[${fmt(m)}|${e}]] = ${fmt(answer)}.` },
      ],
      params: { a, b, counts, method },
    };
  });

  // ---------------------------------------------------------------------- mean

  function setting(rng, ns) {
    const c = rng.pick(CONTEXTS);
    const n = rng.pick(ns);
    const sigma = rng.pick(c.sds);
    return { c, n, sigma, mu: rng.int(...c.mean), se: sigma / Math.sqrt(n) };
  }
  const seStep = (sigma, n) => ({
    en: `Standard error of the mean: [[σ|√n]] = [[${fmt(sigma)}|√${n}]] = ${fmt(sigma / Math.sqrt(n))}.`,
    fr: `Erreur standard de la moyenne : [[σ|√n]] = [[${fmt(sigma)}|√${n}]] = ${fmt(sigma / Math.sqrt(n))}.`,
  });

  add('mean', 'tail-probability', 'Probability that the mean passes a limit', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [4, 9, 16, 25]);
    const side = rng.pick(['above', 'below']);
    const limit = round(mu + rng.pick([-1, 1]) * rng.step(0.4, 2.1, 0.1) * se, 1);
    const z = (limit - mu) / se;
    const above = side === 'above';
    const answer = above ? 1 - S.normCdf(z) : S.normCdf(z);
    return {
      question: `${cap(c.what)} is normally distributed with mean ${mu} and standard deviation ${sigma} ${c.unit}. You take a random sample of ${n}. What is the probability that the sample mean is ${side} ${fmt(limit)} ${c.unit}?`,
      precision: 3,
      answer, tolerance: PROB_TOL,
      steps: [
        { en: `The mean of normal observations is normal: X̄ ~ N(μ, [[σ^{2}|n]]).`, fr: `La moyenne d’observations normales est normale : X̄ ~ N(μ, [[σ^{2}|n]]).` },
        seStep(sigma, n),
        { en: `Standardise the limit: *z* = [[${fmt(limit)} − ${mu}|${fmt(se)}]] = ${fmt(z, 3)}.`, fr: `On standardise la limite : *z* = [[${fmt(limit)} − ${mu}|${fmt(se)}]] = ${fmt(z, 3)}.` },
        above
          ? { en: `P(Z > ${fmt(z, 3)}) = 1 − Φ(${fmt(z, 3)}) = ${fmt(answer)}.`, fr: `P(Z > ${fmt(z, 3)}) = 1 − Φ(${fmt(z, 3)}) = ${fmt(answer)}.` }
          : { en: `P(Z < ${fmt(z, 3)}) = Φ(${fmt(z, 3)}) = ${fmt(answer)}.`, fr: `P(Z < ${fmt(z, 3)}) = Φ(${fmt(z, 3)}) = ${fmt(answer)}.` },
      ],
      figure: { dist: 'normal', shade: [above ? [z, Infinity] : [-Infinity, z]], marks: [z] },
      params: { mu, sigma, n, limit, side },
    };
  });

  add('mean', 'central-limit', 'Skewed population, large sample', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [36, 49, 64, 100]);
    const lo = round(mu - rng.step(0.4, 2, 0.1) * se, 2);
    const hi = round(mu + rng.step(0.4, 2, 0.1) * se, 2);
    const [z1, z2] = [(lo - mu) / se, (hi - mu) / se];
    const answer = S.normCdf(z2) - S.normCdf(z1);
    return {
      question: `${cap(c.what)} has mean ${mu} and standard deviation ${sigma} ${c.unit}, and its distribution is clearly skewed. For a random sample of ${n}, what is the approximate probability that the sample mean is between ${fmt(lo)} and ${fmt(hi)}?`,
      precision: 3,
      answer, tolerance: 0.005,
      steps: [
        { en: `The population is not normal, but *n* = ${n} is large: by the central limit theorem X̄ is approximately N(μ, [[σ^{2}|n]]).`, fr: `La population n’est pas normale, mais *n* = ${n} est grand : par le théorème central limite, X̄ suit à peu près N(μ, [[σ^{2}|n]]).` },
        seStep(sigma, n),
        { en: `Standardise both limits: *z*_{1} = ${fmt(z1, 3)} and *z*_{2} = ${fmt(z2, 3)}.`, fr: `On standardise les deux limites : *z*_{1} = ${fmt(z1, 3)} et *z*_{2} = ${fmt(z2, 3)}.` },
        { en: `Φ(${fmt(z2, 3)}) − Φ(${fmt(z1, 3)}) = ${fmt(S.normCdf(z2))} − ${fmt(S.normCdf(z1))} = ${fmt(answer)}.`, fr: `Φ(${fmt(z2, 3)}) − Φ(${fmt(z1, 3)}) = ${fmt(S.normCdf(z2))} − ${fmt(S.normCdf(z1))} = ${fmt(answer)}.` },
      ],
      figure: { dist: 'normal', shade: [[z1, z2]], marks: [z1, z2] },
      params: { mu, sigma, n, lo, hi },
    };
  });

  add('mean', 'mean-quantile', 'Limit that matches a probability', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [9, 16, 25, 36]);
    const [p, z] = rng.pick([[0.9, 1.282], [0.95, 1.645], [0.975, 1.96], [0.99, 2.326]]);
    const above = rng.pick([true, false]);
    const signed = above ? z : -z;
    const answer = mu + signed * se;
    const tail = round(1 - p, 3);
    return {
      question: `${cap(c.what)} is normally distributed with mean ${mu} and standard deviation ${sigma} ${c.unit}. For samples of ${n}, which value does the sample mean ${above ? 'exceed' : 'stay below'} with probability ${tail}?`,
      precision: 2,
      given: [`z_{${p}} = ${z}`],
      answer, tolerance: Math.max(0.006, 0.02 * se),
      steps: [
        seStep(sigma, n),
        { en: `The value cuts off ${tail} in the ${above ? 'upper' : 'lower'} tail, so *z* = ${fmt(signed, 3)}.`, fr: `La valeur laisse ${tail} dans la queue ${above ? 'de droite' : 'de gauche'}, donc *z* = ${fmt(signed, 3)}.` },
        { en: `Go back to the original scale: μ + *z* × [[σ|√n]] = ${mu} ${above ? '+' : '−'} ${z} × ${fmt(se)} = ${fmt(answer, 3)}.`, fr: `On revient à l’échelle de départ : μ + *z* × [[σ|√n]] = ${mu} ${above ? '+' : '−'} ${z} × ${fmt(se)} = ${fmt(answer, 3)}.` },
      ],
      figure: { dist: 'normal', shade: [above ? [z, Infinity] : [-Infinity, -z]], marks: [signed] },
      params: { mu, sigma, n, p, above },
    };
  });

  add('mean', 'standard-error-size', 'Sample size for a given standard error', (rng) => {
    const sigma = rng.int(6, 30);
    const target = rng.pick([0.5, 0.8, 1, 1.2, 1.5, 2]);
    const raw = (sigma / target) ** 2;
    const answer = Math.ceil(raw - 1e-9);
    return {
      question: `A population has standard deviation ${sigma}. What is the smallest sample size for which the standard error of the mean is at most ${target}?`,
      answer, tolerance: 0,
      steps: [
        { en: `You need [[σ|√n]] ≤ ${target}, so √n ≥ [[${sigma}|${target}]] = ${fmt(sigma / target)}.`, fr: `Il faut [[σ|√n]] ≤ ${target}, donc √n ≥ [[${sigma}|${target}]] = ${fmt(sigma / target)}.` },
        { en: `Square it: *n* ≥ ${fmt(raw)}.`, fr: `On met au carré : *n* ≥ ${fmt(raw)}.` },
        { en: `Always round a sample size up: *n* = ${answer}.`, fr: `On arrondit toujours une taille d’échantillon vers le haut : *n* = ${answer}.` },
      ],
      params: { sigma, target },
    };
  });

  // ---------------------------------------------------------------- intervals

  add('intervals', 'z-interval', 'Interval with known variance', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [16, 25, 36, 49, 64]);
    const xbar = round(mu + rng.normal() * se, 1);
    const L = rng.pick(LEVELS);
    const upper = rng.pick([true, false]);
    const answer = xbar + (upper ? 1 : -1) * L.z * se;
    return {
      question: `${cap(c.what)} is normally distributed with known standard deviation ${sigma} ${c.unit}. A random sample of ${n} has mean ${fmt(xbar)}. What is the ${upper ? 'upper' : 'lower'} bound of the ${L.level}% confidence interval for μ?`,
      precision: 2,
      given: LEVELS.map((l) => `z_{${l.p}} = ${l.z}`),
      answer, tolerance: Math.max(0.006, 0.02 * se),
      steps: [
        { en: `A ${L.level}% interval leaves ${fmt(1 - L.p)} in each tail, so use *z*_{${L.p}} = ${L.z}.`, fr: `Un intervalle à ${L.level} % laisse ${fmt(1 - L.p)} dans chaque queue : on prend *z*_{${L.p}} = ${L.z}.` },
        seStep(sigma, n),
        { en: `Margin of error: ${L.z} × ${fmt(se)} = ${fmt(L.z * se)}.`, fr: `Marge d’erreur : ${L.z} × ${fmt(se)} = ${fmt(L.z * se)}.` },
        { en: `${upper ? 'Upper' : 'Lower'} bound: ${fmt(xbar)} ${upper ? '+' : '−'} ${fmt(L.z * se)} = ${fmt(answer, 3)}.`, fr: `Borne ${upper ? 'supérieure' : 'inférieure'} : ${fmt(xbar)} ${upper ? '+' : '−'} ${fmt(L.z * se)} = ${fmt(answer, 3)}.` },
      ],
      figure: { dist: 'normal', shade: [[-L.z, L.z]], marks: [-L.z, L.z] },
      params: { xbar, sigma, n, p: L.p, upper },
    };
  });

  add('intervals', 't-interval', 'Interval from a small sample', (rng) => {
    const n = rng.int(5, 7);
    const xs = sample(rng, n, rng.int(12, 40), rng.int(2, 5));
    const L = rng.pick(LEVELS.slice(0, 2));
    const t = round(S.tInv(L.p, n - 1), 3);
    const upper = rng.pick([true, false]);
    const se = S.sd(xs) / Math.sqrt(n);
    const answer = S.mean(xs) + (upper ? 1 : -1) * t * se;
    return {
      question: `These observations come from a normal population with unknown variance. What is the ${upper ? 'upper' : 'lower'} bound of the ${L.level}% confidence interval for μ?`,
      data: xs.map((x) => fmt(x)),
      precision: 2,
      given: [`t_{${L.p}; ${n - 1}} = ${t}`, `z_{${L.p}} = ${L.z}`],
      answer, tolerance: Math.max(0.006, 0.02 * se),
      steps: [
        ...sampleSteps(xs),
        { en: `σ is unknown and estimated by *s*, so use the t distribution with *n* − 1 = ${n - 1} degrees of freedom: *t* = ${t}, not *z*.`, fr: `σ est inconnu et estimé par *s* : on prend la loi t à *n* − 1 = ${n - 1} degrés de liberté, *t* = ${t}, et non *z*.` },
        { en: `Margin of error: *t* × [[s|√n]] = ${t} × ${fmt(se)} = ${fmt(t * se)}.`, fr: `Marge d’erreur : *t* × [[s|√n]] = ${t} × ${fmt(se)} = ${fmt(t * se)}.` },
        { en: `${upper ? 'Upper' : 'Lower'} bound: ${fmt(S.mean(xs))} ${upper ? '+' : '−'} ${fmt(t * se)} = ${fmt(answer, 3)}.`, fr: `Borne ${upper ? 'supérieure' : 'inférieure'} : ${fmt(S.mean(xs))} ${upper ? '+' : '−'} ${fmt(t * se)} = ${fmt(answer, 3)}.` },
      ],
      figure: { dist: 't', df: n - 1, shade: [[-t, t]], marks: [-t, t] },
      params: { xs, p: L.p, upper },
    };
  });

  add('intervals', 'proportion-interval', 'Interval for a proportion', (rng) => {
    const n = rng.pick([100, 150, 200, 250, 400, 500]);
    const x = Math.round(n * rng.step(0.2, 0.8, 0.01));
    const L = rng.pick(LEVELS);
    const upper = rng.pick([true, false]);
    const p = x / n;
    const se = Math.sqrt((p * (1 - p)) / n);
    const answer = p + (upper ? 1 : -1) * L.z * se;
    return {
      question: `In a random sample of ${n} residents, ${x} support a new tram line. What is the ${upper ? 'upper' : 'lower'} bound of the approximate ${L.level}% confidence interval for the proportion in favour?`,
      precision: 3,
      given: LEVELS.map((l) => `z_{${l.p}} = ${l.z}`),
      answer, tolerance: 0.0015,
      steps: [
        { en: `p̂ = [[${x}|${n}]] = ${fmt(p)}.`, fr: `p̂ = [[${x}|${n}]] = ${fmt(p)}.` },
        { en: `Standard error: √(p̂(1 − p̂) / *n*) = √(${fmt(p)} × ${fmt(1 - p)} / ${n}) = ${fmt(se, 5)}.`, fr: `Erreur standard : √(p̂(1 − p̂) / *n*) = √(${fmt(p)} × ${fmt(1 - p)} / ${n}) = ${fmt(se, 5)}.` },
        { en: `Bound: ${fmt(p)} ${upper ? '+' : '−'} ${L.z} × ${fmt(se, 5)} = ${fmt(answer)}.`, fr: `Borne : ${fmt(p)} ${upper ? '+' : '−'} ${L.z} × ${fmt(se, 5)} = ${fmt(answer)}.` },
      ],
      figure: { dist: 'normal', shade: [[-L.z, L.z]], marks: [-L.z, L.z] },
      params: { x, n, p: L.p, upper },
    };
  });

  add('intervals', 'margin-size', 'Sample size for a margin of error', (rng) => {
    const sigma = rng.int(5, 25);
    const margin = rng.pick([1, 1.5, 2, 2.5, 3]);
    const L = rng.pick(LEVELS);
    const raw = ((L.z * sigma) / margin) ** 2;
    const answer = Math.ceil(raw - 1e-9);
    return {
      question: `The population standard deviation is ${sigma}. What is the smallest sample size that gives a ${L.level}% confidence interval for μ with a margin of error of at most ${margin} (so a total width of ${fmt(2 * margin)})?`,
      given: LEVELS.map((l) => `z_{${l.p}} = ${l.z}`),
      answer, tolerance: 0,
      steps: [
        { en: `The margin of error is *z* × [[σ|√n]]. You need ${L.z} × [[${sigma}|√n]] ≤ ${margin}.`, fr: `La marge d’erreur est *z* × [[σ|√n]]. Il faut ${L.z} × [[${sigma}|√n]] ≤ ${margin}.` },
        { en: `Solve for *n*: *n* ≥ ([[${L.z} × ${sigma}|${margin}]])^{2} = ${fmt(raw, 2)}.`, fr: `On isole *n* : *n* ≥ ([[${L.z} × ${sigma}|${margin}]])^{2} = ${fmt(raw, 2)}.` },
        { en: `Round up: *n* = ${answer}.`, fr: `On arrondit vers le haut : *n* = ${answer}.` },
      ],
      params: { sigma, margin, z: L.z },
    };
  });

  add('intervals', 'width-scaling', 'Effect of a larger sample on the width', (rng) => {
    const k = rng.pick([2, 3, 4, 9]);
    const n = rng.pick([20, 25, 40, 50]);
    const lo = rng.step(10, 40, 0.5);
    const width = rng.step(3, 12, 0.5);
    const answer = width / Math.sqrt(k);
    return {
      question: `With ${n} observations and a known σ, the 95% confidence interval for μ is [${fmt(lo)}; ${fmt(lo + width)}]. What would the width of the 95% interval be with ${n * k} observations?`,
      precision: 2,
      answer, tolerance: tol(answer),
      steps: [
        { en: `Current width: ${fmt(lo + width)} − ${fmt(lo)} = ${fmt(width)}.`, fr: `Largeur actuelle : ${fmt(lo + width)} − ${fmt(lo)} = ${fmt(width)}.` },
        { en: `The width is 2*z*[[σ|√n]]: it depends on *n* through √n only. Multiplying *n* by ${k} divides the width by √${k}.`, fr: `La largeur vaut 2*z*[[σ|√n]] : elle dépend de *n* seulement par √n. Multiplier *n* par ${k} divise la largeur par √${k}.` },
        { en: `New width: [[${fmt(width)}|√${k}]] = ${fmt(answer)}.`, fr: `Nouvelle largeur : [[${fmt(width)}|√${k}]] = ${fmt(answer)}.` },
      ],
      params: { lo, width, k },
    };
  });

  // --------------------------------------------------------------------- tests

  add('tests', 'z-p-value', 'p-value with known variance', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [16, 25, 36, 64]);
    const side = rng.pick(['≠', '>', '<']);
    const sign = side === '≠' ? rng.pick([-1, 1]) : side === '>' ? 1 : -1;
    const xbar = round(mu + sign * rng.step(0.8, 2.4, 0.1) * se, 2);
    const z = (xbar - mu) / se;
    const one = 1 - S.normCdf(Math.abs(z));
    const answer = side === '≠' ? 2 * one : one;
    const a = Math.abs(z);
    return {
      question: `${cap(c.what)} is normally distributed with known standard deviation ${sigma} ${c.unit}. A random sample of ${n} has mean ${fmt(xbar)}. You test H_{0}: μ = ${mu} against H_{1}: μ ${side} ${mu}. What is the p-value?`,
      precision: 3,
      answer, tolerance: PROB_TOL,
      steps: [
        seStep(sigma, n),
        { en: `Test statistic: *z* = [[x̄ − μ_{0}|σ/√n]] = [[${fmt(xbar)} − ${mu}|${fmt(se)}]] = ${fmt(z, 3)}.`, fr: `Statistique de test : *z* = [[x̄ − μ_{0}|σ/√n]] = [[${fmt(xbar)} − ${mu}|${fmt(se)}]] = ${fmt(z, 3)}.` },
        side === '≠'
          ? { en: `H_{1} is two-sided, so count both tails: 2 × P(Z > ${fmt(a, 3)}) = ${fmt(answer)}.`, fr: `H_{1} est bilatérale : on compte les deux queues. 2 × P(Z > ${fmt(a, 3)}) = ${fmt(answer)}.` }
          : { en: `H_{1} points ${side === '>' ? 'up' : 'down'}, so count one tail: P(Z ${side} ${fmt(z, 3)}) = ${fmt(answer)}.`, fr: `H_{1} va vers ${side === '>' ? 'le haut' : 'le bas'} : on compte une seule queue. P(Z ${side} ${fmt(z, 3)}) = ${fmt(answer)}.` },
      ],
      figure: {
        dist: 'normal', marks: side === '≠' ? [-a, a] : [z],
        shade: side === '≠' ? [[-Infinity, -a], [a, Infinity]] : [side === '>' ? [z, Infinity] : [-Infinity, z]],
      },
      params: { mu, sigma, n, xbar, side },
    };
  });

  add('tests', 't-statistic', 'Test statistic from raw data', (rng) => {
    const n = rng.int(5, 7);
    const centre = rng.int(15, 40);
    let xs, mu0;
    do {
      xs = sample(rng, n, centre, rng.int(2, 5));
      mu0 = centre + rng.pick([-3, -2, -1, 1, 2, 3]);
    } while (Math.abs(S.mean(xs) - mu0) < 0.3);
    const se = S.sd(xs) / Math.sqrt(n);
    const answer = (S.mean(xs) - mu0) / se;
    return {
      question: `These observations come from a normal population with unknown variance. You test H_{0}: μ = ${mu0} against H_{1}: μ ≠ ${mu0}. What is the value of the test statistic?`,
      data: xs.map((x) => fmt(x)),
      precision: 3,
      answer, tolerance: Math.max(0.005, 0.01 * Math.abs(answer)),
      steps: [
        ...sampleSteps(xs),
        { en: `Estimated standard error: [[s|√n]] = [[${fmt(S.sd(xs))}|√${n}]] = ${fmt(se)}.`, fr: `Erreur standard estimée : [[s|√n]] = [[${fmt(S.sd(xs))}|√${n}]] = ${fmt(se)}.` },
        { en: `*t* = [[x̄ − μ_{0}|s/√n]] = [[${fmt(S.mean(xs))} − ${mu0}|${fmt(se)}]] = ${fmt(answer)}. Keep the sign. Under H_{0} it follows a t distribution with ${n - 1} degrees of freedom.`, fr: `*t* = [[x̄ − μ_{0}|s/√n]] = [[${fmt(S.mean(xs))} − ${mu0}|${fmt(se)}]] = ${fmt(answer)}. On garde le signe. Sous H_{0}, elle suit une loi t à ${n - 1} degrés de liberté.` },
      ],
      figure: { dist: 't', df: n - 1, shade: [], marks: [answer] },
      params: { xs, mu0 },
    };
  });

  add('tests', 't-decision', 'Decision at the usual levels', (rng) => {
    const n = rng.int(8, 25);
    const df = n - 1;
    const crit = [0.95, 0.975, 0.995].map((p) => round(S.tInv(p, df), 3));
    let t;
    do t = round(rng.pick([-1, 1]) * rng.step(0.8, 3.8, 0.01), 2);
    while (crit.some((c) => Math.abs(Math.abs(t) - c) < 0.03));
    const passed = crit.filter((c) => Math.abs(t) > c).length;
    const answer = 3 - passed;
    const choices = [
      'Reject H_{0} at 1%, 5% and 10%',
      'Reject H_{0} at 5% and 10%, but not at 1%',
      'Reject H_{0} at 10%, but not at 5% or 1%',
      'Do not reject H_{0} at 10%',
    ];
    const pv = 2 * (1 - S.tCdf(Math.abs(t), df));
    const list3 = [['10%', 0.95], ['5%', 0.975], ['1%', 0.995]];
    return {
      question: `A sample of ${n} from a normal population with unknown variance gives the test statistic *t* = ${fmt(t)} for H_{0}: μ = μ_{0} against H_{1}: μ ≠ μ_{0}. What do you conclude?`,
      given: list3.map(([, p], i) => `t_{${p}; ${df}} = ${crit[i]}`),
      choices, answer, tolerance: 0,
      steps: [
        { en: `H_{1} is two-sided: reject at level α when |*t*| is above *t*_{1−α/2} with ${df} degrees of freedom. Here |*t*| = ${fmt(Math.abs(t))}.`, fr: `H_{1} est bilatérale : on rejette au niveau α si |*t*| dépasse *t*_{1−α/2} à ${df} degrés de liberté. Ici |*t*| = ${fmt(Math.abs(t))}.` },
        ...list3.map(([level, p], i) => {
          const yes = Math.abs(t) > crit[i];
          return {
            en: `At ${level}: ${fmt(Math.abs(t))} ${yes ? '>' : '<'} ${crit[i]}, so ${yes ? 'reject' : 'do not reject'}.`,
            fr: `À ${level.replace('%', ' %')} : ${fmt(Math.abs(t))} ${yes ? '>' : '<'} ${crit[i]}, donc ${yes ? 'on rejette' : 'on ne rejette pas'}.`,
          };
        }),
        { en: `The p-value, ${fmt(pv)}, agrees: reject at every level above it.`, fr: `La p-value, ${fmt(pv)}, dit la même chose : on rejette à tout niveau plus grand qu’elle.` },
      ],
      figure: { dist: 't', df, shade: [[-Infinity, -Math.abs(t)], [Math.abs(t), Infinity]], marks: [-Math.abs(t), Math.abs(t)] },
      params: { t, df },
    };
  });

  add('tests', 'rejection-limit', 'Rejection limit for the sample mean', (rng) => {
    const { c, n, sigma, mu, se } = setting(rng, [16, 25, 36, 64]);
    const [alpha, p, z] = rng.pick([[10, 0.9, 1.282], [5, 0.95, 1.645], [1, 0.99, 2.326]]);
    const up = rng.pick([true, false]);
    const answer = mu + (up ? 1 : -1) * z * se;
    return {
      question: `${cap(c.what)} is normally distributed with known standard deviation ${sigma} ${c.unit}. With a sample of ${n}, you test H_{0}: μ = ${mu} against H_{1}: μ ${up ? '>' : '<'} ${mu} at the ${alpha}% level. ${up ? 'Above' : 'Below'} which sample mean do you reject H_{0}?`,
      precision: 2,
      given: [`z_{${p}} = ${z}`, `z_{${round(1 - (1 - p) / 2, 3)}} = ${fmt(S.normInv(1 - (1 - p) / 2), 3)}`],
      answer, tolerance: Math.max(0.006, 0.02 * se),
      steps: [
        { en: `H_{1} is one-sided, so all of α = ${alpha}% is in the ${up ? 'upper' : 'lower'} tail: use *z*_{${p}} = ${z}.`, fr: `H_{1} est unilatérale : tout α = ${alpha} % est dans la queue ${up ? 'de droite' : 'de gauche'}. On prend *z*_{${p}} = ${z}.` },
        seStep(sigma, n),
        { en: `Limit: ${mu} ${up ? '+' : '−'} ${z} × ${fmt(se)} = ${fmt(answer, 3)}.`, fr: `Limite : ${mu} ${up ? '+' : '−'} ${z} × ${fmt(se)} = ${fmt(answer, 3)}.` },
      ],
      figure: { dist: 'normal', shade: [up ? [z, Infinity] : [-Infinity, -z]], marks: [up ? z : -z] },
      params: { mu, sigma, n, p, up },
    };
  });

  // ---------------------------------------------------------------------- chi2

  const cell = (o, e) => `[[(${o} − ${fmt(e, 2)})^{2}|${fmt(e, 2)}]]`;

  add('chi2', 'goodness-of-fit', 'Fit to equal proportions', (rng) => {
    const k = rng.int(3, 5);
    const base = rng.int(15, 40);
    let observed;
    do {
      observed = Array.from({ length: k - 1 }, () => base + rng.int(-9, 9));
      observed.push(k * base - S.sum(observed));
    } while (observed[k - 1] < 5 || observed.every((o) => o === base));
    const expected = observed.map(() => base);
    const answer = S.chi2Stat(observed, expected);
    return {
      question: `${k * base} visitors choose between ${k} entrances. You test H_{0}: all entrances are equally likely. What is the chi-squared statistic?`,
      precision: 3,
      table: { head: ['Entrance', ...observed.map((_, i) => 'ABCDE'[i])], rows: [['Visitors', ...observed.map(String)]] },
      answer, tolerance: tol(answer),
      steps: [
        { en: `Expected count under H_{0}: [[${k * base}|${k}]] = ${base} for each entrance.`, fr: `Effectif attendu sous H_{0} : [[${k * base}|${k}]] = ${base} pour chaque entrée.` },
        { en: `χ^{2} = Σ [[(O − E)^{2}|E]] = ${observed.map((o) => cell(o, base)).join(' + ')} = ${fmt(answer)}.`, fr: `χ^{2} = Σ [[(O − E)^{2}|E]] = ${observed.map((o) => cell(o, base)).join(' + ')} = ${fmt(answer)}.` },
        { en: `Under H_{0} it approximately follows a χ^{2} distribution with ${k} − 1 = ${k - 1} degrees of freedom.`, fr: `Sous H_{0}, elle suit à peu près une loi du χ^{2} à ${k} − 1 = ${k - 1} degrés de liberté.` },
      ],
      figure: { dist: 'chi2', df: k - 1, shade: [[answer, Infinity]], marks: [answer] },
      params: { observed, expected },
    };
  });

  const COLS = ['Train', 'Bus', 'Bike'];
  const ROWS = ['Under 30', '30 or over'];

  add('chi2', 'expected-count', 'Expected count under independence', (rng) => {
    const table = ROWS.map(() => COLS.map(() => rng.int(8, 45)));
    const i = rng.int(0, 1);
    const j = rng.int(0, 2);
    const row = S.sum(table[i]);
    const col = table[0][j] + table[1][j];
    const total = S.sum(table.flat());
    const answer = (row * col) / total;
    return {
      question: `You test whether age and means of transport are independent. What is the expected count under H_{0} for “${ROWS[i]}” and “${COLS[j]}”?`,
      precision: 2,
      table: { head: ['', ...COLS], rows: table.map((r, q) => [ROWS[q], ...r.map(String)]) },
      answer, tolerance: tol(answer),
      steps: [
        { en: `Totals: row “${ROWS[i]}” = ${row}, column “${COLS[j]}” = ${col}, whole table = ${total}.`, fr: `Totaux : ligne « ${ROWS[i]} » = ${row}, colonne « ${COLS[j]} » = ${col}, tout le tableau = ${total}.` },
        { en: `Expected count = [[row total × column total|grand total]] = [[${row} × ${col}|${total}]] = ${fmt(answer)}.`, fr: `Effectif attendu = [[total ligne × total colonne|total général]] = [[${row} × ${col}|${total}]] = ${fmt(answer)}.` },
      ],
      params: { table, i, j },
    };
  });

  add('chi2', 'independence-statistic', 'Statistic for a two-by-two table', (rng) => {
    let table, expected, answer;
    do {
      table = [0, 1].map(() => [rng.int(10, 50), rng.int(10, 50)]);
      expected = S.expectedCounts(table);
      answer = S.chi2Stat(table.flat(), expected.flat());
    } while (answer < 0.3 || answer > 15);
    const o = table.flat();
    const e = expected.flat();
    return {
      question: `Two groups answered yes or no to the same question. What is the chi-squared statistic of the test of independence, without continuity correction?`,
      precision: 3,
      table: { head: ['', 'Yes', 'No'], rows: table.map((r, i) => [`Group ${i + 1}`, ...r.map(String)]) },
      // Expected counts rounded to two decimals move the result a little.
      answer, tolerance: Math.max(0.01, 0.015 * answer),
      steps: [
        { en: `Expected counts, row total × column total / grand total: ${e.map((x) => fmt(x, 2)).join('; ')} (row by row).`, fr: `Effectifs attendus, total ligne × total colonne / total général : ${e.map((x) => fmt(x, 2)).join(' ; ')} (ligne par ligne).` },
        { en: `χ^{2} = Σ [[(O − E)^{2}|E]] = ${o.map((x, i) => cell(x, e[i])).join(' + ')} = ${fmt(answer)}.`, fr: `χ^{2} = Σ [[(O − E)^{2}|E]] = ${o.map((x, i) => cell(x, e[i])).join(' + ')} = ${fmt(answer)}.` },
        { en: 'Degrees of freedom: (2 − 1) × (2 − 1) = 1.', fr: 'Degrés de liberté : (2 − 1) × (2 − 1) = 1.' },
      ],
      figure: { dist: 'chi2', df: 1, shade: [[answer, Infinity]], marks: [answer] },
      params: { table },
    };
  });

  add('chi2', 'independence-decision', 'Degrees of freedom and decision', (rng) => {
    const r = rng.int(2, 4);
    const k = rng.int(3, 4);
    const df = (r - 1) * (k - 1);
    const wrong = r * k - 1;
    const crit = round(S.chi2Inv(0.95, df), 3);
    const critWrong = round(S.chi2Inv(0.95, wrong), 3);
    // Half the time the statistic falls between both limits, so the df matters.
    let stat;
    do stat = rng.pick([rng.step(crit * 0.4, crit, 0.01), rng.step(crit, critWrong, 0.01), rng.step(crit, critWrong, 0.01), rng.step(critWrong, critWrong * 1.3, 0.01)]);
    while (Math.abs(stat - crit) < 0.1 || Math.abs(stat - critWrong) < 0.1);
    stat = round(stat, 2);
    const reject = stat > crit;
    return {
      question: `A test of independence on a table with ${r} rows and ${k} columns gives χ^{2} = ${fmt(stat)}. What do you conclude at the 5% level?`,
      given: [`χ^{2}_{0.95; ${df}} = ${crit}`, `χ^{2}_{0.95; ${wrong}} = ${critWrong}`],
      choices: [
        `${df} degrees of freedom, reject independence`,
        `${df} degrees of freedom, do not reject independence`,
        `${wrong} degrees of freedom, reject independence`,
        `${wrong} degrees of freedom, do not reject independence`,
      ],
      answer: reject ? 0 : 1, tolerance: 0,
      steps: [
        { en: `Degrees of freedom: (rows − 1) × (columns − 1) = ${r - 1} × ${k - 1} = ${df}.`, fr: `Degrés de liberté : (lignes − 1) × (colonnes − 1) = ${r - 1} × ${k - 1} = ${df}.` },
        { en: `The test only rejects for large values. Critical value: ${crit}.`, fr: `Le test rejette seulement pour les grandes valeurs. Valeur critique : ${crit}.` },
        { en: `${fmt(stat)} ${reject ? '>' : '<'} ${crit}, so ${reject ? 'reject independence: the two variables seem related' : 'do not reject: the data are compatible with independence'}.`, fr: `${fmt(stat)} ${reject ? '>' : '<'} ${crit}, donc ${reject ? 'on rejette l’indépendance : les deux variables semblent liées' : 'on ne rejette pas : les données sont compatibles avec l’indépendance'}.` },
      ],
      figure: { dist: 'chi2', df, shade: [[crit, Infinity]], marks: [stat] },
      params: { r, k, stat },
    };
  });

  return { TOPICS, list };
});
