import React, { useCallback, useEffect, useRef, useState } from "react";
import { updateQuizAnswer } from "../utils/quiz-answer";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type {
  QuestionAttempt,
  QuizAnswerPayload,
  QuizAttemptMode,
  QuizAttemptStatus,
  SaveStatus,
} from "../../../types/dto/quiz";
import { QuizService } from "../../../service/quiz.service";
import QuizAttemptContext, {
  type QuizAttemptContextState,
} from "./QuizAttemptContext";
import { API_BACKEND_CONFIG } from "../../../constants/api-config";
import { getErrorMessage, handleApiErrorWithResult } from "../utils/error-handler";

// Provider props
interface QuizAttemptProviderProps {
  children: React.ReactNode;
}

// Helper functions
const getSelectedOptionId = (
  answers: Record<string, QuizAnswerPayload> | undefined,
  questionId: string,
): string | undefined => {
  if (!answers) return undefined;
  const answer = answers[questionId];
  return answer?.textAnswer ?? answer?.selectedOptionId;
};

const isQuestionFlagged = (
  flaggedQuestionIds: string[] | undefined,
  questionId: string,
): boolean => {
  return flaggedQuestionIds?.includes(questionId) ?? false;
};

/** Build the answers array payload for auto-save / submit / sendBeacon */
const buildAnswersArray = (
  answers: Record<string, QuizAnswerPayload> | undefined,
): QuizAnswerPayload[] => {
  if (!answers) return [];
  return Object.entries(answers).map(([questionId, answer]) => ({
    questionId,
    selectedOptionId: answer.selectedOptionId,
    selectedOptionIds: answer.selectedOptionIds,
    textAnswer: answer.textAnswer,
  }));
};

const buildAutoSavePayload = (
  state: Partial<QuizAttemptStatus>,
): string | null => {
  if (!state.attemptId || !state.answers) {
    return null;
  }

  return JSON.stringify({
    answers: buildAnswersArray(state.answers),
    flaggedQuestionIds: state.flaggedQuestionIds ?? [],
  });
};

/** Populate attempt state from a QuizAttemptStatus DTO */
const toAttemptState = (s: QuizAttemptStatus): Partial<QuizAttemptStatus> => ({
  attemptId: s.attemptId,
  attemptNumber: s.attemptNumber,
  attemptStatus: s.attemptStatus,
  quiz: s.quiz,
  questions: s.questions,
  answers: s.answers ?? {},
  flaggedQuestionIds: s.flaggedQuestionIds ?? [],
  currentQuestionIndex: s.currentQuestionIndex ?? 0,
  startTime: s.startTime,
  timeRemaining: s.timeRemaining,
});

// ─── Auto-save configuration ───
const AUTO_SAVE_DEBOUNCE_MS = 2000; // debounce after each answer change
const AUTO_SAVE_INTERVAL_MS = 30000; // periodic backup every 30 s

