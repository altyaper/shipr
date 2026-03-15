import ts from "typescript";

// Ambient declaration prepended to the user's code so
// `import { test, expect } from '@playwright/test'` resolves
// without needing the real package installed.
const PLAYWRIGHT_AMBIENT = [
  'declare module "@playwright/test" {',
  "  interface Page { [m: string]: any }",
  "  interface BrowserContext { [m: string]: any }",
  "  interface Locator { [m: string]: any }",
  "  interface APIRequestContext { [m: string]: any }",
  "  type Fixtures = { page: Page; context: BrowserContext; request: APIRequestContext; [k: string]: any };",
  "  type TestFn = (args: Fixtures) => Promise<void> | void;",
  "  interface TestType {",
  "    (title: string, fn: TestFn): void;",
  "    (title: string, details: any, fn: TestFn): void;",
  "    describe: (title: string, fn: () => void) => void;",
  "    beforeEach: (fn: TestFn) => void;",
  "    afterEach: (fn: TestFn) => void;",
  "    beforeAll: (fn: TestFn) => void;",
  "    afterAll: (fn: TestFn) => void;",
  "    step: (title: string, fn: () => Promise<void> | void) => Promise<void>;",
  "    skip: { (): void; (condition: boolean, description?: string): void };",
  "    slow: () => void;",
  "    use: (fixtures: Record<string, any>) => void;",
  "    [k: string]: any;",
  "  }",
  "  export const test: TestType;",
  "  export function expect(value: any): any;",
  "  export type { Page, BrowserContext, Locator, APIRequestContext };",
  "}",
].join("\n");

const AMBIENT_LINE_COUNT = PLAYWRIGHT_AMBIENT.split("\n").length; // lines occupied by the header

const VIRTUAL_FILE = "/virtual/check.spec.ts";

const COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  esModuleInterop: true,
  strict: false,
  noEmit: true,
  skipLibCheck: true,
};

// TS2307 = Cannot find module '...'
// TS2792 = Cannot find module '...' (nodenext suggestion variant)
const MODULE_NOT_FOUND_CODES = new Set([2307, 2792]);

export interface ValidationResult {
  valid: boolean;
  errors: Array<{ line: number; column: number; message: string }>;
}

export function validateScript(code: string): ValidationResult {
  // Prepend ambient declarations so @playwright/test resolves
  const augmented = PLAYWRIGHT_AMBIENT + "\n" + code;

  const host = ts.createCompilerHost(COMPILER_OPTIONS);
  const origGetSourceFile = host.getSourceFile.bind(host);
  const origFileExists = host.fileExists.bind(host);
  const origReadFile = host.readFile.bind(host);

  host.getSourceFile = (name, ver, onError) => {
    if (name === VIRTUAL_FILE) {
      return ts.createSourceFile(name, augmented, ver, true);
    }
    return origGetSourceFile(name, ver, onError);
  };

  host.fileExists = (name) => name === VIRTUAL_FILE || origFileExists(name);
  host.readFile = (name) => (name === VIRTUAL_FILE ? augmented : origReadFile(name));

  const program = ts.createProgram([VIRTUAL_FILE], COMPILER_OPTIONS, host);
  const sf = program.getSourceFile(VIRTUAL_FILE)!;

  const diagnostics = [
    ...program.getSyntacticDiagnostics(sf),
    ...program.getSemanticDiagnostics(sf),
  ].filter((d) => {
    // Suppress "Cannot find module" for third-party imports that only exist
    // inside the Docker image — they aren't real errors.
    if (MODULE_NOT_FOUND_CODES.has(d.code)) return false;
    return true;
  });

  if (diagnostics.length === 0) {
    return { valid: true, errors: [] };
  }

  const errors: ValidationResult["errors"] = [];
  for (const d of diagnostics) {
    const pos = d.start ?? 0;
    const { line, character } = sf.getLineAndCharacterOfPosition(pos);
    const adjustedLine = line + 1 - AMBIENT_LINE_COUNT; // offset for prepended header
    if (adjustedLine < 1) continue; // error inside the ambient stub, skip
    errors.push({
      line: adjustedLine,
      column: character + 1,
      message: ts.flattenDiagnosticMessageText(d.messageText, " "),
    });
  }

  return { valid: errors.length === 0, errors };
}
