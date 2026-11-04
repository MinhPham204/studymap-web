// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import KnowledgeCheckDraftPanel from "./KnowledgeCheckDraftPanel";
import type { KnowledgeCheckDraft, KnowledgeCheckDraftClient, KnowledgeCheckItem, KnowledgeCheckSource, KnowledgeCheckType } from "./knowledge-check-draft";

afterEach(cleanup);
const source: KnowledgeCheckSource = { roadmapId: "roadmap", nodeId: "node", kind: "DRAFT", revision: "r1" };
const types: KnowledgeCheckType[] = ["MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"];
const item = (type: KnowledgeCheckType, id: string): KnowledgeCheckItem => ({
  id, type, prompt: `Question ${id}`, answer: type === "SHORT_ANSWER" ? "Answer" : "a", explanation: "Explanation",
  options: type === "SHORT_ANSWER" ? [] : [{ id: "a", text: "Yes", correct: true }, { id: "b", text: "No", correct: false }],
});
const draft: KnowledgeCheckDraft = { id: "draft", source, items: types.map((type, i) => item(type, String(i))) };
function setup() {
  const client: KnowledgeCheckDraftClient = {
    generate: vi.fn().mockResolvedValue(draft), regenerate: vi.fn().mockRejectedValue(new Error("stub failure")),
    save: vi.fn().mockImplementation(async (_id, items) => ({ ...draft, items })),
    load: vi.fn().mockResolvedValue(draft), delete: vi.fn().mockResolvedValue(undefined),
  };
  render(<KnowledgeCheckDraftPanel source={source} contextKey="test" quizModal client={client} allowedTypes={types}
    renderPublication={(_, blocked) => <div>Publication stub: {blocked ? "blocked" : "ready"}</div>} />);
  return client;
}

it("configures, reviews one question at a time, saves and reaches publication", async () => {
  const client = setup();
  expect(screen.getByText("Total: 3 / 10 questions")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Generate 3 questions" }));
  await screen.findByText("Private draft · 3 questions");
  expect(client.generate).toHaveBeenCalledWith(expect.objectContaining({ counts: { MULTIPLE_CHOICE: 1, TRUE_FALSE: 1, SHORT_ANSWER: 1 } }));
  fireEvent.click(screen.getByRole("button", { name: "3. Short answer" }));
  fireEvent.change(screen.getByLabelText("Suggested answer"), { target: { value: "Updated answer" } });
  expect(screen.getByRole("button", { name: "Continue to publish" })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await screen.findByText("Changes saved.");
  fireEvent.click(screen.getByRole("button", { name: "Continue to publish" }));
  expect(screen.getByText("Publication stub: ready")).toBeTruthy();
});

it("prevents exceeding ten and retains edits when regeneration fails", async () => {
  const client = setup();
  fireEvent.change(screen.getByLabelText("Multiple choice count"), { target: { value: "9" } });
  expect(screen.getByRole("button", { name: "Generate 11 questions" })).toHaveProperty("disabled", true);
  fireEvent.change(screen.getByLabelText("Multiple choice count"), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate 3 questions" }));
  await screen.findByText("Private draft · 3 questions");
  fireEvent.click(screen.getByRole("button", { name: "3. Short answer" }));
  fireEvent.change(screen.getByLabelText("Suggested answer"), { target: { value: "Keep me" } });
  fireEvent.click(screen.getByRole("button", { name: "Regeneration settings" }));
  fireEvent.click(screen.getByRole("button", { name: "Regenerate 3 questions" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard edits and regenerate" }));
  await waitFor(() => expect(client.regenerate).toHaveBeenCalled());
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Back to review" }));
  expect(screen.getByLabelText("Suggested answer")).toHaveProperty("value", "Keep me");
});
