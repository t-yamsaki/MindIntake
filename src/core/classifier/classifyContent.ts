import { EMPTY_CATEGORY_SCORES } from "../../shared/constants";
import type {
  CategoryScores,
  ClassificationDraft,
  ContentFeatures,
  IntakeCategory,
  SiteCategoryBias,
  SiteType,
  UserClassificationRule
} from "../../shared/types";
import { clampScore } from "../../shared/utils";
import {
  CUSTOM_RULE_WEIGHT,
  categoryCanReceiveCustomScore,
  customRuleMatches,
  customRuleReasonCodeForRule
} from "./customClassificationRules";
import { keywordRules } from "./keywordRules";

type ClassificationFeatureInput = Pick<ContentFeatures, "title" | "textSnippet"> &
  Partial<Pick<ContentFeatures, "siteType">>;

export type ClassifyContentOptions = {
  customRules?: UserClassificationRule[];
  siteCategoryBiases?: SiteCategoryBias[];
};

export const SITE_CATEGORY_BOOSTS: Partial<
  Record<SiteType, Partial<Record<keyof CategoryScores, number>>>
> = {
  x: {
    outrage: 1.25,
    comparison: 1.12,
    anxiety: 1.06
  },
  youtube: {
    learning: 1.2,
    creativity: 1.05
  },
  news: {
    outrage: 1.05,
    anxiety: 1.22
  },
  ai: {
    learning: 1.16,
    creativity: 1.22,
    anxiety: 1.03,
    comparison: 1.03
  }
};

const siteReasonCode = (siteType: SiteType, category: keyof CategoryScores): string =>
  `site_${siteType}_${category}_weighted`;

const applySiteCategoryBoosts = (
  scores: CategoryScores,
  reasonCodes: string[],
  siteType?: SiteType
): CategoryScores => {
  if (!siteType || siteType === "other") {
    return scores;
  }

  const boosts = SITE_CATEGORY_BOOSTS[siteType];

  if (!boosts) {
    return scores;
  }

  return (Object.entries(scores) as [keyof CategoryScores, number][]).reduce<CategoryScores>(
    (boostedScores, [category, score]) => {
      const multiplier = boosts[category] ?? 1;

      boostedScores[category] = clampScore(score * multiplier);

      if (score > 0 && multiplier !== 1) {
        reasonCodes.push(siteReasonCode(siteType, category));
      }

      return boostedScores;
    },
    { ...EMPTY_CATEGORY_SCORES }
  );
};

const applyUserSiteCategoryBiases = (
  scores: CategoryScores,
  reasonCodes: string[],
  siteType?: SiteType,
  siteCategoryBiases: SiteCategoryBias[] = []
): CategoryScores => {
  if (!siteType || siteType === "other") {
    return scores;
  }

  return siteCategoryBiases
    .filter((bias) => bias.enabled && bias.siteType === siteType)
    .reduce<CategoryScores>((biasedScores, bias) => {
      biasedScores[bias.category] = clampScore(biasedScores[bias.category] + bias.scoreDelta);

      if (bias.scoreDelta !== 0) {
        reasonCodes.push(`user_site_bias_${bias.siteType}_${bias.category}`);
      }

      return biasedScores;
    }, { ...scores });
};

const scoreCategories = (
  text: string,
  siteType?: SiteType,
  customRules: UserClassificationRule[] = [],
  siteCategoryBiases: SiteCategoryBias[] = []
): { scores: CategoryScores; reasonCodes: string[] } => {
  const scores: CategoryScores = { ...EMPTY_CATEGORY_SCORES };
  const reasonCodes: string[] = [];

  for (const [category, rules] of Object.entries(keywordRules) as [
    keyof CategoryScores,
    typeof keywordRules[keyof CategoryScores]
  ][]) {
    for (const rule of rules) {
      if (text.includes(rule.keyword)) {
        const siteMultiplier = siteType ? (rule.siteWeights?.[siteType] ?? 1) : 1;
        scores[category] = clampScore(scores[category] + rule.weight * siteMultiplier);
        reasonCodes.push(rule.reasonCode);
      }
    }
  }

  for (const rule of customRules) {
    if (!customRuleMatches(rule, text, siteType)) {
      continue;
    }

    if (!categoryCanReceiveCustomScore(rule.category)) {
      reasonCodes.push(customRuleReasonCodeForRule(rule));
      continue;
    }

    scores[rule.category] = clampScore(scores[rule.category] + CUSTOM_RULE_WEIGHT);
    reasonCodes.push(customRuleReasonCodeForRule(rule));
  }

  return {
    scores: applyUserSiteCategoryBiases(
      applySiteCategoryBoosts(scores, reasonCodes, siteType),
      reasonCodes,
      siteType,
      siteCategoryBiases
    ),
    reasonCodes
  };
};

export const classifyContent = (
  features: ClassificationFeatureInput,
  options: ClassifyContentOptions = {}
): ClassificationDraft => {
  const text = `${features.title}\n${features.textSnippet}`.toLowerCase();
  const { scores, reasonCodes } = scoreCategories(
    text,
    features.siteType,
    options.customRules,
    options.siteCategoryBiases
  );
  const categories = (Object.entries(scores)
    .filter(([, score]) => score > 0)
    .map(([category]) => category) as IntakeCategory[]);

  if (categories.length === 0) {
    categories.push("neutral");
  }

  const totalScore = Object.values(scores).reduce((sum, score) => sum + score, 0);

  return {
    categories,
    scores,
    confidence: clampScore(totalScore) / 100,
    reasonCodes
  };
};
