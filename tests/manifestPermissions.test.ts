import { describe, expect, it } from "vitest";
import manifest from "../public/manifest.json";

describe("release manifest permissions", () => {
  it("does not request tabs or AI hosts at install time", () => {
    expect(manifest.permissions).not.toContain("tabs");
    expect(manifest.host_permissions).toEqual([
      "https://x.com/*",
      "https://twitter.com/*",
      "https://www.youtube.com/*",
      "https://m.youtube.com/*"
    ]);
    expect(manifest.content_scripts.flatMap((entry) => entry.matches)).toEqual(
      manifest.host_permissions
    );
  });

  it("declares HTTPS hosts only as runtime candidates", () => {
    expect(manifest.optional_host_permissions).toEqual(["https://*/*"]);
    expect(JSON.stringify(manifest)).not.toContain("<all_urls>");
  });
});
