import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_ORIGIN_PATTERNS,
  aiOriginPatternForUrl,
  hasAiHostPermissionForUrl,
  hasAiHostPermissions,
  removeAiHostPermissions,
  requestAiHostPermissions
} from "../../src/core/settings/aiHostPermissions";

const stubPermissions = (result: boolean) => {
  const permissions = {
    request: vi.fn().mockResolvedValue(result),
    contains: vi.fn().mockResolvedValue(result),
    remove: vi.fn().mockResolvedValue(result)
  };
  vi.stubGlobal("chrome", { permissions });
  return permissions;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AI host permissions", () => {
  it("requests every supported AI origin only after the caller's user action", async () => {
    const permissions = stubPermissions(true);

    await expect(requestAiHostPermissions()).resolves.toBe(true);
    expect(permissions.request).toHaveBeenCalledWith({
      origins: [...AI_ORIGIN_PATTERNS]
    });
  });

  it("returns false when Chrome denies the request", async () => {
    stubPermissions(false);

    await expect(requestAiHostPermissions()).resolves.toBe(false);
  });

  it("checks and removes the same optional origins", async () => {
    const permissions = stubPermissions(true);

    await expect(hasAiHostPermissions()).resolves.toBe(true);
    await expect(removeAiHostPermissions()).resolves.toBe(true);
    expect(permissions.contains).toHaveBeenCalledWith({
      origins: [...AI_ORIGIN_PATTERNS]
    });
    expect(permissions.remove).toHaveBeenCalledWith({
      origins: [...AI_ORIGIN_PATTERNS]
    });
  });

  it("checks only the exact supported origin for a tracked AI URL", async () => {
    const permissions = stubPermissions(true);

    expect(aiOriginPatternForUrl("https://chatgpt.com/c/123")).toBe(
      "https://chatgpt.com/*"
    );
    await expect(
      hasAiHostPermissionForUrl("https://gemini.google.com/app/123")
    ).resolves.toBe(true);
    expect(permissions.contains).toHaveBeenLastCalledWith({
      origins: ["https://gemini.google.com/*"]
    });
    await expect(
      hasAiHostPermissionForUrl("https://example.com/")
    ).resolves.toBe(false);
  });
});
