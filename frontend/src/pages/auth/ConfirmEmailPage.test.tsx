import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../../test/test-utils";
import ConfirmEmailPage from "./ConfirmEmailPage";

vi.mock("../../services/api");
vi.mock("../../hooks/useAuth");
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useSearchParams: vi.fn(),
    useNavigate: vi.fn(),
  };
});

const { authConfirmEmail } = await import("../../services/api");
const { useAuth } = await import("../../hooks/useAuth");
const { useSearchParams, useNavigate } = await import("react-router-dom");

describe("ConfirmEmailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useNavigate).mockReturnValue(vi.fn());
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isLoading: false,
      invalidate: vi.fn(),
      logout: vi.fn(),
    });
  });

  it("shows loading spinner initially with valid token", () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);
    vi.mocked(authConfirmEmail).mockReturnValue(new Promise(() => {})); // never resolves

    render(<ConfirmEmailPage />);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByText("Confirming your email...")).toBeInTheDocument();
  });

  it("calls authConfirmEmail with token from URL", async () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);
    vi.mocked(authConfirmEmail).mockResolvedValue({ redirect: "/app" });

    render(<ConfirmEmailPage />);

    await waitFor(() => {
      expect(authConfirmEmail).toHaveBeenCalledWith("test-token");
    });
  });

  it("shows error when token is missing", async () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams(),
      vi.fn(),
    ]);

    render(<ConfirmEmailPage />);

    await waitFor(() => {
      expect(screen.getByText(/invalid confirmation link/i)).toBeInTheDocument();
    });
  });

  it("shows success message when confirmation succeeds", async () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams({ token: "test-token" }),
      vi.fn(),
    ]);
    vi.mocked(authConfirmEmail).mockResolvedValue({ redirect: "/app" });

    render(<ConfirmEmailPage />);

    await waitFor(() => {
      expect(screen.getByText(/email confirmed/i)).toBeInTheDocument();
    });
  });
});
