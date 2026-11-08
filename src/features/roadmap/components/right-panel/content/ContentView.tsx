import NodeSavedActions from "../../../../learning/my-learning/NodeSavedActions";
import DOMPurify from "dompurify";
import { useEffect, useRef, useState } from "react";
import { FaCheckCircle, FaCommentDots, FaHistory, FaPlus, FaQuestionCircle, FaTimesCircle } from "react-icons/fa";
import { IoChevronBack, IoChevronForward, IoCloseSharp } from "react-icons/io5";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useAppSelector } from "../../../../../store/hooks";
import type { NodeTracking } from "../../../../../types/dto/roadmap.dto";
import type { Quiz, QuizAttemptSummaryEntry, QuizFormData } from "../../../../../types/dto/quiz";
import type { GetQuizAttemptResponse } from "../../../../../types/dto/quiz";
import { RoadmapService } from "../../../../../service/roadmap.service";
import { QuizService } from "../../../../../service/quiz.service";
import { getErrorMessage } from "../../../../learning/utils/error-handler";
import { CreateQuizModal } from "../../quizz/CreateQuizModal";
import { MaterialsWorkspace } from "../../../../../pages/LearningMaterialsPage";
import { loadNodeQuizzes } from "../../../../learning/utils/load-node-quizzes";
import StatusDropdown from "./StatusDropdown";
import AIChatPanel from "./AIChatPanel";
import NodeCommentSection from "../../../../../components/Comments/NodeCommentSection";
import useComments from "../../../hooks/useComments";
import { createPortal } from "react-dom";

const ALLOWED_IFRAME_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

const sanitizeNodeContent = (content: string) => {
  const sanitized = DOMPurify.sanitize(content, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: [
      "allow",
      "allowfullscreen",
      "frameborder",
      "height",
      "referrerpolicy",
      "scrolling",
      "src",
      "title",
      "width",
    ],
  });

  if (typeof window === "undefined") {
    return sanitized;
  }

  const container = window.document.createElement("div");
  container.innerHTML = sanitized;

  container.querySelectorAll("iframe").forEach((iframe) => {
    const src = iframe.getAttribute("src");
    if (!src) {
      iframe.remove();
      return;
    }

    try {
      const url = new URL(src, window.location.origin);
      const isYoutubeEmbed =
        ALLOWED_IFRAME_HOSTS.has(url.hostname) &&
        url.pathname.startsWith("/embed/");

      if (!isYoutubeEmbed) {
        iframe.remove();
        return;
      }

      iframe.setAttribute("loading", "lazy");
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      iframe.setAttribute("allowfullscreen", "true");
    } catch {
      iframe.remove();
    }
  });

  return container.innerHTML;
};

