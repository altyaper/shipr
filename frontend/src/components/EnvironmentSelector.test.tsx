import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";
import { render } from "../test/test-utils";
import EnvironmentSelector from "./EnvironmentSelector";

describe("EnvironmentSelector", () => {
  it("renders with label Environment", () => {
    const onChange = vi.fn();
    render(<EnvironmentSelector value="development" onChange={onChange} />);

    expect(screen.getAllByText("Environment")[0]).toBeInTheDocument();
  });

  it("displays the current value", () => {
    const onChange = vi.fn();
    render(<EnvironmentSelector value="production" onChange={onChange} />);

    expect(screen.getByRole("combobox")).toHaveTextContent("Production");
  });

  it("shows all three environment options when opened", async () => {
    const onChange = vi.fn();
    render(<EnvironmentSelector value="development" onChange={onChange} />);

    const select = screen.getByRole("combobox");
    fireEvent.mouseDown(select);

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Development" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Staging" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Production" })).toBeInTheDocument();
    });
  });

  it("calls onChange when selection changes", async () => {
    const onChange = vi.fn();
    render(<EnvironmentSelector value="development" onChange={onChange} />);

    const select = screen.getByRole("combobox");
    fireEvent.mouseDown(select);

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Staging" })).toBeInTheDocument();
    });

    screen.getByRole("option", { name: "Staging" }).click();

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("staging");
    });
  });

  it("can be disabled", () => {
    const onChange = vi.fn();
    render(<EnvironmentSelector value="development" onChange={onChange} disabled />);

    expect(screen.getByRole("combobox")).toHaveClass("Mui-disabled");
  });
});
