import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import ChannelSubscriptions from "./ChannelSubscriptions";
import * as api from "../services/api";
import type { CheckSummary } from "../services/api";

vi.mock("../services/api");

describe("ChannelSubscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Subscriptions title", () => {
    vi.mocked(api.listChecks).mockResolvedValue([]);

    render(<ChannelSubscriptions />);

    expect(screen.getByText("Subscriptions")).toBeInTheDocument();
  });

  it("shows loading state", () => {
    vi.mocked(api.listChecks).mockImplementation(() => new Promise(() => {}));

    render(<ChannelSubscriptions />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No checks found.' when checks is empty array", async () => {
    vi.mocked(api.listChecks).mockResolvedValue([]);

    render(<ChannelSubscriptions />);

    await waitFor(() => {
      expect(screen.getByText(/No checks found/)).toBeInTheDocument();
    });
  });

  it("shows filter input and checkbox list when checks exist", async () => {
    const mockChecks: CheckSummary[] = [
      {
        hashId: "check1",
        name: "Test Check 1",
        environment: "production",
        status: "healthy",
        schedule: "0 * * * *",
        alertChannelIds: [],
        lastRunAt: null,
        nextRunAt: null,
        tags: [],
        isActive: true,
      },
      {
        hashId: "check2",
        name: "Test Check 2",
        environment: "staging",
        status: "healthy",
        schedule: "0 * * * *",
        alertChannelIds: [],
        lastRunAt: null,
        nextRunAt: null,
        tags: [],
        isActive: true,
      },
    ];

    vi.mocked(api.listChecks).mockResolvedValue(mockChecks);

    render(<ChannelSubscriptions />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Filter checks...")).toBeInTheDocument();
      expect(screen.getByText("Test Check 1")).toBeInTheDocument();
      expect(screen.getByText("Test Check 2")).toBeInTheDocument();
    });
  });

  it("in local mode, toggles selection via onLocalSelectionChange", async () => {
    const mockChecks: CheckSummary[] = [
      {
        hashId: "check1",
        name: "Test Check 1",
        environment: "production",
        status: "healthy",
        schedule: "0 * * * *",
        alertChannelIds: [],
        lastRunAt: null,
        nextRunAt: null,
        tags: [],
        isActive: true,
      },
    ];

    vi.mocked(api.listChecks).mockResolvedValue(mockChecks);

    const onLocalSelectionChange = vi.fn();

    render(
      <ChannelSubscriptions
        localSelectedIds={[]}
        onLocalSelectionChange={onLocalSelectionChange}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Test Check 1")).toBeInTheDocument();
    });

    const checkboxes = screen.getAllByRole("checkbox");
    const checkbox = checkboxes[1]; // First is "select all"
    checkbox.click();

    await waitFor(() => {
      expect(onLocalSelectionChange).toHaveBeenCalledWith(["check1"]);
    });
  });

  it("filters checks by name", async () => {
    const mockChecks: CheckSummary[] = [
      {
        hashId: "check1",
        name: "API Health Check",
        environment: "production",
        status: "healthy",
        schedule: "0 * * * *",
        alertChannelIds: [],
        lastRunAt: null,
        nextRunAt: null,
        tags: [],
        isActive: true,
      },
      {
        hashId: "check2",
        name: "Database Check",
        environment: "production",
        status: "healthy",
        schedule: "0 * * * *",
        alertChannelIds: [],
        lastRunAt: null,
        nextRunAt: null,
        tags: [],
        isActive: true,
      },
    ];

    vi.mocked(api.listChecks).mockResolvedValue(mockChecks);

    const { fireEvent } = render(<ChannelSubscriptions />);

    await waitFor(() => {
      expect(screen.getByText("API Health Check")).toBeInTheDocument();
      expect(screen.getByText("Database Check")).toBeInTheDocument();
    });

    const filterInput = screen.getByPlaceholderText("Filter checks...");
    fireEvent.change(filterInput, { target: { value: "API" } });

    await waitFor(() => {
      expect(screen.getByText("API Health Check")).toBeInTheDocument();
      expect(screen.queryByText("Database Check")).not.toBeInTheDocument();
    });
  });
});
