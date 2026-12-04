import { describe, expect, it } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import { createCustomNewsDomain, upsertCustomNewsDomain } from "../../src/core/settings/newsDomains";

describe("newsDomains", () => {
  it("normalizes user input into a concrete optional host permission origin", () => {
    const entry = createCustomNewsDomain("https://www.example-news.com/articles", "2026-05-26T00:00:00.000Z");

    expect(entry.domain).toBe("example-news.com");
    expect(entry.originPattern).toBe("https://example-news.com/*");
    expect(entry.enabled).toBe(true);
  });

  it("upserts custom news domains", () => {
    const settings = createDefaultSettings("2026-05-26T00:00:00.000Z");
    const first = createCustomNewsDomain("example-news.com", "2026-05-26T00:01:00.000Z");
    const updated = createCustomNewsDomain("www.example-news.com", "2026-05-26T00:02:00.000Z");

    const withFirst = upsertCustomNewsDomain(settings, first);
    const withUpdated = upsertCustomNewsDomain(withFirst, updated);

    expect(withUpdated.customNewsDomains).toHaveLength(1);
    expect(withUpdated.customNewsDomains[0].addedAt).toBe("2026-05-26T00:02:00.000Z");
  });

  it("rejects invalid domains", () => {
    expect(() => createCustomNewsDomain("localhost", "2026-05-26T00:00:00.000Z")).toThrow(
      "有効なドメインを入力してください"
    );
  });
});
