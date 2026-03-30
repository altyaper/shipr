import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { render } from "../test/test-utils";
import { Route, Routes } from "react-router-dom";
import SettingsLayout from "./SettingsLayout";

describe("SettingsLayout", () => {
  it("shows 'Settings' header text", () => {
    render(
      <Routes>
        <Route path="/" element={<SettingsLayout />} />
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("has 'General' nav item", () => {
    render(
      <Routes>
        <Route path="/" element={<SettingsLayout />} />
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.getByText("General")).toBeInTheDocument();
  });

  it("has 'API Keys' nav item", () => {
    render(
      <Routes>
        <Route path="/" element={<SettingsLayout />} />
      </Routes>,
      { initialEntries: ["/"] }
    );

    expect(screen.getByText("API Keys")).toBeInTheDocument();
  });

  it("renders Outlet content", () => {
    render(
      <Routes>
        <Route path="/app/settings" element={<SettingsLayout />}>
          <Route path="general" element={<div>General Settings Content</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/app/settings/general"] }
    );

    expect(screen.getByText("General Settings Content")).toBeInTheDocument();
  });

  it("navigates to General when clicked", async () => {
    render(
      <Routes>
        <Route path="/app/settings" element={<SettingsLayout />}>
          <Route path="general" element={<div>General Page</div>} />
          <Route path="api-keys" element={<div>API Keys Page</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/app/settings/api-keys"] }
    );

    screen.getByText("General").click();

    await waitFor(() => {
      expect(screen.getByText("General Page")).toBeInTheDocument();
    });
  });

  it("navigates to API Keys when clicked", async () => {
    render(
      <Routes>
        <Route path="/app/settings" element={<SettingsLayout />}>
          <Route path="general" element={<div>General Page</div>} />
          <Route path="api-keys" element={<div>API Keys Page</div>} />
        </Route>
      </Routes>,
      { initialEntries: ["/app/settings/general"] }
    );

    screen.getByText("API Keys").click();

    await waitFor(() => {
      expect(screen.getByText("API Keys Page")).toBeInTheDocument();
    });
  });
});
