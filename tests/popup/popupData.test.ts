import { describe, expect, it } from "vitest";
import { toLocalDateKey } from "../../src/core/reporting/generateDailySummary";

describe("popup calorie data", () => {
  it("uses the same local date key as daily summaries", () => {
    expect(toLocalDateKey(new Date("2026-05-26T10:00:00"))).toBe("2026-05-26");
  });
});
