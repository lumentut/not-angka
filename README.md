# @nodelyra/not-angka

[![CI](https://github.com/lumentut/not-angka/actions/workflows/ci.yml/badge.svg)](https://github.com/lumentut/not-angka/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@nodelyra/not-angka)](https://www.npmjs.com/package/@nodelyra/not-angka)
[![license](https://img.shields.io/npm/l/@nodelyra/not-angka)](LICENSE)

Render **numbered music notation for human voices** (Not Angka, SATB choir scores) from JSON, and play it in the browser.
Plain DOM and SVG, Web Audio for sound, typed, no framework needed.

**[Documentation](https://lumentut.github.io/not-angka/)** · **[Live demo](https://lumentut.github.io/not-angka/demo)**

```sh
npm install @nodelyra/not-angka
```

```js
import { createScorePlayer } from "@nodelyra/not-angka";

// `score` is the score JSON; see the documentation for the format.
createScorePlayer(document.getElementById("score"), score);
```

Or without a build step:

```html
<div id="score"></div>
<script src="https://unpkg.com/@nodelyra/not-angka"></script>
<script>
  NodelyraPlayer.createScorePlayer(document.getElementById("score"), score);
</script>
```

- **Player** (`createScorePlayer`): a whole song on paper-sized pages, with transport, tempo, loop and a part mixer.
- **Excerpt** (`createExcerptPlayer`, `mountExcerpts`): a few bars inside an article, isolated in a shadow tree.
- **Server side:** `renderScoreToSvg(score)` returns the score as an SVG string.

Two entry points keep a page light: `@nodelyra/not-angka/render` only draws (no sound code, also for Node) and
`@nodelyra/not-angka/play` plays; `@nodelyra/not-angka` is both together.

Examples are in [`examples/`](examples). Released under the [MIT licence](LICENSE).

INDNJC
