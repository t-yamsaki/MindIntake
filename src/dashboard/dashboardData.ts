import type {
  CategoryScores,
  ClassificationFeedback,
  ClassificationResult,
  DailySummary,
  UserClassificationRule
} from "../shared/types";
import {
  calculateLocalAccuracyMetrics,
  evaluateRepresentativeCases,
  type AccuracyMetrics,
  type RepresentativeEvaluation
} from "../core/classifier/accuracyEvaluation";
import { REPRESENTATIVE_CLASSIFICATION_CASES } from "../core/classifier/evaluationCases";
import { latestClassification } from "../core/feedback/classificationFeedback";
import {
  buildFeedbackReviewItems,
  type FeedbackReviewItem
} from "../core/feedback/feedbackReview";
import { getOrGenerateDailySummary } from "../core/reporting/generateDailySummary";
import {
  getClassificationFeedback,
  getClassificationResults,
  getClassificationsByCreatedAtRange,
  getClassificationsBySessionIds,
  getOrCreateSettings,
  getUserClassificationRules
} from "../core/storage/repositories";
import { getLocalDayRange } from "../core/time/localDate";

export type DashboardData = {
  summaries: DailySummary[];
  today?: DailySummary;
  totalMindCalorie: number;
  totalActiveSeconds: number;
  siteBreakdown: Record<string, number>;
  averageCategoryScores: CategoryScores;
  latestClassification?: ClassificationResult;
  feedbackReviewItems: FeedbackReviewItem[];
  classificationRules: UserClassificationRule[];
  accuracyMetrics: AccuracyMetrics;
  representativeEvaluation: RepresentativeEvaluation;
};

const emptyScores = (): CategoryScores => ({
  outrage: 0,
  comparison: 0,
  anxiety: 0,
  learning: 0,
  creativity: 0,
  serendipity: 0
});

export const getRecentLocalDates = (referenceDate: Date = new Date(), days = 7): Date[] =>
  Array.from({ length: days }, (_, index) => {
    const date = new Date(referenceDate);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (days - 1 - index));
    return date;
  });

const aggregateSiteBreakdown = (summaries: DailySummary[]): Record<string, number> =>
  summaries.reduce<Record<string, number>>((totals, summary) => {
    Object.entries(summary.siteBreakdown).forEach(([siteType, minutes]) => {
      totals[siteType] = (totals[siteType] ?? 0) + minutes;
    });

    return totals;
  }, {});

const averageCategoryScores = (summaries: DailySummary[]): CategoryScores => {
  const summariesWithScores = summaries.filter((summary) => summary.totalActiveSeconds > 0);

  if (summariesWithScores.length === 0) {
    return emptyScores();
  }

  const totals = summariesWithScores.reduce<CategoryScores>(
    (sum, summary) => ({
      outrage: sum.outrage + summary.categoryScores.outrage,
      comparison: sum.comparison + summary.categoryScores.comparison,
      anxiety: sum.anxiety + summary.categoryScores.anxiety,
      learning: sum.learning + summary.categoryScores.learning,
      creativity: sum.creativity + summary.categoryScores.creativity,
      serendipity: sum.serendipity + summary.categoryScores.serendipity
    }),
    emptyScores()
  );

  return {
    outrage: totals.outrage / summariesWithScores.length,
    comparison: totals.comparison / summariesWithScores.length,
    anxiety: totals.anxiety / summariesWithScores.length,
    learning: totals.learning / summariesWithScores.length,
    creativity: totals.creativity / summariesWithScores.length,
    serendipity: totals.serendipity / summariesWithScores.length
  };
};

export const buildDashboardData = (
  summaries: DailySummary[],
  classifications: ClassificationResult[] = [],
  feedbackReviewItems: FeedbackReviewItem[] = [],
  classificationRules: UserClassificationRule[] = [],
  feedback: ClassificationFeedback[] = [],
  allClassifications: ClassificationResult[] = classifications,
  representativeEvaluation: RepresentativeEvaluation = evaluateRepresentativeCases(
    REPRESENTATIVE_CLASSIFICATION_CASES,
    { customRules: classificationRules }
  )
): DashboardData => ({
  summaries,
  today: summaries.at(-1),
  totalMindCalorie: summaries.reduce((total, summary) => total + summary.totalMindCalorie, 0),
  totalActiveSeconds: summaries.reduce((total, summary) => total + summary.totalActiveSeconds, 0),
  siteBreakdown: aggregateSiteBreakdown(summaries),
  averageCategoryScores: averageCategoryScores(summaries),
  latestClassification: latestClassification(classifications),
  feedbackReviewItems,
  classificationRules,
  accuracyMetrics: calculateLocalAccuracyMetrics(allClassifications, feedback),
  representativeEvaluation
});

export const loadDashboardData = async (
  referenceDate: Date = new Date()
): Promise<DashboardData> => {
  const { startIso, endIso } = getLocalDayRange(referenceDate);
  const [summaries, classifications, allClassifications, feedback, rules, settings] =
    await Promise.all([
      Promise.all(
        getRecentLocalDates(referenceDate).map((date) => getOrGenerateDailySummary(date))
      ),
      getClassificationsByCreatedAtRange(startIso, endIso),
      getClassificationResults(),
      getClassificationFeedback(),
      getUserClassificationRules(),
      getOrCreateSettings()
    ]);
  const feedbackClassifications = await getClassificationsBySessionIds(
    feedback.map((entry) => entry.sessionId)
  );

  return buildDashboardData(
    summaries
      .filter((summary): summary is DailySummary => Boolean(summary))
      .sort((left, right) => left.date.localeCompare(right.date)),
    classifications,
    buildFeedbackReviewItems(feedback, feedbackClassifications, rules),
    rules,
    feedback,
    allClassifications,
    evaluateRepresentativeCases(REPRESENTATIVE_CLASSIFICATION_CASES, {
      customRules: rules,
      siteCategoryBiases: settings.siteCategoryBiases
    })
  );
};
