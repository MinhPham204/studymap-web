import axios from "axios";
import { toast } from "react-toastify";

// Error code constants — must match backend ErrorCode enum
export const ErrorCodes = {
  // Auth errors
  UNAUTHENTICATED: 3001,
  ACCESS_DENIED: 3002,

  // Validation errors
  VALIDATION_ERROR: 3003,
  INVALID_REQUEST: 3004,
  INVALID_SCHEDULE: 3527,

  // Quiz errors
  QUIZ_NOT_FOUND: 3501,
  QUIZ_ALREADY_SUBMITTED: 3502,
  QUIZ_TIME_EXPIRED: 3503,
  QUIZ_NOT_OWNED: 3509,
  QUIZ_NO_QUESTIONS: 3514,
  QUIZ_ALREADY_DELETED: 3515,
  QUIZ_ROADMAP_REQUIRED: 3516,
  QUIZ_NODE_NOT_FOUND: 3517,
  QUIZ_NODE_ROADMAP_MISMATCH: 3518,

  // Quiz attempt errors
  QUIZ_NOT_AVAILABLE: 3520,
  QUIZ_NOT_STARTED: 3521,
  QUIZ_EXPIRED: 3522,
  MAX_ATTEMPTS_EXCEEDED: 3523,
  ATTEMPT_IN_PROGRESS: 3524,
  ATTEMPT_NOT_FOUND: 3525,
  ATTEMPT_ALREADY_SUBMITTED: 3526,
  ATTEMPT_EXPIRED: 3528,
  VIDEO_GATE_NOT_MET: 3529,

  // Question errors
  QUESTION_NOT_FOUND: 3530,
  INVALID_OPTIONS_COUNT: 3533,
  NO_CORRECT_OPTION: 3534,
  ROADMAP_NOT_FOUND: 3551,

  // Asset is attached to Published content or a class placement (HTTP 409)
  LEARNING_ASSET_IMMUTABLE: 3620,
} as const;

// Error message mappings
const errorMessages: Record<number, string> = {
  [ErrorCodes.UNAUTHENTICATED]: "You must be logged in to perform this action.",
  [ErrorCodes.ACCESS_DENIED]: "Access denied. You don't have permission.",
  [ErrorCodes.VALIDATION_ERROR]: "Validation failed. Please check your input.",
  [ErrorCodes.INVALID_REQUEST]: "Invalid request. Please check your input.",
  [ErrorCodes.INVALID_SCHEDULE]: "Start date must be before end date.",
  [ErrorCodes.QUIZ_NOT_FOUND]: "Quiz not found. It may have been deleted.",
  [ErrorCodes.QUIZ_ALREADY_SUBMITTED]: "This quiz has already been submitted.",
  [ErrorCodes.QUIZ_TIME_EXPIRED]: "Quiz time has expired.",
  [ErrorCodes.QUIZ_NOT_OWNED]: "You do not have permission to manage this quiz.",
  [ErrorCodes.QUIZ_NO_QUESTIONS]: "Quiz must have at least one question.",
  [ErrorCodes.QUIZ_ALREADY_DELETED]: "This quiz has already been deleted.",
  [ErrorCodes.QUIZ_ROADMAP_REQUIRED]: "Choose a roadmap before creating this quiz.",
  [ErrorCodes.QUIZ_NODE_NOT_FOUND]: "The selected node could not be found.",
  [ErrorCodes.QUIZ_NODE_ROADMAP_MISMATCH]:
    "The selected node does not belong to this roadmap.",
  [ErrorCodes.QUIZ_NOT_AVAILABLE]: "This quiz is not currently available.",
  [ErrorCodes.QUIZ_NOT_STARTED]: "This quiz has not started yet.",
  [ErrorCodes.QUIZ_EXPIRED]: "This quiz has ended.",
  [ErrorCodes.MAX_ATTEMPTS_EXCEEDED]: "You have reached the maximum number of attempts.",
  [ErrorCodes.ATTEMPT_IN_PROGRESS]: "You already have an attempt in progress.",
  [ErrorCodes.ATTEMPT_NOT_FOUND]: "Quiz attempt not found.",
  [ErrorCodes.ATTEMPT_ALREADY_SUBMITTED]: "This attempt has already been submitted.",
  [ErrorCodes.ATTEMPT_EXPIRED]: "Your quiz attempt has expired.",
  [ErrorCodes.VIDEO_GATE_NOT_MET]: "Bạn cần xem ít nhất 2/3 từng video bắt buộc trước khi bắt đầu Quiz.",
  [ErrorCodes.QUESTION_NOT_FOUND]: "Question not found. It may have been deleted.",
  [ErrorCodes.INVALID_OPTIONS_COUNT]: "Invalid number of answer options.",
  [ErrorCodes.NO_CORRECT_OPTION]: "Question must have exactly one correct option.",
  [ErrorCodes.ROADMAP_NOT_FOUND]: "This roadmap could not be found.",
  [ErrorCodes.LEARNING_ASSET_IMMUTABLE]:
    "This content is already used in Published content or a class, so it can no longer be edited. Duplicate it to make changes.",
};

export const ASSET_IMMUTABLE_MESSAGE =
  errorMessages[ErrorCodes.LEARNING_ASSET_IMMUTABLE];

