import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import NodeLearningActions from "./NodeLearningActions";

afterEach(cleanup);

it("keeps quiz and completion as separate actions and allows undo", () => {
  const quiz = vi.fn(), complete = vi.fn();
  const view = render(<NodeLearningActions completed={false} onQuiz={quiz} onComplete={complete} />);
  fireEvent.click(screen.getByRole("button", { name: "Làm quiz" }));
  expect(quiz).toHaveBeenCalledOnce();
  expect(complete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Đánh dấu đã hoàn thành" }));
  expect(complete).toHaveBeenCalledOnce();
  view.rerender(<NodeLearningActions completed onQuiz={quiz} onComplete={complete} />);
  fireEvent.click(screen.getByRole("button", { name: "✓ Đã hoàn thành" }));
  expect(complete).toHaveBeenCalledTimes(2);
});

it("prevents repeated mutations while saving", () => {
  const complete = vi.fn();
  render(<NodeLearningActions completed={false} busy onQuiz={vi.fn()} onComplete={complete} />);
  fireEvent.click(screen.getByRole("button", { name: "Đang lưu…" }));
  expect(complete).not.toHaveBeenCalled();
});
