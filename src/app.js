// Page behaviour: home, round of questions, summary.
(function () {
  const { TOPICS, list } = Exercises;
  const { createRng, fmt, parseAnswer, isCorrect, toHtml } = Tools;
  const $ = (id) => document.getElementById(id);
  const topicIds = TOPICS.map((t) => t.id);
  const finePointer = matchMedia('(pointer: fine)');

  // Storage can be blocked (private browsing): the page then works without memory.
  const store = {
    read(key) { try { return localStorage.getItem('stats-trainer.' + key); } catch { return null; } },
    write(key, value) { try { localStorage.setItem('stats-trainer.' + key, value); } catch { /* not saved */ } },
  };

  let scores = Scores.parse(store.read('scores'), topicIds);
  let lang = store.read('lang') === 'fr' ? 'fr' : 'en';
  let round = null; // { topic, types, results }
  let address = ''; // hash of the current question
  let type, exercise, outcome, hinted; // outcome: null, 'hit', 'miss' or 'shown'

  function show(screen, topic) {
    for (const id of ['home', 'play', 'summary']) $(id).hidden = id !== screen;
    document.body.dataset.topic = topic || '';
    scrollTo(0, 0);
  }
  // Browsers refuse this when it happens too often; the page still works.
  function setAddress(hash, push) {
    const url = location.pathname + location.search + hash;
    try { history[push ? 'pushState' : 'replaceState'](null, '', url); } catch { /* not updated */ }
  }

  // ---- home ----
  function meter(id) {
    const { recent, right, total } = Scores.get(scores, id);
    const cells = Array.from({ length: Scores.RECENT }, (_, i) =>
      `<i class="${recent[i] === undefined ? '' : recent[i] ? 'hit' : 'miss'}"></i>`).join('');
    return `<span class="meter" aria-hidden="true">${cells}</span>` +
      `<span class="count">${total ? `${right} of ${total} right` : 'Not started'}</span>`;
  }

  function renderHome() {
    const weak = Scores.weakest(scores, topicIds);
    const notes = (t) => [t.id === weak && 'Needs work', t.unconfirmed && 'Check your syllabus']
      .filter(Boolean).map((n) => `<span class="tag">${n}</span>`).join('');
    $('topics').innerHTML = TOPICS.map((t) =>
      `<li><button type="button" class="tile" data-topic="${t.id}">${Art.draw(t.id)}` +
      `<span class="tile-text"><span class="name">${t.name}</span>${notes(t)}${meter(t.id)}</span></button></li>`).join('');
    $('mixed-note').textContent = weak
      ? 'All topics, with more of the ones you miss' : 'A bit of every topic';
    $('reset').hidden = !Object.keys(scores).length;
  }
  function goHome(push = true) {
    round = null;
    renderHome();
    show('home');
    if (push) setAddress('', true);
  }

  // ---- round ----
  function startRound(topic, types = Round.plan(list, scores, topic), seed) {
    const entering = !round;
    round = { topic, types, results: [] };
    ask(seed, entering);
  }

  function ask(seed = Math.floor(Math.random() * 1e6), push = false) {
    type = round.types[round.results.length];
    exercise = type.build(createRng(seed));
    outcome = null;
    hinted = false;
    // Keeps the same exercise after a reload, and makes it possible to bookmark it.
    address = `#${type.id}-${seed}`;
    setAddress(address, push);
    show('play', type.topic);
    renderQuestion();
    // On phones, focusing the field would open the keyboard over the question.
    (finePointer.matches ? $('answer').querySelector('input') : $('title')).focus({ preventScroll: true });
  }

  function renderProgress() {
    const { types, results } = round;
    $('progress').innerHTML = types.map((_, i) =>
      `<i class="${results[i] ? results[i].outcome === 'hit' ? 'hit' : 'miss' : i === results.length && !outcome ? 'now' : ''}"></i>`).join('');
    $('progress').setAttribute('aria-label', `Question ${Math.min(results.length + (outcome ? 0 : 1), types.length)} of ${types.length}`);
  }

  function renderQuestion() {
    $('title').innerHTML = toHtml(type.title);
    $('question').innerHTML = toHtml(exercise.question);
    $('data').innerHTML = (exercise.data || []).map((x) => `<li>${toHtml(x)}</li>`).join('');
    $('given').innerHTML = (exercise.given || []).map((g) => `<span>${toHtml(g)}</span>`).join('');
    const t = exercise.table;
    $('table').innerHTML = !t ? '' :
      `<table><thead><tr>${t.head.map((h) => `<th scope="col">${toHtml(h)}</th>`).join('')}</tr></thead><tbody>` +
      t.rows.map((r) => `<tr><th scope="row">${toHtml(r[0])}</th>${r.slice(1).map((c) => `<td>${toHtml(c)}</td>`).join('')}</tr>`).join('') +
      '</tbody></table>';
    $('answer').className = exercise.choices ? 'choices' : 'number';
    $('answer').innerHTML = exercise.choices
      ? exercise.choices.map((c, i) => `<label><input type="radio" name="choice" value="${i}"><span>${toHtml(c)}</span></label>`).join('')
      // A text keyboard on phones: number pads often have no minus sign.
      : '<label for="value">Your answer</label><input type="text" id="value" autocomplete="off" autocapitalize="off" spellcheck="false">' +
        (exercise.precision ? `<p class="precision">At least ${exercise.precision} decimals</p>` : '');
    $('message').textContent = '';
    renderAnswerState();
  }

  function finish(result) {
    outcome = result;
    round.results.push({ type, outcome });
    scores = Scores.record(scores, type.topic, result === 'hit');
    store.write('scores', JSON.stringify(scores));
    $('message').textContent = '';
    renderAnswerState();
    $('next').focus({ preventScroll: true });
    $('solution').scrollIntoView({ block: 'start' });
  }

  function renderAnswerState() {
    if (!exercise) return;
    const done = outcome !== null;
    renderProgress();
    $('solution').hidden = $('feedback').hidden = !done;
    $('form').querySelector('.actions').hidden = done;
    // The first step is the hint; a one-step solution has none to give.
    $('show-hint').hidden = hinted || exercise.steps.length < 2;
    $('hint').lang = $('steps').lang = lang;
    $('hint').innerHTML = hinted && !done ? toHtml(exercise.steps[0][lang]) : '';
    const inputs = [...$('answer').querySelectorAll('input')];
    inputs.forEach((input) => { input.disabled = done; });
    if (!done) return;
    if (exercise.choices) {
      inputs.forEach((input, i) => {
        input.parentElement.classList.toggle('correct', i === exercise.answer);
        input.parentElement.classList.toggle('wrong', input.checked && i !== exercise.answer);
      });
    }
    const answer = exercise.choices ? toHtml(exercise.choices[exercise.answer]) : fmt(exercise.answer);
    $('feedback').className = outcome === 'hit' ? 'hit' : 'miss';
    $('verdict').innerHTML = `<strong>${{ hit: 'Right', miss: 'Not quite', shown: 'Here is how' }[outcome]}</strong> <span>The answer is ${answer}</span>`;
    $('next').textContent = round.results.length < round.types.length ? 'Next question' : 'See my result';
    $('steps').innerHTML = exercise.steps.map((s) => `<li>${toHtml(s[lang])}</li>`).join('');
    $('figure').innerHTML = exercise.figure ? Curve.draw(exercise.figure) : '';
  }

  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (outcome !== null) return;
    let value;
    if (exercise.choices) {
      const checked = document.querySelector('input[name=choice]:checked');
      if (!checked) { $('message').textContent = 'Choose one of the answers.'; return; }
      value = Number(checked.value);
    } else {
      value = parseAnswer($('value').value);
      if (Number.isNaN(value)) {
        $('message').textContent = 'Enter a number, such as 0.25, 25% or 1/4.';
        $('value').focus();
        return;
      }
    }
    finish(isCorrect(value, exercise) ? 'hit' : 'miss');
  });
  $('reveal').addEventListener('click', () => finish('shown'));
  $('show-hint').addEventListener('click', () => { hinted = true; renderAnswerState(); });
  $('next').addEventListener('click', () => {
    if (round.results.length < round.types.length) ask();
    else renderSummary();
  });

  // ---- summary ----
  function renderSummary() {
    const { results, topic } = round;
    const missed = results.filter((r) => r.outcome !== 'hit');
    $('result').textContent = `${results.length - missed.length} out of ${results.length}`;
    $('result-note').textContent = missed.length
      ? 'Retry what you missed while it is fresh: same kind of question, new numbers.'
      : 'Nothing to correct in this round.';
    $('review').innerHTML = results.map((r) =>
      `<li class="${r.outcome === 'hit' ? 'hit' : 'miss'}"><span>${toHtml(r.type.title)}</span><span>${{ hit: 'Right', miss: 'Missed', shown: 'Solution shown' }[r.outcome]}</span></li>`).join('');
    $('retry').hidden = !missed.length;
    $('again').className = missed.length ? 'secondary' : 'primary';
    show('summary', topic === 'all' ? '' : topic);
    setAddress('');
    $('result').focus({ preventScroll: true });
  }
  $('retry').addEventListener('click', () =>
    startRound(round.topic, round.results.filter((r) => r.outcome !== 'hit').map((r) => r.type)));
  $('again').addEventListener('click', () => startRound(round.topic));

  // ---- navigation ----
  let resetArmed = false;
  function armReset(on) {
    resetArmed = on;
    $('reset').textContent = on ? 'Click again to clear every score for good' : 'Clear my scores';
  }
  $('home').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-topic]');
    if (button) startRound(button.dataset.topic);
  });
  for (const id of ['home-link', 'leave', 'to-topics']) $(id).addEventListener('click', () => goHome());
  $('reset').addEventListener('click', () => {
    // Second click confirms: embedded pages cannot open a browser dialog.
    if (!resetArmed) { armReset(true); return; }
    armReset(false);
    scores = {};
    store.write('scores', '{}');
    renderHome();
  });
  $('reset').addEventListener('blur', () => armReset(false));
  document.querySelectorAll('input[name=lang]').forEach((input) => {
    input.checked = input.value === lang;
    input.addEventListener('change', () => {
      lang = input.value;
      store.write('lang', lang);
      if (round && !$('play').hidden) renderAnswerState();
    });
  });

  // ---- tables ----
  $('open-tables').addEventListener('click', () => $('tables').showModal());
  $('close-tables').addEventListener('click', () => $('tables').close());
  // A click on the backdrop lands on the dialog itself.
  $('tables').addEventListener('click', (event) => { if (event.target === $('tables')) $('tables').close(); });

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
    const [, id, seed] = location.hash.match(/^#(.+)-(\d{1,9})$/) || [];
    const linked = list.find((e) => e.id === id);
    if (!linked) { goHome(false); return; }
    // A linked question opens a round of its topic, starting with that question.
    const planned = Round.plan(list, scores, linked.topic);
    const types = [linked, ...planned.filter((e) => e !== linked), ...planned].slice(0, Round.LENGTH);
    round = { topic: linked.topic, types, results: [] };
    ask(Number(seed));
  }
  // Also fires when the hash is edited. Nothing to do if that question is on screen.
  window.addEventListener('popstate', () => {
    if (!$('play').hidden && location.hash === address) return;
    start();
  });
  start();
})();
