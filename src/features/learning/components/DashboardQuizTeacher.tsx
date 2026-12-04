import { useState } from "react";
import {
  FaChartLine,
  FaCheckSquare,
  FaEdit,
  FaEye,
  FaEyeSlash,
  FaQuestionCircle,
  FaSquare,
  FaTrash,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { formatDate } from "../../../helper/DatetimeHelper";
import type { RoadmapInfoBrief } from "../../../types/dto/roadmap.dto";
import ConfirmDialog from "../../auth/account/components/ConfirmDialog";
import { QuizService } from "../../../service/quiz.service";
import { DifficultyQuiz, type Quiz } from "../../../types/dto/quiz";
import QuizForm from "./QuizForm";
import { getQuizTimelineMeta } from "../utils/quiz-status";

interface QuizListTeacherProps {
  quizzes: Quiz[];
  onRefresh: (updatedQuiz?: Quiz) => void;
  handleVisibilityToggle: (quizId: string, visible: boolean) => void;
  onDeleteQuiz: (quizId: string) => void;
  onViewResults: (quizId: string) => void;
  isLoading?: boolean;
  hasActiveFilters?: boolean;
  isBulkMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (quizId: string) => void;
}

const difficultyColors: Record<string, string> = {
  [DifficultyQuiz.EASY]: "bg-green-100 text-green-800",
  [DifficultyQuiz.MEDIUM]: "bg-yellow-100 text-yellow-800",
  [DifficultyQuiz.HARD]: "bg-red-100 text-red-800",
};

export default function QuizListTeacher({
  quizzes,
  onRefresh,
  onDeleteQuiz,
  handleVisibilityToggle,
  onViewResults,
  isLoading = false,
  hasActiveFilters = false,
  isBulkMode = false,
  selectedIds = new Set(),
  onToggleSelect,
}: QuizListTeacherProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [deletingQuiz, setDeletingQuiz] = useState<Quiz | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const uniqueRoadmaps: RoadmapInfoBrief[] = Array.from(
    new Map(
      quizzes.filter((q): q is Quiz & { roadmapId: string } => Boolean(q.roadmapId)).map((q) => [
        q.roadmapId,
        { id: q.roadmapId, name: q.roadmapName || "" },
      ]),
    ).values(),
  );

  const navigate = useNavigate();

  const handleEdit = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setShowForm(true);
  };

  const handleDelete = (quiz: Quiz) => {
    setDeletingQuiz(quiz);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingQuiz) {
      onDeleteQuiz(deletingQuiz.id);
      setDeletingQuiz(null);
    }
    setIsDeleteDialogOpen(false);
  };

  return (
    <div className="space-y-4">
      <div>
        {isLoading ? (
          <div className="p-8 text-center text-ink-500">Loading...</div>
        ) : quizzes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-6 py-14 text-center">
            <div className="text-4xl">🧪</div>
            <h3 className="mt-4 text-lg font-semibold text-ink-900">
              {hasActiveFilters
                ? "No quizzes match these filters"
                : "No quizzes created yet"}
            </h3>
            <p className="mt-2 text-sm text-ink-500">
              {hasActiveFilters
                ? "Try clearing filters or adjusting the roadmap and timing selection."
                : "Create your first quiz to start scheduling assessments for students."}
            </p>
          </div>
        ) : (
          <div className="w-full flex flex-col gap-8">
            {uniqueRoadmaps.map((roadmap) => (
              <div key={roadmap.id} className="">
                <h2 className="text-2xl font-bold text-ink-900 mb-1">
                  {roadmap.name}
                </h2>
                <div className="h-[1px] bg-ink-300 w-full mb-4"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {quizzes
                    .filter((quiz) => quiz.roadmapId === roadmap.id)
                    .map((quiz) => {
                      const status = getQuizTimelineMeta(quiz);
                      const attemptsDisplay = quiz.maxAttempts
                        ? `${quiz.maxAttempts} Tries`
                        : "Unlimited";
                      const visBtnText = quiz.visible ? "Hide" : "Show";
                      const visBtnColor = quiz.visible
                        ? "hover:bg-amber-50 text-amber-700 hover:text-amber-800"
                        : "bg-primary-50 text-primary-700 hover:bg-primary-100";
                      const cardHidden = !quiz.visible ? "opacity-60" : "";
                      const isSelected = selectedIds.has(quiz.id);
                      return (
                        <div
                          key={quiz.id}
                          onClick={
                            isBulkMode
                              ? () => onToggleSelect?.(quiz.id)
                              : undefined
                          }
                          className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${cardHidden} ${isBulkMode ? "cursor-pointer" : ""} ${isSelected ? "border-primary-500 ring-2 ring-primary-200" : "border-ink-200"}`}
                        >
                          <div className="flex-1">
                            {isBulkMode && (
                              <div className="mb-2">
                                {isSelected ? (
                                  <FaCheckSquare className="text-primary-600 text-lg" />
                                ) : (
                                  <FaSquare className="text-ink-300 text-lg" />
                                )}
                              </div>
                            )}
                            <div className="mt-2 flex items-start justify-between gap-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${difficultyColors[quiz.difficulty ?? DifficultyQuiz.MEDIUM]}`}
                                >
                                  {quiz.difficulty}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.toneClass}`}
                                >
                                  {status.label}
                                </span>
                              </div>
                              <button
                                onClick={() => handleDelete(quiz)}
                                className="text-red-500 transition hover:text-red-700"
                              >
                                <FaTrash />
                              </button>
                            </div>
                            <div className="my-4">
                              <h4 className="font-bold text-lg text-ink-900 group-hover:text-primary-600 transition-colors">
                                {quiz.title}
                              </h4>
                              <p className="mt-1 text-sm text-ink-500">
                                {quiz.description}
                              </p>
                            </div>
                            <div className="mb-4">
                              <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl bg-ink-50 p-4 text-xs text-ink-600">
                                <div className="flex items-center gap-2">
                                  <FaQuestionCircle className="text-ink-400" />
                                  <span>{quiz.questionCount} Qs</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <FaChartLine className="text-ink-400" />
                                  <span>{quiz.passingScore}% Pass</span>
                                </div>
                                <div className="flex items-center gap-2 text-ink-700 font-medium">
                                  <span>{attemptsDisplay}</span>
                                </div>
                              </div>

                              <div className="mt-auto space-y-1 border-t border-ink-100 pt-3">
                                <div className="flex items-center gap-2 text-xs text-ink-600">
                                  <span className="font-medium">Start:</span>
                                  {quiz.startDate ? formatDate(quiz.startDate) : "—"}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-ink-600">
                                  <span className="font-medium">End:</span>
                                  {quiz.endDate ? formatDate(quiz.endDate) : "—"}
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 border-t border-ink-200 bg-ink-50 px-4 py-4 lg:grid-cols-4 rounded-2xl">
                            <button
                              onClick={() => handleEdit(quiz)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white py-2 text-xs font-medium text-ink-700 transition hover:bg-ink-100"
                            >
                              <FaEdit className="text-xs" />
                              Edit
                            </button>

                            <button
                              onClick={() =>
                                navigate(`/quizzes/${quiz.id}/questions`)
                              }
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white py-2 text-xs font-medium text-primary-600 transition hover:bg-ink-100"
                            >
                              <FaQuestionCircle className="text-xs" />
                              Questions
                            </button>

                            <button
                              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white py-2 text-xs font-medium transition ${visBtnColor}`}
                              onClick={() =>
                                handleVisibilityToggle(quiz.id, !quiz.visible)
                              }
                            >
                              {quiz.visible ? (
                                <FaEyeSlash className="text-xs" />
                              ) : (
                                <FaEye className="text-xs" />
                              )}
                              {visBtnText}
                            </button>

                            <button
                              onClick={() => onViewResults(quiz.id)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-black py-2 text-xs font-medium text-white transition hover:bg-ink-800"
                            >
                              Results
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Quiz Modal */}
      {showForm && editingQuiz && (
        <QuizForm
          quiz={editingQuiz}
          onSubmit={async (data) => {
            try {
              const responseData = await QuizService.updateQuiz(
                editingQuiz.id,
                data,
              );
              onRefresh(responseData.result);
              setShowForm(false);
              setEditingQuiz(null);
              toast.success("Quiz updated successfully!");
            } catch (error) {
              console.error("Failed to update quiz:", error);
              toast.error("Failed to update quiz. Please try again.");
            }
          }}
          onCancel={() => {
            setShowForm(false);
            setEditingQuiz(null);
          }}
          isLoading={isLoading}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        title="Delete Quiz"
        message={
          deletingQuiz
            ? `Are you sure you want to delete "${deletingQuiz.title}"? This action cannot be undone.`
            : ""
        }
        confirmText="Delete"
        onConfirm={confirmDelete}
        onCancel={() => {
          setIsDeleteDialogOpen(false);
          setDeletingQuiz(null);
        }}
      />
    </div>
  );
}
