import { describe, expect, it } from "vitest";
import { buildDashboardData, getRecentLocalDates } from "../../src/dashboard/dashboardData";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";
import type { DailySummary } from "../../src/shared/types";

const makeSummary = (overrides: Partial<DailySummary>): DailySummary => ({
  id: "2026-05-26",
  date: "2026-05-26",
  totalActiveSeconds: 600,
  totalMindCalorie: 20,
  siteBreakdown: { x: 10 },
  categoryScores: { ...EMPTY_CATEGORY_SCORES, learning: 20 },
  topNegativeDrivers: [],
  topPositiveDrivers: ["learning"],
  createdAt: "2026-05-26T12:00:00.000Z",
  updatedAt: "2026-05-26T12:00:00.000Z",
  ...overrides
});

describe("dashboardData", () => {
  it("creates seven recent local dates in chronological order", () => {
    const dates = getRecentLocalDates(new Date(2026, 4, 26, 9), 7);

    expect(dates.map((date) => date.toISOString().slice(0, 10))).toEqual([
      "2026-05-20",
      "2026-05-21",
      "2026-05-22",
      "2026-05-23",
      "2026-05-24",
      "2026-05-25",
      "2026-05-26"
    ]);
  });

  it("aggregates weekly dashboard totals", () => {
    const data = buildDashboardData([
      makeSummary({
        id: "2026-05-25",
        date: "2026-05-25",
        totalActiveSeconds: 300,
        totalMindCalorie: 10,
        siteBreakdown: { youtube: 5 },
        categoryScores: { ...EMPTY_CATEGORY_SCORES, creativity: 30 }
      }),
      makeSummary({})
    ]);

    expect(data.today?.date).toBe("2026-05-26");
    expect(data.totalActiveSeconds).toBe(900);
    expect(data.totalMindCalorie).toBe(30);
    expect(data.siteBreakdown).toEqual({ youtube: 5, x: 10 });
    expect(data.averageCategoryScores.learning).toBe(10);
    expect(data.averageCategoryScores.creativity).toBe(15);
  });

  it("keeps historical site breakdowns available for dashboard display", () => {
    const data = buildDashboardData([
      makeSummary({
        id: "2026-05-24",
        date: "2026-05-24",
        totalActiveSeconds: 120,
        totalMindCalorie: 8,
        siteBreakdown: { news: 2 }
      }),
      makeSummary({
        id: "2026-05-25",
        date: "2026-05-25",
        totalActiveSeconds: 180,
        totalMindCalorie: 12,
        siteBreakdown: { ai: 3 }
      })
    ]);

    expect(data.siteBreakdown).toEqual({ news: 2, ai: 3 });
    expect(data.totalActiveSeconds).toBe(300);
  });

  it("keeps feedback review items available for dashboard display", () => {
    const data = buildDashboardData(
      [makeSummary({})],
      [],
      [
        {
          feedback: {
            id: "feedback-1",
            sessionId: "session-1",
            originalCategories: ["anxiety"],
            correctedCategories: ["learning"],
            createdAt: "2026-05-30T00:00:00.000Z"
          }
        }
      ]
    );

    expect(data.feedbackReviewItems).toHaveLength(1);
    expect(data.feedbackReviewItems[0].feedback.correctedCategories).toEqual(["learning"]);
  });
});
