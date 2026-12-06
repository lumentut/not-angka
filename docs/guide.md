# Getting started

- **JSON in, score out.** Describe a song as data; get typeset pages with lyrics and chords, a moving playhead, and sound.
- **Plain DOM and SVG, Web Audio for sound.** No framework required, and it works inside React, Vue, Svelte or a static page.
- **Server friendly.** `renderScoreToSvg` returns the score as an SVG string without a browser.
- **Two ways to show a score.** The full **player** for a whole song, and the **excerpt** for a few bars in a blog post or article.
- **Typed.** Written in TypeScript; the types ship with the package. One small runtime dependency (`zustand`).


```sh
npm install @nodelyra/not-angka
```

### Player or excerpt?

|                | **Player** (`createScorePlayer`)                              | **Excerpt** (`createExcerptPlayer`, `mountExcerpts`)                 |
| -------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| For            | A whole song on its own page or in an app                     | A few bars inside text: a blog post, a lesson, documentation         |
| Page           | Paper-sized pages (title block, margins, footer) that scroll  | No page: the notation flows to the width of its container and re-flows when it changes |
| Controls       | Play/Pause, Stop, clock, tempo, loop, metronome, part mixer   | Play/Pause/Resume, Stop and the time (more with `controls: "full"`)  |
| Isolation      | Styled by the `.nlp` classes in your page                     | A **shadow tree**: your CSS cannot restyle it, its CSS cannot leak   |
| Height         | Fixed (`height`), the pages scroll inside                     | As tall as its notation                                              |
| Several on a page | Each plays on its own                                      | Starting one stops the others                                        |
| Easiest use    | `createScorePlayer(element, score)`                           | Paste the JSON in a `<script data-not-angka>` tag and call `mountExcerpts()` |

Both take the same score JSON, draw it with the same renderer and play it with the same engine. Use the excerpt
when the music is an illustration; use the player when the music is the page.


<!-- #region getting-started -->

## Quick start: Twinkle, Twinkle, Little Star (the player)

A complete song: twelve bars of 4/4 in C, chords over every bar and two verses of lyrics. Save it as `twinkle.json`
(it is also in this repository as [`examples/twinkle.json`](examples/twinkle.json)).

