import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import LoadingMetricsChart from "./LoadingMetricsChart";
import * as api from "../services/api";

vi.mock("../services/api");

vi.mock("recharts", () => {
  const MockedResponsiveContainer = (props: any) => (
    <div data-testid="responsive-container">{props.children}</div>
  );
  const MockedLineChart = (props: any) => (
    <div data-testid="line-chart">{props.children}</div>
  );
  return {
    ResponsiveContainer: MockedResponsiveContainer,
    LineChart: MockedLineChart,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
  };
});

describe("LoadingMetricsChart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Loading title", () => {
    vi.mocked(api.getLoadingMetrics).mockResolvedValue([]);

    render(
      <LoadingMetricsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    expect(screen.getByText("Loading")).toBeInTheDocument();
  });

  it("shows loading state", () => {
    vi.mocked(api.getLoadingMetrics).mockImplementation(
      () => new Promise(() => {})
    );

    render(
      <LoadingMetricsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No loading data in the last 3 days.' when empty", async () => {
    vi.mocked(api.getLoadingMetrics).mockResolvedValue([]);

    render(
      <LoadingMetricsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("No loading data in the last 3 days.")).toBeInTheDocument();
    });
  });

  it("shows chart when data is available", async () => {
    vi.mocked(api.getLoadingMetrics).mockResolvedValue([
      {
        checkHashId: "check123",
        createdAt: "2024-01-01T12:00:00Z",
        ttfbMs: 120,
        fcpMs: 350,
        lcpMs: 800,
        loadedMs: 1200,
        domContentLoadedMs: 950,
      },
      {
        checkHashId: "check123",
        createdAt: "2024-01-02T12:00:00Z",
        ttfbMs: 110,
        fcpMs: 320,
        lcpMs: 750,
        loadedMs: 1150,
        domContentLoadedMs: 900,
      },
    ]);

    render(
      <LoadingMetricsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
      expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    });

    expect(screen.queryByText("No loading data in the last 3 days.")).not.toBeInTheDocument();
  });
});
