import { createUserClassificationRule } from "../classifier/customClassificationRules";
import type {
  ClassificationFeedback,
  ClassificationResult,
  IntakeCategory,
  UserClassificationRule
} from "../../shared/types";

export type FeedbackReviewItem = {
  feedback: ClassificationFeedback;
  classification?: ClassificationResult;
  rule?: UserClassificationRule;
};

const latestClassificationBySessionId = (
  classifications: ClassificationResult[]
): Map<string, ClassificationResult> => {
  const latest = new Map<string, ClassificationResult>();

  classifications.forEach((classification) => {
    const existing = latest.get(classification.sessionId);

    if (!existing || new Date(classification.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
      latest.set(classification.sessionId, classification);
    }
  });

  return latest;
};

export const buildFeedbackReviewItems = (
  feedback: ClassificationFeedback[],
  classifications: ClassificationResult[],
  rules: UserClassificationRule[] = [],
  limit = 10
): FeedbackReviewItem[] => {
  const classificationsBySessionId = latestClassificationBySessionId(classifications);

  return [...feedback]
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, limit)
    .map((entry) => ({
      feedback: entry,
      classification: classificationsBySessionId.get(entry.sessionId),
      rule: rules.find((rule) => rule.sourceFeedbackId === entry.id)
    }));
};

const firstRuleCategory = (
  correctedCategories: IntakeCategory[]
): IntakeCategory | undefined =>
  correctedCategories.find((category) => category !== "neutral");

export const createRuleFromFeedbackSuggestion = (
  feedback: ClassificationFeedback,
  keyword: string,
  createdAt: string
): UserClassificationRule | undefined => {
  const category = firstRuleCategory(feedback.correctedCategories);

  if (!category || keyword.trim().length === 0) {
    return undefined;
  }

  return createUserClassificationRule(
    {
      category,
      keyword,
      matchType: "contains",
      enabled: true,
      source: "feedback_suggestion",
      sourceFeedbackId: feedback.id
    },
    createdAt
  );
};
