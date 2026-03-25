import Editor, { type BeforeMount } from "@monaco-editor/react";

const TEMPLATE_VARIABLES = [
  { name: "CHECK_NAME", description: "Name of the check that triggered the alert" },
  { name: "CHECK_ID", description: "Unique identifier of the check" },
  { name: "CHECK_ENVIRONMENT", description: "Environment the check ran in" },
  { name: "CHECK_STATUS", description: "Status of the check run" },
  { name: "CHECK_TAGS", description: "Tags associated with the check" },
  { name: "ALERT_TITLE", description: "Title of the alert" },
  { name: "CONSECUTIVE_FAILURES", description: "Number of consecutive failures" },
  { name: "REMINDER_NUMBER", description: "Reminder number for repeated alerts" },
  { name: "CHANNEL_NAME", description: "Name of the alert channel" },
  { name: "TIMESTAMP", description: "ISO timestamp when the alert was sent" },
  { name: "RESPONSE_TIME", description: "Check duration in milliseconds" },
  { name: "ERROR_MESSAGE", description: "Error details from the failed check" },
  { name: "RESULT_LINK", description: "Direct link to the check result" },
];

interface WebhookBodyEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export default function WebhookBodyEditor({ value, onChange }: WebhookBodyEditorProps) {
  const handleBeforeMount: BeforeMount = (monaco) => {
    monaco.languages.registerCompletionItemProvider("json", {
      triggerCharacters: ["{"],
      provideCompletionItems(model, position) {
        const textUntilPosition = model.getValueInRange({
          startLineNumber: position.lineNumber,
          startColumn: Math.max(1, position.column - 2),
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        });

        // Only suggest when the user has typed `{{` or `{`
        const startsWith = textUntilPosition.endsWith("{{")
          ? 2
          : textUntilPosition.endsWith("{")
            ? 1
            : 0;

        if (startsWith === 0) {
          return { suggestions: [] };
        }

        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          startColumn: position.column - startsWith,
          endLineNumber: position.lineNumber,
          endColumn: word.endColumn,
        };

        return {
          suggestions: TEMPLATE_VARIABLES.map((v) => ({
            label: `{{${v.name}}}`,
            kind: monaco.languages.CompletionItemKind.Variable,
            insertText: `{{${v.name}}}`,
            detail: v.description,
            range,
          })),
        };
      },
    });
  };

  return (
    <Editor
      height="260px"
      defaultLanguage="json"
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
  );
}
