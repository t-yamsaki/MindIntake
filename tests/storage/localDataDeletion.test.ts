import { describe, expect, it } from "vitest";
import {
  ACTIVITY_DATA_STORE_NAMES,
  ALL_DATA_STORE_NAMES
} from "../../src/core/storage/repositories";
import { STORE_NAMES } from "../../src/core/storage/db";

describe("local data deletion scopes", () => {
  it("keeps settings and custom rules outside activity-only deletion", () => {
    expect(ACTIVITY_DATA_STORE_NAMES).toContain(STORE_NAMES.browsingSessions);
    expect(ACTIVITY_DATA_STORE_NAMES).toContain(STORE_NAMES.feedback);
    expect(ACTIVITY_DATA_STORE_NAMES).not.toContain(STORE_NAMES.settings);
    expect(ACTIVITY_DATA_STORE_NAMES).not.toContain(STORE_NAMES.classificationRules);
  });

  it("includes every IndexedDB store in full reset", () => {
    expect(new Set(ALL_DATA_STORE_NAMES)).toEqual(new Set(Object.values(STORE_NAMES)));
  });
});
