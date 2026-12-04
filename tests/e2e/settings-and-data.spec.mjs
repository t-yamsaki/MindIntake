import assert from "node:assert/strict";
import {
  putStoreRecord,
  readStore,
  test,
  waitForText
} from "./extension-fixture.mjs";

test("settings, rules, preview, backup, deletion, and reset", async ({ extension }) => {
  const { openExtensionPage } = extension;
  const options = await openExtensionPage("options.html");
  await options.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await options.getByRole("heading", { level: 2, name: "Tracking targets" }).waitFor();

  // These controlled checkboxes update after async storage writes. Wait for
  // the save result instead of check()/uncheck()'s immediate state assertion.
  assert.equal(await options.getByLabel("All tracking").isChecked(), true);
  await options.getByLabel("All tracking").click();
  await waitForText(options.getByText("計測を停止しました"), /停止/);
  await options.reload();
  assert.equal(await options.getByLabel("All tracking").isChecked(), false);
  await options.getByLabel("All tracking").click();
  await waitForText(options.getByText("計測を再開しました"), /再開/);
  await options.reload();
  assert.equal(await options.getByLabel("All tracking").isChecked(), true);
  const [resumedSettings] = await readStore(options, "settings");
  assert.equal(resumedSettings.trackingEnabled, true);

  await options.getByRole("button", { name: "90 days" }).click();
  await waitForText(options.getByText("Data retention settings saved"), /saved/);
  assert.equal(await options.getByLabel("Daily Report notification").isChecked(), false);
  await options.getByLabel("Daily Report notification").click();
  await waitForText(options.getByText("Notification settings saved"), /saved/);
  assert.equal(await options.getByLabel("Daily Report notification").isChecked(), true);

  const learningSection = options.getByRole("heading", { level: 3, name: "学習" }).locator("..");
  await learningSection.getByLabel("学習 keyword").fill("e2e-learning");
  await learningSection.getByRole("button", { name: "Add" }).click();
  await learningSection.getByText("e2e-learning", { exact: true }).waitFor();

  await options.getByLabel("Preview text").fill("今日は e2e-learning の内容を読む");
  const preview = options.locator(".preview-result");
  await waitForText(preview, /学習/);
  await waitForText(preview, /user_keyword_learning/);

  const ruleDownloadPromise = options.waitForEvent("download");
  await options
    .getByText("Rules export")
    .locator("..")
    .locator("..")
    .getByRole("button", { name: "JSON" })
    .click();
  const ruleDownload = await ruleDownloadPromise;
  assert.match(ruleDownload.suggestedFilename(), /^mind-intake-rules-\d{4}-\d{2}-\d{2}\.json$/);

  const backupDownloadPromise = options.waitForEvent("download");
  await options.getByRole("button", { name: "Download backup" }).click();
  const backupDownload = await backupDownloadPromise;
  const backupPath = await backupDownload.path();
  assert.ok(backupPath, "The settings and rules backup was not downloaded");

  await putStoreRecord(options, "browsing_sessions", {
    id: "e2e-session",
    siteType: "x",
    domain: "x.com",
    pageKey: "mind-intake://x/e2e",
    startedAt: "2026-08-29T00:00:00.000Z",
    endedAt: "2026-08-29T00:01:00.000Z",
    activeSeconds: 60
  });
  assert.equal((await readStore(options, "browsing_sessions")).length, 1);

  await options.getByRole("button", { name: "Delete activity data" }).click();
  await options.getByRole("button", { name: "Confirm delete" }).click();
  await waitForText(options.getByText("Browsing, classification, report, and feedback data deleted"), /deleted/);
  assert.equal((await readStore(options, "browsing_sessions")).length, 0);
  assert.equal((await readStore(options, "classification_rules")).length, 1);

  await learningSection.getByRole("button", { name: "Delete" }).click();
  assert.equal((await readStore(options, "classification_rules")).length, 0);
  await options.locator('input[type="file"]').setInputFiles(backupPath);
  await options.getByRole("heading", { level: 1, name: "Mind Intakeを始める前に" }).waitFor();
  assert.equal((await readStore(options, "classification_rules")).length, 1);
  const [importedSettings] = await readStore(options, "settings");
  assert.equal(importedSettings.privacyConsentVersion, 0);
  assert.equal(importedSettings.trackingEnabled, false);
  assert.equal(importedSettings.dataRetentionDays, 90);

  await options.getByRole("button", { name: "内容に同意して設定を保存" }).click();
  await options.getByRole("button", { name: "Reset all data" }).click();
  await options.getByRole("button", { name: "Confirm delete" }).click();
  await options.getByRole("heading", { level: 1, name: "Mind Intakeを始める前に" }).waitFor();

  assert.equal((await readStore(options, "classification_rules")).length, 0);
  assert.equal((await readStore(options, "browsing_sessions")).length, 0);
  const [resetSettings] = await readStore(options, "settings");
  assert.equal(resetSettings.privacyConsentVersion, 0);
  assert.equal(resetSettings.dataRetentionDays, 30);
  assert.deepEqual(await options.evaluate(() => chrome.storage.local.get(null)), {});
});
