# Two years of made-up students

`node tools/sim/students/run.mjs --out <dir> [--compare] [--seeds n] [names]`, run from `desktop/`.

Plays 24 students (`people.ts`) for 760 days through the app's real store, rounds, game and exam plan.
Only the clock and the student are made up. `--compare` also plays each one always and never following
the plan. The full set with `--compare` is 72 runs and takes a while, so run it in the background.

- `<dir>/<name>.json`: a diary, exams, pests, counts, and anything that looked like a bug.
- `<dir>/saves/<name>-d91.json` and so on: saves to open in the app at that point (localStorage `lockin.save.v2`).
- "ready" for an exam comes from a simple forgetting curve in `play.ts`. Use it to compare, never as a mark.
