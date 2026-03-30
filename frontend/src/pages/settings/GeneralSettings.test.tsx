import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "../../test/test-utils";
import GeneralSettings from "./GeneralSettings";

vi.mock("../../hooks/useAuth");
vi.mock("../../services/api");

const { useAuth } = await import("../../hooks/useAuth");

describe("GeneralSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 1,
        hashId: "abc123",
        email: "test@example.com",
        emailConfirmed: true,
      },
      isLoading: false,
      invalidate: vi.fn(),
      logout: vi.fn(),
    });
  });

  it("renders general settings heading", () => {
    render(<GeneralSettings />);
    expect(screen.getByText("General")).toBeInTheDocument();
  });

  it("shows user email from auth context", () => {
    render(<GeneralSettings />);
    expect(screen.getByText("test@example.com")).toBeInTheDocument();
  });

  it("shows account information section", () => {
    render(<GeneralSettings />);
    expect(screen.getByText("Account Information")).toBeInTheDocument();
  });

  it("shows danger zone section with delete account button", () => {
    render(<GeneralSettings />);
    expect(screen.getByText("Danger Zone")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete account/i })).toBeInTheDocument();
  });
});