function ContentView({
  id,
  content,
  setOpenContent,
  onTrackingChange,
  nodeTitle,
  initialTrackingStatus,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  readOnly = false,
  contentReadOnly = false,
  historyReadOnly = false,
}: {
  id: string;
  content: string | undefined;
  setOpenContent: (openContent: boolean) => void;
  onTrackingChange?: () => void;
  nodeTitle?: string;
  initialTrackingStatus?: NodeTracking;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  readOnly?: boolean;
  contentReadOnly?: boolean;
  historyReadOnly?: boolean;
}) {
  const [trackingStatus, setTrackingStatus] = useState<NodeTracking | undefined>(
    initialTrackingStatus,
  );
  const roadmapId = useAppSelector((state) => state.roadmap.view.roadmapId);
  const userRole = useAppSelector((state) => state.auth.user.profile?.role);
  const isTeacher = userRole === "TEACHER";
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [isCommentPopupOpen, setIsCommentPopupOpen] = useState(false);
  const [isQuizListOpen, setIsQuizListOpen] = useState(false);
  const [aiLibrary, setAiLibrary] = useState(false);
  const [aiLibraryActive, setAiLibraryActive] = useState(false);
  const [isCreateQuizOpen, setIsCreateQuizOpen] = useState(false);
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [nodeQuizzes, setNodeQuizzes] = useState<Quiz[]>([]);
  const [historyActiveAttempts, setHistoryActiveAttempts] = useState<Record<string, GetQuizAttemptResponse>>({});
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(false);
  const [quizListError, setQuizListError] = useState("");
  const quizRequest = useRef(0);
  useEffect(() => {
    setNodeQuizzes([]); setQuizListError(""); setAiLibrary(false); setAiLibraryActive(false);
    return () => { quizRequest.current = quizRequest.current + 1; };
  }, [id, roadmapId, userRole]);
  const [historyByQuiz, setHistoryByQuiz] = useState<Record<string, QuizAttemptSummaryEntry[]>>({});
  const [loadingHistoryFor, setLoadingHistoryFor] = useState<string | null>(null);
  const [openHistoryFor, setOpenHistoryFor] = useState<string | null>(null);
  const historyCache = useRef<Record<string, QuizAttemptSummaryEntry[]>>({});
  const [panelWidth, setPanelWidth] = useState(720);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const allocationId = searchParams.get("allocationId") ?? undefined;
  const roadmapVersionId = searchParams.get("roadmapVersionId") ?? undefined;
  const [isResizing, setIsResizing] = useState(false);

  const comments = useComments(roadmapId || "");
  const nodeComments = comments.getCommentsForNode(id);
  const isNodeCommentsLoading = comments.isNodeCommentsLoading(id);

  const handleUpdateStatusNode = async (value: NodeTracking) => {
    try {
      if (roadmapId) {
        const data = {
          nodeId: id,
          status: value,
          allocationId,
        };
        await RoadmapService.updateNodeTracking(roadmapId, data);
        setTrackingStatus(value);
        if (onTrackingChange) {
          onTrackingChange();
        }
      }
    } catch (e) {
      console.log(e);
    }
  };

  useEffect(() => {
    setTrackingStatus(initialTrackingStatus);
  }, [initialTrackingStatus]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (event: MouseEvent) => {
      const nextWidth = Math.min(
        Math.max(window.innerWidth - event.clientX, 420),
        Math.floor(window.innerWidth * 0.92),
      );
      setPanelWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  const handleOpenCommentPopup = () => {
    comments.openNodeComments(id);
    setIsCommentPopupOpen(true);
  };

  const refreshNodeQuizzes = async () => {
    const request = ++quizRequest.current;
    setIsLoadingQuizzes(true); setQuizListError("");
    try {
      let records: Quiz[];
      if (isTeacher && !historyReadOnly) {
        records = await loadNodeQuizzes(roadmapId || "", id, true);
      } else {
        const response = await QuizService.getQuizzesByNodeId(id, {
          roadmapId: roadmapId || undefined,
          allocationId,
          roadmapVersionId,
        });
        if (response.code !== 1000 || !Array.isArray(response.result)) {
          throw new Error("Quiz list unavailable");
        }
        records = response.result;
      }
      if (request !== quizRequest.current) return;
      setNodeQuizzes(records);
      if (historyReadOnly && allocationId && roadmapVersionId) {
        const attempts = await Promise.all(records.map(async (quiz) => {
          try {
            const response = await QuizService.getActiveQuizAttempt(quiz.id, allocationId, roadmapVersionId);
            return [quiz.id, response.result] as const;
          } catch {
            return [quiz.id, undefined] as const;
          }
        }));
        if (request === quizRequest.current) {
          setHistoryActiveAttempts(Object.fromEntries(attempts.filter((entry) => Boolean(entry[1])) as [string, GetQuizAttemptResponse][]));
        }
      }
    } catch {
      if (request === quizRequest.current) setQuizListError("Unable to load quizzes. Please retry.");
    } finally { if (request === quizRequest.current) setIsLoadingQuizzes(false); }
  };
  const handleOpenQuizList = async () => {
    setIsQuizListOpen(true);
    if (nodeQuizzes.length === 0) {
      await refreshNodeQuizzes();
    }
  };

  const handleAiPublished = () => {
    setIsCreateQuizOpen(false);
    setAiLibrary(false);
    setAiLibraryActive(false);
    setIsQuizListOpen(true);
    void refreshNodeQuizzes();
  };

  const handleCreateQuiz = async (data: QuizFormData) => {
    if (!roadmapId) return;
    setIsCreatingQuiz(true);
    try {
      const res = await RoadmapService.createAndAttachDraftActivity(roadmapId, {
        assetType: "QUIZ",
        scope: "NODE",
        nodeId: id,
        quiz: data,
      });
      setIsCreateQuizOpen(false);
      toast.success("Quiz created and attached to the Draft. Students will see it after the roadmap is published.");
      if (res.result?.assetId) {
        navigate(`/quizzes/${res.result.assetId}/questions`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsCreatingQuiz(false);
    }
  };

  const handleToggleHistory = async (quizId: string) => {
    if (openHistoryFor === quizId) {
      setOpenHistoryFor(null);
      return;
    }
    setOpenHistoryFor(quizId);
    if (historyCache.current[quizId]) {
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: historyCache.current[quizId] }));
      return;
    }
    setLoadingHistoryFor(quizId);
    try {
      const res = await QuizService.getStudentAttemptsForQuiz(quizId, allocationId);
      const entries = res.result ?? [];
      historyCache.current[quizId] = entries;
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: entries }));
    } catch {
      historyCache.current[quizId] = [];
      setHistoryByQuiz((prev) => ({ ...prev, [quizId]: [] }));
    } finally {
      setLoadingHistoryFor(null);
    }
  };

  return (
    <div
      data-node-panel
      className="pointer-events-auto relative flex h-full max-w-[92vw] flex-col overflow-hidden border-l border-ink-200 bg-white p-6 shadow-2xl md:p-8"
      style={{ width: panelWidth }}
    >
      <button
        type="button"
        aria-label="Resize content panel"
        onMouseDown={() => setIsResizing(true)}
        className="group absolute left-0 top-0 h-full w-3 -translate-x-1/2 cursor-ew-resize bg-transparent transition-colors hover:bg-primary-100/60"
      >
        <span className="absolute left-1/2 top-1/2 h-12 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-200 opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
      <div className="flex min-h-0 flex-1 flex-row gap-4">
        <div className="flex w-full min-h-0 flex-col gap-3 transition-all duration-300">
          <div className="flex flex-row items-start justify-between gap-4 border-b border-ink-200 pb-4">
            <div className="w-full">
              <div className="flex flex-col gap-3">
                {nodeTitle && (
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-ink-900 leading-tight border-l-4 border-primary-500 pl-3">
                      {nodeTitle}
                    </h2>
                    {(readOnly || contentReadOnly) && (
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
                        Preview
                      </span>
                    )}
                  </div>
                )}
                {readOnly || historyReadOnly ? (
                  <div className="max-w-2xl text-sm leading-relaxed text-ink-500">
                    {historyReadOnly
                      ? "This previous Published version is read-only. Return to the currently assigned version to update progress or start learning activities."
                      : "Live preview mode lets community visitors inspect the roadmap structure and read node content without learner or teacher tools."}
                    {historyReadOnly && <button type="button" onClick={handleOpenQuizList} className="ml-2 rounded-lg border border-blue-200 bg-white px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">View existing quiz attempts</button>}
                  </div>
                ) : (
                  <div className="ml-node-toolbar flex flex-wrap items-center gap-2">

                    <StatusDropdown
                      initial={trackingStatus}
                      onChange={handleUpdateStatusNode}
                    />
                    <div className="h-4 w-px bg-ink-200" />
                    <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                      onClick={handleOpenCommentPopup}
                    >
                      <FaCommentDots className="h-3.5 w-3.5 text-sky-500" />
                      Comments
                    </button>
                    <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                      onClick={handleOpenQuizList}
                    >
                      <FaQuestionCircle className="h-3.5 w-3.5 text-violet-500" />
                      Quizzes
                    </button>
                    {isTeacher && (
                      <button
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition-all duration-200 hover:bg-emerald-700"
                        onClick={() => setIsCreateQuizOpen(true)}
                        disabled={contentReadOnly}
                        hidden={contentReadOnly}
                      >
                        <FaPlus className="h-3 w-3" />
                        Create Quiz
                      </button>
                    )}
                    <button
                      className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition-all duration-200 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                      onClick={() => setIsAIChatOpen(!isAIChatOpen)}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-3.5 w-3.5 text-amber-500"
                      >
                        <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                      </svg>
                      Chat AI
                    </button>
                    {!isTeacher && !readOnly && !contentReadOnly && !historyReadOnly && roadmapId && <NodeSavedActions key={`${roadmapId}:${id}:${allocationId ?? ""}`} roadmapId={roadmapId} nodeId={id} allocationId={allocationId ?? undefined} />}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(hasPrev || hasNext) && (
                <>
                  <button
                    type="button"
                    onClick={onPrev}
                    disabled={!hasPrev}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Previous node"
                  >
                    <IoChevronBack className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    disabled={!hasNext}
                    className="rounded-lg p-2 transition-colors hover:bg-ink-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Next node"
                  >
                    <IoChevronForward className="h-5 w-5" />
                  </button>
                </>
              )}
              <button
                className="rounded-lg p-2 transition-colors hover:bg-ink-200"
                onClick={() => setOpenContent(false)}
                aria-label="Close content panel"
              >
                <IoCloseSharp className="h-6 w-6" />
              </button>
            </div>
          </div>



          {content && (
            <div
              className="tiptap-content mt-1 min-h-0 flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-ink-50 p-4"
              dangerouslySetInnerHTML={{ __html: sanitizeNodeContent(content) }}
            />
          )}
        </div>
      </div>

      {!readOnly && !historyReadOnly &&
        createPortal(
          <div className="fixed right-4 bottom-4 z-[9999]">
            <AIChatPanel
              isOpen={isAIChatOpen}
              onClose={() => setIsAIChatOpen(false)}
              nodeId={id}
              nodeContent={content}
            />
          </div>,
          document.body,
        )}

      {!readOnly && isQuizListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className={`w-full ${isTeacher && aiLibrary ? "max-w-5xl" : "max-w-lg"} max-h-[85vh] overflow-hidden rounded-2xl bg-[var(--surface)] text-[var(--foreground)] shadow-2xl flex flex-col`}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200">
              <h3 className="text-base font-semibold text-ink-900">Node Quizzes</h3>
              <button
                className="p-2 rounded-lg hover:bg-ink-100 transition-colors"
                onClick={() => { if (!aiLibraryActive || window.confirm("Discard unsaved edits and close?")) { setIsQuizListOpen(false); setAiLibraryActive(false); } }}
                aria-label="Close quizzes"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>
            {isTeacher && <nav aria-label="Quiz library" className="flex gap-2 border-b border-[var(--border)] px-5 py-3">
              <button className="rounded-lg border px-3 py-2 text-sm" aria-pressed={!aiLibrary} onClick={() => {
                if (!aiLibraryActive || window.confirm("Discard unsaved edits and switch tabs?")) { setAiLibrary(false); setAiLibraryActive(false); void refreshNodeQuizzes(); }
              }}>Quizzes</button>
              <button className="rounded-lg border px-3 py-2 text-sm" aria-pressed={aiLibrary} onClick={() => setAiLibrary(true)}>AI drafts</button>
            </nav>}
            <div className="flex-1 overflow-y-auto p-5">
              {isTeacher && aiLibrary && roadmapId ? <MaterialsWorkspace embedded kind="QUIZ" initialView="library" initialRoadmapId={roadmapId} initialNodeId={id}
                onActivityChange={setAiLibraryActive} onPublished={handleAiPublished} onDone={() => { setAiLibraryActive(false); setIsQuizListOpen(false); }} /> : isLoadingQuizzes ? (
                <div className="flex justify-center py-8 text-ink-400 text-sm">Loading quizzes…</div>
              ) : quizListError ? <div role="alert"><p>{quizListError}</p><button className="mt-3 rounded-lg border px-3 py-2" onClick={() => void refreshNodeQuizzes()}>Retry quizzes</button></div> : nodeQuizzes.length === 0 ? (
                <div className="text-center py-10">
                  <FaQuestionCircle className="mx-auto h-8 w-8 text-ink-200 mb-3" />
                  <p className="text-sm text-ink-500">No quizzes for this node.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {nodeQuizzes.map((quiz) => {
                    const us = quiz.userStatus;
                    const attempted = us?.hasAttempted || (us?.attemptsCount ?? 0) > 0;
                    const isHistoryOpen = openHistoryFor === quiz.id;
                    const historyEntries = historyByQuiz[quiz.id] ?? [];
                    const isLoadingHistory = loadingHistoryFor === quiz.id;
                    return (
                      <div key={quiz.id} className="rounded-xl border border-ink-200 bg-ink-50 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-sm font-semibold text-ink-900">{quiz.title}</p>
                              {isTeacher && <span className="text-xs text-[var(--foreground-muted)]">{quiz.visible ? "Published" : "Draft"}</span>}
                              {us?.isPassed && (
                                <FaCheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" title="Passed" />
                              )}
                            </div>
                            {quiz.description && (
                              <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">{quiz.description}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-xs text-ink-400">
                                {quiz.questionCount} question{quiz.questionCount !== 1 ? "s" : ""}
                                {quiz.durationMinutes ? ` · ${quiz.durationMinutes} min` : ""}
                              </span>
                              {attempted && (
                                <>
                                  <span className="text-ink-300">·</span>
                                  <span className="text-xs text-violet-600 font-medium">
                                    {us?.attemptsCount ?? 0} attempt{(us?.attemptsCount ?? 0) !== 1 ? "s" : ""}
                                  </span>
                                  {us?.highestScore != null && (
                                    <>
                                      <span className="text-ink-300">·</span>
                                      <span className="text-xs text-ink-500">
                                        Best: <span className="font-semibold text-ink-700">{us.highestScore}%</span>
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {quiz.maxAttempts != null && us?.attemptsLeft != null && (
                                <>
                                  <span className="text-ink-300">·</span>
                                  <span className={`text-xs font-medium ${us.attemptsLeft === 0 ? "text-red-500" : "text-amber-600"}`}>
                                    {us.attemptsLeft} left
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 ml-3 shrink-0">
                            {attempted && (
                              <button
                                onClick={() => handleToggleHistory(quiz.id)}
                                className="rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-100 transition-colors flex items-center gap-1"
                                title="View attempt history"
                              >
                                <FaHistory className="h-3 w-3" />
                                History
                              </button>
                            )}
                            {isTeacher && !historyReadOnly ? (
                              <button
                                onClick={() => navigate(`/quizzes/${quiz.id}/questions`)}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                              >
                                View quiz
                              </button>
                            ) : historyReadOnly ? (
                              historyActiveAttempts[quiz.id]?.mode === "CONTINUE" && historyActiveAttempts[quiz.id]?.QuizAttemptStatus ? (
                                <button type="button" onClick={() => {
                                  setIsQuizListOpen(false);
                                  const params = new URLSearchParams({ allocationId: allocationId || "", attemptId: historyActiveAttempts[quiz.id].QuizAttemptStatus!.attemptId });
                                  navigate(`/quizzes/${quiz.id}/attempt?${params.toString()}`);
                                }} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Continue saved attempt</button>
                              ) : <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs text-gray-600">No in-progress attempt for this version</span>
                            ) : quiz.statusTakeQuiz !== "EXHAUSTED" && (
                              <button
                                onClick={() => {
                                  setIsQuizListOpen(false);
                                  navigate(`/quizzes/${quiz.id}/attempt${allocationId ? `?allocationId=${encodeURIComponent(allocationId)}` : ""}`);
                                }}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                              >
                                {quiz.statusTakeQuiz === "CONTINUE" ? "Continue" : "Start"}
                              </button>
                            )}
                            {!isTeacher && quiz.statusTakeQuiz === "EXHAUSTED" && (
                              <span className="rounded-lg bg-ink-100 px-3 py-1.5 text-xs font-medium text-ink-400">
                                Exhausted
                              </span>
                            )}
                          </div>
                        </div>
                        {isHistoryOpen && (
                          <div className="border-t border-ink-200 bg-white px-4 py-3">
                            {isLoadingHistory ? (
                              <p className="text-xs text-ink-400 py-1">Loading history…</p>
                            ) : historyEntries.length === 0 ? (
                              <p className="text-xs text-ink-400 py-1">No completed attempts yet.</p>
                            ) : (
                              <div className="space-y-2">
                                {historyEntries.map((entry) => (
                                  <div key={entry.id} className="flex items-center justify-between text-xs">
                                    <span className="text-ink-500">
                                      Attempt #{entry.attemptNumber}
                                      {entry.roadmapVersionId && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">Published · {entry.roadmapVersionId.slice(-6)}</span>}
                                      {entry.submittedAt && (
                                        <span className="text-ink-400 ml-1">
                                          · {new Date(entry.submittedAt).toLocaleDateString()}
                                        </span>
                                      )}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-ink-700">{entry.score}%</span>
                                      {entry.isPassed ? (
                                        <FaCheckCircle className="h-3 w-3 text-emerald-500" />
                                      ) : (
                                        <FaTimesCircle className="h-3 w-3 text-red-400" />
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!readOnly && !historyReadOnly && isCommentPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-200">
              <h3 className="text-base font-semibold text-ink-900">
                Node Comments
              </h3>
              <button
                className="p-2 rounded-lg hover:bg-ink-100 transition-colors"
                onClick={() => setIsCommentPopupOpen(false)}
                aria-label="Close comments"
              >
                <IoCloseSharp className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 pb-5 overflow-y-auto max-h-[calc(85vh-72px)]">
              <NodeCommentSection
                nodeId={id}
                nodeLabel={nodeTitle || "Node"}
                comments={nodeComments}
                isLoading={isNodeCommentsLoading}
                onAddComment={(content) => comments.addNodeComment(id, content)}
                onReply={(parentId, content) =>
                  comments.addNodeComment(id, content, parentId)
                }
                onReact={(commentId, reaction) =>
                  comments.toggleNodeReaction(id, commentId, reaction)
                }
              />
            </div>
          </div>
        </div>
      )}

      {isTeacher && (
        <CreateQuizModal
          key={`${roadmapId}:${id}`}
          isOpen={isCreateQuizOpen}
          onClose={() => setIsCreateQuizOpen(false)}
          onCreate={handleCreateQuiz}
          isCreating={isCreatingQuiz}
          contextLabel="node"
            onPublished={handleAiPublished}
            aiSource={roadmapId ? { roadmapId, nodeId: id, nodeContent: content ?? "" } : undefined}
        />
      )}
    </div>
  );
}

export default ContentView;
