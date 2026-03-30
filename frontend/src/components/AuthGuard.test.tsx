import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { render } from "../test/test-utils";
import { Route, Routes } from "react-router-dom";
import AuthGuard from "./AuthGuard";

vi.mock("../hooks/useAuth");

const { useAuth } = await import("../hooks/useAuth");

describe("AuthGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading spinner when isLoading is true", () => {
    vi.mocked(useAuth).mockReturnValue({
      isLoading: true,
      isAuthenticated: false,
      user: null,
      login: vi.fn(),
      logout: vi.fn(),
    });

    render(<AuthGuard />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("redirects to /auth/login when not authenticated", () => {
    vi.mocked(useAuth).mockReturnValue({
      isLoading: false,
      isAuthenticated: false,
      user: null,
      login: vi.fn(),
      logout: vi.fn(),
    });

    render(
      <Routes>
        <Route path="/" element={<AuthGuard />} />
        <Route path="/auth/login" element={<div>Login Page</div>} />
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("renders Outlet when authenticated", () => {
    vi.mocked(useAuth).mockReturnValue({
      isLoading: false,
      isAuthenticated: true,
      user: { id: 1, email: "test@example.com" },
      login: vi.fn(),
      logout: vi.fn(),
    });

    render(
      <Routes>
        <Route path="/" element={<AuthGuard />}>
          <Route index element={<div>Protected Content</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("does not show loading spinner when authenticated", () => {
    vi.mocked(useAuth).mockReturnValue({
      isLoading: false,
      isAuthenticated: true,
      user: { id: 1, email: "test@example.com" },
      login: vi.fn(),
      logout: vi.fn(),
    });

    render(
      <Routes>
        <Route path="/" element={<AuthGuard />}>
          <Route index element={<div>Content</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
