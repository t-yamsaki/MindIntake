import { describe, expect, it } from "vitest";
import {
  applyClassificationFeedback,
  createClassificationFeedback,
  formatConfidence,
  formatReasonCode,
  latestClassification,
  normalizeCorrectedCategories
} from "../../src/core/feedback/classificationFeedback";
import type { ClassificationResult } from "../../src/shared/types";

const classification = (
  overrides: Partial<ClassificationResult> = {}
): ClassificationResult => ({
  id: "classification-1",
  sessionId: "session-1",
  categories: ["learning"],
  scores: {
    outrage: 0,
    comparison: 0,
    anxiety: 0,
    learning: 20,
    creativity: 0,
    serendipity: 0
  },
  confidence: 0.8,
  reasonCodes: ["learning_keyword"],
  classifierVersion: "rule-based-v1",
  createdAt: "2026-05-27T00:00:00.000Z",
  ...overrides
});

describe("classificationFeedback", () => {
  it("normalizes empty and neutral corrections", () => {
    expect(normalizeCorrectedCategories([])).toEqual(["neutral"]);
    expect(normalizeCorrectedCategories(["learning", "neutral"])).toEqual(["neutral"]);
    expect(normalizeCorrectedCategories(["learning", "learning"])).toEqual(["learning"]);
  });

  it("creates feedback records from a classification result", () => {
    const feedback = createClassificationFeedback(
      classification(),
      ["creativity"],
      "2026-05-27T00:10:00.000Z"
    );

    expect(feedback.sessionId).toBe("session-1");
    expect(feedback.originalCategories).toEqual(["learning"]);
    expect(feedback.correctedCategories).toEqual(["creativity"]);
    expect(feedback.id).toBe("session-1-1779840600000");
  });

  it("finds the latest classification by createdAt", () => {
    expect(
      latestClassification([
        classification({ id: "old", createdAt: "2026-05-27T00:00:00.000Z" }),
        classification({ id: "new", createdAt: "2026-05-27T01:00:00.000Z" })
      ])?.id
    ).toBe("new");
  });

  it("applies the latest feedback to classification categories and scores", () => {
    const corrected = applyClassificationFeedback(
      [
        classification({
          scores: {
            outrage: 0,
            comparison: 0,
            anxiety: 40,
            learning: 0,
            creativity: 0,
            serendipity: 0
          },
          categories: ["anxiety"]
        })
      ],
      [
        {
          id: "feedback-1",
          sessionId: "session-1",
          originalCategories: ["anxiety"],
          correctedCategories: ["creativity"],
          createdAt: "2026-05-27T00:10:00.000Z"
        }
      ]
    );

    expect(corrected[0].categories).toEqual(["creativity"]);
    expect(corrected[0].scores.anxiety).toBe(0);
    expect(corrected[0].scores.creativity).toBe(40);
    expect(corrected[0].reasonCodes).toContain("user_feedback_correction");
  });

  it("uses neutral feedback to clear category scores", () => {
    const corrected = applyClassificationFeedback(
      [classification({ categories: ["learning"] })],
      [
        {
          id: "feedback-1",
          sessionId: "session-1",
          originalCategories: ["learning"],
          correctedCategories: ["neutral"],
          createdAt: "2026-05-27T00:10:00.000Z"
        }
      ]
    );

    expect(corrected[0].categories).toEqual(["neutral"]);
    expect(Object.values(corrected[0].scores).every((score) => score === 0)).toBe(true);
  });

  it("formats classifier metadata for feedback review UI", () => {
    expect(formatReasonCode("ai_creativity_prompt")).toBe("Ai Creativity Prompt");
    expect(formatConfidence(0.834)).toBe("83%");
  });
});
