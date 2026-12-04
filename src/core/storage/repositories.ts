import type {
  BrowsingSession,
  ClassificationFeedback,
  ClassificationResult,
  ContentSnapshot,
  DailySummary,
  UserClassificationRule,
  UserSettings
} from "../../shared/types";
import { createDefaultSettings } from "../settings/defaultSettings";
import { normalizeSettingsForPrivacyConsent } from "../privacy/consent";
import { runTransaction, STORE_NAMES, type StoreName } from "./db";

const putRecord = async <T extends { id?: string }>(storeName: StoreName, record: T): Promise<void> => {
  await runTransaction(storeName, "readwrite", (store) => store.put(record));
};

const getRecord = async <T>(storeName: StoreName, id: string): Promise<T | undefined> =>
  runTransaction<T>(storeName, "readonly", (store) => store.get(id));

const getAllRecords = async <T>(storeName: StoreName): Promise<T[]> =>
  (await runTransaction<T[]>(storeName, "readonly", (store) => store.getAll())) ?? [];

const deleteRecord = async (storeName: StoreName, id: string): Promise<void> => {
  await runTransaction(storeName, "readwrite", (store) => store.delete(id));
};

const clearStore = async (storeName: StoreName): Promise<void> => {
  await runTransaction(storeName, "readwrite", (store) => store.clear());
};

export const ACTIVITY_DATA_STORE_NAMES: StoreName[] = [
  STORE_NAMES.browsingSessions,
  STORE_NAMES.contentSnapshots,
  STORE_NAMES.classifications,
  STORE_NAMES.dailySummaries,
  STORE_NAMES.feedback
];

export const ALL_DATA_STORE_NAMES: StoreName[] = Object.values(STORE_NAMES);

const clearActivityStores = async (): Promise<void> => {
  await Promise.all(ACTIVITY_DATA_STORE_NAMES.map((storeName) => clearStore(storeName)));
};

const deleteRecordsBeforeIndex = async (
  storeName: StoreName,
  indexName: string,
  upperBound: string
): Promise<void> => {
  await runTransaction(storeName, "readwrite", (store) => {
    const request = store.index(indexName).openCursor(IDBKeyRange.upperBound(upperBound, true));

    request.onsuccess = () => {
      const cursor = request.result;

      if (!cursor) {
        return;
      }

      cursor.delete();
      cursor.continue();
    };
  });
};

export const saveBrowsingSession = async (session: BrowsingSession): Promise<void> => {
  await putRecord(STORE_NAMES.browsingSessions, session);
};

export const getBrowsingSession = async (id: string): Promise<BrowsingSession | undefined> =>
  getRecord<BrowsingSession>(STORE_NAMES.browsingSessions, id);

export const getBrowsingSessionsByStartedAtRange = async (
  startIso: string,
  endIso: string
): Promise<BrowsingSession[]> =>
  (await runTransaction<BrowsingSession[]>(
    STORE_NAMES.browsingSessions,
    "readonly",
    (store) => store.index("by_startedAt").getAll(IDBKeyRange.bound(startIso, endIso, false, true))
  )) ?? [];

export const deleteBrowsingSessionsBefore = async (startedAtIso: string): Promise<void> => {
  await deleteRecordsBeforeIndex(STORE_NAMES.browsingSessions, "by_startedAt", startedAtIso);
};

export const saveContentSnapshot = async (snapshot: ContentSnapshot): Promise<void> => {
  await putRecord(STORE_NAMES.contentSnapshots, snapshot);
};

export const deleteContentSnapshotsBefore = async (createdAtIso: string): Promise<void> => {
  await deleteRecordsBeforeIndex(STORE_NAMES.contentSnapshots, "by_createdAt", createdAtIso);
};

export const saveClassificationResult = async (
  classification: ClassificationResult
): Promise<void> => {
  await putRecord(STORE_NAMES.classifications, classification);
};

export const getClassificationsByCreatedAtRange = async (
  startIso: string,
  endIso: string
): Promise<ClassificationResult[]> =>
  (await runTransaction<ClassificationResult[]>(
    STORE_NAMES.classifications,
    "readonly",
    (store) => store.index("by_createdAt").getAll(IDBKeyRange.bound(startIso, endIso, false, true))
  )) ?? [];

export const getClassificationResults = async (): Promise<ClassificationResult[]> =>
  getAllRecords<ClassificationResult>(STORE_NAMES.classifications);

