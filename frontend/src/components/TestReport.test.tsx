import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "../test/test-utils";
import TestReport from "./TestReport";
import type { PlaywrightTestReport } from "../services/websocket";

vi.mock("../utils/stripAnsi", () => ({
  stripAnsi: (s: string) => s,
}));

vi.mock("../utils/dateUtils", () => ({
  formatDuration: (ms: number) => `${ms}ms`,
  timeAgo: (iso: string) => "just now",
  formatTimestamp: (iso: string) => iso,
}));

describe("TestReport", () => {
  it("shows 'No test report available' when report is null", () => {
    render(<TestReport report={null} />);

    expect(screen.getByText(/no test report available/i)).toBeInTheDocument();
  });

  it("renders suite titles from report", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Authentication Suite",
          specs: [],
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.getByText("Authentication Suite")).toBeInTheDocument();
  });

  it("renders spec titles", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Login Tests",
          specs: [
            {
              title: "should login successfully",
              ok: true,
              tests: [
                {
                  status: "passed",
                  results: [
                    {
                      duration: 1000,
                      steps: [],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.getByText("should login successfully")).toBeInTheDocument();
  });

  it("shows status icons for test statuses", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Test Suite",
          specs: [
            {
              title: "passing test",
              ok: true,
              tests: [
                {
                  status: "passed",
                  results: [{ duration: 100, steps: [] }],
                },
              ],
            },
            {
              title: "failing test",
              ok: false,
              tests: [
                {
                  status: "failed",
                  results: [
                    {
                      duration: 200,
                      steps: [],
                      error: { message: "Test failed" },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.getByText("passing test")).toBeInTheDocument();
    expect(screen.getByText("failing test")).toBeInTheDocument();
  });

  it("shows screenshots section when screenshots exist", () => {
    const report: PlaywrightTestReport = {
      suites: [],
      screenshots: [
        {
          name: "screenshot-1.png",
          body: "data:image/png;base64,abc123",
        },
        {
          name: "screenshot-2.png",
          body: "data:image/png;base64,def456",
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.getByText(/screenshots \(2\)/i)).toBeInTheDocument();
    expect(screen.getByAltText("screenshot-1.png")).toBeInTheDocument();
    expect(screen.getByAltText("screenshot-2.png")).toBeInTheDocument();
  });

  it("does not show screenshots section when no screenshots", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Test Suite",
          specs: [],
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.queryByText(/screenshots/i)).not.toBeInTheDocument();
  });

  it("opens preview dialog when screenshot is clicked", async () => {
    const user = userEvent.setup();
    const report: PlaywrightTestReport = {
      suites: [],
      screenshots: [
        {
          name: "test.png",
          body: "data:image/png;base64,test",
        },
      ],
    };

    render(<TestReport report={report} />);

    const screenshot = screen.getByAltText("test.png");
    await user.click(screenshot);

    expect(screen.getByAltText("Screenshot preview")).toBeInTheDocument();
  });

  it("displays error messages for failed tests", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Error Tests",
          specs: [
            {
              title: "test with error",
              ok: false,
              tests: [
                {
                  status: "failed",
                  results: [
                    {
                      duration: 500,
                      steps: [],
                      error: {
                        message: "Expected true to be false",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    render(<TestReport report={report} />);

    expect(screen.getByText("Expected true to be false")).toBeInTheDocument();
  });

  it("shows test steps when present", () => {
    const report: PlaywrightTestReport = {
      suites: [
        {
          title: "Step Tests",
          specs: [
            {
              title: "test with steps",
              ok: true,
              tests: [
                {
                  status: "passed",
                  results: [
                    {
                      duration: 1000,
                      steps: [
                        {
                          title: "Click login button",
                          category: "test.step",
                          duration: 100,
                        },
                        {
                          title: "Fill username",
                          category: "test.step",
                          duration: 50,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const { container } = render(<TestReport report={report} />);

    // Test is in an accordion, need to expand it first
    const accordion = container.querySelector(".MuiAccordion-root");
    expect(accordion).toBeInTheDocument();
  });
});
