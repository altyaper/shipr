import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "../../test/test-utils";
import ResetPasswordPage from "./ResetPasswordPage";

vi.mock("../../services/api");
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useSearchParams: vi.fn(),
    useNavigate: vi.fn(),
  };
});

const { useSearchParams, useNavigate } = await import("react-router-dom");

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useNavigate).mockReturnValue(vi.fn());
  });

  it("shows error when no token is present", () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams(),
      vi.fn(),
    ]);

    render(<ResetPasswordPage />);
    expect(screen.getByText(/invalid reset link/i)).toBeInTheDocument();
  });

  it("renders set new password heading with valid token", () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);

    render(<ResetPasswordPage />);
    expect(screen.getByText("Set new password")).toBeInTheDocument();
  });

  it("shows new password input with valid token", () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);

    render(<ResetPasswordPage />);
    expect(screen.getByLabelText(/new password/i)).toBeInTheDocument();
  });

  it("shows reset button with valid token", () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);

    render(<ResetPasswordPage />);
    expect(screen.getByRole("button", { name: /reset password/i })).toBeInTheDocument();
  });
});
