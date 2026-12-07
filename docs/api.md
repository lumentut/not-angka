## API

### Which entry to import

The package has two halves, so a page loads only the one it needs:

| Entry | For | Names |
| --- | --- | --- |
| `@nodelyra/not-angka/render` | Showing scores, in a browser or on a server. Loads no sound code. | `renderScoreToSvg`, `loadScore`, `normalizeScore`, `scoreViewOf`, `pageMetrics`, `formatTempo`, `DEFAULT_PAGE_LAYOUT`, `ScoreFormatError`, the playing highlights (below), and the score types |
| `@nodelyra/not-angka/play` | Playing scores and showing them playing. | `createScorePlayer`, `createExcerptPlayer`, `mountExcerpts`, `compilePerformance`, `localPerformanceSource`, `createPlayerStore`, `createWebAudioOutput`, `clampPlayTempo`, `DEFAULT_LABELS`, and the player types |
| `@nodelyra/not-angka` | Both together (what the `<script>` and `require` builds hold). | everything above |

Every name is in exactly one of the first two. `play` draws with the same code as `render`, so a page that plays
loads both; a page that only shows scores loads about 45% of the code. The two subpaths are ES modules; the
examples below import from the root, which works the same.

### `createScorePlayer(element, score, options?)`

Puts the pages, playhead, controls and sound inside `element` and returns a `ScorePlayer`. It throws a
`ScoreFormatError` before touching the page when `score` cannot be drawn.

