import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { saveCheck } from "../services/api";
import { useSaveCheck } from "./useSaveCheck";

vi.mock("../services/api");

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

describe("useSaveCheck", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a mutation object", () => {
    const { result } = renderHook(() => useSaveCheck(), {
      wrapper: createWrapper(),
    });

    expect(result.current.mutate).toBeDefined();
    expect(result.current.isPending).toBe(false);
  });

  it("calls saveCheck with the payload on mutate", async () => {
    const mockResponse = { hashId: "c1", id: 1 };
    vi.mocked(saveCheck).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useSaveCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.mutate({
        name: "My Check",
        script: "test('x', () => {})",
        environment: "production",
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(saveCheck).toHaveBeenCalledWith({
      name: "My Check",
      script: "test('x', () => {})",
      environment: "production",
    });
  });

  it("calls onSuccess callback when mutation succeeds", async () => {
    const mockResponse = { hashId: "c1", id: 1 };
    vi.mocked(saveCheck).mockResolvedValue(mockResponse);
    const onSuccess = vi.fn();

    const { result } = renderHook(() => useSaveCheck(onSuccess), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.mutate({
        name: "Test",
        script: "code",
        environment: "staging",
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onSuccess.mock.calls[0][0]).toEqual(mockResponse);
  });

  it("calls onError callback when mutation fails", async () => {
    const error = new Error("Save failed");
    vi.mocked(saveCheck).mockRejectedValue(error);
    const onError = vi.fn();

    const { result } = renderHook(() => useSaveCheck(undefined, onError), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.mutate({
        name: "Test",
        script: "code",
        environment: "production",
      });
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(onError).toHaveBeenCalled();
    expect(onError.mock.calls[0][0]).toEqual(error);
  });

  it("sets isPending to true during mutation", async () => {
    let resolvePromise: (v: any) => void;
    vi.mocked(saveCheck).mockReturnValue(
      new Promise((resolve) => {
        resolvePromise = resolve;
      }),
    );

    const { result } = renderHook(() => useSaveCheck(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.mutate({
        name: "Test",
        script: "code",
        environment: "production",
      });
    });

    await waitFor(() => {
      expect(result.current.isPending).toBe(true);
    });

    act(() => {
      resolvePromise!({ hashId: "c1", id: 1 });
    });

    await waitFor(() => {
      expect(result.current.isPending).toBe(false);
    });
  });
});
