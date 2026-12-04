import { describe, expect, it, vi } from "vitest";
import { DB_NAME, DB_VERSION, STORE_NAMES, upgradeDatabase } from "../../src/core/storage/db";

type MockStore = {
  indexNames: {
    contains: ReturnType<typeof vi.fn>;
  };
  createIndex: ReturnType<typeof vi.fn>;
};

type MockDatabase = {
  objectStoreNames: {
    contains: ReturnType<typeof vi.fn>;
  };
  createObjectStore: ReturnType<typeof vi.fn>;
};

type MockTransaction = {
  objectStore: ReturnType<typeof vi.fn>;
};

const createMockStore = (): MockStore => ({
  indexNames: {
    contains: vi.fn(() => false)
  },
  createIndex: vi.fn()
});

describe("IndexedDB schema", () => {
  it("uses the expected database identity", () => {
    expect(DB_NAME).toBe("mind-intake");
    expect(DB_VERSION).toBe(2);
  });

  it("creates all MVP stores and indexes", () => {
    const stores = new Map<string, MockStore>();
    const database: MockDatabase = {
      objectStoreNames: {
        contains: vi.fn(() => false)
      },
      createObjectStore: vi.fn((storeName: string) => {
        const store = createMockStore();
        stores.set(storeName, store);
        return store;
      })
    };

    upgradeDatabase(database as unknown as IDBDatabase);

    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.browsingSessions, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.contentSnapshots, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.classifications, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.dailySummaries, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.settings, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.feedback, {
      keyPath: "id"
    });
    expect(database.createObjectStore).toHaveBeenCalledWith(STORE_NAMES.classificationRules, {
      keyPath: "id"
    });

    expect(stores.get(STORE_NAMES.browsingSessions)?.createIndex).toHaveBeenCalledWith(
      "by_startedAt",
      "startedAt",
      undefined
    );
    expect(stores.get(STORE_NAMES.dailySummaries)?.createIndex).toHaveBeenCalledWith(
      "by_date",
      "date",
      { unique: true }
    );
    expect(stores.get(STORE_NAMES.classificationRules)?.createIndex).toHaveBeenCalledWith(
      "by_category",
      "category",
      undefined
    );
    expect(stores.get(STORE_NAMES.classificationRules)?.createIndex).toHaveBeenCalledWith(
      "by_enabled",
      "enabled",
      undefined
    );
  });

  it("reuses existing stores through the upgrade transaction", () => {
    const store = createMockStore();
    const database: MockDatabase & { transaction: ReturnType<typeof vi.fn> } = {
      objectStoreNames: {
        contains: vi.fn(() => true)
      },
      createObjectStore: vi.fn(),
      transaction: vi.fn()
    };
    const transaction: MockTransaction = {
      objectStore: vi.fn(() => store)
    };

    upgradeDatabase(database as unknown as IDBDatabase, transaction as unknown as IDBTransaction);

    expect(database.createObjectStore).not.toHaveBeenCalled();
    expect(database.transaction).not.toHaveBeenCalled();
    expect(transaction.objectStore).toHaveBeenCalledWith(STORE_NAMES.browsingSessions);
    expect(store.createIndex).toHaveBeenCalled();
  });
});
