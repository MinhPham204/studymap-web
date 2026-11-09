import { useState } from "react";
import { useAppSelector } from "../../../../store/hooks";
import { IoCloseSharp } from "react-icons/io5";
import {
  FaChartBar,
  FaEdit,
  FaEye,
  FaEyeSlash,
  FaQuestionCircle,
  FaTrash,
} from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import type { Quiz } from "../../../../types/dto/quiz";
import { QuizService } from "../../../../service/quiz.service";
import { LoadingState } from "../../../../components/Spinner/Spinner";
import ConfirmDialog from "../../../auth/account/components/ConfirmDialog";
import { getQuizTimelineMeta } from "../../../learning/utils/quiz-status";
import type { QuizTimelineStatus } from "../../../learning/utils/quiz-status";
import type { Node } from "@xyflow/react";
import { getErrorMessage } from "../../../learning/utils/error-handler";

interface TeacherQuizListModalProps {
  isOpen: boolean;
  onClose: () => void;
  quizzes: Quiz[];
  isLoading: boolean;
  onRefresh: () => void;
  nodeId?: string;
  nodes?: Node[];
  onCreateNew?: () => void;
}

export default function TeacherQuizListModal({
  isOpen,
  onClose,
  quizzes,
  isLoading,
  onRefresh,
  nodeId,
  nodes = [],
  onCreateNew,
}: TeacherQuizListModalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = `${location.pathname}${location.search}${location.hash}`;
  const currentUserUid = useAppSelector((state) => state.auth.user.profile?.uid);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [deletingQuiz, setDeletingQuiz] = useState<Quiz | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<QuizTimelineStatus | "all">("all");

  if (!isOpen) return null;

  const filteredQuizzes = timelineFilter === "all"
    ? quizzes
    : quizzes.filter((q) => getQuizTimelineMeta(q).status === timelineFilter);
  const nodeLabelMap = new Map(
    nodes.map((node) => [node.id, String(node.data?.label ?? "Untitled node")]),
  );
  const roadmapQuizzes = filteredQuizzes.filter((quiz) => !quiz.nodeId);
  const nodeQuizGroups = Array.from(
    filteredQuizzes
      .filter((quiz) => quiz.nodeId)
      .reduce((groups, quiz) => {
        const key = quiz.nodeId as string;
        const current = groups.get(key) ?? [];
        current.push(quiz);
        groups.set(key, current);
        return groups;
      }, new Map<string, Quiz[]>()),
  ).map(([groupNodeId, items]) => ({
    nodeId: groupNodeId,
    label: nodeLabelMap.get(groupNodeId) ?? "Untitled node",
    quizzes: items,
  }));

  const upcomingCount = quizzes.filter((q) => getQuizTimelineMeta(q).status === "upcoming").length;
  const activeCount = quizzes.filter((q) => getQuizTimelineMeta(q).status === "active").length;
  const endedCount = quizzes.filter((q) => getQuizTimelineMeta(q).status === "ended").length;

  const handleEdit = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setEditTitle(quiz.title);
    setEditDescription(quiz.description ?? "");
  };

  const handleDelete = (quiz: Quiz) => {
    setDeletingQuiz(quiz);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingQuiz) return;
    try {
      await QuizService.deleteQuiz(deletingQuiz.id);
      toast.success("Quiz deleted.");
      onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeletingQuiz(null);
      setIsDeleteDialogOpen(false);
    }
  };

  const handleToggleVisibility = async (quiz: Quiz) => {
    try {
      await QuizService.toggleVisibility(quiz.id, !quiz.visible);
      toast.success(quiz.visible ? "Quiz hidden from learners." : "Quiz is now visible to learners.");
      onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleUpdate = async () => {
    if (!editingQuiz || !editTitle.trim()) return;
    setIsSaving(true);
    try {
      await QuizService.updateQuiz(editingQuiz.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
      });
      toast.success("Quiz updated.");
      setEditingQuiz(null);
      onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 text-sm">
                {nodeId ? "Node quizzes" : "Roadmap quizzes"}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                {quizzes.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onCreateNew && (
                <button
                  onClick={onCreateNew}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                >
                  Create quiz
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Timeline filter */}
          {!isLoading && quizzes.length > 0 && (
            <div className="flex gap-1.5 px-5 py-3 border-b border-slate-100 flex-wrap">
              {(
                [
                  { key: "all", label: "All", count: quizzes.length },
                  { key: "upcoming", label: "Upcoming", count: upcomingCount },
                  { key: "active", label: "Active", count: activeCount },
                  { key: "ended", label: "Ended", count: endedCount },
                ] as const
              ).map(({ key, label, count }) => (
                <button
                  key={key}
                  onClick={() => setTimelineFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    timelineFilter === key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                  <span className={`ml-1.5 ${timelineFilter === key ? "text-slate-300" : "text-slate-400"}`}>
                    {count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {isLoading ? (
              <LoadingState
                size="md"
                label="Loading quizzes..."
                description="Collecting quizzes in this area."
              />
            ) : quizzes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
                <h3 className="text-sm font-semibold text-slate-700">No quizzes yet</h3>
                <p className="mt-1 text-xs text-slate-400">Create a quiz to get started.</p>
                {onCreateNew && (
                  <button
                    onClick={onCreateNew}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
                  >
                    Create quiz
                  </button>
                )}
              </div>
            ) : filteredQuizzes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
                <p className="text-sm text-slate-500">No {timelineFilter !== "all" ? timelineFilter : ""} quizzes.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {!nodeId && roadmapQuizzes.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">Roadmap quizzes</h3>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        {roadmapQuizzes.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {roadmapQuizzes.map((quiz) => {
                        const timelineMeta = getQuizTimelineMeta(quiz);
                        const isOwner = quiz.teacherId === currentUserUid;
                        const timelineBadgeClass =
                          timelineMeta.status === "active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : timelineMeta.status === "upcoming"
                              ? "border-blue-200 bg-blue-50 text-blue-700"
                              : "border-slate-200 bg-slate-50 text-slate-500";
                        return (
                          <div
                            key={quiz.id}
                            className={`flex flex-col rounded-xl border bg-white p-4 shadow-sm transition-colors hover:border-slate-300 ${
                              quiz.visible ? "border-slate-200" : "border-amber-200 bg-amber-50/30"
                            }`}
                          >
                            <div className="mb-3 flex items-start justify-between gap-2">
                              <div className="flex flex-wrap gap-1.5">
                                <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${timelineBadgeClass}`}>
                                  {timelineMeta.label}
                                </span>
                                <span
                                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                                    quiz.visible
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-amber-200 bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {quiz.visible ? "Visible" : "Hidden"}
                                </span>
                                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  {quiz.questionCount ?? 0} questions
                                </span>
                              </div>
                              {isOwner && (
                                <button
                                  onClick={() => handleDelete(quiz)}
                                  className="text-slate-300 hover:text-red-500 transition-colors flex-shrink-0"
                                >
                                  <FaTrash className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <h4 className="font-semibold text-slate-900 mb-1 text-sm">{quiz.title}</h4>
                            <div className="mb-2 flex items-center gap-1.5">
                              {isOwner ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                  You (Owner)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] text-slate-500">
                                  {quiz.teacherName ?? "Another teacher"}
                                  <span className="text-slate-400">· View only</span>
                                </span>
                              )}
                            </div>
                            {quiz.description && (
                              <p className="text-xs text-slate-500 mb-3 line-clamp-2">{quiz.description}</p>
                            )}

                            <div className="mb-4 flex gap-3 text-xs text-slate-400">
                              <span>{quiz.durationMinutes ? `${quiz.durationMinutes} min` : "No time limit"}</span>
                              <span>·</span>
                              <span>{quiz.maxAttempts ? `${quiz.maxAttempts} attempts` : "Unlimited attempts"}</span>
                            </div>

                            <div className={`mt-auto grid gap-2 border-t border-slate-100 pt-3 ${isOwner ? "grid-cols-4" : "grid-cols-2"}`}>
                              {isOwner && (
                                <button
                                  onClick={() => handleEdit(quiz)}
                                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                                >
                                  <FaEdit className="w-3 h-3" />
                                  Edit
                                </button>
                              )}
                              <button
                                onClick={() => navigate(`/quizzes/${encodeURIComponent(quiz.id)}/questions?returnTo=${encodeURIComponent(returnTo)}`)}
                                className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                              >
                                <FaQuestionCircle className="w-3 h-3" />
                                Questions
                              </button>
                              <button
                                onClick={() => { onClose(); navigate(`/quizzes/${quiz.id}/analytics`); }}
                                className="flex items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 transition-colors"
                              >
                                <FaChartBar className="w-3 h-3" />
                                Attempts
                              </button>
                              {isOwner && (
                                <button
                                  onClick={() => handleToggleVisibility(quiz)}
                                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors ${
                                    quiz.visible
                                      ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                      : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  }`}
                                >
                                  {quiz.visible ? <FaEyeSlash className="w-3 h-3" /> : <FaEye className="w-3 h-3" />}
                                  {quiz.visible ? "Hide" : "Show"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {(nodeId ? [{ nodeId, label: "Node quizzes", quizzes: filteredQuizzes }] : nodeQuizGroups).map((group) => (
                  <section key={group.nodeId} className="space-y-3">
                    {!nodeId && (
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{group.label}</h3>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          {group.quizzes.length}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {group.quizzes.map((quiz) => {
                  const timelineMeta = getQuizTimelineMeta(quiz);
                  const isOwner = quiz.teacherId === currentUserUid;
                  const timelineBadgeClass =
                    timelineMeta.status === "active"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : timelineMeta.status === "upcoming"
                        ? "border-blue-200 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-slate-50 text-slate-500";
                  return (
                  <div
                    key={quiz.id}
                    className={`flex flex-col rounded-xl border bg-white p-4 shadow-sm transition-colors hover:border-slate-300 ${
                      quiz.visible ? "border-slate-200" : "border-amber-200 bg-amber-50/30"
                    }`}
                  >
                    {/* Card header */}
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${timelineBadgeClass}`}>
                          {timelineMeta.label}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            quiz.visible
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {quiz.visible ? "Visible" : "Hidden"}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {quiz.questionCount ?? 0} questions
                        </span>
                      </div>
                      {isOwner && (
                        <button
                          onClick={() => handleDelete(quiz)}
                          className="text-slate-300 hover:text-red-500 transition-colors flex-shrink-0"
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <h4 className="font-semibold text-slate-900 mb-1 text-sm">{quiz.title}</h4>
                    <div className="mb-2 flex items-center gap-1.5">
                      {isOwner ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          You (Owner)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] text-slate-500">
                          {quiz.teacherName ?? "Another teacher"}
                          <span className="text-slate-400">· View only</span>
                        </span>
                      )}
                    </div>
                    {quiz.description && (
                      <p className="text-xs text-slate-500 mb-3 line-clamp-2">{quiz.description}</p>
                    )}

                    {/* Meta */}
                    <div className="mb-4 flex gap-3 text-xs text-slate-400">
                      <span>{quiz.durationMinutes ? `${quiz.durationMinutes} min` : "No time limit"}</span>
                      <span>·</span>
                      <span>{quiz.maxAttempts ? `${quiz.maxAttempts} attempts` : "Unlimited attempts"}</span>
                    </div>

                    {/* Actions */}
                    <div className={`mt-auto grid gap-2 border-t border-slate-100 pt-3 ${isOwner ? "grid-cols-4" : "grid-cols-2"}`}>
                      {isOwner && (
                        <button
                          onClick={() => handleEdit(quiz)}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                          <FaEdit className="w-3 h-3" />
                          Edit
                        </button>
                      )}
                      <button
                        onClick={() => navigate(`/quizzes/${encodeURIComponent(quiz.id)}/questions?returnTo=${encodeURIComponent(returnTo)}`)}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                      >
                        <FaQuestionCircle className="w-3 h-3" />
                        Questions
                      </button>
                      <button
                        onClick={() => { onClose(); navigate(`/quizzes/${quiz.id}/analytics`); }}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 transition-colors"
                      >
                        <FaChartBar className="w-3 h-3" />
                        Attempts
                      </button>
                      {isOwner && (
                        <button
                          onClick={() => handleToggleVisibility(quiz)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors ${
                            quiz.visible
                              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {quiz.visible ? <FaEyeSlash className="w-3 h-3" /> : <FaEye className="w-3 h-3" />}
                          {quiz.visible ? "Hide" : "Show"}
                        </button>
                      )}
                    </div>
                  </div>
                );
                })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit modal */}
      {editingQuiz && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">Update quiz</h3>
              <button
                onClick={() => setEditingQuiz(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  autoFocus
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Description <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                onClick={() => setEditingQuiz(null)}
                disabled={isSaving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdate}
                disabled={isSaving || !editTitle.trim()}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isSaving ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        title="Delete quiz"
        message={
          deletingQuiz
            ? `Delete "${deletingQuiz.title}"? This cannot be undone.`
            : ""
        }
        confirmText="Delete"
        onConfirm={confirmDelete}
        onCancel={() => {
          setIsDeleteDialogOpen(false);
          setDeletingQuiz(null);
        }}
      />
    </>
  );
}
