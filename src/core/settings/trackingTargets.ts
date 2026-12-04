import type { SiteType, UserSettings } from "../../shared/types";
import { hasCurrentPrivacyConsent } from "../privacy/consent";

export type TrackingTargetSettingKey =
  | "xTrackingEnabled"
  | "youtubeTrackingEnabled"
  | "aiTrackingEnabled"
  | "newsTrackingEnabled";

export const updateTrackingTargetSetting = (
  settings: UserSettings,
  key: TrackingTargetSettingKey,
  enabled: boolean,
  updatedAt: string
): UserSettings => ({
  ...settings,
  [key]: enabled,
  updatedAt
});

export const isSiteTrackingEnabled = (
  settings: UserSettings,
  siteType: SiteType
): boolean => {
  if (!hasCurrentPrivacyConsent(settings) || !settings.trackingEnabled) {
    return false;
  }

  switch (siteType) {
    case "x":
      return settings.xTrackingEnabled;
    case "youtube":
      return settings.youtubeTrackingEnabled;
    case "news":
      return settings.newsTrackingEnabled;
    case "ai":
      return settings.aiTrackingEnabled;
    case "other":
      return false;
  }
};
