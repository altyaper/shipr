import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { render } from "../test/test-utils";
import CheckMetricsSummary from "./CheckMetricsSummary";

describe("CheckMetricsSummary", () => {
  it("shows dashes for all metrics when runs is empty", () => {
    render(<CheckMetricsSummary runs={[]} />);

    expect(screen.getByText("Availability")).toBeInTheDocument();
    expect(screen.getByText("P50")).toBeInTheDocument();
    expect(screen.getByText("P95")).toBeInTheDocument();
    expect(screen.getByText("Retry Ratio")).toBeInTheDocument();

    // Check for dashes - there should be 4 dashes (one for each metric)
    const dashes = screen.getAllByText("—");
    expect(dashes).toHaveLength(4);
  });

  it("shows correct availability for all healthy runs", () => {
    const runs = [
      { hashId: "a", status: "healthy", durationMs: 1000, retryCount: 0, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "healthy", durationMs: 1100, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
      { hashId: "c", status: "healthy", durationMs: 1200, retryCount: 0, createdAt: "2024-01-03T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("shows correct availability for mixed statuses", () => {
    const runs = [
      { hashId: "a", status: "healthy", durationMs: 1000, retryCount: 0, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "failed", durationMs: 500, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
      { hashId: "c", status: "degraded", durationMs: 1500, retryCount: 0, createdAt: "2024-01-03T00:00:00Z" },
      { hashId: "d", status: "failed", durationMs: 600, retryCount: 0, createdAt: "2024-01-04T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    // 2 successful (healthy + degraded) out of 4 = 50%
    expect(screen.getByText("50.0%")).toBeInTheDocument();
  });

  it("calculates P50 and P95 correctly", () => {
    const runs = [
      { hashId: "a", status: "healthy", durationMs: 100, retryCount: 0, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "healthy", durationMs: 200, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
      { hashId: "c", status: "healthy", durationMs: 300, retryCount: 0, createdAt: "2024-01-03T00:00:00Z" },
      { hashId: "d", status: "healthy", durationMs: 400, retryCount: 0, createdAt: "2024-01-04T00:00:00Z" },
      { hashId: "e", status: "healthy", durationMs: 500, retryCount: 0, createdAt: "2024-01-05T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    // P50 should be around 300ms
    expect(screen.getByText("300ms")).toBeInTheDocument();
    // P95 should be around 500ms
    expect(screen.getByText("500ms")).toBeInTheDocument();
  });

  it("calculates retry ratio correctly", () => {
    const runs = [
      { hashId: "a", status: "healthy", durationMs: 1000, retryCount: 1, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "healthy", durationMs: 1100, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
      { hashId: "c", status: "healthy", durationMs: 1200, retryCount: 0, createdAt: "2024-01-03T00:00:00Z" },
      { hashId: "d", status: "healthy", durationMs: 1300, retryCount: 2, createdAt: "2024-01-04T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    // 2 runs with retries out of 4 = 50%
    expect(screen.getByText("50.0%")).toBeInTheDocument();
  });

  it("treats completed status as successful", () => {
    const runs = [
      { hashId: "a", status: "completed", durationMs: 1000, retryCount: 0, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "completed", durationMs: 1100, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("formats durations as seconds when >= 1000ms", () => {
    const runs = [
      { hashId: "a", status: "healthy", durationMs: 1500, retryCount: 0, createdAt: "2024-01-01T00:00:00Z" },
      { hashId: "b", status: "healthy", durationMs: 2500, retryCount: 0, createdAt: "2024-01-02T00:00:00Z" },
    ];

    render(<CheckMetricsSummary runs={runs} />);

    // P50 should be 1.5s, P95 should be 2.5s
    expect(screen.getByText("1.5s")).toBeInTheDocument();
    expect(screen.getByText("2.5s")).toBeInTheDocument();
  });
});
