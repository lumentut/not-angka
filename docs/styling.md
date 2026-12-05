## Styling and words

The **player** (not the excerpt, which has its own [styling](#styling-an-excerpt)) styles itself with variables on its root element (`.nlp`). Set them in your own CSS:

```css
.nlp {
  --nlp-accent: #0a7c66; /* buttons, cursor line, beat dot */
  --nlp-bg: #f6f3ea; /* behind the pages */
  --nlp-bar: #ffffff; /* control bar */
  --nlp-fg: #1a1a1a; /* text */
  --nlp-border: #d8d2c0;
  --nlp-chord: #cdeedb; /* the chord in effect */
  --nlp-orchid: #eba6f5; /* playing-note colors for parts with a `color` */
}
```

The score itself is drawn in near-black on white (light theme) or light on dark (dark theme). The words on the
controls come from `labels` (for the player and the excerpt alike), so a translation is one object:

```js
createScorePlayer(element, score, {
  label: "Pemutar partitur",
  labels: {
    play: "Putar",
    pause: "Jeda",
    stop: "Berhenti",
    loop: "Ulangi",
    metronome: "Metronom",
    tempo: "Tempo (BPM)",
    mute: "Bisukan",
    solo: "Solo",
    parts: "Part",
    failed: "Tidak bisa diputar.",
  },
});
```

## Size and loading

The library is small; the fonts are what make the default script big. Measured, minified and gzipped:

| Build                                                     | Size                      |
| --------------------------------------------------------- | ------------------------- |
| `dist/nodelyra-player.global.js` (with the three fonts)   | 220 KB, **134 KB** gzipped |
| `dist/nodelyra-player.lite.global.js` (no fonts)          | 87 KB, **32 KB** gzipped   |

- **Script tag, fonts wanted** (a blog that should look like the editor): the default script. The fonts are
  inside it, so nothing else is downloaded or requested from a third party.
- **Script tag, fonts not wanted** (your page already sets the notation in its own fonts, or system fonts are fine):
  load `https://unpkg.com/@nodelyra/not-angka/dist/nodelyra-player.lite.global.js` instead, a quarter of the size.
  The notation then uses your page's fonts through the stacks `Geist Mono, ui-monospace` (digits),
  `Plus Jakarta Sans, system-ui` (chords) and `Sofia Sans Extra Condensed, Arial Narrow` (lyrics).
- **npm and a bundler:** the fonts are a separate module that is loaded by a dynamic `import()` only when a player is made
  with `fonts` not `false`. A host that has its own fonts passes `fonts: false` and the ~130 KB never leaves the server
  (the Nodelyra app does this, because `next/font` supplies the faces); a host that wants them gets them as a lazy chunk.
  The code alone is about 34 KB gzipped.
- **Many excerpts on a page:** they share one parsed stylesheet (a constructable stylesheet, adopted by every shadow
  tree; a `<style>` element where the browser has none) and are drawn lazily, as above.
- **Load it with `defer`**, as in the quick start, so it never blocks the page's text. A deferred script runs after the
  page is parsed, so its `onload` finds every JSON block. (A strict content security policy forbids the inline `onload`:
  then call `NodelyraPlayer.mountExcerpts()` from a script of your own, after this one.)
