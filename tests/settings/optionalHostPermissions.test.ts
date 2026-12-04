import { afterEach, describe, expect, it, vi } from "vitest";
import { removeAllOptionalHostPermissions } from "../../src/core/settings/optionalHostPermissions";

const REQUIRED_ORIGINS = [
  "https://x.com/*",
  "https://twitter.com/*",
  "https://www.youtube.com/*",
  "https://m.youtube.com/*"
];

const stubChrome = (origins: string[], removeResult = true) => {
  const permissions = {
    getAll: vi.fn().mockResolvedValue({ origins }),
    remove: vi.fn().mockResolvedValue(removeResult)
  };
  const runtime = {
    getManifest: vi.fn().mockReturnValue({ host_permissions: REQUIRED_ORIGINS })
  };
  vi.stubGlobal("chrome", { permissions, runtime });
  return permissions;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("optional host permissions", () => {
  it("removes every granted origin that is not required by the manifest", async () => {
    const permissions = stubChrome([
      ...REQUIRED_ORIGINS,
      "https://chatgpt.com/*",
      "https://old-news.example/*"
    ]);

    await removeAllOptionalHostPermissions();

    expect(permissions.remove).toHaveBeenCalledWith({
      origins: ["https://chatgpt.com/*", "https://old-news.example/*"]
    });
  });

  it("does not call remove when only required origins are granted", async () => {
    const permissions = stubChrome(REQUIRED_ORIGINS);

    await removeAllOptionalHostPermissions();

    expect(permissions.remove).not.toHaveBeenCalled();
  });

  it("fails instead of reporting a reset when Chrome does not remove the origins", async () => {
    stubChrome(["https://old-news.example/*"], false);

    await expect(removeAllOptionalHostPermissions()).rejects.toThrow(
      "Optional site permissions could not be removed"
    );
  });
});
