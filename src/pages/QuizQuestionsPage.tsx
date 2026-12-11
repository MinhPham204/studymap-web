import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useLocation, useBlocker } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import { IoCloseSharp } from "react-icons/io5";
import { LoadingState } from "../components/Spinner/Spinner";
import type {
  Quiz,
  Question,
  QuestionUI,
  QuestionStatusUi,
  QuizFormData,
} from "../types/dto/quiz";
import { QuizService } from "../service/quiz.service";
import { RoadmapService } from "../service/roadmap.service";
import { ContentLibraryService } from "../service/content-library.service";
import LibraryOptInDialog from "../components/LibraryOptInDialog";
import { CreateQuizModal } from "../features/roadmap/components/quizz/CreateQuizModal";
import CreationDialog from "../features/learning/knowledge-check/CreationDialog";
import {
  handleApiErrorWithResult,
  retryWithBackoff,
} from "../features/learning/utils/error-handler";
import QuestionSidebar from "../features/learning/components/QuestionSidebar";
import QuestionEditor from "../features/learning/components/QuestionEditor";
import { validateQuizQuestions } from "../features/learning/utils/quiz-question-validation";
import { normalizeQuizEditSession, toQuizSettingsDraft } from "../features/learning/utils/quiz-edit-session";
import QuizQuestionsHeader from "../features/learning/components/QuizQuestionsHeader";
import {
  exportQuizToExcel,
  exportQuizToCsv,
  importQuizFromFile,
  downloadBlankExcel,
  downloadBlankCsv,
} from "../features/learning/utils/quiz-import-export";

function getQuestionStatus(
  question: Question,
  oldQuestions: Record<string, Question>,
): QuestionStatusUi {
  if (question.id.startsWith("temp-")) {
    return "new";
  }
  const original = oldQuestions[question.id];
  if (!original) {
    return "unchanged";
  }
  const isChanged =
    question.questionText !== original.questionText ||
    question.questionType !== original.questionType ||
    question.codeSnippet !== original.codeSnippet ||
    question.imageUrl !== original.imageUrl ||
    question.explanation !== original.explanation ||
    question.correctAnswer !== original.correctAnswer ||
    question.points !== original.points ||
    JSON.stringify(question.options) !== JSON.stringify(original.options);
  return isChanged ? "modified" : "unchanged";
}

function buildQuestionUIList(
  questionsList: Question[],
  oldQuestions: Record<string, Question>,
): QuestionUI[] {
  return questionsList.map((q) => ({
    ...q,
    statusUi: getQuestionStatus(q, oldQuestions),
  }));
}

function normalizeQuestionOptions(question: Question): Question {
  return {
    ...question,
    options: Array.isArray(question.options) ? question.options : [],
  };
}

function getSafeReturnTo(search: string): string | null {
  const value = new URLSearchParams(search).get("returnTo");
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    if (!/^\/(content-library|roadmap\/|classes(?:\/|$))/.test(target.pathname)) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch { return null; }
}

