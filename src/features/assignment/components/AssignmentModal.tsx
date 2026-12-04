import { useState, useEffect, useMemo, useRef } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { FaFileAlt, FaTextWidth, FaStar, FaComment } from "react-icons/fa";
import {
  HiOutlinePencilAlt,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineTrash,
} from "react-icons/hi";
import { useNavigate } from "react-router-dom";
import type {
  Assignment,
  AssignmentFormData,
  AssignmentListItem,
  AssignmentSubmission,
} from "../../../types/dto/assignment";
import { Spinner } from "../../../components/Spinner/Spinner";
import AssignmentForm from "./AssignmentForm";
import AssignmentService from "../../../service/assignment.service";
import { CiViewList } from "react-icons/ci";
import { useAssignments } from "../hooks/useAssignments";

interface AssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  roadmapId: string;
  userRole: "TEACHER" | "STUDENT";
  onViewSubmissions?: (assignment: AssignmentListItem) => void;
  onSubmit?: (assignment: Assignment) => void;
}

type AssignmentSortField = "endDate" | "createdAt" | "startDate";
type AssignmentSortOrder = "asc" | "desc";

interface DeleteBlockedState {
  assignment: AssignmentListItem;
  reason: string;
}

export default function AssignmentModal({
  isOpen,
  onClose,
  roadmapId,
  userRole,
  onViewSubmissions,
  onSubmit,
}: AssignmentModalProps) {
  const DEFAULT_PANEL_WIDTH = 720;
  const MIN_PANEL_WIDTH = 480;
  const MAX_PANEL_WIDTH = 1080;

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(
    null,
  );
  const [assignmentToDelete, setAssignmentToDelete] =
    useState<AssignmentListItem | null>(null);
  const [deleteBlockedState, setDeleteBlockedState] =
    useState<DeleteBlockedState | null>(null);
  const [mySubmissions, setMySubmissions] = useState<
    Map<string, AssignmentSubmission>
  >(new Map());
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<
    string | null
  >(null);
  const [sortField, setSortField] = useState<AssignmentSortField>("endDate");
  const [sortOrder, setSortOrder] = useState<AssignmentSortOrder>("asc");
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [isCheckingDeletionEligibility, setIsCheckingDeletionEligibility] =
    useState(false);

  const dragStartXRef = useRef(0);
  const dragStartWidthRef = useRef(DEFAULT_PANEL_WIDTH);
  const navigate = useNavigate();

  const {
    assignments,
    isLoading,
    fetchAssignments,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    toggleVisibility,
  } = useAssignments({
    roadmapId,
    onSuccess: () => {
      // Optionally show success notification
    },
    onError: (err) => {
      console.error("Assignment error:", err);
    },
  });

  const sortedAssignments = useMemo(() => {
    const valueOf = (assignment: AssignmentListItem) => {
      switch (sortField) {
        case "createdAt":
          return new Date(assignment.createdAt).getTime();
        case "startDate":
          return new Date(assignment.startDate).getTime();
        case "endDate":
        default:
          return new Date(assignment.endDate).getTime();
      }
    };

    return [...assignments].sort((left, right) => {
      const leftValue = valueOf(left);
      const rightValue = valueOf(right);

      if (Number.isNaN(leftValue) || Number.isNaN(rightValue)) {
        return 0;
      }

      return sortOrder === "asc" ? leftValue - rightValue : rightValue - leftValue;
    });
  }, [assignments, sortField, sortOrder]);

  // Fetch assignments when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchAssignments();
    }
  }, [isOpen, fetchAssignments]);

  // Fetch student's own submission when they expand an assignment
  useEffect(() => {
    if (!expandedAssignmentId || userRole === "TEACHER") return;
    if (mySubmissions.has(expandedAssignmentId)) return;

    AssignmentService.getMySubmission(expandedAssignmentId)
      .then((res) => {
        if (res.result) {
          const sub = AssignmentService.mapSubmission(res.result);
          setMySubmissions((prev) => new Map(prev).set(expandedAssignmentId, sub));
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedAssignmentId, userRole]);

  useEffect(() => {
    const clampWidth = (width: number) => {
      const viewportLimit = Math.max(window.innerWidth - 24, MIN_PANEL_WIDTH);
      return Math.min(Math.max(width, MIN_PANEL_WIDTH), Math.min(MAX_PANEL_WIDTH, viewportLimit));
    };

    const handleResize = () => {
      setPanelWidth((prev) => clampWidth(prev));
    };

    window.addEventListener("resize", handleResize);
    handleResize();

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const clampWidth = (width: number) => {
      const viewportLimit = Math.max(window.innerWidth - 24, MIN_PANEL_WIDTH);
      return Math.min(Math.max(width, MIN_PANEL_WIDTH), Math.min(MAX_PANEL_WIDTH, viewportLimit));
    };

    const handleMouseMove = (event: MouseEvent) => {
      // Panel is anchored to the right, so moving left should increase width.
      const deltaX = dragStartXRef.current - event.clientX;
      const nextWidth = dragStartWidthRef.current + deltaX;
      setPanelWidth(clampWidth(nextWidth));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  // Handle create assignment
  const handleCreate = async (data: AssignmentFormData) => {
    try {
      await createAssignment(data);
      setShowCreateForm(false);
    } catch (err) {
      console.error("Failed to create assignment:", err);
    }
  };

  // Handle update assignment
  const handleUpdate = async (data: AssignmentFormData) => {
    if (!editingAssignment) return;
    try {
      await updateAssignment(editingAssignment.id, data);
      setEditingAssignment(null);
    } catch (err) {
      console.error("Failed to update assignment:", err);
    }
  };

  const openDeleteModal = (
    assignment: AssignmentListItem,
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.stopPropagation();
    void handleDeleteRequest(assignment);
  };

  const handleDeleteRequest = async (assignment: AssignmentListItem) => {
    setIsCheckingDeletionEligibility(true);

    try {
      const response = await AssignmentService.getAssignmentSubmissions(
        assignment.id,
        { page: 1, size: 1 },
      );

      const submissionPage = response.result;
      const totalSubmissions =
        submissionPage?.totalElements ?? submissionPage?.data?.length ?? 0;

      if (totalSubmissions > 0) {
        setDeleteBlockedState({
          assignment,
          reason:
            "This assignment already has student submissions. To preserve the learning record, it can no longer be deleted.",
        });
        return;
      }

      setAssignmentToDelete(assignment);
    } catch (err) {
      console.error("Failed to check assignment deletion eligibility:", err);
      setDeleteBlockedState({
        assignment,
        reason:
          "The system could not confirm whether this assignment already has submissions. Deletion is blocked until that check succeeds.",
      });
    } finally {
      setIsCheckingDeletionEligibility(false);
    }
  };

  // Handle delete assignment
  const handleDelete = async () => {
    if (!assignmentToDelete) return;

    try {
      await deleteAssignment(assignmentToDelete.id);
      setExpandedAssignmentId((prev) =>
        prev === assignmentToDelete.id ? null : prev,
      );
      setAssignmentToDelete(null);
    } catch (err) {
      console.error("Failed to delete assignment:", err);
    }
  };

  // Handle toggle visibility
  const handleToggleVisibility = async (id: string) => {
    try {
      await toggleVisibility(id);
    } catch (err) {
      console.error("Failed to toggle visibility:", err);
    }
  };

  const openEditForm = (assignment: AssignmentListItem) => {
    setEditingAssignment(assignment);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isAssignmentStillEditable = (assignment: AssignmentListItem) => {
    const endDate = new Date(assignment.endDate).getTime();
    return !Number.isNaN(endDate) && endDate >= Date.now();
  };

  const isTeacher = userRole === "TEACHER";

  const handleStartResize = (event: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth < 640) return;
    event.preventDefault();
    setIsResizing(true);
    dragStartXRef.current = event.clientX;
    dragStartWidthRef.current = panelWidth;
  };

  const computedPanelWidth = window.innerWidth < 640
    ? window.innerWidth
    : panelWidth;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/30 z-[200] transition-opacity duration-300 ${
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* Slide-in panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full bg-white z-[201] flex flex-col shadow-2xl
          transform transition-transform duration-300 ease-in-out
          ${ isOpen ? "translate-x-0" : "translate-x-full" }`}
        style={{
          width: computedPanelWidth,
          maxWidth: "100vw",
        }}
      >
        <div
          className="absolute left-0 top-0 hidden h-full w-2 -translate-x-1/2 cursor-col-resize sm:block"
          onMouseDown={handleStartResize}
          title="Drag to resize"
        />
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink-900 text-base">
              Assignments
            </span>
            <span className="text-ink-400 text-sm">
              ({assignments.length})
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-ink-100 transition-colors"
          >
            <IoCloseSharp className="w-5 h-5 text-ink-500" />
          </button>
        </div>

        {/* Toolbar - Teacher only */}
        {isTeacher && !showCreateForm && !editingAssignment && (
          <div className="border-b border-ink-100 px-5 py-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <button
                onClick={() => setShowCreateForm(true)}
                className="px-3 py-1.5 text-sm border border-ink-900 text-ink-900 rounded-lg font-medium hover:bg-ink-900 hover:text-white transition-colors"
              >
                + Add Assignment
              </button>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {isCheckingDeletionEligibility && (
                  <span className="text-sm text-ink-500">
                    Checking deletion rules...
                  </span>
                )}
                <label className="flex items-center gap-2 text-sm text-ink-600">
                  <span className="font-medium text-ink-700">Sort by</span>
                  <select
                    value={sortField}
                    onChange={(event) =>
                      setSortField(event.target.value as AssignmentSortField)
                    }
                    className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-900 outline-none transition-colors focus:border-ink-400"
                  >
                    <option value="endDate">Due date</option>
                    <option value="createdAt">Created date</option>
                    <option value="startDate">Start date</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-sm text-ink-600">
                  <span className="font-medium text-ink-700">Order</span>
                  <select
                    value={sortOrder}
                    onChange={(event) =>
                      setSortOrder(event.target.value as AssignmentSortOrder)
                    }
                    className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-900 outline-none transition-colors focus:border-ink-400"
                  >
                    <option value="asc">Earliest first</option>
                    <option value="desc">Latest first</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Create/Edit Form */}
          {showCreateForm || editingAssignment ? (
            <AssignmentForm
              initialData={editingAssignment || undefined}
              onSubmit={showCreateForm ? handleCreate : handleUpdate}
              onCancel={() => {
                setShowCreateForm(false);
                setEditingAssignment(null);
              }}
              isEditing={!!editingAssignment}
            />
          ) : isLoading && assignments.length === 0 ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-primary-200 bg-primary-50/60 px-6 text-center">
              <Spinner size="lg" className="mb-4" />
              <h3 className="text-base font-semibold text-ink-900">
                Loading assignments...
              </h3>
              <p className="mt-1 text-sm text-ink-500">
                Please wait while the roadmap tasks are being prepared.
              </p>
              <div className="mt-5 w-full max-w-md space-y-2">
                <div className="h-16 animate-pulse rounded-2xl bg-white/80" />
                <div className="h-16 animate-pulse rounded-2xl bg-white/80" />
                <div className="h-16 animate-pulse rounded-2xl bg-white/80" />
              </div>
            </div>
          ) : (
            /* Assignment List - Card Layout */
            <>
              {assignments.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-6 py-14 text-center">
                  <div className="text-4xl">📋</div>
                  <h3 className="mt-4 text-lg font-semibold text-ink-900">
                    No assignments yet
                  </h3>
                  <p className="mt-2 text-sm text-ink-500">
                    {isTeacher
                      ? "Create your first assignment to get started."
                      : "No assignments have been posted for this roadmap."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedAssignments.map((assignment) => (
                    <div
                      key={assignment.id}
                      className={`flex items-start gap-4 p-4 border border-ink-200 rounded-xl hover:bg-ink-50 transition-colors cursor-pointer ${
                        !isTeacher && assignment.visibility === "hidden"
                          ? "hidden"
                          : ""
                      }`}
                      onClick={() =>
                        setExpandedAssignmentId(
                          expandedAssignmentId === assignment.id
                            ? null
                            : assignment.id,
                        )
                      }
                    >
                      {/* Left: Type Icon */}
                      <div className="flex-shrink-0 mt-1">
                        {assignment.type === "file" ? (
                          <FaFileAlt className="w-6 h-6 text-primary-500" />
                        ) : (
                          <FaTextWidth className="w-6 h-6 text-green-500" />
                        )}
                      </div>

                      {/* Right: Content */}
                      <div className="flex-1 min-w-0">
                        {/* Top: Title + Actions */}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="font-semibold text-ink-900 truncate">
                            {assignment.title}
                          </h3>
                          {isTeacher && (
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                onClick={() => openEditForm(assignment)}
                                className="p-1.5 text-ink-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <HiOutlinePencilAlt className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  handleToggleVisibility(assignment.id)
                                }
                                className="p-1.5 text-ink-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                                title={
                                  assignment.visibility === "visible"
                                    ? "Hide"
                                    : "Show"
                                }
                              >
                                {assignment.visibility === "visible" ? (
                                  <HiOutlineEyeOff className="w-4 h-4" />
                                ) : (
                                  <HiOutlineEye className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  onViewSubmissions?.(assignment);
                                  navigate(
                                    `/roadmap/${roadmapId}/assignments/${assignment.id}/submissions?title=${encodeURIComponent(
                                      assignment.title,
                                    )}`,
                                    {
                                      state: {
                                        assignmentTitle: assignment.title,
                                        returnTo: `/roadmap/${roadmapId}`,
                                      },
                                    },
                                  );
                                  onClose();
                                }}
                                className="p-1.5 text-ink-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                title="View Submissions"
                              >
                                <CiViewList className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(event) =>
                                  openDeleteModal(assignment, event)
                                }
                                className="p-1.5 text-ink-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                                title="Delete"
                                disabled={isCheckingDeletionEligibility}
                              >
                                <HiOutlineTrash className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Middle: Start and End Date */}
                        <div className="flex items-center gap-4 mb-2 text-sm text-ink-600">
                          <div className="flex items-center gap-1">
                            <span className="font-medium">Start:</span>
                            <span>{formatDate(assignment.startDate)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-medium">End:</span>
                            <span>{formatDate(assignment.endDate)}</span>
                          </div>
                          {isTeacher && (
                            <span className="text-ink-500">
                              ({assignment.submissionCount}/
                              {assignment.totalStudents} submissions)
                            </span>
                          )}
                        </div>

                        {/* Bottom: Description - Expandable */}
                        <div className="mt-2">
                          <p
                            className={`font-serif text-sm text-ink-500 leading-relaxed ${
                              expandedAssignmentId === assignment.id
                                ? "whitespace-pre-wrap break-words"
                                : "line-clamp-2"
                            }`}
                          >
                            {assignment.description}
                          </p>

                          {expandedAssignmentId === assignment.id && (
                            <div className="mt-3 space-y-3">
                              {/* Student grade + feedback */}
                              {!isTeacher && (() => {
                                const sub = mySubmissions.get(assignment.id);
                                if (!sub) return null;
                                const isGraded =
                                  sub.status === "GRADED" ||
                                  sub.status === "RETURNED";
                                return (
                                  <div
                                    className={`rounded-xl border p-3 ${
                                      isGraded
                                        ? "border-primary-200 bg-primary-50"
                                        : "border-amber-200 bg-amber-50"
                                    }`}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex items-center gap-2 mb-1.5">
                                      {isGraded ? (
                                        <FaStar className="text-amber-500 text-xs" />
                                      ) : (
                                        <FaComment className="text-amber-600 text-xs" />
                                      )}
                                      <span className="text-xs font-semibold text-ink-800">
                                        {isGraded
                                          ? "Your Grade"
                                          : "Submission Received"}
                                      </span>
                                    </div>
                                    {isGraded && sub.grade != null && (
                                      <div className="flex items-baseline gap-1 mb-1">
                                        <span className="text-2xl font-bold text-primary-700">
                                          {sub.grade}
                                        </span>
                                        <span className="text-sm text-ink-500">/ 100</span>
                                      </div>
                                    )}
                                    {sub.feedback && (
                                      <p className="text-xs text-ink-600 whitespace-pre-wrap">
                                        {sub.feedback}
                                      </p>
                                    )}
                                    {!isGraded && (
                                      <p className="text-xs text-amber-700">
                                        Submitted — waiting for review
                                      </p>
                                    )}
                                  </div>
                                );
                              })()}

                              {!isTeacher &&
                                (Boolean(mySubmissions.get(assignment.id)) ||
                                  (assignment.visibility === "visible" &&
                                    isAssignmentStillEditable(assignment))) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSubmit?.(assignment);
                                    }}
                                    className="px-2 py-1 text-xs border border-ink-900 text-ink-900 rounded hover:bg-ink-900 hover:text-white transition-colors"
                                  >
                                    {mySubmissions.get(assignment.id)
                                      ? isAssignmentStillEditable(assignment)
                                        ? "Submit another attempt"
                                        : "View submission"
                                      : "Submit"}
                                  </button>
                                )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Status Badge (for students) */}
                      {!isTeacher && (
                        <div className="flex-shrink-0">
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              assignment.visibility === "visible"
                                ? "bg-green-100 text-green-700"
                                : "bg-ink-100 text-ink-500"
                            }`}
                          >
                            {assignment.visibility === "visible"
                              ? "Active"
                              : "Hidden"}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {assignmentToDelete && (
        <div
          className="fixed inset-0 z-[220] flex items-center justify-center bg-black/40 px-4"
          onClick={() => !isLoading && setAssignmentToDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-50 p-3 text-red-600">
                <HiOutlineTrash className="h-5 w-5" />
              </div>

              <div className="flex-1">
                <h3 className="text-lg font-semibold text-ink-900">
                  Delete assignment?
                </h3>
                <p className="mt-2 text-sm text-ink-600">
                  You are about to remove{' '}
                  <span className="font-semibold text-ink-900">
                    {assignmentToDelete.title}
                  </span>
                  . This is only allowed because no student submission has been recorded yet. This action cannot be undone.
                </p>
                <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-red-700">
                    Assignment to delete
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink-900">
                    {assignmentToDelete.title}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words font-serif text-sm leading-relaxed text-ink-600">
                    {assignmentToDelete.description ||
                      'This assignment will no longer be available to learners.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignmentToDelete(null)}
                disabled={isLoading}
                className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-medium text-ink-600 transition-colors hover:border-ink-900 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? 'Deleting...' : 'Delete Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteBlockedState && (
        <div
          className="fixed inset-0 z-[220] flex items-center justify-center bg-black/40 px-4"
          onClick={() =>
            !isCheckingDeletionEligibility && setDeleteBlockedState(null)
          }
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-amber-50 p-3 text-amber-600">
                <FaComment className="h-5 w-5" />
              </div>

              <div className="flex-1">
                <h3 className="text-lg font-semibold text-ink-900">
                  Deletion blocked
                </h3>
                <p className="mt-2 text-sm text-ink-600">
                  <span className="font-semibold text-ink-900">
                    {deleteBlockedState.assignment.title}
                  </span>{" "}
                  cannot be deleted.
                </p>
                <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                  {deleteBlockedState.reason}
                </div>
                <p className="mt-3 text-sm text-ink-500">
                  Recommended actions: hide the assignment, edit it, or review
                  submissions.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              {deleteBlockedState.assignment.visibility === "visible" && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await handleToggleVisibility(deleteBlockedState.assignment.id);
                      setDeleteBlockedState(null);
                    } catch (err) {
                      console.error("Failed to hide assignment:", err);
                    }
                  }}
                  className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
                >
                  Hide assignment
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  openEditForm(deleteBlockedState.assignment);
                  setDeleteBlockedState(null);
                }}
                className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
              >
                Edit assignment
              </button>
              <button
                type="button"
                onClick={() => {
                  onViewSubmissions?.(deleteBlockedState.assignment);
                  navigate(
                    `/roadmap/${roadmapId}/assignments/${deleteBlockedState.assignment.id}/submissions?title=${encodeURIComponent(
                      deleteBlockedState.assignment.title,
                    )}`,
                    {
                      state: {
                        assignmentTitle: deleteBlockedState.assignment.title,
                        returnTo: `/roadmap/${roadmapId}`,
                      },
                    },
                  );
                  setDeleteBlockedState(null);
                  onClose();
                }}
                className="rounded-lg bg-ink-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink-800"
              >
                View submissions
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
