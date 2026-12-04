import type {
  CategoryScores,
  IntakeCategory,
  SiteType,
  UserClassificationRule
} from "../../shared/types";

export const CUSTOM_RULE_WEIGHT = 18;

export type CustomClassificationRuleDraft = Pick<
  UserClassificationRule,
  "category" | "keyword" | "matchType" | "siteType" | "enabled" | "source" | "sourceFeedbackId"
>;

export const normalizeRuleKeyword = (keyword: string): string => keyword.trim().toLowerCase();

const createRuleId = (
  category: IntakeCategory,
  keyword: string,
  createdAt: string,
  siteType?: Exclude<SiteType, "other">
): string => {
  const normalizedKeyword = normalizeRuleKeyword(keyword).replace(/[^a-z0-9]+/g, "-").slice(0, 48);
  const scope = siteType ?? "all";

  return `${category}-${scope}-${normalizedKeyword}-${new Date(createdAt).getTime()}`;
};

export const createUserClassificationRule = (
  draft: CustomClassificationRuleDraft,
  createdAt: string
): UserClassificationRule => {
  const keyword = normalizeRuleKeyword(draft.keyword);

  return {
    id: createRuleId(draft.category, keyword, createdAt, draft.siteType),
    category: draft.category,
    keyword,
    matchType: draft.matchType,
    siteType: draft.siteType,
    enabled: draft.enabled,
    source: draft.source,
    sourceFeedbackId: draft.sourceFeedbackId,
    createdAt,
    updatedAt: createdAt
  };
};

export const updateUserClassificationRule = (
  rule: UserClassificationRule,
  changes: Partial<Pick<UserClassificationRule, "enabled" | "siteType">>,
  updatedAt: string
): UserClassificationRule => ({
  ...rule,
  ...changes,
  updatedAt
});

export const findDuplicateClassificationRule = (
  rules: UserClassificationRule[],
  candidate: Pick<UserClassificationRule, "keyword" | "category" | "siteType">,
  excludeRuleId?: string
): UserClassificationRule | undefined => {
  const keyword = normalizeRuleKeyword(candidate.keyword);

  return rules.find(
    (rule) =>
      rule.id !== excludeRuleId &&
      normalizeRuleKeyword(rule.keyword) === keyword &&
      rule.category === candidate.category &&
      rule.siteType === candidate.siteType
  );
};

export const categoryCanReceiveCustomScore = (
  category: IntakeCategory
): category is keyof CategoryScores => category !== "neutral";

export const customRuleReasonCode = (category: IntakeCategory): string =>
  `user_keyword_${category}`;

export const customRuleReasonCodeForRule = (rule: UserClassificationRule): string =>
  rule.source === "feedback_suggestion"
    ? `user_feedback_rule_${rule.category}`
    : customRuleReasonCode(rule.category);

export const customRuleMatches = (
  rule: UserClassificationRule,
  text: string,
  siteType?: SiteType
): boolean => {
  if (!rule.enabled) {
    return false;
  }

  if (rule.siteType && rule.siteType !== siteType) {
    return false;
  }

  const keyword = normalizeRuleKeyword(rule.keyword);

  if (!keyword) {
    return false;
  }

  if (rule.matchType === "exact") {
    return text.split(/\s+/).includes(keyword);
  }

  return text.includes(keyword);
};
