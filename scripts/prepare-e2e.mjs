import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// OS idle depends on real mouse/keyboard activity outside Playwright. Isolate
// only that signal in the disposable E2E build, never in dist or shipped code.
const workerPath = fileURLToPath(new URL("../.e2e-dist/assets/serviceWorker.js", import.meta.url));
const source = await readFile(workerPath, "utf8");
await writeFile(workerPath,
  "// E2E ONLY: suppress OS idle events; real idle is a release manual check.\n" +
  "chrome.idle.onStateChanged.addListener = () => {};\n" + source,
  "utf8");
