import type {
  CategoryScores,
  ClassificationFeedback,
  ClassificationResult,
  IntakeCategory
} from "../../shared/types";
import { EMPTY_CATEGORY_SCORES } from "../../shared/constants";

export const CORRECTABLE_CATEGORIES: IntakeCategory[] = [
  "outrage",
  "comparison",
  "anxiety",
  "learning",
  "creativity",
  "serendipity",
  "neutral"
];

export const latestClassification = (
  classifications: ClassificationResult[]
): ClassificationResult | undefined =>
  [...classifications].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  )[0];

export const normalizeCorrectedCategories = (
  categories: IntakeCategory[]
): IntakeCategory[] => {
  const unique = [...new Set(categories)];

  if (unique.length === 0 || unique.includes("neutral")) {
    return ["neutral"];
  }

  return unique.filter((category) => category !== "neutral");
};

export const createClassificationFeedback = (
  classification: ClassificationResult,
  correctedCategories: IntakeCategory[],
  createdAt: string,
  note?: string
): ClassificationFeedback => ({
  id: `${classification.sessionId}-${new Date(createdAt).getTime()}`,
  sessionId: classification.sessionId,
  originalCategories: classification.categories,
  correctedCategories: normalizeCorrectedCategories(correctedCategories),
  note,
  createdAt
});

const latestFeedbackBySessionId = (
  feedback: ClassificationFeedback[]
): Map<string, ClassificationFeedback> => {
  const latest = new Map<string, ClassificationFeedback>();

  feedback.forEach((entry) => {
    const existing = latest.get(entry.sessionId);

    if (!existing || new Date(entry.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
      latest.set(entry.sessionId, entry);
    }
  });

  return latest;
};

const correctedScores = (
  scores: CategoryScores,
  correctedCategories: IntakeCategory[]
): CategoryScores => {
  const categories = normalizeCorrectedCategories(correctedCategories).filter(
    (category): category is keyof CategoryScores => category !== "neutral"
  );

  if (categories.length === 0) {
    return { ...EMPTY_CATEGORY_SCORES };
  }

  const strongestOriginalScore = Math.max(...Object.values(scores), 20);

  return categories.reduce<CategoryScores>(
    (nextScores, category) => ({
      ...nextScores,
      [category]: scores[category] > 0 ? scores[category] : strongestOriginalScore
    }),
    { ...EMPTY_CATEGORY_SCORES }
  );
};

export const applyClassificationFeedback = (
  classifications: ClassificationResult[],
  feedback: ClassificationFeedback[]
): ClassificationResult[] => {
  const feedbackBySessionId = latestFeedbackBySessionId(feedback);

  return classifications.map((classification) => {
    const correction = feedbackBySessionId.get(classification.sessionId);

    if (!correction) {
      return classification;
    }

    const correctedCategories = normalizeCorrectedCategories(correction.correctedCategories);

    return {
      ...classification,
      categories: correctedCategories,
      scores: correctedScores(classification.scores, correctedCategories),
      reasonCodes: [...classification.reasonCodes, "user_feedback_correction"]
    };
  });
};

export const formatReasonCode = (reasonCode: string): string =>
  reasonCode
    .split("_")
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");

export const formatConfidence = (confidence: number): string =>
  `${Math.round(confidence * 100)}%`;
