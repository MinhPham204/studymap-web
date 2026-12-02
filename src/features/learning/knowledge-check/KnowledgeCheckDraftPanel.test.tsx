// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KnowledgeCheckDraftPanel from "./KnowledgeCheckDraftPanel";
import {
  draftGroups, KnowledgeCheckClientError, knowledgeCheckTypes, validDraftItems,
  type KnowledgeCheckDraft, type KnowledgeCheckDraftClient, type KnowledgeCheckItem, type KnowledgeCheckSource,
} from "./knowledge-check-draft";

afterEach(cleanup);
const source: KnowledgeCheckSource = { roadmapId: "roadmap", nodeId: "node", kind: "DRAFT", revision: "r7" };
function draft(): KnowledgeCheckDraft {
  return {
    id: "draft-1", source: { ...source }, items: knowledgeCheckTypes.map((type) => {
      const choice = type === "MULTIPLE_CHOICE" || type === "TRUE_FALSE";
      return { id: type, type, prompt: `Prompt ${type}`, answer: choice ? "a" : `Answer ${type}`,
        explanation: "From the lesson", options: choice ? [{ id: "a", text: "Yes", correct: true }, { id: "b", text: "No", correct: false }] : [] };
    }),
  };
}
function client() {
  let stored = draft();
  return {
    generate: vi.fn<Parameters<KnowledgeCheckDraftClient["generate"]>, ReturnType<KnowledgeCheckDraftClient["generate"]>>().mockImplementation(async () => structuredClone(stored)),
    regenerate: vi.fn<Parameters<KnowledgeCheckDraftClient["regenerate"]>, ReturnType<KnowledgeCheckDraftClient["regenerate"]>>().mockImplementation(async () => {
      stored = { ...draft(), id: "draft-2" }; return structuredClone(stored);
    }),
    load: vi.fn<Parameters<KnowledgeCheckDraftClient["load"]>, ReturnType<KnowledgeCheckDraftClient["load"]>>().mockImplementation(async () => structuredClone(stored)),
    save: vi.fn<Parameters<KnowledgeCheckDraftClient["save"]>, ReturnType<KnowledgeCheckDraftClient["save"]>>().mockImplementation(async (_id, items) => {
      stored = { ...stored, items: structuredClone(items) }; return structuredClone(stored);
    }),
    delete: vi.fn<Parameters<KnowledgeCheckDraftClient["delete"]>, ReturnType<KnowledgeCheckDraftClient["delete"]>>().mockResolvedValue(undefined),
  };
}
async function generate() {
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByText("Private draft · Not published");
}
const mount = (api = client()) => {
  const view = render(<KnowledgeCheckDraftPanel source={source} client={api} contextKey="teacher-a" />);
  return { api, ...view };
};

