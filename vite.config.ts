import { build, defineConfig, type Plugin, type ResolvedConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import path from "node:path";

const licenseFiles = (): Plugin => {
  let root: string;
  return {
    name: "release-license-files",
    configResolved(config) { root = config.root; },
    async buildStart() {
      for (const name of ["LICENSE", "NOTICE", "TRADEMARKS.md", "THIRD_PARTY_NOTICES.txt"]) {
        const sourcePath = path.join(root, name);
        this.addWatchFile(sourcePath);
        this.emitFile({ type: "asset", fileName: name, source: await readFile(sourcePath) });
      }
    }
  };
};

// Manifest content scripts are classic scripts: bundle their dependencies into
// one IIFE instead of allowing shared ES-module chunks with the worker.
const contentScript = (): Plugin => {
  let config: ResolvedConfig;
  return {
    name: "standalone-content-script",
    configResolved(value) { config = value; },
    buildStart() {
      for (const file of ["src/content/tracker.ts", "src/content/extractor.ts", "src/core/privacy/excludedPages.ts"]) {
        this.addWatchFile(file);
      }
    },
    async generateBundle() {
      const result = await build({
        configFile: false,
        publicDir: false,
        build: {
          write: false,
          sourcemap: config.build.sourcemap,
          minify: config.build.minify,
          lib: { entry: "src/content/tracker.ts", name: "MindIntakeTracker", formats: ["iife"], fileName: () => "tracker.js" }
        }
      });
      const outputs = Array.isArray(result) ? result : [result];
      for (const output of outputs) {
        if (!("output" in output)) throw new Error("Expected content script build output");
        for (const file of output.output) {
          this.emitFile({ type: "asset", fileName: file.type === "chunk" ? "assets/tracker.js" : `assets/${file.fileName}`, source: file.type === "chunk" ? file.code : file.source });
        }
      }
    }
  };
};

export default defineConfig({
  plugins: [react(), contentScript(), licenseFiles()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        popup: "popup.html",
        dashboard: "dashboard.html",
        options: "options.html",
        report: "report.html",
        serviceWorker: "src/background/serviceWorker.ts"
      },
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]"
      }
    }
  }
});
