import { afterEach, describe, expect, it, vi } from "vitest";
import { hasRuntimeHostAccess } from "../../src/background/trackingHostAccess";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("tracking host access", () => {
  it("requires both an explicit AI opt-in record and the exact Chrome permission", async () => {
    const contains = vi.fn().mockResolvedValue(false);
    vi.stubGlobal("chrome", { permissions: { contains } });
    const defaults = createDefaultSettings("2026-08-28T00:00:00.000Z");

    await expect(
      hasRuntimeHostAccess("https://chatgpt.com/c/123", "ai", defaults)
    ).resolves.toBe(false);
    expect(contains).not.toHaveBeenCalled();

    await expect(
      hasRuntimeHostAccess("https://chatgpt.com/c/123", "ai", {
        ...defaults,
        aiHostAccessGrantedAt: "2026-08-28T00:01:00.000Z"
      })
    ).resolves.toBe(false);
    expect(contains).toHaveBeenCalledWith({
      origins: ["https://chatgpt.com/*"]
    });
  });

  it("checks the registered news site's exact HTTPS origin", async () => {
    const contains = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("chrome", { permissions: { contains } });
    const settings = {
      ...createDefaultSettings("2026-08-28T00:00:00.000Z"),
      customNewsDomains: [
        {
          domain: "example-news.com",
          originPattern: "https://example-news.com/*",
          enabled: true,
          addedAt: "2026-08-28T00:00:00.000Z"
        }
      ]
    };

    await expect(
      hasRuntimeHostAccess("https://example-news.com/story", "news", settings)
    ).resolves.toBe(true);
    expect(contains).toHaveBeenCalledWith({
      origins: ["https://example-news.com/*"]
    });
    await expect(
      hasRuntimeHostAccess("https://unregistered.example/story", "news", settings)
    ).resolves.toBe(false);
  });

  it("keeps fixed X and YouTube hosts available without tabs permission", async () => {
    const settings = createDefaultSettings("2026-08-28T00:00:00.000Z");

    await expect(
      hasRuntimeHostAccess("https://x.com/home", "x", settings)
    ).resolves.toBe(true);
    await expect(
      hasRuntimeHostAccess("https://www.youtube.com/watch?v=123", "youtube", settings)
    ).resolves.toBe(true);
  });
});
