import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { runCheck } from "../services/api";
import { websocketService } from "../services/websocket";
import { useRunCheck } from "./useRunCheck";

vi.mock("../services/api");
vi.mock("../services/websocket", () => ({
  websocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

describe("useRunCheck", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns initial state", () => {
    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    expect(result.current.logs).toBe("");
    expect(result.current.jobStatus).toBeNull();
    expect(result.current.report).toBeNull();
    expect(result.current.isSubmitting).toBe(false);
  });

  it("submit calls runCheck with the correct payload", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("test('x', () => {})", "production");
    });

    await waitFor(() => {
      expect(runCheck).toHaveBeenCalled();
    });
    expect(vi.mocked(runCheck).mock.calls[0][0]).toEqual({
      script: "test('x', () => {})",
      environment: "production",
      checkHashId: undefined,
    });
  });

  it("submit with checkHashId passes it to runCheck", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-2" });

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "staging", "check-abc");
    });

    await waitFor(() => {
      expect(runCheck).toHaveBeenCalled();
    });
    expect(vi.mocked(runCheck).mock.calls[0][0]).toEqual({
      script: "code",
      environment: "staging",
      checkHashId: "check-abc",
    });
  });

  it("subscribes to websocket after successful submission", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(websocketService.subscribe).toHaveBeenCalledWith(
        "job-1",
        expect.any(Function),
      );
    });

    expect(result.current.jobStatus).toBe("queued");
  });

  it("updates logs and status from websocket messages", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });
    let wsHandler: (msg: any) => void;
    vi.mocked(websocketService.subscribe).mockImplementation(
      (_jobId: string, handler: any) => {
        wsHandler = handler;
      },
    );

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(websocketService.subscribe).toHaveBeenCalled();
    });

    act(() => {
      wsHandler!({
        type: "job:update",
        jobId: "job-1",
        status: "running",
        logs: "Starting test...",
      });
    });

    expect(result.current.jobStatus).toBe("running");
    expect(result.current.logs).toBe("Starting test...");
  });

  it("updates report from websocket message", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });
    let wsHandler: (msg: any) => void;
    vi.mocked(websocketService.subscribe).mockImplementation(
      (_jobId: string, handler: any) => {
        wsHandler = handler;
      },
    );

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(websocketService.subscribe).toHaveBeenCalled();
    });

    const mockReport = {
      suites: [{ title: "Suite 1", specs: [] }],
      screenshots: [],
    };

    act(() => {
      wsHandler!({
        type: "job:update",
        jobId: "job-1",
        status: "healthy",
        logs: "Done",
        report: mockReport,
      });
    });

    expect(result.current.report).toEqual(mockReport);
    expect(result.current.jobStatus).toBe("healthy");
  });

  it("appends error to logs when present", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });
    let wsHandler: (msg: any) => void;
    vi.mocked(websocketService.subscribe).mockImplementation(
      (_jobId: string, handler: any) => {
        wsHandler = handler;
      },
    );

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(websocketService.subscribe).toHaveBeenCalled();
    });

    act(() => {
      wsHandler!({
        type: "job:update",
        jobId: "job-1",
        status: "failed",
        logs: "Test output",
        error: "Assertion failed",
      });
    });

    expect(result.current.logs).toBe("Test output\nAssertion failed");
    expect(result.current.jobStatus).toBe("failed");
  });

  it("sets error logs on submission failure", async () => {
    vi.mocked(runCheck).mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(result.current.jobStatus).toBe("failed");
    });

    expect(result.current.logs).toBe(
      "Error submitting check: Network error",
    );
  });

  it("reset clears all state and unsubscribes", async () => {
    vi.mocked(runCheck).mockResolvedValue({ jobId: "job-1" });
    vi.mocked(websocketService.subscribe).mockImplementation(
      (_jobId: string, handler: any) => {
        handler({
          type: "job:update",
          jobId: "job-1",
          status: "running",
          logs: "Running...",
        });
      },
    );

    const { result } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.submit("code", "production");
    });

    await waitFor(() => {
      expect(result.current.jobStatus).toBe("running");
    });

    act(() => {
      result.current.reset();
    });

    expect(result.current.logs).toBe("");
    expect(result.current.jobStatus).toBeNull();
    expect(result.current.report).toBeNull();
    expect(websocketService.unsubscribe).toHaveBeenCalled();
  });

  it("unsubscribes from websocket on unmount", () => {
    const { unmount } = renderHook(() => useRunCheck(), {
      wrapper: createWrapper(),
    });

    unmount();

    expect(websocketService.unsubscribe).toHaveBeenCalled();
  });
});
