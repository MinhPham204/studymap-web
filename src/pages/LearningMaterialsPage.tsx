import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { RoadmapService } from "../service/roadmap.service";
import { useAppSelector } from "../store/hooks";
import type { RoadmapResponse } from "../types/dto/roadmap.dto";
import KnowledgeCheckDraftPanel from "../features/learning/knowledge-check/KnowledgeCheckDraftPanel";
import KnowledgeCheckChoiceEditor from "../features/learning/knowledge-check/KnowledgeCheckChoiceEditor";
import { knowledgeCheckApi, type PublishedVersion } from "../features/learning/knowledge-check/knowledge-check-api";
import { checkDraft, KnowledgeCheckClientError, knowledgeCheckTypes, sourceKey, type KnowledgeCheckDraft, type KnowledgeCheckSource, type KnowledgeCheckType } from "../features/learning/knowledge-check/knowledge-check-draft";
import { ensureNodePersisted } from "../features/learning/knowledge-check/knowledge-check-sync";
import KnowledgeCheckPublishActions from "../features/learning/knowledge-check/KnowledgeCheckPublishActions";
import { publicationApi, type AiPublication } from "../features/learning/knowledge-check/knowledge-check-publication-api";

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
  kind?: "QUIZ" | "FLASHCARD";
  initialRoadmapId?: string;
  initialNodeId?: string;
  nodeContent?: string;
  onActivityChange?: (active: boolean) => void;
  initialView?: "create" | "library";
  onDone?: () => void;
  onPublished?: (publication: AiPublication) => void;
}
export function MaterialsWorkspace({ embedded = false, quizModal = false, kind, initialRoadmapId = "", initialNodeId = "", nodeContent, onActivityChange, initialView = "create", onDone, onPublished }: WorkspaceProps = {}) {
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
  const editorSequence = useRef(0);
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
      const [response, available] = await Promise.all([RoadmapService.getRoadmapById(roadmapId), knowledgeCheckApi.versions(roadmapId)]);
      if (!response.result) throw new Error();
      if (alive) { setRoadmap(response.result); setVersions(available); }
      if (nodeId) {
        const current = await knowledgeCheckApi.source(roadmapId, nodeId, versionId || undefined);
        if (viewRef.current === "create") await ensureNodePersisted(current, nodeContent);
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
  }, [roadmapId, nodeId, versionId, reload, nodeContent, embedded, initialView, kind]);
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
  return <div className={`mx-auto w-full max-w-7xl space-y-6 text-[var(--foreground)] ${embedded ? "py-3" : "px-4 py-8"}`}>
    {!embedded && <h1 className="text-3xl font-semibold">Learning materials</h1>}
    {!quizModal && <nav aria-label="AI workflow" className="flex gap-2 border-b border-[var(--border)] pb-3">
      <button className={`${button} ${view === "create" ? "bg-[var(--surface-muted)] font-semibold" : ""}`} aria-pressed={view === "create"} onClick={() => switchView("create")}>Generate new</button>
      <button className={`${button} ${view === "library" ? "bg-[var(--surface-muted)] font-semibold" : ""}`} aria-pressed={view === "library"} onClick={() => switchView("library")}>Saved drafts ({visible.length})</button>
      <button className={`${button} ${view === "published" ? "bg-[var(--surface-muted)] font-semibold" : ""}`} aria-pressed={view === "published"} onClick={() => switchView("published")}>Published</button>
    </nav>}
    <section aria-label="Lesson source" className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      {initialNodeId ? <div className="min-w-0 flex-1"><p className="text-xs uppercase text-[var(--foreground-muted)]">Lesson</p><p className="font-semibold">{roadmap?.nodes.find(n => n.nodeId === nodeId)?.label ?? "Selected lesson"}</p><p className="truncate text-sm text-[var(--foreground-muted)]">{roadmap?.name}</p></div> : <>
      <label className="grid gap-1">Roadmap<select className={field} value={roadmapId} disabled={catalogLoading} onChange={e => select(e.target.value ? { roadmapId: e.target.value } : {})}>
        <option value="">Select roadmap</option>
        {roadmapId && !roadmaps.some(r => r.id === roadmapId) && <option value={roadmapId}>{roadmap?.name ?? "Selected roadmap"}</option>}
        {roadmaps.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select></label>
      <div className="flex items-center gap-2"><button className={button} disabled={page <= 1 || catalogLoading} onClick={() => setPage(p => p - 1)}>Previous</button><span>{page}/{pages}</span><button className={button} disabled={page >= pages || catalogLoading} onClick={() => setPage(p => p + 1)}>Next</button></div>
      <label className="grid gap-1">Lesson<select className={field} value={nodeId} disabled={!roadmap || loading || !!initialNodeId} onChange={e => select({ roadmapId, nodeId: e.target.value, ...(versionId ? { versionId } : {}) })}>
        <option value="">Select lesson</option>
        {nodeId && !roadmap?.nodes.some(n => n.nodeId === nodeId) && <option value={nodeId}>Selected lesson</option>}
        {roadmap?.nodes.map(n => <option key={n.nodeId} value={n.nodeId}>{n.label || n.nodeId}</option>)}
      </select></label>
      </>}
      <label className="grid gap-1">Lesson source version<select className={field} value={versionId} disabled={!roadmap || loading} onChange={e => select({ roadmapId, nodeId, ...(e.target.value ? { versionId: e.target.value } : {}) })}>
        <option value="">Current lesson (Draft)</option>{versions.map(v => <option key={v.versionId} value={v.versionId}>Published lesson · {new Date(v.publishedAt).toLocaleString()}</option>)}
      </select></label>
      <button type="button" className={button} disabled={loading} onClick={() => { if (leave()) setReload(v => v + 1); }}>{quizModal ? "Refresh source" : "Refresh drafts"}</button>
    </section>
    {(loading || catalogLoading) && <p role="status">Loading AI drafts…</p>}
    {(error || catalogError) && <p role="alert">{error || catalogError}</p>}
    {!roadmapId && <p>Select a roadmap and lesson to get started.</p>}
    {roadmap && !embedded && <Link className="underline" target="_blank" rel="noopener noreferrer" to={`/roadmap/edt/${encodeURIComponent(roadmapId)}`}>Open lesson editor</Link>}
    {source && !loading && !error && <>
      {!embedded && <div className="flex flex-wrap gap-3">{kind !== "FLASHCARD" && <button className={button} onClick={() => open(null, quizTypes)}>New AI quiz</button>}{kind !== "QUIZ" && <button className={button} onClick={() => open(null, ["FLASHCARD"])}>New AI flashcards</button>}</div>}
      {!embedded && source.kind === "DRAFT" && <button className={button} disabled={active || loading} onClick={() => {
        if (!window.confirm("Publish the saved roadmap as an immutable lesson source? This does not publish questions or flashcards.")) return;
        setLoading(true);
        void verifySource().then(() => knowledgeCheckApi.publish(source)).then(v => {
          if (currentScope.current === scope) select({ roadmapId, nodeId, versionId: v.versionId });
        }).catch(() => setError("Unable to publish the lesson source. Check saved content and retry."))
          .finally(() => setLoading(false));
      }}>Publish saved roadmap</button>}
      {(view === "library" || (!embedded && view !== "published")) && !editor && <section aria-label="Saved drafts" className="space-y-3">
        <h2 className="text-xl font-semibold">Saved AI drafts</h2>
        <p className="text-sm text-[var(--foreground-muted)]">Showing saved drafts for this lesson source. Drafts from older source revisions are not included.</p>
        {!kind && <label>Content type <select className={field} value={filter} onChange={e => setFilter(e.target.value)}><option value="ALL">All</option><option value="QUIZ">Quiz</option><option value="FLASHCARD">Flashcard</option></select></label>}
        {!visible.length && <p>No saved drafts for this source yet.</p>}
        <div className="grid gap-3 md:grid-cols-2">{visible.map(d => <article key={d.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h3 className="font-semibold">{d.items.some(i => i.type === "FLASHCARD") ? d.items.some(i => i.type !== "FLASHCARD") ? "Quiz and flashcards (legacy draft)" : "Flashcard set" : "Quiz set"} · {d.items.length} items</h3>
          <p className="truncate text-sm">{d.items[0]?.prompt ?? "Empty draft"}</p><p className="text-sm">Draft · {d.id.slice(0, 8)}</p>
          <button className={button} onClick={() => open(d, d.items.length ? [...new Set(d.items.map(i => i.type))] : knowledgeCheckTypes)}>Review draft</button>
        </article>)}</div>
      </section>}
      {!quizModal && <p className="text-sm text-[var(--foreground-muted)]">Drafts remain private until approved and published. Lesson source versions are separate from quiz/flashcard publication.</p>}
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
      {editor && <KnowledgeCheckDraftPanel key={`${sourceKey(source)}:${editor.key}`} source={source} contextKey="materials" quizModal={quizModal} initialDraft={editor.draft} allowedTypes={editor.types} onActivityChange={setActive}
        renderPublication={(draft, blocked, onBusyChange) => <KnowledgeCheckPublishActions key={`${draft.id}:${draft.editRevision ?? 0}`} draft={draft} blocked={blocked} onBusyChange={onBusyChange} quizModal={quizModal} onDone={quizModal ? onDone : undefined}
          onPublished={p => { if (currentScope.current === scope) { setPublications(records => [p, ...records.filter(r => r.id !== p.id)]); onPublished?.(p); } }} />}
        onDone={() => { if (onDone) onDone(); else switchView("library"); }}
        client={{ ...knowledgeCheckApi.client,
          generate: async request => { await verifySource(); const result = checkDraft(await knowledgeCheckApi.client.generate(request), request.source); if (currentScope.current === scope) setDrafts(ds => [result, ...ds]); return result; },
          regenerate: async (id, request) => { await verifySource(); const result = checkDraft(await knowledgeCheckApi.client.regenerate(id, request), request.source); if (currentScope.current === scope) setDrafts(ds => [result, ...ds.filter(d => d.id !== id)]); return result; },
          save: async (id, items, ref) => { await verifySource(); const result = checkDraft(await knowledgeCheckApi.client.save(id, items, ref), ref, id); if (currentScope.current === scope) setDrafts(ds => ds.map(d => d.id === id ? result : d)); return result; },
          delete: async (id) => { await knowledgeCheckApi.client.delete(id); if (currentScope.current === scope) setDrafts(ds => ds.filter(d => d.id !== id)); },
        }} renderChoiceEditor={(item, id, onChange) => <KnowledgeCheckChoiceEditor item={item} draftId={id} onChange={onChange} />} />}
    </>}
  </div>;
}