export const QuizAttemptProvider: React.FC<QuizAttemptProviderProps> = ({
  children,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { quizId } = useParams<{ quizId: string }>();
  const returnToState = (location.state as { returnTo?: unknown } | null)?.returnTo;
  const returnTo = typeof returnToState === "string" && returnToState.startsWith("/")
    ? returnToState
    : undefined;
  const [searchParams] = useSearchParams();
  const allocationId = searchParams.get("allocationId") ?? undefined;
  const logicalActivityId = searchParams.get("logicalActivityId") ?? undefined;
  const resumeAttemptId = searchParams.get("attemptId") ?? undefined;

  const [attemptState, setAttemptState] = useState<Partial<QuizAttemptStatus>>({
    questions: [],
    answers: {},
    flaggedQuestionIds: [],
    currentQuestionIndex: 0,
    timeRemaining: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gradingPending, setGradingPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<QuizAttemptMode | null>(null);

  // ─── Auto-save state ───
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // ─── Refs ───
  const autoSaveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const saveInFlightRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const lastSavedPayloadRef = useRef<string | null>(null);
  const inFlightPayloadRef = useRef<string | null>(null);

  // Always-fresh ref so beforeunload can read the latest state
  const attemptStateRef = useRef(attemptState);
  useEffect(() => {
    attemptStateRef.current = attemptState;
  }, [attemptState]);

  // Track previous answers/flagged to detect real changes for debounced save
  const prevAnswersRef = useRef(attemptState.answers);
  const prevFlaggedRef = useRef(attemptState.flaggedQuestionIds);


  // ──────────────────── Derived values ──────────────────
  const currentQuestion: QuestionAttempt | null =
    attemptState.questions?.[attemptState.currentQuestionIndex ?? 0] ?? null;
  const currentQuestionIndex = attemptState.currentQuestionIndex ?? 0;
  const totalQuestions = attemptState.questions?.length ?? 0;
  const answeredCount = Object.keys(attemptState.answers ?? {}).length;
  const progressPercent =
    totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0;
  const timeRemaining = attemptState.timeRemaining ?? 0;
  const selectedOptionId = getSelectedOptionId(
    attemptState.answers,
    currentQuestion?.id ?? "",
  );
  const isFlagged = isQuestionFlagged(
    attemptState.flaggedQuestionIds,
    currentQuestion?.id ?? "",
  );

  // ──────────────────── Auto-save helper ──────────────────
  const performAutoSave = useCallback(async () => {
    const state = attemptStateRef.current;
    const payload = buildAutoSavePayload(state);
    if (!state.attemptId || !payload) return;

    if (
      payload === lastSavedPayloadRef.current ||
      payload === inFlightPayloadRef.current
    ) {
      return;
    }

    if (saveInFlightRef.current) {
      queuedSaveRef.current = true;
      return;
    }

    try {
      saveInFlightRef.current = true;
      inFlightPayloadRef.current = payload;
      setSaveStatus("saving");

      await QuizService.saveQuizAttempt(state.attemptId, JSON.parse(payload) as {
        answers: QuizAnswerPayload[];
        flaggedQuestionIds: string[];
      });

      lastSavedPayloadRef.current = payload;
      setSaveStatus("saved");
      setLastSavedAt(new Date().toISOString());

      // Reset to idle after 3 s
      if (savedStatusTimeoutRef.current)
        clearTimeout(savedStatusTimeoutRef.current);
      savedStatusTimeoutRef.current = setTimeout(
        () => setSaveStatus("idle"),
        3000,
      );
    } catch (err) {
      console.error("Auto-save failed:", err);
      setSaveStatus("error");
    } finally {
      saveInFlightRef.current = false;
      inFlightPayloadRef.current = null;
      if (queuedSaveRef.current) {
        queuedSaveRef.current = false;
        void performAutoSave();
      }
    }
  }, []);

  // ────────── Debounced auto-save on answer / flag change ──────────
  useEffect(() => {
    if (mode !== "CONTINUE" || !attemptState.attemptId) return;

    // Only fire if answers or flagged actually changed
    if (
      prevAnswersRef.current === attemptState.answers &&
      prevFlaggedRef.current === attemptState.flaggedQuestionIds
    )
      return;

    prevAnswersRef.current = attemptState.answers;
    prevFlaggedRef.current = attemptState.flaggedQuestionIds;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      performAutoSave();
    }, AUTO_SAVE_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [
    attemptState.answers,
    attemptState.flaggedQuestionIds,
    mode,
    attemptState.attemptId,
    performAutoSave,
  ]);

  // ───────────── Periodic backup auto-save (30 s) ─────────────
  useEffect(() => {
    if (mode !== "CONTINUE" || !attemptState.attemptId) return;

    autoSaveIntervalRef.current = setInterval(() => {
      performAutoSave();
    }, AUTO_SAVE_INTERVAL_MS);

    return () => {
      if (autoSaveIntervalRef.current)
        clearInterval(autoSaveIntervalRef.current);
    };
  }, [mode, attemptState.attemptId, performAutoSave]);

  // ──────────── beforeunload — best-effort save on tab close ──────────
  useEffect(() => {
    const handleBeforeUnload = () => {
      const state = attemptStateRef.current;
      const payload = buildAutoSavePayload(state);
      if (!state.attemptId || !payload) return;
      if (payload === lastSavedPayloadRef.current) return;

      const url = `${API_BACKEND_CONFIG.BASE_URL}/learning/api/v1/quiz-attempts/${state.attemptId}/auto-save`;

      // Use fetch with keepalive to support PUT during page unload
      try {
        fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
          credentials: "include",
        });
      } catch {
        // Best-effort: ignore errors during unload
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // ───── Initialize quiz by calling API ─────
  const initializeQuiz = useCallback(async () => {
    if (!quizId) {
      setError("Quiz ID is missing.");
      setIsLoading(false);
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      if (resumeAttemptId) {
        const resumeResponse = await QuizService.getActiveAttemptById(resumeAttemptId);
        const statusData = resumeResponse.result?.QuizAttemptStatus;
        if (resumeResponse.result?.mode !== "CONTINUE" || !statusData || statusData.attemptId !== resumeAttemptId) {
          setError("This quiz attempt is no longer in progress. Open its saved result from Learning History.");
          return;
        }
        lastSavedPayloadRef.current = buildAutoSavePayload(statusData);
        setMode("CONTINUE");
        setAttemptState(toAttemptState(statusData));
        return;
      }

      // Step 1: Check for an active (in-progress) attempt
      const activeResponse = await QuizService.getActiveQuizAttempt(quizId, allocationId, undefined, logicalActivityId);
      const activeData = activeResponse.result;

      if (activeData?.mode === "CONTINUE" && activeData.QuizAttemptStatus) {
        // ── RESUME existing attempt ──
        const statusData = activeData.QuizAttemptStatus;
        console.log("[API] Resuming active attempt:", statusData.attemptId);

        lastSavedPayloadRef.current = buildAutoSavePayload(statusData);
        setMode("CONTINUE");
        setAttemptState(toAttemptState(statusData));
      } else {
        // ── START a new attempt ──
        console.log("[API] No active attempt found, starting new…");

        const startResponse = await QuizService.startQuizAttempt(quizId, allocationId, logicalActivityId);
        const attemptData = startResponse.result;

        if (!attemptData || !attemptData.attemptId) {
          setError("Failed to start quiz attempt.");
          setIsLoading(false);
          return;
        }

        console.log("[API] Quiz attempt started:", attemptData.attemptId);

        lastSavedPayloadRef.current = buildAutoSavePayload(attemptData);
        setMode("CONTINUE");
        setAttemptState(toAttemptState(attemptData));
      }
    } catch (err: unknown) {
      console.error("Error initializing quiz attempt:", err);
      handleApiErrorWithResult(err);
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [quizId, allocationId, logicalActivityId, resumeAttemptId]);

  // Start a new quiz attempt via API
  const startNewQuiz = useCallback(async () => {
    if (!quizId) {
      setError("Quiz ID is missing.");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const startResponse = await QuizService.startQuizAttempt(quizId, allocationId, logicalActivityId);
      const attemptData = startResponse.result;

      if (!attemptData || !attemptData.attemptId) {
        setError("Failed to start a new quiz attempt.");
        setIsLoading(false);
        return;
      }

      lastSavedPayloadRef.current = buildAutoSavePayload(attemptData);
      setMode("CONTINUE");
      setAttemptState(toAttemptState(attemptData));
    } catch (err: unknown) {
      console.error("Error starting new quiz attempt:", err);
      handleApiErrorWithResult(err);
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [quizId, allocationId, logicalActivityId]);

  // Initialize on mount
  useEffect(() => {
    initializeQuiz();
  }, [initializeQuiz]);

  // ──────────────────── Actions ────────────────────
  const selectAnswer = useCallback((questionId: string, optionId: string) => {
    setAttemptState((prev) => ({
      ...prev,
      answers: updateQuizAnswer(prev.answers, prev.questions?.find(q => q.id === questionId), questionId, optionId),
    }));
  }, []);

  const toggleFlag = useCallback((questionId: string) => {
    setAttemptState((prev) => {
      const currentFlagged = prev.flaggedQuestionIds ?? [];
      const flagged = currentFlagged.includes(questionId);

      return {
        ...prev,
        flaggedQuestionIds: flagged
          ? currentFlagged.filter((id) => id !== questionId)
          : [...currentFlagged, questionId],
      };
    });
  }, []);

  const goToQuestion = useCallback((index: number) => {
    setAttemptState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.max(
        0,
        Math.min((prev.questions?.length ?? 0) - 1, index),
      ),
    }));
  }, []);

  const goToNextQuestion = useCallback(() => {
    setAttemptState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.min(
        (prev.questions?.length ?? 0) - 1,
        (prev.currentQuestionIndex ?? 0) + 1,
      ),
    }));
  }, []);

  const goToPreviousQuestion = useCallback(() => {
    setAttemptState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.max(0, (prev.currentQuestionIndex ?? 0) - 1),
    }));
  }, []);

  // Submit quiz via API
  const submitQuiz = useCallback(async () => {
    if (!attemptState.attemptId) return;

    try {
      setIsSubmitting(true);
      setError(null);
      setGradingPending(false);

      // Cancel any pending auto-save
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (autoSaveIntervalRef.current)
        clearInterval(autoSaveIntervalRef.current);

      console.log("[API] Submitting quiz:", {
        attemptId: attemptState.attemptId,
        answers: buildAnswersArray(attemptState.answers),
      });

      const response = await QuizService.submitQuizAttempt(
        attemptState.attemptId,
        buildAnswersArray(attemptState.answers),
      );

      const resultId = response.result?.resultId;
      const gradingStatus = response.result?.gradingStatus ?? "SUBMITTED";
      if (resultId && gradingStatus === "SUBMITTED") {
        const resultParams = new URLSearchParams();
        if (allocationId) resultParams.set("allocationId", allocationId);
        if (logicalActivityId) resultParams.set("logicalActivityId", logicalActivityId);
        navigate(`/quizzes/${quizId}/results/${resultId}${resultParams.size ? `?${resultParams.toString()}` : ""}`, {
          state: { roadmapId: attemptState.quiz?.roadmapId, returnTo },
        });
      } else if (gradingStatus === "AI_PENDING" || gradingStatus === "CREDIT_PENDING") {
        setGradingPending(true);
        setIsSubmitting(false);
      } else {
        navigate(-1);
      }
    } catch (err) {
      console.error("Error submitting quiz:", err);
      handleApiErrorWithResult(err);
      setError(getErrorMessage(err));
      setIsSubmitting(false);
    }
  }, [attemptState.attemptId, attemptState.answers, attemptState.quiz?.roadmapId, allocationId, logicalActivityId, navigate, quizId, returnTo]);

  // If a learner refreshes while AI grading or credit retry is pending, resume that submission.
  useEffect(() => {
    if (mode === "CONTINUE" && attemptState.attemptId && attemptState.attemptStatus === "GRADING") {
      void submitQuiz();
    }
  }, [mode, attemptState.attemptId, attemptState.attemptStatus, submitQuiz]);

  const handleTimeUp = useCallback(() => {
    void submitQuiz();
  }, [submitQuiz]);

  // ──────────────── Context value ────────────────
  const value: QuizAttemptContextState = {
    attempt: attemptState,
    isLoading,
    isSubmitting,
    gradingPending,
    error,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    answeredCount,
    progressPercent,
    timeRemaining,
    selectedOptionId,
    isQuestionFlagged: isFlagged,
    mode,
    saveStatus,
    lastSavedAt,

    selectAnswer,
    toggleFlag,
    goToQuestion,
    goToNextQuestion,
    goToPreviousQuestion,
    submitQuiz,
    handleTimeUp,
    startNewQuiz,
  };

  return (
    <QuizAttemptContext.Provider value={value}>
      {children}
    </QuizAttemptContext.Provider>
  );
};
