import { describe, expect, it } from "vitest";

import { playingTones } from "./playingTones";
import { eventKey } from "./target";

const partOf = new Map([
  ["s1", "soprano"],
  ["a1", "alto"],
]);
const colors = { soprano: "orchid", alto: "default" } as const;

describe("playingTones", () => {
  it("marks a heard part's playing notes in its color, a muted part's in gray", () => {
    const tones = playingTones(["s1", "a1"], ["s1"], partOf, colors);
    expect(tones.get(eventKey("s1"))).toBe("orchid");
    expect(tones.get(eventKey("a1"))).toBe("muted");
  });

  it("marks a heard part without a color in the default light blue", () => {
    expect(playingTones(["a1"], ["a1"], partOf, colors).get(eventKey("a1"))).toBe("default");
  });

  it("leaves out a note whose part it does not know", () => {
    expect(playingTones(["x"], ["x"], partOf, colors).size).toBe(0);
  });
});
