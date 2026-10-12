import { FaCheckCircle, FaClock, FaRedo, FaRocket } from "react-icons/fa";
import type { RoadmapInfoBrief } from "../../../types/dto/roadmap.dto";
import type { Quiz } from "../../../types/dto/quiz";
import QuizListStudent from "./DashboardQuizStudent";
import LearningSummaryCard from "./LearningSummaryCard";
import { getStudentSummary } from "../utils/quiz-status";

interface StudentLearningViewProps {
  allQuizzes: Quiz[];
  filteredQuizzes: Quiz[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  roadmaps: RoadmapInfoBrief[];
  onStartQuiz: (quiz: Quiz) => void;
  onViewResults: (quizId: string) => void;
}

export default function StudentLearningView({
  allQuizzes,
  filteredQuizzes,
  isLoading,
  hasActiveFilters,
  roadmaps,
  onStartQuiz,
  onViewResults,
}: StudentLearningViewProps) {
  const summary = getStudentSummary(allQuizzes);

  return (
    <div className="mt-8 space-y-8">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <LearningSummaryCard
          title="Available now"
          value={summary.availableNow}
          description="Quizzes you can start or continue immediately."
          icon={<FaRocket className="text-lg text-emerald-700" />}
          accentClass="bg-emerald-100"
        />
        <LearningSummaryCard
          title="Upcoming"
          value={summary.upcoming}
          description="Quizzes that open later based on their schedule."
          icon={<FaClock className="text-lg text-primary-700" />}
          accentClass="bg-primary-100"
        />
        <LearningSummaryCard
          title="Completed"
          value={summary.completed}
          description="Quizzes you have already passed."
          icon={<FaCheckCircle className="text-lg text-primary-700" />}
          accentClass="bg-primary-100"
        />
        <LearningSummaryCard
          title="Retryable"
          value={summary.retryable}
          description="Quizzes you can re-attempt before they close."
          icon={<FaRedo className="text-lg text-amber-700" />}
          accentClass="bg-amber-100"
        />
      </div>

      <QuizListStudent
        quizzes={filteredQuizzes}
        onStartQuiz={onStartQuiz}
        onViewResults={onViewResults}
        isLoading={isLoading}
        roadmaps={roadmaps}
        hasActiveFilters={hasActiveFilters}
      />
    </div>
  );
}
