import Editor, { type BeforeMount } from "@monaco-editor/react";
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

interface ScriptEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function ScriptEditor({ value, onChange, disabled }: ScriptEditorProps) {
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
