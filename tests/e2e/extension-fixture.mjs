import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, chromium, expect } from "@playwright/test";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const extensionPath = path.join(repositoryRoot, ".e2e-dist");

// Each test owns its browser, profile, storage and synthetic network responses.
export const test = base.extend({
  extension: async ({}, use, testInfo) => {
    const temporaryRoot = path.resolve(os.tmpdir());
    const userDataDir = await mkdtemp(path.join(temporaryRoot, "mind-intake-e2e-"));
    const errors = [];
    let context;
    let fixtureFailed = false;
    try {
      context = await chromium.launchPersistentContext(userDataDir, {
        channel: "chromium",
        headless: testInfo.project.use.headless ?? process.env.MIND_INTAKE_HEADED !== "1",
        viewport: { width: 1280, height: 900 },
        timezoneId: "Asia/Tokyo",
        ...(process.env.MIND_INTAKE_E2E_VIDEO === "1"
          ? { recordVideo: { dir: testInfo.outputPath("video") } } : {}),
        args: [
          `--disable-extensions-except=${extensionPath}`,
          `--load-extension=${extensionPath}`
        ]
      });
      context.setDefaultTimeout(10_000);
      await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
      // No requests from test pages reach real websites, including on unexpected navigation.
      await context.route(/^https?:/, route => route.abort("blockedbyclient"));
      const collectErrors = page => {
        page.on("pageerror", error => errors.push(`page: ${error.message}`));
        page.on("console", message => {
          if (message.type() === "error") errors.push(`page console: ${message.text()}`);
        });
      };
      context.pages().forEach(collectErrors);
      context.on("page", collectErrors);
      let serviceWorker = context.serviceWorkers().find(worker => worker.url().startsWith("chrome-extension://"));
      serviceWorker ??= await context.waitForEvent("serviceworker", {
        predicate: worker => worker.url().startsWith("chrome-extension://")
      });
      serviceWorker.on("console", message => {
        if (message.type() === "error") errors.push(`service worker: ${message.text()}`);
      });
      const extensionId = new URL(serviceWorker.url()).host;
      assert.match(extensionId, /^[a-p]{32}$/);
      // onInstalled opens Options asynchronously. Let that navigation finish before
      // tests create tabs, otherwise Chrome can reuse a new tab during its goto().
      const optionsUrl = `chrome-extension://${extensionId}/options.html`;
      await expect.poll(() => context.pages().some(page => page.url() === optionsUrl)).toBe(true);
      const initialOptions = context.pages().find(page => page.url() === optionsUrl);
      await expect(initialOptions.getByRole("heading", { level: 1, name: "Mind Intakeを始める前に" })).toBeVisible();
      const openExtensionPage = async relativePath => {
        if (relativePath === "options.html" && !initialOptions.isClosed()) {
          await initialOptions.bringToFront();
          if (initialOptions.url() !== optionsUrl) await initialOptions.goto(optionsUrl);
          return initialOptions;
        }
        const page = await context.newPage();
        await page.goto(`chrome-extension://${extensionId}/${relativePath}`);
        return page;
      };
      await use({ context, errors, extensionId, openExtensionPage, serviceWorker });
      expect(errors, "Extension runtime errors").toEqual([]);
    } catch (error) {
      // Setup errors reach finally before Playwright updates testInfo.status.
      fixtureFailed = true;
      throw error;
    } finally {
      if (context) {
        const failed = fixtureFailed || testInfo.status !== testInfo.expectedStatus || errors.length > 0;
        if (failed) {
          await mkdir(testInfo.outputDir, { recursive: true });
          for (const [index, page] of context.pages().entries()) {
            if (page.isClosed()) continue;
            const screenshot = testInfo.outputPath(`failure-${index + 1}.png`);
            await page.screenshot({ path: screenshot, fullPage: true })
              .then(() => testInfo.attach(`page-${index + 1}`, { path: screenshot, contentType: "image/png" }))
              .catch(() => undefined);
          }
          const trace = testInfo.outputPath("trace.zip");
          await context.tracing.stop({ path: trace });
          await testInfo.attach("trace", { path: trace, contentType: "application/zip" });
        } else {
          await context.tracing.stop();
        }
        await context.close();
      }
      // Validate the absolute target before recursive cleanup on Windows.
      const relative = path.relative(temporaryRoot, path.resolve(userDataDir));
      if (!relative.startsWith("mind-intake-e2e-") || relative.includes(path.sep)) {
        throw new Error("Refusing to remove a profile outside the E2E temporary directory");
      }
      await rm(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }
});

export { expect };

export const readStore = (page, storeName) =>
  page.evaluate(
    ({ databaseName, requestedStore }) =>
      new Promise((resolve, reject) => {
        const openRequest = indexedDB.open(databaseName);
        openRequest.onerror = () => reject(openRequest.error);
        openRequest.onsuccess = () => {
          const database = openRequest.result;
          const transaction = database.transaction(requestedStore, "readonly");
          const request = transaction.objectStore(requestedStore).getAll();
          request.onerror = () => reject(request.error);
          request.onsuccess = () => resolve(request.result);
          transaction.oncomplete = () => database.close();
        };
      }),
    { databaseName: "mind-intake", requestedStore: storeName }
  );

export const putStoreRecord = (page, storeName, record) =>
  page.evaluate(
    ({ databaseName, requestedStore, value }) =>
      new Promise((resolve, reject) => {
        const openRequest = indexedDB.open(databaseName);
        openRequest.onerror = () => reject(openRequest.error);
        openRequest.onsuccess = () => {
          const database = openRequest.result;
          const transaction = database.transaction(requestedStore, "readwrite");
          transaction.objectStore(requestedStore).put(value);
          transaction.onerror = () => reject(transaction.error);
          transaction.oncomplete = () => {
            database.close();
            resolve(undefined);
          };
        };
      }),
    { databaseName: "mind-intake", requestedStore: storeName, value: record }
  );

export const waitForText = async (locator, expected) => {
  await expect(locator).toBeVisible();
  await expect(locator).toContainText(expected);
};
