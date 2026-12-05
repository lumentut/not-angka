import { describe, expect, it } from "vitest";

import type { Performance } from "../playback/types";
import type { ScoreInput } from "../schema/types";
import { sharedFixture } from "../testing/sharedFixtures";
import { compilePerformance } from "./compilePerformance";

type Case = { name: string; score: ScoreInput; performance: Performance };

// The cases the backend's compiler is checked against (backend/tests/test_playback_parity.py).
const CASES: Case[] = sharedFixture<{ cases: Case[] }>("performance-cases.json")?.cases ?? [];

describe.skipIf(CASES.length === 0)("compilePerformance", () => {
  it.each(CASES.map((c) => [c.name, c] as const))("matches the backend for %s", (_name, c) => {
    expect(compilePerformance(c.score)).toEqual(c.performance);
  });

  it("has the cases the player relies on", () => {
    expect(CASES.map((c) => c.name)).toEqual(
      expect.arrayContaining(["ties", "endings", "key-change", "pickup", "dynamics", "unison", "tuplet"]),
    );
  });
});
