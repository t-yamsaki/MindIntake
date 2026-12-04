import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";

const { runTransaction, storeNames } = vi.hoisted(() => ({
  runTransaction: vi.fn(),
  storeNames: {
    browsingSessions: "browsing_sessions",
    contentSnapshots: "content_snapshots",
    classifications: "classifications",
    dailySummaries: "daily_summaries",
    settings: "settings",
    feedback: "feedback",
    classificationRules: "classification_rules"
  } as const
}));

vi.mock("../../src/core/storage/db", () => ({
  STORE_NAMES: storeNames,
  runTransaction
}));

import {
  ACTIVITY_DATA_STORE_NAMES,
  getOrCreateSettings
} from "../../src/core/storage/repositories";

describe("privacy settings migration", () => {
  beforeEach(() => {
    runTransaction.mockReset();
  });

  it("purges legacy activity stores before saving the no-collection settings", async () => {
    const legacySettings = {
      ...createDefaultSettings("2026-08-27T00:00:00.000Z"),
      privacyConsentVersion: undefined,
      trackingEnabled: true,
      xTrackingEnabled: true,
      aiTrackingEnabled: true
    };

    runTransaction.mockImplementation(async (storeName: string, mode: string) => {
      if (storeName === storeNames.settings && mode === "readonly") {
        return legacySettings;
      }

      return undefined;
    });

    const migrated = await getOrCreateSettings();
    const calls = runTransaction.mock.calls as Array<[string, string]>;
    const settingsWriteIndex = calls.findIndex(
      ([storeName, mode]) => storeName === storeNames.settings && mode === "readwrite"
    );

    expect(migrated.trackingEnabled).toBe(false);
    expect(settingsWriteIndex).toBeGreaterThan(-1);

    for (const storeName of ACTIVITY_DATA_STORE_NAMES) {
      const clearIndex = calls.findIndex(
        ([calledStoreName, mode]) => calledStoreName === storeName && mode === "readwrite"
      );

      expect(clearIndex).toBeGreaterThan(-1);
      expect(clearIndex).toBeLessThan(settingsWriteIndex);
    }

    expect(calls).not.toContainEqual([storeNames.classificationRules, "readwrite"]);
  });
});
