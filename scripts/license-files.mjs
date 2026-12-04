import { readFile } from "node:fs/promises";
import path from "node:path";

export const LEGAL_FILES = ["LICENSE", "NOTICE", "TRADEMARKS.md", "THIRD_PARTY_NOTICES.txt"];

// Production dependencies (including transitive dependencies) are shipped in
// the extension bundle. Vite's injected preload helpers also ship at runtime;
// the rest of the build/test tools are not part of that distribution.
export const renderThirdPartyNotices = async root => {
  const lock = JSON.parse(await readFile(path.join(root, "package-lock.json"), "utf8"));
  const packages = Object.entries(lock.packages)
    .filter(([location, entry]) => location && (!entry.dev || location === "node_modules/vite"))
    .sort(([left], [right]) => left.localeCompare(right, "en"));
  const sections = await Promise.all(packages.map(async ([location, entry]) => {
    const directory = path.join(root, location);
    const installed = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
    if (installed.version !== entry.version) throw new Error(`Run npm ci: ${location} differs from the lockfile`);
    const isVite = location === "node_modules/vite";
    let license = (await readFile(path.join(directory, isVite ? "LICENSE.md" : "LICENSE"), "utf8")).replaceAll("\r\n", "\n");
    if (isVite) {
      const separator = "# Licenses of bundled dependencies";
      if (!license.includes(separator)) throw new Error("Review the updated Vite runtime license format");
      // Only Vite core helpers enter the extension, not Vite's Node-side bundle.
      license = license.split(separator)[0];
    }
    const scope = isVite ? " (injected preload runtime helpers only)" : "";
    return `${installed.name} ${installed.version}${scope}\nLicense: ${installed.license}\n\n${license.trim()}\n`;
  }));
  return "Third-party software included in the Mind Intake extension\n" +
    "Each component remains under the license reproduced below.\n\n" +
    sections.join("\n----------------------------------------\n\n");
};
