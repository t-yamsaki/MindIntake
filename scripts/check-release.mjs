import process from "node:process";
import { validateBuiltRelease, validateSourceRelease } from "./release-utils.mjs";

try {
  const { manifest } = await validateSourceRelease(process.cwd());
  const { files } = await validateBuiltRelease(process.cwd());
  console.log(
    "Release validation passed for Mind Intake v" +
      manifest.version +
      " (" +
      files.length +
      " approved files)."
  );
} catch (error) {
  console.error("Release validation failed:");
  for (const message of error.message.split("\n")) {
    console.error("- " + message);
  }
  process.exit(1);
}
