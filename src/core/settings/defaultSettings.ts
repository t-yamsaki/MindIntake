import type { UserSettings } from "../../shared/types";

export const createDefaultSettings = (updatedAt: string): UserSettings => ({
  id: "default",
  privacyConsentVersion: 0,
  privacyConsentAcceptedAt: undefined,
  trackingEnabled: false,
  xTrackingEnabled: false,
  youtubeTrackingEnabled: false,
  newsTrackingEnabled: false,
  aiTrackingEnabled: false,
  aiHostAccessGrantedAt: undefined,
  customNewsDomains: [],
  dataRetentionDays: 30,
  dailyReportNotificationEnabled: false,
  highCalorieNotificationEnabled: false,
  longSessionNotificationEnabled: false,
  scoringSensitivity: "medium",
  dailyReportTime: "21:00",
  aiClassificationEnabled: false,
  siteCategoryBiases: [],
  updatedAt
});
