import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "../test/test-utils";
import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";
import * as useAuthHook from "../hooks/useAuth";

vi.mock("../hooks/useAuth");

describe("Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuthHook.useAuth).mockReturnValue({
      user: {
        email: "test@test.com",
        hashId: "h1",
        avatarUrl: null,
      },
      isLoading: false,
      isAuthenticated: true,
      logout: vi.fn(),
      invalidate: vi.fn(),
    });
  });

  it("shows Shipr app name", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Shipr")).toBeInTheDocument();
  });

  it("shows nav section: Detect", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText(/detect/i)).toBeInTheDocument();
  });

  it("shows nav section: Communicate", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText(/communicate/i)).toBeInTheDocument();
  });

  it("shows nav section: Configuration", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText(/configuration/i)).toBeInTheDocument();
  });

  it("shows nav item: Checks", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Checks")).toBeInTheDocument();
  });

  it("shows nav item: Heartbeats", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Heartbeats")).toBeInTheDocument();
  });

  it("shows nav item: Events", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Events")).toBeInTheDocument();
  });

  it("shows nav item: Alerts", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Alerts")).toBeInTheDocument();
  });

  it("shows nav item: Environment Variables", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Environment Variables")).toBeInTheDocument();
  });

  it("shows user avatar when user exists", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    // Avatar should be rendered (using getInitials from email)
    const avatar = screen.getByText("TE"); // initials from "test@test.com"
    expect(avatar).toBeInTheDocument();
  });

  it("renders outlet content", () => {
    render(
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<div>Test Content</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getByText("Test Content")).toBeInTheDocument();
  });
});
