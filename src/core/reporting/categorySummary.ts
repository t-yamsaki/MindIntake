import { EMPTY_CATEGORY_SCORES } from "../../shared/constants";
import type { CategoryScores, ClassificationResult } from "../../shared/types";
import { clampScore } from "../../shared/utils";
import {
  CATEGORY_LABELS,
  NEGATIVE_CATEGORY_KEYS,
  POSITIVE_CATEGORY_KEYS
} from "./displayLabels";

export const NEGATIVE_CATEGORIES = NEGATIVE_CATEGORY_KEYS;
export const POSITIVE_CATEGORIES = POSITIVE_CATEGORY_KEYS;
export { CATEGORY_LABELS };

export type CategoryRank = {
  category: keyof CategoryScores;
  label: string;
  score: number;
};

export type CategorySummary = {
  latestCategoryLabel: string;
  latestConfidence: number;
  negativeTop?: CategoryRank;
  positiveTop?: CategoryRank;
  scores: CategoryScores;
  classificationCount: number;
};

const sumScores = (classifications: ClassificationResult[]): CategoryScores =>
  classifications.reduce<CategoryScores>(
    (totals, classification) => ({
      outrage: clampScore(totals.outrage + classification.scores.outrage),
      comparison: clampScore(totals.comparison + classification.scores.comparison),
      anxiety: clampScore(totals.anxiety + classification.scores.anxiety),
      learning: clampScore(totals.learning + classification.scores.learning),
      creativity: clampScore(totals.creativity + classification.scores.creativity),
      serendipity: clampScore(totals.serendipity + classification.scores.serendipity)
    }),
    { ...EMPTY_CATEGORY_SCORES }
  );

const findTopCategory = (
  scores: CategoryScores,
  categories: (keyof CategoryScores)[]
): CategoryRank | undefined => {
  const [topCategory] = [...categories].sort((left, right) => scores[right] - scores[left]);

  if (!topCategory || scores[topCategory] <= 0) {
    return undefined;
  }

  return {
    category: topCategory,
    label: CATEGORY_LABELS[topCategory],
    score: scores[topCategory]
  };
};

const latestClassification = (
  classifications: ClassificationResult[]
): ClassificationResult | undefined =>
  [...classifications].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  )[0];

export const summarizeClassifications = (
  classifications: ClassificationResult[]
): CategorySummary => {
  const scores = sumScores(classifications);
  const latest = latestClassification(classifications);
  const latestCategory = latest?.categories[0] ?? "neutral";

  return {
    latestCategoryLabel: CATEGORY_LABELS[latestCategory],
    latestConfidence: latest?.confidence ?? 0,
    negativeTop: findTopCategory(scores, NEGATIVE_CATEGORIES),
    positiveTop: findTopCategory(scores, POSITIVE_CATEGORIES),
    scores,
    classificationCount: classifications.length
  };
};
