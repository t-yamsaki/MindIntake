import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import {
  RETENTION_DAY_OPTIONS,
  updateRetentionDaysSetting
} from "../../src/core/settings/retentionSettings";

describe("retentionSettings", () => {
  it("offers standard retention day choices", () => {
    expect(RETENTION_DAY_OPTIONS).toEqual([7, 30, 90]);
  });

  it("updates dataRetentionDays while preserving other settings", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");
    const updated = updateRetentionDaysSetting(
      settings,
      7,
      "2026-05-27T00:10:00.000Z"
    );

    expect(updated.dataRetentionDays).toBe(7);
    expect(updated.xTrackingEnabled).toBe(settings.xTrackingEnabled);
    expect(updated.aiTrackingEnabled).toBe(settings.aiTrackingEnabled);
    expect(updated.updatedAt).toBe("2026-05-27T00:10:00.000Z");
  });

  it("normalizes invalid retention days to the minimum", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");
    const updated = updateRetentionDaysSetting(
      settings,
      -10,
      "2026-05-27T00:10:00.000Z"
    );

    expect(updated.dataRetentionDays).toBe(1);
  });
});
