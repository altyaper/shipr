import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../../test/test-utils";
import userEvent from "@testing-library/user-event";
import ForgotPasswordPage from "./ForgotPasswordPage";

vi.mock("../../services/api");

const { authForgotPassword } = await import("../../services/api");

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authForgotPassword).mockResolvedValue(undefined);
  });

  it("renders reset password heading", () => {
    render(<ForgotPasswordPage />);
    expect(screen.getByText("Reset your password")).toBeInTheDocument();
  });

  it("shows email input", () => {
    render(<ForgotPasswordPage />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });

  it("shows submit button", () => {
    render(<ForgotPasswordPage />);
    expect(screen.getByRole("button", { name: /send reset link/i })).toBeInTheDocument();
  });

  it("shows success message after submitting email", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    await user.type(emailInput, "test@example.com");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    await waitFor(() => {
      expect(screen.getByText("Check your email")).toBeInTheDocument();
    });
  });
});
