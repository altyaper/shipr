import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../test/test-utils";
import ErrorGroupsSection from "./ErrorGroupsSection";
import * as api from "../services/api";
import type { TestErrorGroupRecord } from "../services/api";

vi.mock("../services/api");
vi.mock("../utils/stripAnsi", () => ({
  stripAnsi: (text: string) => text,
}));
vi.mock("../utils/dateUtils", () => ({
  timeAgo: (date: string) => "2 hours ago",
}));

describe("ErrorGroupsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Error Groups title", () => {
    vi.mocked(api.getTestErrorGroupsList).mockResolvedValue([]);

    render(<ErrorGroupsSection checkHashId="check123" />);

    expect(screen.getByText("Error Groups")).toBeInTheDocument();
  });

  it("shows loading state", () => {
    vi.mocked(api.getTestErrorGroupsList).mockImplementation(
      () => new Promise(() => {})
    );

    render(<ErrorGroupsSection checkHashId="check123" />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows 'No errors recorded.' when empty", async () => {
    vi.mocked(api.getTestErrorGroupsList).mockResolvedValue([]);

    render(<ErrorGroupsSection checkHashId="check123" />);

    await waitFor(() => {
      expect(screen.getByText("No errors recorded.")).toBeInTheDocument();
    });
  });

  it("renders table rows when data exists", async () => {
    const mockGroups: TestErrorGroupRecord[] = [
      {
        hashId: "group1",
        checkHashId: "check123",
        message: "TypeError: Cannot read property 'foo' of undefined",
        firstSeen: "2024-01-01T12:00:00Z",
        lastSeen: "2024-01-02T12:00:00Z",
        eventCount: 5,
        errorCategory: "script",
        status: "open",
      },
      {
        hashId: "group2",
        checkHashId: "check123",
        message: "Network request failed: 404",
        firstSeen: "2024-01-01T13:00:00Z",
        lastSeen: "2024-01-02T13:00:00Z",
        eventCount: 3,
        errorCategory: "network",
        status: "open",
      },
    ];

    vi.mocked(api.getTestErrorGroupsList).mockResolvedValue(mockGroups);

    render(<ErrorGroupsSection checkHashId="check123" />);

    await waitFor(() => {
      expect(screen.getByText(/Cannot read property/)).toBeInTheDocument();
      expect(screen.getByText(/Network request failed/)).toBeInTheDocument();
    });

    expect(screen.getByText("2")).toBeInTheDocument(); // count chip
  });

  it("calls onSelectGroup when row is clicked", async () => {
    const mockGroups: TestErrorGroupRecord[] = [
      {
        hashId: "group1",
        checkHashId: "check123",
        message: "Test error",
        firstSeen: "2024-01-01T12:00:00Z",
        lastSeen: "2024-01-02T12:00:00Z",
        eventCount: 5,
        errorCategory: "script",
        status: "open",
      },
    ];

    vi.mocked(api.getTestErrorGroupsList).mockResolvedValue(mockGroups);
    const onSelectGroup = vi.fn();

    render(<ErrorGroupsSection checkHashId="check123" onSelectGroup={onSelectGroup} />);

    await waitFor(() => {
      expect(screen.getByText("Test error")).toBeInTheDocument();
    });

    const row = screen.getByText("Test error").closest("tr");
    row?.click();

    expect(onSelectGroup).toHaveBeenCalledWith(mockGroups[0]);
  });
});
