import type { UserSettings } from "../../shared/types";

export const PRIVACY_CONSENT_VERSION = 1;

export type TrackingConsentSelections = {
  x: boolean;
  youtube: boolean;
  news: boolean;
  ai: boolean;
};

export const EMPTY_TRACKING_CONSENT_SELECTIONS: TrackingConsentSelections = {
  x: false,
  youtube: false,
  news: false,
  ai: false
};

export const hasCurrentPrivacyConsent = (settings: UserSettings): boolean =>
  settings.privacyConsentVersion === PRIVACY_CONSENT_VERSION &&
  typeof settings.privacyConsentAcceptedAt === "string" &&
  settings.privacyConsentAcceptedAt.length > 0;

export const applyPrivacyConsent = (
  settings: UserSettings,
  selections: TrackingConsentSelections,
  acceptedAt: string
): UserSettings => ({
  ...settings,
  privacyConsentVersion: PRIVACY_CONSENT_VERSION,
  privacyConsentAcceptedAt: acceptedAt,
  trackingEnabled: true,
  xTrackingEnabled: selections.x,
  youtubeTrackingEnabled: selections.youtube,
  newsTrackingEnabled: selections.news,
  aiTrackingEnabled: selections.ai,
  aiHostAccessGrantedAt: selections.ai ? acceptedAt : undefined,
  updatedAt: acceptedAt
});

export const normalizeSettingsForPrivacyConsent = (
  settings: UserSettings,
  updatedAt: string
): UserSettings => {
  if (hasCurrentPrivacyConsent(settings)) {
    return settings;
  }

  if (
    settings.privacyConsentVersion === 0 &&
    settings.privacyConsentAcceptedAt === undefined &&
    !settings.trackingEnabled &&
    !settings.xTrackingEnabled &&
    !settings.youtubeTrackingEnabled &&
    !settings.newsTrackingEnabled &&
    !settings.aiTrackingEnabled &&
    !settings.dailyReportNotificationEnabled &&
    !settings.highCalorieNotificationEnabled &&
    !settings.longSessionNotificationEnabled
  ) {
    return settings;
  }

  return {
    ...settings,
    privacyConsentVersion: 0,
    privacyConsentAcceptedAt: undefined,
    trackingEnabled: false,
    xTrackingEnabled: false,
    youtubeTrackingEnabled: false,
    newsTrackingEnabled: false,
    aiTrackingEnabled: false,
    aiHostAccessGrantedAt: undefined,
    dailyReportNotificationEnabled: false,
    highCalorieNotificationEnabled: false,
    longSessionNotificationEnabled: false,
    updatedAt
  };
};

export const withdrawPrivacyConsent = (
  settings: UserSettings,
  updatedAt: string
): UserSettings => normalizeSettingsForPrivacyConsent(
  {
    ...settings,
    privacyConsentVersion: 0,
    privacyConsentAcceptedAt: undefined
  },
  updatedAt
);
