# Package and development

## Package contents

- `import "@nodelyra/not-angka"` is the supported API above. It is ES modules written file by file, so a
  bundler keeps only what you use; `require("@nodelyra/not-angka")` gets a CommonJS bundle; the `<script>`
  build is a global (`NodelyraPlayer`).
- **Two entry points, for a bundler or Node** (ES modules): `@nodelyra/not-angka/render` draws scores and never
  loads sound code (`renderScoreToSvg`, `loadScore`, `normalizeScore`, the score types, the page helpers), and
  `@nodelyra/not-angka/play` plays and shows them playing (`createScorePlayer`, `createExcerptPlayer`,
  `mountExcerpts`, `compilePerformance`, the playback store and the Web Audio device). `play` draws with the same
  code as `render`, so a page that plays loads both. Each name is exported by exactly one of the two, and
  `import "@nodelyra/not-angka"` is their union (the CommonJS and `<script>` builds are made from it). A page that
  only shows scores loads about 45% of the code (unminified ES modules, without the fonts the player embeds).
- `@nodelyra/not-angka/<folder>/<file>` (for example `.../layout/LayoutEngine`) exposes the internal
  modules the library is built from. They **may change in any release**; use them at your own risk.
- `dist/nodelyra-player.global.js` is the script build with the fonts, `dist/nodelyra-player.lite.global.js` the same without them.
- `examples/` has the Twinkle score as JSON and as a web page (the player), and a blog post with an excerpt.
- Sound is synthesised with Web Audio (a sine tone per voice), and the excerpt's three fonts are inside the script,
  so nothing is downloaded.
- Pages are the paper's size scaled to the width of the player.
- It shows and plays scores; it does not edit them.

## Development

```sh
npm install
npm test                # Vitest (jsdom)
npm run typecheck       # the source, then the source with its tests
npm run build           # dist/esm (ES modules + .d.ts), dist/index.cjs, dist/nodelyra-player.global.js
npm run dev             # rebuild dist/esm on every change
```

The playback compiler (`src/performance`) is checked against shared test cases when they are found (a folder
named by `NODELYRA_FIXTURES`, or `../docs/fixtures`); without them those tests are skipped. A test keeps the
Twinkle example in the Getting started page identical to `examples/twinkle.json`.

## Licence

MIT
