import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import { updateNotificationSetting } from "../../src/core/settings/notificationSettings";

describe("notificationSettings", () => {
  it("keeps notifications disabled before consent", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");

    expect(settings.dailyReportNotificationEnabled).toBe(false);
  });

  it("updates a notification flag while preserving other settings", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");
    const updated = updateNotificationSetting(
      settings,
      "highCalorieNotificationEnabled",
      true,
      "2026-05-27T00:10:00.000Z"
    );

    expect(updated.highCalorieNotificationEnabled).toBe(true);
    expect(updated.dailyReportNotificationEnabled).toBe(false);
    expect(updated.longSessionNotificationEnabled).toBe(false);
    expect(updated.dataRetentionDays).toBe(30);
    expect(updated.xTrackingEnabled).toBe(false);
    expect(updated.updatedAt).toBe("2026-05-27T00:10:00.000Z");
    expect(settings.highCalorieNotificationEnabled).toBe(false);
  });
});
