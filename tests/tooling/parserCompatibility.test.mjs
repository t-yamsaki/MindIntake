import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { clearCaches, parseForESLint } from "@typescript-eslint/parser";

// Exercise the parser's actual minimatch integration when upgrading the
// security override, including dotfiles and rejection of unlisted paths.
const parseWithProjectService = (fileName) => parseForESLint(
  "const count: number = 1;",
  {
    filePath: path.join(process.cwd(), fileName),
    tsconfigRootDir: process.cwd(),
    projectService: { allowDefaultProject: [".ci-parser-*.ts"] }
  }
);

afterEach(() => clearCaches());

describe("TypeScript ESLint project-service glob compatibility", () => {
  it("parses an allowed dotfile outside the TypeScript project", () => {
    const result = parseWithProjectService(".ci-parser-allowed.ts");
    expect(result.ast.body).toHaveLength(1);
    expect(result.services.program).toBeDefined();
  });

  it("rejects a file outside the allowDefaultProject pattern", () => {
    expect(() => parseWithProjectService(".unlisted-parser.ts"))
      .toThrow(/not found by the project service/);
  });
});