```json
{
  "title": "Twinkle, Twinkle, Little Star",
  "settings": {"key": "C", "time": "4/4", "tempo": 100},
  "measures": [
    {"chords": [{"root": "C"}]},
    {"chords": [{"root": "F"}, {"root": "C", "at": 960}]},
    {"chords": [{"root": "F"}, {"root": "C", "at": 960}]},
    {"chords": [{"root": "G"}, {"root": "C", "at": 960}]},
    {"chords": [{"root": "C"}, {"root": "F", "at": 960}]},
    {"chords": [{"root": "C"}, {"root": "G", "at": 960}]},
    {"chords": [{"root": "C"}, {"root": "F", "at": 960}]},
    {"chords": [{"root": "C"}, {"root": "G", "at": 960}]},
    {"chords": [{"root": "C"}]},
    {"chords": [{"root": "F"}, {"root": "C", "at": 960}]},
    {"chords": [{"root": "F"}, {"root": "C", "at": 960}]},
    {"chords": [{"root": "G"}, {"root": "C", "at": 960}], "barline": "final"}
  ],
  "parts": [
    {
      "name": "Melody",
      "measures": [
        {"events": [
          {"type": "note", "degree": 1, "duration": 480, "lyrics": ["Twin-", "Then"]},
          {"type": "note", "degree": 1, "duration": 480, "lyrics": ["kle", "the"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["twin-", "trav-"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["kle", "'ler"]}
        ]},
        {"events": [
          {"type": "note", "degree": 6, "duration": 480, "lyrics": ["lit-", "in"]},
          {"type": "note", "degree": 6, "duration": 480, "lyrics": ["tle", "the"]},
          {"type": "note", "degree": 5, "duration": 960, "lyrics": ["star", "dark,"]}
        ]},
        {"events": [
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["how", "thanks"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["I", "you"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["won-", "for"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["der", "your"]}
        ]},
        {"events": [
          {"type": "note", "degree": 2, "duration": 480, "lyrics": ["what", "ti-"]},
          {"type": "note", "degree": 2, "duration": 480, "lyrics": ["you", "ny"]},
          {"type": "note", "degree": 1, "duration": 960, "lyrics": ["are", "spark."]}
        ]},
        {"events": [
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["up", "Could"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["a-", "not"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["bove", "tell"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["the", "which"]}
        ]},
        {"events": [
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["world", "way"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["so", "to"]},
          {"type": "note", "degree": 2, "duration": 960, "lyrics": ["high", "go,"]}
        ]},
        {"events": [
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["like", "if"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["a", "you"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["dia-", "did"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["mond", "not"]}
        ]},
        {"events": [
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["in", "twin-"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["the", "kle"]},
          {"type": "note", "degree": 2, "duration": 960, "lyrics": ["sky", "so."]}
        ]},
        {"events": [
          {"type": "note", "degree": 1, "duration": 480, "lyrics": ["Twin-", "Twin-"]},
          {"type": "note", "degree": 1, "duration": 480, "lyrics": ["kle", "kle"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["twin-", "twin-"]},
          {"type": "note", "degree": 5, "duration": 480, "lyrics": ["kle", "kle"]}
        ]},
        {"events": [
          {"type": "note", "degree": 6, "duration": 480, "lyrics": ["lit-", "lit-"]},
          {"type": "note", "degree": 6, "duration": 480, "lyrics": ["tle", "tle"]},
          {"type": "note", "degree": 5, "duration": 960, "lyrics": ["star", "star"]}
        ]},
        {"events": [
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["how", "how"]},
          {"type": "note", "degree": 4, "duration": 480, "lyrics": ["I", "I"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["won-", "won-"]},
          {"type": "note", "degree": 3, "duration": 480, "lyrics": ["der", "der"]}
        ]},
        {"events": [
          {"type": "note", "degree": 2, "duration": 480, "lyrics": ["what", "what"]},
          {"type": "note", "degree": 2, "duration": 480, "lyrics": ["you", "you"]},
          {"type": "note", "degree": 1, "duration": 960, "lyrics": ["are", "are"]}
        ]}
      ]
    }
  ]
}
```

Show it on a page:

```js
import { createScorePlayer } from "@nodelyra/not-angka";
import twinkle from "./twinkle.json";

const player = createScorePlayer(document.getElementById("score"), twinkle);
// Playing needs a click or tap (browsers start sound only after one), so the built-in Play button
// does it. From your own button: playButton.onclick = () => player.toggle();
```

Or with no build step, from a script tag ([`examples/twinkle.html`](examples/twinkle.html) is this page):

```html
<div id="score"></div>
<script src="https://unpkg.com/@nodelyra/not-angka"></script>
<script>
  fetch("twinkle.json")
    .then((response) => response.json())
    .then((score) =>
      NodelyraPlayer.createScorePlayer(document.getElementById("score"), score),
    );
</script>
```

You get the title block, the notation with both verses of lyrics and the chords, a control bar (Play/Pause,
Stop, clock, tempo, loop, metronome), and a playhead that follows the music and scrolls with it.

## Quick start: an excerpt in a blog post

An excerpt is a few bars with a Play button, for a post that explains something about the music. You do not need a
build step or a framework: paste the score JSON into a `script` tag where the notation should appear, and load the
library once.

