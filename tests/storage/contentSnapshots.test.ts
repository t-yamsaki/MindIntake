import { describe, expect, it } from "vitest";
import { createContentSnapshot, hashText } from "../../src/core/storage/contentSnapshots";

describe("contentSnapshots", () => {
  it("hashes text deterministically", () => {
    expect(hashText("https://example.com/a")).toBe(hashText("https://example.com/a"));
    expect(hashText("https://example.com/a")).not.toBe(hashText("https://example.com/b"));
  });

  it("creates a privacy-preserving snapshot record", () => {
    const snapshot = createContentSnapshot(
      {
        url: "https://x.com/home",
        domain: "x.com",
        siteType: "x",
        title: "炎上ではなく学習メモ",
        textSnippet: "長い本文は保存せずハッシュだけ残します",
        pageType: "article"
      },
      "session-1",
      "2026-05-26T00:00:00.000Z"
    );

    expect(snapshot.sessionId).toBe("session-1");
    expect(snapshot.urlHash).toBe(hashText("https://x.com/home"));
    expect(snapshot.textSnippetHash).toBe(hashText("長い本文は保存せずハッシュだけ残します"));
    expect(snapshot).not.toHaveProperty("title");
    expect(snapshot).not.toHaveProperty("textSnippet");
    expect(snapshot.extractedFeatures).toContain("domain:x.com");
    expect(snapshot.extractedFeatures).toContain("siteType:x");
    expect(snapshot.extractedFeatures).toContain("pageType:article");
    expect(snapshot.extractedFeatures).toContain(`titleHash:${hashText("炎上ではなく学習メモ")}`);
  });
});
