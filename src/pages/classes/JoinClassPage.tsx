import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { classError, classroomService, type Invitation } from "../../features/classes/class.service";

export default function JoinClassPage() {
  const [params] = useSearchParams();
  const initialCode = params.get("code") || "";
  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<Invitation | null>(null);
  const [previewCode, setPreviewCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setCode(initialCode); setPreview(null); setPreviewCode(""); setError("");
    if (!initialCode.trim()) { setBusy(false); return; }
    setBusy(true);
    classroomService.preview(initialCode.trim()).then(data => {
      if (active) { setPreview(data); setPreviewCode(initialCode.trim()); }
    }).catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [initialCode]);

  async function check(event: FormEvent) {
    event.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setPreview(null); setError("");
    try { setPreview(await classroomService.preview(code.trim())); setPreviewCode(code.trim()); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  async function join() {
    if (!preview || previewCode !== code.trim() || busy) return;
    setBusy(true); setError("");
    try { const c = await classroomService.join(previewCode); navigate(`/classes/${c.classId}`, { replace: true }); }
    catch (e) { setError(classError(e)); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-xl space-y-6 px-4 py-10 text-slate-900">
    <Link to="/classes" className="text-blue-700 hover:underline">← My classes</Link>
    <h1 className="text-3xl font-bold">Join a class</h1>
    <p className="text-slate-600">Enter the class code from your teacher. You can review the invitation before joining.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}
    <form onSubmit={check} className="space-y-3">
      <label className="block font-medium">Class code<input required maxLength={100} value={code} disabled={busy}
        onChange={e => { setCode(e.target.value); setPreview(null); setPreviewCode(""); }}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3 font-mono" /></label>
      <button type="submit" disabled={busy || !code.trim()} className="rounded-lg border border-blue-600 px-4 py-2 text-blue-700 disabled:opacity-50">{busy ? "Please wait..." : "Review invitation"}</button>
    </form>
    {preview && <section className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50 p-6">
      <h2 className="break-words text-2xl font-semibold">{preview.name}</h2>
      <p className="whitespace-pre-wrap text-slate-600">{preview.description}</p>
      <p role="status">{preview.joined ? "You have already joined this class." : "You have not joined this class yet."}</p>
      <button onClick={join} disabled={busy} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "Opening..." : preview.joined ? "Open class" : "Confirm and join"}</button>
    </section>}
  </main>;
}
