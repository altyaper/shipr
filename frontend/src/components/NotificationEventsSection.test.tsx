import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "../test/test-utils";
import NotificationEventsSection, { DEFAULT_NOTIFICATION_EVENTS } from "./NotificationEventsSection";

describe("NotificationEventsSection", () => {
  it("renders all three checkboxes", () => {
    const onChange = vi.fn();
    const value = { recovery: false, degradation: false, failure: false };
    render(<NotificationEventsSection value={value} onChange={onChange} />);

    expect(screen.getByText("A check fails")).toBeInTheDocument();
    expect(screen.getByText("A check degrades")).toBeInTheDocument();
    expect(screen.getByText("A check recovers")).toBeInTheDocument();
  });

  it("reflects the current value state", () => {
    const onChange = vi.fn();
    const value = { recovery: true, degradation: false, failure: true };
    render(<NotificationEventsSection value={value} onChange={onChange} />);

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[0]).toBeChecked(); // failure
    expect(checkboxes[1]).not.toBeChecked(); // degradation
    expect(checkboxes[2]).toBeChecked(); // recovery
  });

  it("calls onChange with toggled failure when failure checkbox is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const value = { recovery: false, degradation: false, failure: false };
    render(<NotificationEventsSection value={value} onChange={onChange} />);

    const failureCheckbox = screen.getByRole("checkbox", { name: /a check fails/i });
    await user.click(failureCheckbox);

    expect(onChange).toHaveBeenCalledWith({
      recovery: false,
      degradation: false,
      failure: true,
    });
  });

  it("calls onChange with toggled degradation when degradation checkbox is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const value = { recovery: true, degradation: false, failure: true };
    render(<NotificationEventsSection value={value} onChange={onChange} />);

    const degradationCheckbox = screen.getByRole("checkbox", { name: /a check degrades/i });
    await user.click(degradationCheckbox);

    expect(onChange).toHaveBeenCalledWith({
      recovery: true,
      degradation: true,
      failure: true,
    });
  });

  it("calls onChange with toggled recovery when recovery checkbox is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const value = { recovery: true, degradation: false, failure: false };
    render(<NotificationEventsSection value={value} onChange={onChange} />);

    const recoveryCheckbox = screen.getByRole("checkbox", { name: /a check recovers/i });
    await user.click(recoveryCheckbox);

    expect(onChange).toHaveBeenCalledWith({
      recovery: false,
      degradation: false,
      failure: false,
    });
  });

  it("exports DEFAULT_NOTIFICATION_EVENTS with correct values", () => {
    expect(DEFAULT_NOTIFICATION_EVENTS).toEqual({
      recovery: true,
      degradation: false,
      failure: true,
    });
  });
});
