import { describe, expect, it } from "vitest";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";
import { generateNextDayPolicy } from "../../src/core/reporting/nextDayPolicy";

describe("nextDayPolicy", () => {
  it("reduces time budgets and avoids dominant negative drivers", () => {
    const policy = generateNextDayPolicy({
      totalActiveSeconds: 3600,
      totalMindCalorie: 42,
      siteBreakdown: {
        x: 40,
        news: 20,
        ai: 30
      },
      categoryScores: {
        ...EMPTY_CATEGORY_SCORES,
        outrage: 35,
        anxiety: 20,
        learning: 10
      },
      topNegativeDrivers: ["outrage", "anxiety"],
      topPositiveDrivers: ["learning"]
    });

    expect(policy.avoid).toContain("炎上・怒りを誘う投稿の連続閲覧");
    expect(policy.avoid).toContain("不安を煽るニュースの深追い");
    expect(policy.increase).toContain("学びに直結する記事・動画");
    expect(policy.suggestedTimeBudget.xMinutes).toBe(30);
    expect(policy.suggestedTimeBudget.newsMinutes).toBe(15);
    expect(policy.suggestedTimeBudget.aiMinutes).toBe(25);
  });

  it("creates a default policy when there is no data", () => {
    const policy = generateNextDayPolicy({
      totalActiveSeconds: 0,
      totalMindCalorie: 0,
      siteBreakdown: {},
      categoryScores: EMPTY_CATEGORY_SCORES,
      topNegativeDrivers: [],
      topPositiveDrivers: []
    });

    expect(policy.increase).toEqual(["目的が明確な情報収集"]);
    expect(policy.suggestedTimeBudget).toEqual({
      xMinutes: 15,
      youtubeMinutes: 20,
      newsMinutes: 15,
      aiMinutes: 25
    });
  });
});
