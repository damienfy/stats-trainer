// One small drawing per topic, showing the idea of the topic.
(function (root) {
  const curve = (mid, spread, height, base = 104) => {
    const pts = [];
    for (let x = 8; x <= 192; x += 2)
      pts.push(`${x},${(base - height * Math.exp(-(((x - mid) / spread) ** 2) / 2)).toFixed(1)}`);
    return `M${pts.join(' L')}`;
  };
  const dot = (x, y, r = 5) => `<circle class="solid" cx="${x}" cy="${y}" r="${r}"/>`;
  const line = (d, extra = '') => `<path class="line ${extra}" d="${d}"/>`;

  const drawings = {
    // Shots on a target: grouped (low variance) but off centre (bias).
    estimators: '<circle class="line paper" cx="100" cy="60" r="52"/><circle class="line" cx="100" cy="60" r="34"/><circle class="line" cx="100" cy="60" r="15"/>' +
      [[122, 34], [132, 42], [118, 45], [130, 28], [138, 34]].map(([x, y]) => dot(x, y)).join(''),
    // The likelihood is highest at the estimate.
    likelihood: `<path class="paper" d="${curve(112, 32, 84)} L192,104 L8,104Z"/>` + line(curve(112, 32, 84)) +
      line('M8,104 H192') + line('M112,20 V104', 'dash') + dot(112, 20, 7),
    // The mean varies less than one observation.
    mean: line(curve(100, 42, 38)) + `<path class="paper" d="${curve(100, 13, 90)}Z"/>` + line(curve(100, 13, 90)) + line('M8,104 H192'),
    // Most intervals contain the true value; one misses it.
    intervals: line('M100,8 V112', 'dash') +
      [[62, 126, 18], [78, 142, 35], [118, 182, 52], [54, 118, 69], [70, 134, 86], [82, 146, 103]]
        .map(([a, b, y]) => line(`M${a},${y} H${b}`) + `<circle class="line ${a > 100 ? 'paper' : 'solid'}" cx="${(a + b) / 2}" cy="${y}" r="5"/>`).join(''),
    // The shaded tail is the p-value.
    tests: `<path class="paper" d="${curve(92, 34, 84)} L192,104 L8,104Z"/>` +
      `<clipPath id="tail"><rect x="134" y="0" width="66" height="120"/></clipPath>` +
      `<path class="solid" clip-path="url(#tail)" d="${curve(92, 34, 84)} L192,104 L8,104Z"/>` +
      line(curve(92, 34, 84)) + line('M8,104 H192'),
    // Observed counts against expected counts.
    chi2: [[20, 58], [66, 84], [112, 40], [158, 66]].map(([x, h]) =>
      `<rect class="solid" x="${x}" y="${104 - h}" width="24" height="${h}"/>`).join('') +
      line('M10,42 H190', 'dash') + line('M8,104 H192'),
  };
  root.Art = {
    draw: (topic) => `<svg class="art" viewBox="0 0 200 120" aria-hidden="true">${drawings[topic]}</svg>`,
  };
})(globalThis);
