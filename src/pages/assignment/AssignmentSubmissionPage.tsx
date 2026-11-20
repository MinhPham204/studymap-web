import { useEffect, useMemo, useState } from "react";
import { IoMdArrowBack } from "react-icons/io";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { LoadingState } from "../../components/Spinner/Spinner";
import FileSubmission from "../../features/assignment/components/FileSubmission";
import TextSubmission from "../../features/assignment/components/TextSubmission";
import AssignmentService from "../../service/assignment.service";
import type { AssignmentListItem } from "../../types/dto/assignment";

interface SubmissionPageState {
  assignmentTitle?: string;
  assignmentType?: "file" | "text";
  returnTo?: string;
  assignmentEndDate?: string;
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const, delay },
  }),
};

export default function AssignmentSubmissionPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { roadmapId, assignmentId } = useParams<{
    roadmapId: string;
    assignmentId: string;
  }>();
  const state = (location.state as SubmissionPageState | null) ?? null;
  const [assignment, setAssignment] = useState<AssignmentListItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const searchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const requestedAllocationId = searchParams.get("allocationId") || undefined;
  const requestedLogicalId = searchParams.get("logicalActivityId") || undefined;

  useEffect(() => {
    if (!assignmentId) {
      setIsLoading(false);
      return;
    }

    const fetchAssignment = async () => {
      try {
        setIsLoading(true);
        if (requestedAllocationId && !searchParams.get("roadmapVersionId")) {
          const matches: AssignmentListItem[] = [];
          let page = 1;
          let totalPages = 1;
          do {
            const response = await AssignmentService.getStudentWorkspace({ roadmapId, allocationId: requestedAllocationId, page, size: 100 });
            if (!response.result) throw new Error("Assignment scope could not be loaded.");
            matches.push(...AssignmentService.mapAssignments(response.result.data).filter(item => item.id === assignmentId && (!requestedLogicalId || item.logicalActivityId === requestedLogicalId)));
            totalPages = response.result.totalPages;
            page++;
          } while (page <= totalPages && !(requestedLogicalId && matches.length));
          setAssignment(matches.length === 1 ? matches[0] : null);
          return;
        }
        const response = await AssignmentService.getAssignment(assignmentId);
        setAssignment(
          response.result ? AssignmentService.mapAssignment(response.result) : null,
        );
      } catch (error) {
        console.error("Failed to load assignment detail", error);
        setAssignment(null);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchAssignment();
  }, [assignmentId, roadmapId, requestedAllocationId, requestedLogicalId, searchParams]);

  const assignmentTitle =
    assignment?.title ||
    state?.assignmentTitle ||
    searchParams.get("title") ||
    "Assignment submission";
  const assignmentType =
    assignment?.type ||
    state?.assignmentType ||
    (searchParams.get("type") as "file" | "text" | null) ||
    "text";
  const returnTo =
    state?.returnTo ||
    (assignment?.roadmapId
      ? `/assignments/student?roadmapId=${assignment.roadmapId}`
      : roadmapId
        ? `/assignments/student?roadmapId=${roadmapId}`
        : "/assignments/student");
  const assignmentEndDate =
    assignment?.endDate || state?.assignmentEndDate || searchParams.get("endDate") || "";
  const deadlineDate = assignmentEndDate ? new Date(assignmentEndDate) : null;
  const historyReadOnly = searchParams.get("historyReadOnly") === "true";
  const allocationId = searchParams.get("allocationId") || assignment?.allocationId || undefined;
  const logicalActivityId = requestedLogicalId || assignment?.logicalActivityId;
  const isEditable =
    !historyReadOnly && (
    assignment?.canEditSubmission ??
    (!deadlineDate || Number.isNaN(deadlineDate.getTime())
      ? true
      : deadlineDate.getTime() >= Date.now()));
  const deadlineLabel =
    deadlineDate && !Number.isNaN(deadlineDate.getTime())
      ? deadlineDate.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : undefined;

  if (!assignmentId) {
    return <Navigate to={returnTo} replace />;
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-gray-50">
        <div className="mx-auto flex min-h-dvh w-full max-w-4xl items-center px-4 py-10 sm:px-6">
          <div className="w-full rounded-3xl border border-black/[0.06] bg-white px-6 py-20 shadow-[0_4px_32px_rgba(0,0,0,0.08)]">
            <LoadingState
              size="md"
              label="Loading assignment…"
              description="Syncing the latest submission rules."
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gray-50">
      {/* Ambient glow blob */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-primary-100/30 blur-[80px] opacity-70"
      />

      <div className="relative mx-auto flex w-full max-w-4xl flex-col gap-7 px-4 py-10 sm:px-6">

        {/* Header */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={0}
          className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
        >
          <div>
            {/* Eyebrow pill */}
            <span className="inline-flex items-center rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-700">
              Assignment
            </span>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
              {assignmentTitle}
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-500">
              {historyReadOnly
                ? "This submission belongs to a previous roadmap version and is read-only."
                : isEditable
                ? "Review and update your submission until the deadline."
                : "The submission window has closed. This page is read-only."}
            </p>

            {deadlineLabel && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Due {deadlineLabel}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(returnTo)}
            className="group inline-flex flex-shrink-0 items-center gap-2 self-start rounded-full border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-700 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink-400 hover:shadow-md active:scale-[0.97]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 transition-transform duration-300 group-hover:-translate-x-0.5">
              <IoMdArrowBack className="h-3 w-3 text-ink-600" />
            </span>
            Back
          </button>
        </motion.div>

        {/* Submission card — double-bezel shell */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={0.1}
          className="rounded-[2rem] border border-ink-100/80 bg-white/60 p-2 shadow-2xl shadow-ink-900/8 backdrop-blur-sm"
        >
          {/* Inner core */}
          <div className="overflow-hidden rounded-[calc(2rem-0.5rem)] bg-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">
            {assignmentType === "file" ? (
              <FileSubmission
                assignmentId={assignmentId}
                allocationId={allocationId}
                logicalActivityId={logicalActivityId}
                assignmentTitle={assignmentTitle}
                onSubmitSuccess={() => {}}
                onCancel={() => navigate(returnTo)}
                isEditable={isEditable}
                deadlineLabel={deadlineLabel}
              />
            ) : (
              <TextSubmission
                assignmentId={assignmentId}
                allocationId={allocationId}
                logicalActivityId={logicalActivityId}
                assignmentTitle={assignmentTitle}
                onSubmitSuccess={() => {}}
                onCancel={() => navigate(returnTo)}
                isEditable={isEditable}
                deadlineLabel={deadlineLabel}
              />
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
