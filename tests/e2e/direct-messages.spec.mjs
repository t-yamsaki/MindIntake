import { test, expect, readStore } from "./extension-fixture.mjs";

const secret = "DM_PRIVATE_SENTINEL 危機 危機 危機 不安 炎上 恐怖 絶望";
const publicText = "TypeScript 入門 解説 チュートリアル 学習 教育 技術を学ぶ公開投稿です。";
const state = worker => worker.evaluate(async () =>
  (await chrome.storage.local.get("mindIntake.trackerState"))["mindIntake.trackerState"] ?? {});
const enableX = async extension => {
  const options = await extension.openExtensionPage("options.html");
  await options.getByLabel("X / Twitter consent", { exact: true }).check();
  await options.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await expect(options.getByLabel("X / Twitter tracking", { exact: true })).toBeChecked();
};
const privatePanel = `<section data-testid="DMDrawer"><article data-testid="tweet"><div data-testid="tweetText">${secret}</div></article></section><div role="dialog"><article data-testid="tweet"><div data-testid="tweetText">${secret}</div></article></div>`;
const html = `<title>${secret}</title><meta name="description" content="${secret}"><main><article data-testid="tweet"><div data-testid="tweetText">${publicText}</div></article></main>${privatePanel}`;
const stableClassifications = async (worker, before) => {
  const start = Date.now();
  await expect.poll(async () => {
    expect(await readStore(worker, "classifications")).toEqual(before);
    return Date.now() - start;
  }, { intervals: [200, 400, 500], timeout: 6000 }).toBeGreaterThanOrEqual(3200);
};

test("public tweets exclude DM panels and SPA DM navigation stops collection then resumes", async ({ extension }) => {
  const { context, serviceWorker: worker } = extension;
  await enableX(extension);
  await context.route("https://x.com/**", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
  const page = await context.newPage();
  await page.goto("https://x.com/home");
  await expect.poll(async () => (await readStore(worker, "classifications")).length).toBeGreaterThan(0);
  const results = await readStore(worker, "classifications");
  expect(results.some(result => result.categories.includes("learning"))).toBe(true);
  expect(JSON.stringify(results)).not.toContain(secret);
  // Match classification against a second public page without any private DOM:
  // the private anxiety keywords must not affect the category scores.
  const first = results[0];
  await page.evaluate(secretText => {
    history.pushState({}, "", "/messages/123?test=1");
    document.querySelector("main").innerHTML = `<div data-testid="messageEntry">${secretText}</div>`;
  }, secret);
  await expect.poll(async () => Boolean((await state(worker)).currentSession)).toBe(false);
  const before = await readStore(worker, "classifications");
  await stableClassifications(worker, before);
  const sessions = await readStore(worker, "browsing_sessions");
  await page.evaluate(async text => {
    history.pushState({}, "", "/home");
    await new Promise(resolve => setTimeout(resolve, 500));
    document.querySelector("main").innerHTML = `<article data-testid="tweet"><div data-testid="tweetText">${text}</div></article>`;
    document.querySelectorAll('[data-testid="DMDrawer"], [role="dialog"]').forEach(node => node.remove());
    document.title = "Public";
    document.querySelector("meta").remove();
  }, publicText);
  await expect.poll(async () => (await state(worker)).currentSession?.siteType).toBe("x");
  await expect.poll(async () => (await readStore(worker, "classifications")).length).toBeGreaterThan(before.length);
  const last = (await readStore(worker, "classifications")).at(-1);
  expect(last.scores).toEqual(first.scores);
  expect(await readStore(worker, "browsing_sessions")).toEqual(sessions);
});

test("DM routes and private-only timeline never produce snapshots", async ({ extension }) => {
  const { context, serviceWorker: worker } = extension;
  await enableX(extension);
  await context.route(/^https:\/\/(x|twitter)\.com\//, route => route.fulfill({
    contentType: "text/html; charset=utf-8", body: `<title>${secret}</title><meta name="description" content="${secret}">${privatePanel}<div data-testid="messageEntry">${secret}</div>`
  }));
  const page = await context.newPage();
  for (const url of ["https://x.com/messages", "https://x.com/messages/123?test=1", "https://twitter.com/i/chat/123", "https://twitter.com/messages/123"]) {
    await page.goto(url);
    await expect.poll(async () => Boolean((await state(worker)).currentSession)).toBe(false);
    await stableClassifications(worker, []);
    expect(await readStore(worker, "content_snapshots")).toEqual([]);
    expect(await readStore(worker, "browsing_sessions")).toEqual([]);
  }
  await page.goto("https://x.com/home");
  await expect.poll(async () => (await state(worker)).currentSession?.siteType).toBe("x");
  const dmTab = await context.newPage();
  await dmTab.goto("https://twitter.com/messages/123");
  await page.bringToFront();
  await expect.poll(async () => (await state(worker)).currentSession?.siteType).toBe("x");
  // A stale/forged content script cannot attach DM text to the active public
  // session by claiming its URL. This runs in a real isolated content world.
  await worker.evaluate(async text => {
    const [tab] = await chrome.tabs.query({ url: "https://twitter.com/messages/123" });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: payload => chrome.runtime.sendMessage({ type: "MI_CONTENT_SNAPSHOT", payload }),
      args: [{ url: "https://x.com/home", domain: "x.com", siteType: "x", title: text, textSnippet: text }]
    });
  }, secret);
  await stableClassifications(worker, []);
  expect(await readStore(worker, "content_snapshots")).toEqual([]);
});
