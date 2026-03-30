import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../../test/test-utils";
import userEvent from "@testing-library/user-event";
import SignupPage from "./SignupPage";

vi.mock("../../services/api");

const { authSignup } = await import("../../services/api");

describe("SignupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders create account heading", () => {
    render(<SignupPage />);
    expect(screen.getByText("Create your account")).toBeInTheDocument();
  });

  it("shows email input and continue button initially", () => {
    render(<SignupPage />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^continue$/i })).toBeInTheDocument();
  });

  it("shows link to login page", () => {
    render(<SignupPage />);
    expect(screen.getByRole("link", { name: /log in/i })).toBeInTheDocument();
  });

  it("transitions to password step when email is submitted", async () => {
    const user = userEvent.setup();
    render(<SignupPage />);

    const emailInput = screen.getByLabelText(/email/i);
    await user.type(emailInput, "test@example.com");
    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    });
  });
});
