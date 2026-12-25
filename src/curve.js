// Draws a density with its shaded area, as an SVG string.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(
    node ? require('./stats.js') : root.Stats,
    node ? require('./tools.js') : root.Tools
  );
  if (node) module.exports = api;
  else root.Curve = api;
})(globalThis, function (S, { fmt }) {
  const [W, H, BASE, TOP, SIDE] = [560, 200, 165, 12, 24];
  const MIN_GAP = 64; // pixels between two axis labels

  function draw({ dist, df, shade, marks }) {
    const pdf = { normal: S.normPdf, t: (x) => S.tPdf(x, df), chi2: (x) => S.chi2Pdf(x, df) }[dist];
    const far = Math.max(...marks.map(Math.abs));
    const hi = dist === 'chi2' ? Math.max(S.chi2Inv(0.995, df), far * 1.15) : Math.max(3.6, far + 0.6);
    const lo = dist === 'chi2' ? 0 : -hi;
    // With 1 degree of freedom the density is infinite at 0: cut the peak.
    const peak = dist !== 'chi2' ? pdf(0) : df <= 2 ? pdf(0.15) : pdf(df - 2);
    const px = (x) => SIDE + ((x - lo) / (hi - lo)) * (W - 2 * SIDE);
    const py = (x) => BASE - Math.min(pdf(Math.max(x, dist === 'chi2' ? 1e-6 : -Infinity)) / peak, 1) * (BASE - TOP);

    const points = (a, b) => Array.from({ length: 161 }, (_, i) => {
      const x = a + ((b - a) * i) / 160;
      return `${px(x).toFixed(1)},${py(x).toFixed(1)}`;
    });
    const areas = shade.map(([a, b]) => {
      const [from, to] = [Math.max(a, lo), Math.min(b, hi)];
      return `<path class="area" d="M${px(from).toFixed(1)},${BASE} L${points(from, to).join(' ')} L${px(to).toFixed(1)},${BASE}Z"/>`;
    });
    const zero = marks.every((m) => Math.abs(px(m) - px(0)) >= MIN_GAP) ? [0] : [];
    // Two close marks: push their labels apart.
    const close = marks.length === 2 && px(marks[1]) - px(marks[0]) < MIN_GAP + 10 ? 12 : 0;
    const shift = (x) => (close ? (x === marks[0] ? -close : close) : 0);
    const labels = [...zero, ...marks].map((x) =>
      `<text x="${(px(x) + shift(x)).toFixed(1)}" y="${BASE + 22}">${fmt(x, 3)}</text>`);
    const lines = marks.map((x) =>
      `<path class="mark" d="M${px(x).toFixed(1)},${TOP} V${BASE + 5}"/>`);

    const name = { normal: 'Standard normal', t: `Student t with ${df} degrees of freedom`, chi2: `Chi-squared with ${df} degrees of freedom` }[dist];
    const label = `${name} density, marked at ${marks.map((m) => fmt(m, 2)).join(' and ')}`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">` + areas.join('') +
      `<path class="curve" d="M${points(lo, hi).join(' ')}"/>` +
      `<path class="axis" d="M${SIDE},${BASE} H${W - SIDE}"/>` + lines.join('') + labels.join('') + '</svg>';
  }
  return { draw };
});
