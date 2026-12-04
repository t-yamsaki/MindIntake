import { SITE_WEIGHTS } from "../../shared/constants";
import type {
  BrowsingSession,
  CategoryScores,
  ClassificationFeedback,
  ClassificationResult,
  DailySummary,
  SiteType
} from "../../shared/types";
import { applyClassificationFeedback } from "../feedback/classificationFeedback";
import {
  calculateDailyMindCalorie,
  calculateSessionCalorieFromScores
} from "../scoring/calculateMindCalorie";
import { NEGATIVE_CATEGORIES, POSITIVE_CATEGORIES } from "./categorySummary";
import { summarizeBrowsingSessions } from "./dailyBrowsingSummary";
import { generateNextDayPolicy } from "./nextDayPolicy";

type AggregateDailySummaryInput = {
  date: string;
  sessions: BrowsingSession[];
  classifications: ClassificationResult[];
  feedback?: ClassificationFeedback[];
  createdAt: string;
};

const emptyScores = (): CategoryScores => ({
  outrage: 0,
  comparison: 0,
  anxiety: 0,
  learning: 0,
  creativity: 0,
  serendipity: 0
});

const averageScores = (classifications: ClassificationResult[]): CategoryScores => {
  if (classifications.length === 0) {
    return emptyScores();
  }

  const totals = classifications.reduce<CategoryScores>(
    (sum, classification) => ({
      outrage: sum.outrage + classification.scores.outrage,
      comparison: sum.comparison + classification.scores.comparison,
      anxiety: sum.anxiety + classification.scores.anxiety,
      learning: sum.learning + classification.scores.learning,
      creativity: sum.creativity + classification.scores.creativity,
      serendipity: sum.serendipity + classification.scores.serendipity
    }),
    emptyScores()
  );

  return {
    outrage: totals.outrage / classifications.length,
    comparison: totals.comparison / classifications.length,
    anxiety: totals.anxiety / classifications.length,
    learning: totals.learning / classifications.length,
    creativity: totals.creativity / classifications.length,
    serendipity: totals.serendipity / classifications.length
  };
};

const sessionClassifications = (
  classifications: ClassificationResult[],
  sessionId: string
): ClassificationResult[] =>
  classifications.filter((classification) => classification.sessionId === sessionId);

const siteBreakdownMinutes = (
  siteBreakdownSeconds: Partial<Record<SiteType, number>>
): Record<string, number> =>
  Object.fromEntries(
    Object.entries(siteBreakdownSeconds).map(([siteType, seconds]) => [
      siteType,
      Math.round((seconds / 60) * 100) / 100
    ])
  );

const topDrivers = (
  scores: CategoryScores,
  categories: (keyof CategoryScores)[]
): string[] =>
  [...categories]
    .sort((left, right) => scores[right] - scores[left])
    .filter((category) => scores[category] > 0)
    .slice(0, 3);

export const aggregateDailySummary = ({
  date,
  sessions,
  classifications,
  feedback = [],
  createdAt
}: AggregateDailySummaryInput): DailySummary => {
  const browsingSummary = summarizeBrowsingSessions(sessions);
  const effectiveClassifications = applyClassificationFeedback(classifications, feedback);
  const categoryScores = averageScores(effectiveClassifications);
  const siteBreakdown = siteBreakdownMinutes(browsingSummary.siteBreakdownSeconds);
  const topNegativeDrivers = topDrivers(categoryScores, NEGATIVE_CATEGORIES);
  const topPositiveDrivers = topDrivers(categoryScores, POSITIVE_CATEGORIES);
  const sessionCalories = sessions.map((session) => {
    const scores = averageScores(sessionClassifications(effectiveClassifications, session.id));
    const activeMinutes = session.activeSeconds / 60;

    return calculateSessionCalorieFromScores(
      activeMinutes,
      SITE_WEIGHTS[session.siteType],
      scores
    );
  });
  const totalMindCalorie = calculateDailyMindCalorie(sessionCalories);

  return {
    id: date,
    date,
    totalActiveSeconds: browsingSummary.totalActiveSeconds,
    totalMindCalorie,
    siteBreakdown,
    categoryScores,
    topNegativeDrivers,
    topPositiveDrivers,
    nextDayPolicy: generateNextDayPolicy({
      totalActiveSeconds: browsingSummary.totalActiveSeconds,
      totalMindCalorie,
      siteBreakdown,
      categoryScores,
      topNegativeDrivers,
      topPositiveDrivers
    }),
    createdAt,
    updatedAt: createdAt
  };
};
