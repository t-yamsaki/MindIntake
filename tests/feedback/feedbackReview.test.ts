import { describe, expect, it } from "vitest";
import {
  buildFeedbackReviewItems,
  createRuleFromFeedbackSuggestion
} from "../../src/core/feedback/feedbackReview";
import type { ClassificationFeedback, ClassificationResult } from "../../src/shared/types";

const feedback = (overrides: Partial<ClassificationFeedback>): ClassificationFeedback => ({
  id: "feedback-1",
  sessionId: "session-1",
  originalCategories: ["anxiety"],
  correctedCategories: ["learning"],
  createdAt: "2026-05-30T00:00:00.000Z",
  ...overrides
});

const classification = (
  overrides: Partial<ClassificationResult>
): ClassificationResult => ({
  id: "classification-1",
  sessionId: "session-1",
  categories: ["anxiety"],
  scores: {
    outrage: 0,
    comparison: 0,
    anxiety: 20,
    learning: 0,
    creativity: 0,
    serendipity: 0
  },
  confidence: 0.7,
  reasonCodes: ["anxiety_risk"],
  classifierVersion: "rule-based-v1",
  createdAt: "2026-05-30T00:00:00.000Z",
  ...overrides
});

describe("feedbackReview", () => {
  it("builds recent review items with latest classification metadata", () => {
    const items = buildFeedbackReviewItems(
      [
        feedback({ id: "old", createdAt: "2026-05-29T00:00:00.000Z" }),
        feedback({ id: "new", createdAt: "2026-05-30T00:00:00.000Z" })
      ],
      [
        classification({ id: "older-classification", createdAt: "2026-05-30T00:00:00.000Z" }),
        classification({ id: "latest-classification", createdAt: "2026-05-30T01:00:00.000Z" })
      ],
      [],
      1
    );

    expect(items).toHaveLength(1);
    expect(items[0].feedback.id).toBe("new");
    expect(items[0].classification?.id).toBe("latest-classification");
  });

  it("creates feedback suggestion rules from corrected categories", () => {
    const rule = createRuleFromFeedbackSuggestion(
      feedback({ correctedCategories: ["creativity"] }),
      "story seed",
      "2026-05-30T00:10:00.000Z"
    );

    expect(rule?.category).toBe("creativity");
    expect(rule?.keyword).toBe("story seed");
    expect(rule?.source).toBe("feedback_suggestion");
    expect(rule?.sourceFeedbackId).toBe("feedback-1");
  });

  it("marks feedback as ruleized when a linked rule exists", () => {
    const entry = feedback({});
    const rule = createRuleFromFeedbackSuggestion(
      entry,
      "study note",
      "2026-05-30T00:10:00.000Z"
    );
    const items = buildFeedbackReviewItems([entry], [classification({})], rule ? [rule] : []);

    expect(items[0].rule?.sourceFeedbackId).toBe(entry.id);
    expect(items[0].rule?.keyword).toBe("study note");
  });

  it("does not create rules for neutral feedback or empty keywords", () => {
    expect(
      createRuleFromFeedbackSuggestion(
        feedback({ correctedCategories: ["neutral"] }),
        "anything",
        "2026-05-30T00:10:00.000Z"
      )
    ).toBeUndefined();
    expect(
      createRuleFromFeedbackSuggestion(
        feedback({ correctedCategories: ["learning"] }),
        "",
        "2026-05-30T00:10:00.000Z"
      )
    ).toBeUndefined();
  });
});
