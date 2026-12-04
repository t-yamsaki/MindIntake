import { writeFile } from "node:fs/promises";
import path from "node:path";
import { renderThirdPartyNotices } from "./license-files.mjs";

const root = process.cwd();
await writeFile(path.join(root, "THIRD_PARTY_NOTICES.txt"), await renderThirdPartyNotices(root), "utf8");
console.log("Updated THIRD_PARTY_NOTICES.txt from locked production dependencies.");
