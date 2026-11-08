import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "react-toastify";
import {
  ASSET_IMMUTABLE_MESSAGE,
  handleApiErrorWithResult,
  handleLearningAssetImmutable,
  isLearningAssetImmutableError,
} from "./error-handler";

vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const IMMUTABLE_TEXT =
  "This learning asset is attached to Published content or a class allocation. Duplicate it to make changes.";
const PLACEMENT_TEXT = "Resolve class-only activities on nodes removed from this Draft before publishing.";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("isLearningAssetImmutableError", () => {
  it("recognises code 3620 (quiz, question, flashcard)", () => {
    expect(isLearningAssetImmutableError({ code: 3620, message: "" })).toBe(true);
  });
  it("recognises code 1041 (assignment) only together with the immutable message", () => {
    expect(isLearningAssetImmutableError({ code: 1041, message: IMMUTABLE_TEXT })).toBe(true);
    expect(isLearningAssetImmutableError({ code: 1041, message: PLACEMENT_TEXT })).toBe(false);
    expect(isLearningAssetImmutableError({ code: 1041, message: "" })).toBe(false);
  });
  it("ignores other API errors and non-API errors", () => {
    expect(isLearningAssetImmutableError({ code: 3509, message: IMMUTABLE_TEXT })).toBe(false);
    expect(isLearningAssetImmutableError(new Error(IMMUTABLE_TEXT))).toBe(false);
    expect(isLearningAssetImmutableError(null)).toBe(false);
    expect(isLearningAssetImmutableError(undefined)).toBe(false);
  });
  it("reads the code from an axios error response", () => {
    const error = new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 409,
      statusText: "Conflict",
      headers: {},
      config: {} as never,
      data: { code: 3620, message: "x" },
    });
    expect(isLearningAssetImmutableError(error)).toBe(true);
  });
});

describe("handling", () => {
  it("handleLearningAssetImmutable shows the duplicate hint once and reports it handled", () => {
    expect(handleLearningAssetImmutable({ code: 3620, message: "" })).toBe(true);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(ASSET_IMMUTABLE_MESSAGE);
    expect(ASSET_IMMUTABLE_MESSAGE).toMatch(/Duplicate it to make changes/);
  });
  it("handleLearningAssetImmutable leaves other errors alone", () => {
    expect(handleLearningAssetImmutable({ code: 3509, message: "x" })).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });
  it("the shared handler shows the same hint for code 1041 immutable instead of the raw backend wording", () => {
    expect(handleApiErrorWithResult({ code: 1041, message: IMMUTABLE_TEXT })).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(ASSET_IMMUTABLE_MESSAGE);
  });
  it("the shared handler keeps the placement-reconciliation 1041 message as it was", () => {
    handleApiErrorWithResult({ code: 1041, message: PLACEMENT_TEXT });
    expect(toast.error).toHaveBeenCalledWith(PLACEMENT_TEXT);
    expect(toast.error).not.toHaveBeenCalledWith(ASSET_IMMUTABLE_MESSAGE);
  });
});
