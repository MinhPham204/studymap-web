import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { useKeycloak } from "../../lib/keycloak-provider";
import ClassForm from "../../features/classes/ClassForm";
import { classError, classroomService, type Classroom, type ClassInput } from "../../features/classes/class.service";

export default function ClassesPage() {
  const { keycloak } = useKeycloak();
  const roles = keycloak.tokenParsed?.realm_access?.roles || [];
  const teacher = roles.includes("TEACHER");
  const student = roles.includes("STUDENT");
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    classroomService.list().then(data => { if (active) setClasses(data); })
      .catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  async function create(input: ClassInput) {
    setBusy(true); setError("");
    try { const classroom = await classroomService.create(input); navigate(`/classes/${classroom.classId}`); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 text-slate-900">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-blue-600 shadow-xs">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">My classes</h1>
            <p className="mt-1 text-sm text-slate-600">{teacher ? "Manage your classes and students." : "Your classes and classmates in one place."}</p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {student && (
          <Link
            to="/classes/join"
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-xs transition-all hover:bg-blue-50 active:scale-[0.98]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Join a class</span>
          </Link>
        )}
        {teacher && (
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Create class</span>
          </button>
        )}
      </div>
    </div>

    {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 shadow-xs">
      <span>{error}</span>
      {!creating && <button onClick={() => setReload(n => n + 1)} className="ml-3 font-semibold underline hover:no-underline">Retry</button>}
    </div>}

    {creating && <ClassForm busy={busy} onSave={create} onCancel={() => setCreating(false)} />}

    {loading ? (
      <p role="status" className="py-10 text-center text-sm text-slate-500">Loading classes...</p>
    ) : !error && classes.length === 0 ? (
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-xs">
          <BookOpen className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">No classes yet</h2>
        <p className="mt-1.5 max-w-sm text-sm text-slate-600">
          {teacher ? "Create your first class to welcome students." : "Ask your teacher for a class code or invitation link."}
        </p>
      </div>
    ) : (
      <div className="grid gap-5 sm:grid-cols-2">
        {classes.map(c => (
          <Link
            key={c.classId}
            to={`/classes/${c.classId}`}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
          >
            {/* Top accent bar */}
            <div
              className={`absolute left-0 top-0 h-1.5 w-full bg-linear-to-r ${
                c.owner
                  ? "from-blue-600 via-sky-500 to-indigo-500"
                  : "from-emerald-500 via-teal-400 to-cyan-500"
              } opacity-90 transition-opacity group-hover:opacity-100`}
            />

            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    c.owner
                      ? "border border-blue-200/80 bg-blue-50 text-blue-700"
                      : "border border-emerald-200/80 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${c.owner ? "bg-blue-600" : "bg-emerald-500"}`} />
                  {c.owner ? "Teacher" : "Enrolled"}
                </span>

                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-slate-400 transition-colors group-hover:bg-blue-50 group-hover:text-blue-600">
                  <GraduationCap className="h-4 w-4" />
                </div>
              </div>

              <h2 className="mt-3 break-words text-xl font-bold text-slate-900 transition-colors group-hover:text-blue-600">
                {c.name}
              </h2>

              <p className="mt-2 min-h-[36px] line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {c.description || <span className="italic text-slate-400">No description</span>}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                <span>{c.studentCount} students</span>
              </span>

              <span className="inline-flex items-center gap-1 font-semibold text-blue-600 transition-transform group-hover:translate-x-1">
                <span>View class</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    )}
  </main>;
}

