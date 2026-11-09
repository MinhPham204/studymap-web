import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COPY_DRAFT_STORE, CopyWorkingCopyRepository, buildSaveCopyPayload, copyDraftKey, createWorkingCopy, decideUnsavedNavigation, isCopyDirty, isCopyPayloadValid, isWorkingCopyCurrent, localDraftErrorMessage, shouldWarnBeforeUnload, toCopyQuestionPayload } from "./copy-working-copy";

function makeIndexedDb() {
  const values = new Map<string, unknown>();
  const stores = new Set<string>();
  const database = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => { stores.add(name); return {}; },
    close: vi.fn(),
    transaction: () => {
      const transaction: Record<string, unknown> = {};
      transaction.objectStore = () => ({
        get: (key: string) => makeRequest(() => values.get(key)),
        put: (value: { key: string }) => makeRequest(() => { values.set(value.key, structuredClone(value)); return value.key; }),
        delete: (key: string) => makeRequest(() => { values.delete(key); return undefined; }),
      });
      return transaction;
    },
  };
  function makeRequest<T>(read: () => T) {
    const request: Record<string, unknown> = { result: undefined };
    queueMicrotask(() => {
      request.result = read();
      (request.onsuccess as (() => void) | undefined)?.();
      queueMicrotask(() => (request.__transaction as { oncomplete?: () => void } | undefined)?.oncomplete?.());
    });
    return request;
  }
  const indexedDB = {
    open: () => {
      const request: Record<string, unknown> = { result: database };
      queueMicrotask(() => {
        (request.onupgradeneeded as (() => void) | undefined)?.();
        (request.onsuccess as (() => void) | undefined)?.();
      });
      return request;
    },
  };
  const originalTransaction = database.transaction;
  database.transaction = (() => {
    const transaction = originalTransaction();
    const objectStore = transaction.objectStore as () => Record<string, unknown>;
    transaction.objectStore = () => {
      const store = objectStore();
      for (const method of ["get", "put", "delete"] as const) {
        const action = store[method] as (...args: unknown[]) => Record<string, unknown>;
        store[method] = (...args: unknown[]) => {
          const request = action(...args);
          request.__transaction = transaction;
          return request;
        };
      }
      return store;
    };
    return transaction;
  }) as typeof originalTransaction;
  return { indexedDB: indexedDB as unknown as IDBFactory, values, stores };
}

let fakeDb: ReturnType<typeof makeIndexedDb>;

beforeEach(() => {
  fakeDb = makeIndexedDb();
  vi.stubGlobal("indexedDB", fakeDb.indexedDB);
});

afterEach(() => { vi.unstubAllGlobals(); });

