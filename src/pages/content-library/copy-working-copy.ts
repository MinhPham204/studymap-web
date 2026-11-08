export const COPY_DRAFT_SCHEMA_VERSION = 1;
export const COPY_DRAFT_DATABASE = "memap-content-library-copy";
export const COPY_DRAFT_STORE = "working-copies";

export type CopyAssetKind = "QUIZ" | "ASSIGNMENT" | "FLASHCARD";
export type UnsavedNavigationChoice = "SAVE" | "DISCARD" | "CONTINUE";

export function decideUnsavedNavigation(choice: UnsavedNavigationChoice, saveSucceeded = false, discardSucceeded = false): "PROCEED" | "STAY" {
  if (choice === "CONTINUE") return "STAY";
  if (choice === "SAVE") return saveSucceeded ? "PROCEED" : "STAY";
  return discardSucceeded ? "PROCEED" : "STAY";
}

export function shouldWarnBeforeUnload(dirty: boolean): boolean {
  return dirty;
}

export type WorkingCopy<TPayload = unknown> = {
  key: string;
  schemaVersion: number;
  type: CopyAssetKind;
  sourceAssetId: string;
  createdAt: string;
  updatedAt: string;
  baseSnapshot: TPayload;
  workingPayload: TPayload;
};

export type CopyWorkingPayload = {
  title: string;
  description: string;
  assignmentType?: "FILE_UPLOAD" | "TEXT_SUBMISSION";
  durationMinutes?: number;
  maxAttempts?: number;
  questions?: Array<{
    questionText: string;
    questionType: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
    codeSnippet?: string;
    imageUrl?: string;
    explanation?: string;
    correctAnswer: string;
    points: number;
    options: Array<{ optionText: string; imageUrl?: string; isCorrect: boolean; orderIndex: number }>;
  }>;
  cards?: Array<{ frontContent: string; backContent: string; hint?: string }>;
};

export function toCopyQuestionPayload(question: {
  questionText?: string | null;
  questionType?: string | null;
  codeSnippet?: string | null;
  imageUrl?: string | null;
  explanation?: string | null;
  correctAnswer?: string | null;
  points?: number | null;
  options?: ReadonlyArray<{ optionText?: string | null; imageUrl?: string | null; isCorrect?: boolean | null }>;
}): NonNullable<CopyWorkingPayload["questions"]>[number] {
  return {
    questionText: question.questionText ?? "",
    questionType: question.questionType === "TRUE_FALSE" || question.questionType === "SHORT_ANSWER"
      ? question.questionType : "MULTIPLE_CHOICE",
    codeSnippet: question.codeSnippet ?? "",
    imageUrl: question.imageUrl ?? "",
    explanation: question.explanation ?? "",
    correctAnswer: question.correctAnswer ?? "",
    points: question.points ?? 1,
    options: (question.options ?? []).map((option, index) => ({
      optionText: option.optionText ?? "", imageUrl: option.imageUrl ?? undefined,
      isCorrect: Boolean(option.isCorrect), orderIndex: index + 1,
    })),
  };
}

export function buildSaveCopyPayload(type: CopyAssetKind, sourceAssetId: string, requestId: string, payload: CopyWorkingPayload) {
  const shared = { type, sourceAssetId, requestId, title: payload.title.trim(), description: payload.description.trim() || undefined };
  if (type === "QUIZ") return {
    ...shared,
    durationMinutes: payload.durationMinutes,
    maxAttempts: payload.maxAttempts,
    questions: structuredClone(payload.questions ?? []),
  };
  if (type === "ASSIGNMENT") return { ...shared, assignmentType: payload.assignmentType };
  return { ...shared, cards: structuredClone(payload.cards ?? []) };
}

export function copyDraftKey(type: CopyAssetKind, sourceAssetId: string): string {
  return `${COPY_DRAFT_DATABASE}:v${COPY_DRAFT_SCHEMA_VERSION}:${type}:${encodeURIComponent(sourceAssetId)}`;
}

export function createWorkingCopy<TPayload>(type: CopyAssetKind, sourceAssetId: string, payload: TPayload, now = new Date()): WorkingCopy<TPayload> {
  const snapshot = structuredClone(payload);
  return {
    key: copyDraftKey(type, sourceAssetId),
    schemaVersion: COPY_DRAFT_SCHEMA_VERSION,
    type,
    sourceAssetId,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    baseSnapshot: snapshot,
    workingPayload: structuredClone(snapshot),
  };
}

export function isWorkingCopyCurrent(value: unknown, type: CopyAssetKind, sourceAssetId: string): value is WorkingCopy<CopyWorkingPayload> {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<WorkingCopy>;
  return record.schemaVersion === COPY_DRAFT_SCHEMA_VERSION
    && record.type === type
    && record.sourceAssetId === sourceAssetId
    && record.key === copyDraftKey(type, sourceAssetId)
    && Boolean(record.baseSnapshot)
    && Boolean(record.workingPayload);
}

export function isCopyDirty<TPayload>(copy: WorkingCopy<TPayload> | null | undefined): boolean {
  return Boolean(copy && JSON.stringify(copy.baseSnapshot) !== JSON.stringify(copy.workingPayload));
}

export function isCopyPayloadValid(type: CopyAssetKind, payload: CopyWorkingPayload): boolean {
  if (!payload.title.trim()) return false;
  if (type === "QUIZ") return validateQuizQuestions(payload.questions ?? []).valid;
  if (type === "ASSIGNMENT") return Boolean(payload.assignmentType);
  return (payload.cards ?? []).every((card) => Boolean(card.frontContent.trim() && card.backContent.trim()));
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Local draft storage is unavailable in this browser."));
      return;
    }
    const request = indexedDB.open(COPY_DRAFT_DATABASE, COPY_DRAFT_SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(COPY_DRAFT_STORE)) {
        request.result.createObjectStore(COPY_DRAFT_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local draft storage could not be opened."));
    request.onblocked = () => reject(new Error("Local draft storage is busy. Close another StudyMap tab and retry."));
  });
}

async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    let result: T;
    const transaction = database.transaction(COPY_DRAFT_STORE, mode);
    const request = action(transaction.objectStore(COPY_DRAFT_STORE));
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error ?? new Error("Local draft storage failed."));
    transaction.oncomplete = () => { database.close(); resolve(result); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Local draft storage failed.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error("Local draft storage was interrupted.")); };
  });
}

export const CopyWorkingCopyRepository = {
  async get(type: CopyAssetKind, sourceAssetId: string): Promise<WorkingCopy<CopyWorkingPayload> | null> {
    const value = await transact<WorkingCopy<CopyWorkingPayload> | undefined>("readonly", (store) => store.get(copyDraftKey(type, sourceAssetId)));
    return isWorkingCopyCurrent(value, type, sourceAssetId) ? value : null;
  },
  put(copy: WorkingCopy<CopyWorkingPayload>): Promise<IDBValidKey> {
    const next = { ...copy, updatedAt: new Date().toISOString() };
    return transact<IDBValidKey>("readwrite", (store) => store.put(next));
  },
  delete(type: CopyAssetKind, sourceAssetId: string): Promise<undefined> {
    return transact<undefined>("readwrite", (store) => store.delete(copyDraftKey(type, sourceAssetId)));
  },
};

export function localDraftErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "QuotaExceededError") return "This browser is low on storage. Your copy may not be recoverable after closing this tab.";
  return error instanceof Error ? error.message : "Your local copy could not be protected. Keep this page open while you edit.";
}


import { validateQuizQuestions } from "../../features/learning/utils/quiz-question-validation";