| option      | meaning                                                        | default          |
| ----------- | -------------------------------------------------------------- | ---------------- |
| `theme`     | `"light"`, `"dark"` or `"auto"` (the visitor's system setting) | `"auto"`         |
| `controls`  | Show the control bar                                           | `true`           |
| `height`    | CSS height of the player; the pages scroll inside it           | `"30rem"`        |
| `loop`      | Start with loop on                                             | `false`          |
| `metronome` | Start with the metronome on                                    | `false`          |
| `tempo`     | Start at this tempo (BPM) instead of the score's               | the score's      |
| `zoom`      | Scale the pages (1 = the player's width; more scrolls sideways) | `1`              |
| `label`     | Accessible name of the player                                  | `"Score player"` |
| `labels`    | The words on the controls (see below)                          | English          |
| `fonts`     | Load the editor's embedded fonts; `false` when your page sets the notation in its own (see [Size and loading](#size-and-loading)) | `true` |

`ScorePlayer`:

|                                             |                                                                                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `play()`                                    | Compile and play the whole score; resolves once it has started                                                                                                     |
| `pause()` / `resume()` / `toggle()`         | Hold, continue, or whichever comes next                                                                                                                            |
| `stop()`                                    | Stop and go back to the start                                                                                                                                      |
| `setTempo(bpm \| null)`                     | Play at this tempo (`null` = the score's), also while playing                                                                                                      |
| `setLoop(on)` / `setMetronome(on)`          |                                                                                                                                                                    |
| `toggleMute(partId)` / `toggleSolo(partId)` | A soloed part silences every part that is not soloed                                                                                                               |
| `setVolume("music" \| "metronome", level)`  | Turn one channel up or down (0..1), also while playing                                                                                                             |
| `setPartVolume(partId, level)`              | Turn one part up or down (0..1) within the music                                                                                                                   |
| `setZoom(zoom)`                             | Scale the pages (see the `zoom` option)                                                                                                                            |
| `setTheme("light" \| "dark" \| "auto")`     | Change the look while showing (the pages are redrawn)                                                                                                              |
| `parts`                                     | `[{ id, name }]`, to build your own mixer                                                                                                                          |
| `snapshot`                                  | `{ status, message, position, duration, tempo, loop, metronome, mix, volumes, partVolumes, ends }` (`ends` counts the times it played to the end, not stopped); `status` is `"idle"`, `"loading"`, `"playing"`, `"paused"` or `"error"`; times are seconds |
| `subscribe(listener)`                       | Called with a snapshot on every change; returns an unsubscribe function                                                                                            |
| `update(score)`                             | Show another score (stops playing)                                                                                                                                 |
| `destroy()`                                 | Stop, release the sound device and remove the player from the page                                                                                                 |

Call `destroy()` when the element leaves the page. Browsers start sound only after a click or tap, so call
`play()` from a click handler (or use the Play button); the library never plays by itself.

```js
const player = createScorePlayer(element, twinkle, {
  controls: false,
  loop: true,
  tempo: 80,
});
player.subscribe(({ status, position, duration }) => {
  progress.value = duration ? position / duration : 0;
  playButton.textContent = status === "playing" ? "Pause" : "Play";
});
playButton.onclick = () => player.toggle();
```

### `createExcerptPlayer(element, score, options?)`

Draws an excerpt inside `element` and returns an `ExcerptPlayer`. The notation is laid out at the width of the element
(no paper, title block, footer or scrolling), flows onto more lines when the element gets narrower, and the
element needs no height of its own. A few bars read best on one line, so when the default size would take two lines and 80% of it (14px down to 11px) fits
on one, the excerpt shrinks to fit. A size you choose (`size`), a `page.note_size` the score writes, or `break_after`
line breaks of its own are never overridden. Otherwise the bars are spread evenly over the lines (five bars on two lines
are 3 and 2, never 4 and 1). It throws a `ScoreFormatError` before touching the page when `score` cannot be
drawn. It needs a browser (`document`, shadow DOM): create it in an effect or on `DOMContentLoaded`, not on a server.

| option      | meaning                                                                                                                         | default                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `controls`  | `"basic"`: Play/Pause/Resume, Stop and the time. `"full"`: adds loop, tempo, metronome and the part mixer. `false`: no bar      | `"basic"`                  |
| `info`      | The line of score facts above the notation, such as `do = G · 3/4 · ♩ = 84` (the info lines of the page setup, filled in)        | `true`                     |
| `header`    | The whole title block (title, subtitle, info, credits) instead of the info line                                                  | `false`                    |
| `size`      | Digit size in px, 10 to 28; lyrics follow at the page default's ratio (18 over 15). A size you choose is never shrunk          | the score's `page.note_size`, else `14`, shrinking to `11` to fit one line |
| `theme`     | `"light"`, `"dark"` or `"auto"` (the visitor's system setting)                                                                    | `"auto"`                   |
| `loop`      | Start with loop on                                                                                                               | `false`                    |
| `metronome` | Start with the metronome on                                                                                                      | `false`                    |
| `tempo`     | Start at this tempo (BPM) instead of the score's                                                                                 | the score's                |
| `label`     | Accessible name of the excerpt                                                                                                   | `"Score excerpt"`          |
| `labels`    | The words on the controls (as for the player, see [Styling the player and words](#styling-and-words))                            | English                    |
| `fonts`     | Load the embedded fonts; `false` to use your page's (see [Size and loading](#size-and-loading))                                  | `true`                     |

`ExcerptPlayer`:

|                                                  |                                                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `play()`                                         | Compile and play; resolves once it has started (call it from a click)                                     |
| `pause()` / `resume()` / `toggle()`              | Hold, continue, or whichever comes next                                                                   |
| `stop()`                                         | Stop and go back to the start                                                                             |
| `setTempo(bpm \| null)`                          | Play at this tempo (`null` = the score's)                                                                 |
| `setLoop(on)` / `setMetronome(on)`               |                                                                                                           |
| `toggleMute(partId)` / `toggleSolo(partId)`      | For a score with several parts                                                                            |
| `setSize(px)`                                    | Draw at another digit size; the excerpt lays out again and keeps playing                                  |
| `setTheme("light" \| "dark" \| "auto")`          | Change the look while showing                                                                             |
| `update(score)`                                  | Show another score (stops playing). Throws `ScoreFormatError` for JSON that cannot be drawn                |
| `snapshot` / `subscribe(listener)`               | The state (`status`, `position`, `duration`, ...) as for the player, and a listener for changes           |
| `destroy()`                                      | Stop, release the sound device and remove the excerpt from the page                                       |

Starting an excerpt stops any other excerpt that is playing on the page. Call `destroy()` when the element leaves
the page.

```js
import { createExcerptPlayer } from "@nodelyra/not-angka";

const excerpt = createExcerptPlayer(document.getElementById("example"), score, { size: 16, controls: "full" });
excerpt.subscribe(({ status }) => console.log(status)); // "idle", "loading", "playing", "paused", "error"
```

### `mountExcerpts(root?, options?)`

Finds every `<script type="application/json" data-not-angka>` under `root` (default `document`), places an excerpt
right after it and returns `{ players, destroy() }`. Excerpts are **drawn lazily**: a block is laid out and mounted
only when it comes within a screen of the viewport (the place is kept with a minimum height until then), so a page
with thirty excerpts costs only the ones being read. `players` fills as they are drawn; `destroy()` cancels the
waiting ones, destroys the drawn ones and removes their places (for a single-page app, when the content goes).
A block is mounted once, so calling it again after adding content only mounts the new blocks. `options` are the
defaults for every block (including `lazy`, default `true`: `lazy: false` draws them all at once), and what is written on a tag wins. Invalid JSON shows its error at once; a score that cannot
be drawn shows its error when its turn comes; the other blocks are not affected.

| attribute on the tag                | same as option          |
| ----------------------------------- | ----------------------- |
| `data-controls="basic\|full\|none"` | `controls` (`none` is `false`) |
| `data-info="false"`                 | `info: false`           |
| `data-header`                       | `header: true`          |
| `data-size="16"`                    | `size`                  |
| `data-theme="light\|dark"`          | `theme`                 |
| `data-loop`                         | `loop: true`            |
| `data-tempo="80"`                   | `tempo`                 |
| `data-label="..."`                  | `label`                 |
| `data-fonts="false"`                | `fonts: false`          |
| `data-lazy="false"`                 | `lazy: false` (draw at once, as `createExcerptPlayer` does) |

```html
<script type="application/json" data-not-angka data-size="16" data-controls="full">{ ... }</script>
```

### Styling an excerpt

An excerpt draws inside a **shadow tree**, so it looks the same on every site: your theme's CSS cannot restyle it and
its CSS cannot leak into your page. The notation is set in the editor's fonts (Geist Mono digits, Plus Jakarta Sans
chords and text, Sofia Sans Extra Condensed lyrics), embedded in the script (SIL OFL, see
[`THIRD_PARTY.md`](THIRD_PARTY.md)), so no font file or font request is needed.

What you can change is the excerpt's **host element**, `.nlp-shadow` (the `div` the shadow tree hangs from). A rule of
your page outranks the built-in values, and CSS variables reach inside:

| on `.nlp-shadow`                    | what it does                                                                            | default                  |
| ----------------------------------- | --------------------------------------------------------------------------------------- | ------------------------ |
| `margin`, `max-width`, `width`      | Spacing and width of the excerpt                                                        | `1.25em 0`, `100%`       |
| `--nlp-accent`                      | The Play button, the playhead and the beat dot                                          | blue                     |
| `--nlp-ink`, `--nlp-rule`           | The notation, and its lines and barlines                                                | `--nlp-fg`, `--nlp-muted`|
| `--nlp-bar`                         | The card's background                                                                   | white (dark in dark mode)|
| `--nlp-fg`, `--nlp-muted`, `--nlp-border` | Text, secondary text (the clock), the card's border                               | near-black, gray, blue-gray |
| `--nlp-chord`, `--nlp-playing-muted`, `--nlp-orchid`, `--nlp-periwinkle`, `--nlp-sky`, `--nlp-ivory`, `--nlp-sage` | The playing marks: the chord in effect, muted parts, and the colour of a part with a `color` | as the player |

```css
.nlp-shadow {
  --nlp-accent: #0f766e;
  margin: 2rem auto;
  max-width: 36rem;
}
```

Light and dark follow the visitor's system setting; `data-theme` / `theme` forces one. The digit size is the `size`
option (default 14px), not CSS.

### `renderScoreToSvg(score, { style?, annotate? })`

The whole score as one SVG string, every page stacked. It needs no browser, so use it on a server or at build
time:

```js
import { writeFileSync } from "node:fs";
import { renderScoreToSvg } from "@nodelyra/not-angka/render"; // or "@nodelyra/not-angka": the render entry loads no sound code
import twinkle from "./twinkle.json" with { type: "json" };

writeFileSync("twinkle.svg", renderScoreToSvg(twinkle));
```

It is black on white by default. `style: { ink, rule, page }` sets the colors; `annotate: true` adds
`data-role` and `data-owner` to every shape (which score element it draws).

### `normalizeScore(score)` and `compilePerformance(score)`

`normalizeScore` (from `/render`) returns the complete `Score` document (defaults filled). `compilePerformance` (from `/play`) returns the notes
to play: `{ tempo, ticks_per_quarter, duration, parts, measures, notes, cues }`, where each note has `pitch` (MIDI
number, middle C is 60), `start`, `duration` (ticks), `level` (loudness 0 to 1), and `part_id`. Repeats and
endings are unrolled and ties are joined. Only the written notes are in it: chord symbols are drawn and highlighted
while playing, but they are not sounded. Use it to drive your own sound engine; `ScorePlayer` uses it itself.

### Your own voice

Sound is made note by note by a *voice*, a `ToneVoice` (`(context, tone, destination) => void`): it creates the
note's audio nodes, starts them at `tone.at` and connects them to `destination`, the bus of the note's part. The
default is `sineVoice`. Give `createWebAudioOutput(context?, later?, voice?)` your own, for a sampled instrument for
example; volumes, mute and solo and the fade on stop come with the output, so the voice only plays the note, up to
`NOTE_PEAK * tone.level` at its loudest. Then hand the output to the player, which takes only the parts of its
environment you replace:

```js
import { createScorePlayer, createWebAudioOutput } from "@nodelyra/not-angka/play";

createScorePlayer(element, score, {}, { createOutput: () => createWebAudioOutput(undefined, undefined, myVoice) });
```

### Building your own player

If `createScorePlayer`'s view is not what you want, the entries also export the pieces it is made of. From `/render`:
`scoreViewOf` (a score as pages), `pageMetrics` and `formatTempo`. From `/play`: `createPlayerStore` with
`createWebAudioOutput` (the playback store and its sound device) and `clampPlayTempo`. Nodelyra's own player and
embed pages use these.

**Playing highlights.** To draw what is playing over the pages with your own player, `/render` exports the marks
and styles the library's player uses. They read the page layout only and make no sound, so they work with any
sound engine, a soundfont for example (give `createPlayerStore` your own `createOutput`, an `AudioOutput`):

- `cursorMarks(page, eventIds)`: the boxes behind the notes playing and the playhead line (`CursorMarks`).
- `beatDot(page, position)`: where the beat dot goes (`BeatDot`; `position` is a `BeatPosition`); `DOT_RADIUS` gives its sizes.
- `activeChordKey(music, position)` and `activeChordBox(page, key)`: the chord in effect, and where to draw its box.
- `playingTones(...)`: the colour each playing note takes from its part (`NoteTone`).
- `playingNoteCss(eventIds, scope)` and `playingChordCss(key, scope)`: the style rules that make the playing digits and
  the chord bold, scoped to a selector of yours; `PLAYING_GLYPH_SCALE` and `PLAYING_PAD_X` are their sizes.
- `beatDotGap(system)`: the least room a system needs above it for the dot to clear the lyrics above (`loadScore` already applies it).
