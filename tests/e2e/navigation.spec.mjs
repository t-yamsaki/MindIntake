import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test, expect, readStore, putStoreRecord } from "./extension-fixture.mjs";

const pages = [
  { file: "dashboard.html", label: "Dashboard", ready: "まだ集計データがありません" },
  { file: "report.html", label: "Daily Report", ready: "今日の完了済みセッションがまだありません" },
  { file: "options.html", label: "Options", ready: "Tracking targets" }
];
const nav = page => page.getByRole("navigation", { name: "画面ナビゲーション" });
const expectNavigation = async (page, label) => {
  await expect(nav(page).getByRole("link")).toHaveText(pages.map(item => item.label));
  await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);
  await expect(nav(page).getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
};
const acceptConsent = async extension => {
  const page = await extension.openExtensionPage("options.html");
  await expect(nav(page)).toHaveCount(0);
  await page.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await expect(page.getByRole("heading", { name: "Tracking targets", exact: true })).toBeVisible();
  await expectNavigation(page, "Options");
  return page;
};
const evidence = async (page, name) => {
  const directory = process.env.MIND_INTAKE_NAV_EVIDENCE_DIR;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: path.join(directory, `${name}.png`) });
};

test("shared navigation covers all six directions in the same tab, including empty states", async ({ extension }) => {
  const page = await acceptConsent(extension);
  const { context, extensionId } = extension;
  const tabCount = context.pages().length;
  for (const source of pages) {
    for (const target of pages.filter(item => item !== source)) {
      await page.goto(`chrome-extension://${extensionId}/${source.file}`);
      await expect(page.getByRole("heading", { name: source.ready, exact: true })).toBeVisible();
      await expectNavigation(page, source.label);
      await nav(page).getByRole("link", { name: target.label, exact: true }).click();
      await expect(page).toHaveURL(`chrome-extension://${extensionId}/${target.file}`);
      await expect(page.getByRole("heading", { name: target.ready, exact: true })).toBeVisible();
      await expectNavigation(page, target.label);
      expect(context.pages()).toHaveLength(tabCount);
    }
  }
  // Each destination is also usable at a narrow width without clipping links.
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const target of pages) {
      await page.goto(`chrome-extension://${extensionId}/${target.file}`);
      await expect(page.getByRole("heading", { name: target.ready, exact: true })).toBeVisible();
      await expectNavigation(page, target.label);
      for (const link of await nav(page).getByRole("link").all()) {
        await expect(link).toBeVisible();
        const box = await link.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      await evidence(page, `${target.file.replace(".html", "")}-${width}`);
    }
  }
});

test("keyboard navigation preserves settings and stored activity", async ({ extension }) => {
  const page = await acceptConsent(extension);
  const { context, extensionId, serviceWorker: worker } = extension;
  await page.getByRole("button", { name: "90 days", exact: true }).click();
  await expect(page.getByText("Data retention settings saved", { exact: true })).toBeVisible();
  const timestamp = new Date().toISOString();
  await putStoreRecord(worker, "browsing_sessions", {
    id: "navigation-session", url: "mind-intake://youtube/navigation-fixture",
    domain: "www.youtube.com", siteType: "youtube", pageTitle: "",
    startedAt: timestamp, endedAt: timestamp, activeSeconds: 30, idleSeconds: 0,
    createdAt: timestamp, updatedAt: timestamp
  });
  const settings = await readStore(worker, "settings");
  const sessions = await readStore(worker, "browsing_sessions");
  const tabCount = context.pages().length;
  await page.reload();
  await expectNavigation(page, "Options");
  await nav(page).getByRole("link", { name: "Dashboard", exact: true }).focus();
  await expect(nav(page).getByRole("link", { name: "Dashboard", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  const reportLink = nav(page).getByRole("link", { name: "Daily Report", exact: true });
  await expect(reportLink).toBeFocused();
  await expect(reportLink).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`chrome-extension://${extensionId}/report.html`);
  await expectNavigation(page, "Daily Report");
  await expect(page.getByRole("heading", { name: "取得失敗", exact: true })).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(nav(page).getByRole("link", { name: "Dashboard", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`chrome-extension://${extensionId}/dashboard.html`);
  await expectNavigation(page, "Dashboard");
  await nav(page).getByRole("link", { name: "Options", exact: true }).click();
  await expect(page).toHaveURL(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByRole("button", { name: "90 days", exact: true })).toHaveClass("selected");
  expect(await readStore(worker, "settings")).toEqual(settings);
  expect(await readStore(worker, "browsing_sessions")).toEqual(sessions);
  expect(context.pages()).toHaveLength(tabCount);
});
