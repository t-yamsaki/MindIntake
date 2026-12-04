import type { DailySummary, UserSettings } from "../shared/types";
import { hasCurrentPrivacyConsent } from "../core/privacy/consent";

export const DAILY_REPORT_NOTIFICATION_ID_PREFIX = "mind-intake-daily-report";
export const LAST_DAILY_REPORT_NOTIFICATION_DATE_KEY =
  "mindIntake.lastDailyReportNotificationDate";

export const shouldPrepareDailySummary = (settings: UserSettings): boolean =>
  hasCurrentPrivacyConsent(settings);

export type DailyReportNotificationDecisionInput = {
  settings: UserSettings;
  summaryDate: string;
  currentTime: string;
  lastNotifiedDate?: string;
};

export const createDailyReportNotificationId = (dateKey: string): string =>
  `${DAILY_REPORT_NOTIFICATION_ID_PREFIX}:${dateKey}`;

export const createDailyReportPath = (dateKey: string): string =>
  `report.html?date=${encodeURIComponent(dateKey)}`;

export const shouldNotifyDailyReport = ({
  settings,
  summaryDate,
  currentTime,
  lastNotifiedDate
}: DailyReportNotificationDecisionInput): boolean => {
  if ((settings.dailyReportNotificationEnabled ?? true) === false) {
    return false;
  }

  if (lastNotifiedDate === summaryDate) {
    return false;
  }

  return currentTime >= settings.dailyReportTime;
};

export const createDailyReportNotificationOptions = (
  summary: DailySummary,
  iconUrl: string
): chrome.notifications.NotificationCreateOptions => ({
  type: "basic",
  iconUrl,
  title: "Mind Intake Daily Report",
  message: `${summary.date} のレポートができました。今日の情報摂取は ${Math.round(
    summary.totalMindCalorie
  )} kcal です。`,
  priority: 1
});
