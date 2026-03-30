import { describe, it, expect, vi } from "vitest";
import { render, screen } from "../test/test-utils";
import WebhookBodyEditor from "./WebhookBodyEditor";

vi.mock("@monaco-editor/react", () => ({
  default: (props: any) => <div data-testid="monaco-editor">{props.value}</div>,
  __esModule: true,
}));

describe("WebhookBodyEditor", () => {
  it("renders the editor", () => {
    const onChange = vi.fn();

    render(<WebhookBodyEditor value='{"test": "value"}' onChange={onChange} />);

    expect(screen.getByTestId("monaco-editor")).toBeInTheDocument();
  });

  it("displays the provided JSON value", () => {
    const onChange = vi.fn();
    const jsonValue = '{"message": "{{CHECK_NAME}} failed"}';

    render(<WebhookBodyEditor value={jsonValue} onChange={onChange} />);

    expect(screen.getByText(jsonValue)).toBeInTheDocument();
  });

  it("renders with empty value", () => {
    const onChange = vi.fn();

    render(<WebhookBodyEditor value="" onChange={onChange} />);

    const editor = screen.getByTestId("monaco-editor");
    expect(editor).toBeInTheDocument();
    expect(editor.textContent).toBe("");
  });
});
