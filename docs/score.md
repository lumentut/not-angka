## Score JSON reference

A score is `{ title?, subtitle?, settings?, measures, parts }`. Every field marked optional has a default;
`normalizeScore(json)` returns the complete document, and throws a `ScoreFormatError` that names the place
(`parts[1].measures[3].events[0]: degree must be a whole number from 1 to 7`) when the JSON cannot be drawn.

**`settings`** (all optional)

| field           | meaning                                                                                                                                                                           | default                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `key`           | The note that digit 1 stands for: `C C# D Eb E F F# G Ab A Bb B`                                                                                                                  | `"C"`                    |
| `time`          | Time signature, `"4/4"`, `"3/4"`, `"6/8"`                                                                                                                                         | `"4/4"`                  |
| `tempo`         | Beats (quarter notes) per minute, 30 to 300                                                                                                                                       | `96`                     |
| `tempo_marking` | Text shown with the tempo, such as `"Allegro"`                                                                                                                                    | none                     |
| `pickup`        | Ticks the first bar holds when the song starts before beat one                                                                                                                    | `0`                      |
| `paper`         | `"a4"`, `"letter"`, `"f4"` or `"legal"`                                                                                                                                           | `"a4"`                   |
| `page`          | Layout: `orientation`, `note_size`, `lyric_size`, `system_spacing`, `margins`, `header` (`title_block`, `title_align`, `info`, `credits`), `footer`. Any part of it may be given. | A4 portrait, 15 px notes |

**`measures[]`** (one per bar; every field optional)

| field                  | meaning                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| `barline`              | `"single"` (default), `"double"`, `"final"`, `"repeat_end"` or `"none"`                                      |
| `repeat_start`         | `true` starts a repeated section here                                                                        |
| `volta`                | `1` or `2`: this bar belongs to the first or second ending                                                   |
| `label`                | A section name drawn over the bar: `"Refr"`, `"Coda"` (bold italic) |
| `navigation`           | A jump mark at the end of the bar: `"fine"`, `"to_coda"`, `"dc_al_fine"`, `"ds_al_fine"`, `"dc_al_coda"` or `"ds_al_coda"`. D.C. goes back to the start and D.S. to the Segno, then plays to the Fine, or from the "To Coda" to the Coda |
| `segno`, `coda`        | `true` draws the Segno or Coda sign over the bar: where a D.S. goes back to, and where "To Coda" jumps to |
| `fermatas`             | Ticks from the bar's start where a held note starts, e.g. `[960]`: the sign is drawn once, above the system on the chords' line, and the longest note starting there plays twice as long |
| `time`                 | A new time signature from this bar on                                                                        |
| `key`, `key_at`        | A key change from this bar (`key_at` ticks into it)                                                          |
| `chords`               | `[{ "root": "C", "quality": "m7", "accidental": "sharp", "bass": {...}, "at": 0 }]`, only `root` is required |
| `directions`           | Dynamics, hairpins and ritardandos (see below)                                                                            |
| `unisons`              | Parts that share their notes in this bar (see below)                                                         |
| `text_bar`             | `{ "text": "2 bars instr.", "bars": 2 }`: a bar that holds text instead of notes                             |
| `label`, `break_after` | A label above the bar (such as `"CODA"`); `"line"` or `"page"` forces a break after it                       |

**`parts[]`**

| field                  | meaning                                                             | default         |
| ---------------------- | ------------------------------------------------------------------- | --------------- |
| `measures`             | One `{ "events": [...] }` per score measure                         | required        |
| `name`, `abbreviation` | Label at the left of the system and in the mixer                    | `""`            |
| `kind`                 | `"vocal"` (a sine tone; the only kind: this is a choir notation)    | `"vocal"`       |
| `color`                | Playing-note color: `orchid`, `periwinkle`, `sky`, `ivory`, `sage`  | light blue      |
| `span`                 | `{ "from": "m21", "to": "m24" }`: a part that only plays those bars | the whole song  |
| `interlude`            | `true`: the score's Intro / Interlude, one row with its name written in line before its notes, outside the bracket and never in unison with another part | `false`         |
| `id`                   | Needed only when something refers to the part (`unisons`)           | `p1`, `p2`, ... |

