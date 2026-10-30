import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRightOnRectangle,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineChartBar,
  HiOutlineChevronDown,
  HiOutlineClipboardDocumentCheck,
  HiOutlineClock,
  HiOutlineCog6Tooth,
  HiOutlineExclamationCircle,
  HiOutlineMap,
  HiOutlineMegaphone,
  HiOutlinePencilSquare,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { IoCalendarOutline, IoSchoolOutline } from "react-icons/io5";
import { FaListCheck } from "react-icons/fa6";
import ClassDashboard from "../../features/classes/ClassDashboard";
import ClassLearningAlerts from "../../features/classes/ClassLearningAlerts";
import ClassForm from "../../features/classes/ClassForm";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import {
  classError,
  classroomService,
  type Classroom,
  type ClassInput,
  type ClassStudent,
  type ClassRoadmapAllocation,
} from "../../features/classes/class.service";
import { RoadmapService } from "../../service/roadmap.service";
import ClassActivityPlacementPanel from "../../features/classes/ClassActivityPlacementPanel";
import ClassRoadmapChangeHistory from "../../features/classes/ClassRoadmapChangeHistory";
import ClassRedoRequirementsPanel from "../../features/classes/ClassRedoRequirementsPanel";
import { allocationService, type Allocation } from "../../features/classes/allocation.service";
import { assignedRoadmapUrl } from "../../features/roadmap/assigned-roadmap";

async function resolveRoadmapName(
  classId: string,
  row: ClassRoadmapAllocation,
): Promise<readonly [string, string]> {
  try {
    const published = await classroomService.publishedAllocation(classId, row.allocationId);
    return [row.roadmapId, published.published.name] as const;
  } catch {
    try {
      const current = await RoadmapService.getCurrentPublishedRoadmap(row.roadmapId);
      return [row.roadmapId, current.result?.name || `Roadmap ${row.roadmapId}`] as const;
    } catch {
      return [row.roadmapId, `Roadmap ${row.roadmapId}`] as const;
    }
  }
}

