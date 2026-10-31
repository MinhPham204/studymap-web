// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import KnowledgeCheckDemo from "./KnowledgeCheckDemo";
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("lets the user generate four types, pin a Published fixture, move Draft and generate from pinned source", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<KnowledgeCheckDemo />);
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByText("Draft saved automatically. Review the content below.");
  expect(screen.getByRole("heading", { name: /Quiz/ })).toBeTruthy(); expect(screen.getByRole("heading", { name: /Flashcard set/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Xuất bản snapshot giả" }));
  fireEvent.click(screen.getByRole("button", { name: "Giả lập nguồn Draft đổi" }));
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByText("Draft saved automatically. Review the content below.");
  expect(screen.getByText(/Nguồn đang chọn: PUBLISHED/)).toBeTruthy();
});
