export type FlashcardRating = "NOT_YET" | "HARD" | "REMEMBERED";

export type FlashcardScope = { classId: string; allocationId: string; versionId: string; contentId: string };

export interface Flashcard {
  id: string;
  frontContent: string;
  backContent: string;
  hint?: string | null;
  orderIndex: number;
}

export interface FlashcardSessionSummary {
  started: boolean;
  completed: boolean;
  reviewedCards: number;
  rememberedCards: number;
  activeSessionId?: string | null;
}

export interface FlashcardSet {
  scope?: FlashcardScope | null;
  className?: string | null;
  effectiveDeadline?: string | null;
  id: string;
  title: string;
  description?: string | null;
  teacherId: string;
  roadmapId?: string | null;
  roadmapName?: string | null;
  nodeId?: string | null;
  visible: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  cards: Flashcard[];
  cardCount: number;
  progress?: FlashcardSessionSummary | null;
}

export interface FlashcardProgress {
  cardId: string;
  rating: FlashcardRating;
  reviewCount: number;
  lastReviewedAt?: string | null;
}

export interface FlashcardSession {
  scope?: FlashcardScope | null;
  late?: boolean;
  effectiveDeadline?: string | null;
  id: string;
  setId: string;
  studentId: string;
  status: "IN_PROGRESS" | "COMPLETED";
  currentIndex: number;
  startedAt?: string | null;
  completedAt?: string | null;
  progress: FlashcardProgress[];
  flashcardSet: FlashcardSet;
}

export interface FlashcardSetPayload {
  title: string;
  description?: string;
  roadmapId?: string;
  nodeId?: string;
  visible?: boolean;
}

export interface FlashcardCardPayload {
  frontContent: string;
  backContent: string;
  hint?: string;
}

export interface FlashcardAnalytics {
  totalSessions: number;
  completedSessions: number;
  uniqueStudents: number;
  totalRatings: number;
  rememberedRatings: number;
  hardRatings: number;
  notYetRatings: number;
  rememberedRate: number;
}

export interface FlashcardImportResult {
  importedCount: number;
  skippedCount: number;
  errors: string[];
  flashcardSet: FlashcardSet;
}
