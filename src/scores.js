// Score per topic. Pure functions: the page decides where to store the result.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Scores = api;
})(globalThis, function () {
  const RECENT = 10; // answers kept per topic
  const ENOUGH = 3;  // answers needed before a topic can be called weak

  const empty = () => ({ right: 0, total: 0, recent: [] });
  const get = (scores, topic) => scores[topic] || empty();

  /** Returns new scores with one more answer. */
  function record(scores, topic, correct) {
    const s = get(scores, topic);
    return {
      ...scores,
      [topic]: {
        right: s.right + (correct ? 1 : 0),
        total: s.total + 1,
        recent: [...s.recent, correct ? 1 : 0].slice(-RECENT),
      },
    };
  }

  /** Share of recent answers that are right, pulled towards 1/2 when there are few. */
  function level(scores, topic) {
    const { recent } = get(scores, topic);
    return (recent.reduce((a, b) => a + b, 0) + 1) / (recent.length + 2);
  }

  /** The topic with the most recent mistakes, or null if nothing stands out. */
  function weakest(scores, topics) {
    const candidates = topics.filter((t) => {
      const { recent } = get(scores, t);
      return recent.length >= ENOUGH && recent.includes(0);
    });
    return candidates.sort((a, b) => level(scores, a) - level(scores, b))[0] ?? null;
  }

  /** Random topic, drawn more often when its recent answers are weak. */
  function drawTopic(scores, topics, random) {
    const weights = topics.map((t) => 1.1 - level(scores, t));
    let left = random * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < topics.length; i++) if ((left -= weights[i]) < 0) return topics[i];
    return topics[topics.length - 1];
  }

  /** Reads stored text; anything damaged is dropped instead of breaking the page. */
  function parse(text, topics) {
    let data;
    try { data = JSON.parse(text); } catch { return {}; }
    if (!data || typeof data !== 'object') return {};
    const clean = {};
    for (const t of topics) {
      const s = data[t];
      if (s && Number.isInteger(s.right) && Number.isInteger(s.total) && s.right >= 0 &&
          s.total >= s.right && Array.isArray(s.recent)) {
        clean[t] = { right: s.right, total: s.total, recent: s.recent.map((x) => (x ? 1 : 0)).slice(-RECENT) };
      }
    }
    return clean;
  }

  return { RECENT, get, record, level, weakest, drawTopic, parse };
});