function createRequestId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `quiz-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type DraftQuizEditTarget = {
  roadmapId: string; nodeId: string; logicalActivityId: string; expectedAssetId: string;
  expectedCheckpointId: string; expectedCheckpointSequence: number;
};

function getDraftQuizEditTarget(search: string, quizId?: string): DraftQuizEditTarget | null {
  const params = new URLSearchParams(search);
  if (params.get("editSource") !== "ROADMAP_DRAFT") return null;
  const roadmapId = params.get("draftRoadmapId");
  const nodeId = params.get("draftNodeId");
  const logicalActivityId = params.get("logicalActivityId");
  const expectedAssetId = params.get("expectedAssetId");
  const expectedCheckpointId = params.get("expectedCheckpointId");
  const sequence = Number(params.get("expectedCheckpointSequence"));
  if (!roadmapId || !nodeId || !logicalActivityId || !expectedAssetId || !expectedCheckpointId
    || !Number.isSafeInteger(sequence) || sequence < 0 || (quizId && quizId !== expectedAssetId)) return null;
  return { roadmapId, nodeId, logicalActivityId, expectedAssetId, expectedCheckpointId, expectedCheckpointSequence: sequence };
}

export default function QuizQuestionsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = getSafeReturnTo(location.search);
  const draftEditTarget = getDraftQuizEditTarget(location.search, quizId);
  const hasDraftEditOrigin = new URLSearchParams(location.search).get("editSource") === "ROADMAP_DRAFT";
  type PendingQuizCreation = { context: "NODE" | "ROADMAP" | "LIBRARY"; requestId: string; quiz: QuizFormData; roadmapId?: string; nodeId?: string };
  const routeState = location.state as { pendingQuizCreation?: PendingQuizCreation;
    pendingLibraryPrompt?: { id: string; title: string; roadmapId?: string; nodeId?: string };
    libraryAssetCreated?: boolean;
    copyQuizQuestions?: Array<{
    questionText: string; questionType: Question["questionType"]; codeSnippet?: string | null; imageUrl?: string | null;
    explanation?: string | null; correctAnswer?: string | null; points?: number | null;
    options: Array<{ optionText: string; imageUrl?: string | null; isCorrect?: boolean | null; orderIndex?: number | null }>;
  }> } | null;
  const pendingCreation = routeState?.pendingQuizCreation;
  const [savedQuizPrompt, setSavedQuizPrompt] = useState<{ id: string; title: string } | null>(null);

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [oldQuestions, setOldQuestions] = useState<Record<string, Question>>(
    {},
  );
  const [questionUIList, setQuestionUIList] = useState<QuestionUI[]>([]);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(
    null,
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    title: "",
    description: "",
    durationMinutes: "",
    passingScore: "80",
    maxAttempts: "",
    startDate: "",
    endDate: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baselineSnapshot, setBaselineSnapshot] = useState<string | null>(null);
  const [baselineQuizId, setBaselineQuizId] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [savingAsNew, setSavingAsNew] = useState(false);
  const [isCreatingCopy, setIsCreatingCopy] = useState(false);
  const copyRequest = useRef<{ fingerprint: string; requestId: string } | null>(null);
  const bypassDirtyBlockOnce = useRef(false);

  const selectedQuestion = questions.find((q) => q.id === selectedQuestionId);

  // Helper function to get question status
  // (now defined as module-level: getQuestionStatus)

  // Helper function to build question UI list
  // (now defined as module-level: buildQuestionUIList)

  // Fetch quiz and questions on mount
  useEffect(() => {
    const fetchData = async () => {
      if (!quizId) {
        setError("Quiz ID is required");
        setIsLoading(false);
        return;
      }

      if (quizId === "new") {
        if (!pendingCreation) {
          setError("This new Quiz draft is no longer available. Start again from the node or Content Library.");
          setIsLoading(false);
          return;
        }
        setQuiz({
          id: "new", title: pendingCreation.quiz.title, description: pendingCreation.quiz.description,
          teacherId: "", roadmapId: pendingCreation.roadmapId, nodeId: pendingCreation.nodeId,
          visible: false, questionCount: 0, durationMinutes: pendingCreation.quiz.durationMinutes,
          passingScore: pendingCreation.quiz.passingScore ?? 80,
          maxAttempts: pendingCreation.quiz.maxAttempts,
        });
        setSettingsDraft(toQuizSettingsDraft({
          id: "new", title: pendingCreation.quiz.title, description: pendingCreation.quiz.description,
          teacherId: "", roadmapId: pendingCreation.roadmapId, nodeId: pendingCreation.nodeId,
          visible: false, questionCount: 0, durationMinutes: pendingCreation.quiz.durationMinutes,
          passingScore: pendingCreation.quiz.passingScore ?? 80,
          maxAttempts: pendingCreation.quiz.maxAttempts,
        }));
        const copiedQuestions: Question[] = (routeState?.copyQuizQuestions ?? []).map((question, index) => ({
          id: `temp-copy-${index}-${createRequestId()}`, quizId: "new", questionText: question.questionText,
          questionType: question.questionType, orderIndex: index + 1, codeSnippet: question.codeSnippet ?? undefined,
          imageUrl: question.imageUrl ?? undefined, explanation: question.explanation ?? undefined,
          correctAnswer: question.correctAnswer ?? "", points: question.points ?? 1,
          options: (question.options ?? []).map((option, optionIndex) => ({
            id: `temp-copy-${index}-option-${optionIndex}`, optionText: option.optionText,
            imageUrl: option.imageUrl ?? undefined, isCorrect: option.isCorrect ?? false,
            orderIndex: option.orderIndex ?? optionIndex,
          })),
        }));
        setQuestions(copiedQuestions); setOldQuestions({}); setQuestionUIList(buildQuestionUIList(copiedQuestions, {}));
        setSelectedQuestionId(copiedQuestions[0]?.id ?? null);
        setBaselineSnapshot(normalizeQuizEditSession({ title: "", description: "", durationMinutes: "", passingScore: "80", maxAttempts: "", startDate: "", endDate: "" }, []));
        setBaselineQuizId("new");
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        // Fetch quiz details with retry
        const resQuizData = await retryWithBackoff(() =>
          QuizService.getQuizById(quizId),
        );
        console.log("Fetched quiz data:", resQuizData);
        if (!resQuizData.result) {
          throw new Error("Quiz not found");
        }
        setQuiz(resQuizData.result);

        // Fetch questions with retry
        const resQuestionData = await retryWithBackoff(() =>
          QuizService.getQuestions(quizId),
        );
        const fetchedQuestions = (resQuestionData.result || []).map(normalizeQuestionOptions);
        setQuestions(fetchedQuestions);
        const initialSettings = toQuizSettingsDraft(resQuizData.result);
        setSettingsDraft(initialSettings);
        setBaselineSnapshot(normalizeQuizEditSession(initialSettings, fetchedQuestions));
        setBaselineQuizId(quizId);

        // Store original questions for change detection
        const oldQuestionsMap: Record<string, Question> = {};
        fetchedQuestions.forEach((q) => {
          oldQuestionsMap[q.id] = q;
        });
        setOldQuestions(oldQuestionsMap);

        // Build UI list with status
        setQuestionUIList(buildQuestionUIList(fetchedQuestions, oldQuestionsMap));

        // Select first question if available
        if (fetchedQuestions.length > 0) {
          setSelectedQuestionId(fetchedQuestions[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch quiz data:", err);
        handleApiErrorWithResult(err);
        setError("Failed to load quiz data. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [quizId, pendingCreation, routeState?.copyQuizQuestions]);

  const currentSnapshot = normalizeQuizEditSession(settingsDraft, questions);
  const isPostCreatePrompt = Boolean(savedQuizPrompt || routeState?.pendingLibraryPrompt
    || (routeState?.libraryAssetCreated && isLoading));
  const isDirty = !isPostCreatePrompt && (quizId === "new"
    ? baselineQuizId === "new"
    : baselineQuizId === quizId && baselineSnapshot !== null && currentSnapshot !== baselineSnapshot);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (bypassDirtyBlockOnce.current) {
      bypassDirtyBlockOnce.current = false;
      return false;
    }
    const locationChanges = currentLocation.pathname !== nextLocation.pathname
      || currentLocation.search !== nextLocation.search || currentLocation.hash !== nextLocation.hash;
    return isDirty && !isSaving && locationChanges;
  });

  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeClose = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnBeforeClose);
    return () => window.removeEventListener("beforeunload", warnBeforeClose);
  }, [isDirty]);

  useEffect(() => {
    const state = location.state as { pendingLibraryPrompt?: { id: string; title: string } } | null;
    if (quizId === "new" || !state?.pendingLibraryPrompt) return;
    setSavedQuizPrompt(state.pendingLibraryPrompt);
    navigate(location.pathname, { replace: true, state: null });
  // This is a one-time handoff from the successful node Quiz save.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, quizId]);

  const resolveSavedQuizPrompt = async (saveToLibrary: boolean) => {
    if (!savedQuizPrompt) return;
    try {
      if (saveToLibrary) await ContentLibraryService.setListed("QUIZ", savedQuizPrompt.id, true);
      setSavedQuizPrompt(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add this Quiz to your library.");
    }
  };

  const handleAddQuestion = async () => {
    if (!quizId) return;

    const tempId = `temp-${Date.now()}`;
    const newQuestion: Question = {
      id: tempId,
      quizId: quizId,
      questionText: "",
      questionType: "MULTIPLE_CHOICE",
      orderIndex: questions.length + 1,
      correctAnswer: "",
      points: 10,
      options: [
        {
          id: `temp-o${Date.now()}`,
          optionText: "",
          isCorrect: true,
          orderIndex: 0,
        },
        {
          id: `temp-o${Date.now() + 1}`,
          optionText: "",
          isCorrect: false,
          orderIndex: 1,
        },
      ],
    };

    // Optimistically add to local state
    const updatedQuestions = [...questions, newQuestion];
    setQuestions(updatedQuestions);
    setQuestionUIList(buildQuestionUIList(updatedQuestions, oldQuestions));
    setSelectedQuestionId(newQuestion.id);
  };

  const handleSelectQuestion = (questionId: string) => {
    setSelectedQuestionId(questionId);
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!quizId) return;
    const updatedQuestions = questions
      .filter((question) => question.id !== questionId)
      .map((question, index) => ({ ...question, orderIndex: index + 1 }));
    setQuestions(updatedQuestions);
    setQuestionUIList(buildQuestionUIList(updatedQuestions, oldQuestions));
    if (selectedQuestionId === questionId) {
      setSelectedQuestionId(updatedQuestions[0]?.id ?? null);
    }
  };

  const handleReorderQuestion = (questionId: string, direction: -1 | 1) => {
    const index = questions.findIndex((question) => question.id === questionId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= questions.length) return;
    const updatedQuestions = [...questions];
    [updatedQuestions[index], updatedQuestions[target]] = [updatedQuestions[target], updatedQuestions[index]];
    const orderedQuestions = updatedQuestions.map((question, itemIndex) => ({ ...question, orderIndex: itemIndex + 1 }));
    setQuestions(orderedQuestions);
    setQuestionUIList(buildQuestionUIList(orderedQuestions, oldQuestions));
  };

  const handleDuplicateQuestion = async (questionId: string) => {
    if (!quizId) return;

    const questionToDuplicate = questions.find((q) => q.id === questionId);
    if (!questionToDuplicate) return;

    const tempId = `temp-${Date.now()}`;
    const duplicatedQuestion: Question = {
      ...questionToDuplicate,
      id: tempId,
      questionText: questionToDuplicate.questionText
        ? `${questionToDuplicate.questionText} (Copy)`
        : "",
      orderIndex: questions.length + 1,
      options: questionToDuplicate.options.map((option, index) => ({ ...option, id: `temp-o${Date.now()}-${index}` })),
    };

    // Add to local state
    const updatedQuestions = [...questions, duplicatedQuestion];
    setQuestions(updatedQuestions);
    setQuestionUIList(buildQuestionUIList(updatedQuestions, oldQuestions));
    setSelectedQuestionId(tempId);
  };

  const handleExportExcel = () => {
    if (!quiz) return;
    exportQuizToExcel(quiz, questions);
  };

  const handleExportCsv = () => {
    if (!quiz) return;
    exportQuizToCsv(quiz, questions);
  };

  const handleImport = async (file: File) => {
    try {
      const imported = await importQuizFromFile(file);
      const now = Date.now();
      const newQuestions: Question[] = imported.map((q, i) => ({
        ...q,
        id: `temp-${now + i}`,
        quizId: quizId ?? "",
        orderIndex: questions.length + i + 1,
        options: (q.options ?? []).map((o) => ({
          ...o,
          id: o.id || `temp-o${now + i}-${o.orderIndex}`,
        })),
      }));

      const updatedQuestions = [...questions, ...newQuestions];
      setQuestions(updatedQuestions);
      setQuestionUIList(buildQuestionUIList(updatedQuestions, oldQuestions));
      setSelectedQuestionId(newQuestions[0].id);
      toast.success(`${newQuestions.length} question${newQuestions.length > 1 ? "s" : ""} imported — click Save to apply`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed.");
    }
  };

  // Helper function to transform question for API
  const transformQuestionForApi = (question: Question) => ({
    questionText: question.questionText,
    questionType: question.questionType,
    orderIndex: question.orderIndex,
    codeSnippet: question.codeSnippet,
    imageUrl: question.imageUrl,
    explanation: question.explanation,
    correctAnswer: question.correctAnswer,
    points: question.points,
    options: question.options.map((opt) => ({
      optionText: opt.optionText,
      isCorrect: opt.isCorrect,
      orderIndex: opt.orderIndex,
      imageUrl: opt.imageUrl || undefined,
    })),
  });

  const handleSave = async () => {
    if (!quizId) return;
    if (quizId !== "new" && baselineSnapshot !== null && currentSnapshot === baselineSnapshot) {
      toast.info("There are no changes to save.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      if (quizId === "new") {
        if (!pendingCreation) throw new Error("This new Quiz draft has expired. Start again from its original page.");
        const validation = validateQuizQuestions(questions);
        if (!validation.valid) {
          setError(validation.message);
          setIsSaving(false);
          return;
        }
        const batch = questions.map(transformQuestionForApi);
        if (pendingCreation.context === "NODE" || pendingCreation.context === "ROADMAP") {
          const scope = pendingCreation.context === "NODE" ? "NODE" : "ROADMAP";
          const result = await RoadmapService.createAndAttachDraftActivity(pendingCreation.roadmapId!, {
            requestId: pendingCreation.requestId, assetType: "QUIZ", scope,
            ...(scope === "NODE" ? { nodeId: pendingCreation.nodeId } : {}),
            quiz: { ...pendingCreation.quiz, roadmapId: pendingCreation.roadmapId,
              nodeId: scope === "NODE" ? pendingCreation.nodeId : undefined,
              visible: false, startDate: undefined, endDate: undefined },
            initialQuestions: batch,
          });
          const created = result.result;
          if (!created?.assetId) throw new Error("The created Quiz was not returned.");
          const returnQuery = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
          navigate(`/quizzes/${created.assetId}/questions${returnQuery}`, { replace: true, state: { pendingLibraryPrompt: {
            id: created.assetId, title: created.title, roadmapId: pendingCreation.roadmapId,
            nodeId: pendingCreation.nodeId,
          } } });
        } else {
          const result = await ContentLibraryService.createQuizWithQuestions({
            requestId: pendingCreation.requestId, title: pendingCreation.quiz.title,
            description: pendingCreation.quiz.description, durationMinutes: pendingCreation.quiz.durationMinutes,
            passingScore: pendingCreation.quiz.passingScore ?? 80,
            questions: batch,
          });
          if (!result.result?.id) throw new Error("The created Quiz was not returned.");
          navigate(`/quizzes/${result.result.id}/questions`, { replace: true, state: { libraryAssetCreated: true } });
        }
        return;
      }
      const usageResponse = await RoadmapService.getAssetUsage("QUIZ", quizId);
      if (!usageResponse.result) throw new Error("Could not verify whether this Quiz is in use. Try again.");
      if (usageResponse.result.length > 0) {
        setSavingAsNew(true);
        return;
      }

      const result = await QuizService.saveContent(quizId, {
        title: settingsDraft.title.trim(),
        description: settingsDraft.description.trim() || undefined,
        durationMinutes: settingsDraft.durationMinutes ? Number(settingsDraft.durationMinutes) : undefined,
        passingScore: Number(settingsDraft.passingScore),
        startDate: settingsDraft.startDate || undefined,
        endDate: settingsDraft.endDate || undefined,
        questions: questions.map((question, orderIndex) => ({
          id: question.id.startsWith("temp-") ? undefined : question.id,
          questionText: question.questionText,
          questionType: question.questionType,
          orderIndex: orderIndex + 1,
          codeSnippet: question.codeSnippet,
          imageUrl: question.imageUrl,
          explanation: question.explanation,
          correctAnswer: question.correctAnswer,
          points: question.points,
          options: (question.options ?? []).map((option, optionIndex) => ({
            id: question.id.startsWith("temp-") || option.id.startsWith("temp-") ? undefined : option.id,
            optionText: option.optionText,
            imageUrl: option.imageUrl,
            isCorrect: option.isCorrect,
            orderIndex: optionIndex,
          })),
        })),
      });
      if (!result.result?.quiz || !Array.isArray(result.result.questions)) throw new Error("The saved Quiz content was not returned.");
      const savedQuestions = result.result.questions.map(normalizeQuestionOptions);
      const savedSettings = toQuizSettingsDraft(result.result.quiz);
      const savedBaseline = normalizeQuizEditSession(savedSettings, savedQuestions);
      const savedQuestionMap = Object.fromEntries(savedQuestions.map((question) => [question.id, question]));
      setQuiz(result.result.quiz);
      setQuestions(savedQuestions);
      setSettingsDraft(savedSettings);
      setOldQuestions(savedQuestionMap);
      setQuestionUIList(buildQuestionUIList(savedQuestions, savedQuestionMap));
      setBaselineSnapshot(savedBaseline);
      setBaselineQuizId(quizId);
      toast.success("Quiz saved successfully.");
    } catch (err) {
      console.error("Failed to save questions:", err);
      const apiCode = (err as { response?: { data?: { code?: unknown } } })?.response?.data?.code;
      const immutableAsset = apiCode === 1049 || apiCode === 3620;
      if (!immutableAsset) handleApiErrorWithResult(err);
      if (quizId !== "new") {
        try {
          const usageResponse = await RoadmapService.getAssetUsage("QUIZ", quizId);
          if (usageResponse.result?.length) {
            setSavingAsNew(true);
            return;
          }
        } catch { /* Preserve the original save error if usage cannot be rechecked. */ }
        if (immutableAsset) {
          setSavingAsNew(true);
          return;
        }
      }
      setError(err instanceof Error ? err.message : "Could not save the Quiz. Your edits are still here; try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const leaveEditor = () => {
    if (returnTo) {
      navigate(returnTo);
      return;
    }
    if (quizId === "new") {
      navigate(pendingCreation?.context === "LIBRARY" ? "/content-library"
        : `/roadmap/edt/${pendingCreation?.roadmapId ?? ""}`);
      return;
    }
    if ((location.state as { libraryAssetCreated?: boolean } | null)?.libraryAssetCreated) {
      navigate("/content-library", { state: { libraryAssetCreated: true, kind: "QUIZ" } });
      return;
    }
    if (quiz?.roadmapId) {
      navigate(`/roadmap/${quiz.roadmapId}`);
    } else {
      navigate("/dashboard");
    }
  };

  const handleCreateCopy = async (data: QuizFormData) => {
    setIsCreatingCopy(true);
    try {
      const request = {
        title: data.title,
        description: data.description,
        durationMinutes: data.durationMinutes,
        passingScore: data.passingScore ?? 80,
        maxAttempts: data.maxAttempts,
        questions: questions.map(transformQuestionForApi),
      };
      const fingerprint = JSON.stringify(request);
      if (!copyRequest.current || copyRequest.current.fingerprint !== fingerprint) {
        copyRequest.current = { fingerprint, requestId: createRequestId() };
      }
      const requestId = copyRequest.current.requestId;
      const result = hasDraftEditOrigin
        ? draftEditTarget
          ? await RoadmapService.createAndReplaceDraftQuiz(draftEditTarget.roadmapId, draftEditTarget.logicalActivityId, {
            requestId,
            expectedAssetId: draftEditTarget.expectedAssetId,
            expectedCheckpointId: draftEditTarget.expectedCheckpointId,
            expectedCheckpointSequence: draftEditTarget.expectedCheckpointSequence,
            expectedNodeId: draftEditTarget.nodeId,
            quiz: { title: data.title, description: data.description,
              durationMinutes: data.durationMinutes, passingScore: data.passingScore ?? 80,
              maxAttempts: data.maxAttempts },
            questions: request.questions,
          })
          : (() => { throw new Error("This Draft target is incomplete or no longer matches the Quiz. Reopen the Quiz from its Draft node."); })()
        : await ContentLibraryService.createQuizWithQuestions({ ...request, requestId });
      const newQuizId = result.result && ("assetId" in result.result ? result.result.assetId : result.result.id);
      if (!newQuizId) throw new Error("The new Quiz was not returned. Your current edits are still here.");
      setSavingAsNew(false);
      copyRequest.current = null;
      bypassDirtyBlockOnce.current = true;
      if (draftEditTarget) {
        const params = new URLSearchParams(location.search);
        params.set("expectedAssetId", newQuizId);
        navigate(`/quizzes/${encodeURIComponent(newQuizId)}/questions?${params.toString()}`, { replace: true });
      } else {
        navigate(`/quizzes/${encodeURIComponent(newQuizId)}/questions?returnTo=${encodeURIComponent("/content-library")}`, {
          replace: true,
          state: { libraryAssetCreated: true },
        });
      }
    } finally {
      setIsCreatingCopy(false);
    }
  };

  const handleExit = () => {
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
    leaveEditor();
  };

  const confirmDiscard = () => {
    setDiscardOpen(false);
    if (blocker.state === "blocked") blocker.proceed();
    else {
      bypassDirtyBlockOnce.current = true;
      leaveEditor();
    }
  };

  // Calculate total points
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const unsavedCount = useMemo(
    () =>
      questionUIList.filter((question) => question.statusUi !== "unchanged")
        .length,
    [questionUIList],
  );

  const handleSaveSettings = async () => {
    if (!quizId || !quiz) return;

    if (
      settingsDraft.startDate &&
      settingsDraft.endDate &&
      settingsDraft.startDate > settingsDraft.endDate
    ) {
      toast.error("End time must be later than start time.");
      return;
    }
    const passingScore = Number(settingsDraft.passingScore);
    const maxAttempts = settingsDraft.maxAttempts.trim() ? Number(settingsDraft.maxAttempts) : undefined;
    if (!Number.isInteger(passingScore) || passingScore < 0 || passingScore > 100) {
      toast.error("Passing score must be a whole number from 0 to 100.");
      return;
    }
    if (maxAttempts !== undefined && (!Number.isInteger(maxAttempts) || maxAttempts < 1)) {
      toast.error("Max attempts must be a positive whole number, or blank for unlimited.");
      return;
    }

    const nextTitle = settingsDraft.title.trim() || quiz.title;
    setSettingsDraft((previous) => ({ ...previous, title: nextTitle }));
    setQuiz((previous) => previous ? {
      ...previous,
      title: nextTitle,
      description: settingsDraft.description.trim() || undefined,
      durationMinutes: settingsDraft.durationMinutes ? Number(settingsDraft.durationMinutes) : undefined,
      passingScore,
      maxAttempts,
      startDate: settingsDraft.startDate ? new Date(settingsDraft.startDate).toISOString() : undefined,
      endDate: settingsDraft.endDate ? new Date(settingsDraft.endDate).toISOString() : undefined,
    } : previous);
    setIsSettingsOpen(false);
  };

  const handleTogglePublish = async () => {
    if (!quizId || !quiz) return;

    try {
      const response = await QuizService.toggleVisibility(quizId, !quiz.visible);
      if (response.result) {
        setQuiz(response.result);
      }
      toast.success(
        quiz.visible
          ? "Quiz has been hidden from students."
          : "Quiz has been published for students.",
      );
    } catch (err) {
      console.error("Failed to toggle quiz visibility:", err);
      handleApiErrorWithResult(err);
    }
  };

  if (isLoading) {
    return (
      <LoadingState
        fullScreen
        size="lg"
        label="Loading quiz questions..."
        description="Preparing the quiz editor."
      />
    );
  }

  if (error && !quiz) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={handleExit}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Back to Roadmap
          </button>
        </div>
      </div>
    );
  }

  if (quiz?.knowledgeCheckPublicationId) return <main className="mx-auto max-w-5xl space-y-5 p-6 text-[var(--foreground)]">
    <button className="rounded-lg border border-[var(--border)] px-4 py-2" onClick={handleExit}>Back to roadmap</button>
    <h1 className="text-2xl font-semibold">{quiz.title}</h1>
    <p>Published AI quiz · Read-only snapshot. Edit the saved AI draft and publish a new copy to make changes.</p>
    {questions.map((question, index) => <article key={question.id} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 className="font-semibold">{index + 1}. {question.questionText}</h2>
      {question.options?.map(option => <p key={option.id}>{option.optionText}{option.isCorrect ? " — Correct" : ""}</p>)}
      {question.questionType === "SHORT_ANSWER" && <p>Suggested answer: {question.correctAnswer}</p>}
      <p className="text-sm">{question.explanation}</p>
    </article>)}
  </main>;
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        transition={Bounce}
      />
      {error && quiz && <div role="alert" className="mx-auto mt-3 w-full max-w-[1600px] px-6">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </div>}

      {/* Header */}
      <QuizQuestionsHeader
        quizTitle={settingsDraft.title || quiz?.title || ""}
        quizDescription={settingsDraft.description || ""}
        questionCount={questions.length}
        totalPoints={totalPoints}
        isSaving={isSaving}
        isPublished={Boolean(quiz?.visible)}
        unsavedCount={isDirty ? Math.max(unsavedCount, 1) : 0}
        onSave={handleSave}
        onSettings={() => setIsSettingsOpen(true)}
        onExit={handleExit}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onImport={handleImport}
        onTemplateExcel={downloadBlankExcel}
        onTemplateCsv={downloadBlankCsv}
        showSettings={quizId !== "new"}
        saveLabel={quizId === "new" ? "Save Quiz and questions" : "Save changes"}
      />

      {/* Main Content */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col sm:flex-row">
        {/* Question Sidebar */}
        <QuestionSidebar
          questions={questions}
          questionUIList={questionUIList}
          selectedQuestionId={selectedQuestionId}
          onSelectQuestion={handleSelectQuestion}
          onAddQuestion={handleAddQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onDuplicateQuestion={handleDuplicateQuestion}
          onReorderQuestion={handleReorderQuestion}
        />

        {/* Editor */}
        <div className="min-w-0 flex-1 overflow-y-auto bg-[var(--background)] p-4 sm:p-6">
          {selectedQuestion ? (
            <QuestionEditor
              question={selectedQuestion}
              enablePagePaste
              onUpdate={(updated) => {
                const updatedQuestions = questions.map((q) =>
                  q.id === selectedQuestion.id ? updated : q,
                );
                setQuestions(updatedQuestions);
                setQuestionUIList(buildQuestionUIList(updatedQuestions, oldQuestions));
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-ink-500">
              <p>Select a question to edit or add a new one</p>
            </div>
          )}
        </div>
      </div>

      {isSettingsOpen && quiz && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-[var(--border)] bg-[var(--surface-muted)] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                  Quiz details
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[var(--foreground)]">
                  Edit quiz details
                </h2>
                <p className="mt-1 text-sm text-[var(--foreground-muted)]">
                  Change the title and description, then adjust availability and student visibility.
                </p>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="rounded-xl p-2 text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-6">
              {/* Publishing status */}
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">
                      Publishing status
                    </h3>
                    <p className="mt-0.5 text-sm text-[var(--foreground-muted)]">
                      This quiz is currently{" "}
                      <span className={quiz.visible ? "font-medium text-emerald-600" : "font-medium text-amber-600"}>
                        {quiz.visible ? "visible" : "hidden"}
                      </span>{" "}
                      to students.
                    </p>
                  </div>
                  <button
                    onClick={handleTogglePublish}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                      quiz.visible
                        ? "border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                        : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {quiz.visible ? "Hide quiz" : "Publish"}
                  </button>
                </div>
              </section>

              {/* General information */}
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-semibold text-[var(--foreground)]">
                  General information
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Quiz title
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.title}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Description
                    </label>
                    <textarea
                      rows={4}
                      value={settingsDraft.description}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, description: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </section>

              {/* Attempt settings */}
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-semibold text-[var(--foreground)]">
                  Attempt settings
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Duration (minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={settingsDraft.durationMinutes}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, durationMinutes: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Passing score (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={settingsDraft.passingScore}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, passingScore: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  {quizId !== "new" && <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Max attempts (blank = unlimited)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={settingsDraft.maxAttempts}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, maxAttempts: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>}
                </div>
              </section>
            </div>

            {/* Footer */}
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-muted)] px-6 py-4">
                <p className="text-sm text-[var(--foreground-muted)]">
                Apply here, then save your changes from the header.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="rounded-xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-800"
                >
                  Close
                </button>
                <button
                  onClick={handleSaveSettings}
                  className="rounded-xl border border-blue-500 bg-transparent px-4 py-2.5 text-sm font-semibold text-blue-600 transition-colors hover:bg-blue-50 disabled:opacity-60"
                >
                  Apply to editor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {(discardOpen || blocker.state === "blocked") && (
        <CreationDialog title="Discard unsaved Quiz changes" onClose={() => { setDiscardOpen(false); if (blocker.state === "blocked") blocker.reset(); }} className="border border-[var(--border)] p-6">
          <section aria-labelledby="discard-quiz-title">
            <h2 id="discard-quiz-title" className="text-lg font-semibold text-[var(--foreground)]">Discard unsaved changes?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--foreground-muted)]">Your Quiz edits will be lost if you leave now.</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <button type="button" onClick={() => { setDiscardOpen(false); if (blocker.state === "blocked") blocker.reset(); }} className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:w-auto">Keep editing</button>
              <button type="button" onClick={confirmDiscard} className="w-full rounded-xl bg-danger-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-danger-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:w-auto">Discard changes</button>
            </div>
          </section>
        </CreationDialog>
      )}
      {savedQuizPrompt && <LibraryOptInDialog
        title={savedQuizPrompt.title}
        destination={`node ${pendingCreation?.nodeId ?? quiz?.nodeId ?? ""} in this Draft`}
        onChoose={(save) => void resolveSavedQuizPrompt(save)}
      />}
      <CreateQuizModal
        isOpen={savingAsNew}
        onClose={() => { setSavingAsNew(false); }}
        onCreate={handleCreateCopy}
        isCreating={isCreatingCopy}
        contextLabel={draftEditTarget ? "current Draft node" : "Content Library"}
        submitLabel="Create new Quiz"
        explanation={draftEditTarget
          ? "This Quiz is already used by protected learning data and cannot be overwritten. A new, unlisted Quiz will replace it only in this node of the current Draft. Published content and past learning records stay unchanged."
          : "This Quiz is already used and cannot be overwritten. A new Quiz will be saved to your Content Library and will not replace any Quiz currently in use."}
        initialData={{
          title: settingsDraft.title.trim() ? `${settingsDraft.title.trim()} (Copy)` : "",
          description: settingsDraft.description,
          durationMinutes: settingsDraft.durationMinutes ? Number(settingsDraft.durationMinutes) : undefined,
          passingScore: Number(settingsDraft.passingScore),
          maxAttempts: settingsDraft.maxAttempts ? Number(settingsDraft.maxAttempts) : undefined,
        }}
      />
    </div>
  );
}
