import Editor from "@monaco-editor/react";
import Box from "@mui/material/Box";

const DEFAULT_SCRIPT = `import { test, expect } from '@playwright/test';

test('basic check', async ({ page }) => {
  await page.goto('https://example.com');
  await expect(page).toHaveTitle(/Example/);
});
`;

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
        }}
      />
    </Box>
  );
}

export { DEFAULT_SCRIPT };
