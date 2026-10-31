import { describe, it, expect } from "vitest";
import { createMemoryKnowledgeCheck } from "./memory-client";
import { knowledgeCheckTypes } from "../knowledge-check-draft";
describe("development fixture, no backend", () => {
  it("pins Published while Draft moves, retains the replaced record and supports reload/delete", async () => {
    const memory = createMemoryKnowledgeCheck(); const source = memory.publish();
    const request = { source, types: [...knowledgeCheckTypes], difficulty: "MEDIUM" as const };
    const first = await memory.client.generate(request); memory.changeDraft();
    const next = await memory.client.regenerate(first.id, request);
    expect(next.id).not.toBe(first.id); expect(memory.retainedCount()).toBe(2);
    expect(next.items).toHaveLength(4);
    await expect(memory.client.load(first.id, source)).rejects.toMatchObject({ code: "DRAFT_REPLACED" });
    await memory.client.save(next.id, [], source);
    expect((await memory.client.load(next.id, source)).items).toEqual([]);
    await memory.client.delete(next.id, source);
    await expect(memory.client.load(next.id, source)).rejects.toMatchObject({ code: "UNKNOWN" });
  });
  it("rejects stale Draft and errors without inserting a record", async () => {
    const memory = createMemoryKnowledgeCheck(); const source = memory.draftSource(); memory.changeDraft();
    await expect(memory.client.generate({ source, types: ["SHORT_ANSWER"], difficulty: "EASY" })).rejects.toMatchObject({ code: "SOURCE_CHANGED" });
    memory.setFailure("AI_TIMEOUT");
    await expect(memory.client.generate({ source: memory.draftSource(), types: ["FLASHCARD"], difficulty: "EASY" })).rejects.toMatchObject({ code: "AI_TIMEOUT" });
    expect(memory.retainedCount()).toBe(0);
  });
});
