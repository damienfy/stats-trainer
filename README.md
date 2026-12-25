# Stats trainer

A web page that generates statistics exercises with random numbers and shows a worked solution, step by step.

- 27 exercise types in 6 topics: bias, variance and MSE; maximum likelihood and method of moments; distribution of the sample mean; confidence intervals; tests on a mean; chi-squared tests.
- Interface and questions in English, solutions in English or French.
- Rounds of five questions, by topic or mixed, with a hint for most questions and a retry of what you missed.
- A score per topic, kept in your browser only. Mixed rounds favour your weak topics.
- A small calculator for the normal, t and chi-squared distributions.
- No server, no dependencies, no tracking.

## Open it

Download the repository and open `index.html` in a browser on a computer.

The layout also fits phones, but phones usually cannot open a folder of local files as a web page. For that, the page has to be hosted somewhere.

## Run the tests

With Node.js (tested with version 26) and nothing else to install:

```
node --test
```

The tests compare the distributions with published table values and numerical integration, recompute every exercise answer with a second method over 500 random draws, and check that common mistakes are marked wrong.

## Good to know

- Answers accept about 1% of rounding error. Sample sizes must be exact.
- The exercises are original and general. They do not follow a particular course: compare the topics with your own syllabus.
- The tests check the numbers. The wording of the explanations has not been reviewed by a statistics teacher.

Built with Claude Code.
