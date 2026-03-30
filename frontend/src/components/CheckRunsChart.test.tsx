import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import CheckRunsChart, { bucketizeRange } from "./CheckRunsChart";
import * as api from "../services/api";

vi.mock("../services/api");

vi.mock("recharts", () => {
  const MockedResponsiveContainer = (props: any) => (
    <div data-testid="responsive-container">{props.children}</div>
  );
  const MockedBarChart = (props: any) => (
    <div data-testid="bar-chart">{props.children}</div>
  );
  return {
    ResponsiveContainer: MockedResponsiveContainer,
    BarChart: MockedBarChart,
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Cell: () => null,
  };
});

describe("CheckRunsChart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Run History title", () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([]);

    render(
      <CheckRunsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    expect(screen.getByText("Run History")).toBeInTheDocument();
  });

  it("shows loading state", () => {
    vi.mocked(api.getCheckRunsRange).mockImplementation(
      () => new Promise(() => {})
    );

    render(
      <CheckRunsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No runs in this period.' when empty", async () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([]);

    render(
      <CheckRunsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("No runs in this period.")).toBeInTheDocument();
    });
  });

  it("shows chart when data exists", async () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([
      {
        hashId: "run1",
        checkHashId: "check123",
        status: "healthy",
        createdAt: "2024-01-01T12:00:00Z",
        durationMs: 1500,
      },
    ]);

    render(
      <CheckRunsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
      expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
    });
  });

  it("calls onRunsLoaded when data arrives", async () => {
    const mockRuns = [
      {
        hashId: "run1",
        checkHashId: "check123",
        status: "healthy",
        createdAt: "2024-01-01T12:00:00Z",
        durationMs: 1500,
      },
    ];
    vi.mocked(api.getCheckRunsRange).mockResolvedValue(mockRuns);

    const onRunsLoaded = vi.fn();

    render(
      <CheckRunsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
        onRunsLoaded={onRunsLoaded}
      />
    );

    await waitFor(() => {
      expect(onRunsLoaded).toHaveBeenCalledWith(mockRuns);
    });
  });

  describe("bucketizeRange", () => {
    it("bucketizes runs into correct time windows", () => {
      const runs = [
        {
          hashId: "run1",
          checkHashId: "check123",
          status: "healthy",
          createdAt: "2024-01-01T12:00:00Z",
          durationMs: 1500,
        },
        {
          hashId: "run2",
          checkHashId: "check123",
          status: "failed",
          createdAt: "2024-01-01T13:00:00Z",
          durationMs: 2500,
        },
      ];

      const windowStart = new Date("2024-01-01T00:00:00Z").getTime();
      const windowEnd = new Date("2024-01-02T00:00:00Z").getTime();

      const buckets = bucketizeRange(runs, windowStart, windowEnd, 24, false);

      expect(buckets).toHaveLength(24);
      expect(buckets.some((b) => b.total > 0)).toBe(true);
    });
  });
});
