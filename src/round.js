// Chooses the exercise types of a round of questions.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./scores.js') : root.Scores);
  if (node) module.exports = api;
  else root.Round = api;
})(globalThis, function (Scores) {
  const LENGTH = 5;

  /**
   * Types for one round. `topic` is a topic id, or 'all' for a mixed round that
   * favours weak topics. A type comes back only once its whole topic is used up.
   */
  function plan(list, scores, topic, random = Math.random) {
    const topics = [...new Set(list.map((e) => e.topic))];
    const round = [];
    while (round.length < LENGTH) {
      const id = topic === 'all' ? Scores.drawTopic(scores, topics, random()) : topic;
      const types = list.filter((e) => e.topic === id);
      const uses = (e) => round.filter((x) => x === e).length;
      const least = Math.min(...types.map(uses));
      const options = types.filter((e) => uses(e) === least);
      const fresh = options.filter((e) => e !== round[round.length - 1]);
      const pool = fresh.length ? fresh : options;
      round.push(pool[Math.floor(random() * pool.length)]);
    }
    return round;
  }
  return { LENGTH, plan };
});
