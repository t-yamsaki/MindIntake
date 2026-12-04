import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { LEGAL_FILES, renderThirdPartyNotices } from "./license-files.mjs";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ICON_SIZES = [16, 32, 48, 128];
const REQUIRED_ROOT_FILES = [
  ...LEGAL_FILES,
  "dashboard.html",
  "manifest.json",
  "options.html",
  "popup.html",
  "report.html"
];
const FIXED_ZIP_DATE = 0x0021;
const FIXED_ZIP_TIME = 0;
const UTF8_FLAG = 0x0800;
const ZIP_VERSION = 20;
const compareEntryNames = (left, right) =>
  Buffer.compare(Buffer.from(left.name, "utf8"), Buffer.from(right.name, "utf8"));

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

const crc32 = (buffer) => {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
};

export const readJson = async (filePath) => JSON.parse(await readFile(filePath, "utf8"));

export const listFiles = async (directory, prefix = "") => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relativePath = prefix ? prefix + "/" + entry.name : entry.name;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFiles(absolutePath, relativePath));
    } else if (entry.isFile()) {
      files.push(relativePath.replaceAll(path.sep, "/"));
    }
  }

  return files.sort();
};

const validateIcons = async (directory, manifest, errors) => {
  for (const size of ICON_SIZES) {
    const relativePath = "icons/icon-" + size + ".png";
    if (manifest.icons?.[String(size)] !== relativePath) {
      errors.push("manifest icon " + size + " must reference " + relativePath);
    }

    try {
      const icon = await readFile(path.join(directory, relativePath));
      if (!icon.subarray(0, 8).equals(PNG_SIGNATURE)) {
        errors.push(relativePath + " is not a PNG file");
        continue;
      }
      if (icon.length < 24 || icon.readUInt32BE(16) !== size || icon.readUInt32BE(20) !== size) {
        errors.push(relativePath + " must be exactly " + size + "x" + size + " pixels");
      }
    } catch {
      errors.push(relativePath + " is missing");
    }
  }
};

const executableManifestPaths = (manifest) => [
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  manifest.options_page,
  ...(manifest.content_scripts ?? []).flatMap((entry) => [
    ...(entry.js ?? []),
    ...(entry.css ?? [])
  ])
].filter(Boolean);

const validateManifestCodeReferences = (manifest, errors) => {
  for (const reference of executableManifestPaths(manifest)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(reference)) {
      errors.push("manifest executable reference must be local: " + reference);
    }
  }

  const contentSecurityPolicy = JSON.stringify(manifest.content_security_policy ?? {});
  if (/unsafe-eval|https?:/i.test(contentSecurityPolicy)) {
    errors.push("extension content security policy must not permit remote code or unsafe-eval");
  }
};

