import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useBlocker, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, FileText, Link2, Save } from "lucide-react";
import { LoadingState } from "../../components/Spinner/Spinner";
import AssignmentForm from "../../features/assignment/components/AssignmentForm";
import ClassAssignmentComposer from "../../features/classes/ClassAssignmentComposer";
import { isAxiosError } from "axios";
import AssignmentService from "../../service/assignment.service";
import { ContentLibraryService } from "../../service/content-library.service";
import { RoadmapService } from "../../service/roadmap.service";
import type { AssignmentFormData, AssignmentListItem } from "../../types/dto/assignment";
import { isValidNewAssignment } from "./new-roadmap-assignment.validation";

type TeacherFilter = "ALL" | "VISIBLE" | "HIDDEN" | "ASSIGNED" | "PUBLISHED" | "LEGACY";

const statusConfig: Record<string, { bg: string; text: string; dot: string; border: string }> = {
  VISIBLE: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", border: "border-emerald-200" },
  HIDDEN: { bg: "bg-slate-50", text: "text-slate-500", dot: "bg-slate-300", border: "border-slate-200" },
};

const STATUS_FILTERS: { key: TeacherFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "VISIBLE", label: "Visible" },
  { key: "HIDDEN", label: "Hidden" },
];
const CLASS_FILTERS: { key: TeacherFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "ASSIGNED", label: "Assigned" },
  { key: "PUBLISHED", label: "Published" },
  { key: "LEGACY", label: "Legacy" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.32, 0.72, 0, 1] as const, delay: i * 0.07 },
  }),
};

type PendingAssignment = {
  context: "LIBRARY" | "ROADMAP_EDITOR";
  roadmapId?: string;
  roadmapName?: string;
  title: string;
  description: string;
  assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD";
};

function AssignmentCreationWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const pending = (location.state as { pendingRoadmapAssignment?: PendingAssignment } | null)?.pendingRoadmapAssignment;
  const [title, setTitle] = useState(pending?.title ?? "");
  const [instructions, setInstructions] = useState(pending?.description ?? "");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAssetId, setSavedAssetId] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  const attemptedPayload = useRef("");
  const exitPrompted = useRef(false);
  const valid = isValidNewAssignment(title, instructions);
  const dirty = Boolean(pending && !savedAssetId);
  const backTarget = useMemo(() => pending?.context === "ROADMAP_EDITOR" && pending.roadmapId
    ? `/roadmap/edt/${encodeURIComponent(pending.roadmapId)}` : "/content-library", [pending]);
  const blocker = useBlocker(() => dirty);

  useEffect(() => {
    if (blocker.state !== "blocked") { exitPrompted.current = false; return; }
    if (exitPrompted.current) return;
    exitPrompted.current = true;
    if (window.confirm("Discard this unsaved assignment? It has not been added to your library or roadmap.")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warnOnExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnOnExit);
    return () => window.removeEventListener("beforeunload", warnOnExit);
  }, [dirty]);

  const goBack = () => navigate(backTarget);

  if (!pending || (pending.context === "ROADMAP_EDITOR" && !pending.roadmapId)) return <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm"><h2 className="text-xl font-bold text-[var(--foreground)]">No assignment draft to edit</h2><p className="mt-2 text-sm text-[var(--foreground-muted)]">Start from Content Library or Roadmap Kit to choose where this assignment belongs.</p><button type="button" onClick={() => navigate("/content-library")} className="mt-5 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800">Open Content Library</button></section>;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true); setError("");
    try {
      const assignment = { title: title.trim(), description: instructions.trim(), type: pending.assignmentType,
        visible: false, fileUrl: attachmentUrl.trim() || undefined };
      const fingerprint = JSON.stringify(assignment);
      if (attemptedPayload.current && attemptedPayload.current !== fingerprint) requestId.current = crypto.randomUUID();
      attemptedPayload.current = fingerprint;
      const id = pending.roadmapId
        ? (await RoadmapService.createAndAttachDraftActivity(pending.roadmapId, {
          requestId: requestId.current, assetType: "ASSIGNMENT", scope: "ROADMAP", assignment,
        })).result?.assetId
        : (await ContentLibraryService.create({ type: "ASSIGNMENT", title: assignment.title, description: assignment.description, assignmentType: pending.assignmentType, fileUrl: assignment.fileUrl })).result?.id;
      if (!id) throw new Error("The saved assignment was not returned.");
      setSavedAssetId(id);
    } catch {
      setError("We couldn't save this assignment. Your draft is still here; check the information and try again.");
    } finally { setSaving(false); }
  };

  if (savedAssetId) return <section className="rounded-3xl border border-success-200 bg-[var(--surface)] p-8 text-center shadow-sm sm:p-10"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-success-50 text-success-700"><Save size={22}/></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-success-700">Saved</p><h2 className="mt-2 text-2xl font-bold text-[var(--foreground)]">Assignment saved</h2><p className="mt-3 text-sm leading-6 text-[var(--foreground-muted)]">“{title.trim()}” was saved{pending.roadmapId ? ` and attached to ${pending.roadmapName || "the selected roadmap"}` : " to your Content Library"}.</p><button type="button" onClick={() => navigate(backTarget, { replace: true, state: pending.context === "LIBRARY" ? { libraryAssetCreated: true, kind: "ASSIGNMENT", createdAssetId: savedAssetId } : { roadmapActivityCreated: true, assetType: "ASSIGNMENT", assetId: savedAssetId } })} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"><ArrowLeft size={16}/>Back to {pending.context === "LIBRARY" ? "library" : "roadmap"}</button></section>;

  return <section className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-[0_4px_32px_rgba(0,0,0,0.08)]">
      <header className="border-b border-black/[0.06] bg-[#FAFAF9] px-6 py-5 sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">New assignment</p>
          <h2 className="mt-2 text-xl font-bold text-ink-950 sm:text-2xl">Create assignment</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--foreground-muted)]">This stays as an unsaved draft until you save it.{pending.roadmapId ? <> It will be attached to <strong>{pending.roadmapName || "the selected roadmap"}</strong>.</> : " It will be saved to your Content Library without a roadmap."}</p>
        </header>
        <form onSubmit={save} className="space-y-6 p-6 sm:p-8">
          {error && <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
          <label className="block text-sm font-semibold text-[var(--foreground)]">Assignment name<input autoFocus required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Explain the water cycle" className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-base outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"/></label>
          <label className="block text-sm font-semibold text-[var(--foreground)]">Instructions<textarea required rows={7} maxLength={10000} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Describe what learners should do and how to complete the assignment." className="mt-2 w-full resize-y rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 leading-6 outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"/><span className="mt-1 block text-xs font-normal text-[var(--foreground-muted)]">Required. Tell learners what to submit.</span></label>
          <label className="block text-sm font-semibold text-[var(--foreground)]">Supporting material URL <span className="font-normal text-[var(--foreground-muted)]">(optional)</span><span className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--border)] px-3"><Link2 size={16} className="shrink-0 text-[var(--foreground-muted)]"/><input type="url" value={attachmentUrl} onChange={(event) => setAttachmentUrl(event.target.value)} placeholder="https://…" className="w-full bg-transparent py-3 text-sm outline-none"/></span><span className="mt-1 flex items-center gap-1 text-xs font-normal text-[var(--foreground-muted)]"><FileText size={13}/>A link to a file or reference learners may need.</span></label>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5"><span className="text-xs text-[var(--foreground-muted)]">No Start or End dates are used for roadmap assignments.</span><div className="flex gap-2"><button type="button" onClick={goBack} className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]">Cancel</button><button type="submit" disabled={!valid || saving} className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">{saving ? "Saving…" : <><Save size={16}/>Save assignment</>}</button></div></div>
        </form>
  </section>;
}

// Current Published allocation rows carry a logical activity ID without a legacy version pin.
const isPublishedAllocationAssignment = (assignment: AssignmentListItem, allocationId?: string) =>
  Boolean(allocationId && assignment.allocationId === allocationId &&
    assignment.logicalActivityId && !assignment.roadmapVersionId && assignment.canGrade);

