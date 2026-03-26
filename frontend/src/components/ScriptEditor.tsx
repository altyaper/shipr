import { useRef, useEffect } from "react";
import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import type { editor, IDisposable } from "monaco-editor";
import Box from "@mui/material/Box";
import PLAYWRIGHT_TYPES from "../types/playwright.d.ts?raw";
import NODE_TYPES from "../types/node.d.ts?raw";

const DEFAULT_SCRIPT = `import { test, expect } from '@playwright/test';

test('basic check', async ({ page }) => {
  await page.goto('https://example.com');
  await expect(page).toHaveTitle(/Example/);
});
`;

const handleBeforeMount: BeforeMount = (monaco) => {
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
  });

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    PLAYWRIGHT_TYPES,
    "file:///node_modules/@playwright/types/test.d.ts",
  );

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    NODE_TYPES,
    "file:///node_modules/@types/node/index.d.ts",
  );
};

function buildEnvTypeDef(keys: string[]): string {
  if (keys.length === 0) return "";
  const fields = keys.map((k) => `    ${k}: string;`).join("\n");
  return `
interface ShiprProcessEnv {
${fields}
    [key: string]: string | undefined;
}
declare var process: {
  env: ShiprProcessEnv;
  cwd(): string;
  exit(code?: number): never;
  argv: string[];
  pid: number;
  platform: string;
  version: string;
  stdout: { write(data: string): boolean };
  stderr: { write(data: string): boolean };
};
`;
}

interface ScriptEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  envVarKeys?: string[];
}

export default function ScriptEditor({ value, onChange, disabled, envVarKeys = [] }: ScriptEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const disposablesRef = useRef<IDisposable[]>([]);

  const handleMount: OnMount = (editorInstance, monaco) => {
    editorRef.current = editorInstance;

    // Register completion provider for process.env.
    const provider = monaco.languages.registerCompletionItemProvider("typescript", {
      triggerCharacters: ["."],
      provideCompletionItems(model, position) {
        const textUntilPosition = model.getValueInRange({
          startLineNumber: position.lineNumber,
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        });

        if (!textUntilPosition.match(/process\.env\.$/)) {
          return { suggestions: [] };
        }

        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endLineNumber: position.lineNumber,
          endColumn: word.endColumn,
        };

        return {
          suggestions: envVarKeys.map((key) => ({
            label: key,
            kind: monaco.languages.CompletionItemKind.Variable,
            insertText: key,
            detail: "Environment variable",
            range,
          })),
        };
      },
    });
    disposablesRef.current.push(provider);
  };

  // Update type definitions when envVarKeys change
  useEffect(() => {
    if (!editorRef.current) return;
    const monaco = (window as any).monaco;
    if (!monaco) return;

    const envTypeDef = buildEnvTypeDef(envVarKeys);
    if (envTypeDef) {
      // Remove old env lib and add new one
      const existingLibs = monaco.languages.typescript.typescriptDefaults.getExtraLibs();
      const envLibUri = "file:///node_modules/@types/shipr-env/index.d.ts";
      if (existingLibs[envLibUri]) {
        // Re-add to update
        monaco.languages.typescript.typescriptDefaults.addExtraLib(envTypeDef, envLibUri);
      } else {
        monaco.languages.typescript.typescriptDefaults.addExtraLib(envTypeDef, envLibUri);
      }
    }
  }, [envVarKeys]);

  // Cleanup disposables on unmount
  useEffect(() => {
    return () => {
      disposablesRef.current.forEach((d) => d.dispose());
      disposablesRef.current = [];
    };
  }, []);

  return (
    <Box
      sx={{
        flex: 1,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        overflow: "hidden",
        opacity: disabled ? 0.6 : 1,
        pointerEvents: disabled ? "none" : "auto",
      }}
    >
      <Editor
        height="100%"
        defaultLanguage="typescript"
        theme="vs-dark"
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        value={value}
        onChange={(v) => onChange(v ?? "")}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          wordWrap: "on",
          padding: { top: 12 },
          automaticLayout: true,
          fixedOverflowWidgets: true,
        }}
      />
    </Box>
  );
}

export { DEFAULT_SCRIPT };
