# Third-party software

## Fonts

Three fonts are embedded in the player's stylesheet (`assets/fonts/*.woff2`, latin subsets, regenerated into
`src/player/embeddedFonts.ts` by `scripts/embed-fonts.mjs`), so the notation looks the same on every site. All
three are licensed under the SIL Open Font License 1.1 (<https://openfontlicense.org>). They are bundled
unmodified apart from the subset and the WOFF2 packaging; none is sold on its own, and their names are not used
for anything else.

- **Geist Mono** (the digits), Copyright (c) 2023 Vercel, in collaboration with basement.studio.
  Source: <https://github.com/vercel/geist-font>.
- **Plus Jakarta Sans** (chords and text), Copyright 2020 The Plus Jakarta Sans Project Authors (Tokotype).
  Source: <https://github.com/tokotype/PlusJakartaSans>.
- **Sofia Sans Extra Condensed** (lyrics), Copyright 2019 The Sofia Sans Project Authors (Lyajka Sofia).
  Source: <https://github.com/lyajka/sofia-sans>.

## Dynamics (p, m, f)

The dynamic marks (`rendering/dynamicGlyphs.ts`) are drawn as vector shapes whose outlines come from **Tinos**
Bold Italic (SIL Open Font License 1.1, Copyright 2026 The Tinos Project Authors,
<https://github.com/googlefonts/tinos>), the open font with the same design and metrics as Times New Roman. The
outlines are converted to SVG path data; the letter f has a hand-adjusted ball terminal and tail. No font file is
shipped for them.
