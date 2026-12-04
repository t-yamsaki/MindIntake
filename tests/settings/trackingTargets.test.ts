import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import { applyPrivacyConsent } from "../../src/core/privacy/consent";
import {
  isSiteTrackingEnabled,
  updateTrackingTargetSetting
} from "../../src/core/settings/trackingTargets";

describe("trackingTargets", () => {
  it("uses per-site toggles to decide whether active tab tracking should run", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      xTrackingEnabled: false,
      youtubeTrackingEnabled: false,
      newsTrackingEnabled: false,
      aiTrackingEnabled: false
    };

    expect(isSiteTrackingEnabled(settings, "x")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "youtube")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "news")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "ai")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "other")).toBe(false);
  });

  it("allows enabled targets to start future sessions", () => {
    const settings = applyPrivacyConsent(
      createDefaultSettings("2026-05-27T00:00:00.000Z"),
      { x: true, youtube: true, news: true, ai: true },
      "2026-05-27T00:01:00.000Z"
    );

    expect(isSiteTrackingEnabled(settings, "x")).toBe(true);
    expect(isSiteTrackingEnabled(settings, "youtube")).toBe(true);
    expect(isSiteTrackingEnabled(settings, "news")).toBe(true);
    expect(isSiteTrackingEnabled(settings, "ai")).toBe(true);
  });

  it("updates a target flag while preserving the rest of settings", () => {
    const settings = applyPrivacyConsent(
      createDefaultSettings("2026-05-27T00:00:00.000Z"),
      { x: true, youtube: true, news: true, ai: true },
      "2026-05-27T00:01:00.000Z"
    );
    const updated = updateTrackingTargetSetting(
      settings,
      "aiTrackingEnabled",
      false,
      "2026-05-27T00:10:00.000Z"
    );

    expect(updated.aiTrackingEnabled).toBe(false);
    expect(updated.xTrackingEnabled).toBe(true);
    expect(updated.youtubeTrackingEnabled).toBe(true);
    expect(updated.newsTrackingEnabled).toBe(true);
    expect(updated.updatedAt).toBe("2026-05-27T00:10:00.000Z");
    expect(settings.aiTrackingEnabled).toBe(true);
  });

  it("disables every target when global tracking is disabled", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      trackingEnabled: false
    };

    expect(isSiteTrackingEnabled(settings, "x")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "youtube")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "news")).toBe(false);
    expect(isSiteTrackingEnabled(settings, "ai")).toBe(false);
  });
});