describe("Knowledge check draft prototype with injected adapter", () => {
  it("requests all four types and chosen difficulty, shows answers and server source", async () => {
    const { api } = mount();
    fireEvent.change(screen.getByLabelText("Difficulty"), { target: { value: "HARD" } });
    await generate();
    expect(api.generate).toHaveBeenCalledWith({ source, types: [...knowledgeCheckTypes], counts: { MULTIPLE_CHOICE: 1, TRUE_FALSE: 1, SHORT_ANSWER: 1, FLASHCARD: 1 }, difficulty: "HARD" });
    expect(screen.getByLabelText("Suggested answer")).toHaveProperty("value", "Answer SHORT_ANSWER");
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Answer FLASHCARD");
    expect(screen.getByText(/Lesson source: Current lesson draft/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /publish|xuất bản/i })).toBeNull();
  });

  it("enforces ten total and sends selected counts", async () => {
    const api = client();
    api.generate.mockImplementation(async (request) => ({ id: "many", source, items: request.types.flatMap((type) =>
      Array.from({ length: request.counts?.[type] ?? 1 }, (_, index) => ({ ...draft().items.find((item) => item.type === type)!, id: `${type}-${index}` }))) }));
    mount(api);
    fireEvent.change(screen.getByLabelText("Multiple choice count"), { target: { value: "8" } });
    expect(screen.getByRole("button", { name: "Generate questions" })).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Multiple choice count"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    await screen.findByText("Private draft · Not published");
    expect(api.generate.mock.calls[0]?.[0].counts?.MULTIPLE_CHOICE).toBe(7);
    expect(screen.getByText("Quiz · 9")).toBeTruthy();
  });

  it("sends a flashcard count and rejects a short result", async () => {
    const api = client();
    api.generate.mockResolvedValue({ ...draft(), items: [draft().items[3]!] });
    render(<KnowledgeCheckDraftPanel source={source} client={api} contextKey="teacher" allowedTypes={["FLASHCARD"]} />);
    fireEvent.change(screen.getByLabelText("Flashcard count"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate flashcards" }));
    await screen.findByRole("alert");
    expect(api.generate.mock.calls[0]?.[0].counts).toEqual({ FLASHCARD: 2 });
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
  });

  it("enforces the same limit on regeneration and keeps the existing draft on a bad result", async () => {
    const api = client(); mount(api); await generate();
    fireEvent.click(screen.getByText("Regeneration settings"));
    fireEvent.change(screen.getByLabelText("Flashcard count"), { target: { value: "8" } });
    expect(screen.getByRole("button", { name: "Regenerate" })).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Flashcard count"), { target: { value: "2" } });
    api.regenerate.mockResolvedValueOnce({ ...draft(), id: "draft-2" });
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await screen.findByRole("alert");
    expect(api.regenerate.mock.calls[0]?.[1].counts?.FLASHCARD).toBe(2);
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Answer FLASHCARD");
  });

  it("does not allow generation when no type is selected", () => {
    const { api } = mount();
    screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    expect(api.generate).not.toHaveBeenCalled();
  });

  it("saves edits and item removal and reloads the saved snapshot", async () => {
    const { api } = mount(); await generate();
    fireEvent.change(screen.getByLabelText("Suggested answer"), { target: { value: "Edited answer" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove Multiple choice 1" }));
    expect(screen.getByRole("status").textContent).toContain("Unsaved changes");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Changes saved.");
    expect(api.save.mock.calls[0]?.[1]).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await screen.findByText("Draft reloaded.");
    expect(screen.getByLabelText("Suggested answer")).toHaveProperty("value", "Edited answer");
  });

  it("keeps unsaved edits on failure and supports retry without leaking raw errors", async () => {
    const api = client(); api.save.mockRejectedValueOnce(new KnowledgeCheckClientError("STORE_FAILED"));
    mount(api); await generate();
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Edited back" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Edited back");
    expect(screen.queryByText("Changes saved.")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Unsaved changes");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Changes saved.");
  });

  it("rejects invalid edits without calling save", async () => {
    const { api } = mount(); await generate();
    fireEvent.change(screen.getByLabelText("Suggested answer"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("alert");
    expect(api.save).not.toHaveBeenCalled();
  });

  it.each(["SOURCE_EMPTY", "SOURCE_CHANGED", "AI_TIMEOUT", "INVALID_AI_RESPONSE", "FORBIDDEN", "INSUFFICIENT_CREDITS"] as const)("shows %s as failure, never valid generated content", async (code) => {
    const api = client(); api.generate.mockRejectedValue(new KnowledgeCheckClientError(code));
    mount(api); fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
  });

  it("does not render untrusted provider error text", async () => {
    const api = client(); api.generate.mockRejectedValue(new Error("private prompt / token"));
    mount(api); fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    await screen.findByRole("alert");
    expect(screen.queryByText(/private prompt/)).toBeNull();
  });

  it("rejects a generated result for another revision", async () => {
    const api = client(); api.generate.mockResolvedValue({ ...draft(), source: { ...source, revision: "r8" } });
    mount(api); fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
  });

  it("rejects a save response for a different draft and retains dirty edits", async () => {
    const api = client(); api.save.mockResolvedValue({ ...draft(), id: "another-draft" });
    mount(api); await generate();
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Unsaved" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Unsaved");
    expect(screen.getByRole("status").textContent).toContain("Unsaved changes");
  });

  it("ignores an old in-flight response after the source or authenticated context changes", async () => {
    const api = client(); let resolve!: (value: KnowledgeCheckDraft) => void;
    api.generate.mockImplementation(() => new Promise((done) => { resolve = done; }));
    const view = mount(api); fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    view.rerender(<KnowledgeCheckDraftPanel source={{ ...source, revision: "r8" }} client={api} contextKey="teacher-b" />);
    await act(async () => resolve(draft()));
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
    expect(screen.getByText(/Lesson source: Current lesson draft/)).toBeTruthy();
  });

  it("preserves the current draft when reload fails and deletes only after success", async () => {
    const api = client(); api.load.mockRejectedValueOnce(new KnowledgeCheckClientError("STORE_FAILED"));
    api.delete.mockRejectedValueOnce(new KnowledgeCheckClientError("STORE_FAILED"));
    mount(api); await generate();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Back")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete draft" }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Back")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete draft" }));
    await screen.findByText("Draft deleted.");
    expect(screen.queryByLabelText("Back")).toBeNull();
  });

  it("renders generated markup as text, never HTML", async () => {
    const api = client(); const response = draft();
    response.items[0]!.prompt = "<img src=x onerror=alert(1)>";
    api.generate.mockResolvedValue(response); mount(api); await generate();
    expect(screen.getAllByLabelText("Question")[0]).toHaveProperty("value", "<img src=x onerror=alert(1)>");
    expect(document.querySelector("img")).toBeNull();
  });

  it("rejects ambiguous choice payloads and duplicate IDs before editing", () => {
    const items = draft().items;
    const item = items[0]!;
    const ambiguous: KnowledgeCheckItem = { ...item, options: item.options.map((option) => ({ ...option, correct: true })) };
    expect(validDraftItems([ambiguous])).toBe(false);
    expect(validDraftItems([item, item])).toBe(false);
    expect(validDraftItems([{ ...item, answer: "not-an-option" }])).toBe(false);
  });

  it("reviews quiz and flashcards separately without forcing a D02 default", async () => {
    mount(); await generate();
    expect(screen.getByRole("region", { name: "Quiz" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Flashcard set" })).toBeTruthy();
    const groups = draftGroups(draft().items);
    expect(groups.map((group) => group.items.length)).toEqual([3, 1]);
    expect(groups.every((group) => group.requiredDefault === null)).toBe(true);
    expect(draftGroups(draft().items.filter((item) => item.type === "FLASHCARD"))).toHaveLength(1);
  });

  it("regenerates a distinct saved draft with the previous ID and uses the new ID on reload", async () => {
    const { api } = mount(); await generate();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await screen.findByText("New draft saved. The previous draft has been replaced.");
    expect(api.regenerate).toHaveBeenCalledWith("draft-1", { source, types: [...knowledgeCheckTypes], counts: { MULTIPLE_CHOICE: 1, TRUE_FALSE: 1, SHORT_ANSWER: 1, FLASHCARD: 1 }, difficulty: "MEDIUM" });
    expect(api.generate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await screen.findByText("Draft reloaded.");
    expect(api.load).toHaveBeenCalledWith("draft-2", source);
  });

  it("requires explicit confirmation for dirty regeneration and allows keeping edits", async () => {
    const { api } = mount(); await generate();
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Unsaved back" } });
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    expect(screen.getByRole("group", { name: "Confirm regeneration" })).toBeTruthy();
    expect(api.regenerate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Unsaved back");
    expect(screen.queryByRole("group", { name: "Confirm regeneration" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard edits and regenerate" }));
    await screen.findByText("New draft saved. The previous draft has been replaced.");
    expect(api.regenerate).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Answer FLASHCARD");
  });

  it.each(["AI_TIMEOUT", "STORE_FAILED", "CONFLICT", "SOURCE_CHANGED", "INSUFFICIENT_CREDITS"] as const)("preserves dirty content and old draft ID on regenerate %s", async (code) => {
    const api = client(); api.regenerate.mockRejectedValueOnce(new KnowledgeCheckClientError(code));
    mount(api); await generate();
    fireEvent.change(screen.getByLabelText("Back"), { target: { value: "Unsaved back" } });
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard edits and regenerate" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Back")).toHaveProperty("value", "Unsaved back");
    expect(screen.getByRole("status").textContent).toContain("Unsaved changes");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Changes saved.");
    expect(api.save.mock.calls[0]?.[0]).toBe("draft-1");
  });

  it("rejects regeneration returning the old draft ID and keeps the current content", async () => {
    const api = client(); api.regenerate.mockResolvedValue(draft());
    mount(api); await generate();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("New draft saved. The previous draft has been replaced.")).toBeNull();
    expect(screen.getByLabelText("Back")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await screen.findByText("Draft reloaded.");
    expect(api.load).toHaveBeenCalledWith("draft-1", source);
  });

  it("saves and reloads a completely empty draft without publishing", async () => {
    const { api } = mount(); await generate();
    screen.getAllByRole("button", { name: /^Remove (Multiple choice|True \/ false|Short answer|Flashcard) \d/ }).forEach((button) => fireEvent.click(button));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Changes saved.");
    expect(api.save.mock.calls[0]?.[1]).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await screen.findByText("Draft reloaded.");
    expect(screen.getByText("This draft has no items.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Quiz" })).toBeNull();
    expect(screen.queryByRole("button", { name: /xuất bản/i })).toBeNull();
  });

  it("ignores an in-flight replacement when the context changes", async () => {
    const api = client(); let resolve!: (value: KnowledgeCheckDraft) => void;
    api.regenerate.mockImplementation(() => new Promise((done) => { resolve = done; }));
    const view = mount(api); await generate();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    view.rerender(<KnowledgeCheckDraftPanel source={source} client={api} contextKey="teacher-b" />);
    await act(async () => resolve({ ...draft(), id: "draft-2" }));
    expect(screen.queryByText("Private draft · Not published")).toBeNull();
    expect(screen.queryByText("New draft saved. The previous draft has been replaced.")).toBeNull();
  });
});

it("requires saving edits before Done and keeps the editor open on save failure",async()=>{
 const api=client(); const done=vi.fn();
 render(<KnowledgeCheckDraftPanel source={source} client={api} contextKey="done-test" initialDraft={draft()} onDone={done} />);
 const finish=screen.getByRole("button",{name:"Done"}) as HTMLButtonElement;
 expect(finish.disabled).toBe(false);
 fireEvent.change(screen.getAllByLabelText("Question")[0],{target:{value:"Edited question"}});
 expect(finish.disabled).toBe(true);
 api.save.mockRejectedValueOnce(new KnowledgeCheckClientError("STORE_FAILED"));
 fireEvent.click(screen.getByRole("button",{name:"Save changes"})); await screen.findByRole("alert");
 expect(finish.disabled).toBe(true); expect(done).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Save changes"})); await screen.findByText("Changes saved.");
 fireEvent.click(finish); expect(done).toHaveBeenCalledOnce();
});
