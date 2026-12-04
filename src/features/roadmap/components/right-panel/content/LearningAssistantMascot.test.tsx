import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import LearningAssistantMascot from "./LearningAssistantMascot";

it("renders the animated robot and opens its existing chat action accessibly", () => {
  const onClick = vi.fn();
  const { container } = render(<LearningAssistantMascot onClick={onClick} />);

  expect(screen.getByText("Ask me for help!")).toBeTruthy();
  const button = screen.getByRole("button", { name: "Ask me for help! Open AI chat" });
  expect(button.querySelector("svg")).toBeTruthy();
  expect(container.querySelector(".learning-mascot__wave-arm")).toBeTruthy();
  expect(container.querySelector(".learning-mascot__head")).toBeTruthy();
  expect(container.querySelector(".learning-mascot__float")).toBeTruthy();

  button.focus();
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledOnce();
});
