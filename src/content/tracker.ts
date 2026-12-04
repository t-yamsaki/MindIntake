import { extractContentFeatures } from "./extractor";
import { isExcludedPage } from "../core/privacy/excludedPages";
import type {
  MindIntakeMessage,
  TrackingStatusResponse
} from "../shared/types";

const isTrackingEnabled = async (): Promise<boolean> => {
  try {
    const response = await chrome.runtime.sendMessage<
      MindIntakeMessage,
      TrackingStatusResponse
    >({
      type: "MI_GET_TRACKING_STATUS",
      payload: { url: window.location.href }
    });

    return response?.enabled === true;
  } catch {
    return false;
  }
};

const sendSnapshot = async (): Promise<void> => {
  const url = window.location.href;
  if (isExcludedPage(url)) return;
  if (!(await isTrackingEnabled())) {
    return;
  }

  if (window.location.href !== url || isExcludedPage(window.location.href)) return;
  const features = extractContentFeatures();
  if (!features) return;
  const message: MindIntakeMessage = {
    type: "MI_CONTENT_SNAPSHOT",
    payload: features
  };

  chrome.runtime.sendMessage(message).catch(() => {
    // The extension context can be unavailable during reloads.
  });
};

const trackerWindow = window as Window & { __mindIntakeTrackerStarted?: boolean };

if (!trackerWindow.__mindIntakeTrackerStarted) {
  trackerWindow.__mindIntakeTrackerStarted = true;
  let navigationSnapshotTimer: number | undefined;
  chrome.runtime.onMessage.addListener((message: MindIntakeMessage) => {
    if (message.type === "MI_REQUEST_CONTENT_SNAPSHOT") {
      void sendSnapshot();
      // SPA routing can finish before the new public tweet DOM is rendered.
      window.clearTimeout(navigationSnapshotTimer);
      navigationSnapshotTimer = window.setTimeout(() => void sendSnapshot(), 1500);
    }
    return false;
  });
  void sendSnapshot();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void sendSnapshot();
    }
  });

  [3000, 10000].forEach((delayMs) => {
    window.setTimeout(() => void sendSnapshot(), delayMs);
  });
}
