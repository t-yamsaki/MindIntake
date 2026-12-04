import { describe, expect, it } from "vitest";
import { aggregateDailySummary } from "../../src/core/reporting/dailySummaryAggregation";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";
import type {
  BrowsingSession,
  ClassificationFeedback,
  ClassificationResult
} from "../../src/shared/types";

const makeSession = (overrides: Partial<BrowsingSession>): BrowsingSession => ({
  id: "session-1",
  url: "https://x.com/home",
  domain: "x.com",
  siteType: "x",
  pageTitle: "X",
  startedAt: "2026-05-26T00:00:00.000Z",
  endedAt: "2026-05-26T00:10:00.000Z",
  activeSeconds: 600,
  idleSeconds: 0,
  createdAt: "2026-05-26T00:00:00.000Z",
  updatedAt: "2026-05-26T00:10:00.000Z",
  ...overrides
});

const makeClassification = (
  overrides: Partial<ClassificationResult>
): ClassificationResult => ({
  id: "classification-1",
  sessionId: "session-1",
  categories: ["learning"],
  scores: { ...EMPTY_CATEGORY_SCORES, learning: 20 },
  confidence: 0.2,
  reasonCodes: ["learning_intro"],
  classifierVersion: "rule-based-v1",
  createdAt: "2026-05-26T00:01:00.000Z",
  ...overrides
});

describe("dailySummaryAggregation", () => {
  it("aggregates sessions, classifications, and calories into a daily summary", () => {
    const summary = aggregateDailySummary({
      date: "2026-05-26",
      sessions: [
        makeSession({ id: "session-1", siteType: "x", activeSeconds: 600 }),
        makeSession({
          id: "session-2",
          siteType: "youtube",
          activeSeconds: 300,
          url: "https://www.youtube.com/watch?v=abc",
          domain: "www.youtube.com"
        })
      ],
      classifications: [
        makeClassification({
          sessionId: "session-1",
          scores: { ...EMPTY_CATEGORY_SCORES, anxiety: 20, learning: 10 }
        }),
        makeClassification({
          id: "classification-2",
          sessionId: "session-2",
          scores: { ...EMPTY_CATEGORY_SCORES, learning: 30, creativity: 20 }
        })
      ],
      createdAt: "2026-05-26T23:59:00.000Z"
    });

    expect(summary.id).toBe("2026-05-26");
    expect(summary.totalActiveSeconds).toBe(900);
    expect(summary.siteBreakdown.x).toBe(10);
    expect(summary.siteBreakdown.youtube).toBe(5);
    expect(summary.categoryScores.anxiety).toBe(10);
    expect(summary.categoryScores.learning).toBe(20);
    expect(summary.topNegativeDrivers).toEqual(["anxiety"]);
    expect(summary.topPositiveDrivers).toEqual(["learning", "creativity"]);
    expect(summary.nextDayPolicy?.increase).toContain("学びに直結する記事・動画");
    expect(summary.nextDayPolicy?.suggestedTimeBudget.xMinutes).toBe(10);
    expect(summary.totalMindCalorie).toBeGreaterThan(0);
  });

  it("creates an empty summary when no data exists", () => {
    const summary = aggregateDailySummary({
      date: "2026-05-26",
      sessions: [],
      classifications: [],
      createdAt: "2026-05-26T23:59:00.000Z"
    });

    expect(summary.totalActiveSeconds).toBe(0);
    expect(summary.totalMindCalorie).toBe(0);
    expect(summary.topNegativeDrivers).toEqual([]);
    expect(summary.topPositiveDrivers).toEqual([]);
    expect(summary.nextDayPolicy?.suggestedTimeBudget).toEqual({
      xMinutes: 15,
      youtubeMinutes: 20,
      newsMinutes: 15,
      aiMinutes: 25
    });
  });

  it("uses classification feedback when calculating daily category drivers and calories", () => {
    const classifications = [
      makeClassification({
        sessionId: "session-1",
        categories: ["anxiety"],
        scores: { ...EMPTY_CATEGORY_SCORES, anxiety: 40 }
      })
    ];
    const feedback: ClassificationFeedback[] = [
      {
        id: "feedback-1",
        sessionId: "session-1",
        originalCategories: ["anxiety"],
        correctedCategories: ["creativity"],
        createdAt: "2026-05-26T01:00:00.000Z"
      }
    ];

    const original = aggregateDailySummary({
      date: "2026-05-26",
      sessions: [makeSession({ id: "session-1", activeSeconds: 600 })],
      classifications,
      createdAt: "2026-05-26T23:59:00.000Z"
    });
    const corrected = aggregateDailySummary({
      date: "2026-05-26",
      sessions: [makeSession({ id: "session-1", activeSeconds: 600 })],
      classifications,
      feedback,
      createdAt: "2026-05-26T23:59:00.000Z"
    });

    expect(corrected.categoryScores.anxiety).toBe(0);
    expect(corrected.categoryScores.creativity).toBe(40);
    expect(corrected.topNegativeDrivers).toEqual([]);
    expect(corrected.topPositiveDrivers).toEqual(["creativity"]);
    expect(corrected.totalMindCalorie).toBeLessThan(original.totalMindCalorie);
  });
});
