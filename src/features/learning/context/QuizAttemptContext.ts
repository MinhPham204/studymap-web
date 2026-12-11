import { createContext, useContext } from "react";
import type {
  QuestionAttempt,
  QuizAttemptMode,
  QuizAttemptStatus,
  SaveStatus,
} from "../../../types/dto/quiz";

// Context state type
export interface QuizAttemptContextState {
  attempt: Partial<QuizAttemptStatus>;
  isLoading: boolean;
  isSubmitting: boolean;
  gradingPending: boolean;
  error: string | null;
  currentQuestion: QuestionAttempt | null;
  currentQuestionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  progressPercent: number;
  timeRemaining: number;
  selectedOptionId: string | undefined;
  isQuestionFlagged: boolean;
  mode: QuizAttemptMode | null;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;

  // Actions
  selectAnswer: (questionId: string, optionId: string) => void;
  toggleFlag: (questionId: string) => void;
  goToQuestion: (index: number) => void;
  goToNextQuestion: () => void;
  goToPreviousQuestion: () => void;
  submitQuiz: () => Promise<void>;
  handleTimeUp: () => void;
  startNewQuiz: () => Promise<void>;
}

const QuizAttemptContext = createContext<QuizAttemptContextState | null>(null);

// Hook to use the context
export const useQuizAttempt = (): QuizAttemptContextState => {
  const context = useContext(QuizAttemptContext);
  if (!context) {
    throw new Error("useQuizAttempt must be used within a QuizAttemptProvider");
  }
  return context;
};

export default QuizAttemptContext;
