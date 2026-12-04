import type { RoadmapInfoBrief } from "../../../types/dto/roadmap.dto";
import type { Quiz } from "../../../types/dto/quiz";
import QuizzItemStudent from "./quizz-item/QuizzItemStudent";

interface QuizListStudentProps {
  quizzes: Quiz[];
  onStartQuiz: (quiz: Quiz) => void;
  onViewResults: (quizId: string) => void;
  isLoading?: boolean;
  roadmaps?: RoadmapInfoBrief[];
  hasActiveFilters?: boolean;
}

export default function QuizListStudent({
  quizzes,
  onStartQuiz,
  onViewResults,
  isLoading = false,
  roadmaps = [],
  hasActiveFilters = false,
}: QuizListStudentProps) {
  // Get unique roadmaps from quizzes
  const uniqueRoadmaps: RoadmapInfoBrief[] = Array.from(
    new Map(
      quizzes.filter((q): q is Quiz & { roadmapId: string } => Boolean(q.roadmapId)).map((q) => [
        q.roadmapId,
        {
          id: q.roadmapId,
          name:
            q.roadmapName ||
            roadmaps.find((r) => r.id === q.roadmapId)?.name ||
            "",
        },
      ]),
    ).values(),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-ink-200 border-t-ink-600"></div>
      </div>
    );
  }

  if (quizzes.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-6 py-14 text-center">
        <div className="text-4xl">📝</div>
        <h3 className="mt-4 text-lg font-semibold text-ink-900">
          {hasActiveFilters
            ? "No quizzes match these filters"
            : "No quizzes available yet"}
        </h3>
        <p className="mt-2 text-sm text-ink-500">
          {hasActiveFilters
            ? "Try clearing one or more filters to see more quizzes."
            : "Check back later for new quizzes in your learning paths."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {uniqueRoadmaps.map((roadmap) => {
        const roadmapQuizzes = quizzes.filter(
          (quiz) => quiz.roadmapId === roadmap.id,
        );

        return (
          <div key={roadmap.id} className="roadmap-section">
            {/* Roadmap Header */}
            <div className="mb-4">
              <h2 className="text-2xl font-bold text-ink-900">
                {roadmap.name}
              </h2>
              <div className="h-[1px] bg-ink-300 w-full mt-2"></div>
            </div>

            {/* Quiz Grid for this Roadmap */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {roadmapQuizzes.map((quiz) => {
                return QuizzItemStudent({ quiz, onStartQuiz, onViewResults });
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
