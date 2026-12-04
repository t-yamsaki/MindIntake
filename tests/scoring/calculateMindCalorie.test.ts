import { describe, expect, it } from "vitest";
import {
  calculateDailyMindCalorie,
  calculateLongSessionPenalty,
  calculateSessionCalorie
} from "../../src/core/scoring/calculateMindCalorie";

describe("calculateMindCalorie", () => {
  it("uses SPEC 10.3 as the session calorie formula", () => {
    const calorie = calculateSessionCalorie({
      activeMinutes: 10,
      siteWeight: 1.2,
      scores: {
        outrage: 10,
        comparison: 20,
        anxiety: 30,
        learning: 40,
        creativity: 50,
        serendipity: 60
      },
      longSessionPenalty: 2
    });

    expect(calorie).toBeCloseTo(14.4);
  });

  it("adds long session penalty after 30 minutes", () => {
    expect(calculateLongSessionPenalty(30)).toBe(0);
    expect(calculateLongSessionPenalty(45)).toBe(6);
  });

  it("sums session calories for daily calories", () => {
    expect(calculateDailyMindCalorie([1, 2, 3])).toBe(6);
  });
});