// roadmap-service reports the same "asset is immutable" condition with two numeric codes: 3620 (quiz, question,
// flashcard) and 1041 (assignment, from the shared error enum). 1041 is ALSO used by
// PLACEMENT_RECONCILIATION_REQUIRED (Draft publishing), so that code alone must never be read as "immutable".
const SHARED_ENUM_ASSET_IMMUTABLE_CODE = 1041;

// API Error interface
export interface ApiError {
  code: number;
  message: string;
}

const isApiErrorShape = (value: unknown): value is ApiError => {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof (value as Record<string, unknown>).code === "number"
  );
};

export const extractApiError = (error: unknown): ApiError | null => {
  if (isApiErrorShape(error)) {
    return error;
  }

  if (axios.isAxiosError(error) && isApiErrorShape(error.response?.data)) {
    return error.response.data;
  }

  return null;
};

// Get error message from error object
export const getErrorMessage = (error: unknown): string => {
  const apiError = extractApiError(error);
  if (apiError) {
    if (apiError.code === ErrorCodes.VIDEO_GATE_NOT_MET && axios.isAxiosError(error)) {
      const missing = error.response?.data?.result;
      if (Array.isArray(missing) && missing.length > 0) {
        const names = missing.map((video: { title?: string; resourceId?: string }) => video.title || video.resourceId).filter(Boolean);
        return `Bạn cần xem ít nhất 2/3 từng video bắt buộc: ${names.join(', ')}.`;
      }
    }
    return (
      errorMessages[apiError.code] ||
      apiError.message ||
      "Something went wrong. Please try again."
    );
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
};

// Check if error is an API error
export const isApiError = (error: unknown): error is ApiError => {
  return extractApiError(error) !== null;
};

// Handle API error with toast notification
export const handleApiError = (
  error: unknown,
  fallbackMessage?: string,
): void => {
  const message = getErrorMessage(error);
  toast.error(fallbackMessage || message);
};

// Handle validation errors (3003)
export const handleValidationError = (error: unknown): string => {
  const apiError = extractApiError(error);
  if (apiError && apiError.code === ErrorCodes.VALIDATION_ERROR) {
    return apiError.message || "Validation failed";
  }
  return "Please check your input and try again";
};

// Handle quiz not found (3501)
export const handleQuizNotFound = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (apiError && apiError.code === ErrorCodes.QUIZ_NOT_FOUND) {
    toast.error("Quiz not found. It may have been deleted.");
    return true;
  }
  return false;
};

// Handle question not found (3601)
export const handleQuestionNotFound = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (apiError && apiError.code === ErrorCodes.QUESTION_NOT_FOUND) {
    toast.error("Question not found. It may have been deleted.");
    return true;
  }
  return false;
};

// Handle unauthenticated (3001)
export const handleUnauthorized = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (apiError && apiError.code === ErrorCodes.UNAUTHENTICATED) {
    toast.error("You must be logged in to perform this action.");
    return true;
  }
  return false;
};

// Handle access denied (3002)
export const handleForbidden = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (apiError && apiError.code === ErrorCodes.ACCESS_DENIED) {
    toast.error("Access denied. You don't have permission.");
    return true;
  }
  return false;
};

// Handle quiz attempt errors
export const handleQuizAttemptError = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (!apiError) return false;
  const message = errorMessages[apiError.code];
  if (
    apiError.code >= ErrorCodes.QUIZ_NOT_AVAILABLE &&
    apiError.code <= ErrorCodes.ATTEMPT_EXPIRED
  ) {
    toast.error(message || apiError.message || "Quiz attempt error.");
    return true;
  }
  return false;
};

// Generic error handler that returns boolean indicating if error was handled
export const handleApiErrorWithResult = (error: unknown): boolean => {
  if (handleLearningAssetImmutable(error)) return true;
  if (handleQuizNotFound(error)) return true;
  if (handleQuestionNotFound(error)) return true;
  if (handleUnauthorized(error)) return true;
  if (handleForbidden(error)) return true;
  if (handleQuizAttemptError(error)) return true;

  // Unhandled error - show generic message
  handleApiError(error);
  return false;
};

// Asset attached to Published content or a class (409): tell the teacher to duplicate it instead of editing
export const isLearningAssetImmutableError = (error: unknown): boolean => {
  const apiError = extractApiError(error);
  if (!apiError) return false;
  if (apiError.code === ErrorCodes.LEARNING_ASSET_IMMUTABLE) return true;
  return (
    apiError.code === SHARED_ENUM_ASSET_IMMUTABLE_CODE &&
    /learning asset/i.test(apiError.message ?? "")
  );
};

export const handleLearningAssetImmutable = (error: unknown): boolean => {
  if (!isLearningAssetImmutableError(error)) return false;
  toast.error(ASSET_IMMUTABLE_MESSAGE);
  return true;
};

// Retry helper with exponential backoff
export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000,
): Promise<T> => {
  let lastError: unknown;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry on client errors (4xx)
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (status && status >= 400 && status < 500) {
          throw error;
        }
      }

      // Wait before retrying (exponential backoff)
      if (attempt < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
};
