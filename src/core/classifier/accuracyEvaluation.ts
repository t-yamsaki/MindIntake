import type {
  ClassificationFeedback,
  ClassificationResult,
  IntakeCategory,
  UserClassificationRule,
  SiteCategoryBias
} from "../../shared/types";
import { normalizeCorrectedCategories } from "../feedback/classificationFeedback";
import { classifyContent } from "./classifyContent";
import type { ClassificationEvaluationCase } from "./evaluationCases";

export type AccuracyMetrics = {
  totalClassifications: number;
  reviewedClassifications: number;
  correctedClassifications: number;
  correctionRate: number;
  observedMisclassificationRate: number;
  reviewedMatchRate: number;
};

export type RepresentativeEvaluation = {
  totalCases: number;
  passedCases: number;
  exactMatchRate: number;
  failedCaseIds: string[];
};

const categoryKey = (categories: IntakeCategory[]): string =>
  [...new Set(normalizeCorrectedCategories(categories))].sort().join("|");

const latestBySessionId = <T extends { sessionId: string; createdAt: string }>(
  records: T[]
): Map<string, T> => {
  const latest = new Map<string, T>();

  records.forEach((record) => {
    const existing = latest.get(record.sessionId);
    if (!existing || record.createdAt > existing.createdAt) {
      latest.set(record.sessionId, record);
    }
  });

  return latest;
};

export const calculateLocalAccuracyMetrics = (
  classifications: ClassificationResult[],
  feedback: ClassificationFeedback[]
): AccuracyMetrics => {
  const latestClassifications = latestBySessionId(classifications);
  const latestFeedback = latestBySessionId(feedback);
  let reviewedClassifications = 0;
  let correctedClassifications = 0;

  latestFeedback.forEach((entry, sessionId) => {
    const classification = latestClassifications.get(sessionId);
    if (!classification) {
      return;
    }

    reviewedClassifications += 1;
    if (categoryKey(entry.originalCategories) !== categoryKey(entry.correctedCategories)) {
      correctedClassifications += 1;
    }
  });

  const totalClassifications = latestClassifications.size;

  return {
    totalClassifications,
    reviewedClassifications,
    correctedClassifications,
    correctionRate:
      totalClassifications === 0 ? 0 : correctedClassifications / totalClassifications,
    observedMisclassificationRate:
      reviewedClassifications === 0 ? 0 : correctedClassifications / reviewedClassifications,
    reviewedMatchRate:
      reviewedClassifications === 0
        ? 0
        : (reviewedClassifications - correctedClassifications) / reviewedClassifications
  };
};

export const evaluateRepresentativeCases = (
  cases: ClassificationEvaluationCase[],
  options: {
    customRules?: UserClassificationRule[];
    siteCategoryBiases?: SiteCategoryBias[];
  } = {}
): RepresentativeEvaluation => {
  const failedCaseIds = cases
    .filter((testCase) => {
      const result = classifyContent(
        {
          title: testCase.title,
          textSnippet: testCase.textSnippet,
          siteType: testCase.siteType
        },
        options
      );

      return categoryKey(result.categories) !== categoryKey(testCase.expectedCategories);
    })
    .map((testCase) => testCase.id);

  const totalCases = cases.length;
  const passedCases = totalCases - failedCaseIds.length;

  return {
    totalCases,
    passedCases,
    exactMatchRate: totalCases === 0 ? 0 : passedCases / totalCases,
    failedCaseIds
  };
};
