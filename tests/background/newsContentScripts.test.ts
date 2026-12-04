import { describe, expect, it } from "vitest";
import {
  createNewsContentScriptRegistration,
  CUSTOM_NEWS_CONTENT_SCRIPT_ID,
  enabledNewsOriginPatterns
} from "../../src/background/newsContentScripts";
import type { CustomNewsDomain } from "../../src/shared/types";

const domains: CustomNewsDomain[] = [
  {
    domain: "example-news.com",
    originPattern: "https://example-news.com/*",
    enabled: true,
    addedAt: "2026-05-26T00:00:00.000Z"
  },
  {
    domain: "disabled-news.com",
    originPattern: "https://disabled-news.com/*",
    enabled: false,
    addedAt: "2026-05-26T00:00:00.000Z"
  },
  {
    domain: "example-news.com",
    originPattern: "https://example-news.com/*",
    enabled: true,
    addedAt: "2026-05-26T00:01:00.000Z"
  }
];

describe("newsContentScripts", () => {
  it("keeps only unique enabled news origins", () => {
    expect(enabledNewsOriginPatterns(domains)).toEqual(["https://example-news.com/*"]);
  });

  it("creates the dynamic tracker content script registration", () => {
    expect(createNewsContentScriptRegistration(["https://example-news.com/*"])).toEqual({
      id: CUSTOM_NEWS_CONTENT_SCRIPT_ID,
      matches: ["https://example-news.com/*"],
      js: ["assets/tracker.js"],
      runAt: "document_idle",
      persistAcrossSessions: true
    });
  });
});
