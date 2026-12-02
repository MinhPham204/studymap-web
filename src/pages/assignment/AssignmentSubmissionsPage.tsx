import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { LoadingState } from "../../components/Spinner/Spinner";
import SubmissionsList from "../../features/assignment/components/SubmissionsList";
import AssignmentService from "../../service/assignment.service";
import type { AssignmentListItem } from "../../types/dto/assignment";

interface ReviewPageState {
  assignmentTitle?: string;
  returnTo?: string;
}

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.32, 0.72, 0, 1] as const, delay: i * 0.08 },
  }),
};

export default function AssignmentSubmissionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { roadmapId, assignmentId } = useParams<{
    roadmapId: string;
    assignmentId: string;
  }>();
  const state = (location.state as ReviewPageState | null) ?? null;
  const [assignment, setAssignment] = useState<AssignmentListItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const searchParams = new URLSearchParams(location.search);
  const allocationId = searchParams.get("allocationId") || undefined;
  const logicalActivityId = searchParams.get("logicalActivityId") || undefined;
  const assignmentTitle =
    assignment?.title || state?.assignmentTitle || searchParams.get("title") || "Submissions";
  const returnTo =
    state?.returnTo ||
    (searchParams.get("returnTo")?.startsWith("/classes/") ? searchParams.get("returnTo")! : undefined) ||
    (assignment?.roadmapId
      ? `/assignments/teacher?roadmapId=${assignment.roadmapId}`
      : roadmapId
        ? `/assignments/teacher?roadmapId=${roadmapId}`
        : "/assignments/teacher");

  useEffect(() => {
    if (!assignmentId) {
      setIsLoading(false);
      return;
    }
    const fetchAssignment = async () => {
      try {
        setIsLoading(true);
        if (allocationId) {
          const matches: AssignmentListItem[] = [];
          let page = 1;
          let totalPages = 1;
          do {
            const response = await AssignmentService.getTeacherWorkspace({ roadmapId, allocationId, page, size: 100 });
            if (!response.result) throw new Error("Class assignment could not be loaded.");
            matches.push(...AssignmentService.mapAssignments(response.result.data).filter(item => item.id === assignmentId && (!logicalActivityId || item.logicalActivityId === logicalActivityId)));
            totalPages = response.result.totalPages;
            page++;
          } while (page <= totalPages && !(logicalActivityId && matches.length));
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
  }, [assignmentId, allocationId, logicalActivityId, roadmapId]);

  if (!assignmentId) {
    return <Navigate to={returnTo} replace />;
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-[#F8F8F7]">
        <div className="mx-auto flex min-h-dvh w-full max-w-5xl items-center px-4 py-10 sm:px-6">
          <div className="w-full rounded-3xl border border-black/[0.06] bg-white px-6 py-20 shadow-[0_4px_32px_rgba(0,0,0,0.08)]">
            <LoadingState size="md" label="Loading submissions…" description="Checking deadline and review state." />
          </div>
        </div>
      </div>
    );
  }

  const deadlineLabel = assignment?.endDate
    ? new Date(assignment.endDate).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : undefined;

  return (
    <div className="min-h-dvh bg-[#F8F8F7]">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-primary-100/20 blur-[80px] opacity-60"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">

        {/* Top nav */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={0}
          className="flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-600 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
            Teacher review
          </span>
          <button
            type="button"
            onClick={() => navigate(returnTo)}
            className="group inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-ink-700 shadow-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-black/20 hover:shadow-md active:scale-[0.98]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 transition-transform duration-300 group-hover:-translate-x-0.5">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M6.5 2L3.5 5L6.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Back to workspace
          </button>
        </motion.div>

        {/* Page header */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={1}
          className="mt-8"
        >
          <h1 className="text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
            {assignmentTitle}
          </h1>
          <p className="mt-2 text-base text-ink-500">
            {assignment?.canGrade
              ? "Deadline closed — you can now grade and leave feedback on all submissions."
              : `Review mode is read-only until the deadline closes${deadlineLabel ? ` on ${deadlineLabel}` : ""}.`}
          </p>
          {!assignment?.canGrade && deadlineLabel && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Closes {deadlineLabel}
            </div>
          )}
          {assignment?.canGrade && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Grading is open
            </div>
          )}
        </motion.div>

        {/* Submissions panel */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={2}
          className="mt-8"
        >
          <SubmissionsList
            assignmentId={assignmentId}
            allocationId={allocationId}
            logicalActivityId={logicalActivityId}
            assignmentTitle={assignmentTitle}
            onClose={() => navigate(returnTo)}
            mode="page"
            canGrade={assignment?.canGrade ?? false}
            deadlineLabel={deadlineLabel}
          />
        </motion.div>
      </div>
    </div>
  );
}
