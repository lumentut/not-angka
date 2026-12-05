import { describe, expect, it } from "vitest";

import {
  formatTempo,
  renderHeaderFooterText,
} from "./headerFooter";

const ctx = {
  page: 2,
  pages: 5,
  title: "Lir-Ilir",
  key: "Bb",
  time: "4/4",
  tempo: "75",
};

describe("renderHeaderFooterText", () => {
  it("fills the placeholders, including repeats", () => {
    expect(
      renderHeaderFooterText("{title} · {page}/{pages} · {page}", ctx),
    ).toBe("Lir-Ilir · 2/5 · 2");
  });

  it("leaves unknown braces and plain text alone", () => {
    expect(renderHeaderFooterText("{other} Draft", ctx)).toBe("{other} Draft");
    expect(renderHeaderFooterText("", ctx)).toBe("");
  });

  it("fills key, time and tempo for the title block", () => {
    expect(renderHeaderFooterText("1 = {key}, {time}, ♩ = {tempo}", ctx)).toBe(
      "1 = Bb, 4/4, ♩ = 75",
    );
  });
});

describe("formatTempo", () => {
  it("is just the BPM without a marking", () => {
    expect(formatTempo(75, "")).toBe("75");
    expect(formatTempo(75, "   ")).toBe("75");
  });

  it("puts the marking after the BPM", () => {
    expect(formatTempo(75, "Adagio")).toBe("75 Adagio");
    expect(formatTempo(66, " Tenang, mengalir ")).toBe("66 Tenang, mengalir");
  });
});
