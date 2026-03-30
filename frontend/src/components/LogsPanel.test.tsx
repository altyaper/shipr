import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { render } from "../test/test-utils";
import LogsPanel from "./LogsPanel";

vi.mock("../utils/stripAnsi", () => ({
  stripAnsi: (s: string) => s,
}));

describe("LogsPanel", () => {
  it("shows 'Execution Logs' title", () => {
    render(<LogsPanel logs="" status={null} />);

    expect(screen.getByText("Execution Logs")).toBeInTheDocument();
  });

  it("shows status chip when status is provided", () => {
    render(<LogsPanel logs="some logs" status="healthy" />);

    expect(screen.getByText("Healthy")).toBeInTheDocument();
  });

  it("shows status chip for failed status", () => {
    render(<LogsPanel logs="error logs" status="failed" />);

    expect(screen.getByText("Failed")).toBeInTheDocument();
  });

  it("shows logs text when logs are provided", () => {
    render(<LogsPanel logs="Test log output" status={null} />);

    expect(screen.getByText("Test log output")).toBeInTheDocument();
  });

  it("shows placeholder when no logs", () => {
    render(<LogsPanel logs="" status={null} />);

    expect(screen.getByText(/Click "Schedule now" to execute your Playwright script/i)).toBeInTheDocument();
  });

  it("can collapse and expand", () => {
    render(<LogsPanel logs="Some logs" status={null} />);

    expect(screen.getByText("Some logs")).toBeInTheDocument();

    // Click to collapse - click on the header that has onClick handler
    const header = screen.getByText("Execution Logs").parentElement?.parentElement;
    if (header) {
      fireEvent.click(header);
    }

    // After collapse, logs should be hidden
    expect(screen.queryByText("Some logs")).not.toBeInTheDocument();

    // Click to expand again
    if (header) {
      fireEvent.click(header);
    }

    expect(screen.getByText("Some logs")).toBeInTheDocument();
  });

  it("starts expanded by default", () => {
    render(<LogsPanel logs="Initial logs" status="running" />);

    expect(screen.getByText("Initial logs")).toBeInTheDocument();
  });
});
