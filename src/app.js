// Page behaviour: shows an exercise, checks the answer, keeps the score.
(function () {
  const { TOPICS, list } = Exercises;
  const { createRng, fmt, parseAnswer, isCorrect, toHtml } = Tools;
  const $ = (id) => document.getElementById(id);
  const topicIds = TOPICS.map((t) => t.id);

  // Storage can be blocked (private browsing): the page then works without memory.
  const store = {
    read(key) { try { return localStorage.getItem('stats-trainer.' + key); } catch { return null; } },
    write(key, value) { try { localStorage.setItem('stats-trainer.' + key, value); } catch { /* not saved */ } },
  };

  let scores = Scores.parse(store.read('scores'), topicIds);
  let lang = store.read('lang') === 'fr' ? 'fr' : 'en';
  let filter = topicIds.includes(store.read('topic')) ? store.read('topic') : 'all';
  let type, exercise, outcome; // outcome: null, 'hit', 'miss' or 'shown'

  // ---- topics ----
  function renderTopics() {
    const row = (id, name, note) => {
      const s = Scores.get(scores, id);
      const dots = s.recent.map((r) => `<span class="dot${r ? ' hit' : ''}"></span>`).join('');
      const count = s.total ? `<span class="count">${s.right} of ${s.total} right</span>` : '';
      return `<li><button type="button" data-topic="${id}"${id === filter ? ' aria-current="true"' : ''}>${name}` +
        (note ? `<span class="note">${note}</span>` : '') +
        (s.total ? `<span class="dots">${dots}${count}</span>` : '') + '</button></li>';
    };
    $('topics').innerHTML = row('all', 'All topics', 'Weak topics come up more often') +
      TOPICS.map((t) => row(t.id, t.name, t.unconfirmed ? 'Check that it is on your syllabus' : '')).join('');
    const weak = Scores.weakest(scores, topicIds);
    $('advice').textContent = weak
      ? `Work on this next: ${TOPICS.find((t) => t.id === weak).name.replace(/^./, (c) => c.toLowerCase())}.` : '';
    $('reset').hidden = !Object.keys(scores).length;
  }

  // ---- exercise ----
  function load(nextType, seed) {
    type = nextType;
    exercise = type.build(createRng(seed));
    outcome = null;
    // Keeps the same exercise after a reload, and makes it possible to bookmark it.
    // Browsers refuse this when it happens too often; the exercise still works.
    try { history.replaceState(null, '', `#${type.id}/${seed}`); } catch { /* address not updated */ }
    renderExercise();
  }

  function next() {
    const topic = filter === 'all' ? Scores.drawTopic(scores, topicIds, Math.random()) : filter;
    const options = list.filter((e) => e.topic === topic && e !== type);
    load(options[Math.floor(Math.random() * options.length)], Math.floor(Math.random() * 1e6));
  }

  function renderExercise() {
    $('title').innerHTML = toHtml(type.title);
    $('question').innerHTML = toHtml(exercise.question);
    $('given').innerHTML = (exercise.given || []).map((g) => `<span>${toHtml(g)}</span>`).join('');
    const t = exercise.table;
    $('table').innerHTML = !t ? '' :
      `<table><thead><tr>${t.head.map((h) => `<th scope="col">${toHtml(h)}</th>`).join('')}</tr></thead><tbody>` +
      t.rows.map((r) => `<tr><th scope="row">${toHtml(r[0])}</th>${r.slice(1).map((c) => `<td>${toHtml(c)}</td>`).join('')}</tr>`).join('') +
      '</tbody></table>';
    $('answer').innerHTML = exercise.choices
      ? exercise.choices.map((c, i) => `<label class="choice"><input type="radio" name="choice" value="${i}"><span>${toHtml(c)}</span></label>`).join('')
      // A text keyboard on phones: number pads often have no minus sign.
      : '<label class="number">Your answer<input type="text" id="value" autocomplete="off" autocapitalize="off" spellcheck="false"></label>';
    $('hint').textContent = '';
    renderSolution();
  }

  function finish(result) {
    outcome = result;
    scores = Scores.record(scores, type.topic, result === 'hit');
    store.write('scores', JSON.stringify(scores));
    renderTopics();
    renderSolution();
    $('verdict').focus();
  }

  function renderSolution() {
    const done = outcome !== null;
    $('solution').hidden = !done;
    document.querySelector('.actions').hidden = done;
    $('answer').querySelectorAll('input').forEach((input) => { input.disabled = done; });
    if (!done) return;
    if (exercise.choices) $('answer').children[exercise.answer].classList.add('correct');
    const answer = exercise.choices ? toHtml(exercise.choices[exercise.answer]) : fmt(exercise.answer);
    $('verdict').className = outcome === 'hit' ? 'hit' : 'miss';
    $('verdict').innerHTML = {
      hit: `Right. The answer is ${answer}.`,
      miss: `Not quite. The answer is ${answer}.`,
      shown: `The answer is ${answer}.`,
    }[outcome];
    $('steps').lang = lang;
    $('steps').innerHTML = exercise.steps.map((s) => `<li>${toHtml(s[lang])}</li>`).join('');
    $('figure').innerHTML = exercise.figure ? Curve.draw(exercise.figure) : '';
  }

  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (outcome !== null) return;
    let value;
    if (exercise.choices) {
      const checked = document.querySelector('input[name=choice]:checked');
      if (!checked) { $('hint').textContent = 'Choose one of the answers.'; return; }
      value = Number(checked.value);
    } else {
      value = parseAnswer($('value').value);
      if (Number.isNaN(value)) {
        $('hint').textContent = 'Enter a number, such as 0.25, 25% or 1/4.';
        $('value').focus();
        return;
      }
    }
    $('hint').textContent = '';
    finish(isCorrect(value, exercise) ? 'hit' : 'miss');
  });
  $('reveal').addEventListener('click', () => { $('hint').textContent = ''; finish('shown'); });
  $('next').addEventListener('click', () => {
    next();
    $('exercise').scrollIntoView({ block: 'start' });
    // On phones, focusing the field would open the keyboard over the question.
    const target = matchMedia('(pointer: fine)').matches ? $('answer').querySelector('input') : $('title');
    target.focus({ preventScroll: true });
  });

  $('topics').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    filter = button.dataset.topic;
    store.write('topic', filter);
    renderTopics();
    next();
    $('topics').querySelector('[aria-current]').focus({ preventScroll: true });
    if (matchMedia('(max-width: 46rem)').matches) $('exercise').scrollIntoView({ block: 'start' });
  });
  $('jump').addEventListener('click', () => {
    $('topics').scrollIntoView({ block: 'start' });
    $('topics').querySelector('[aria-current]').focus({ preventScroll: true });
  });
  $('reset').addEventListener('click', () => {
    if (!confirm('Clear the scores of every topic? This cannot be undone.')) return;
    scores = {};
    store.write('scores', '{}');
    renderTopics();
  });

  document.querySelectorAll('input[name=lang]').forEach((input) => {
    input.checked = input.value === lang;
    input.addEventListener('change', () => {
      lang = input.value;
      store.write('lang', lang);
      renderSolution();
    });
  });

  // ---- calculator ----
  const DISTS = {
    normal: { cdf: Stats.normCdf, inv: Stats.normInv },
    t: { cdf: Stats.tCdf, inv: Stats.tInv },
    chi2: { cdf: Stats.chi2Cdf, inv: Stats.chi2Inv },
  };
  let lastEdited = 'x';
  function calculate() {
    const dist = $('calc-dist').value;
    $('calc-df-field').hidden = dist === 'normal';
    const source = $('calc-' + lastEdited);
    const target = $(lastEdited === 'x' ? 'calc-p' : 'calc-x');
    target.value = '';
    $('calc-message').textContent = '';
    if (!source.value.trim()) return;
    const df = parseAnswer($('calc-df').value);
    const value = parseAnswer(source.value);
    let problem = '';
    if (dist !== 'normal' && !(Number.isInteger(df) && df >= 1 && df <= 1000)) problem = 'Degrees of freedom must be a whole number from 1 to 1000.';
    else if (Number.isNaN(value)) problem = 'Enter a number, such as 1.96.';
    else if (lastEdited === 'p' && !(value > 0 && value < 1)) problem = 'The probability must be between 0 and 1.';
    if (problem) { $('calc-message').textContent = problem; return; }
    target.value = fmt(DISTS[dist][lastEdited === 'x' ? 'cdf' : 'inv'](value, df));
  }
  $('calc-x').addEventListener('input', () => { lastEdited = 'x'; calculate(); });
  $('calc-p').addEventListener('input', () => { lastEdited = 'p'; calculate(); });
  $('calc-df').addEventListener('input', calculate);
  $('calc-dist').addEventListener('change', calculate);

  // ---- start ----
  function start() {
    const [id, seed] = location.hash.slice(1).split('/');
    const linked = list.find((e) => e.id === id);
    if (linked && /^\d{1,9}$/.test(seed)) load(linked, Number(seed));
    else next();
  }
  window.addEventListener('hashchange', start);
  renderTopics();
  start();
})();
