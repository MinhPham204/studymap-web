import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ClassStudentRoster from "./ClassStudentRoster";
const students = Array.from({ length: 12 }, (_, index) => ({
  userId: "s" + index, displayName: "Student " + String(index + 1).padStart(2, "0"), joinedAt: "2026-11-01T00:00:00Z",
}));
afterEach(cleanup);
it("paginates actual roster data and resets to page one for a search", () => {
  render(<ClassStudentRoster students={students} count={12} owner busy={false} onRemove={vi.fn()}/>);
  expect(screen.getByText("Student 01")).toBeTruthy();
  expect(screen.queryByText("Student 11")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Next student page" }));
  expect(screen.getByText("Student 11")).toBeTruthy();
  expect(screen.queryByText("Student 01")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox", { name: "Search students" }), { target: { value: "student 01" } });
  expect(screen.getByText("Student 01")).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Student pages" })).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "unknown" } });
  expect(screen.getByText("No students match your search.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByText("Student 01")).toBeTruthy();
});
it("clamps pagination when the roster shrinks and preserves remove identity", () => {
  const remove = vi.fn();
  const view = render(<ClassStudentRoster students={students} count={12} owner busy={false} onRemove={remove}/>);
  fireEvent.click(screen.getByRole("button", { name: "Next student page" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Student 11" }));
  expect(remove).toHaveBeenCalledWith(students[10]);
  view.rerender(<ClassStudentRoster students={students.slice(0, 10)} count={10} owner busy={false} onRemove={remove}/>);
  expect(screen.getByText("Student 01")).toBeTruthy();
  expect(screen.getByText("Showing 1–10 of 10 students")).toBeTruthy();
});
it("keeps student view read-only and presents an empty roster", () => {
  const view = render(<ClassStudentRoster students={students} count={12} owner={false} busy={false} onRemove={vi.fn()}/>);
  expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  view.rerender(<ClassStudentRoster students={[]} count={0} owner={false} busy={false} onRemove={vi.fn()}/>);
  expect(screen.getByText("No students have joined yet.")).toBeTruthy();
});

it("uses the correct avatar and masked ID for students sharing a name and searches by ID", () => {
  const duplicates = [{ ...students[0], userId: "student-aaa", displayName: "Same name" }, { ...students[1], userId: "student-bbb", displayName: "Same name" }];
  const profiles = { "student-bbb": { avatarUrl: "/bbb.png" }, "student-aaa": { avatarUrl: "/aaa.png" } };
  const { container } = render(<ClassStudentRoster students={duplicates} profiles={profiles} count={2} owner={false} busy={false} onRemove={vi.fn()}/>);
  const a = screen.getByText("ID: •••aaa").closest("tr")!;
  const b = screen.getByText("ID: •••bbb").closest("tr")!;
  expect(a.textContent).not.toContain("student-aaa");
  expect(b.textContent).not.toContain("student-bbb");
  expect(a.querySelector("img")?.getAttribute("src")).toBe("/aaa.png");
  expect(b.querySelector("img")?.getAttribute("src")).toBe("/bbb.png");
  fireEvent.error(a.querySelector("img")!);
  expect(a.querySelector("img")).toBeNull();
  expect(a.textContent).toContain("SN");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "student-bbb" } });
  expect(screen.queryByText("ID: •••aaa")).toBeNull();
  expect(screen.getByText("ID: •••bbb")).toBeTruthy();
  expect(container.querySelector('img[src="/bbb.png"]')).toBeTruthy();
});
