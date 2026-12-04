import type { CategoryScores, NextDayPolicy } from "../../shared/types";
import { NEGATIVE_CATEGORIES, POSITIVE_CATEGORIES } from "./categorySummary";

type NextDayPolicyInput = {
  totalActiveSeconds: number;
  totalMindCalorie: number;
  siteBreakdown: Record<string, number>;
  categoryScores: CategoryScores;
  topNegativeDrivers: string[];
  topPositiveDrivers: string[];
};

const roundBudget = (minutes: number): number => Math.max(5, Math.round(minutes / 5) * 5);

const scoreTotal = (scores: CategoryScores, categories: (keyof CategoryScores)[]): number =>
  categories.reduce((total, category) => total + scores[category], 0);

const hasAnyData = (input: NextDayPolicyInput): boolean =>
  input.totalActiveSeconds > 0 ||
  input.totalMindCalorie > 0 ||
  Object.values(input.siteBreakdown).some((minutes) => minutes > 0);

const strongestCategory = (
  scores: CategoryScores,
  categories: (keyof CategoryScores)[]
): keyof CategoryScores | undefined =>
  [...categories].sort((left, right) => scores[right] - scores[left]).find((category) => scores[category] > 0);

const createSuggestedTimeBudget = (
  siteBreakdown: Record<string, number>,
  shouldReduce: boolean
): NextDayPolicy["suggestedTimeBudget"] => {
  const factor = shouldReduce ? 0.75 : 0.9;

  return {
    xMinutes: siteBreakdown.x ? roundBudget(siteBreakdown.x * factor) : undefined,
    youtubeMinutes: siteBreakdown.youtube
      ? roundBudget(siteBreakdown.youtube * factor)
      : undefined,
    newsMinutes: siteBreakdown.news ? roundBudget(siteBreakdown.news * factor) : undefined,
    aiMinutes: siteBreakdown.ai ? roundBudget(siteBreakdown.ai * factor) : undefined
  };
};

const createAvoidList = (topNegativeDrivers: string[]): string[] => {
  const avoid = new Set<string>();

  if (topNegativeDrivers.includes("outrage")) {
    avoid.add("炎上・怒りを誘う投稿の連続閲覧");
  }

  if (topNegativeDrivers.includes("comparison")) {
    avoid.add("比較を強めるSNSフィード");
  }

  if (topNegativeDrivers.includes("anxiety")) {
    avoid.add("不安を煽るニュースの深追い");
  }

  return [...avoid];
};

const createIncreaseList = (
  topPositiveDrivers: string[],
  strongestPositive?: keyof CategoryScores
): string[] => {
  const increase = new Set<string>();

  if (topPositiveDrivers.includes("learning") || strongestPositive === "learning") {
    increase.add("学びに直結する記事・動画");
  }

  if (topPositiveDrivers.includes("creativity") || strongestPositive === "creativity") {
    increase.add("創作や実装につながる情報");
  }

  if (topPositiveDrivers.includes("serendipity") || strongestPositive === "serendipity") {
    increase.add("偶然性のある探索を短時間だけ試す");
  }

  if (increase.size === 0) {
    increase.add("目的が明確な情報収集");
  }

  return [...increase];
};

export const generateNextDayPolicy = (input: NextDayPolicyInput): NextDayPolicy => {
  if (!hasAnyData(input)) {
    return {
      summary: "今日は十分な計測データがありません。明日は短い時間枠で、目的のある閲覧から始めましょう。",
      avoid: [],
      increase: ["目的が明確な情報収集"],
      suggestedTimeBudget: {
        xMinutes: 15,
        youtubeMinutes: 20,
        newsMinutes: 15,
        aiMinutes: 25
      },
      serendipityPrompt: "最初に調べたい問いを1つだけ決めてから開く"
    };
  }

  const negativeScore = scoreTotal(input.categoryScores, NEGATIVE_CATEGORIES);
  const positiveScore = scoreTotal(input.categoryScores, POSITIVE_CATEGORIES);
  const shouldReduce = input.totalMindCalorie >= 25 || negativeScore > positiveScore;
  const strongestPositive = strongestCategory(input.categoryScores, POSITIVE_CATEGORIES);
  const avoid = createAvoidList(input.topNegativeDrivers);
  const increase = createIncreaseList(input.topPositiveDrivers, strongestPositive);

  return {
    summary: shouldReduce
      ? "明日は負荷の高い情報を少し絞り、学びや創作につながる摂取へ寄せましょう。"
      : "明日は今日の良い摂取を保ちつつ、長くなりすぎる前に区切りを入れましょう。",
    avoid,
    increase,
    suggestedTimeBudget: createSuggestedTimeBudget(input.siteBreakdown, shouldReduce),
    serendipityPrompt:
      strongestPositive === "serendipity"
        ? "偶然見つけた良い情報を1つだけメモして終える"
        : "普段見ないが目的に近い情報源を1つだけ試す"
  };
};
