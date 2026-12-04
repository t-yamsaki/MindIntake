export type SiteType = "x" | "youtube" | "news" | "ai" | "other";

export type IntakeCategory =
  | "outrage"
  | "comparison"
  | "anxiety"
  | "learning"
  | "creativity"
  | "serendipity"
  | "neutral";

export type CategoryScores = {
  outrage: number;
  comparison: number;
  anxiety: number;
  learning: number;
  creativity: number;
  serendipity: number;
};

export type ContentFeatures = {
  url: string;
  domain: string;
  siteType: SiteType;
  title: string;
  textSnippet: string;
  pageType?: string;
};

export type BrowsingSession = {
  id: string;
  url: string;
  domain: string;
  siteType: SiteType;
  pageTitle: string;
  startedAt: string;
  endedAt?: string;
  activeSeconds: number;
  idleSeconds: number;
  createdAt: string;
  updatedAt: string;
};

export type ContentSnapshot = {
  id: string;
  sessionId: string;
  urlHash: string;
  textSnippetHash?: string;
  extractedFeatures: string[];
  pageType?: string;
  createdAt: string;
};

export type ClassificationResult = {
  id: string;
  sessionId: string;
  categories: IntakeCategory[];
  scores: CategoryScores;
  confidence: number;
  reasonCodes: string[];
  classifierVersion: string;
  createdAt: string;
};

export type ClassificationDraft = Omit<
  ClassificationResult,
  "id" | "sessionId" | "classifierVersion" | "createdAt"
>;

export type DailySummary = {
  id: string;
  date: string;
  totalActiveSeconds: number;
  totalMindCalorie: number;
  siteBreakdown: Record<string, number>;
  categoryScores: CategoryScores;
  topNegativeDrivers: string[];
  topPositiveDrivers: string[];
  nextDayPolicy?: NextDayPolicy;
  createdAt: string;
  updatedAt: string;
};

export type NextDayPolicy = {
  summary: string;
  avoid: string[];
  increase: string[];
  suggestedTimeBudget: {
    xMinutes?: number;
    youtubeMinutes?: number;
    newsMinutes?: number;
    aiMinutes?: number;
  };
  serendipityPrompt?: string;
};

export type UserSettings = {
  id: "default";
  privacyConsentVersion: number;
  privacyConsentAcceptedAt?: string;
  trackingEnabled: boolean;
  xTrackingEnabled: boolean;
  youtubeTrackingEnabled: boolean;
  newsTrackingEnabled: boolean;
  aiTrackingEnabled: boolean;
  aiHostAccessGrantedAt?: string;
  customNewsDomains: CustomNewsDomain[];
  dataRetentionDays: number;
  dailyReportNotificationEnabled: boolean;
  highCalorieNotificationEnabled: boolean;
  longSessionNotificationEnabled: boolean;
  scoringSensitivity: "low" | "medium" | "high";
  dailyReportTime: string;
  aiClassificationEnabled: boolean;
  siteCategoryBiases: SiteCategoryBias[];
  updatedAt: string;
};

export type ClassificationFeedback = {
  id: string;
  sessionId: string;
  originalCategories: IntakeCategory[];
  correctedCategories: IntakeCategory[];
  note?: string;
  createdAt: string;
};

export type UserClassificationRule = {
  id: string;
  category: IntakeCategory;
  keyword: string;
  matchType: "contains" | "exact";
  siteType?: Exclude<SiteType, "other">;
  enabled: boolean;
  source: "manual" | "feedback_suggestion";
  sourceFeedbackId?: string;
  createdAt: string;
  updatedAt: string;
};

export type SiteCategoryBias = {
  id: string;
  siteType: Exclude<SiteType, "other">;
  category: keyof CategoryScores;
  scoreDelta: number;
  enabled: boolean;
  updatedAt: string;
};

export type CustomNewsDomain = {
  domain: string;
  originPattern: string;
  enabled: boolean;
  addedAt: string;
};

export type SessionCalorieInput = {
  activeMinutes: number;
  siteWeight: number;
  scores: CategoryScores;
  longSessionPenalty: number;
};

export type ContentSnapshotMessage = {
  type: "MI_CONTENT_SNAPSHOT";
  payload: ContentFeatures;
};

export type NewsDomainsChangedMessage = {
  type: "MI_NEWS_DOMAINS_CHANGED";
};

export type SettingsChangedMessage = {
  type: "MI_SETTINGS_CHANGED";
};

export type TrackingStatusRequestMessage = {
  type: "MI_GET_TRACKING_STATUS";
  payload: { url: string };
};

export type TrackingStatusResponse = {
  enabled: boolean;
};

export type MindIntakeMessage =
  | { type: "MI_REQUEST_CONTENT_SNAPSHOT" }
  | ContentSnapshotMessage
  | NewsDomainsChangedMessage
  | SettingsChangedMessage
  | TrackingStatusRequestMessage;
