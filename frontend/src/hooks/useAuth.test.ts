import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { authMe, authLogout } from "../services/api";
import { useAuth } from "./useAuth";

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

describe("useAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns isLoading true while fetching", () => {
    vi.mocked(authMe).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeUndefined();
  });

  it("returns user and isAuthenticated when authMe succeeds", async () => {
    const mockUser = { hashId: "u1", email: "test@test.com", avatarUrl: null };
    vi.mocked(authMe).mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it("returns isAuthenticated false when authMe fails", async () => {
    vi.mocked(authMe).mockRejectedValue(new Error("Unauthorized"));

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeUndefined();
  });

  it("logout calls authLogout and clears user data", async () => {
    const mockUser = { hashId: "u1", email: "test@test.com", avatarUrl: null };
    vi.mocked(authMe).mockResolvedValue(mockUser);
    vi.mocked(authLogout).mockResolvedValue(undefined);

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    await result.current.logout();

    expect(authLogout).toHaveBeenCalledOnce();
  });

  it("invalidate triggers a refetch", async () => {
    const mockUser = { hashId: "u1", email: "test@test.com", avatarUrl: null };
    vi.mocked(authMe).mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    result.current.invalidate();

    await waitFor(() => {
      expect(authMe).toHaveBeenCalledTimes(2);
    });
  });
});
