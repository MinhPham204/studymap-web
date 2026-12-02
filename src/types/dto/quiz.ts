// Status Take Quiz type and const
export type StatusTakeQuiz = 'START' | 'CONTINUE' | 'EXHAUSTED';

export const StatusTakeQuiz = {
  START: 'START' as StatusTakeQuiz,
  CONTINUE: 'CONTINUE' as StatusTakeQuiz,
  EXHAUSTED: 'EXHAUSTED' as StatusTakeQuiz,
} as const;

// Difficulty type and const
export type DifficultyQuiz = 'EASY' | 'MEDIUM' | 'HARD';

export const DifficultyQuiz = {
  EASY: 'EASY' as DifficultyQuiz,
  MEDIUM: 'MEDIUM' as DifficultyQuiz,
  HARD: 'HARD' as DifficultyQuiz,
} as const;

// Question Type type and const
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';

export const QuestionType = {
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE' as QuestionType,
  TRUE_FALSE: 'TRUE_FALSE' as QuestionType,
  SHORT_ANSWER: 'SHORT_ANSWER' as QuestionType,
} as const;

// Quiz Attempt History Entry
export interface QuizAttemptHistory {
  attemptId: string;
  score: number;
  isPassed: boolean;
  submittedAt: string;
  durationTaken: number; // in minutes
  status: 'completed' | 'in-progress' | 'abandoned';
}

// User-specific quiz context
export interface QuizUserStatus {
  hasAttempted: boolean;
  attemptsCount: number;
  attemptsLeft: number;
  highestScore: number;
  isPassed: boolean;
  canAttempt: boolean;
}

// Quiz Types
export interface Quiz {
  logicalActivityId?: string;
  scopedAttemptsCount?: number;
  scopedIsPassed?: boolean;
  scopedHighestScore?: number;
  scopedHasResults?: boolean;
  scopedPendingGrading?: boolean;
  knowledgeCheckPublicationId?: string;
  id: string;
  title: string;
  description?: string;
  teacherId: string;
  teacherName?: string;
  roadmapId?: string;
  roadmapName?: string;
  nodeId?: string;
  difficulty?: DifficultyQuiz;
  visible: boolean;
  startDate?: string;
  endDate?: string;
  questionCount: number;
  durationMinutes?: number;
  passingScore?: number;
  maxAttempts?: number;
  createdAt?: string;
  updatedAt?: string;
  // Quiz take status from API (START = new attempt, CONTINUE = resume in-progress attempt)
  statusTakeQuiz?: StatusTakeQuiz;
  // User-specific context
  userStatus?: QuizUserStatus;
  history?: QuizAttemptHistory[];
}

export interface QuizFormData {
  title: string;
  description?: string;
  roadmapId?: string;
  nodeId?: string;
  visible?: boolean;
  startDate?: string;
  endDate?: string;
  durationMinutes?: number;
  passingScore?: number;
  maxAttempts?: number;
}

// Question Types
export interface Question {
  id: string;
  quizId: string;
  questionText: string;
  questionType: QuestionType;
  orderIndex: number;
  codeSnippet?: string;
  imageUrl?: string;
  explanation?: string;
  correctAnswer: string; // option text
  points: number;
  options: QuestionOption[];
}

// Question UI status type
export type QuestionStatusUi = 'new' | 'modified' | 'unchanged';

// Extended Question interface for UI rendering with status
export interface QuestionUI extends Question {
  statusUi: QuestionStatusUi;
}

export interface QuestionOption {
  id: string;
  optionText: string;
  imageUrl?: string;
  isCorrect: boolean;
  orderIndex: number;
}

export interface QuestionFormData {
  questionText: string;
  questionType: QuestionType;
  codeSnippet?: string;
  imageUrl?: string;
  explanation?: string;
  correctAnswer: string;
  points: number;
  options: QuestionOptionFormData[];
}

export interface QuizContentSaveRequest extends Omit<QuizFormData, "roadmapId" | "nodeId" | "visible"> {
  questions: Array<QuestionFormData & { id?: string; orderIndex: number; options: Array<QuestionOptionFormData & { id?: string }> }>;
}

export interface QuizContentSaveResponse {
  quiz: Quiz;
  questions: Question[];
}
export interface QuestionOptionFormData {
  optionText: string;
  imageUrl?: string;
  isCorrect: boolean;
  orderIndex: number;
}

// Quiz Result Types
export interface QuizResult {
  id: string;
  studentId: string;
  studentName?: string;
  quizId: string;
  allocationId?: string | null;
  roadmapVersionId?: string | null;
  logicalActivityId?: string | null;
  placementId?: string | null;
  quizTitle?: string;
  score: number;
  passingScore?: number;
  gradingStatus?: 'IN_PROGRESS' | 'GRADING' | 'AI_PENDING' | 'CREDIT_PENDING' | 'SUBMITTED' | 'GRADED' | 'GRADING_FAILED';
  answers: QuizResultAnswer[];
  completionTime: string;
  attemptNumber: number;
  isPassed: boolean;
  createdAt?: string;
}

