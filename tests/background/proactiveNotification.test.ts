import { describe, expect, it } from "vitest";
import {
  createProactiveNotificationId,
  createProactiveNotificationTargetPath,
  isCooldownReady,
  shouldNotifyHighCalorie,
  shouldNotifyLongSession
} from "../../src/background/proactiveNotification";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import type { DailySummary } from "../../src/shared/types";

const summary = (totalMindCalorie: number): DailySummary => ({
  id: "2026-05-27",
  date: "2026-05-27",
  totalActiveSeconds: 3600,
  totalMindCalorie,
  siteBreakdown: {},
  categoryScores: {
    outrage: 0,
    comparison: 0,
    anxiety: 0,
    learning: 0,
    creativity: 0,
    serendipity: 0
  },
  topNegativeDrivers: [],
  topPositiveDrivers: [],
  createdAt: "2026-05-27T12:00:00.000Z",
  updatedAt: "2026-05-27T12:00:00.000Z"
});

describe("proactiveNotification", () => {
  it("applies cooldown windows", () => {
    expect(
      isCooldownReady("2026-05-27T12:00:00.000Z", "2026-05-27T12:59:00.000Z")
    ).toBe(false);
    expect(
      isCooldownReady("2026-05-27T12:00:00.000Z", "2026-05-27T13:00:00.000Z")
    ).toBe(true);
  });

  it("notifies high calorie only above threshold and when enabled", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      highCalorieNotificationEnabled: true
    };

    expect(
      shouldNotifyHighCalorie({
        settings,
        summary: summary(119),
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(false);
    expect(
      shouldNotifyHighCalorie({
        settings,
        summary: summary(120),
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(true);
    expect(
      shouldNotifyHighCalorie({
        settings: { ...settings, highCalorieNotificationEnabled: false },
        summary: summary(200),
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(false);
  });

  it("notifies long sessions only above threshold and when enabled", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      longSessionNotificationEnabled: true
    };

    expect(
      shouldNotifyLongSession({
        settings,
        activeSeconds: 44 * 60,
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(false);
    expect(
      shouldNotifyLongSession({
        settings,
        activeSeconds: 45 * 60,
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(true);
    expect(
      shouldNotifyLongSession({
        settings: { ...settings, longSessionNotificationEnabled: false },
        activeSeconds: 60 * 60,
        nowIso: "2026-05-27T13:00:00.000Z"
      })
    ).toBe(false);
  });

  it("builds stable ids and click targets", () => {
    expect(createProactiveNotificationId("high-calorie")).toBe(
      "mind-intake-proactive:high-calorie"
    );
    expect(createProactiveNotificationTargetPath("high-calorie")).toBe("report.html");
    expect(createProactiveNotificationTargetPath("long-session")).toBe("dashboard.html");
  });
});
