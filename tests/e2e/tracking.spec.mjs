import { readFile } from "node:fs/promises";
import { test, expect, readStore } from "./extension-fixture.mjs";

const videoUrl = "https://www.youtube.com/watch?v=mind-intake-e2e";
const outsideUrl = "https://example.org/mind-intake-e2e";
const trackerKey = "mindIntake.trackerState";
const trackerState = worker => worker.evaluate(async key =>
  (await chrome.storage.local.get(key))[key] ?? {}, trackerKey);
const sessions = worker => readStore(worker, "browsing_sessions");

const enableYoutube = async extension => {
  const options = await extension.openExtensionPage("options.html");
  await options.getByLabel("YouTube consent", { exact: true }).check();
  await options.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await expect(options.getByLabel("YouTube tracking", { exact: true })).toBeChecked();
  return options;
};

const installPages = async context => {
  const html = await readFile(new URL("./pages/youtube.html", import.meta.url), "utf8");
  await context.route(videoUrl, route => route.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
  await context.route(outsideUrl, route => route.fulfill({
    contentType: "text/html", body: "<!doctype html><title>Outside target</title><h1>Outside target</h1>"
  }));
};

const startAndMeasure = async (video, worker) => {
  await video.bringToFront();
  await expect.poll(async () => (await trackerState(worker)).currentSession?.siteType).toBe("youtube");
  // Observe real worker time; do not replace Chrome APIs or seed sessions.
  await expect.poll(() => worker.evaluate(async key => {
    const state = (await chrome.storage.local.get(key))[key];
    if (!state?.currentSession || state.isIdle) return 0;
    return state.currentSession.activeSeconds + Math.floor((Date.now() - Date.parse(state.lastActiveAt)) / 1000);
  }, trackerKey)).toBeGreaterThanOrEqual(3);
};

const expectStopped = async worker => {
  await expect.poll(async () => Boolean((await trackerState(worker)).currentSession)).toBe(false);
  const before = await sessions(worker);
  const startedAt = Date.now();
  // Check stability throughout a bounded observation interval, including delayed content snapshots.
  await expect.poll(async () => {
    expect(Boolean((await trackerState(worker)).currentSession)).toBe(false);
    expect(await sessions(worker)).toEqual(before);
    return Date.now() - startedAt;
  }, { intervals: [200, 400, 500], timeout: 6000 }).toBeGreaterThanOrEqual(2200);
};

test("popup buttons open Dashboard, Daily Report and Options", async ({ extension }) => {
  await enableYoutube(extension);
  const popup = await extension.openExtensionPage("popup.html");
  for (const [button, file] of [["Dashboard", "dashboard.html"], ["Daily Report", "report.html"]]) {
    const nextPage = extension.context.waitForEvent("page");
    await popup.getByRole("button", { name: button, exact: true }).click();
    const page = await nextPage;
    await expect(page).toHaveURL(`chrome-extension://${extension.extensionId}/${file}`);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.getByRole("heading", { name: "取得失敗", exact: true })).toHaveCount(0);
  }
  // Avoid install-time options tabs: verify openOptionsPage creates the intended page.
  for (const page of extension.context.pages()) {
    if (page.url().endsWith("/options.html")) await page.close();
  }
  await popup.bringToFront();
  const optionsPromise = extension.context.waitForEvent("page");
  await popup.getByRole("button", { name: "Options", exact: true }).click();
  const options = await optionsPromise;
  await expect(options).toHaveURL(`chrome-extension://${extension.extensionId}/options.html`);
  await expect(options.getByRole("heading", { name: "Tracking targets", exact: true })).toBeVisible();
});