const assignmentVisibility = (assignment: AssignmentListItem, allocationId?: string) => {
  if (assignment.assignmentSource === "CLASS_PLACEMENT") return "ASSIGNED";
  if (assignment.assignmentSource === "LEGACY") return "LEGACY";
  if (assignment.assignmentSource === "PUBLISHED_ROADMAP" || isPublishedAllocationAssignment(assignment, allocationId)) return "PUBLISHED";
  return assignment.visibility === "visible" ? "VISIBLE" : "HIDDEN";
};
export default function TeacherAssignmentsWorkspacePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roadmapId = searchParams.get("roadmapId") || undefined;
  const allocationId = searchParams.get("allocationId") || undefined;
  const editAssignmentId = searchParams.get("editAssignmentId") || undefined;
  const classId = searchParams.get("classId") || undefined;
  const [assignments, setAssignments] = useState<AssignmentListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TeacherFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "file" | "text">("ALL");
  const [editingAssignment, setEditingAssignment] = useState<AssignmentListItem | null>(null);
  const closeEditor = () => {
    setEditingAssignment(null);
    setUpdateError("");
    if (editAssignmentId) {
      const query = new URLSearchParams(location.search);
      query.delete("editAssignmentId");
      navigate(`${location.pathname}?${query.toString()}`, { replace: true });
    }
  };
  const [updateError, setUpdateError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    setStatusFilter("ALL");
    setEditingAssignment(null);
    setUpdateError("");
  }, [roadmapId, allocationId]);

  useEffect(() => {
    let active = true;
    async function fetchWorkspace() {
      setIsLoading(true);
      setLoadError("");
      try {
        const items: AssignmentListItem[] = [];
        let totalPages = 1;
        for (let page = 1; page <= totalPages && active; page++) {
          const response = await AssignmentService.getTeacherWorkspace({ roadmapId, allocationId, page, size: 100 });
          items.push(...AssignmentService.mapAssignments(response.result?.data ?? []));
          totalPages = response.result?.totalPages ?? 1;
        }
        if (active) {
          setAssignments(items);
          if (editAssignmentId) setEditingAssignment(items.find((assignment) => assignment.id === editAssignmentId) ?? null);
        }
      } catch {
        if (active) { setAssignments([]); setLoadError("Unable to load assignments."); }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void fetchWorkspace();
    return () => { active = false; };
  }, [roadmapId, allocationId, refresh, editAssignmentId]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((assignment) => {
      const visibility = assignmentVisibility(assignment, allocationId);
      const matchesSearch =
        assignment.title.toLowerCase().includes(search.toLowerCase()) ||
        (assignment.description || "").toLowerCase().includes(search.toLowerCase()) ||
        (assignment.roadmapName || "").toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || visibility === statusFilter;
      const matchesType = typeFilter === "ALL" || assignment.type === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [assignments, search, statusFilter, typeFilter, allocationId]);

  const handleUpdateAssignment = async (data: AssignmentFormData) => {
    if (!editingAssignment) return;
    setUpdateError("");
    try {
      await AssignmentService.updateAssignment(editingAssignment.id, data);
      closeEditor();
      setRefresh(count => count + 1);
    } catch (error) {
      setUpdateError(isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message || "Unable to save the assignment. Please try again."
        : "Unable to save the assignment. Please try again.");
    }
  };

  const stats = useMemo(() => {
    const visible = assignments.filter((assignment) => assignmentVisibility(assignment, allocationId) === "VISIBLE").length;
    return {
      total: assignments.length,
      visible,
      hidden: assignments.length - visible,
    };
  }, [assignments, allocationId]);

  const isCreating = location.pathname === "/assignments/new";
  const showForm = Boolean(editingAssignment) || isCreating;

  return (
    <div className="min-h-dvh bg-[#F8F8F7]">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[500px] w-[900px] rounded-full bg-primary-100/25 blur-[80px] opacity-60"
      />

      <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">

        {/* Top nav row */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={0}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-600 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-400" />
              Teacher workspace
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(classId ? `/classes/${encodeURIComponent(classId)}` : roadmapId ? `/roadmap/${roadmapId}` : "/dashboard")}
              className="group inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-ink-700 shadow-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-black/20 hover:shadow-md active:scale-[0.98]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 transition-transform duration-300 group-hover:-translate-x-0.5">
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M6.5 2L3.5 5L6.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              Back
            </button>
            {!allocationId && <button
              type="button"
              onClick={() => navigate(roadmapId ? `/roadmap/edt/${encodeURIComponent(roadmapId)}` : "/content-library")}
              className="group/btn inline-flex items-center gap-2 rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 group-hover/btn:rotate-90">
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M5 2V8M2 5H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
              Create in Roadmap Kit
            </button>}
          </div>
        </motion.div>

        {/* Page title */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={1}
          className="mt-8"
        >
          <h1 className="text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
            {allocationId ? "Class assignments" : "Assignments"}
          </h1>
          {!allocationId && <p className="mt-2 text-base text-ink-500">
            Create, organize, and review assignments across your roadmaps.
          </p>}
        </motion.div>

        {classId && allocationId ? <div className="mt-5">
          <ClassAssignmentComposer key={JSON.stringify([classId, allocationId, roadmapId])}
            classId={classId} allocationId={allocationId} roadmapId={roadmapId}
            onAssigned={() => { setStatusFilter("ALL"); setSearch(""); setTypeFilter("ALL"); setRefresh(count => count + 1); }} />
        </div> : (
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1.5}
            className="mt-4 rounded-2xl border border-amber-200/60 bg-amber-50 px-4 py-3 text-sm text-amber-700"
          >
            To assign work to a class, <Link className="underline" to="/classes">choose a class</Link> and open Class assignments from its roadmap.
          </motion.div>
        )}

        {/* Stats bento */}
        {!allocationId && <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={2}
          className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-3"
        >
          {[
            { label: "Total", value: stats.total, sub: "All assignments", accent: "text-ink-900" },
            { label: "Visible", value: stats.visible, sub: "Shown to learners", accent: "text-emerald-600" },
            { label: "Hidden", value: stats.hidden, sub: "Not visible to students", accent: "text-slate-600" },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              custom={2.5 + i * 0.1}
              className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_20px_rgba(0,0,0,0.05)]"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">{stat.label}</p>
              <p className={`mt-2 text-3xl font-bold tabular-nums ${stat.accent}`}>{stat.value}</p>
              <p className="mt-1 text-xs text-ink-400">{stat.sub}</p>
            </motion.div>
          ))}
        </motion.div>}

        {/* Create / edit form panel */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
              className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-[0_4px_32px_rgba(0,0,0,0.08)]"
            >
              {/* Double-bezel shell */}
              <div className="rounded-[calc(1.5rem-0.25rem)] border border-black/[0.04] bg-[#FAFAF9] p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">
                <div className="mb-5 border-b border-black/[0.06] pb-4">
                  <span className="inline-flex items-center rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-700">
                    {isCreating ? "Create assignment" : "Edit assignment"}
                  </span>
                  <h2 className="mt-2 text-lg font-bold tracking-tight text-ink-950">
                    {isCreating ? "Assignment details" : "Update assignment details"}
                  </h2>
                </div>
                {isCreating ? <AssignmentCreationWorkspace /> : <>
                  {updateError && <p role="alert" className="mb-4 text-sm text-red-700">{updateError}</p>}
                  <AssignmentForm
                  initialData={editingAssignment ? {
                    title: editingAssignment.title,
                    description: editingAssignment.description,
                    type: editingAssignment.type,
                    startDate: editingAssignment.startDate,
                    endDate: editingAssignment.endDate,
                    visibility: editingAssignment.visibility,
                  } : undefined}
                  onSubmit={handleUpdateAssignment}
                  onCancel={closeEditor}
                  isEditing
                  />
                </>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filters */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={3}
          className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-black/[0.06] bg-white p-1.5 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            {(allocationId ? CLASS_FILTERS.filter(({ key }) => key !== "LEGACY" ||
              assignments.some(assignment => assignment.assignmentSource === "LEGACY")) : STATUS_FILTERS).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                aria-pressed={statusFilter === f.key}
                className={`flex-shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  statusFilter === f.key
                    ? "bg-ink-900 text-white shadow-sm"
                    : "text-ink-500 hover:bg-ink-50 hover:text-ink-800"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" fill="none" viewBox="0 0 16 16">
                <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search…"
                className="w-44 rounded-xl border border-black/[0.08] bg-white py-2 pl-8 pr-3 text-sm text-ink-900 outline-none transition-all duration-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-400/15 placeholder:text-ink-400"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "ALL" | "file" | "text")}
              className="rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-sm text-ink-700 outline-none transition-all duration-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-400/15"
            >
              <option value="ALL">All types</option>
              <option value="file">File upload</option>
              <option value="text">Text response</option>
            </select>
          </div>
        </motion.div>

        {/* Assignment list */}
        <div className="mt-5">
          {isLoading ? (
            <div className="rounded-3xl border border-black/[0.06] bg-white px-6 py-20 shadow-[0_2px_20px_rgba(0,0,0,0.05)]">
              <LoadingState size="md" label="Loading workspace…" description="Collecting assignment operations." />
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-xl bg-white p-5">
              <p>{loadError}</p>
              <button type="button" className="mt-2 underline" onClick={() => setRefresh(count => count + 1)}>Retry</button>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="show"
              className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-black/[0.1] bg-white px-6 py-24 text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink-50 shadow-sm">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-ink-400">
                  <rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <h2 className="mt-5 text-lg font-semibold text-ink-900">No assignments match</h2>
              <p className="mt-1.5 text-sm text-ink-500">Adjust filters or create a new assignment.</p>
            </motion.div>
          ) : (
            <div className="grid gap-3">
              {filteredAssignments.map((assignment, i) => {
                const state = assignmentVisibility(assignment, allocationId);
                const readOnly = state === "PUBLISHED" || state === "ASSIGNED" || state === "LEGACY";
                const sc = statusConfig[state] ?? statusConfig.VISIBLE;

                return (
                  <motion.div
                    key={assignment.logicalActivityId ?? assignment.id}
                    variants={fadeUp}
                    initial="hidden"
                    animate="show"
                    custom={i * 0.06}
                    className="group rounded-3xl border border-black/[0.06] bg-white shadow-[0_2px_20px_rgba(0,0,0,0.05)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.1)] hover:-translate-y-0.5"
                  >
                    <div className="p-1.5">
                      <div className="overflow-hidden rounded-[calc(1.5rem-0.375rem)] bg-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">
                        <div className={`h-1 w-full ${sc.dot} opacity-60`} />
                        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${sc.bg} ${sc.text} ${sc.border}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
                                {state === "PUBLISHED" ? "Published" : state === "ASSIGNED" ? "Assigned" : state === "LEGACY" ? "Legacy" : state}
                              </span>
                              <span className="rounded-full border border-black/[0.08] bg-ink-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                                {assignment.type === "file" ? "File upload" : "Text response"}
                              </span>
                            </div>

                            <h2 className="mt-3 text-lg font-bold tracking-tight text-ink-950">
                              {assignment.title}
                            </h2>
                            <p className="mt-1 max-w-2xl text-sm leading-5 text-ink-500">{assignment.description}</p>

                            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                              <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">Roadmap</p>
                                <p className="mt-1 truncate text-sm font-medium text-ink-900">{assignment.roadmapName || assignment.roadmapId}</p>
                              </div>
                              {allocationId && assignment.effectiveDeadlineAt && <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">Due date</p>
                                <time className="text-sm" dateTime={assignment.effectiveDeadlineAt}>{new Date(assignment.effectiveDeadlineAt).toLocaleString()}</time>
                              </div>}
                              {assignment.canGrade && <div className="rounded-2xl bg-primary-50 px-3.5 py-3"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary-700">Review</p><p className="mt-1 text-sm font-medium text-primary-900">Submissions ready</p></div>}
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-row gap-2 sm:flex-col">
                            {!readOnly && <button
                              type="button"
                              onClick={() => { setUpdateError(""); setEditingAssignment(assignment); }}
                              className="inline-flex items-center justify-center rounded-full border border-black/[0.1] bg-white px-4 py-2 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 active:scale-[0.98]"
                            >
                              Edit
                            </button>}
                            <button
                              type="button"
                              onClick={() => navigate(`/roadmap/${assignment.roadmapId}/assignments/${assignment.id}/submissions${assignment.allocationId ? `?allocationId=${encodeURIComponent(assignment.allocationId)}&logicalActivityId=${encodeURIComponent(assignment.logicalActivityId || "")}` : ""}`)}
                              className="group/btn inline-flex items-center justify-between gap-2 rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 active:scale-[0.98]"
                            >
                              Review
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:translate-x-0.5">
                                <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                                  <path d="M3.5 2L6.5 5L3.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