**events** (a note or a rest)

| field        | meaning                                                                                             | default      |
| ------------ | --------------------------------------------------------------------------------------------------- | ------------ |
| `type`       | `"note"` or `"rest"`                                                                                | required     |
| `duration`   | Ticks (see the table above)                                                                         | required     |
| `degree`     | Notes only: `1` to `7`                                                                              | required     |
| `octave`     | `1` puts a dot above (an octave up), `-1` below                                                     | `0`          |
| `accidental` | `"sharp"` or `"flat"`                                                                               | none         |
| `tie`        | `true` ties this note to the next note of the same pitch                                            | `false`      |
| `lyrics`     | Syllables, one per verse: text, or `{ "text", "hyphen", "extender" }`                               | none         |
| `tuplet`     | `{ "id": "t1", "of": 3, "in": 2 }` on each note of a triplet (use `160` for an eighth-note triplet) | none         |
| `beam`       | `"break"` or `"join"`: override how duration lines group                                            | automatic    |
| `id`         | Needed only to refer to the note                                                                    | made for you |

## More of the notation

**Several parts (choir).** Give every part its own `measures`; the mixer in the control bar lists them, and
`toggleMute` / `toggleSolo` work on them.

```json
{
  "title": "Two voices",
  "measures": [{}, { "barline": "final" }],
  "parts": [
    {
      "name": "Soprano",
      "measures": [
        {
          "events": [
            { "type": "note", "degree": 5, "duration": 960 },
            { "type": "note", "degree": 3, "duration": 960 }
          ]
        },
        { "events": [{ "type": "note", "degree": 1, "duration": 1920 }] }
      ]
    },
    {
      "name": "Alto",
      "measures": [
        {
          "events": [
            { "type": "note", "degree": 3, "duration": 960 },
            { "type": "note", "degree": 1, "duration": 960 }
          ]
        },
        {
          "events": [
            { "type": "note", "degree": 5, "duration": 1920, "octave": -1 }
          ]
        }
      ]
    }
  ]
}
```

**Parts in unison.** Where parts sing the same notes, write them once and join the parts in that bar (give the
parts ids). The other parts' bars stay empty and they play the first part's notes; the page draws them as one
row ("SA").

```json
"measures": [{"unisons": [{"parts": ["s", "a"], "from": 0, "to": null}]}, {}]
```

**Repeats and endings.**

```json
"measures": [
  {"repeat_start": true},
  {"volta": 1, "barline": "repeat_end"},
  {"volta": 2, "barline": "final"}
]
```

Playback unrolls them: bar 1, bar 2, then bar 1 again and bar 3.

**Key and time changes.** `{"key": "G"}` on a measure changes the key from that bar; `{"time": "3/4"}` changes
the time signature. Digits are always read in the key in force where they start.

**Dynamics.** In a measure's `directions`, `{"type": "dynamic", "at": 0, "level": "p"}` (`ppp pp p mp mf f ff fff`)
and `{"type": "hairpin", "at": 480, "shape": "cresc", "end": {"measure": "m3", "at": 0}}` (`cresc` or `dim`) are
drawn and change how loud the notes play. A score with none plays at `mf`.
`{"type": "ritardando", "at": 960, "end": {"measure": "m2", "at": 960}}` writes "rit." with a dashed line and slows
playback to 70% of the tempo at its last note.

## Custom text and images

`elements` places things that are not music on the pages. Each has `id`, `type` (`"text"` or
`"image"`), `page` (from 1), `x`, `y`, `width`, `height` in page px on a page of size
`frame: { width, height }`, `rotation` (degrees), `opacity` (0 to 1), `layer` (`"front"` or
`"back"` of the notation), `locked` and `visible`. The array order is the stacking order.

- Text: `content`, and `style` with `font` (`arial`, `times`, `georgia`, `roboto`, `inter`), `size`,
  `bold`, `italic`, `underline`, `color` (`#rrggbb`; black is drawn in the page's ink), `align`,
  `valign`.
- Image: `image: { asset_id, width, height, mime }` and `keep_ratio`. The score holds no file: give
  the player or `renderScoreToSvg` an `imageHref(assetId)` option that returns its address, or
  images are left out.
