import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import {
  SITE_BIAS_DELTAS,
  SITE_BIAS_SITE_TYPES,
  upsertSiteCategoryBias
} from "../../src/core/settings/siteCategoryBiases";

describe("siteCategoryBiases", () => {
  it("offers fixed site and delta options", () => {
    expect(SITE_BIAS_SITE_TYPES).toEqual(["x", "youtube", "ai", "news"]);
    expect(SITE_BIAS_DELTAS).toEqual([-10, 0, 10]);
  });

  it("adds and removes a site category bias", () => {
    const settings = createDefaultSettings("2026-05-30T00:00:00.000Z");
    const added = upsertSiteCategoryBias(
      settings,
      "news",
      "anxiety",
      10,
      "2026-05-30T00:10:00.000Z"
    );
    const removed = upsertSiteCategoryBias(
      added,
      "news",
      "anxiety",
      0,
      "2026-05-30T00:20:00.000Z"
    );

    expect(added.siteCategoryBiases).toEqual([
      {
        id: "news-anxiety",
        siteType: "news",
        category: "anxiety",
        scoreDelta: 10,
        enabled: true,
        updatedAt: "2026-05-30T00:10:00.000Z"
      }
    ]);
    expect(removed.siteCategoryBiases).toEqual([]);
  });
});
