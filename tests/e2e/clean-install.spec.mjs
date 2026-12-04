import assert from "node:assert/strict";
import { readStore, test, waitForText } from "./extension-fixture.mjs";

test("clean install, first-run consent, and extension-owned surfaces", async ({ extension }) => {
  const { extensionId, openExtensionPage, serviceWorker } = extension;
  assert.match(serviceWorker.url(), new RegExp(`^chrome-extension://${extensionId}/assets/serviceWorker\\.js$`));

  const options = await openExtensionPage("options.html");
  await waitForText(
    options.getByRole("heading", { level: 1, name: "Mind Intakeを始める前に" }),
    /Mind Intakeを始める前に/
  );

  const manifest = await options.evaluate(() => chrome.runtime.getManifest());
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.background.service_worker, "assets/serviceWorker.js");
  assert.deepEqual(await options.evaluate(() => chrome.storage.local.get(null)), {});

  const [initialSettings] = await readStore(options, "settings");
  assert.equal(initialSettings.privacyConsentVersion, 0);
  assert.equal(initialSettings.trackingEnabled, false);
  assert.equal(initialSettings.xTrackingEnabled, false);
  assert.equal(initialSettings.youtubeTrackingEnabled, false);
  assert.equal(initialSettings.aiTrackingEnabled, false);
  assert.equal(initialSettings.newsTrackingEnabled, false);

  // Keep the pre-consent flow in one foreground tab. On Linux/Xvfb, switching
  // back to an extension tab can leave Chromium's animation frames suspended.
  await options.goto(`chrome-extension://${extensionId}/popup.html`);
  await waitForText(
    options.getByRole("region", { name: "初回設定" }),
    /計測はまだ開始されていません/
  );

  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await options.getByRole("heading", { level: 2, name: "Tracking targets" }).waitFor();
  await options.reload();
  await options.getByRole("heading", { level: 1, name: "Mind Intake" }).waitFor();

  const [acceptedSettings] = await readStore(options, "settings");
  assert.equal(acceptedSettings.privacyConsentVersion, 1);
  assert.ok(acceptedSettings.privacyConsentAcceptedAt);
  assert.equal(acceptedSettings.trackingEnabled, true);
  assert.equal(acceptedSettings.xTrackingEnabled, false);
  assert.equal(acceptedSettings.youtubeTrackingEnabled, false);
  assert.equal(acceptedSettings.aiTrackingEnabled, false);
  assert.equal(acceptedSettings.newsTrackingEnabled, false);

  const popup = await openExtensionPage("popup.html");
  await waitForText(popup.getByText("今日はまだ記録された閲覧セッションがありません。"), /まだ記録/);
  assert.equal(await popup.getByRole("region", { name: "初回設定" }).count(), 0);

  const dashboard = await openExtensionPage("dashboard.html");
  await dashboard.getByRole("heading", { level: 1, name: "Mind Intake" }).waitFor();
  await dashboard.getByRole("heading", { level: 2, name: "まだ集計データがありません" }).waitFor();

  const report = await openExtensionPage("report.html");
  await report.locator("header").getByText("Daily Report", { exact: true }).waitFor();
  await report.getByRole("heading", { level: 2, name: "今日の完了済みセッションがまだありません" }).waitFor();
});