describe("content library working-copy model", () => {
  it("adapts all supported question types without losing their answers or options", () => {
    expect(toCopyQuestionPayload({ questionType: "MULTIPLE_CHOICE", questionText: "Pick", correctAnswer: "A",
      options: [{ optionText: "A", imageUrl: "image-a", isCorrect: true }, { optionText: "B", isCorrect: false }] })).toMatchObject({
      questionType: "MULTIPLE_CHOICE", correctAnswer: "A", options: [{ optionText: "A", imageUrl: "image-a", isCorrect: true }, { optionText: "B", isCorrect: false }],
    });
    expect(toCopyQuestionPayload({ questionType: "TRUE_FALSE", questionText: "True?", correctAnswer: "True",
      options: [{ optionText: "True", isCorrect: true }, { optionText: "False", isCorrect: false }] }).questionType).toBe("TRUE_FALSE");
    expect(toCopyQuestionPayload({ questionType: "SHORT_ANSWER", questionText: "Explain", correctAnswer: "Because" }))
      .toMatchObject({ questionType: "SHORT_ANSWER", correctAnswer: "Because", options: [] });
  });

  it("isolates drafts by asset type and source id", () => {
    expect(copyDraftKey("QUIZ", "asset-1")).not.toBe(copyDraftKey("FLASHCARD", "asset-1"));
    expect(copyDraftKey("QUIZ", "asset-1")).not.toBe(copyDraftKey("QUIZ", "asset-2"));
  });

  it("keeps a source snapshot separate from editable state and detects dirty changes", () => {
    const copy = createWorkingCopy("QUIZ", "quiz-1", { title: "Original", questions: [] }, new Date("2026-11-04T00:00:00Z"));
    expect(isCopyDirty(copy)).toBe(false);
    copy.workingPayload.title = "Edited";
    expect(copy.baseSnapshot.title).toBe("Original");
    expect(isCopyDirty(copy)).toBe(true);
  });

  it("builds type-specific save requests without carrying source placement or evidence", () => {
    const payload = { title: "  New copy  ", description: "Edited", assignmentType: "FILE_UPLOAD" as const,
      questions: [{ questionText: "Question", questionType: "MULTIPLE_CHOICE" as const, correctAnswer: "A", points: 1,
        options: [{ optionText: "A", isCorrect: true, orderIndex: 1 }] }],
      cards: [{ frontContent: "Front", backContent: "Back" }] };
    const request = buildSaveCopyPayload("QUIZ", "source-1", "request-1", payload);
    expect(request).toMatchObject({ type: "QUIZ", sourceAssetId: "source-1", requestId: "request-1", title: "New copy", questions: payload.questions });
    expect(request).not.toHaveProperty("assignmentType");
    expect(request).not.toHaveProperty("cards");
    expect(request).not.toHaveProperty("roadmapId");
    expect(request).not.toHaveProperty("allocationId");
    expect(request).not.toHaveProperty("attachment");
    expect(request).not.toHaveProperty("evidence");
    expect(request).not.toHaveProperty("results");
    payload.questions[0].questionText = "Changed after request";
    expect((request as { questions: Array<{ questionText: string }> }).questions[0].questionText).toBe("Question");
  });

  it("validates the content requirements for each copy editor", () => {
    expect(isCopyPayloadValid("ASSIGNMENT", { title: "Assignment", description: "", assignmentType: "TEXT_SUBMISSION" })).toBe(true);
    expect(isCopyPayloadValid("ASSIGNMENT", { title: "Assignment", description: "" })).toBe(false);
    expect(isCopyPayloadValid("FLASHCARD", { title: "Cards", description: "", cards: [{ frontContent: "Q", backContent: "A" }] })).toBe(true);
    expect(isCopyPayloadValid("FLASHCARD", { title: "Cards", description: "", cards: [{ frontContent: "", backContent: "A" }] })).toBe(false);
    expect(isCopyPayloadValid("QUIZ", { title: "Quiz", description: "", questions: [{ questionText: "Question", questionType: "MULTIPLE_CHOICE", correctAnswer: "A", points: 1, options: [{ optionText: "A", isCorrect: true, orderIndex: 1 }, { optionText: "B", isCorrect: false, orderIndex: 2 }] }] })).toBe(true);
    expect(isCopyPayloadValid("QUIZ", { title: "Quiz", description: "", questions: [{ questionText: "Question", questionType: "MULTIPLE_CHOICE", correctAnswer: "A", points: 1, options: [{ optionText: "A", isCorrect: true, orderIndex: 1 }] }] })).toBe(false);
    expect(isCopyPayloadValid("QUIZ", { title: "Quiz", description: "", questions: [] })).toBe(false);
    expect(isCopyPayloadValid("QUIZ", { title: "Quiz", description: "", questions: [{ questionText: "Q", questionType: "SHORT_ANSWER", correctAnswer: "A", points: 1, options: [] }] })).toBe(true);
  });

  it("rejects stale version and mismatched type drafts during recovery", () => {
    const copy = createWorkingCopy("FLASHCARD", "set-1", { title: "Cards" });
    expect(isWorkingCopyCurrent(copy, "FLASHCARD", "set-1")).toBe(true);
    expect(isWorkingCopyCurrent({ ...copy, schemaVersion: -1 }, "FLASHCARD", "set-1")).toBe(false);
    expect(isWorkingCopyCurrent(copy, "QUIZ", "set-1")).toBe(false);
    expect(isWorkingCopyCurrent(copy, "FLASHCARD", "set-2")).toBe(false);
  });

  it("saves, resumes, isolates, and deletes IndexedDB drafts", async () => {
    const quizDraft = createWorkingCopy("QUIZ", "shared-id", { title: "Quiz", description: "" });
    quizDraft.workingPayload.title = "Edited quiz";
    const flashcardDraft = createWorkingCopy("FLASHCARD", "shared-id", { title: "Cards", description: "" });

    await CopyWorkingCopyRepository.put(quizDraft);
    await CopyWorkingCopyRepository.put(flashcardDraft);
    expect(fakeDb.stores.has(COPY_DRAFT_STORE)).toBe(true);
    await expect(CopyWorkingCopyRepository.get("QUIZ", "shared-id")).resolves.toMatchObject({ workingPayload: { title: "Edited quiz" } });
    await expect(CopyWorkingCopyRepository.get("FLASHCARD", "shared-id")).resolves.toMatchObject({ workingPayload: { title: "Cards" } });

    await CopyWorkingCopyRepository.delete("QUIZ", "shared-id");
    await expect(CopyWorkingCopyRepository.get("QUIZ", "shared-id")).resolves.toBeNull();
    await expect(CopyWorkingCopyRepository.get("FLASHCARD", "shared-id")).resolves.not.toBeNull();
    expect(fakeDb.values.has(copyDraftKey("QUIZ", "shared-id"))).toBe(false);
  });

  it("does not recover corrupt or old-version records", async () => {
    const draft = createWorkingCopy("ASSIGNMENT", "assignment-1", { title: "Draft" });
    fakeDb.values.set(draft.key, { ...draft, schemaVersion: -1 });
    await expect(CopyWorkingCopyRepository.get("ASSIGNMENT", "assignment-1")).resolves.toBeNull();
  });

  it("only allows a blocked leave after Save succeeds or Discard removes the local copy", () => {
    expect(decideUnsavedNavigation("SAVE")).toBe("STAY");
    expect(decideUnsavedNavigation("SAVE", true)).toBe("PROCEED");
    expect(decideUnsavedNavigation("DISCARD")).toBe("STAY");
    expect(decideUnsavedNavigation("DISCARD", false, true)).toBe("PROCEED");
    expect(decideUnsavedNavigation("CONTINUE", true, true)).toBe("STAY");
    expect(shouldWarnBeforeUnload(true)).toBe(true);
    expect(shouldWarnBeforeUnload(false)).toBe(false);
  });

  it("reports browser storage quota failures as a recovery limitation", () => {
    expect(localDraftErrorMessage(new DOMException("full", "QuotaExceededError"))).toContain("may not be recoverable");
  });
});
