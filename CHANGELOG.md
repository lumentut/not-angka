# Changelog

## Unreleased

**Fixed**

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
