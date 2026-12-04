import { describe, expect, it } from "vitest";
import {
  createDailyReportNotificationId,
  createDailyReportPath,
  shouldPrepareDailySummary,
  shouldNotifyDailyReport
} from "../../src/background/dailyReportNotification";
import { applyPrivacyConsent } from "../../src/core/privacy/consent";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";

describe("dailyReportNotification", () => {
  it("prepares summaries for consented users even while tracking is paused", () => {
    const settings = applyPrivacyConsent(
      createDefaultSettings("2026-05-27T00:00:00.000Z"),
      { x: true, youtube: false, news: false, ai: false },
      "2026-05-27T00:01:00.000Z"
    );

    expect(shouldPrepareDailySummary({ ...settings, trackingEnabled: false })).toBe(true);
    expect(shouldPrepareDailySummary(createDefaultSettings("2026-05-27T00:00:00.000Z"))).toBe(
      false
    );
  });

  it("waits until the configured daily report time", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      dailyReportNotificationEnabled: true
    };

    expect(
      shouldNotifyDailyReport({
        settings,
        summaryDate: "2026-05-27",
        currentTime: "20:59"
      })
    ).toBe(false);

    expect(
      shouldNotifyDailyReport({
        settings,
        summaryDate: "2026-05-27",
        currentTime: "21:00"
      })
    ).toBe(true);
  });

  it("does not notify when disabled or already notified for the date", () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      dailyReportNotificationEnabled: false
    };

    expect(
      shouldNotifyDailyReport({
        settings,
        summaryDate: "2026-05-27",
        currentTime: "21:00"
      })
    ).toBe(false);

    expect(
      shouldNotifyDailyReport({
        settings: createDefaultSettings("2026-05-27T00:00:00.000Z"),
        summaryDate: "2026-05-27",
        currentTime: "21:00",
        lastNotifiedDate: "2026-05-27"
      })
    ).toBe(false);
  });

  it("builds stable notification ids and report paths", () => {
    expect(createDailyReportNotificationId("2026-05-27")).toBe(
      "mind-intake-daily-report:2026-05-27"
    );
    expect(createDailyReportPath("2026-05-27")).toBe("report.html?date=2026-05-27");
  });
});
