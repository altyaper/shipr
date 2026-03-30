import { describe, it, expect, vi } from "vitest";
import { render, screen } from "../test/test-utils";
import ScriptEditor from "./ScriptEditor";

vi.mock("@monaco-editor/react", () => ({
  default: (props: any) => <div data-testid="monaco-editor">{props.value}</div>,
  __esModule: true,
}));

vi.mock("../types/playwright.d.ts?raw", () => ({
  default: "",
}));

vi.mock("../types/node.d.ts?raw", () => ({
  default: "",
}));

describe("ScriptEditor", () => {
  it("renders the editor container", () => {
    const onChange = vi.fn();

    render(<ScriptEditor value="console.log('test');" onChange={onChange} />);

    expect(screen.getByTestId("monaco-editor")).toBeInTheDocument();
  });

  it("displays the provided value", () => {
    const onChange = vi.fn();
    const testCode = "const x = 42;";

    render(<ScriptEditor value={testCode} onChange={onChange} />);

    expect(screen.getByText(testCode)).toBeInTheDocument();
  });

  it("applies disabled styles (opacity) when disabled", () => {
    const onChange = vi.fn();

    const { container } = render(
      <ScriptEditor value="test" onChange={onChange} disabled />
    );

    const editorBox = container.firstChild as HTMLElement;
    const styles = window.getComputedStyle(editorBox);

    expect(styles.opacity).toBe("0.6");
    expect(styles.pointerEvents).toBe("none");
  });

  it("does not apply disabled styles when not disabled", () => {
    const onChange = vi.fn();

    const { container } = render(
      <ScriptEditor value="test" onChange={onChange} disabled={false} />
    );

    const editorBox = container.firstChild as HTMLElement;
    const styles = window.getComputedStyle(editorBox);

    expect(styles.opacity).toBe("1");
    expect(styles.pointerEvents).toBe("auto");
  });
});
