import {
  createInitialTrackerState,
  getCurrentSessionActiveSeconds,
  heartbeatTracking,
  pauseTrackingForIdle,
  recoverTrackingAfterRestart,
  resumeTrackingFromIdle,
  splitTrackingAtLocalDayBoundary,
  startTracking,
  stopTracking,
  type ActiveTimeTrackerState,
  type TrackablePage,
  type TrackerTransition
} from "../core/time/activeTimeTracker";
import { classifyContent } from "../core/classifier/classifyContent";
import { createClassificationRecord } from "../core/classifier/classificationRecords";
import { generateDailySummary } from "../core/reporting/generateDailySummary";
import {
  createStoredPageKey,
  LEGACY_LATEST_SNAPSHOT_STORAGE_KEY,
  TRACKER_STATE_STORAGE_KEY,
  UNCONSENTED_BROWSING_STORAGE_KEYS
} from "../core/privacy/dataMinimization";
import { hasCurrentPrivacyConsent } from "../core/privacy/consent";
import { hasAiHostPermissions } from "../core/settings/aiHostPermissions";
import { isSiteTrackingEnabled } from "../core/settings/trackingTargets";
import { detectSiteType } from "../core/sites/supportedSites";
import { createContentSnapshot } from "../core/storage/contentSnapshots";
import {
  getEnabledUserClassificationRules,
  getOrCreateSettings,
  saveBrowsingSession,
  saveClassificationResult,
  saveContentSnapshot,
  saveSettings
} from "../core/storage/repositories";
import { runRetentionCleanup } from "../core/storage/retentionCleanup";
import type {
  BrowsingSession,
  ContentFeatures,
  DailySummary,
  MindIntakeMessage,
  TrackingStatusResponse,
  UserSettings
} from "../shared/types";
import { getDomainFromUrl } from "../shared/utils";
import {
  createDailyReportNotificationId,
  createDailyReportNotificationOptions,
  createDailyReportPath,
  DAILY_REPORT_NOTIFICATION_ID_PREFIX,
  LAST_DAILY_REPORT_NOTIFICATION_DATE_KEY,
  shouldPrepareDailySummary,
  shouldNotifyDailyReport
} from "./dailyReportNotification";
import { syncRegisteredAiContentScript } from "./aiContentScripts";
import { syncRegisteredNewsContentScripts } from "./newsContentScripts";
import { hasRuntimeHostAccess } from "./trackingHostAccess";
import { isAllowedSnapshotSource } from "./snapshotSource";
import {
  createHighCalorieNotificationOptions,
  createLongSessionNotificationOptions,
  createProactiveNotificationId,
  createProactiveNotificationTargetPath,
  PROACTIVE_NOTIFICATION_COOLDOWNS_KEY,
  PROACTIVE_NOTIFICATION_ID_PREFIX,
  shouldNotifyHighCalorie,
  shouldNotifyLongSession,
  type ProactiveNotificationCooldowns,
  type ProactiveNotificationKind
} from "./proactiveNotification";

const TRACKING_HEARTBEAT_ALARM = "mind-intake-tracking-heartbeat";
const DAILY_SUMMARY_ALARM = "mind-intake-daily-summary";
const RETENTION_CLEANUP_ALARM = "mind-intake-retention-cleanup";

const getTrackingContextForUrl = async (
  url: string
): Promise<{
  settings: UserSettings;
  siteType: Exclude<ContentFeatures["siteType"], "other">;
} | undefined> => {
  const settings = await getOrCreateSettings();
  const siteType = detectSiteType(url, settings.customNewsDomains);

  if (
    siteType === "other" ||
    !isSiteTrackingEnabled(settings, siteType) ||
    !(await hasRuntimeHostAccess(url, siteType, settings))
  ) {
    return undefined;
  }

  return { settings, siteType };
};

