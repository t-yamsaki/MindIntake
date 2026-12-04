import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGAL_FILES } from "../../scripts/license-files.mjs";
import { createDeterministicZip, readZipEntries, validateLicenseFiles } from "../../scripts/release-utils.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const prefix = path.join(os.tmpdir(), "mind-intake-license-");
let output;
beforeEach(async () => {
  output = await mkdtemp(prefix);
  for (const name of LEGAL_FILES) await copyFile(path.join(root, name), path.join(output, name));
});
afterEach(async () => {
  if (output && path.resolve(output).startsWith(prefix)) await rm(output, { recursive: true, force: true });
});

describe("release license notices", () => {
  it("preserves project and third-party licenses in the ZIP", async () => {
    await expect(validateLicenseFiles(root, output)).resolves.toBeUndefined();
    const entries = await Promise.all(LEGAL_FILES.map(async name => ({ name, data: await readFile(path.join(output, name)) })));
    const archive = readZipEntries(createDeterministicZip(entries));
    expect(archive.map(entry => entry.name).sort()).toEqual([...LEGAL_FILES].sort());
    for (const entry of archive) expect(entry.data.equals(await readFile(path.join(root, entry.name)))).toBe(true);
  });

  it("rejects a missing license", async () => {
    await rm(path.join(output, "LICENSE"));
    await expect(validateLicenseFiles(root, output)).rejects.toThrow();
  });

  it("rejects omitted dependency attribution even when the file is present", async () => {
    await writeFile(path.join(output, "THIRD_PARTY_NOTICES.txt"), "Notices omitted");
    await expect(validateLicenseFiles(root, output)).rejects.toThrow("must match the source notice");
  });
});
