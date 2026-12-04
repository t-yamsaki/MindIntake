import type { UserSettings } from "../../shared/types";

export type NotificationSettingKey =
  | "dailyReportNotificationEnabled"
  | "highCalorieNotificationEnabled"
  | "longSessionNotificationEnabled";

export const updateDailyReportNotificationSetting = (
  settings: UserSettings,
  dailyReportNotificationEnabled: boolean,
  updatedAt: string
): UserSettings => ({
  ...settings,
  dailyReportNotificationEnabled,
  updatedAt
});

export const updateNotificationSetting = (
  settings: UserSettings,
  key: NotificationSettingKey,
  enabled: boolean,
  updatedAt: string
): UserSettings => ({
  ...settings,
  [key]: enabled,
  updatedAt
});
