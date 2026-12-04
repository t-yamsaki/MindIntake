import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("content tracker startup", () => {
  it("starts only once when the same document receives an immediate reinjection", async () => {
    const sendMessage = vi.fn().mockResolvedValue({ enabled: false });
    const setTimeout = vi.fn();
    const trackerWindow = {
      location: { href: "https://chatgpt.com/c/123" },
      setTimeout
    };
    const listeners = new Map<string, () => void>();
    const trackerDocument = {
      visibilityState: "hidden",
      addEventListener: vi.fn((event: string, listener: () => void) => {
        listeners.set(event, listener);
      })
    };
    vi.stubGlobal("window", trackerWindow);
    vi.stubGlobal("document", trackerDocument);
    const addMessageListener = vi.fn();
    vi.stubGlobal("chrome", { runtime: { sendMessage, onMessage: { addListener: addMessageListener } } });

    await import("../../src/content/tracker");
    expect(trackerWindow).toHaveProperty("__mindIntakeTrackerStarted", true);
    expect(setTimeout).toHaveBeenCalledTimes(2);

    trackerDocument.visibilityState = "visible";
    listeners.get("visibilitychange")?.();
    expect(sendMessage).toHaveBeenCalledTimes(2);

    vi.resetModules();
    await import("../../src/content/tracker");
    expect(setTimeout).toHaveBeenCalledTimes(2);
    expect(trackerDocument.addEventListener).toHaveBeenCalledTimes(1);
    expect(addMessageListener).toHaveBeenCalledTimes(1);
  });
});
