import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "react-toastify";
import { LoadingState } from "../../../components/Spinner/Spinner";
import { sanitizeSubmissionHtml } from "../utils/sanitizeSubmissionHtml";
import AssignmentService from "../../../service/assignment.service";
import { storageService } from "../../../service/storage.service";
import type {
  AssignmentSubmission,
  AssignmentSubmissionFile,
} from "../../../types/dto/assignment";
import { useSubmission } from "../hooks/useSubmission";

interface SubmissionsListProps {
  assignmentId: string;
  allocationId?: string;
  logicalActivityId?: string;
  assignmentTitle: string;
  onClose: () => void;
  mode?: "modal" | "page";
  canGrade?: boolean;
  deadlineLabel?: string;
}

const FALLBACK_AVATAR = "/images/avatar.jpg";

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const getStatusLabel = (status: AssignmentSubmission["status"]) => {
  switch (status) {
    case "PENDING": return "Pending review";
    case "GRADED": return "Graded";
    case "RETURNED": return "Returned";
    case "REJECTED": return "Rejected";
    case "late": return "Late";
    case "submitted": return "Submitted";
    default: return status.replaceAll("_", " ");
  }
};

const getStatusStyle = (status: AssignmentSubmission["status"]) => {
  switch (status) {
    case "GRADED":
      return { bg: "bg-primary-50", text: "text-primary-700", dot: "bg-primary-500", border: "border-primary-200" };
    case "RETURNED":
      return { bg: "bg-cyan-50", text: "text-cyan-700", dot: "bg-cyan-500", border: "border-cyan-200" };
    case "REJECTED":
      return { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500", border: "border-red-200" };
    case "late":
      return { bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-500", border: "border-orange-200" };
    case "PENDING":
    case "submitted":
    default:
      return { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500", border: "border-amber-200" };
  }
};

const getSubmissionLabel = (submission: AssignmentSubmission) => {
  if (submission.type === "text") return "Text response";
  if (submission.files && submission.files.length > 1) {
    const primaryName = submission.fileName || submission.files[0]?.originalName || "Attachment";
    return `${primaryName} +${submission.files.length - 1} more`;
  }
  return submission.fileName || submission.files?.[0]?.originalName || "Attached file";
};

const getSubmissionFiles = (submission: AssignmentSubmission): AssignmentSubmissionFile[] => {
  if (submission.files?.length) return submission.files;
  if (!submission.fileUrl) return [];
  return [{
    fileId: submission.id,
    name: submission.fileName || "Attachment",
    originalName: submission.fileName || "Attachment",
    contentType: "application/octet-stream",
    size: 0,
    downloadUrl: submission.fileUrl,
    createdAt: submission.submittedAt,
  }];
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.32, 0.72, 0, 1] as const, delay: i * 0.06 },
  }),
};

