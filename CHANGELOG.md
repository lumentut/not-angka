# Changelog

## Unreleased

**Added**

- Chord symbols as Roman numerals: a score whose `settings.style_profile` is `"classical"` is drawn with numerals and
  figured bass in the key in force ("V⁶₅", "V7/V"; a minor key counts from its "la"). The chords stay stored as symbols.

## 0.1.7

**Added**

- `settings.key_mode: "minor"`: the score is named by its "la" ("la = A" for "do = C"), in the info line and at key
  changes ("6 = A"). Digits and pitches are unchanged. `keyName`, `laOf` and `keyOfLa` are exported.

## 0.1.6

**Added**

- `part_spacing` in a score's page layout (0 to 40 px at the base note size, default 1, the gap used until now): the
  space between the parts of a system.

**Docs**

- The score reference lists the whole page layout (fonts, `system_bracket`, `low_voices_octave_up`, `title_gap` and
  the header fields), slurs, `visible` and `bracketed`.

## 0.1.5

Includes everything listed under 0.1.4, which was not published to npm.

**Added**

- Fermatas (`fermatas` on a measure, in ticks): drawn above the first part on the chords' line, and held twice as
  long in playback.
- Ritardando (a `ritardando` direction with an `end`): "rit." and a dashed line, with playback slowing to 70% of
  the tempo at its last note.
- D.S. al Fine, D.C. al Coda and D.S. al Coda (`navigation`), and the Segno and Coda signs (`segno`, `coda` on a
  measure): drawn and played.

**Behaviour change**

- A "To Coda" is ignored after a D.C. al Fine when the score has a Fine to stop at.

## 0.1.4

**Behaviour change (read before upgrading)**

- **A bar labelled "Refr" or "Coda" is now that section**, from its bar to the next section or label, else to the
  end: it draws and sings one verse without a number, the refrain plays after every verse and the coda once at the
  end. It needs a verse bar before it, only a last "Coda" counts, and a score with a "To Coda" still plays in its
  written order. Nothing in the score is changed.

**Added**

- Custom text and images on the pages (`elements` in the score JSON), drawn by the player and the SVG export. Give
  an `imageHref(assetId)` option where the score has images.
- Text elements take every font the library names for scores and lyrics, besides Roboto and Inter.

**Fixed**

- Playback skips a closing "(0)" (bracketed notes and rests) on the way into the Coda, so the Coda's short bar
  takes its place. Earlier verses still play it.
- The first verse bar after an Intro / Interlude no longer starts with a blank space. A part that is only hidden
  in the verse bars was taken to start a new run there, so room was kept for a name that is never drawn.
- Nor does a Coda (or any later bar) the Intro / Interlude has nothing written in.

## 0.1.3

**Fixed**

- In Safari the playing note jumped to the right of its place. Playing digits were scaled with a CSS transform
  around `transform-box: fill-box`, which Safari does not honour on SVG text. They are now only drawn bold, which
  keeps them centred in every browser.

**Removed**

- `PLAYING_GLYPH_SCALE` (the playing digit is no longer scaled).

## 0.1.2

**Behaviour changes (read before upgrading)**

- **Chord symbols are no longer played.** 0.1.1 played them under a one-part score; that is removed. Chords are
  still drawn and highlighted while the song plays; only the sound is gone.
- **Systems with several lyric verses are a little taller.** Room is now reserved so the playing beat dot of a
  system clears the lowest lyric line of the system above. Page breaks can move for such scores.

**Added**

- Entry points `@nodelyra/not-angka/render` (drawing, no sound code) and `@nodelyra/not-angka/play`; the package root
  still exports everything. The playing highlights (`playingTones`, `playingNoteCss`, `activeChordBox`, ...) are
  exported from `/render`.
- A voice port: `createWebAudioOutput(context?, later?, voice?)` takes a `ToneVoice` (`sineVoice` by default; `NOTE_PEAK`
  is the loudest a voice should reach), so a host can play its own sound (a sampled instrument, say) and keep the
  volume, mute, solo and fade-on-stop stages. See "Your own voice" in `docs/api.md`.
- `createScorePlayer`'s environment (4th argument) may now be partial: pass only what you replace.
- `paginate` accepts `minSpacing`, and `beatDotGap` is exported.

**Fixed**

- A crackling "broken speaker" sound at the first play on some Windows devices: a larger output buffer and a short
  warm-up of the audio device before the first notes.

## 0.1.1

- Chord symbols play under the melody of a one-part score (removed again in 0.1.2).
