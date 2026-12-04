import { describe, expect, it } from "vitest";
import { getLocalDayRange } from "../../src/core/time/localDate";

describe("localDate", () => {
  it("returns a 24-hour local day range", () => {
    const range = getLocalDayRange(new Date("2026-05-26T12:34:56"));
    const diffMs = new Date(range.endIso).getTime() - new Date(range.startIso).getTime();

    expect(diffMs).toBe(24 * 60 * 60 * 1000);
  });
});