export default function SubmissionsList({
  assignmentId,
  allocationId,
  logicalActivityId,
  assignmentTitle,
  onClose,
  mode = "modal",
  canGrade = true,
  deadlineLabel,
}: SubmissionsListProps) {
  const [selectedSubmission, setSelectedSubmission] = useState<AssignmentSubmission | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingFileUrl, setDownloadingFileUrl] = useState<string | null>(null);
  const [gradeInput, setGradeInput] = useState("");
  const [feedbackInput, setFeedbackInput] = useState("");
  const [isGrading, setIsGrading] = useState(false);
  const [page, setPage] = useState(1);

  const { submissions, isLoading, pagination, fetchSubmissions } = useSubmission({
    assignmentId,
    allocationId,
    logicalActivityId,
    onSuccess: () => {},
    onError: (err) => console.error("Failed to fetch submissions:", err),
  });

  useEffect(() => {
    setSelectedSubmission(null);
    setPage(1);
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId) return;
    void fetchSubmissions({ assignmentId, page, size: 10 });
  }, [assignmentId, page, fetchSubmissions]);

  useEffect(() => {
    if (submissions.length === 0) {
      setSelectedSubmission(null);
      return;
    }
    setSelectedSubmission((current) => {
      if (!current) return null;
      return submissions.find((s) => s.id === current.id) ?? submissions[0];
    });
  }, [submissions]);

  useEffect(() => {
    if (!selectedSubmission) {
      setGradeInput("");
      setFeedbackInput("");
      return;
    }
    setGradeInput(selectedSubmission.grade != null ? String(selectedSubmission.grade) : "");
    setFeedbackInput(selectedSubmission.feedback ?? "");
  }, [selectedSubmission]);

  const pendingCount = useMemo(
    () => submissions.filter((s) => s.status === "PENDING" || s.status === "submitted").length,
    [submissions],
  );
  const gradedCount = useMemo(
    () => submissions.filter((s) => s.status === "GRADED" || s.status === "RETURNED").length,
    [submissions],
  );
  const flaggedCount = useMemo(
    () => submissions.filter((s) => s.status === "late" || s.status === "REJECTED").length,
    [submissions],
  );

  const handleDownload = async (fileUrl: string, fileName: string) => {
    setDownloadError(null);
    setDownloadingFileUrl(fileUrl);
    try {
      await storageService.downloadFromUrl(fileUrl, fileName);
    } catch (error) {
      console.error("Failed to download submission file:", error);
      setDownloadError("Unable to download the file. Please try again.");
    } finally {
      setDownloadingFileUrl(null);
    }
  };

  const handleGradeSubmit = async () => {
    if (!selectedSubmission) return;
    if (!canGrade) {
      toast.info("Grading opens after the submission deadline.");
      return;
    }
    const gradeNum = parseInt(gradeInput, 10);
    if (Number.isNaN(gradeNum) || gradeNum < 0 || gradeNum > 100) {
      toast.error("Grade must be a number between 0 and 100.");
      return;
    }
    setIsGrading(true);
    try {
      const response = await AssignmentService.gradeSubmission(
        selectedSubmission.assignmentId,
        selectedSubmission.id,
        gradeNum,
        feedbackInput,
      );
      if (!response.result) throw new Error("Missing graded submission response");
      const updatedSubmission = AssignmentService.mapSubmission(response.result);
      setSelectedSubmission(updatedSubmission);
      await fetchSubmissions({ assignmentId, page, size: 10 });
      toast.success("Submission graded.");
    } catch {
      toast.error("Failed to grade submission. Please try again.");
    } finally {
      setIsGrading(false);
    }
  };

  const selectedFiles = selectedSubmission ? getSubmissionFiles(selectedSubmission) : [];
  const isPageMode = mode === "page";

  const containerClass = isPageMode
    ? "mx-auto w-full"
    : "fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm";

  const panelClass = isPageMode
    ? "w-full"
    : "w-full max-w-[1280px] max-h-[94vh] overflow-hidden rounded-3xl border border-black/[0.1] shadow-[0_32px_80px_rgba(0,0,0,0.22)]";

  return (
    <div className={containerClass}>
      <div className={`flex flex-col bg-white ${panelClass}`}>

        {/* Header */}
        <div className={`border-b border-black/[0.06] bg-white px-6 py-5 ${isPageMode ? "rounded-3xl" : "rounded-t-3xl"}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-700">
                <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
                Assignment review
              </span>
              <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-ink-950">
                Submissions
              </h2>
              <p className="mt-1 text-sm text-ink-500">{assignmentTitle}</p>
            </div>
            {!isPageMode && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-white text-ink-500 transition-all duration-300 hover:border-black/15 hover:bg-ink-50 hover:text-ink-900"
                aria-label="Close submissions panel"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>

          {/* Stats mini bento */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Total", value: pagination.totalElements, accent: "text-ink-900", dot: "bg-ink-400" },
              { label: "Pending", value: pendingCount, accent: "text-amber-700", dot: "bg-amber-500" },
              { label: "Graded", value: gradedCount, accent: "text-primary-700", dot: "bg-primary-500" },
              { label: "Attention", value: flaggedCount, accent: "text-red-700", dot: "bg-red-500" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-black/[0.05] bg-[#F8F8F7] px-3.5 py-3">
                <div className="flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">{s.label}</p>
                </div>
                <p className={`mt-1.5 text-2xl font-bold tabular-nums ${s.accent}`}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        {downloadError && (
          <div className="mx-5 mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {downloadError}
          </div>
        )}

        {!canGrade && (
          <div className="mx-5 mt-4 rounded-2xl border border-amber-200/60 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <span className="font-semibold">Grading locked</span> — opens after the deadline
            {deadlineLabel ? ` on ${deadlineLabel}` : ""}.
          </div>
        )}

        {/* List area */}
        <div className={`min-h-0 flex-1 overflow-y-auto px-5 py-5 ${isPageMode ? "min-h-[60vh]" : ""}`}>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-ink-900">
              Select a submission to review
            </p>
            <span className="rounded-xl border border-black/[0.06] bg-[#F8F8F7] px-2.5 py-1 text-xs font-medium text-ink-500">
              Page {pagination.currentPage}
            </span>
          </div>

          {isLoading ? (
            <div className="rounded-3xl border border-black/[0.06] bg-[#F8F8F7] px-4 py-14">
              <LoadingState size="md" label="Loading submissions…" description="Fetching the latest student work." />
            </div>
          ) : submissions.length === 0 ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-3xl border border-dashed border-black/[0.1] bg-[#F8F8F7] px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-ink-400">
                  <rect x="3" y="2" width="14" height="16" rx="2" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M6 7h8M6 10.5h8M6 14h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className="mt-4 text-base font-semibold text-ink-900">No submissions yet</h3>
              <p className="mt-1.5 max-w-xs text-sm text-ink-500">Student work will appear here once learners start submitting.</p>
            </div>
          ) : (
            <div className="grid gap-2">
              {submissions.map((submission, i) => {
                const ss = getStatusStyle(submission.status);
                return (
                  <motion.div
                    key={submission.id}
                    variants={fadeUp}
                    initial="hidden"
                    animate="show"
                    custom={i * 0.05}
                    className="group cursor-pointer rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-black/10 hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
                    onClick={() => setSelectedSubmission(submission)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-2xl bg-ink-100">
                        <img
                          src={submission.submitter.avatarUrl || FALLBACK_AVATAR}
                          alt={submission.submitter.displayName}
                          className="h-full w-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_AVATAR; }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-ink-900">{submission.submitter.displayName}</p>
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ss.bg} ${ss.text} ${ss.border}`}>
                            <span className={`h-1 w-1 rounded-full ${ss.dot}`} />
                            {getStatusLabel(submission.status)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink-400">{formatDate(submission.submittedAt)}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-xl border border-black/[0.07] bg-ink-50 px-2 py-1 text-[11px] font-medium text-ink-600">
                            {submission.type === "file" ? (
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><rect x="2" y="1" width="8" height="10" rx="1" stroke="currentColor" strokeWidth="1.2"/><path d="M4 5h4M4 7h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
                            ) : (
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 4h8M2 6.5h8M2 9h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
                            )}
                            {getSubmissionLabel(submission)}
                          </span>
                          {submission.grade != null && (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700">
                              <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor"><path d="M6 1l1.54 3.09L11 4.63 8.5 7.05l.59 3.45L6 8.77l-3.09 1.73.59-3.45L1 4.63l3.46-.54L6 1z"/></svg>
                              {submission.grade}/100
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-ink-400 opacity-0 transition-all duration-300 group-hover:opacity-100">
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.2"/>
                          <circle cx="6" cy="6" r="1.5" fill="currentColor"/>
                        </svg>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex flex-col gap-3 border-t border-black/[0.06] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-500">
              Page {pagination.currentPage} of {pagination.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page <= 1 || isLoading}
                className="rounded-full border border-black/[0.1] bg-white px-4 py-2 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                disabled={page >= pagination.totalPages || isLoading}
                className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition-all duration-300 hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Submission review panel */}
      <AnimatePresence>
        {selectedSubmission && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] as const }}
              className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-black/[0.1] bg-white shadow-[0_32px_80px_rgba(0,0,0,0.22)]"
            >
              {/* Review panel header */}
              <div className="border-b border-black/[0.06] bg-white px-6 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-2xl bg-ink-100">
                      <img
                        src={selectedSubmission.submitter.avatarUrl || FALLBACK_AVATAR}
                        alt={selectedSubmission.submitter.displayName}
                        className="h-full w-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_AVATAR; }}
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-600">Submission review</span>
                      <h3 className="mt-0.5 text-xl font-bold text-ink-950">{selectedSubmission.submitter.displayName}</h3>
                      <p className="text-sm tabular-nums text-ink-400">{formatDate(selectedSubmission.submittedAt)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-ink-500 transition-all duration-300 hover:border-black/15 hover:bg-ink-50 hover:text-ink-900"
                    aria-label="Close submission review"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid max-h-[calc(90vh-100px)] overflow-y-auto xl:grid-cols-[minmax(0,1fr)_340px]">
                {/* Content area */}
                <div className="space-y-4 p-5">
                  {/* Status/meta card */}
                  <div className="rounded-2xl border border-black/[0.06] bg-[#F8F8F7] p-4">
                    <div className="flex flex-wrap gap-2">
                      {(() => {
                        const ss = getStatusStyle(selectedSubmission.status);
                        return (
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${ss.bg} ${ss.text} ${ss.border}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${ss.dot}`} />
                            {getStatusLabel(selectedSubmission.status)}
                          </span>
                        );
                      })()}
                      <span className="rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-xs font-medium text-ink-600">
                        {selectedSubmission.type === "file" ? "File upload" : "Text response"}
                      </span>
                      {selectedSubmission.grade != null && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                          <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor"><path d="M6 1l1.54 3.09L11 4.63 8.5 7.05l.59 3.45L6 8.77l-3.09 1.73.59-3.45L1 4.63l3.46-.54L6 1z"/></svg>
                          {selectedSubmission.grade}/100
                        </span>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-white px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">Student</p>
                        <p className="mt-0.5 text-sm font-semibold text-ink-900">{selectedSubmission.studentId || "Student"}</p>
                      </div>
                      <div className="rounded-xl bg-white px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">Submission</p>
                        <p className="mt-0.5 truncate text-sm font-semibold text-ink-900">{getSubmissionLabel(selectedSubmission)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Text content */}
                  {selectedSubmission.type === "text" && selectedSubmission.content ? (
                    <div className="rounded-2xl border border-black/[0.06] bg-white p-5">
                      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Submission content</p>
                      <div
                        className="prose prose-sm max-w-none rounded-2xl border border-black/[0.05] bg-[#F8F8F7] p-4 text-ink-700"
                        dangerouslySetInnerHTML={{ __html: sanitizeSubmissionHtml(selectedSubmission.content) }}
                      />
                    </div>
                  ) : null}

                  {/* Files */}
                  {selectedFiles.length > 0 ? (
                    <div className="rounded-2xl border border-black/[0.06] bg-white p-5">
                      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Attached files</p>
                      <div className="space-y-2">
                        {selectedFiles.map((file) => (
                          <div
                            key={file.fileId}
                            className="flex flex-col gap-3 rounded-2xl border border-black/[0.05] bg-[#F8F8F7] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink-900">{file.originalName || file.name}</p>
                              <p className="mt-0.5 text-xs text-ink-400">{file.contentType}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDownload(file.downloadUrl, file.originalName || file.name)}
                              disabled={downloadingFileUrl === file.downloadUrl}
                              className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl border border-black/[0.1] bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                <path d="M6 2v6M3 7l3 3 3-3M2 11h8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              {downloadingFileUrl === file.downloadUrl ? "Downloading…" : "Download"}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Grade & feedback panel */}
                <div className="border-t border-black/[0.06] p-5 xl:border-l xl:border-t-0">
                  <div className="sticky top-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-400">Grade & feedback</p>

                    <div className="mt-4 space-y-3">
                      {!canGrade && (
                        <div className="rounded-2xl border border-amber-200/60 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                          Scoring opens after the assignment window ends.
                        </div>
                      )}

                      <div>
                        <label htmlFor="submission-grade" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">
                          Score (0–100)
                        </label>
                        <input
                          id="submission-grade"
                          type="number"
                          min={0}
                          max={100}
                          value={gradeInput}
                          onChange={(e) => setGradeInput(e.target.value)}
                          placeholder="Enter score…"
                          disabled={!canGrade || isGrading}
                          className="w-full rounded-2xl border border-black/[0.1] bg-[#F8F8F7] px-4 py-3 text-sm tabular-nums text-ink-900 outline-none transition-all duration-300 focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-400/15 disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label htmlFor="submission-feedback" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">
                          Feedback
                        </label>
                        <textarea
                          id="submission-feedback"
                          value={feedbackInput}
                          onChange={(e) => setFeedbackInput(e.target.value)}
                          placeholder="Write a short review for the student…"
                          rows={6}
                          disabled={!canGrade || isGrading}
                          className="w-full resize-none rounded-2xl border border-black/[0.1] bg-[#F8F8F7] px-4 py-3 text-sm text-ink-900 outline-none transition-all duration-300 focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-400/15 disabled:opacity-60"
                        />
                      </div>

                      {selectedSubmission.feedback && (
                        <div className="rounded-2xl border-l-2 border-primary-400 bg-primary-50 px-4 py-3 text-sm text-primary-700">
                          Existing feedback loaded.
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleGradeSubmit()}
                        disabled={isGrading || !gradeInput || !canGrade}
                        className="group/btn inline-flex w-full items-center justify-between rounded-full bg-ink-900 px-5 py-3 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
                      >
                        {isGrading ? "Saving…" : "Save review"}
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:scale-110">
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <path d="M2 5h6M5.5 2.5L8 5l-2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
