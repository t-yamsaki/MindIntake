import { describe, expect, it } from "vitest";
import {
  createStoredPageKey,
  LEGACY_LATEST_SNAPSHOT_STORAGE_KEY,
  TRACKER_STATE_STORAGE_KEY,
  UNCONSENTED_BROWSING_STORAGE_KEYS
} from "../../src/core/privacy/dataMinimization";

describe("stored page keys", () => {
  it("identifies every local browsing key that must be cleared before consent", () => {
    expect(UNCONSENTED_BROWSING_STORAGE_KEYS).toEqual([
      TRACKER_STATE_STORAGE_KEY,
      LEGACY_LATEST_SNAPSHOT_STORAGE_KEY
    ]);
  });

  it("creates a stable opaque key without raw URL data", async () => {
    const rawUrl = "https://www.youtube.com/watch?v=private-video&list=private-list#comment";
    const first = await createStoredPageKey(rawUrl, "youtube");
    const second = await createStoredPageKey(rawUrl, "youtube");

    expect(first).toBe(second);
    expect(first).toMatch(/^mind-intake:\/\/youtube\/[a-f0-9]{64}$/);
    expect(first).not.toContain("private-video");
    expect(first).not.toContain("watch");
  });

  it("ignores URL fragments when creating page identity", async () => {
    const first = await createStoredPageKey("https://x.com/home#first", "x");
    const second = await createStoredPageKey("https://x.com/home#second", "x");

    expect(first).toBe(second);
  });
});