export default function ClassDetailPage() {
  const { classId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const sections = ["roadmaps", "people", "announcements", "settings"] as const;
  type Section = (typeof sections)[number];
  const requested = searchParams.get("section");
  const section: Section = sections.includes(requested as Section)
    ? (requested as Section)
    : "roadmaps";
  const [openAllocation, setOpenAllocation] = useState<string | null>(null);
  const navigate = useNavigate();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | "leave" | null>(null);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);
  const [allocations, setAllocations] = useState<ClassRoadmapAllocation[]>([]);
  const [existingAllocations, setExistingAllocations] = useState<Allocation[]>([]);
  const [allocationsLoading, setAllocationsLoading] = useState(true);
  const [roadmapId, setRoadmapId] = useState("");
  const [publishedNames, setPublishedNames] = useState<Record<string, string>>({});
  const [assignableRoadmaps, setAssignableRoadmaps] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setClassroom(null);
    setEditing(false);
    setConfirm(null);
    setAllocations([]);
    setExistingAllocations([]);
    setPublishedNames({});
    setAllocationsLoading(true);
    classroomService
      .get(classId)
      .then((data) => {
        if (active) setClassroom(data);
      })
      .catch((e) => {
        if (active) setError(classError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classId, reload]);

  useEffect(() => {
    if (!classroom) return;
    let active = true;
    setAllocationsLoading(true);
    Promise.all([
      classroomService.allocations(classId),
      Promise.resolve(allocationService.list?.(classId) ?? []),
      classroom.owner
        ? RoadmapService.getMyRoadmap({ page: 1, size: 100 })
        : Promise.resolve(undefined),
    ])
      .then(async ([rows, existingRows, roadmapPage]) => {
        const publishedEntries = await Promise.all(
          rows.map((row) => resolveRoadmapName(classId, row)),
        );
        const roadmapRows = roadmapPage?.result?.data ?? [];
        const eligible = await Promise.all(
          roadmapRows.map(async (roadmap) => {
            try {
              const current = await RoadmapService.getCurrentPublishedRoadmap(roadmap.id);
              return current.result ? { id: roadmap.id, name: current.result.name } : null;
            } catch {
              return null;
            }
          }),
        );
        if (active) {
          setAllocations(rows);
          setExistingAllocations(existingRows);
          setPublishedNames(Object.fromEntries(publishedEntries));
          setAssignableRoadmaps(
            eligible.filter((row): row is { id: string; name: string } => row !== null),
          );
        }
      })
      .catch((e) => {
        if (active) setError(classError(e));
      })
      .finally(() => {
        if (active) setAllocationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classId, classroom]);

  async function assignRoadmap() {
    const value = roadmapId.trim();
    if (!value || busy) return;
    setBusy(true);
    setError("");
    try {
      await classroomService.createAllocation(classId, value);
      setRoadmapId("");
      const rows = await classroomService.allocations(classId);
      setAllocations(rows);
      const names = await Promise.all(
        rows.map((row) => resolveRoadmapName(classId, row)),
      );
      setPublishedNames(Object.fromEntries(names));
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  }

  async function save(input: ClassInput) {
    setBusy(true);
    setError("");
    try {
      setClassroom(await classroomService.edit(classId, input));
      setEditing(false);
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  }

  async function changeMembership() {
    if (!confirm || busy) return;
    setBusy(true);
    setError("");
    try {
      if (confirm === "leave") {
        await classroomService.leave(classId);
        navigate("/classes", { replace: true });
      } else {
        await classroomService.remove(classId, confirm.userId);
        setClassroom(await classroomService.get(classId));
      }
      setConfirm(null);
    } catch (e) {
      setError(classError(e));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!classroom?.joinCode) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`,
      );
      setCopied(true);
    } catch {
      setError("Unable to copy. Select and copy the invitation link below.");
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-ink-900 sm:px-6 lg:py-10">
      <Link
        to="/classes"
        className="group inline-flex items-center gap-1.5 rounded-xl border border-ink-200/70 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-ink-600 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
      >
        <span className="transition-transform group-hover:-translate-x-0.5">←</span>
        <span>My classes</span>
      </Link>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700 shadow-2xs"
        >
          <span>{error}</span>
          {!classroom && (
            <button
              className="cursor-pointer font-bold text-rose-800 underline hover:text-rose-950"
              onClick={() => setReload((n) => n + 1)}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {loading && <p role="status" className="text-sm font-medium text-ink-500">Loading class...</p>}

      {classroom && (
        <>
          {/* Header Card */}
          <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink-200/80 bg-white p-6 shadow-2xs">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-100/80 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-sky-800 shadow-2xs">
                  <HiOutlineAcademicCap className="h-3.5 w-3.5 text-sky-600" />
                  CLASSROOM
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50 px-2.5 py-0.5 text-xs font-semibold text-ink-600">
                  <IoSchoolOutline className="h-3.5 w-3.5 text-ink-500" />
                  {classroom.studentCount} học sinh
                </span>
              </div>

              <h1 className="break-words text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl lg:text-4xl">
                {classroom.name}
              </h1>

              {classroom.description && (
                <p className="mt-2 max-w-3xl whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-600">
                  {classroom.description}
                </p>
              )}
            </div>

            {classroom.owner ? (
              <button
                onClick={() => {
                  setSearchParams({ section: "settings" });
                  setEditing(true);
                }}
                disabled={busy}
                className="group inline-flex cursor-pointer self-start items-center gap-2 rounded-xl border border-ink-200/80 bg-white px-4 py-2 text-sm font-semibold text-ink-700 shadow-2xs transition-all hover:border-ink-300 hover:bg-ink-50 hover:text-ink-900 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50"
              >
                <HiOutlinePencilSquare className="h-4 w-4 text-ink-500" />
                <span>Edit class</span>
              </button>
            ) : (
              <button
                onClick={() => setConfirm("leave")}
                disabled={busy}
                className="group inline-flex cursor-pointer self-start items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-2 text-sm font-semibold text-rose-700 shadow-2xs transition-all hover:border-rose-300 hover:bg-rose-100 hover:text-rose-800 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50"
              >
                <HiOutlineArrowRightOnRectangle className="h-4 w-4 text-rose-500" />
                <span>Leave class</span>
              </button>
            )}
          </header>

          {/* Navigation Tabs */}
          <nav aria-label="Class sections" className="flex gap-2 overflow-x-auto border-b border-ink-200/80 pb-px">
            {([
              ["roadmaps", "Roadmaps", HiOutlineMap],
              ["people", "Students & groups", HiOutlineUserGroup],
              ["announcements", "Announcements", HiOutlineMegaphone],
              ["settings", "Settings", HiOutlineCog6Tooth],
            ] as const).map(([id, label, Icon]) => (
              <Link
                key={id}
                to={`?section=${id}`}
                aria-current={section === id ? "page" : undefined}
                className={`group inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${
                  section === id
                    ? "border-primary-600 text-primary-700"
                    : "border-transparent text-ink-500 hover:border-ink-300 hover:text-ink-800"
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-colors ${
                    section === id ? "text-primary-600" : "text-ink-400 group-hover:text-ink-600"
                  }`}
                />
                <span>{label}</span>
              </Link>
            ))}
          </nav>

          {editing && section === "settings" && (
            <ClassForm
              initial={classroom}
              busy={busy}
              onSave={save}
              onCancel={() => setEditing(false)}
            />
          )}

          {section === "settings" && classroom.owner && classroom.joinCode && (
            <section className="space-y-4 rounded-2xl border border-ink-200/80 bg-white p-6 shadow-2xs">
              <h2 className="text-lg font-bold text-ink-900">Invite students</h2>
              <p className="text-sm text-ink-600">
                Share this code or link with students you want to join your class.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-ink-700">
                  Class code
                  <input
                    readOnly
                    value={classroom.joinCode}
                    className="mt-1 w-full rounded-xl border border-ink-200/80 bg-ink-50/60 p-3 font-mono font-semibold text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                  />
                </label>
                <label className="block text-sm font-medium text-ink-700">
                  Invitation link
                  <input
                    readOnly
                    value={`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`}
                    className="mt-1 w-full rounded-xl border border-ink-200/80 bg-ink-50/60 p-3 text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                  />
                </label>
              </div>
              <button
                onClick={copyLink}
                className="cursor-pointer rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              >
                {copied ? "Link copied" : "Copy invitation link"}
              </button>
            </section>
          )}

          {section === "roadmaps" && (
            <section className="space-y-5 rounded-2xl border border-ink-200/80 bg-white p-5 sm:p-6 shadow-2xs">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-100 bg-sky-50 text-sky-600 shadow-2xs">
                    <HiOutlineMap className="h-4 w-4" />
                  </div>
                  <h2 className="text-xl font-bold text-ink-900">Roadmaps for this class</h2>
                </div>
                <p className="mt-1 text-sm text-ink-600">
                  Các roadmap được giao cho lớp. Mở roadmap để học và xem tiến độ theo từng lần giao.
                </p>
              </div>

              {classroom.owner && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-100/90 bg-sky-50/40 p-3 shadow-2xs">
                  <label className="sr-only" htmlFor="allocation-roadmap-id">
                    Published roadmap
                  </label>
                  <select
                    id="allocation-roadmap-id"
                    value={roadmapId}
                    onChange={(event) => setRoadmapId(event.target.value)}
                    className="min-w-64 flex-1 rounded-xl border border-ink-200/80 bg-white p-2.5 text-sm font-medium text-ink-800 shadow-2xs outline-none transition-all focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                  >
                    <option value="">Select a published roadmap</option>
                    {assignableRoadmaps.map((roadmap) => (
                      <option key={roadmap.id} value={roadmap.id}>
                        {roadmap.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={assignRoadmap}
                    disabled={busy || !roadmapId.trim()}
                    className="group inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary-600 bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700 hover:border-primary-700 hover:shadow-sm active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>Assign roadmap</span>
                  </button>
                </div>
              )}

              {allocationsLoading && (
                <div role="status" className="rounded-2xl border border-ink-200/60 bg-ink-50/50 p-6 text-center text-sm font-medium text-ink-600 shadow-2xs">
                  Đang tải roadmap của lớp…
                </div>
              )}

              {!allocationsLoading && !error && !allocations.length && !existingAllocations.length && (
                <div className="rounded-2xl border-2 border-dashed border-ink-200 bg-white/50 p-8 text-center shadow-2xs">
                  <p className="text-sm font-medium text-ink-500">No roadmaps assigned yet.</p>
                </div>
              )}

              {/* Modern Allocations List */}
              {!!allocations.length && (
                <ul className="space-y-3.5">
                  {allocations.map((allocation) => {
                    return (
                      <li
                        key={allocation.allocationId}
                        className="group relative space-y-3.5 rounded-2xl border border-ink-200/80 bg-white p-5 shadow-2xs transition-all duration-300 hover:border-sky-300 hover:shadow-sm"
                      >
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                          <div className="flex flex-1 items-start gap-3.5 min-w-0">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-sky-600 shadow-2xs transition-transform group-hover:scale-105">
                              <HiOutlineMap className="h-5 w-5" />
                            </div>

                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="break-words text-base font-bold text-ink-900 sm:text-lg">
                                  {publishedNames[allocation.roadmapId] || `Roadmap ${allocation.roadmapId}`}
                                </h3>
                                <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                                  Current Published
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0 shrink-0">
                            <Link
                              to={`/roadmap/${encodeURIComponent(allocation.roadmapId)}?classId=${encodeURIComponent(classId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`}
                              className="group/btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary-600 bg-primary-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700 hover:border-primary-700 hover:shadow-sm active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                            >
                              <span>Open roadmap</span>
                              <HiOutlineArrowTopRightOnSquare className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                            </Link>
                            <Link
                              to={`${classroom.owner ? "/assignments/teacher" : "/assignments/student"}?classId=${encodeURIComponent(classId)}&roadmapId=${encodeURIComponent(allocation.roadmapId)}&allocationId=${encodeURIComponent(allocation.allocationId)}`}
                              className="group/btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-ink-200/80 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-ink-700 shadow-2xs transition-all hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                            >
                              <FaListCheck className="h-3.5 w-3.5 text-primary-500 transition-colors" />
                              <span>Class assignments</span>
                            </Link>
                            <button
                              aria-expanded={openAllocation === allocation.allocationId}
                              aria-controls={`allocation-detail-${allocation.allocationId}`}
                              onClick={() =>
                                setOpenAllocation((current) =>
                                  current === allocation.allocationId ? null : allocation.allocationId,
                                )
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary-300 bg-primary-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-primary-800 shadow-2xs transition-all hover:bg-primary-100 hover:border-primary-400 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                            >
                              <span>{openAllocation === allocation.allocationId ? "Hide details" : "Details"}</span>
                              <HiOutlineChevronDown
                                className={`h-4 w-4 transition-transform duration-200 ${
                                  openAllocation === allocation.allocationId ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {openAllocation === allocation.allocationId && (
                          <div
                            id={`allocation-detail-${allocation.allocationId}`}
                            className="mt-4 space-y-4 rounded-xl border border-ink-200/60 bg-ink-50/60 p-4 shadow-inner"
                          >
                            {classroom.owner && (
                              <ClassActivityPlacementPanel
                                key={`${allocation.allocationId}-${reload}`}
                                classId={classId}
                                allocationId={allocation.allocationId}
                                roadmapId={allocation.roadmapId}
                              />
                            )}
                            <ClassRoadmapChangeHistory
                              classId={classId}
                              allocationId={allocation.allocationId}
                              roadmapId={allocation.roadmapId}
                              audience={classroom.owner ? "teacher" : "student"}
                            />
                            <ClassRedoRequirementsPanel
                              classId={classId}
                              allocationId={allocation.allocationId}
                              roadmapId={allocation.roadmapId}
                              audience={classroom.owner ? "teacher" : "student"}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Existing Allocations List */}
              {!!existingAllocations.length && (
                <ul className="space-y-3.5">
                  {existingAllocations.map((allocation) => (
                    <li
                      key={allocation.allocationId}
                      className="group relative flex flex-col justify-between gap-4 rounded-2xl border border-ink-200/80 bg-white p-5 shadow-2xs transition-all duration-300 hover:border-sky-300 hover:shadow-sm sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-1 items-start gap-3.5 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-sky-600 shadow-2xs transition-transform group-hover:scale-105">
                          <HiOutlineMap className="h-5 w-5" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-bold text-ink-900 sm:text-lg">
                              {allocation.name}
                            </h3>
                            {allocation.overdue && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                                <HiOutlineExclamationCircle className="h-3.5 w-3.5 text-rose-500" />
                                Quá hạn
                              </span>
                            )}
                          </div>

                          {allocation.completionRequirements && (
                            <div className="inline-flex max-w-full items-start gap-2 rounded-xl border border-sky-100/90 bg-sky-50/50 px-3 py-1.5 text-xs text-ink-700 shadow-2xs sm:text-sm">
                              <HiOutlineClipboardDocumentCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                              <div className="leading-snug break-words">
                                <span className="font-semibold text-ink-800 mr-1.5">Yêu cầu hoàn thành:</span>
                                <span className="text-ink-600">{allocation.completionRequirements}</span>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {allocation.schedule.deadline && (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200/70 bg-ink-50/80 px-2.5 py-1 text-ink-700 shadow-2xs">
                                <HiOutlineClock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                <span className="text-ink-500">Hạn học:</span>
                                <span className="font-semibold text-ink-800">
                                  {new Date(allocation.schedule.deadline).toLocaleString()}
                                </span>
                              </span>
                            )}
                            {!allocation.started && (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 shadow-2xs">
                                <IoCalendarOutline className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                <span>Bắt đầu: {new Date(allocation.schedule.startsAt).toLocaleString()}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center pt-2 sm:pt-0 shrink-0">
                        <Link
                          to={assignedRoadmapUrl(allocation)}
                          className="group/btn inline-flex w-full sm:w-auto cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-primary-600 bg-primary-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-700 hover:border-primary-700 hover:shadow-sm active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                        >
                          <span>Open roadmap</span>
                          <HiOutlineArrowTopRightOnSquare className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {confirm && (
            <section
              role="region"
              aria-labelledby="membership-title"
              className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-2xs"
            >
              <h2 id="membership-title" className="text-lg font-bold text-rose-900">
                {confirm === "leave" ? "Leave this class?" : `Remove ${confirm.displayName}?`}
              </h2>
              <p className="my-2.5 text-sm text-rose-700 leading-relaxed">
                {confirm === "leave"
                  ? "You will lose access to this class. You can rejoin with a valid invitation."
                  : "This student will lose access to the class."}
              </p>
              <div className="mt-4 flex gap-3">
                <button
                  disabled={busy}
                  onClick={changeMembership}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Updating..." : "Confirm"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => setConfirm(null)}
                  className="rounded-xl border border-ink-300 bg-white px-4 py-2 text-sm font-semibold text-ink-700 shadow-2xs hover:bg-ink-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </section>
          )}

          {section === "roadmaps" && (
            <details className="group rounded-2xl border border-ink-200/80 bg-white shadow-2xs overflow-hidden transition-all duration-200 hover:border-sky-300">
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 sm:p-5 font-bold text-ink-800 transition-colors hover:text-primary-700 hover:bg-ink-50/50 [&::-webkit-details-marker]:hidden">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-primary-600 shadow-2xs">
                    <HiOutlineChartBar className="h-5 w-5" />
                  </div>
                  <span>Báo cáo và cảnh báo các lần giao trước đây</span>
                </div>
                <HiOutlineChevronDown className="h-5 w-5 text-ink-400 transition-transform duration-200 group-open:rotate-180 group-hover:text-primary-600" />
              </summary>
              <div className="border-t border-ink-100 p-5 space-y-4 bg-ink-50/30">
                <ClassDashboard classId={classId} owner={classroom.owner} />
                <ClassLearningAlerts classId={classId} />
              </div>
            </details>
          )}

          {section === "people" && (
            <section className="space-y-5 rounded-2xl border border-ink-200/80 bg-white p-5 sm:p-6 shadow-2xs">
              <h2 className="mb-4 text-xl font-bold text-ink-900">Students ({classroom.studentCount})</h2>
              {!classroom.students?.length ? (
                <p className="text-slate-500">No students have joined yet.</p>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {classroom.students.map((s) => (
                    <li key={s.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-semibold text-ink-800">{s.displayName}</p>
                        <p className="text-sm text-ink-500">
                          Joined {new Date(s.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                      {classroom.owner && (
                        <button
                          onClick={() => setConfirm(s)}
                          disabled={busy}
                          aria-label={`Remove ${s.displayName}`}
                          className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <ClassGroups
                key={classId}
                classId={classId}
                owner={classroom.owner}
                students={classroom.students!}
              />
            </section>
          )}

          {section === "announcements" && (
            <section aria-label="Announcements">
              <ClassAnnouncements
                key={`announcements-${classId}`}
                classId={classId}
                owner={classroom.owner}
              />
            </section>
          )}
        </>
      )}
    </main>
  );
}