const getTrackedContentFeatures = async (
  features: ContentFeatures,
  sender: chrome.runtime.MessageSender
): Promise<{ features: ContentFeatures; settings: UserSettings } | undefined> => {
  if (sender.tab?.id === undefined || sender.frameId !== 0) return undefined;
  const tab = await chrome.tabs.get(sender.tab.id).catch(() => undefined);
  if (!isAllowedSnapshotSource(features.url, sender.url, tab?.url)) return undefined;
  const context = await getTrackingContextForUrl(features.url);

  if (!context) {
    return undefined;
  }

  return {
    features: { ...features, siteType: context.siteType },
    settings: context.settings
  };
};

const persistContentAnalysis = async (
  features: ContentFeatures,
  settings: UserSettings
): Promise<void> => {
  const state = await getTrackerState();
  const sessionId = state.currentSession?.id;

  if (
    !sessionId || features.siteType === "other" ||
    state.currentSession?.url !== await createStoredPageKey(features.url, features.siteType)
  ) {
    return;
  }

  const createdAt = nowIso();
  const customRules = await getEnabledUserClassificationRules();
  const classification = createClassificationRecord(
    classifyContent(features, {
      customRules,
      siteCategoryBiases: settings.siteCategoryBiases ?? []
    }),
    sessionId,
    createdAt
  );

  await Promise.all([
    saveContentSnapshot(createContentSnapshot(features, sessionId, createdAt)),
    saveClassificationResult(classification)
  ]);
};

const nowIso = (): string => new Date().toISOString();
const notificationIconUrl = (): string => chrome.runtime.getURL("icons/icon-128.png");

const toLocalTimeKey = (date: Date): string => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const getProactiveNotificationCooldowns = async (): Promise<ProactiveNotificationCooldowns> => {
  const stored = await chrome.storage.local.get(PROACTIVE_NOTIFICATION_COOLDOWNS_KEY);
  const cooldowns = stored[PROACTIVE_NOTIFICATION_COOLDOWNS_KEY];

  if (cooldowns && typeof cooldowns === "object") {
    return cooldowns as ProactiveNotificationCooldowns;
  }

  return {};
};

const setProactiveNotificationCooldown = async (
  kind: ProactiveNotificationKind,
  notifiedAt: string
): Promise<void> => {
  const cooldowns = await getProactiveNotificationCooldowns();
  await chrome.storage.local.set({
    [PROACTIVE_NOTIFICATION_COOLDOWNS_KEY]: {
      ...cooldowns,
      [kind]: notifiedAt
    }
  });
};

const maybeNotifyDailyReportReady = async (
  settings: UserSettings,
  summary: DailySummary,
  date: Date = new Date()
): Promise<void> => {
  const stored = await chrome.storage.local.get(LAST_DAILY_REPORT_NOTIFICATION_DATE_KEY);
  const lastNotifiedDate = stored[LAST_DAILY_REPORT_NOTIFICATION_DATE_KEY] as string | undefined;

  if (
    !shouldNotifyDailyReport({
      settings,
      summaryDate: summary.date,
      currentTime: toLocalTimeKey(date),
      lastNotifiedDate
    })
  ) {
    return;
  }

  await chrome.notifications.create(
    createDailyReportNotificationId(summary.date),
    createDailyReportNotificationOptions(summary, notificationIconUrl())
  );
  await chrome.storage.local.set({
    [LAST_DAILY_REPORT_NOTIFICATION_DATE_KEY]: summary.date
  });
};

const maybeNotifyHighCalorie = async (
  settings: UserSettings,
  summary: DailySummary,
  date: Date = new Date()
): Promise<void> => {
  const kind: ProactiveNotificationKind = "high-calorie";
  const now = date.toISOString();
  const cooldowns = await getProactiveNotificationCooldowns();

  if (
    !shouldNotifyHighCalorie({
      settings,
      summary,
      nowIso: now,
      lastNotifiedAt: cooldowns[kind]
    })
  ) {
    return;
  }

  await chrome.notifications.create(
    createProactiveNotificationId(kind),
    createHighCalorieNotificationOptions(summary, notificationIconUrl())
  );
  await setProactiveNotificationCooldown(kind, now);
};

const handleDailySummaryAlarm = async (date: Date = new Date()): Promise<void> => {
  const settings = await getOrCreateSettings();

  if (!shouldPrepareDailySummary(settings)) {
    return;
  }

  const summary = await generateDailySummary(date);

  await Promise.all([
    maybeNotifyDailyReportReady(settings, summary, date),
    maybeNotifyHighCalorie(settings, summary, date)
  ]);
};

