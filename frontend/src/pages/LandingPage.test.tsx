import { describe, it, expect } from "vitest";
import { render, screen } from "../test/test-utils";
import LandingPage from "./LandingPage";

describe("LandingPage", () => {
  it("renders Shipr branding in navbar", () => {
    render(<LandingPage />);
    expect(screen.getByText("Shipr")).toBeInTheDocument();
  });

  it("renders hero heading with main messaging", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Ship fast/i)).toBeInTheDocument();
    expect(screen.getByText(/Stay confident/i)).toBeInTheDocument();
  });

  it("renders login and signup buttons in navbar", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start free/i })).toBeInTheDocument();
  });

  it("renders call-to-action buttons", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /get started — free/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see how it works/i })).toBeInTheDocument();
  });
});
