import { describe, it, expect, vi } from "vitest";
import { render, screen } from "../test/test-utils";
import userEvent from "@testing-library/user-event";
import NewAlertChannel from "./NewAlertChannel";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: vi.fn(),
  };
});

const { useNavigate } = await import("react-router-dom");

describe("NewAlertChannel", () => {
  it("renders add alert channel heading", () => {
    render(<NewAlertChannel />);
    expect(screen.getByText("Add Alert Channel")).toBeInTheDocument();
  });

  it("shows email channel option", () => {
    render(<NewAlertChannel />);
    expect(screen.getByText("Email")).toBeInTheDocument();
  });

  it("shows webhook channel option", () => {
    render(<NewAlertChannel />);
    expect(screen.getByText("Webhook")).toBeInTheDocument();
  });

  it("navigates to email channel form when email option is clicked", async () => {
    const mockNavigate = vi.fn();
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    const user = userEvent.setup();

    render(<NewAlertChannel />);

    const emailCard = screen.getByText("Email").closest("div[role='button']") ||
                      screen.getByText("Email").parentElement;
    if (emailCard) {
      await user.click(emailCard);
      expect(mockNavigate).toHaveBeenCalledWith("/app/alerts/channels/new/email");
    }
  });
});
