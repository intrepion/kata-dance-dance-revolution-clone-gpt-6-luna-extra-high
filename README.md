# Pulse//Step

## Play online

[Play Pulse//Step](https://intrepion.github.io/kata-dance-dance-revolution-clone-gpt-6-luna-extra-high/) — free, playable in your browser.

A self-contained, browser-based rhythm game inspired by arcade dance games. The game includes an original synthesized synthwave track, three generated step charts, timing judgements, combo and life systems, keyboard and touch controls, pause/resume, and a saved local high score.

## Play

Open `index.html` in a modern browser. Select Basic, Standard, or Expert, then choose **Start Game**. Use the arrow keys or `A S W D` to hit notes as they reach the target line. On touch screens, use the four buttons below the cabinet. Press `Escape` or `P` to pause.

Audio is synthesized in the browser with the Web Audio API and starts after the player begins a round. The best score is stored in browser local storage.

## Arcade metadata

See [docs/arcade-metadata.md](docs/arcade-metadata.md) for the game-owned manifest and screenshot provenance.

## TypeScript source

Run `npm ci`, `npm run typecheck` and `npm run build` before committing `game.ts` and its emitted `game.js`. Pages continues to serve `game.js` directly.
