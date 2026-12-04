import type {
  BrowsingSession,
  ClassificationFeedback,
  ClassificationResult,
  ContentSnapshot,
  DailySummary,
  UserClassificationRule,
  UserSettings
} from "../../shared/types";

export const DB_NAME = "mind-intake";
export const DB_VERSION = 2;

export const STORE_NAMES = {
  browsingSessions: "browsing_sessions",
  contentSnapshots: "content_snapshots",
  classifications: "classifications",
  dailySummaries: "daily_summaries",
  settings: "settings",
  feedback: "feedback",
  classificationRules: "classification_rules"
} as const;

export type StoreName = (typeof STORE_NAMES)[keyof typeof STORE_NAMES];

export type MindIntakeStoreMap = {
  [STORE_NAMES.browsingSessions]: BrowsingSession;
  [STORE_NAMES.contentSnapshots]: ContentSnapshot;
  [STORE_NAMES.classifications]: ClassificationResult;
  [STORE_NAMES.dailySummaries]: DailySummary;
  [STORE_NAMES.settings]: UserSettings;
  [STORE_NAMES.feedback]: ClassificationFeedback;
  [STORE_NAMES.classificationRules]: UserClassificationRule;
};

const createStore = (
  database: IDBDatabase,
  transaction: IDBTransaction | null,
  storeName: StoreName,
  options: IDBObjectStoreParameters = { keyPath: "id" }
): IDBObjectStore => {
  if (database.objectStoreNames.contains(storeName)) {
    if (!transaction) {
      throw new Error("Upgrade transaction is required to reuse an existing store");
    }

    return transaction.objectStore(storeName);
  }

  return database.createObjectStore(storeName, options);
};

const ensureIndex = (
  store: IDBObjectStore,
  indexName: string,
  keyPath: string | string[],
  options?: IDBIndexParameters
): void => {
  if (!store.indexNames.contains(indexName)) {
    store.createIndex(indexName, keyPath, options);
  }
};

export const upgradeDatabase = (
  database: IDBDatabase,
  transaction: IDBTransaction | null = null
): void => {
  const browsingSessions = createStore(database, transaction, STORE_NAMES.browsingSessions);
  ensureIndex(browsingSessions, "by_startedAt", "startedAt");
  ensureIndex(browsingSessions, "by_domain", "domain");
  ensureIndex(browsingSessions, "by_siteType", "siteType");

  const contentSnapshots = createStore(database, transaction, STORE_NAMES.contentSnapshots);
  ensureIndex(contentSnapshots, "by_sessionId", "sessionId");
  ensureIndex(contentSnapshots, "by_createdAt", "createdAt");

  const classifications = createStore(database, transaction, STORE_NAMES.classifications);
  ensureIndex(classifications, "by_sessionId", "sessionId");
  ensureIndex(classifications, "by_createdAt", "createdAt");

  const dailySummaries = createStore(database, transaction, STORE_NAMES.dailySummaries);
  ensureIndex(dailySummaries, "by_date", "date", { unique: true });

  createStore(database, transaction, STORE_NAMES.settings);

  const feedback = createStore(database, transaction, STORE_NAMES.feedback);
  ensureIndex(feedback, "by_sessionId", "sessionId");
  ensureIndex(feedback, "by_createdAt", "createdAt");

  const classificationRules = createStore(database, transaction, STORE_NAMES.classificationRules);
  ensureIndex(classificationRules, "by_category", "category");
  ensureIndex(classificationRules, "by_enabled", "enabled");
  ensureIndex(classificationRules, "by_source", "source");
};

export const openMindIntakeDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      upgradeDatabase(request.result, request.transaction);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });

export const runTransaction = async <T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> => {
  const database = await openMindIntakeDb();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const request = operation(store);
    let result: T | undefined;

    if (request) {
      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => {
        reject(request.error);
      };
    }

    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
};
