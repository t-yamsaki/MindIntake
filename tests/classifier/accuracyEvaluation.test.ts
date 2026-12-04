import { describe, expect, it } from "vitest";
import {
  calculateLocalAccuracyMetrics,
  evaluateRepresentativeCases
} from "../../src/core/classifier/accuracyEvaluation";
import { REPRESENTATIVE_CLASSIFICATION_CASES } from "../../src/core/classifier/evaluationCases";
import type {
  ClassificationFeedback,
  ClassificationResult
} from "../../src/shared/types";

const classification = (
  sessionId: string,
  categories: ClassificationResult["categories"],
  createdAt = "2026-06-21T00:00:00.000Z"
): ClassificationResult => ({
  id: `${sessionId}-${createdAt}`,
  sessionId,
  categories,
  scores: {
    outrage: categories.includes("outrage") ? 20 : 0,
    comparison: categories.includes("comparison") ? 20 : 0,
    anxiety: categories.includes("anxiety") ? 20 : 0,
    learning: categories.includes("learning") ? 20 : 0,
    creativity: categories.includes("creativity") ? 20 : 0,
    serendipity: categories.includes("serendipity") ? 20 : 0
  },
  confidence: 0.2,
  reasonCodes: [],
  classifierVersion: "rule-based-v2",
  createdAt
});

const feedback = (
  sessionId: string,
  originalCategories: ClassificationFeedback["originalCategories"],
  correctedCategories: ClassificationFeedback["correctedCategories"]
): ClassificationFeedback => ({
  id: `feedback-${sessionId}`,
  sessionId,
  originalCategories,
  correctedCategories,
  createdAt: "2026-06-21T01:00:00.000Z"
});

describe("accuracyEvaluation", () => {
  it("calculates correction and observed misclassification rates from latest local data", () => {
    const metrics = calculateLocalAccuracyMetrics(
      [
        classification("session-1", ["anxiety"]),
        classification("session-2", ["learning"]),
        classification("session-3", ["neutral"])
      ],
      [
        feedback("session-1", ["anxiety"], ["learning"]),
        feedback("session-2", ["learning"], ["learning"])
      ]
    );

    expect(metrics.totalClassifications).toBe(3);
    expect(metrics.reviewedClassifications).toBe(2);
    expect(metrics.correctedClassifications).toBe(1);
    expect(metrics.correctionRate).toBeCloseTo(1 / 3);
    expect(metrics.observedMisclassificationRate).toBe(0.5);
    expect(metrics.reviewedMatchRate).toBe(0.5);
  });

  it("counts only the latest classification and feedback for each session", () => {
    const metrics = calculateLocalAccuracyMetrics(
      [
        classification("session-1", ["anxiety"], "2026-06-20T00:00:00.000Z"),
        classification("session-1", ["learning"], "2026-06-21T00:00:00.000Z")
      ],
      [
        {
          ...feedback("session-1", ["anxiety"], ["anxiety"]),
          createdAt: "2026-06-20T01:00:00.000Z"
        },
        feedback("session-1", ["learning"], ["learning"])
      ]
    );

    expect(metrics.totalClassifications).toBe(1);
    expect(metrics.correctedClassifications).toBe(0);
  });

  it("passes the expanded representative classification suite", () => {
    const evaluation = evaluateRepresentativeCases(REPRESENTATIVE_CLASSIFICATION_CASES);

    expect(evaluation.totalCases).toBeGreaterThanOrEqual(15);
    expect(evaluation.failedCaseIds).toEqual([]);
    expect(evaluation.exactMatchRate).toBe(1);
  });
});
