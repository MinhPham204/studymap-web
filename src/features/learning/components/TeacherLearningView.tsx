import { useState } from "react";
import {
  FaCalendarAlt,
  FaCheckDouble,
  FaEye,
  FaEyeSlash,
  FaLayerGroup,
  FaPlayCircle,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import type { Quiz } from "../../../types/dto/quiz";
import QuizListTeacher from "./DashboardQuizTeacher";
import LearningSummaryCard from "./LearningSummaryCard";
import ConfirmDialog from "../../auth/account/components/ConfirmDialog";
import { getTeacherSummary } from "../utils/quiz-status";
import { useBulkQuizActions } from "../hooks/useBulkQuizActions";
import { FaPlus } from "react-icons/fa6";
import { useStudentSearch } from "../hooks/useStudentSearch";
import type { UserEmailResponse } from "../../../types/dto/user.dto";
import QuizForm from "./QuizForm";
import { QuizService } from "../../../service/quiz.service";
import { toast } from "react-toastify";

interface TeacherLearningViewProps {
  allQuizzes: Quiz[];
  filteredQuizzes: Quiz[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  onRefresh: (updatedQuiz?: Quiz) => void;
  handleVisibilityToggle: (quizId: string, visible: boolean) => void;
  onDeleteQuiz: (quizId: string) => void;
  onViewResults: (quizId: string) => void;
  setQuizzes: React.Dispatch<React.SetStateAction<Quiz[]>>;
}

export default function TeacherLearningView({
  allQuizzes,
  filteredQuizzes,
  isLoading,
  hasActiveFilters,
  onRefresh,
  handleVisibilityToggle,
  onDeleteQuiz,
  onViewResults,
  setQuizzes,
}: TeacherLearningViewProps) {
  const summary = getTeacherSummary(allQuizzes);
  const {
    selectedIds,
    isBulkMode,
    isProcessing,
    toggleBulkMode,
    toggleSelect,
    selectAll,
    clearSelection,
    bulkDelete,
    bulkSetVisibility,
  } = useBulkQuizActions(() => onRefresh());

  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const {
    students,
    isLoading: isStudentsLoading,
    hasMore: hasMoreStudents,
    search: studentSearch,
    setSearch: setStudentSearch,
    loadMore: loadMoreStudents,
  } = useStudentSearch();
  const [bannedStudents, setBannedStudents] = useState<UserEmailResponse[]>([]);

  return (
    <>
      {showForm && (
        <QuizForm
          quiz={null}
          onSubmit={async (data) => {
            try {
              const responseData = await QuizService.createQuiz(data);
              if (responseData && responseData.result) {
                console.log("Created quiz:", responseData.result);
                setQuizzes((prev) => [...prev, responseData.result!]);
              }
              setShowForm(false);
              toast.success("Quiz created successfully!");
            } catch (error) {
              console.error("Failed to create quiz:", error);
              toast.error("Failed to create quiz. Please try again.");
            }
          }}
          onCancel={() => {
            setShowForm(false);
          }}
          isLoading={isLoading}
          allowedStudents={students}
          bannedStudents={bannedStudents}
          studentSearch={studentSearch}
          onStudentSearchChange={setStudentSearch}
          isStudentsLoading={isStudentsLoading}
          hasMoreStudents={hasMoreStudents}
          onLoadMoreStudents={loadMoreStudents}
          onAddToBan={(email) => {
            const student = students.find((s) => s.email === email);
            if (student) {
              setBannedStudents((prev) => [...prev, student]);
            }
          }}
          onRemoveFromBan={(email) => {
            setBannedStudents((prev) => prev.filter((s) => s.email !== email));
          }}
        />
      )}
      <div className="mt-8 space-y-8">
        <div className="animate-fade-in-up  grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <LearningSummaryCard
            title="Active quizzes"
            value={summary.active}
            description="Currently open for students to attempt."
            icon={<FaPlayCircle className="text-lg text-emerald-700" />}
            accentClass="bg-emerald-100"
          />
          <LearningSummaryCard
            title="Hidden quizzes"
            value={summary.hidden}
            description="Prepared quizzes not visible to students."
            icon={<FaEyeSlash className="text-lg text-ink-700" />}
            accentClass="bg-ink-100"
          />
          <LearningSummaryCard
            title="Upcoming quizzes"
            value={summary.upcoming}
            description="Scheduled quizzes that have not started yet."
            icon={<FaCalendarAlt className="text-lg text-primary-700" />}
            accentClass="bg-primary-100"
          />
          <LearningSummaryCard
            title="Ended quizzes"
            value={summary.ended}
            description="Quizzes that have already reached their end date."
            icon={<FaLayerGroup className="text-lg text-rose-700" />}
            accentClass="bg-rose-100"
          />
        </div>

        <div className="flex flex-row justify-between gap-4">
          {/* Bulk mode toggle + toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={toggleBulkMode}
              className={`animate-fade-in-up  inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                isBulkMode
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : "border-ink-200 bg-white text-ink-700 hover:bg-ink-50"
              }`}
            >
              <FaCheckDouble className="text-xs" />
              {isBulkMode ? "Exit Select" : "Select"}
            </button>

            {isBulkMode && (
              <>
                <span className="text-sm text-ink-500">
                  {selectedIds.size} selected
                </span>

                <button
                  onClick={() => selectAll(filteredQuizzes.map((q) => q.id))}
                  className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-600 transition hover:bg-ink-50"
                >
                  Select All
                </button>
                <button
                  onClick={clearSelection}
                  className="inline-flex items-center gap-1 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-600 transition hover:bg-ink-50"
                >
                  <FaTimes className="text-[10px]" />
                  Clear
                </button>

                <div className="h-5 w-px bg-ink-300" />

                <button
                  onClick={() => setIsBulkDeleteOpen(true)}
                  disabled={selectedIds.size === 0 || isProcessing}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FaTrash className="text-[10px]" />
                  Delete
                </button>
                <button
                  onClick={() => bulkSetVisibility(true)}
                  disabled={selectedIds.size === 0 || isProcessing}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FaEye className="text-[10px]" />
                  Show
                </button>
                <button
                  onClick={() => bulkSetVisibility(false)}
                  disabled={selectedIds.size === 0 || isProcessing}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FaEyeSlash className="text-[10px]" />
                  Hide
                </button>

                {isProcessing && (
                  <div className="flex items-center gap-2 text-sm text-ink-500">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-ink-600" />
                    Processing…
                  </div>
                )}
              </>
            )}
          </div>
          <div className="flex gap-2 self-start lg:self-auto">
            <button
              className="cursor-pointer mt-1 inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-black px-3 py-1.5 font-medium text-white text-ink-900 transition hover:bg-ink-100"
              onClick={() => setShowForm(true)}
            >
              <FaPlus className="text-sm" />
              Create Quiz
            </button>
          </div>
        </div>

        <QuizListTeacher
          quizzes={filteredQuizzes}
          onRefresh={onRefresh}
          handleVisibilityToggle={handleVisibilityToggle}
          onDeleteQuiz={onDeleteQuiz}
          onViewResults={onViewResults}
          isLoading={isLoading}
          hasActiveFilters={hasActiveFilters}
          isBulkMode={isBulkMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />

        {/* Bulk Delete Confirmation */}
        <ConfirmDialog
          isOpen={isBulkDeleteOpen}
          title="Bulk Delete Quizzes"
          message={`Are you sure you want to delete ${selectedIds.size} quiz${selectedIds.size > 1 ? "zes" : ""}? This action cannot be undone.`}
          confirmText={`Delete ${selectedIds.size}`}
          isLoading={isProcessing}
          onConfirm={async () => {
            await bulkDelete();
            setIsBulkDeleteOpen(false);
          }}
          onCancel={() => setIsBulkDeleteOpen(false)}
        />
      </div>
    </>
  );
}
