import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import CheckDurationChart from "./CheckDurationChart";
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
  };
});

describe("CheckDurationChart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Check duration title", () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([]);

    render(
      <CheckDurationChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    expect(screen.getByText("Check duration")).toBeInTheDocument();
  });

  it("shows loading state while fetching", () => {
    vi.mocked(api.getCheckRunsRange).mockImplementation(
      () => new Promise(() => {})
    );

    render(
      <CheckDurationChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No check runs in this period.' when data is empty", async () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([]);

    render(
      <CheckDurationChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("No check runs in this period.")).toBeInTheDocument();
    });
  });

  it("shows chart when data is available", async () => {
    vi.mocked(api.getCheckRunsRange).mockResolvedValue([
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
    ]);

    render(
      <CheckDurationChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-02T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
      expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    });

    expect(screen.queryByText("No check runs in this period.")).not.toBeInTheDocument();
  });
});
