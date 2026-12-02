# Authored game coverage

Run from the repository root with Node.js 24:

```sh
npm ci --prefix coverage-tools --ignore-scripts
npm run --prefix coverage-tools report
```

The report covers the full authored game runtime in `game.ts`. It includes untested lines and branches and does not enforce a percentage threshold.

These tests run actual chart, scoring, replay, pause, touch and audio scheduling code with deterministic clocks and stand-ins for browser features. Replay tests cover both completed and failed runs on the same chart. The report does not replace the existing browser smoke test or claim real audio output.
