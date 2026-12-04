import { describe, expect, it } from "vitest";
import {
  assertArchiveMatches,
  createDeterministicZip,
  readZipEntries,
  sha256
} from "../../scripts/release-utils.mjs";

describe("deterministic release ZIP", () => {
  const entries = [
    { name: "manifest.json", data: Buffer.from('{"version":"0.1.0"}') },
    { name: "assets/app.js", data: Buffer.from("console.info('ready');") }
  ];

  it("is byte-identical regardless of input order", () => {
    const first = createDeterministicZip(entries);
    const second = createDeterministicZip([...entries].reverse());

    expect(sha256(first)).toBe(sha256(second));
    expect(first.equals(second)).toBe(true);
  });

  it("round-trips release paths and contents with valid CRC values", () => {
    const archive = createDeterministicZip(entries);

    expect(() => assertArchiveMatches(archive, entries)).not.toThrow();
    expect(readZipEntries(archive).map((entry) => entry.name)).toEqual([
      "assets/app.js",
      "manifest.json"
    ]);
  });
});
