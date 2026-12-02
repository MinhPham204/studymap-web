import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { classError, classroomService, type Invitation } from "../../features/classes/class.service";

export default function JoinClassPage({ embedded = false, onBusyChange }: {
  embedded?: boolean; onBusyChange?: (busy: boolean) => void;
} = {}) {
  const [params] = useSearchParams();
  const initialCode = embedded ? "" : params.get("code") || "";
  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<Invitation | null>(null);
  const [previewCode, setPreviewCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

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

  const Container = embedded ? "div" : "main";
  return <Container className={embedded ? "space-y-5 text-[var(--foreground)]" : "mx-auto max-w-xl space-y-6 px-4 py-10 text-[var(--foreground)]"}>
    {!embedded && <Link to="/classes" className="text-[var(--accent)] hover:underline">← My classes</Link>}
    {embedded ? <h2 id="join-class-title" className="pr-10 text-2xl font-bold">Join a class</h2> : <h1 className="text-3xl font-bold">Join a class</h1>}
    <p id={embedded ? "join-class-description" : undefined} className="text-[var(--foreground-muted)]">Enter the class code from your teacher. You can review the invitation before joining.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}
    <form onSubmit={check} className="space-y-3">
      <label className="block font-medium">Class code<input required maxLength={100} value={code} disabled={busy}
        onChange={e => { setCode(e.target.value); setPreview(null); setPreviewCode(""); }}
        autoFocus={embedded} className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 font-mono focus-visible:outline-2 focus-visible:outline-[var(--accent)]" /></label>
      <button type="submit" disabled={busy || !code.trim()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-[var(--accent)] disabled:opacity-50">{busy ? "Please wait..." : "Review invitation"}</button>
    </form>
    {preview && <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6">
      <h2 className="break-words text-2xl font-semibold">{preview.name}</h2>
      <p className="whitespace-pre-wrap text-[var(--foreground-muted)]">{preview.description}</p>
      <p role="status">{preview.joined ? "You have already joined this class." : "You have not joined this class yet."}</p>
      <button onClick={join} disabled={busy} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-[var(--accent-fg)] disabled:opacity-50">{busy ? "Opening..." : preview.joined ? "Open class" : "Confirm and join"}</button>
    </section>}
  </Container>;
}
