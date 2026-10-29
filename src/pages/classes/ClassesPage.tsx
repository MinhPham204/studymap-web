import { useEffect, useMemo, useState } from "react";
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
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return q ? classes.filter(c => `${c.name} ${c.description ?? ""}`.toLocaleLowerCase().includes(q)) : classes;
  }, [classes, search]);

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

  return <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 text-ink-900 sm:px-6 lg:py-12">
    <header className="flex flex-wrap items-start justify-between gap-5">
      <div><p className="text-sm font-bold tracking-wide text-primary-700">LEARNING COMMUNITY</p><h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">My classes</h1>
        <p className="mt-2 text-ink-600">{teacher ? "Manage your classes and students." : "Your classes and classmates in one place."}</p></div>
      <div className="flex flex-wrap gap-3">
        {student && <Link to="/classes/join" className="rounded-xl border border-ink-300 bg-white px-4 py-2.5 font-semibold text-ink-800 transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">Join a class</Link>}
        {teacher && <button onClick={() => setCreating(true)} className="rounded-xl bg-primary-700 px-4 py-2.5 font-semibold text-white transition hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">Create class</button>}
      </div>
    </header>
    {classes.length > 0 && <label className="block max-w-xl text-sm font-semibold text-ink-800" htmlFor="class-search">Find a class
      <input id="class-search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or description" className="mt-2 w-full rounded-xl border border-ink-300 bg-white px-4 py-3 font-normal text-ink-900 placeholder:text-ink-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600" />
    </label>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}<button onClick={() => setReload(n => n + 1)} className="ml-3 font-semibold underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Retry</button></div>}
    {creating && <ClassForm busy={busy} onSave={create} onCancel={() => setCreating(false)} />}
    {loading ? <p role="status" className="rounded-xl bg-white p-6 text-ink-600">Loading classes...</p> : !error && classes.length === 0 ?
      <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center"><h2 className="text-lg font-bold">No classes yet</h2><p className="mt-2 text-ink-600">{teacher ? "Create your first class to welcome students." : "Ask your teacher for a class code or invitation link."}</p></div> :
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(c => <Link key={c.classId} to={`/classes/${c.classId}`} className="group rounded-2xl border border-ink-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
        <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-800">{c.owner ? "Teacher" : "Enrolled"}</span><h2 className="mt-4 break-words text-xl font-bold group-hover:text-primary-800">{c.name}</h2>
        <p className="mt-2 line-clamp-3 min-h-12 whitespace-pre-wrap break-words text-ink-600">{c.description || "No description"}</p><p className="mt-5 border-t border-ink-100 pt-4 text-sm text-ink-600">{c.studentCount} students</p>
      </Link>)}{!filtered.length && <p className="col-span-full rounded-xl bg-white p-8 text-center text-ink-600">No matching classes. <button onClick={() => setSearch("")} className="font-semibold text-primary-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600">Clear search</button></p>}</div>}
  </main>;
}
