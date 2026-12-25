# Stats trainer

**Practise statistics five questions at a time. New numbers every time, and every solution worked out step by step.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/home-dark.png">
  <img src="docs/home-light.png" alt="Home page: a mixed round, then six coloured topic cards, each with a drawing and a score">
</picture>

Past papers run out, and you end up remembering the answers. This page never runs out: it draws new numbers for each question, checks your answer and shows you the full reasoning, with the curve.

## How a round goes

| Answer | Understand | Retry |
|:---:|:---:|:---:|
| <img src="docs/question.png" width="220" alt="A question about a p-value, with an answer field and a hint button"> | <img src="docs/solution.png" width="220" alt="The solution: a normal curve with both tails shaded, then three numbered steps"> | <img src="docs/summary.png" width="220" alt="Round summary: 4 out of 5, with a button to retry the missed question"> |
| Type `0.25`, `0,25`, `25%` or `1/4`. Ask for a hint if you are stuck. | See the curve and each step, in English or in French. | Redo only what you missed, with new numbers. |

Your score stays in your browser. Mixed rounds bring back the topics you miss most.

## What you can practise

There are 27 types of exercise in six topics:

| Topic | Examples |
|---|---|
| **Bias, variance and MSE** | Compare three estimators, find the constant that removes a bias |
| **Likelihood and moments** | Exponential, uniform, geometric, Poisson and discrete models |
| **Distribution of the mean** | Tail probabilities, central limit theorem, standard error |
| **Confidence intervals** | Known or unknown variance, proportions, sample size |
| **Tests on a mean** | p-values, t statistics, decisions, rejection limits |
| **Chi-squared tests** | Goodness of fit, independence, degrees of freedom |

A built-in **Tables** panel replaces the printed normal, t and chi-squared tables.

## Try it

There is nothing to install. On a computer, [download the project](https://github.com/damienfy/stats-trainer/archive/refs/heads/main.zip), unzip it and open `index.html`. It works offline.

## Can you trust the answers?

A trainer that marks you wrong by mistake is worse than none, so the numbers are tested:

- **Two methods.** Each answer is computed again in a second way, over 500 random draws per exercise type. Maximum likelihood formulas, for example, are checked by searching for the maximum numerically.
- **Known values.** The distributions are compared with published tables and with numerical integration.
- **Classic mistakes.** Forgetting √n, using z instead of t or doubling a one-sided p-value must be marked wrong.

What the tests cannot check is the wording: no statistics teacher has reviewed the explanations. Topics also vary between courses, so compare them with your own syllabus.

## Under the hood

Plain HTML, CSS and JavaScript, with no framework, dependency, server or tracking.

| File | Role |
|---|---|
| `src/stats.js` | Normal, t and chi-squared distributions, written from scratch |
| `src/exercises.js` | The 27 exercise generators and their solutions |
| `src/round.js`, `src/scores.js` | Choice of questions and scores |
| `src/curve.js`, `src/art.js` | Curves and drawings, as SVG |
| `src/app.js` | The page itself |

To run the tests with Node.js (tested with version 26):

```bash
node --test
```

---

Built with [Claude Code](https://claude.com/claude-code).