export const deleteClassificationsBefore = async (createdAtIso: string): Promise<void> => {
  await deleteRecordsBeforeIndex(STORE_NAMES.classifications, "by_createdAt", createdAtIso);
};

export const getClassificationsBySessionId = async (
  sessionId: string
): Promise<ClassificationResult[]> =>
  (await runTransaction<ClassificationResult[]>(
    STORE_NAMES.classifications,
    "readonly",
    (store) => store.index("by_sessionId").getAll(sessionId)
  )) ?? [];

export const getClassificationsBySessionIds = async (
  sessionIds: string[]
): Promise<ClassificationResult[]> => {
  const uniqueSessionIds = [...new Set(sessionIds)];
  const classificationGroups = await Promise.all(
    uniqueSessionIds.map((sessionId) => getClassificationsBySessionId(sessionId))
  );

  return classificationGroups.flat();
};

export const saveDailySummary = async (summary: DailySummary): Promise<void> => {
  await putRecord(STORE_NAMES.dailySummaries, summary);
};

export const getDailySummary = async (date: string): Promise<DailySummary | undefined> =>
  getRecord<DailySummary>(STORE_NAMES.dailySummaries, date);

export const deleteDailySummariesBefore = async (dateKey: string): Promise<void> => {
  await deleteRecordsBeforeIndex(STORE_NAMES.dailySummaries, "by_date", dateKey);
};

export const saveSettings = async (settings: UserSettings): Promise<void> => {
  await putRecord(STORE_NAMES.settings, settings);
};

export const getSettings = async (): Promise<UserSettings | undefined> =>
  getRecord<UserSettings>(STORE_NAMES.settings, "default");

export const getOrCreateSettings = async (): Promise<UserSettings> => {
  const existing = await getSettings();

  if (existing) {
    const normalized = normalizeSettingsForPrivacyConsent(existing, new Date().toISOString());

    if (normalized !== existing) {
      await clearActivityStores();
      await saveSettings(normalized);
    }

    return normalized;
  }

  const settings = createDefaultSettings(new Date().toISOString());
  await saveSettings(settings);
  return settings;
};

export const saveClassificationFeedback = async (
  feedback: ClassificationFeedback
): Promise<void> => {
  await putRecord(STORE_NAMES.feedback, feedback);
};

export const getClassificationFeedback = async (): Promise<ClassificationFeedback[]> =>
  getAllRecords<ClassificationFeedback>(STORE_NAMES.feedback);

export const getClassificationFeedbackBySessionId = async (
  sessionId: string
): Promise<ClassificationFeedback[]> =>
  (await runTransaction<ClassificationFeedback[]>(
    STORE_NAMES.feedback,
    "readonly",
    (store) => store.index("by_sessionId").getAll(sessionId)
  )) ?? [];

export const getClassificationFeedbackBySessionIds = async (
  sessionIds: string[]
): Promise<ClassificationFeedback[]> => {
  const uniqueSessionIds = [...new Set(sessionIds)];
  const feedbackGroups = await Promise.all(
    uniqueSessionIds.map((sessionId) => getClassificationFeedbackBySessionId(sessionId))
  );

  return feedbackGroups.flat();
};

export const deleteClassificationFeedbackBefore = async (createdAtIso: string): Promise<void> => {
  await deleteRecordsBeforeIndex(STORE_NAMES.feedback, "by_createdAt", createdAtIso);
};

export const saveUserClassificationRule = async (
  rule: UserClassificationRule
): Promise<void> => {
  await putRecord(STORE_NAMES.classificationRules, rule);
};

export const getUserClassificationRules = async (): Promise<UserClassificationRule[]> =>
  getAllRecords<UserClassificationRule>(STORE_NAMES.classificationRules);

export const getEnabledUserClassificationRules = async (): Promise<UserClassificationRule[]> =>
  (await getUserClassificationRules()).filter((rule) => rule.enabled);

export const deleteUserClassificationRule = async (ruleId: string): Promise<void> => {
  await deleteRecord(STORE_NAMES.classificationRules, ruleId);
};

export const replaceUserClassificationRules = async (
  rules: UserClassificationRule[]
): Promise<void> => {
  await clearStore(STORE_NAMES.classificationRules);
  await Promise.all(rules.map((rule) => saveUserClassificationRule(rule)));
};

export const clearActivityData = async (): Promise<void> => {
  await clearActivityStores();
};

export const clearAllMindIntakeData = async (): Promise<void> => {
  await Promise.all(ALL_DATA_STORE_NAMES.map((storeName) => clearStore(storeName)));
};
