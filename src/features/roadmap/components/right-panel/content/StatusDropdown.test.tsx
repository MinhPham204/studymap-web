import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StatusDropdown from "./StatusDropdown";

afterEach(cleanup);
describe("learning completion authority", () => {
  it("lets the learner select DONE", () => {
    const change = vi.fn();
    render(<StatusDropdown initial="PENDING" onChange={change} />);
    fireEvent.click(screen.getByRole("button", { name: "Learning status: Pending" }));
    const done = screen.getByRole("button", { name: "Done" }) as HTMLButtonElement;
    expect(done.disabled).toBe(false);
    fireEvent.click(done);
    expect(change).toHaveBeenCalledWith("DONE");
  });
  it("continues displaying stored DONE status", () => {
    render(<StatusDropdown initial="DONE" />);
    expect(screen.getByRole("button", { name: "Learning status: Done" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Learning status: Done" }));
    expect((screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(false);
  });
  it("still allows non-completion statuses", () => {
    const change = vi.fn();
    render(<StatusDropdown onChange={change} />);
    for (const label of ["In Progress", "Skip", "Pending"]) {
      fireEvent.click(screen.getByRole("button", { name: /Learning status:/ }));
      fireEvent.click(screen.getByRole("button", { name: label }));
    }
    expect(change.mock.calls).toEqual([["IN_PROGRESS"], ["SKIP"], ["PENDING"]]);
  });
  it("refreshes the displayed status from saved server data", () => {
    const view = render(<StatusDropdown initial="PENDING" />);
    view.rerender(<StatusDropdown initial="DONE" />);
    expect(screen.getByRole("button", { name: "Learning status: Done" })).toBeTruthy();
  });
});