```html
<p>Each digit is a note of the scale. The opening of "Amazing Grace", in G:</p>

<script type="application/json" data-not-angka>
{
  "title": "Amazing Grace",
  "settings": { "key": "G", "time": "3/4", "tempo": 84, "pickup": 480 },
  "measures": [
    {},
    { "chords": [{ "root": "G" }] },
    { "chords": [{ "root": "C" }] },
    { "barline": "final", "chords": [{ "root": "G" }] }
  ],
  "parts": [{
    "measures": [
      { "events": [{ "type": "note", "degree": 5, "octave": -1, "duration": 480, "lyrics": ["A-"] }] },
      { "events": [
        { "type": "note", "degree": 1, "duration": 960, "lyrics": ["ma-"] },
        { "type": "note", "degree": 3, "duration": 240, "lyrics": ["zing"] },
        { "type": "note", "degree": 1, "duration": 240 } ] },
      { "events": [
        { "type": "note", "degree": 3, "duration": 960, "lyrics": ["grace"] },
        { "type": "note", "degree": 2, "duration": 480, "lyrics": ["how"] } ] },
      { "events": [{ "type": "note", "degree": 1, "duration": 1440, "lyrics": ["sweet"] }] }
    ]
  }]
}
</script>

<script defer src="https://unpkg.com/@nodelyra/not-angka" onload="NodelyraPlayer.mountExcerpts()"></script>
```

What the reader gets: the line of score facts (`do = G · 3/4 · ♩ = 84`), the notation with chords and lyrics at the
width of your column, and a small bar with Play/Pause/Resume, Stop and the time. While it plays, the current note,
the chord and the beat are marked. A page can hold as many excerpts as it needs; starting one stops the other.
A complete page is in [`examples/blog-excerpt.html`](examples/blog-excerpt.html). The score format is the same as for
the player: see the [Score JSON reference](#score-json-reference).

Notes for blog authors:

- **Where the JSON goes.** Anywhere in the post body, as a sibling of the paragraphs. The player is inserted right
  after the `script` tag. A `script` tag with `type="application/json"` is never run or shown by the browser.
- **A mistake in the JSON** shows a one-line error under the tag (and in the console); the other excerpts still load.
- **Sound** starts only after a click or tap, as browsers require. The Play button is that click.
- **Chords sound** when the score has one part: each chord symbol plays under the melody (a bass note and the chord above it),
  softer than the melody, from where it is written to the next chord or the end of the bar. With several parts the voices
  carry the harmony and chords stay silent. Muting or soloing the part moves the chords with it.
- **Content security policy.** The library adds its font faces with a `<style>` element and embeds the fonts as
  `data:` URLs, so a strict policy needs `style-src 'unsafe-inline'` and `font-src data:` (or use the lite script
  below, which adds neither).
- **Size and loading.** See [Size and loading](#size-and-loading): pick the lite script when your page sets its own
  fonts, and excerpts are drawn only when they come near the screen.

## How the example is built

- **Digits.** `"degree": 1` to `7` is the number written on the page; with `"key": "C"` the digit 1 is C, 2 is D,
  and so on. `"degree": 5` with `"duration": 960` is a held 5 (a half note).
- **Time is whole ticks.** 480 ticks are one quarter note, so a 4/4 bar is 1920: four quarters (`480` each), or two
  quarters and a half (`480 + 480 + 960`), as in bar 2, `6 6 5-`. The longer a duration, the more dashes or
  spacing it gets on the page; you never write the dashes.

  | note    | ticks |     | note           | ticks |
  | ------- | ----- | --- | -------------- | ----- |
  | whole   | 1920  |     | eighth         | 240   |
  | half    | 960   |     | sixteenth      | 120   |
  | quarter | 480   |     | dotted quarter | 720   |

- **Measures are shared by all parts.** `"measures"` has one entry per bar, and every part has the same number of
  bars. Bar-level things go there: chords, bar lines (`"barline": "final"` ends the song), repeats, key changes.
- **Chords** sit above their bar. `"at"` is the tick in the bar where the chord starts (0 when left out), so
  `{"root": "F"}, {"root": "C", "at": 960}` is F for the first two beats and C for the last two.
- **Lyrics** are one entry per verse on each note: `"lyrics": ["Twin-", "Then"]` is verse 1 and verse 2. A trailing
  hyphen (`"Twin-"`) joins a syllable to the next one. Leave a verse out (or use `null`) where a note has no
  syllable.
- **Everything else has a default.** No ids, no page layout, no note details: `normalizeScore` fills them in. The
  example's title, `settings` (key, time, tempo) and `parts[].name` are all it sets.
