import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";

describe("defaultSettings", () => {
  it("keeps collection disabled until privacy consent", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");

    expect(settings.privacyConsentVersion).toBe(0);
    expect(settings.privacyConsentAcceptedAt).toBeUndefined();
    expect(settings.trackingEnabled).toBe(false);
    expect(settings.xTrackingEnabled).toBe(false);
    expect(settings.youtubeTrackingEnabled).toBe(false);
    expect(settings.aiTrackingEnabled).toBe(false);
    expect(settings.newsTrackingEnabled).toBe(false);
  });

  it("keeps 30 days as the default data retention period", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");

    expect(settings.dataRetentionDays).toBe(30);
  });

  it("keeps proactive notifications disabled before consent", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");

    expect(settings.dailyReportNotificationEnabled).toBe(false);
    expect(settings.highCalorieNotificationEnabled).toBe(false);
    expect(settings.longSessionNotificationEnabled).toBe(false);
  });

  it("starts with no user site category biases", () => {
    const settings = createDefaultSettings("2026-05-27T00:00:00.000Z");

    expect(settings.siteCategoryBiases).toEqual([]);
  });
});
