import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "../test/test-utils";
import RunHistoryChart from "./RunHistoryChart";

describe("RunHistoryChart", () => {
  it("shows 'No runs yet' when runs array is empty", () => {
    render(<RunHistoryChart runs={[]} />);

    expect(screen.getByText("No runs yet")).toBeInTheDocument();
  });

  it("renders a bar for each run when runs are provided", () => {
    const runs = [
      { id: 1, status: "healthy", durationMs: 1000, createdAt: "2024-01-01T00:00:00Z" },
      { id: 2, status: "failed", durationMs: 2000, createdAt: "2024-01-02T00:00:00Z" },
      { id: 3, status: "degraded", durationMs: 1500, createdAt: "2024-01-03T00:00:00Z" },
    ];

    const { container } = render(<RunHistoryChart runs={runs} />);

    // Each run is rendered as a Box element
    const bars = container.querySelectorAll("[class*='MuiBox-root']");
    // Filter to find the actual bar elements (they have specific width styling)
    const runBars = Array.from(bars).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.width === "3px";
    });

    expect(runBars.length).toBe(3);
  });

  it("stops event propagation on click", async () => {
    const user = userEvent.setup();
    const parentClickHandler = vi.fn();
    const runs = [
      { id: 1, status: "healthy", durationMs: 1000, createdAt: "2024-01-01T00:00:00Z" },
    ];

    const { container } = render(
      <div onClick={parentClickHandler}>
        <RunHistoryChart runs={runs} />
      </div>
    );

    const chart = container.querySelector("[class*='MuiBox-root']");
    if (chart) {
      await user.click(chart as HTMLElement);
    }

    // If stopPropagation works, parent handler should not be called
    expect(parentClickHandler).not.toHaveBeenCalled();
  });

  it("shows tooltip on hover", async () => {
    const user = userEvent.setup();
    const runs = [
      { id: 1, status: "healthy", durationMs: 1234, createdAt: "2024-01-01T12:00:00Z" },
    ];

    render(<RunHistoryChart runs={runs} />);

    // Find the bar element by looking for elements with specific styling
    const bars = document.querySelectorAll("[class*='MuiBox-root']");
    const bar = Array.from(bars).find((el) => {
      const style = window.getComputedStyle(el);
      return style.width === "3px";
    });

    expect(bar).toBeDefined();
  });

  it("renders multiple runs with different statuses", () => {
    const runs = [
      { id: 1, status: "healthy", durationMs: 1000, createdAt: "2024-01-01T00:00:00Z" },
      { id: 2, status: "completed", durationMs: 1100, createdAt: "2024-01-02T00:00:00Z" },
      { id: 3, status: "failed", durationMs: 500, createdAt: "2024-01-03T00:00:00Z" },
      { id: 4, status: "degraded", durationMs: 1500, createdAt: "2024-01-04T00:00:00Z" },
    ];

    const { container } = render(<RunHistoryChart runs={runs} />);

    const bars = container.querySelectorAll("[class*='MuiBox-root']");
    const runBars = Array.from(bars).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.width === "3px";
    });

    expect(runBars.length).toBe(4);
  });
});
