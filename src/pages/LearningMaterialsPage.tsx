import { ClipboardList, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import DirectionalTabPanel from "../components/Transitions/DirectionalTabPanel";
import { RoadmapService } from "../service/roadmap.service";
import { loadRoadmapView } from "../features/roadmap/loadRoadmapView";
import { useAppSelector } from "../store/hooks";
import type { RoadmapResponse } from "../types/dto/roadmap.dto";
import KnowledgeCheckDraftPanel from "../features/learning/knowledge-check/KnowledgeCheckDraftPanel";
import KnowledgeCheckChoiceEditor from "../features/learning/knowledge-check/KnowledgeCheckChoiceEditor";
import { knowledgeCheckApi, type PublishedVersion } from "../features/learning/knowledge-check/knowledge-check-api";
import { checkDraft, KnowledgeCheckClientError, knowledgeCheckTypes, sourceKey, type KnowledgeCheckDraft, type KnowledgeCheckSource, type KnowledgeCheckType } from "../features/learning/knowledge-check/knowledge-check-draft";
import { ensureNodePersisted } from "../features/learning/knowledge-check/knowledge-check-sync";
import KnowledgeCheckPublishActions from "../features/learning/knowledge-check/KnowledgeCheckPublishActions";
import { publicationApi, type AiPublication } from "../features/learning/knowledge-check/knowledge-check-publication-api";
import { toQuizQuestionCopies } from "../features/learning/knowledge-check/knowledge-check-quiz-adapter";

const field = "rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]";
const button = `${field} disabled:opacity-50`;
const quizTypes = knowledgeCheckTypes.filter(type => type !== "FLASHCARD");
type Editor = { draft: KnowledgeCheckDraft | null; types: readonly KnowledgeCheckType[]; key: number };

export default function LearningMaterialsPage() {
  const identity = useAppSelector(state => state.auth.user.profile);
  const location = useLocation();
  return <MaterialsWorkspace key={`${JSON.stringify(identity)}:${location.search}`} />;
}

interface WorkspaceProps {
  embedded?: boolean;
  quizModal?: boolean;
  libraryCreation?: boolean;
  kind?: "QUIZ" | "FLASHCARD";
  initialRoadmapId?: string;
  initialNodeId?: string;
  nodeContent?: string;
  onActivityChange?: (active: boolean) => void;
  initialView?: "create" | "library";
  onDone?: () => void;
  onPublished?: (publication: AiPublication) => void;
  onQuizGenerated?: (draft: KnowledgeCheckDraft, lessonTitle?: string) => void;
  onFlashcardsGenerated?: (draft: KnowledgeCheckDraft, lessonTitle?: string) => void;
}
export function MaterialsWorkspace({ embedded = false, quizModal = false, libraryCreation = false, kind, initialRoadmapId = "", initialNodeId = "", nodeContent, onActivityChange, initialView = "create", onDone, onPublished, onQuizGenerated, onFlashcardsGenerated }: WorkspaceProps = {}) {
  const navigate = useNavigate();
  const [routeParams, setRouteParams] = useSearchParams();
  const [localParams, setLocalParams] = useState(() => new URLSearchParams({ roadmapId: initialRoadmapId, nodeId: initialNodeId }));
  const params = embedded ? localParams : routeParams;
  const setParams = (next: Record<string, string>) => embedded ? setLocalParams(new URLSearchParams(next)) : setRouteParams(next);
  const roadmapId = params.get("roadmapId") ?? "";
  const nodeId = params.get("nodeId") ?? "";
  const versionId = params.get("versionId") ?? "";
  const [roadmaps, setRoadmaps] = useState<RoadmapResponse[]>([]);
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [versions, setVersions] = useState<PublishedVersion[]>([]);
  const [source, setSource] = useState<KnowledgeCheckSource | null>(null);
  const [drafts, setDrafts] = useState<KnowledgeCheckDraft[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const loadTransientQuiz = Boolean(onQuizGenerated && kind === "QUIZ");
  const loadTransientFlashcards = Boolean(onFlashcardsGenerated && kind === "FLASHCARD");
  const newQuizEditor = Boolean(editor && !editor.draft && editor.types.length && editor.types.every(type => type !== "FLASHCARD"));
  const transientQuiz = Boolean(loadTransientQuiz || loadTransientFlashcards || (!libraryCreation && !quizModal && newQuizEditor));
  const editorSequence = useRef(0);
  const [editingSource, setEditingSource] = useState(false);
  const [view, setView] = useState<"create" | "library" | "published">(initialView);
  const [publications, setPublications] = useState<AiPublication[]>([]);
  const [publicationError, setPublicationError] = useState("");
  const [publicationLoading, setPublicationLoading] = useState(false);
  const viewRef = useRef(view); viewRef.current = view;
  const [active, setActive] = useState(false);
  const [filter, setFilter] = useState(kind ?? "ALL");
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => { onActivityChange?.(active || loading); }, [active, loading, onActivityChange]);
  const scope = `${roadmapId}:${nodeId}:${versionId}:${reload}`;
  const currentScope = useRef(scope); currentScope.current = scope;
  useEffect(() => { currentScope.current = scope; return () => { currentScope.current = "unmounted"; }; }, [scope]);
  useEffect(() => {
    if (!active) return;
    const guard = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && link.target !== "_blank" && !window.confirm("There are unsaved changes or an operation in progress. Leave this page?")) {
        event.preventDefault(); event.stopPropagation();
      }
    };
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, [active]);
  const leave = () => !active || window.confirm("There are unsaved changes or an operation in progress. Leave this editor?");
  function select(next: Record<string, string>) {
    if (!leave()) return;
    setActive(false); setEditor(null); setParams(next);
  }
  useEffect(() => {
    let alive = true;
    setCatalogLoading(true); setCatalogError("");
    void RoadmapService.getMyRoadmap({ page, size: 20 }).then(response => {
      if (!response.result) throw new Error();
      if (alive) { setRoadmaps(response.result.data); setPages(response.result.totalPages || 1); }
    }).catch(() => { if (alive) setCatalogError("Unable to load roadmaps. Please try again."); })
      .finally(() => { if (alive) setCatalogLoading(false); });
    return () => { alive = false; };
  }, [page, reload]);
  useEffect(() => {
    let alive = true;
    setRoadmap(null); setVersions([]); setSource(null); setDrafts([]); setEditor(null); setActive(false); setError("");
    if (!roadmapId) return;
    setLoading(true);
    void (async () => {
      const [response, available] = await Promise.all([loadRoadmapView(roadmapId), knowledgeCheckApi.versions(roadmapId)]);
      if (!response.result) throw new Error();
      if (alive) { setRoadmap(response.result); setVersions(available); }
      if (nodeId) {
        const current = await knowledgeCheckApi.source(roadmapId, nodeId, versionId || undefined);
        if (viewRef.current === "create") await ensureNodePersisted(current, nodeContent);
        if (loadTransientQuiz || loadTransientFlashcards) {
          if (alive) {
            setSource(current); setDrafts([]);
            if (embedded && viewRef.current === "create") setEditor({ draft: null, types: kind === "FLASHCARD" ? ["FLASHCARD"] : quizTypes, key: ++editorSequence.current });
          }
          return;
        }
        const records = await knowledgeCheckApi.list(roadmapId, nodeId, versionId || undefined);
        records.forEach(draft => checkDraft(draft, current));
        if (alive) {
          setSource(current); setDrafts(records);
          if (embedded && viewRef.current === "create") setEditor({ draft: null, types: kind === "FLASHCARD" ? ["FLASHCARD"] : quizTypes, key: ++editorSequence.current });
        }
      }
    })().catch((failure: unknown) => { if (alive) setError(failure instanceof KnowledgeCheckClientError && failure.code === "SOURCE_CHANGED"
      ? "This lesson has unsaved changes. Save it, wait for sync, then reload the source."
      : "Unable to load AI drafts. Check your access and the selected lesson source, then retry."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [roadmapId, nodeId, versionId, reload, nodeContent, embedded, initialView, kind, loadTransientQuiz]);
  function open(draft: KnowledgeCheckDraft | null, types: readonly KnowledgeCheckType[]) {
    if (!leave()) return;
    setActive(false); setEditor({ draft, types, key: ++editorSequence.current });
  }
  const visible = drafts.filter(d => !d.items.length || filter === "ALL" || d.items.some(i => filter === "FLASHCARD" ? i.type === "FLASHCARD" : i.type !== "FLASHCARD"));
  function switchView(next: "create" | "library" | "published") {
    if (!leave()) return;
    setActive(false); setView(next);
    if (!source && error) setReload(value => value + 1);
    setEditor(next === "create" && source ? { draft: null, types: kind === "FLASHCARD" ? ["FLASHCARD"] : quizTypes, key: ++editorSequence.current } : null);
  }
  useEffect(() => {
    let alive = true;
    if (view !== "published" || !roadmapId || !nodeId) return;
    setPublicationLoading(true); setPublicationError(""); setPublications([]);
    void publicationApi.list(roadmapId, nodeId).then(records => { if (alive) setPublications(records); })
      .catch(() => { if (alive) setPublicationError("Unable to load published content. Refresh to retry."); })
      .finally(() => { if (alive) setPublicationLoading(false); });
    return () => { alive = false; };
  }, [view, roadmapId, nodeId, reload]);
  async function verifySource() {
    const current = await knowledgeCheckApi.source(roadmapId, nodeId, versionId || undefined);
    await ensureNodePersisted(current, nodeContent);
    if (!source || sourceKey(current) !== sourceKey(source) || currentScope.current !== scope) throw new KnowledgeCheckClientError("SOURCE_CHANGED");
  }
  const generatedQuiz = onQuizGenerated ?? (newQuizEditor && roadmapId && nodeId ? (draft: KnowledgeCheckDraft, lessonTitle?: string) => {
    navigate("/quizzes/new/questions", {
      state: {
        pendingQuizCreation: {
          context: "NODE", roadmapId, nodeId,
          quiz: { title: `${lessonTitle || "AI-generated"} Quiz`, durationMinutes: 20, visible: false },
          requestId: crypto.randomUUID(),
        },
        copyQuizQuestions: toQuizQuestionCopies(draft.items),
      },
    });
  } : undefined);
  const generatedFlashcards = onFlashcardsGenerated;
  return <div className={`mx-auto w-full max-w-7xl space-y-6 text-[var(--foreground)] ${libraryCreation ? "pt-4" : embedded ? "py-3" : "px-4 py-8"}`}>
    {!embedded && <h1 className="text-3xl font-semibold">Learning materials</h1>}
    {!quizModal && !transientQuiz && <nav aria-label="AI workflow" className={libraryCreation ? "flex flex-wrap gap-x-6 px-5 text-sm font-semibold sm:px-10" : "flex gap-2 border-b border-[var(--border)] pb-3"}>
      {(["create", "library", "published"] as const).map(tab => (
        <button key={tab} type="button" aria-pressed={view === tab} onClick={() => switchView(tab)}
          className={libraryCreation ? `border-b-2 py-2 ${view === tab ? "border-[var(--primary)] text-[var(--accent)]" : "border-transparent"}` : `${button} ${view === tab ? "bg-[var(--surface-muted)] font-semibold" : ""}`}>
          {tab === "create" ? (libraryCreation && kind === "QUIZ" ? "Generate" : "Generate new") : tab === "published" ? "Published" : libraryCreation ? <>Saved drafts {source && !loading && visible.length > 0 && <span className="rounded-full bg-indigo-100 px-1.5 text-xs text-indigo-900">{visible.length}</span>}</> : `Saved drafts (${visible.length})`}
        </button>
      ))}
    </nav>}
    <DirectionalTabPanel activeIndex={view === "create" ? 0 : view === "library" ? 1 : 2} className={libraryCreation ? "space-y-6 px-5 pb-8 sm:px-10 sm:pb-10" : "space-y-6"}>

    {libraryCreation && view === "create" && source && !editingSource ? (
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
        <div><p className="text-sm font-semibold text-[var(--accent)]">{kind === "FLASHCARD" ? "Active lesson source" : "Selected Lesson"}</p><h3 className="mt-1 text-lg font-semibold">{roadmap?.nodes.find(n => n.nodeId === nodeId)?.label ?? "Selected lesson"}</h3><p className="text-sm text-[var(--foreground-muted)]">{roadmap?.name} · {versionId ? "Published lesson" : "Draft"}</p></div>
        <button type="button" className={button} onClick={() => setEditingSource(true)}>Change lesson</button>
      </section>
    ) : (
    <section aria-label="Lesson source" className={libraryCreation ? "grid gap-4 sm:grid-cols-2" : "flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"}>
      {libraryCreation && <div className="flex justify-between gap-3 sm:col-span-2"><div><h3 className="text-lg font-semibold">Lesson source</h3><p className="text-sm text-[var(--foreground-muted)]">Select the curriculum unit to generate questions from.</p></div>{view === "create" && !source && <span className="shrink-0 pt-1 text-xs font-semibold uppercase text-[var(--foreground-muted)]">Step 1 of 2</span>}</div>}

      {initialNodeId ? <div className="min-w-0 flex-1"><p className="text-xs uppercase text-[var(--foreground-muted)]">Lesson</p><p className="font-semibold">{roadmap?.nodes.find(n => n.nodeId === nodeId)?.label ?? "Selected lesson"}</p><p className="truncate text-sm text-[var(--foreground-muted)]">{roadmap?.name}</p></div> : <>
      <label className="grid gap-1">Roadmap<select className={field + (libraryCreation ? " w-full min-w-0" : "")} value={roadmapId} disabled={catalogLoading} onChange={e => select(e.target.value ? { roadmapId: e.target.value } : {})}>
        <option value="">Select roadmap</option>
        {roadmapId && !roadmaps.some(r => r.id === roadmapId) && <option value={roadmapId}>{roadmap?.name ?? "Selected roadmap"}</option>}
        {roadmaps.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select></label>
      {(!libraryCreation || pages > 1) && <div className="flex items-center gap-2"><button className={button} disabled={page <= 1 || catalogLoading} onClick={() => setPage(p => p - 1)}>Previous</button><span>{page}/{pages}</span><button className={button} disabled={page >= pages || catalogLoading} onClick={() => setPage(p => p + 1)}>Next</button></div>}
      <label className="grid gap-1">Lesson<select className={field + (libraryCreation ? " w-full min-w-0 disabled:opacity-60" : "")} value={nodeId} disabled={!roadmap || loading || !!initialNodeId} onChange={e => select({ roadmapId, nodeId: e.target.value, ...(versionId ? { versionId } : {}) })}>
        <option value="">{libraryCreation && !roadmapId ? "Select a roadmap first" : "Select lesson"}</option>
        {nodeId && !roadmap?.nodes.some(n => n.nodeId === nodeId) && <option value={nodeId}>Selected lesson</option>}
        {roadmap?.nodes.map(n => <option key={n.nodeId} value={n.nodeId}>{n.label || n.nodeId}</option>)}
      </select></label>
      </>}
      {(!libraryCreation || nodeId) && <label className="grid gap-1">Lesson source version<select className={field} value={versionId} disabled={!roadmap || loading} onChange={e => select({ roadmapId, nodeId, ...(e.target.value ? { versionId: e.target.value } : {}) })}>
        <option value="">Current lesson (Draft)</option>{versions.map(v => <option key={v.versionId} value={v.versionId}>Published lesson · {new Date(v.publishedAt).toLocaleString()}</option>)}
      </select></label>}
      {!libraryCreation && <button type="button" className={button} disabled={loading} onClick={() => { if (leave()) setReload(v => v + 1); }}>{quizModal ? "Refresh source" : "Refresh drafts"}</button>}
      {libraryCreation && view === "create" && source && editingSource && (
        <div className="flex justify-end sm:col-span-2">
          <button type="button" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]" onClick={() => setEditingSource(false)}>
            Use selected lesson
          </button>
        </div>
      )}
    </section>
    )}
    {(loading || catalogLoading) && <p role="status">Loading AI drafts…</p>}
    {(error || catalogError) && <p role="alert">{error || catalogError}</p>}
    {libraryCreation && view === "create" && !source ? <div className="grid min-h-52 place-content-center justify-items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-5 py-8 text-center"><span className="mb-2 rounded-xl bg-indigo-100 p-3 text-[var(--accent)]"><ClipboardList size={24} aria-hidden="true" /></span><h3 className="text-lg font-semibold">Select a lesson to begin</h3><p className="text-sm text-[var(--foreground-muted)]">Choose a roadmap and lesson above to configure {kind === "FLASHCARD" ? "flashcard" : "question"} generation.</p></div> : !roadmapId && <p>Select a roadmap and lesson to get started.</p>}
    {roadmap && !embedded && <Link className="underline" target="_blank" rel="noopener noreferrer" to={`/roadmap/edt/${encodeURIComponent(roadmapId)}`}>Open lesson editor</Link>}
    {libraryCreation && view === "library" && !editor && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Saved AI drafts</h2>

            <button type="button"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50"
              disabled={loading || !roadmapId || !nodeId} onClick={() => { if (leave()) setReload(v => v + 1); }}>
              <RefreshCw aria-hidden="true" size={16} />
              {loading ? "Refreshing…" : "Refresh drafts"}
            </button>

        </div>
    )}
    {source && !loading && !error && <>
      {!embedded && !transientQuiz && <div className="flex flex-wrap gap-3">{kind !== "FLASHCARD" && <button className={button} onClick={() => open(null, quizTypes)}>New AI quiz</button>}{kind !== "QUIZ" && <button className={button} onClick={() => open(null, ["FLASHCARD"])}>New AI flashcards</button>}</div>}
      {!embedded && source.kind === "DRAFT" && <button className={button} disabled={active || loading} onClick={() => {
        if (!window.confirm("Publish the saved roadmap as an immutable lesson source? This does not publish questions or flashcards.")) return;
        setLoading(true);
        void verifySource().then(() => knowledgeCheckApi.publish(source)).then(v => {
          if (currentScope.current === scope) select({ roadmapId, nodeId, versionId: v.versionId });
        }).catch(() => setError("Unable to publish the lesson source. Check saved content and retry."))
          .finally(() => setLoading(false));
      }}>Publish saved roadmap</button>}
      {(view === "library" || (!embedded && view !== "published")) && !editor && <section aria-label="Saved drafts" className="space-y-3">
        {!libraryCreation && <h2 className="text-xl font-semibold">Saved AI drafts</h2>}
        <p className="text-sm text-[var(--foreground-muted)]">Showing saved drafts for this lesson source. Drafts from older source revisions are not included.</p>
        {!kind && <label>Content type <select className={field} value={filter} onChange={e => setFilter(e.target.value)}><option value="ALL">All</option><option value="QUIZ">Quiz</option><option value="FLASHCARD">Flashcard</option></select></label>}
        {!visible.length && <p>No saved drafts for this source yet.</p>}
        <div className="grid gap-3 md:grid-cols-2">{visible.map(d => <article key={d.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h3 className="font-semibold">{d.items.some(i => i.type === "FLASHCARD") ? d.items.some(i => i.type !== "FLASHCARD") ? "Quiz and flashcards (legacy draft)" : "Flashcard set" : "Quiz set"} · {d.items.length} items</h3>
          <p className="truncate text-sm">{d.items[0]?.prompt ?? "Empty draft"}</p><p className="text-sm">Draft · {d.id.slice(0, 8)}</p>
          <button className={button} onClick={() => open(d, d.items.length ? [...new Set(d.items.map(i => i.type))] : knowledgeCheckTypes)}>Review draft</button>
        </article>)}</div>
      </section>}
      {!quizModal && !transientQuiz && <p className="text-sm text-[var(--foreground-muted)]">Drafts remain private until approved and published. Lesson source versions are separate from quiz/flashcard publication.</p>}
      {view === "published" && <section aria-label="Published AI content" className="space-y-3">
        <h2 className="text-xl font-semibold">Published for learners</h2>
        <p className="text-sm">All published copies for this node, including older lesson revisions.</p>
        {publicationLoading && <p role="status">Loading publications…</p>}
        {publicationError && <p role="alert">{publicationError}</p>}
        {!publicationLoading && !publicationError && !publications.length && <p>No published AI content yet. Review a saved draft, approve it, then publish.</p>}
        {publications.map(p => <article key={p.id} className="space-y-2 rounded-xl border border-[var(--border)] p-4"><h3 className="font-semibold">{p.settings.title}</h3><p>Published · {new Date(p.publishedAt).toLocaleString()}</p>
          {p.quizId && <Link className="block underline" to={`/quizzes/${encodeURIComponent(p.quizId)}/questions`}>Open published quiz</Link>}
          {p.flashcardSetId && <Link className="block underline" to={`/flashcards/teacher?roadmapId=${encodeURIComponent(roadmapId)}`}>Open published flashcards</Link>}
        </article>)}
      </section>}
      {editor && <KnowledgeCheckDraftPanel key={`${sourceKey(source)}:${editor.key}`} source={source} contextKey="materials" quizModal={quizModal || (libraryCreation && kind === "QUIZ")} onGenerated={generatedQuiz || generatedFlashcards ? draft => (generatedQuiz ?? generatedFlashcards)?.(draft, roadmap?.nodes.find(node => node.nodeId === nodeId)?.label) : undefined} initialDraft={editor.draft} allowedTypes={editor.types} onActivityChange={setActive}
        renderPublication={(draft, blocked, onBusyChange) => <KnowledgeCheckPublishActions key={`${draft.id}:${draft.editRevision ?? 0}`} draft={draft} blocked={blocked} onBusyChange={onBusyChange} quizModal={quizModal} onDone={quizModal || (libraryCreation && kind === "QUIZ") ? onDone : undefined}
          onPublished={p => { if (currentScope.current === scope) { setPublications(records => [p, ...records.filter(r => r.id !== p.id)]); onPublished?.(p); } }} />}
        onDone={() => { if (onDone) onDone(); else switchView("library"); }}
        client={{ ...knowledgeCheckApi.client,
          generate: async request => { await verifySource(); const result = checkDraft(await (generatedQuiz ? knowledgeCheckApi.quizPreview(request) : generatedFlashcards ? knowledgeCheckApi.flashcardPreview(request) : knowledgeCheckApi.client.generate(request)), request.source); if (!generatedQuiz && !generatedFlashcards && currentScope.current === scope) setDrafts(ds => [result, ...ds]); return result; },
          regenerate: async (id, request) => { await verifySource(); const result = checkDraft(await knowledgeCheckApi.client.regenerate(id, request), request.source); if (currentScope.current === scope) setDrafts(ds => [result, ...ds.filter(d => d.id !== id)]); return result; },
          save: async (id, items, ref) => { await verifySource(); const result = checkDraft(await knowledgeCheckApi.client.save(id, items, ref), ref, id); if (currentScope.current === scope) setDrafts(ds => ds.map(d => d.id === id ? result : d)); return result; },
          delete: async (id) => { await knowledgeCheckApi.client.delete(id); if (currentScope.current === scope) setDrafts(ds => ds.filter(d => d.id !== id)); },
        }} renderChoiceEditor={(item, id, onChange) => <KnowledgeCheckChoiceEditor item={item} draftId={id} onChange={onChange} />} />}
    </>}
    </DirectionalTabPanel>
    {libraryCreation && view === "create" && !source && (
      <footer className="flex flex-wrap items-center gap-3 bg-[var(--surface-muted)] px-5 py-4 sm:px-10">
        <button type="button" onClick={onDone} className="rounded border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold">Cancel</button>
        <p className="ml-auto text-xs text-[var(--foreground-muted)]">Select roadmap and lesson to enable generation</p>
        <button type="button" disabled className="rounded bg-indigo-100 px-5 py-2.5 text-sm font-semibold text-slate-600 disabled:cursor-not-allowed">{kind === "FLASHCARD" ? "Generate flashcards" : "Generate quiz"}</button>
      </footer>
    )}
  </div>;
}
