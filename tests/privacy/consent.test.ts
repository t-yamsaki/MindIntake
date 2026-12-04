import { describe, expect, it } from "vitest";
import {
  applyPrivacyConsent,
  hasCurrentPrivacyConsent,
  normalizeSettingsForPrivacyConsent,
  withdrawPrivacyConsent
} from "../../src/core/privacy/consent";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";

describe("privacy consent", () => {
  it("requires an affirmative, current consent record", () => {
    const defaults = createDefaultSettings("2026-08-28T00:00:00.000Z");

    expect(hasCurrentPrivacyConsent(defaults)).toBe(false);

    const accepted = applyPrivacyConsent(
      defaults,
      { x: true, youtube: false, news: true, ai: false },
      "2026-08-28T00:01:00.000Z"
    );

    expect(hasCurrentPrivacyConsent(accepted)).toBe(true);
    expect(accepted.trackingEnabled).toBe(true);
    expect(accepted.xTrackingEnabled).toBe(true);
    expect(accepted.newsTrackingEnabled).toBe(true);
    expect(accepted.youtubeTrackingEnabled).toBe(false);
    expect(accepted.aiTrackingEnabled).toBe(false);
    expect(accepted.aiHostAccessGrantedAt).toBeUndefined();
  });

  it("migrates legacy settings to a no-collection state", () => {
    const legacy = {
      ...createDefaultSettings("2026-08-27T00:00:00.000Z"),
      privacyConsentVersion: undefined,
      trackingEnabled: true,
      xTrackingEnabled: true,
      youtubeTrackingEnabled: true,
      newsTrackingEnabled: true,
      aiTrackingEnabled: true,
      dailyReportNotificationEnabled: true
    } as unknown as ReturnType<typeof createDefaultSettings>;

    const migrated = normalizeSettingsForPrivacyConsent(
      legacy,
      "2026-08-28T00:00:00.000Z"
    );

    expect(hasCurrentPrivacyConsent(migrated)).toBe(false);
    expect(migrated.trackingEnabled).toBe(false);
    expect(migrated.xTrackingEnabled).toBe(false);
    expect(migrated.youtubeTrackingEnabled).toBe(false);
    expect(migrated.newsTrackingEnabled).toBe(false);
    expect(migrated.aiTrackingEnabled).toBe(false);
    expect(migrated.dailyReportNotificationEnabled).toBe(false);
  });

  it("stops every target when consent is withdrawn", () => {
    const accepted = applyPrivacyConsent(
      createDefaultSettings("2026-08-28T00:00:00.000Z"),
      { x: true, youtube: true, news: true, ai: true },
      "2026-08-28T00:01:00.000Z"
    );
    const withdrawn = withdrawPrivacyConsent(accepted, "2026-08-28T00:02:00.000Z");

    expect(hasCurrentPrivacyConsent(withdrawn)).toBe(false);
    expect(withdrawn.trackingEnabled).toBe(false);
    expect(withdrawn.aiTrackingEnabled).toBe(false);
    expect(withdrawn.aiHostAccessGrantedAt).toBeUndefined();
  });
});
