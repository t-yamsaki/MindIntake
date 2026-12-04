import { describe, expect, it } from "vitest";
import {
  createUserClassificationRule,
  customRuleMatches,
  findDuplicateClassificationRule,
  updateUserClassificationRule
} from "../../src/core/classifier/customClassificationRules";

describe("customClassificationRules", () => {
  it("creates normalized manual keyword rules", () => {
    const rule = createUserClassificationRule(
      {
        category: "creativity",
        keyword: "  Design Sprint  ",
        matchType: "contains",
        enabled: true,
        source: "manual"
      },
      "2026-05-30T00:00:00.000Z"
    );

    expect(rule.keyword).toBe("design sprint");
    expect(rule.category).toBe("creativity");
    expect(rule.id).toContain("creativity-all-design-sprint");
  });

  it("matches only enabled rules within their optional site scope", () => {
    const rule = createUserClassificationRule(
      {
        category: "anxiety",
        keyword: "incident review",
        matchType: "contains",
        siteType: "news",
        enabled: true,
        source: "manual"
      },
      "2026-05-30T00:00:00.000Z"
    );

    expect(customRuleMatches(rule, "today's incident review", "news")).toBe(true);
    expect(customRuleMatches(rule, "today's incident review", "ai")).toBe(false);
    expect(customRuleMatches({ ...rule, enabled: false }, "today's incident review", "news")).toBe(
      false
    );
  });

  it("updates enabled state and site scope without changing rule identity", () => {
    const rule = createUserClassificationRule(
      {
        category: "learning",
        keyword: "deep dive",
        matchType: "contains",
        enabled: true,
        source: "manual"
      },
      "2026-05-30T00:00:00.000Z"
    );
    const updated = updateUserClassificationRule(
      rule,
      { enabled: false, siteType: "youtube" },
      "2026-05-30T01:00:00.000Z"
    );

    expect(updated.id).toBe(rule.id);
    expect(updated.enabled).toBe(false);
    expect(updated.siteType).toBe("youtube");
    expect(updated.updatedAt).toBe("2026-05-30T01:00:00.000Z");
  });

  it("detects duplicate keywords within the same category and site scope", () => {
    const existing = createUserClassificationRule(
      {
        category: "creativity",
        keyword: "Story Seed",
        matchType: "contains",
        siteType: "ai",
        enabled: true,
        source: "manual"
      },
      "2026-05-30T00:00:00.000Z"
    );

    expect(
      findDuplicateClassificationRule([existing], {
        category: "creativity",
        keyword: " story seed ",
        siteType: "ai"
      })
    ).toBe(existing);
    expect(
      findDuplicateClassificationRule([existing], {
        category: "creativity",
        keyword: "story seed",
        siteType: "news"
      })
    ).toBeUndefined();
  });
});
