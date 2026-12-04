import { describe, expect, it } from "vitest";
import { buildSiteBreakdownView } from "../../src/core/reporting/siteBreakdownView";

describe("siteBreakdownView", () => {
  it("creates fixed-order rows with zero rows and percentages", () => {
    const view = buildSiteBreakdownView({
      ai: 30,
      x: 10
    });

    expect(view.totalMinutes).toBe(40);
    expect(view.hasAnyMinutes).toBe(true);
    expect(view.rows.map((row) => row.siteType)).toEqual(["x", "youtube", "ai", "news"]);
    expect(view.rows.map((row) => row.label)).toEqual([
      "X / Twitter",
      "YouTube",
      "AI tools",
      "News"
    ]);
    expect(view.rows.map((row) => row.minutes)).toEqual([10, 0, 30, 0]);
    expect(view.rows.map((row) => row.percentage)).toEqual([25, 0, 75, 0]);
    expect(view.rows.filter((row) => row.isEmpty).map((row) => row.siteType)).toEqual([
      "youtube",
      "news"
    ]);
  });
});
