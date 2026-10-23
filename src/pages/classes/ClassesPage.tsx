import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
      <div><h1 className="text-3xl font-bold">My classes</h1>
        <p className="mt-2 text-slate-600">{teacher ? "Manage your classes and students." : "Your classes and classmates in one place."}</p></div>
      <div className="flex gap-3">
        {student && <Link to="/classes/join" className="rounded-lg border border-blue-600 px-4 py-2 text-blue-700">Join a class</Link>}
        {teacher && <button onClick={() => setCreating(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-white">Create class</button>}
      </div>
    </div>
    {error && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}
      {!creating && <button onClick={() => setReload(n => n + 1)} className="ml-3 underline">Retry</button>}</div>}
    {creating && <ClassForm busy={busy} onSave={create} onCancel={() => setCreating(false)} />}
    {loading ? <p role="status">Loading classes...</p> : !error && classes.length === 0 ?
      <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
        <h2 className="text-lg font-semibold">No classes yet</h2>
        <p className="mt-2 text-slate-600">{teacher ? "Create your first class to welcome students." : "Ask your teacher for a class code or invitation link."}</p>
      </div> : <div className="grid gap-4 sm:grid-cols-2">
        {classes.map(c => <Link key={c.classId} to={`/classes/${c.classId}`} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-blue-400">
          <span className="text-xs font-semibold uppercase text-blue-700">{c.owner ? "Teacher" : "Enrolled"}</span>
          <h2 className="mt-2 break-words text-xl font-semibold">{c.name}</h2>
          <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-slate-600">{c.description || "No description"}</p>
          <p className="mt-4 text-sm text-slate-500">{c.studentCount} students</p>
        </Link>)}
      </div>}
  </main>;
}
