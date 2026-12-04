import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_CONTENT_SCRIPT_ID,
  createAiContentScriptRegistration,
  injectTrackerIntoOpenAiTabs,
  syncRegisteredAiContentScript
} from "../../src/background/aiContentScripts";
import { AI_ORIGIN_PATTERNS } from "../../src/core/settings/aiHostPermissions";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AI content scripts", () => {
  it("creates a persistent registration for the granted origins", () => {
    expect(createAiContentScriptRegistration([...AI_ORIGIN_PATTERNS])).toEqual({
      id: AI_CONTENT_SCRIPT_ID,
      matches: [...AI_ORIGIN_PATTERNS],
      js: ["assets/tracker.js"],
      runAt: "document_idle",
      persistAcrossSessions: true
    });
  });

  it("registers the tracker only when AI tracking and permissions are enabled", async () => {
    const scripting = {
      getRegisteredContentScripts: vi.fn().mockResolvedValue([]),
      unregisterContentScripts: vi.fn().mockResolvedValue(undefined),
      registerContentScripts: vi.fn().mockResolvedValue(undefined),
      executeScript: vi.fn().mockResolvedValue(undefined)
    };
    const tabs = { query: vi.fn().mockResolvedValue([{ id: 42 }]) };
    vi.stubGlobal("chrome", {
      permissions: { contains: vi.fn().mockResolvedValue(true) },
      scripting,
      tabs
    });

    await syncRegisteredAiContentScript(true);

    expect(scripting.registerContentScripts).toHaveBeenCalledWith([
      createAiContentScriptRegistration([...AI_ORIGIN_PATTERNS])
    ]);
    expect(tabs.query).toHaveBeenCalledWith({ url: [...AI_ORIGIN_PATTERNS] });
    expect(scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 42 },
      files: ["assets/tracker.js"]
    });
  });

  it("ignores tabs without an id and navigation races during immediate injection", async () => {
    const executeScript = vi.fn().mockRejectedValue(new Error("tab navigated"));
    vi.stubGlobal("chrome", {
      tabs: { query: vi.fn().mockResolvedValue([{ id: 7 }, {}]) },
      scripting: { executeScript }
    });

    await expect(
      injectTrackerIntoOpenAiTabs(["https://chatgpt.com/*"])
    ).resolves.toBeUndefined();
    expect(executeScript).toHaveBeenCalledTimes(1);
  });

  it("unregisters the tracker after AI host access is revoked", async () => {
    const scripting = {
      getRegisteredContentScripts: vi.fn().mockResolvedValue([{ id: AI_CONTENT_SCRIPT_ID }]),
      unregisterContentScripts: vi.fn().mockResolvedValue(undefined),
      registerContentScripts: vi.fn().mockResolvedValue(undefined),
      executeScript: vi.fn().mockResolvedValue(undefined)
    };
    vi.stubGlobal("chrome", {
      permissions: { contains: vi.fn().mockResolvedValue(false) },
      scripting
    });

    await syncRegisteredAiContentScript(true);

    expect(scripting.unregisterContentScripts).toHaveBeenCalledWith({
      ids: [AI_CONTENT_SCRIPT_ID]
    });
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
  });
});
