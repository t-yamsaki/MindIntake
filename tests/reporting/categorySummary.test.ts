import { describe, expect, it } from "vitest";
import { summarizeClassifications } from "../../src/core/reporting/categorySummary";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";
import type { ClassificationResult } from "../../src/shared/types";

const makeClassification = (
  overrides: Partial<ClassificationResult>
): ClassificationResult => ({
  id: "classification-1",
  sessionId: "session-1",
  categories: ["neutral"],
  scores: { ...EMPTY_CATEGORY_SCORES },
  confidence: 0,
  reasonCodes: [],
  classifierVersion: "rule-based-v1",
  createdAt: "2026-05-26T00:00:00.000Z",
  ...overrides
});

describe("categorySummary", () => {
  it("summarizes latest page classification and top category trends", () => {
    const summary = summarizeClassifications([
      makeClassification({
        id: "old",
        categories: ["outrage"],
        scores: { ...EMPTY_CATEGORY_SCORES, outrage: 30, learning: 10 },
        confidence: 0.3,
        createdAt: "2026-05-26T00:00:00.000Z"
      }),
      makeClassification({
        id: "new",
        categories: ["learning"],
        scores: { ...EMPTY_CATEGORY_SCORES, anxiety: 20, learning: 40 },
        confidence: 0.4,
        createdAt: "2026-05-26T01:00:00.000Z"
      })
    ]);

    expect(summary.latestCategoryLabel).toBe("学習");
    expect(summary.latestConfidence).toBe(0.4);
    expect(summary.negativeTop?.label).toBe("炎上");
    expect(summary.positiveTop?.label).toBe("学習");
    expect(summary.classificationCount).toBe(2);
  });

  it("returns neutral labels for empty classification data", () => {
    const summary = summarizeClassifications([]);

    expect(summary.latestCategoryLabel).toBe("中立");
    expect(summary.negativeTop).toBeUndefined();
    expect(summary.positiveTop).toBeUndefined();
    expect(summary.classificationCount).toBe(0);
  });
});
