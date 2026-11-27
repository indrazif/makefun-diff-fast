# makefun-diff-fast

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
