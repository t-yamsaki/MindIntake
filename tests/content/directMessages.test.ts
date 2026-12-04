import { afterEach, describe, expect, it, vi } from "vitest";
import { isExcludedPage } from "../../src/core/privacy/excludedPages";
import { extractContentFeatures } from "../../src/content/extractor";
import { detectSiteType } from "../../src/core/sites/supportedSites";
import { isAllowedSnapshotSource } from "../../src/background/snapshotSource";

afterEach(() => vi.unstubAllGlobals());

describe("private message boundaries", () => {
  for (const host of ["x.com", "twitter.com", "www.x.com", "www.twitter.com"]) {
    for (const path of ["/messages", "/messages/", "/messages/123?text=private#chat", "/messages/compose", "/i/chat", "/i/chat/123", "/i/messages/123", "/%6dessages/123"]) {
      const url = `https://${host}${path}`;
      it(`excludes ${url} before any DOM access or time tracking`, () => {
        expect(isExcludedPage(url)).toBe(true);
        expect(detectSiteType(url)).toBe("other");
        vi.stubGlobal("window", { location: { href: url } });
        vi.stubGlobal("document", new Proxy({}, { get() { throw new Error("Private DOM read"); } }));
        expect(extractContentFeatures()).toBeUndefined();
      });
    }
  }

  it.each(["https://x.com/home", "https://twitter.com/user/status/123", "https://x.com/messages-about", "https://x.com.evil.test/messages", "https://www.youtube.com/watch?v=123"])("retains ordinary URL %s", url => {
    expect(isExcludedPage(url)).toBe(false);
  });

  const publicUrl = "https://x.com/home";
  const privateUrl = "https://x.com/messages/123";
  it.each([
    [privateUrl, publicUrl, publicUrl],
    [publicUrl, privateUrl, publicUrl],
    [publicUrl, publicUrl, privateUrl],
    [publicUrl, undefined, publicUrl],
    [publicUrl, publicUrl, undefined],
    [publicUrl, publicUrl, `${publicUrl}?changed=1`],
    ["invalid", publicUrl, publicUrl],
    ["http://x.com/home", "http://x.com/home", "http://x.com/home"]
  ])("rejects excluded, stale or unverified snapshot %s / %s / %s", (payload, sender, current) => {
    expect(isAllowedSnapshotSource(payload!, sender, current)).toBe(false);
  });
  it("accepts matching public sources, ignoring fragment navigation", () => {
    expect(isAllowedSnapshotSource(publicUrl, `${publicUrl}#one`, `${publicUrl}#two`)).toBe(true);
  });
});