test("real content script records learning content and consistent daily totals", async ({ extension }, testInfo) => {
  const { context, serviceWorker: worker, openExtensionPage } = extension;
  await enableYoutube(extension);
  await installPages(context);
  // A report opened before browsing must not permanently cache the empty day.
  const report = await openExtensionPage("report.html");
  await expect(report.getByRole("heading", { name: "今日の完了済みセッションがまだありません", exact: true })).toBeVisible();
  const video = await context.newPage();
  await video.goto(videoUrl);
  await expect(video).toHaveTitle("TypeScript 入門 解説 チュートリアル - E2E");
  await startAndMeasure(video, worker);
  await expect.poll(async () => (await readStore(worker, "classifications")).length).toBeGreaterThan(0);

  const outside = await context.newPage();
  await outside.goto(outsideUrl);
  await expectStopped(worker);
  const recorded = await sessions(worker);
  const total = recorded.reduce((sum, session) => sum + session.activeSeconds, 0);
  expect(total).toBeGreaterThanOrEqual(3);
  expect(total).toBeLessThan(30); // Scheduling tolerance, not an exact stopwatch assertion.
  for (const session of recorded) {
    expect(session.domain).toBe("www.youtube.com");
    expect(session.url).toMatch(/^mind-intake:\/\/youtube\/[a-f0-9]{64}$/);
    expect(session.pageTitle).toBe("");
  }
  const classifications = await readStore(worker, "classifications");
  expect(classifications.some(result => result.categories.includes("learning"))).toBe(true);
  expect(classifications.every(result => recorded.some(session => session.id === result.sessionId))).toBe(true);
  const snapshots = await readStore(worker, "content_snapshots");
  expect(snapshots.length).toBeGreaterThan(0);
  expect(JSON.stringify(snapshots)).not.toContain("TypeScript 入門");

  // Reload before opening Popup/Dashboard: another surface must not refresh the
  // stored summary on behalf of the report and hide this regression.
  await report.bringToFront();
  await report.reload();
  const reportTime = report.locator("article").filter({ has: report.locator("span").getByText("閲覧時間", { exact: true }) }).locator("strong");
  await expect(reportTime).toHaveText(`${total}秒`);
  await expect(report.getByText("今日の完了済みセッションがまだありません", { exact: true })).toHaveCount(0);
  await report.screenshot({ path: testInfo.outputPath("report-after-session.png") });

  // Each screen now represents the same settled day.
  const popup = await openExtensionPage("popup.html");
  const popupTime = popup.getByRole("region", { name: "今日の閲覧時間", exact: true })
    .locator("div").filter({ has: popup.getByText("閲覧時間", { exact: true }) }).locator("strong");
  await expect(popupTime).toHaveText(`${total}秒`);
  await expect(popup.getByRole("region", { name: "今日の分類傾向" })).toContainText("学習");
  const calorie = await popup.locator(".calorie").innerText();
  const [summary] = await readStore(worker, "daily_summaries");
  expect(summary.totalActiveSeconds).toBe(total);
  expect(calorie).toBe(`${Math.round(summary.totalMindCalorie)} kcal`);
  for (const [file, timeLabel, calorieLabel] of [
    ["dashboard.html", "今日の閲覧時間", "今日のカロリー"],
    ["report.html", "閲覧時間", "情報摂取カロリー"]
  ]) {
    const page = await openExtensionPage(file);
    const metric = label => page.locator("article").filter({ has: page.locator("span").getByText(label, { exact: true }) }).locator("strong");
    await expect(metric(timeLabel)).toHaveText(`${total}秒`);
    await expect(metric(calorieLabel)).toHaveText(calorie);
    await expect(page.getByText("まだ集計データがありません", { exact: true })).toHaveCount(0);
    await expect(page.getByText("今日の完了済みセッションがまだありません", { exact: true })).toHaveCount(0);
  }
});

test("global and YouTube toggles persist and gate actual collection", async ({ extension }) => {
  const { context, serviceWorker: worker } = extension;
  const options = await enableYoutube(extension);
  await installPages(context);
  const video = await context.newPage();
  await video.goto(videoUrl);
  await startAndMeasure(video, worker);

  for (const [label, setting] of [["All tracking", "trackingEnabled"], ["YouTube tracking", "youtubeTrackingEnabled"]]) {
    await options.bringToFront();
    await options.getByLabel(label, { exact: true }).click();
    await expect(options.getByLabel(label, { exact: true })).not.toBeChecked();
    await options.reload();
    await expect(options.getByLabel(label, { exact: true })).not.toBeChecked();
    expect((await readStore(worker, "settings"))[0][setting]).toBe(false);
    await video.bringToFront();
    await video.reload();
    const classifications = await readStore(worker, "classifications");
    await expectStopped(worker);
    expect(await readStore(worker, "classifications")).toEqual(classifications);

    await options.bringToFront();
    await options.getByLabel(label, { exact: true }).click();
    await expect(options.getByLabel(label, { exact: true })).toBeChecked();
    await options.reload();
    await expect(options.getByLabel(label, { exact: true })).toBeChecked();
    expect((await readStore(worker, "settings"))[0][setting]).toBe(true);
    await startAndMeasure(video, worker);
    await expect.poll(async () => (await readStore(worker, "classifications")).length).toBeGreaterThan(classifications.length);
  }
});