const getTrackerState = async (): Promise<ActiveTimeTrackerState> => {
  const stored = await chrome.storage.local.get(TRACKER_STATE_STORAGE_KEY);
  const value = stored[TRACKER_STATE_STORAGE_KEY];

  if (value && typeof value === "object" && "isIdle" in value) {
    return value as ActiveTimeTrackerState;
  }

  return createInitialTrackerState();
};

const setTrackerState = async (state: ActiveTimeTrackerState): Promise<void> => {
  await chrome.storage.local.set({ [TRACKER_STATE_STORAGE_KEY]: state });
};

const clearTrackerState = async (): Promise<void> => {
  await chrome.storage.local.remove(TRACKER_STATE_STORAGE_KEY);
};

const clearUnconsentedBrowsingState = async (): Promise<void> => {
  await chrome.storage.local.remove([...UNCONSENTED_BROWSING_STORAGE_KEYS]);
};

const appendCompletedSession = async (session?: BrowsingSession): Promise<void> => {
  if (!session) {
    return;
  }

  await saveBrowsingSession(session);
};

const persistTransition = async (transition: TrackerTransition): Promise<void> => {
  await Promise.all([
    setTrackerState(transition.state),
    appendCompletedSession(transition.completedSession)
  ]);
};

const stopAndClearTracking = async (
  state: ActiveTimeTrackerState,
  timestamp: string
): Promise<void> => {
  const preparedState = await splitTrackerStateForTimestamp(state, timestamp);
  const transition = stopTracking(preparedState, timestamp);

  await appendCompletedSession(transition.completedSession);
  await clearTrackerState();
};

const splitTrackerStateForTimestamp = async (
  state: ActiveTimeTrackerState,
  timestamp: string
): Promise<ActiveTimeTrackerState> => {
  const transition = splitTrackingAtLocalDayBoundary(state, timestamp);

  if (transition.completedSession) {
    await persistTransition(transition);
  }

  return transition.state;
};

const getActiveTab = async (): Promise<chrome.tabs.Tab | undefined> => {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0];
};

const toTrackablePage = async (
  tab: chrome.tabs.Tab,
  settings: UserSettings
): Promise<TrackablePage | undefined> => {
  if (!tab.url) {
    return undefined;
  }

  const siteType = detectSiteType(tab.url, settings.customNewsDomains);

  if (
    siteType === "other" ||
    !isSiteTrackingEnabled(settings, siteType) ||
    !(await hasRuntimeHostAccess(tab.url, siteType, settings))
  ) {
    return undefined;
  }

  return {
    url: await createStoredPageKey(tab.url, siteType),
    domain: getDomainFromUrl(tab.url),
    siteType
  };
};

const syncTrackingWithActiveTab = async (): Promise<void> => {
  const [settings, state, tab] = await Promise.all([
    getOrCreateSettings(),
    getTrackerState(),
    getActiveTab()
  ]);

  if (!hasCurrentPrivacyConsent(settings)) {
    await clearUnconsentedBrowsingState();
    return;
  }

  if (!settings.trackingEnabled) {
    await stopAndClearTracking(state, nowIso());
    return;
  }

  const page = tab ? await toTrackablePage(tab, settings) : undefined;
  const timestamp = nowIso();
  const preparedState = await splitTrackerStateForTimestamp(state, timestamp);

  if (!page) {
    await persistTransition(stopTracking(preparedState, timestamp));
    return;
  }

  await persistTransition(startTracking(preparedState, page, timestamp));
};

const heartbeat = async (): Promise<void> => {
  const [settings, state] = await Promise.all([getOrCreateSettings(), getTrackerState()]);

  if (!hasCurrentPrivacyConsent(settings)) {
    await clearUnconsentedBrowsingState();
    return;
  }

  if (!settings.trackingEnabled) {
    await stopAndClearTracking(state, nowIso());
    return;
  }

  const timestamp = nowIso();
  const preparedState = await splitTrackerStateForTimestamp(state, timestamp);
  const nextState = heartbeatTracking(preparedState, timestamp);
  await setTrackerState(nextState);
  await maybeNotifyLongSession(nextState, new Date(timestamp));
};

