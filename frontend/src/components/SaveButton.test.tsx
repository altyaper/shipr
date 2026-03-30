import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "../test/test-utils";
import { createRef } from "react";
import SaveButton, { type SaveButtonHandle } from "./SaveButton";

describe("SaveButton", () => {
  it("shows 'Save Check' normally", () => {
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={false} />);

    expect(screen.getByRole("button", { name: /save check/i })).toBeInTheDocument();
  });

  it("shows 'Saving...' when loading", () => {
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={true} savedName={null} justSaved={false} />);

    expect(screen.getByRole("button", { name: /saving/i })).toBeInTheDocument();
  });

  it("shows 'Saved!' when justSaved is true", () => {
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={true} />);

    expect(screen.getByRole("button", { name: /saved!/i })).toBeInTheDocument();
  });

  it("calls onSave with savedName directly when savedName exists", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName="My Check" justSaved={false} />);

    await user.click(screen.getByRole("button"));

    expect(onSave).toHaveBeenCalledWith("My Check");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens dialog when no savedName and user clicks button", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={false} />);

    await user.click(screen.getByRole("button", { name: /save check/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Check Name")).toBeInTheDocument();
  });

  it("dialog Save button is disabled when name is empty", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={false} />);

    await user.click(screen.getByRole("button", { name: /save check/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    const saveButton = screen.getByRole("button", { name: "Save" });
    expect(saveButton).toBeDisabled();
  });

  it("calls onSave with trimmed name when Save is clicked in dialog", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={false} />);

    await user.click(screen.getByRole("button", { name: /save check/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    const input = screen.getByLabelText("Check Name");
    await user.type(input, "  New Check  ");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith("New Check");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("closes dialog when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SaveButton onSave={onSave} loading={false} savedName={null} justSaved={false} />);

    await user.click(screen.getByRole("button", { name: /save check/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(onSave).not.toHaveBeenCalled();
  });

  it("exposes trigger method via ref", async () => {
    const onSave = vi.fn();
    const ref = createRef<SaveButtonHandle>();
    render(<SaveButton ref={ref} onSave={onSave} loading={false} savedName="Test" justSaved={false} />);

    ref.current?.trigger();

    expect(onSave).toHaveBeenCalledWith("Test");
  });
});
