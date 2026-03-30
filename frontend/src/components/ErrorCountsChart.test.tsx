import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import ErrorCountsChart from "./ErrorCountsChart";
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
    Legend: () => null,
  };
});

describe("ErrorCountsChart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Errors title", () => {
    vi.mocked(api.getErrorCounts).mockResolvedValue([]);

    render(
      <ErrorCountsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    expect(screen.getByText("Errors")).toBeInTheDocument();
  });

  it("shows loading state", () => {
    vi.mocked(api.getErrorCounts).mockImplementation(
      () => new Promise(() => {})
    );

    render(
      <ErrorCountsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No error data in the last 3 days.' when empty", async () => {
    vi.mocked(api.getErrorCounts).mockResolvedValue([]);

    render(
      <ErrorCountsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("No error data in the last 3 days.")).toBeInTheDocument();
    });
  });

  it("shows chart when data is available", async () => {
    vi.mocked(api.getErrorCounts).mockResolvedValue([
      {
        checkHashId: "check123",
        createdAt: "2024-01-01T12:00:00Z",
        consoleErrors: 5,
        networkErrors: 2,
        scriptErrors: 1,
        documentErrors: 0,
      },
      {
        checkHashId: "check123",
        createdAt: "2024-01-02T12:00:00Z",
        consoleErrors: 3,
        networkErrors: 1,
        scriptErrors: 0,
        documentErrors: 1,
      },
    ]);

    render(
      <ErrorCountsChart
        checkHashId="check123"
        startIso="2024-01-01T00:00:00Z"
        endIso="2024-01-04T00:00:00Z"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
      expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
    });

    expect(screen.queryByText("No error data in the last 3 days.")).not.toBeInTheDocument();
  });
});
