import type { Quiz, QuizUserStatus } from "../../../types/dto/quiz";

export type QuizTimelineStatus = "hidden" | "upcoming" | "active" | "ended";
export type StudentProgressState = "passed" | "retryable" | "pending";

export function getQuizTimelineStatus(quiz: Quiz): QuizTimelineStatus {
  const now = new Date();

  if (!quiz.visible) {
    return "hidden";
  }

  if (quiz.startDate) {
    const startDate = new Date(quiz.startDate);
    if (!isNaN(startDate.getTime()) && now < startDate) return "upcoming";
  }

  if (quiz.endDate) {
    const endDate = new Date(quiz.endDate);
    if (!isNaN(endDate.getTime()) && now > endDate) return "ended";
  }

  return "active";
}

export function getQuizTimelineMeta(quiz: Quiz): {
  status: QuizTimelineStatus;
  label: string;
  toneClass: string;
} {
  const status = getQuizTimelineStatus(quiz);

  switch (status) {
    case "hidden":
      return {
        status,
        label: "Hidden",
        toneClass: "bg-ink-100 text-ink-700",
      };
    case "upcoming":
      return {
        status,
        label: `Starts ${new Date(quiz.startDate!).toLocaleDateString()}`,
        toneClass: "bg-primary-100 text-primary-700",
      };
    case "ended":
      return {
        status,
        label: "Ended",
        toneClass: "bg-rose-100 text-rose-700",
      };
    default:
      return {
        status,
        label: "Available now",
        toneClass: "bg-emerald-100 text-emerald-700",
      };
  }
}

export function canAttemptQuiz(quiz: Quiz): boolean {
  if (quiz.statusTakeQuiz === "EXHAUSTED") return false;
  if (getQuizTimelineStatus(quiz) !== "active") return false;

  if (!quiz.userStatus) return true;

  return quiz.userStatus.canAttempt ?? true;
}

export function getStudentProgressState(
  userStatus?: QuizUserStatus,
): StudentProgressState {
  if (!userStatus) {
    return "pending";
  }

  if (userStatus.isPassed) {
    return "passed";
  }

  if (userStatus.hasAttempted && userStatus.attemptsLeft > 0) {
    return "retryable";
  }

  return "pending";
}

export function isRetryableQuiz(quiz: Quiz): boolean {
  return Boolean(
    quiz.userStatus?.hasAttempted &&
    !quiz.userStatus.isPassed &&
    canAttemptQuiz(quiz),
  );
}

export function getTeacherSummary(quizzes: Quiz[]) {
  const active = quizzes.filter(
    (quiz) => getQuizTimelineStatus(quiz) === "active",
  ).length;
  const hidden = quizzes.filter(
    (quiz) => getQuizTimelineStatus(quiz) === "hidden",
  ).length;
  const upcoming = quizzes.filter(
    (quiz) => getQuizTimelineStatus(quiz) === "upcoming",
  ).length;
  const ended = quizzes.filter(
    (quiz) => getQuizTimelineStatus(quiz) === "ended",
  ).length;

  return {
    total: quizzes.length,
    active,
    hidden,
    upcoming,
    ended,
  };
}

export function getStudentSummary(quizzes: Quiz[]) {
  const availableNow = quizzes.filter((quiz) => canAttemptQuiz(quiz)).length;
  const upcoming = quizzes.filter(
    (quiz) => getQuizTimelineStatus(quiz) === "upcoming",
  ).length;
  const completed = quizzes.filter((quiz) => quiz.userStatus?.isPassed).length;
  const retryable = quizzes.filter((quiz) => isRetryableQuiz(quiz)).length;

  return {
    total: quizzes.length,
    availableNow,
    upcoming,
    completed,
    retryable,
  };
}
