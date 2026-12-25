// Seeded random numbers, number formatting, answer parsing, light maths markup.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Tools = api;
})(globalThis, function () {
  /** Seeded generator (mulberry32): the same seed always gives the same exercise. */
  function createRng(seed) {
    let state = seed >>> 0;
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    return {
      next,
      int,
      /** Multiple of step between lo and hi, free of floating-point noise. */
      step: (lo, hi, step) => round(lo + int(0, Math.round((hi - lo) / step)) * step, 6),
      pick: (xs) => xs[int(0, xs.length - 1)],
      normal: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
    };
  }

  function round(x, digits) {
    const r = Number(Math.round(Number(x + 'e' + digits)) + 'e-' + digits);
    return Number.isNaN(r) ? Number(x.toFixed(digits)) : r;
  }

  /** At most `digits` decimals, no trailing zeros, real minus sign. */
  function fmt(x, digits = 4) {
    const text = String(Number(x.toFixed(digits)));
    return (text === '-0' ? '0' : text).replace('-', '−');
  }
  /** Same, with brackets around negative numbers: 3 − (−2). */
  const fmtB = (x, digits) => (x < 0 ? `(${fmt(x, digits)})` : fmt(x, digits));

  /** Reads 0.25, 0,25, .25, 25%, 1/4 and −3. Returns NaN for anything else. */
  function parseAnswer(text) {
    const s = String(text).trim().replace(/[−–]/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
    const number = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)';
    const m = s.match(new RegExp(`^(${number})(?:/(${number}))?(%)?$`));
    if (!m) return NaN;
    const value = Number(m[1]) / (m[2] === undefined ? 1 : Number(m[2])) / (m[3] ? 100 : 1);
    return Number.isFinite(value) ? value : NaN;
  }

  const isCorrect = (value, exercise) =>
    exercise.choices
      ? value === exercise.answer
      : Math.abs(value - exercise.answer) <= exercise.tolerance + 1e-9;

  /** Text to HTML: _{sub}, ^{sup}, *italic*, [[numerator|denominator]]. */
  function toHtml(text) {
    return text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      // Many fonts lose the combining bar of X̄, so CSS draws it instead.
      .replace(/([Xx])\u0304/g, (_, x) =>
        `<span class="bar${x === 'x' ? ' low' : ''}">${x}<span class="bar-name"> bar</span></span>`)
      // Some serif fonts draw χ like a plain x.
      .replace(/χ/g, '<span class="chi">χ</span>')
      // Keep a number on the same line as its equals sign.
      .replace(/([=≥≤≠]) (?=[−\d(])/g, '$1\u00a0')
      .replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>')
      .replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
      .replace(/\*([^*]+)\*/g, '<i>$1</i>')
      .replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g,
        '<span class="frac"><span>$1</span><span class="frac-bar"> / </span><span>$2</span></span>');
  }

  return { createRng, round, fmt, fmtB, parseAnswer, isCorrect, toHtml };
});
