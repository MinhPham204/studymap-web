import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Edit3,
  LogOut,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import ClassForm from "../../features/classes/ClassForm";
import ClassGroups from "../../features/classes/ClassGroups";
import ClassAnnouncements from "../../features/classes/ClassAnnouncements";
import ClassAllocations from "../../features/classes/ClassAllocations";
import ClassDashboard from "../../features/classes/ClassDashboard";
import ClassLearningAlerts from "../../features/classes/ClassLearningAlerts";
import { classError, classroomService, type Classroom, type ClassInput, type ClassStudent } from "../../features/classes/class.service";

export default function ClassDetailPage() {
  const { classId = "" } = useParams();
  const navigate = useNavigate();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ClassStudent | "leave" | null>(null);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setClassroom(null); setEditing(false); setConfirm(null);
    classroomService.get(classId).then(data => { if (active) setClassroom(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

  async function save(input: ClassInput) {
    setBusy(true); setError("");
    try { setClassroom(await classroomService.edit(classId, input)); setEditing(false); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function changeMembership() {
    if (!confirm || busy) return;
    setBusy(true); setError("");
    try {
      if (confirm === "leave") { await classroomService.leave(classId); navigate("/classes", { replace: true }); }
      else { await classroomService.remove(classId, confirm.userId); setClassroom(await classroomService.get(classId)); }
      setConfirm(null);
    } catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    if (!classroom?.joinCode) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch { setError("Unable to copy. Select and copy the invitation link below."); }
  }

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 text-slate-900">
    <div>
      <Link to="/classes" className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 transition-colors hover:text-blue-700 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        <span>My classes</span>
      </Link>
    </div>

    {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 shadow-xs">
      <span>{error}</span>
      {!classroom && <button className="ml-3 font-semibold underline hover:no-underline" onClick={() => setReload(n => n + 1)}>Retry</button>}
    </div>}

    {loading && <p role="status" className="py-4 text-sm text-slate-500">Loading class...</p>}

    {classroom && <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="break-words text-3xl font-extrabold tracking-tight text-slate-900">{classroom.name}</h1>
          {classroom.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{classroom.description}</p>}
        </div>
        {classroom.owner ? (
          <button
            onClick={() => setEditing(true)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            <Edit3 className="h-4 w-4 text-slate-500" />
            <span>Edit class</span>
          </button>
        ) : (
          <button
            onClick={() => setConfirm("leave")}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 shadow-xs transition-all hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
          >
            <LogOut className="h-4 w-4 text-rose-600" />
            <span>Leave class</span>
          </button>
        )}
      </div>

      {editing && <ClassForm initial={classroom} busy={busy} onSave={save} onCancel={() => setEditing(false)} />}

      {classroom.owner && classroom.joinCode && (
        <section className="space-y-4 rounded-2xl border border-blue-200/90 bg-linear-to-b from-blue-50/80 via-blue-50/30 to-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Invite students</h2>
              <p className="text-xs text-slate-500">Share this code or link with students you want to join your class.</p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Class code
              <input
                readOnly
                value={classroom.joinCode}
                className="mt-1.5 w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 shadow-xs outline-none"
              />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Invitation link
              <input
                readOnly
                value={`${window.location.origin}/classes/join?code=${encodeURIComponent(classroom.joinCode)}`}
                className="mt-1.5 w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none"
              />
            </label>
          </div>

          <div className="pt-1">
            <button
              onClick={copyLink}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? "Link copied" : "Copy invitation link"}</span>
            </button>
          </div>
        </section>
      )}

      {confirm && (
        <section role="region" aria-labelledby="membership-title" className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 shadow-xs">
          <h2 id="membership-title" className="text-base font-semibold text-rose-900">
            {confirm === "leave" ? "Leave this class?" : `Remove ${confirm.displayName}?`}
          </h2>
          <p className="text-sm text-rose-700">
            {confirm === "leave"
              ? "You will lose access to this class. You can rejoin with a valid invitation."
              : "This student will lose access to the class."}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={busy}
              onClick={changeMembership}
              className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-rose-700 active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? "Updating..." : "Confirm"}
            </button>
            <button
              disabled={busy}
              onClick={() => setConfirm(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98]"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 shadow-xs">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Students ({classroom.studentCount})</h2>
              <p className="text-xs text-slate-500">Manage enrolled students and class members.</p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {classroom.studentCount} {classroom.studentCount === 1 ? "student" : "students"}
          </span>
        </div>

        {!classroom.students?.length ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No students have joined yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="py-3 px-4">Student</th>
                  <th scope="col" className="py-3 px-4">Joined Date</th>
                  <th scope="col" className="py-3 px-4">Status</th>
                  {classroom.owner && <th scope="col" className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {classroom.students.map(s => (
                  <tr key={s.userId} className="transition-colors hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-200/60 bg-linear-to-br from-blue-100 to-sky-50 text-xs font-bold text-blue-700 shadow-xs">
                          {(s.displayName || "S").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{s.displayName}</p>
                          <p className="text-[11px] font-mono text-slate-400">ID: {s.userId.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>Joined {new Date(s.joinedAt).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Enrolled
                      </span>
                    </td>
                    {classroom.owner && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setConfirm(s)}
                          disabled={busy}
                          aria-label={`Remove ${s.displayName}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ClassGroups key={classId} classId={classId} owner={classroom.owner} students={classroom.students!} />
      <ClassDashboard key={`dashboard-${classId}`} classId={classId} owner={classroom.owner} />
      <ClassLearningAlerts key={`alerts-${classId}`} classId={classId} />
      <ClassAllocations key={`allocations-${classId}`} classId={classId} owner={classroom.owner} />
      <ClassAnnouncements key={`announcements-${classId}`} classId={classId} owner={classroom.owner} />
    </>}
  </main>;
}

