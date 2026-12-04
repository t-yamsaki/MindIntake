import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABELS,
  NEGATIVE_CATEGORY_KEYS,
  POSITIVE_CATEGORY_KEYS,
  labelCategory
} from "../../src/core/reporting/displayLabels";

describe("displayLabels", () => {
  it("exposes readable category labels and groups", () => {
    expect(CATEGORY_LABELS.outrage).toBe("炎上");
    expect(CATEGORY_LABELS.learning).toBe("学習");
    expect(CATEGORY_LABELS.neutral).toBe("中立");
    expect(NEGATIVE_CATEGORY_KEYS).toEqual(["outrage", "comparison", "anxiety"]);
    expect(POSITIVE_CATEGORY_KEYS).toEqual(["learning", "creativity", "serendipity"]);
  });

  it("falls back to the original category key for unknown labels", () => {
    expect(labelCategory("unknown")).toBe("unknown");
  });
});
