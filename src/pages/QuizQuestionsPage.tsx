import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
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
import {
  handleApiErrorWithResult,
  retryWithBackoff,
} from "../features/learning/utils/error-handler";
import QuestionSidebar from "../features/learning/components/QuestionSidebar";
import QuestionEditor from "../features/learning/components/QuestionEditor";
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

function toDateTimeInputValue(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const timezoneOffsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - timezoneOffsetMs)
    .toISOString()
    .slice(0, 16);
}

export default function QuizQuestionsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  type PendingQuizCreation = { context: "NODE" | "LIBRARY"; requestId: string; quiz: QuizFormData; roadmapId?: string; nodeId?: string };
  const pendingCreation = (location.state as { pendingQuizCreation?: PendingQuizCreation } | null)?.pendingQuizCreation;
  const [savedQuizPrompt, setSavedQuizPrompt] = useState<{ id: string; title: string } | null>(null);
  const ignoreNextPopState = useRef(false);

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
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    title: "",
    description: "",
    durationMinutes: "",
    maxAttempts: "",
    startDate: "",
    endDate: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          maxAttempts: pendingCreation.quiz.maxAttempts,
        });
        setQuestions([]); setOldQuestions({}); setQuestionUIList([]); setSelectedQuestionId(null);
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
        const fetchedQuestions = resQuestionData.result || [];
        setQuestions(fetchedQuestions);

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
  }, [quizId, pendingCreation]);

  useEffect(() => {
    if (quizId !== "new") return;
    const warnBeforeClose = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const confirmBrowserBack = () => {
      if (ignoreNextPopState.current) { ignoreNextPopState.current = false; return; }
      if (!window.confirm("Your Quiz and questions have not been saved. Leave without saving?")) {
        ignoreNextPopState.current = true;
        window.history.forward();
      }
    };
    window.addEventListener("beforeunload", warnBeforeClose);
    window.addEventListener("popstate", confirmBrowserBack);
    return () => { window.removeEventListener("beforeunload", warnBeforeClose); window.removeEventListener("popstate", confirmBrowserBack); };
  }, [quizId]);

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

  useEffect(() => {
    if (!quiz) return;
    setSettingsDraft({
      title: quiz.title || "",
      description: quiz.description || "",
      durationMinutes: quiz.durationMinutes?.toString() || "",
      maxAttempts: quiz.maxAttempts?.toString() || "",
      startDate: toDateTimeInputValue(quiz.startDate),
      endDate: toDateTimeInputValue(quiz.endDate),
    });
  }, [quiz]);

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

    try {
      // If it's a temp question, just remove it from local state
      if (questionId.startsWith("temp-")) {
        setQuestions((prev) => prev.filter((q) => q.id !== questionId));
        setQuestionUIList((prev) => prev.filter((q) => q.id !== questionId));
        if (selectedQuestionId === questionId) {
          setSelectedQuestionId(null);
        }
        return;
      }

      // Delete from API
      await QuizService.deleteQuestion(quizId, questionId);

      // Update local state using functional updaters to avoid stale closure
      setOldQuestions((prev) => {
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
      setQuestionUIList((prev) => prev.filter((q) => q.id !== questionId));

      if (selectedQuestionId === questionId) {
        const nextQuestion = questions.find((q) => q.id !== questionId);
        setSelectedQuestionId(nextQuestion ? nextQuestion.id : null);
      }

      toast.success("Question deleted successfully!");
    } catch (error) {
      console.error("Failed to delete question:", error);
      handleApiErrorWithResult(error);
    }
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
        options: q.options.map((o) => ({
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

  const validateFirstSaveQuestions = (items: Question[]) => {
    if (items.length < 1) return "Add and complete at least one question before saving this Quiz.";
    for (const [index, question] of items.entries()) {
      const label = `Question ${index + 1}`;
      if (!question.questionText.trim() || question.points < 1) return `${label} needs question text and at least 1 point.`;
      const options = question.options ?? [];
      const correctOptions = options.filter((option) => option.isCorrect);
      if (question.questionType === "MULTIPLE_CHOICE" && (options.length < 2 || options.length > 6 || options.some((option) => !option.optionText.trim()) || correctOptions.length !== 1 || question.correctAnswer.trim() !== correctOptions[0]?.optionText.trim())) {
        return `${label} needs 2–6 filled options and exactly one correct answer.`;
      }
      if (question.questionType === "TRUE_FALSE" && (options.length !== 2 || options.some((option) => !option.optionText.trim()) || correctOptions.length !== 1 || question.correctAnswer.trim() !== correctOptions[0]?.optionText.trim())) {
        return `${label} needs two filled options and exactly one correct answer.`;
      }
      if (question.questionType === "SHORT_ANSWER" && !question.correctAnswer.trim()) return `${label} needs a correct answer.`;
    }
    return "";
  };

  const handleSave = async () => {
    if (!quizId) return;

    setIsSaving(true);
    setError(null);

    try {
      if (quizId === "new") {
        if (!pendingCreation) throw new Error("This new Quiz draft has expired. Start again from its original page.");
        const validationError = validateFirstSaveQuestions(questions);
        if (validationError) {
          setError(validationError);
          setIsSaving(false);
          return;
        }
        const batch = questions.map(transformQuestionForApi);
        if (pendingCreation.context === "NODE") {
          const result = await RoadmapService.createAndAttachDraftActivity(pendingCreation.roadmapId!, {
            requestId: pendingCreation.requestId, assetType: "QUIZ", scope: "NODE", nodeId: pendingCreation.nodeId,
            quiz: { ...pendingCreation.quiz, roadmapId: pendingCreation.roadmapId, nodeId: pendingCreation.nodeId, visible: false, startDate: undefined, endDate: undefined },
            initialQuestions: batch,
          });
          const created = result.result;
          if (!created?.assetId) throw new Error("The created Quiz was not returned.");
          navigate(`/quizzes/${created.assetId}/questions`, { replace: true, state: { pendingLibraryPrompt: { id: created.assetId, title: created.title, roadmapId: pendingCreation.roadmapId, nodeId: pendingCreation.nodeId } } });
        } else {
          const result = await ContentLibraryService.createQuizWithQuestions({
            requestId: pendingCreation.requestId, title: pendingCreation.quiz.title,
            description: pendingCreation.quiz.description, durationMinutes: pendingCreation.quiz.durationMinutes,
            maxAttempts: pendingCreation.quiz.maxAttempts, questions: batch,
          });
          if (!result.result?.id) throw new Error("The created Quiz was not returned.");
          navigate(`/quizzes/${result.result.id}/questions`, { replace: true, state: { libraryAssetCreated: true } });
        }
        return;
      }
      // Only save new and modified questions
      const newQuestions: Question[] = [];
      const modifiedQuestions: Question[] = [];

      for (const question of questions) {
        const status = getQuestionStatus(question, oldQuestions);
        if (status === "new") {
          newQuestions.push(question);
        } else if (status === "modified") {
          modifiedQuestions.push(question);
        }
      }
      const currentQuestions = [...questions];

      // Create new questions
      for (const question of newQuestions) {
        const resCreateData = await QuizService.createQuestion(
          quizId,
          transformQuestionForApi(question),
        );
        if (resCreateData && resCreateData.result) {
          const index = currentQuestions.findIndex((q) => q.id === question.id);
          if (index !== -1) {
            currentQuestions[index] = resCreateData.result;
          }
        }
      }

      // Update modified questions and sync state with API response option IDs.
      for (const question of modifiedQuestions) {
        const questionData = transformQuestionForApi(question);
        const resUpdateData = await QuizService.updateQuestion(quizId, question.id, questionData);
        if (resUpdateData?.result) {
          const index = currentQuestions.findIndex((q) => q.id === question.id);
          if (index !== -1) {
            currentQuestions[index] = resUpdateData.result;
          }
        }
      }

      // Refresh oldQuestions to mark all as unchanged
      const newOldQuestions: Record<string, Question> = {};
      currentQuestions.forEach((q) => {
        newOldQuestions[q.id] = q;
      });
      setOldQuestions(newOldQuestions);

      // Reset status for all questions after save
      setQuestions(currentQuestions);
      setQuestionUIList(buildQuestionUIList(currentQuestions, newOldQuestions));

      toast.success("All questions saved successfully!");
    } catch (err) {
      console.error("Failed to save questions:", err);
      handleApiErrorWithResult(err);
      setError(err instanceof Error ? err.message : "Could not save the Quiz questions. Your edits are still here; try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExit = () => {
    if (quizId === "new") {
      if (!window.confirm("Your Quiz and questions have not been saved. Leave without saving?")) return;
      navigate(pendingCreation?.context === "LIBRARY" ? "/content-library" : `/roadmap/${pendingCreation?.roadmapId ?? ""}`);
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

    setIsSavingSettings(true);
    try {
      const response = await QuizService.updateQuiz(quizId, {
        title: settingsDraft.title.trim() || quiz.title,
        description: settingsDraft.description.trim() || undefined,
        durationMinutes: settingsDraft.durationMinutes
          ? Number(settingsDraft.durationMinutes)
          : undefined,
        maxAttempts: settingsDraft.maxAttempts
          ? Number(settingsDraft.maxAttempts)
          : undefined,
        startDate: settingsDraft.startDate || undefined,
        endDate: settingsDraft.endDate || undefined,
      });

      if (response.result) {
        setQuiz(response.result);
      }
      toast.success("Quiz details updated.");
      setIsSettingsOpen(false);
    } catch (err) {
      console.error("Failed to update quiz settings:", err);
      handleApiErrorWithResult(err);
    } finally {
      setIsSavingSettings(false);
    }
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
      <div className="min-h-screen bg-[#f1f5f9] flex items-center justify-center">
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-50 flex flex-col">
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
        quizTitle={quiz?.title || ""}
        quizDescription={quiz?.description || ""}
        questionCount={questions.length}
        totalPoints={totalPoints}
        isSaving={isSaving}
        isPublished={Boolean(quiz?.visible)}
        unsavedCount={unsavedCount}
        onSave={handleSave}
        onSettings={() => setIsSettingsOpen(true)}
        onExit={handleExit}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onImport={handleImport}
        onTemplateExcel={downloadBlankExcel}
        onTemplateCsv={downloadBlankCsv}
        showSettings={quizId !== "new"}
        saveLabel={quizId === "new" ? "Save Quiz and questions" : "Save questions"}
      />

      {/* Main Content */}
      <div className="mx-auto flex flex-1 min-h-0 w-full max-w-[1600px]">
        {/* Question Sidebar */}
        <QuestionSidebar
          questions={questions}
          questionUIList={questionUIList}
          selectedQuestionId={selectedQuestionId}
          onSelectQuestion={handleSelectQuestion}
          onAddQuestion={handleAddQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onDuplicateQuestion={handleDuplicateQuestion}
        />

        {/* Editor */}
        <div className="min-w-0 flex-1 overflow-y-auto bg-gradient-to-br from-blue-50/50 to-white p-6">
          {selectedQuestion ? (
            <QuestionEditor
              question={selectedQuestion}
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
          <div className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-blue-100 bg-blue-50 px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-500">
                  Quiz settings
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">
                  Finalize publishing details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update general information, availability schedule, and student visibility.
                </p>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-blue-100 hover:text-blue-600"
              >
                <IoCloseSharp className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-6">
              {/* Publishing status */}
              <section className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">
                      Publishing status
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-500">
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
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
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
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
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
                      Max attempts
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={settingsDraft.maxAttempts}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, maxAttempts: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Footer */}
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-blue-100 bg-blue-50/50 px-6 py-4">
              <p className="text-sm text-slate-500">
                Save before returning to the editor.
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
                  disabled={isSavingSettings}
                  className="rounded-xl border border-blue-500 bg-transparent px-4 py-2.5 text-sm font-semibold text-blue-600 transition-colors hover:bg-blue-50 disabled:opacity-60"
                >
                  {isSavingSettings ? "Saving..." : "Save settings"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {savedQuizPrompt && <LibraryOptInDialog
        title={savedQuizPrompt.title}
        destination={`node ${pendingCreation?.nodeId ?? quiz?.nodeId ?? ""} in this Draft`}
        onChoose={(save) => void resolveSavedQuizPrompt(save)}
      />}
    </div>
  );
}
