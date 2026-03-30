import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "../test/test-utils";
import RunButton from "./RunButton";

describe("RunButton", () => {
  it("shows 'Schedule now' when not loading", () => {
    const onClick = vi.fn();
    render(<RunButton onClick={onClick} loading={false} />);

    expect(screen.getByRole("button", { name: /schedule now/i })).toBeInTheDocument();
  });

  it("shows 'Scheduling...' when loading", () => {
    const onClick = vi.fn();
    render(<RunButton onClick={onClick} loading={true} />);

    expect(screen.getByRole("button", { name: /scheduling/i })).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<RunButton onClick={onClick} loading={false} />);

    await user.click(screen.getByRole("button"));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is disabled when disabled prop is true", () => {
    const onClick = vi.fn();
    render(<RunButton onClick={onClick} loading={false} disabled />);

    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("shows CircularProgress when loading", () => {
    const onClick = vi.fn();
    render(<RunButton onClick={onClick} loading={true} />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });
});
