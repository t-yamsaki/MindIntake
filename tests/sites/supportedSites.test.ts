import { describe, expect, it } from "vitest";
import { detectSiteType, toHttpsOriginPattern } from "../../src/core/sites/supportedSites";

describe("supportedSites", () => {
  it("detects built-in tracking targets", () => {
    expect(detectSiteType("https://x.com/home")).toBe("x");
    expect(detectSiteType("https://www.youtube.com/watch?v=abc")).toBe("youtube");
    expect(detectSiteType("https://m.youtube.com/watch?v=abc")).toBe("youtube");
    expect(detectSiteType("https://chatgpt.com/c/abc")).toBe("ai");
    expect(detectSiteType("https://gemini.google.com/app")).toBe("ai");
  });

  it("detects only user-permitted news domains as news", () => {
    expect(detectSiteType("https://example-news.com/article")).toBe("other");
    expect(
      detectSiteType("https://example-news.com/article", [
        {
          domain: "example-news.com",
          originPattern: "https://example-news.com/*",
          enabled: true,
          addedAt: "2026-05-26T00:00:00.000Z"
        }
      ])
    ).toBe("news");
  });

  it("creates concrete optional host permission origins", () => {
    expect(toHttpsOriginPattern("www.example-news.com")).toBe("https://example-news.com/*");
  });
});
