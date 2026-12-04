import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import {
  assertArchiveMatches,
  createDeterministicZip,
  readReleaseEntries,
  sha256,
  validateBuiltRelease
} from "./release-utils.mjs";

try {
  const root = process.cwd();
  const { distDirectory, files, packageJson } = await validateBuiltRelease(root);
  const entries = await readReleaseEntries(distDirectory, files);
  const archive = createDeterministicZip(entries);
  const repeatedArchive = createDeterministicZip(await readReleaseEntries(distDirectory, files));

  if (!archive.equals(repeatedArchive)) {
    throw new Error("release ZIP generation is not deterministic");
  }
  assertArchiveMatches(archive, entries);

  const releaseDirectory = path.join(root, "release");
  const archiveName = "mind-intake-v" + packageJson.version + ".zip";
  const archivePath = path.join(releaseDirectory, archiveName);
  const temporaryPath = archivePath + ".tmp";
  const checksumPath = archivePath + ".sha256";
  const checksum = sha256(archive);

  await mkdir(releaseDirectory, { recursive: true });
  await writeFile(temporaryPath, archive);
  await rm(archivePath, { force: true });
  await rename(temporaryPath, archivePath);
  await writeFile(checksumPath, checksum + "  " + archiveName + "\n", "utf8");

  const writtenArchive = await readFile(archivePath);
  assertArchiveMatches(writtenArchive, entries);
  if (sha256(writtenArchive) !== checksum) {
    throw new Error("release ZIP checksum changed after writing");
  }

  console.log("Created " + archivePath);
  console.log("SHA-256 " + checksum);
} catch (error) {
  console.error("Release packaging failed: " + error.message);
  process.exit(1);
}