export interface QuizResultAnswer {
  id: string;
  resultId?: string;
  questionId: string;
  questionText?: string;
  questionImageUrl?: string;
  userAnswer: string;
  userAnswerImageUrl?: string;
  isCorrect: boolean;
  correctAnswer?: string;
  correctAnswerImageUrl?: string;
  points?: number;
  maxPoints?: number;
  earnedPoints?: number;
  aiFeedback?: string;
  answerStatus?: 'CORRECT' | 'INCORRECT' | 'BLANK' | 'PENDING_AI' | 'CREDIT_PENDING' | 'GRADED' | 'NOT_ANSWERED' | 'PENDING';
}

export interface QuizResultFormData {
  quizId: string;
  answers: {
    questionId: string;
    userAnswer: string;
  }[];
}

// API Response Types
export interface QuizListResponse {
  quizzes: Quiz[];
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalElements: number;
}

export interface QuizResultListResponse {
  results: QuizResult[];
  total: number;
}

// Quiz Attempt Summary (for history list)
export interface QuizAttemptSummaryEntry {
  id: string;
  quizId: string;
  quizTitle?: string;
  score?: number;
  completionTime?: string;
  attemptNumber: number;
  isPassed?: boolean;
  gradingStatus?: 'IN_PROGRESS' | 'GRADING' | 'GRADED' | 'GRADING_FAILED' | 'SUBMITTED' | 'AI_PENDING' | 'CREDIT_PENDING' | 'GRADING_CLAIMED';
  startedAt?: string;
  submittedAt?: string;
  roadmapVersionId?: string | null;
  allocationId?: string | null;
  logicalActivityId?: string | null;
  placementId?: string | null;
}

// Quiz Attempt Types
export type QuizAttemptMode = 'START' | 'CONTINUE';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
export interface GetQuizAttemptResponse {
  mode: QuizAttemptMode;
  QuizAttemptStatus?: QuizAttemptStatus;
}
export interface QuizAttemptStatus {
  attemptId: string;
  attemptNumber: number;
  attemptStatus: AttemptStatus;
  allocationId?: string;
  roadmapVersionId?: string;
  logicalActivityId?: string;
  placementId?: string;

  quiz: Quiz;
  questions: QuestionAttempt[];
  currentQuestionIndex: number;

  answers?: Record<string, QuizAnswerPayload>; // questionId -> selected answer
  flaggedQuestionIds: string[]; // questionIds

  startTime: string;
  timeRemaining: number; // in seconds
  passingScore?: number;
}
export type AttemptStatus = 'IN_PROGRESS' | 'GRADING' | 'SUBMITTED' | 'EXPIRED';
export interface QuestionAttempt {
  id: string;
  questionText: string;
  questionType: QuestionType;
  orderIndex: number;
  codeSnippet?: string;
  imageUrl?: string;
  points: number;
  options: QuestionOptionAttempt[];
}
export interface QuestionOptionAttempt {
  id: string;
  optionText: string;
  imageUrl?: string;
  orderIndex: number;
}

export interface QuizSubmission {
  attemptId: string;
  answers: QuizAnswerPayload[];
}

export interface QuizAnswerPayload {
  questionId: string;

  // Single / True-False
  selectedOptionId?: string;

  // Multiple choice
  selectedOptionIds?: string[];

  // Text
  textAnswer?: string;
}

/** Statistics of one quiz inside one scope (a class allocation, or self-study). No pass/fail: the pass threshold is not agreed. */
export interface QuizAnalytics {
  quizId: string;
  quizTitle: string;
  scope: { allocationId: string | null; classId: string | null };
  rule: { studentScore: string; questionStats: string };
  studentCount: number;
  submittedAttemptCount: number;
  averageScore: number | null;
  students: QuizAnalyticsStudent[];
  questions: QuizAnalyticsQuestion[];
  availableScopes: QuizAnalyticsScope[];
}

export interface QuizAnalyticsStudent {
  studentId: string;
  studentName: string | null;
  score: number | null;
  attemptNumber: number | null;
  submittedAt: string | null;
}

export interface QuizAnalyticsQuestion {
  questionId: string;
  variant: number;
  questionText: string | null;
  questionType: string | null;
  /** Submitted attempts that contained the question (the denominator). */
  attempts: number;
  wrong: number;
  /** 0..1, null when attempts is 0. */
  wrongRate: number | null;
}

export interface QuizAnalyticsScope {
  allocationId: string | null;
  classId: string | null;
  submittedAttempts: number;
}
