import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../../test/test-utils";
import userEvent from "@testing-library/user-event";
import LoginPage from "./LoginPage";

vi.mock("../../hooks/useAuth");
vi.mock("../../services/api");

const { useAuth } = await import("../../hooks/useAuth");
const { authLogin } = await import("../../services/api");

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isLoading: false,
      invalidate: vi.fn(),
      logout: vi.fn(),
    });
  });

  it("renders login heading", () => {
    render(<LoginPage />);
    expect(screen.getByText("Log in to Shipr")).toBeInTheDocument();
  });

  it("shows email input and continue button initially", () => {
    render(<LoginPage />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^continue$/i })).toBeInTheDocument();
  });

  it("shows Google OAuth button", () => {
    render(<LoginPage />);
    expect(screen.getByRole("link", { name: /continue with google/i })).toBeInTheDocument();
  });

  it("shows GitHub OAuth button", () => {
    render(<LoginPage />);
    expect(screen.getByRole("link", { name: /continue with github/i })).toBeInTheDocument();
  });

  it("transitions to password step when email is submitted", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    const emailInput = screen.getByLabelText(/email/i);
    await user.type(emailInput, "test@example.com");
    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    });
  });
});
