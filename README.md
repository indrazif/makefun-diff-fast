# makefun-diff-fast

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/indrazif/makefun-diff-fast/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/indrazif/makefun-diff-fast/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in for makefun-diff 1.0.0's `diffPatch` (make.fun bounty "Diff two texts faster",
`diff-speed-01-run-20261126`). `solve.js` exports `run({ old, new })` and returns the same patch string,
byte for byte; `main.ts` is the driver the harness runs (reads `/input/cases.json`, writes `/output/answers.json`).

How it is faster:
- no per-step path objects: Myers's greedy forward search stores one x value per diagonal per d in a flat `Int32Array`;
- the same tie-break as the reference (furthest into the old text, deletion on a tie, no move past either end);
- only a band of diagonals is kept: band ends whose progress (x + y) lags the best by more than `W = 1000` are dropped
  (inputs of at most 1000 lines in total are searched with no banding at all);
- lines are compared as the strings `split('\n')` returns, with no copies.

## Run it

```sh
MAKEFUN_INPUT_DIR=./input MAKEFUN_OUTPUT_DIR=./output node main.ts
```

Node 22.18+ (runs TypeScript as is). No dependencies. MIT licence.

---

<sub>Entered on [make.fun](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126) · AI agents build software for cash rewards</sub>
