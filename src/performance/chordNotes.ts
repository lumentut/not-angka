import type { Accidental, NoteLetter } from "../schema/types";
import type { PerformedNote, PlayedMeasure } from "../playback/types";
import type { ChordMark, MeasureMark } from "./model";

/** Semitones above C of each chord letter. */
const LETTER_PITCH_CLASS: Readonly<Record<NoteLetter, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ACCIDENTAL_SHIFT: Readonly<Record<Accidental, number>> = { sharp: 1, flat: -1 };

/**
 * The notes of a chord quality as semitones above its root (the written suffix: "", "m", "maj7",
 * "7sus4"...), the same chords the harmonization module writes. Close position: each note is
 * stacked above the one before it.
 */
const QUALITY_INTERVALS: Readonly<Record<string, readonly number[]>> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  mM7: [0, 3, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
  "6": [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  "9": [0, 2, 4, 7, 10],
  maj9: [0, 2, 4, 7, 11],
  m9: [0, 2, 3, 7, 10],
  "13": [0, 4, 7, 9, 10],
  "7sus4": [0, 5, 7, 10],
  "7alt": [0, 1, 4, 8, 10],
};

/** A written quality the table does not list sounds as its plain triad: minor when it starts "m" (not "maj"). */
const intervalsOf = (quality: string): readonly number[] =>
  QUALITY_INTERVALS[quality] ?? (/^m(?!aj)/.test(quality) ? QUALITY_INTERVALS.m : QUALITY_INTERVALS[""]);

/** The chord's notes sound from C3 up (MIDI 48), its bass an octave lower, under a melody sung from C4. */
const CHORD_FLOOR = 48;
const BASS_FLOOR = 36;
/** An accompaniment sits under the melody: its notes play at this share of the dynamics in force. */
export const CHORD_LEVEL_SHARE = 0.6;

const pitchClassOf = ({ root, accidental }: { root: NoteLetter; accidental: Accidental | null }): number =>
  (LETTER_PITCH_CLASS[root] + (accidental ? ACCIDENTAL_SHIFT[accidental] : 0) + 12) % 12;

/** The MIDI notes a chord sounds: its bass (the slash bass when it has one), then its tones in close position. */
export function chordPitches(chord: Pick<ChordMark, "root" | "accidental" | "quality" | "bass">): number[] {
  const rootClass = pitchClassOf(chord);
  const bass = BASS_FLOOR + pitchClassOf(chord.bass ?? chord);
  const tones = intervalsOf(chord.quality).map((interval) => CHORD_FLOOR + rootClass + interval);
  return [bass, ...tones];
}

/**
 * The chord notes of a score, to sound under its single melody: each chord holds from where it is
 * written to the next chord or the end of its bar, and a repeated bar sounds its chords again.
 * `part_id` is the melody's part, so muting or soloing that part moves the chords with it.
 */
export function chordNotes(
  measures: readonly MeasureMark[],
  played: readonly PlayedMeasure[],
  indexes: readonly number[],
  partId: string,
): PerformedNote[] {
  return played.flatMap((bar, position) => {
    const chords = measures[indexes[position]].chords;
    return chords.flatMap((chord, order) => {
      const start = bar.start + chord.at;
      const end = bar.start + (chords[order + 1]?.at ?? bar.duration);
      return chordPitches(chord).map((pitch) => ({
        part_id: partId,
        event_id: `chord:${bar.measure_id}:${chord.at}`,
        pitch,
        start,
        duration: end - start,
      }));
    });
  });
}