const maybeNotifyLongSession = async (
  state: ActiveTimeTrackerState,
  date: Date = new Date()
): Promise<void> => {
  const kind: ProactiveNotificationKind = "long-session";
  const now = date.toISOString();
  const activeSeconds = getCurrentSessionActiveSeconds(state, now);

  if (!state.currentSession || activeSeconds <= 0) {
    return;
  }

  const [settings, cooldowns] = await Promise.all([
    getOrCreateSettings(),
    getProactiveNotificationCooldowns()
  ]);

  if (
    !shouldNotifyLongSession({
      settings,
      activeSeconds,
      nowIso: now,
      lastNotifiedAt: cooldowns[kind]
    })
  ) {
    return;
  }

  await chrome.notifications.create(
    createProactiveNotificationId(kind),
    createLongSessionNotificationOptions(activeSeconds, notificationIconUrl())
  );
  await setProactiveNotificationCooldown(kind, now);
};

const setIdleState = async (isIdle: boolean): Promise<void> => {
  const [settings, state] = await Promise.all([getOrCreateSettings(), getTrackerState()]);

  if (!hasCurrentPrivacyConsent(settings)) {
    await clearUnconsentedBrowsingState();
    return;
  }

  if (!settings.trackingEnabled) {
    await stopAndClearTracking(state, nowIso());
    return;
  }

  const timestamp = nowIso();
  const preparedState = await splitTrackerStateForTimestamp(state, timestamp);
  const nextState = isIdle
    ? pauseTrackingForIdle(preparedState, timestamp)
    : resumeTrackingFromIdle(preparedState, timestamp);

  await setTrackerState(nextState);
};

const recoverTrackingOnBrowserStart = async (): Promise<void> => {
  await chrome.storage.local.remove(LEGACY_LATEST_SNAPSHOT_STORAGE_KEY);
  const [settings, state] = await Promise.all([getOrCreateSettings(), getTrackerState()]);

  if (!hasCurrentPrivacyConsent(settings)) {
    await clearUnconsentedBrowsingState();
    return;
  }

  const recovered = recoverTrackingAfterRestart(state);

  if (!settings.trackingEnabled) {
    await appendCompletedSession(recovered.completedSession);
    await clearTrackerState();
    return;
  }

  await persistTransition(recovered);
  await syncTrackingWithActiveTab();
};

const scheduleBackgroundAlarms = (): void => {
  chrome.alarms.create(DAILY_SUMMARY_ALARM, {
    periodInMinutes: 60
  });
  chrome.alarms.create(TRACKING_HEARTBEAT_ALARM, {
    periodInMinutes: 1
  });
  chrome.alarms.create(RETENTION_CLEANUP_ALARM, {
    periodInMinutes: 60 * 24
  });
};

const reconcileAiHostAccess = async (settings: UserSettings): Promise<UserSettings> => {
  if (!settings.aiTrackingEnabled) {
    return settings;
  }

  const hasAccess = Boolean(settings.aiHostAccessGrantedAt) && await hasAiHostPermissions();

  if (hasAccess) {
    return settings;
  }

  const updatedSettings = {
    ...settings,
    aiTrackingEnabled: false,
    aiHostAccessGrantedAt: undefined,
    updatedAt: nowIso()
  };
  await saveSettings(updatedSettings);
  return updatedSettings;
};

const syncOptionalHostAccess = async (): Promise<void> => {
  const settings = await reconcileAiHostAccess(await getOrCreateSettings());
  await Promise.all([
    syncRegisteredAiContentScript(
      settings.aiTrackingEnabled && Boolean(settings.aiHostAccessGrantedAt)
    ),
    syncRegisteredNewsContentScripts(settings.customNewsDomains),
    syncTrackingWithActiveTab()
  ]);
};