const validateBuiltCode = async (directory, files, errors) => {
  const remoteTag = /<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["']((?:https?:)?\/\/[^"']+)/gi;
  const inlineScript = /<script\b(?![^>]*\bsrc\s*=)[^>]*>/i;
  const prohibitedJavaScript = [
    /\bimportScripts\s*\(\s*["']\s*(?:https?:)?\/\//i,
    /\bimport\s*(?:\(\s*)?["']\s*(?:https?:)?\/\//i,
    /\bfrom\s*["']\s*(?:https?:)?\/\//i,
    /\bnew\s+(?:Shared)?Worker\s*\(\s*["']\s*(?:https?:)?\/\//i,
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/
  ];

  for (const relativePath of files) {
    if (relativePath.endsWith(".html")) {
      const html = await readFile(path.join(directory, relativePath), "utf8");
      for (const match of html.matchAll(remoteTag)) {
        errors.push(relativePath + " loads a remote executable resource: " + match[1]);
      }
      if (inlineScript.test(html)) {
        errors.push(relativePath + " contains inline JavaScript");
      }
    }

    if (relativePath.endsWith(".js")) {
      const javaScript = await readFile(path.join(directory, relativePath), "utf8");
      if (prohibitedJavaScript.some((pattern) => pattern.test(javaScript))) {
        errors.push(relativePath + " contains a prohibited remote-code or dynamic-code pattern");
      }
    }
  }
};

const isAllowedReleaseFile = (relativePath) =>
  REQUIRED_ROOT_FILES.includes(relativePath) ||
  /^assets\/[^/]+\.(?:css|js)$/.test(relativePath) ||
  /^icons\/icon-(?:16|32|48|128)\.png$/.test(relativePath);

const validateManifest = (manifest, packageJson, errors) => {
  if (manifest.manifest_version !== 3) {
    errors.push("manifest_version must be 3");
  }
  if (manifest.version !== packageJson.version) {
    errors.push("manifest and package versions must match");
  }
  if (typeof manifest.description !== "string" || manifest.description.length > 132) {
    errors.push("manifest description must be present and no longer than 132 characters");
  }
  if (manifest.description?.includes("\uFFFD")) {
    errors.push("manifest description contains replacement characters");
  }

  const approvedPermissions = ["storage", "alarms", "idle", "scripting", "notifications"];
  const approvedHosts = [
    "https://x.com/*",
    "https://twitter.com/*",
    "https://www.youtube.com/*",
    "https://m.youtube.com/*"
  ];
  if (JSON.stringify(manifest.permissions) !== JSON.stringify(approvedPermissions)) {
    errors.push("permissions differ from the audited v0.1 list");
  }
  if (JSON.stringify(manifest.host_permissions) !== JSON.stringify(approvedHosts)) {
    errors.push("fixed host permissions differ from the approved v0.1 list");
  }
  if (JSON.stringify(manifest.optional_host_permissions) !== JSON.stringify(["https://*/*"])) {
    errors.push("optional host permissions must contain only the HTTPS runtime host candidate");
  }
  if (JSON.stringify(manifest).includes("<all_urls>")) {
    errors.push("manifest must not use <all_urls>");
  }
  if ((manifest.permissions ?? []).includes("tabs")) {
    errors.push("tabs must remain removed");
  }

  const staticMatches = manifest.content_scripts?.flatMap((entry) => entry.matches ?? []);
  if (JSON.stringify(staticMatches) !== JSON.stringify(approvedHosts)) {
    errors.push("static content scripts must match only the fixed host permissions");
  }

  validateManifestCodeReferences(manifest, errors);
};

export const validateSourceRelease = async (rootDirectory) => {
  const packageJson = await readJson(path.join(rootDirectory, "package.json"));
  const publicDirectory = path.join(rootDirectory, "public");
  const manifest = await readJson(path.join(publicDirectory, "manifest.json"));
  const errors = [];

  validateManifest(manifest, packageJson, errors);
  await validateIcons(publicDirectory, manifest, errors);

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  return { manifest, packageJson };
};

export const validateBuiltRelease = async (rootDirectory) => {
  const packageJson = await readJson(path.join(rootDirectory, "package.json"));
  const distDirectory = path.join(rootDirectory, "dist");
  let files;

  try {
    files = await listFiles(distDirectory);
  } catch {
    throw new Error("dist is missing; run npm run build:release first");
  }

  const errors = [];
  try {
    await validateLicenseFiles(rootDirectory, distDirectory);
  } catch (error) {
    errors.push(error.message);
  }
  for (const requiredFile of REQUIRED_ROOT_FILES) {
    if (!files.includes(requiredFile)) {
      errors.push(requiredFile + " is missing from the release root");
    }
  }
  for (const relativePath of files) {
    if (relativePath.endsWith(".map")) {
      errors.push(relativePath + " must not enter the release");
    } else if (!isAllowedReleaseFile(relativePath)) {
      errors.push(relativePath + " is not an approved release file");
    }
  }

  let manifest;
  try {
    manifest = await readJson(path.join(distDirectory, "manifest.json"));
    validateManifest(manifest, packageJson, errors);
    await validateIcons(distDirectory, manifest, errors);
  } catch (error) {
    errors.push("dist/manifest.json is invalid: " + error.message);
  }
  await validateBuiltCode(distDirectory, files, errors);

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  return { distDirectory, files, manifest, packageJson };
};

export const validateLicenseFiles = async (rootDirectory, distDirectory) => {
  const packageJson = await readJson(path.join(rootDirectory, "package.json"));
  if (packageJson.license !== "Apache-2.0") throw new Error("package license must be Apache-2.0");
  for (const name of LEGAL_FILES) {
    const original = await readFile(path.join(rootDirectory, name));
    const built = await readFile(path.join(distDirectory, name));
    if (!original.length || !original.equals(built)) {
      throw new Error(`${name} in the release must match the source notice`);
    }
  }
  const notices = await readFile(path.join(rootDirectory, "THIRD_PARTY_NOTICES.txt"), "utf8");
  if (notices.replaceAll("\r\n", "\n") !== await renderThirdPartyNotices(rootDirectory)) {
    throw new Error("Third-party notices are stale; run npm ci and npm run licenses:update");
  }
};

export const readReleaseEntries = async (directory, files) =>
  Promise.all(files.map(async (name) => ({ name, data: await readFile(path.join(directory, name)) })));

export const createDeterministicZip = (entries) => {
  const sortedEntries = [...entries].sort(compareEntryNames);
  const localRecords = [];
  const centralRecords = [];
  let offset = 0;

  for (const entry of sortedEntries) {
    const name = Buffer.from(entry.name, "utf8");
    const data = Buffer.from(entry.data);
    const checksum = crc32(data);
    if (name.length > 0xffff || data.length > 0xffffffff) {
      throw new Error("ZIP64 entries are not supported: " + entry.name);
    }

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(ZIP_VERSION, 4);
    localHeader.writeUInt16LE(UTF8_FLAG, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(FIXED_ZIP_TIME, 10);
    localHeader.writeUInt16LE(FIXED_ZIP_DATE, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localRecords.push(localHeader, name, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(ZIP_VERSION, 4);
    centralHeader.writeUInt16LE(ZIP_VERSION, 6);
    centralHeader.writeUInt16LE(UTF8_FLAG, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(FIXED_ZIP_TIME, 12);
    centralHeader.writeUInt16LE(FIXED_ZIP_DATE, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralRecords.push(centralHeader, name);

    offset += localHeader.length + name.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralRecords);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(sortedEntries.length, 8);
  endRecord.writeUInt16LE(sortedEntries.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localRecords, centralDirectory, endRecord]);
};

export const readZipEntries = (archive) => {
  if (archive.length < 22 || archive.readUInt32LE(archive.length - 22) !== 0x06054b50) {
    throw new Error("release archive has no valid end-of-central-directory record");
  }

  const endOffset = archive.length - 22;
  const entryCount = archive.readUInt16LE(endOffset + 10);
  let centralOffset = archive.readUInt32LE(endOffset + 16);
  const entries = [];

  for (let index = 0; index < entryCount; index += 1) {
    if (archive.readUInt32LE(centralOffset) !== 0x02014b50) {
      throw new Error("release archive has an invalid central-directory record");
    }
    const method = archive.readUInt16LE(centralOffset + 10);
    const checksum = archive.readUInt32LE(centralOffset + 16);
    const compressedSize = archive.readUInt32LE(centralOffset + 20);
    const uncompressedSize = archive.readUInt32LE(centralOffset + 24);
    const nameLength = archive.readUInt16LE(centralOffset + 28);
    const extraLength = archive.readUInt16LE(centralOffset + 30);
    const commentLength = archive.readUInt16LE(centralOffset + 32);
    const localOffset = archive.readUInt32LE(centralOffset + 42);
    const name = archive.subarray(centralOffset + 46, centralOffset + 46 + nameLength).toString("utf8");

    if (method !== 0 || compressedSize !== uncompressedSize) {
      throw new Error("release archive contains an unsupported compressed entry: " + name);
    }
    if (archive.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error("release archive has an invalid local record: " + name);
    }
    const localNameLength = archive.readUInt16LE(localOffset + 26);
    const localExtraLength = archive.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const data = archive.subarray(dataOffset, dataOffset + uncompressedSize);
    if (crc32(data) !== checksum) {
      throw new Error("release archive CRC check failed: " + name);
    }
    entries.push({ name, data });
    centralOffset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
};

export const assertArchiveMatches = (archive, expectedEntries) => {
  const archivedEntries = readZipEntries(archive);
  const expected = [...expectedEntries].sort(compareEntryNames);
  if (archivedEntries.length !== expected.length) {
    throw new Error("release archive entry count does not match dist");
  }

  for (let index = 0; index < expected.length; index += 1) {
    if (archivedEntries[index].name !== expected[index].name) {
      throw new Error("release archive path mismatch: " + archivedEntries[index].name);
    }
    if (!archivedEntries[index].data.equals(expected[index].data)) {
      throw new Error("release archive content mismatch: " + expected[index].name);
    }
  }
  if (archivedEntries[0]?.name.startsWith("/") || !archivedEntries.some((entry) => entry.name === "manifest.json")) {
    throw new Error("manifest.json must exist at the release ZIP root");
  }
  if (archivedEntries.some((entry) => entry.name.endsWith(".map"))) {
    throw new Error("release archive must not contain source maps");
  }
};

export const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