chrome.runtime.onInstalled.addListener((details) => {
  scheduleBackgroundAlarms();
  chrome.idle.setDetectionInterval(60);
  void syncOptionalHostAccess();
  void recoverTrackingOnBrowserStart();

  if (details.reason === "install") {
    void chrome.runtime.openOptionsPage();
  }
});

chrome.runtime.onStartup.addListener(() => {
  scheduleBackgroundAlarms();
  void syncOptionalHostAccess();
  void recoverTrackingOnBrowserStart();
});

chrome.runtime.onMessage.addListener((message: MindIntakeMessage, sender, sendResponse) => {
  if (message.type === "MI_GET_TRACKING_STATUS") {
    void getTrackingContextForUrl(message.payload.url)
      .then((result) => sendResponse({ enabled: Boolean(result) } satisfies TrackingStatusResponse))
      .catch(() => sendResponse({ enabled: false } satisfies TrackingStatusResponse));
    return true;
  }

  if (message.type === "MI_CONTENT_SNAPSHOT") {
    void getTrackedContentFeatures(message.payload, sender).then((result) => {
      if (result) {
        return persistContentAnalysis(result.features, result.settings);
      }

      return undefined;
    });
  }

  if (message.type === "MI_NEWS_DOMAINS_CHANGED") {
    void getOrCreateSettings().then((settings) =>
      Promise.all([
        syncRegisteredNewsContentScripts(settings.customNewsDomains),
        syncTrackingWithActiveTab()
      ])
    );
  }

  if (message.type === "MI_SETTINGS_CHANGED") {
    void Promise.all([syncOptionalHostAccess(), runRetentionCleanup()]);
  }

  return false;
});

chrome.permissions.onAdded.addListener(() => {
  void syncOptionalHostAccess();
});

chrome.permissions.onRemoved.addListener(() => {
  void syncOptionalHostAccess();
});

chrome.tabs.onActivated.addListener(() => {
  void syncTrackingWithActiveTab();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "complete" || changeInfo.url) {
    void syncTrackingWithActiveTab().then(() =>
      chrome.tabs.sendMessage(tabId, { type: "MI_REQUEST_CONTENT_SNAPSHOT" } satisfies MindIntakeMessage)
        .catch(() => undefined)
    );
  }
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    const timestamp = nowIso();
    void Promise.all([getOrCreateSettings(), getTrackerState()]).then(async ([settings, state]) => {
      if (!hasCurrentPrivacyConsent(settings)) {
        await clearUnconsentedBrowsingState();
        return;
      }

      if (!settings.trackingEnabled) {
        await stopAndClearTracking(state, timestamp);
        return;
      }

      const preparedState = await splitTrackerStateForTimestamp(state, timestamp);
      return persistTransition(stopTracking(preparedState, timestamp));
    });
    return;
  }

  void syncTrackingWithActiveTab();
});

chrome.idle.onStateChanged.addListener((newState) => {
  void setIdleState(newState !== "active");
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TRACKING_HEARTBEAT_ALARM) {
    void heartbeat();
  }

  if (alarm.name === DAILY_SUMMARY_ALARM) {
    void handleDailySummaryAlarm();
  }

  if (alarm.name === RETENTION_CLEANUP_ALARM) {
    void runRetentionCleanup();
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId.startsWith(`${DAILY_REPORT_NOTIFICATION_ID_PREFIX}:`)) {
    const dateKey = notificationId.slice(`${DAILY_REPORT_NOTIFICATION_ID_PREFIX}:`.length);
    void Promise.all([
      chrome.tabs.create({ url: chrome.runtime.getURL(createDailyReportPath(dateKey)) }),
      chrome.notifications.clear(notificationId)
    ]);
    return;
  }

  if (notificationId.startsWith(`${PROACTIVE_NOTIFICATION_ID_PREFIX}:`)) {
    const kind = notificationId.slice(
      `${PROACTIVE_NOTIFICATION_ID_PREFIX}:`.length
    ) as ProactiveNotificationKind;

    void Promise.all([
      chrome.tabs.create({ url: chrome.runtime.getURL(createProactiveNotificationTargetPath(kind)) }),
      chrome.notifications.clear(notificationId)
    ]);
  }
});
