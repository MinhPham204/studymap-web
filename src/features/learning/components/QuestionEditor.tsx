import { useCallback, useEffect, useRef, useState } from "react";
import { FaArrowDown, FaArrowUp, FaCheck, FaCode, FaImage, FaSpinner, FaTimes, FaTrash } from "react-icons/fa";
import type { Question, QuestionOption } from "../../../types/dto/quiz";
import { storageService } from "../../../service/storage.service";
import { useAuthenticatedImage } from "../hooks/useAuthenticatedImage";

type ClipboardImageHandler = (file: File) => void;
type RegisterClipboardImageTarget = (
  targetId: string,
  handler: ClipboardImageHandler,
) => () => void;

function getIllustrationUploadError(error: unknown): string {
  const code = (error as { response?: { data?: { code?: number | string } } })?.response?.data?.code;
  if (Number(code) === 4301) return "Storage quota reached. Free up storage or upgrade your plan, then try again.";
  return "The image could not be uploaded. Please try again.";
}

function getClipboardImageFile(clipboard: DataTransfer | null): File | null {
  if (!clipboard) return null;

  const clipboardItemImage = Array.from(clipboard.items)
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .find((file): file is File => file !== null);
  return clipboardItemImage ?? Array.from(clipboard.files)
    .find((file) => file.type.startsWith("image/")) ?? null;
}

export interface QuestionEditorProps {
  question: Question;
  onUpdate: (question: Question) => void;
  /** Private knowledge-check drafts currently store text/choices only. Full editor stays unchanged. */
  mode?: "full" | "text";
  /** Enables page-level image paste for the selected question in Quiz Editor. */
  enablePagePaste?: boolean;
}

export default function QuestionEditor({
  question,
  onUpdate,
  mode = "full",
  enablePagePaste = false,
}: QuestionEditorProps) {
  const clipboardImageHandlersRef = useRef(new Map<string, ClipboardImageHandler>());
  const questionImageTargetId = `question-image-${question.id}`;

  const registerClipboardImageTarget = useCallback<RegisterClipboardImageTarget>((targetId, handler) => {
    clipboardImageHandlersRef.current.set(targetId, handler);
    return () => {
      if (clipboardImageHandlersRef.current.get(targetId) === handler) {
        clipboardImageHandlersRef.current.delete(targetId);
      }
    };
  }, []);

  useEffect(() => {
    if (!enablePagePaste) return;

    const handlePaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented) return;
      const imageFile = getClipboardImageFile(event.clipboardData);
      if (!imageFile) return;

      const target = event.target instanceof Element ? event.target : null;
      const imageTargetId = target
        ?.closest<HTMLElement>("[data-clipboard-image-target]")
        ?.dataset.clipboardImageTarget;
      const targetedHandler = imageTargetId
        ? clipboardImageHandlersRef.current.get(imageTargetId)
        : undefined;
      const targetIsEditable = target?.closest(
        "input, textarea, select, [contenteditable]",
      );
      const handler = targetedHandler ?? (targetIsEditable
        ? undefined
        : clipboardImageHandlersRef.current.get(questionImageTargetId));
      if (!handler) return;

      event.preventDefault();
      handler(imageFile);
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [enablePagePaste, questionImageTargetId]);

  const [showCodeSnippet, setShowCodeSnippet] = useState(
    !!question.codeSnippet,
  );

  const handleTypeChange = (type: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER") => {
    if (type === "SHORT_ANSWER") {
      onUpdate({ ...question, questionType: type, options: [], correctAnswer: "" });
      return;
    }
    if (type === "TRUE_FALSE") {
      const options: QuestionOption[] = [
        {
          id: `o${Date.now()}`,
          optionText: "True",
          isCorrect: true,
          orderIndex: 0,
        },
        {
          id: `o${Date.now() + 1}`,
          optionText: "False",
          isCorrect: false,
          orderIndex: 1,
        },
      ];
      onUpdate({
        ...question,
        questionType: type,
        options,
        correctAnswer: "True",
      });
      return;
    }

    onUpdate({
      ...question,
      questionType: type,
      options: [
        {
          id: `o${Date.now()}`,
          optionText: "",
          isCorrect: true,
          orderIndex: 0,
        },
        {
          id: `o${Date.now() + 1}`,
          optionText: "",
          isCorrect: false,
          orderIndex: 1,
        },
      ],
      correctAnswer: "",
    });
  };

  const updateOptions = (options: QuestionOption[]) => {
    onUpdate({ ...question, options });
  };

  const handleCorrectAnswerChange = (index: number) => {
    const options = question.options.map((option, optionIndex) => ({
      ...option,
      isCorrect: optionIndex === index,
    }));
    onUpdate({
      ...question,
      options,
      correctAnswer: options[index]?.optionText ?? "",
    });
  };

  const handleOptionTextChange = (index: number, optionText: string) => {
    const options = [...question.options];
    options[index] = { ...options[index], optionText };
    onUpdate({ ...question, options, ...(options[index].isCorrect ? { correctAnswer: optionText } : {}) });
  };

  const handleOptionImageChange = (index: number, imageUrl: string) => {
    const options = [...question.options];
    options[index] = { ...options[index], imageUrl };
    onUpdate({ ...question, options });
  };

  const handleRemoveOptionImage = (index: number) => {
    const options = [...question.options];
    options[index] = { ...options[index], imageUrl: undefined };
    onUpdate({ ...question, options });
  };

  const handleAddOption = () => {
    updateOptions([
      ...question.options,
      {
        id: `temp-o${Date.now()}`,
        optionText: "",
        isCorrect: false,
        orderIndex: question.options.length,
      },
    ]);
  };

  const handleRemoveOption = (index: number) => {
    if (question.options.length <= 2) return;
    const options = question.options
      .filter((_, optionIndex) => optionIndex !== index)
      .map((option, optionIndex) => ({
        ...option,
        orderIndex: optionIndex,
      }));
    onUpdate({ ...question, options });
  };

  const handleReorderOption = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= question.options.length) return;
    const options = [...question.options];
    [options[index], options[target]] = [options[target], options[index]];
    onUpdate({ ...question, options: options.map((option, optionIndex) => ({ ...option, orderIndex: optionIndex })) });
  };

  if (mode === "text") {
    const field = "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)]";
    return <div className="space-y-3">
      <label className="block">Question<textarea className={field} value={question.questionText}
        onChange={(event) => onUpdate({ ...question, questionText: event.target.value })} /></label>
      {question.options.map((option, index) => <div key={option.id} className="flex items-start gap-2">
        <label className="flex items-center gap-2"><input type="radio" name={`kc-${question.quizId}-${question.id}`}
          checked={option.isCorrect} onChange={() => handleCorrectAnswerChange(index)} />Correct {index + 1}</label>
        <label className="flex-1">Option {index + 1}<input className={field} value={option.optionText}
          onChange={(event) => handleOptionTextChange(index, event.target.value)} /></label>
      </div>)}
      <label className="block">Explanation<textarea className={field} value={question.explanation ?? ""}
        onChange={(event) => onUpdate({ ...question, explanation: event.target.value })} /></label>
    </div>;
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="rounded-[32px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="border-b border-[var(--border)] px-6 py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--foreground-muted)]">
                Content editing
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[var(--foreground)]">
                Current question settings
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-sm font-medium text-[var(--foreground)]">
                Question type
                <select
                  value={question.questionType}
                  onChange={(e) =>
                    handleTypeChange(
                      e.target.value as "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER",
                    )
                  }
                  className="rounded-2xl border border-[var(--border-strong)] px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]"
                >
                  <option value="MULTIPLE_CHOICE">Multiple choice</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="SHORT_ANSWER">Short answer</option>
                </select>
              </label>
              <label className="flex w-[120px] flex-col gap-1 text-sm font-medium text-[var(--foreground)]">
                Points
                <input
                  type="number"
                  min={1}
                  value={question.points}
                  onChange={(e) =>
                    onUpdate({
                      ...question,
                      points: Number.parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="rounded-2xl border border-[var(--border-strong)] px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowCodeSnippet((prev) => !prev)}
                className={`mt-auto inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  showCodeSnippet
                    ? "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--accent)]"
                    : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <FaCode />
                {showCodeSnippet ? "Hide code snippet" : "Add code snippet"}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6">
          {showCodeSnippet && (
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
              <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                Supporting code snippet
              </label>
              <textarea
                value={question.codeSnippet || ""}
                onChange={(e) =>
                  onUpdate({ ...question, codeSnippet: e.target.value })
                }
                rows={5}
                placeholder="Paste the code snippet, command, or example to analyze here."
                className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 font-mono text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]"
              />
            </section>
          )}

          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h3 className="text-base font-semibold text-[var(--foreground)]">
                Question content
              </h3>
              <p className="mt-1 text-sm text-[var(--foreground-muted)]">
                Write the prompt clearly and keep ambiguity to a minimum.
              </p>
            </div>
            <div className="space-y-5 px-5 py-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                  Question
                </label>
                <textarea
                  value={question.questionText}
                  data-clipboard-image-target={enablePagePaste ? questionImageTargetId : undefined}
                  onChange={(e) =>
                    onUpdate({ ...question, questionText: e.target.value })
                  }
                  rows={4}
                  placeholder="Example: What is the most important characteristic of a priority queue?"
                  className="w-full rounded-2xl border border-[var(--border-strong)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                  Illustration
                </label>
                <QuestionImageUpload
                  imageUrl={question.imageUrl}
                  enablePagePaste={enablePagePaste}
                  clipboardImageTargetId={questionImageTargetId}
                  registerClipboardImageTarget={registerClipboardImageTarget}
                  onImageChange={(imageUrl) =>
                    onUpdate({ ...question, imageUrl })
                  }
                  onRemoveImage={() =>
                    onUpdate({ ...question, imageUrl: undefined })
                  }
                />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h3 className="text-base font-semibold text-[var(--foreground)]">
                Options and correct answer
              </h3>
              <p className="mt-1 text-sm text-[var(--foreground-muted)]">
                Choose one correct answer, then add an explanation if needed.
              </p>
            </div>
            <div className="space-y-4 px-5 py-5">
              {question.questionType === "SHORT_ANSWER" ? <label className="block text-sm font-medium text-[var(--foreground)]">Suggested answer
                <textarea value={question.correctAnswer} onChange={(event) => onUpdate({ ...question, correctAnswer: event.target.value })}
                  rows={3} className="mt-2 w-full rounded-2xl border border-[var(--border-strong)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]" />
              </label> : <>
              {question.options.map((option, index) => (
                <div
                  key={option.id}
                  className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleCorrectAnswerChange(index)}
                      className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                        option.isCorrect
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-[var(--border-strong)] bg-[var(--surface)] text-stone-400 hover:border-emerald-500"
                      }`}
                    >
                      {option.isCorrect && <FaCheck />}
                    </button>
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-sm font-medium text-[var(--foreground)]">
                          Option {index + 1}
                        </label>
                        <div className="flex items-center gap-1">
                        {question.questionType === "MULTIPLE_CHOICE" && <>
                          <button type="button" onClick={() => handleReorderOption(index, -1)} disabled={index === 0} aria-label={`Move option ${index + 1} up`} className="rounded-md p-1.5 text-[var(--foreground-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-35"><FaArrowUp size={11} /></button>
                          <button type="button" onClick={() => handleReorderOption(index, 1)} disabled={index === question.options.length - 1} aria-label={`Move option ${index + 1} down`} className="rounded-md p-1.5 text-[var(--foreground-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-35"><FaArrowDown size={11} /></button>
                        </>}
                        {option.isCorrect && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            Correct answer
                          </span>
                        )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={option.optionText}
                        data-clipboard-image-target={enablePagePaste ? `option-image-${question.id}-${option.id}` : undefined}
                        onChange={(e) =>
                          handleOptionTextChange(index, e.target.value)
                        }
                        disabled={question.questionType === "TRUE_FALSE"}
                        placeholder={`Enter option ${index + 1} content`}
                        className="w-full rounded-2xl border border-[var(--border-strong)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)] disabled:bg-[var(--surface-muted)]"
                      />
                      {question.questionType === "MULTIPLE_CHOICE" && (
                        <OptionImageUpload
                          imageUrl={option.imageUrl}
                          enablePagePaste={enablePagePaste}
                          clipboardImageTargetId={`option-image-${question.id}-${option.id}`}
                          registerClipboardImageTarget={registerClipboardImageTarget}
                          onImageChange={(imageUrl) =>
                            handleOptionImageChange(index, imageUrl)
                          }
                          onRemoveImage={() => handleRemoveOptionImage(index)}
                        />
                      )}
                    </div>
                    {question.questionType === "MULTIPLE_CHOICE" && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(index)}
                        disabled={question.options.length <= 2}
                        className="rounded-2xl p-3 text-red-500 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <FaTrash />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {question.questionType === "MULTIPLE_CHOICE" && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="rounded-2xl border border-dashed border-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Add option
                </button>
              )}
              </>}
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
              Answer explanation
            </label>
            <textarea
              value={question.explanation || ""}
              onChange={(e) =>
                onUpdate({ ...question, explanation: e.target.value })
              }
              rows={4}
              placeholder="Briefly explain why this answer is correct so students can review it after submitting."
              className="w-full rounded-2xl border border-[var(--border-strong)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)]"
            />
          </section>
        </div>
      </div>
    </div>
  );
}

interface OptionImageUploadProps {
  imageUrl?: string;
  enablePagePaste?: boolean;
  clipboardImageTargetId: string;
  registerClipboardImageTarget: RegisterClipboardImageTarget;
  onImageChange: (url: string) => void;
  onRemoveImage: () => void;
}

function OptionImageUpload({
  imageUrl,
  enablePagePaste = false,
  clipboardImageTargetId,
  registerClipboardImageTarget,
  onImageChange,
  onRemoveImage,
}: OptionImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const authenticatedImage = useAuthenticatedImage(imageUrl);

  useEffect(() => {
    if (!localPreviewUrl) return;
    return () => URL.revokeObjectURL(localPreviewUrl);
  }, [localPreviewUrl]);

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose a supported image file.");
      return;
    }
    if (isUploading) return;

    setUploadError(null);
    setLocalPreviewUrl(enablePagePaste ? URL.createObjectURL(file) : null);
    setIsUploading(true);
    try {
      const res = await storageService.upload(file);
      if (res.result?.downloadUrl) {
        onImageChange(res.result.downloadUrl);
        setLocalPreviewUrl(null);
      } else {
        setUploadError("The image could not be saved. Please try again.");
        setLocalPreviewUrl(null);
      }
    } catch (error) {
      console.error("Failed to upload option image");
      setUploadError(getIllustrationUploadError(error));
      setLocalPreviewUrl(null);
    } finally {
      setIsUploading(false);
    }
  };

  const uploadFileRef = useRef(uploadFile);
  uploadFileRef.current = uploadFile;

  useEffect(() => {
    if (!enablePagePaste) return;
    return registerClipboardImageTarget(clipboardImageTargetId, (file) => {
      void uploadFileRef.current(file);
    });
  }, [clipboardImageTargetId, enablePagePaste, registerClipboardImageTarget]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) {
      void uploadFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  if (imageUrl || localPreviewUrl) {
    return (
      <div
        className="relative inline-block"
        data-clipboard-image-target={enablePagePaste ? clipboardImageTargetId : undefined}
        tabIndex={enablePagePaste ? 0 : undefined}
        onKeyDown={enablePagePaste ? (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        } : undefined}
      >
        {localPreviewUrl ? (
          <img
            src={localPreviewUrl}
            alt="Option image preview"
            className="h-20 rounded-2xl border border-[var(--border)] object-cover"
          />
        ) : authenticatedImage.status === "loaded" ? (
          <img
            src={authenticatedImage.objectUrl}
            alt="Option"
            className="h-20 rounded-2xl border border-[var(--border)] object-cover"
          />
        ) : (
          <div className="flex h-20 items-center justify-center rounded-2xl border border-[var(--border)] px-3 text-xs text-slate-500" role="status">
            {authenticatedImage.status === "error" ? "Could not load image" : <FaSpinner className="animate-spin" aria-label="Loading image" />}
          </div>
        )}
        <button
          type="button"
          disabled={isUploading}
          onClick={onRemoveImage}
          aria-label="Remove option image"
          className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow disabled:opacity-60"
        >
          <FaTimes size={10} />
        </button>
        {isUploading && <span role="status" className="absolute inset-x-0 bottom-0 rounded-b-2xl bg-black/60 px-1 py-0.5 text-center text-[10px] text-white">Uploading…</span>}
        {uploadError && <p role="alert" className="mt-1 text-xs text-red-600">{uploadError}</p>}
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={(event) => {
        if (event.target !== fileInputRef.current) fileInputRef.current?.click();
      }}
      className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--foreground-muted)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-muted)]"
      role={enablePagePaste ? "button" : undefined}
      tabIndex={enablePagePaste ? 0 : undefined}
      data-clipboard-image-target={enablePagePaste ? clipboardImageTargetId : undefined}
      onKeyDown={enablePagePaste ? (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fileInputRef.current?.click();
        }
      } : undefined}
    >
      {isUploading ? (
        <>
          <FaSpinner className="animate-spin" />
          Uploading image...
        </>
      ) : (
        <>
          <FaImage />
          Add image for this option
        </>
      )}
      {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}

interface QuestionImageUploadProps {
  imageUrl?: string;
  enablePagePaste?: boolean;
  clipboardImageTargetId: string;
  registerClipboardImageTarget: RegisterClipboardImageTarget;
  onImageChange: (url: string) => void;
  onRemoveImage: () => void;
}

function QuestionImageUpload({
  imageUrl,
  enablePagePaste = false,
  clipboardImageTargetId,
  registerClipboardImageTarget,
  onImageChange,
  onRemoveImage,
}: QuestionImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const authenticatedImage = useAuthenticatedImage(imageUrl);

  useEffect(() => {
    if (!localPreviewUrl) return;
    return () => URL.revokeObjectURL(localPreviewUrl);
  }, [localPreviewUrl]);

  const uploadFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose a supported image file.");
      return;
    }
    if (isUploading) return;

    setUploadError(null);
    setLocalPreviewUrl(enablePagePaste ? URL.createObjectURL(file) : null);
    setIsUploading(true);
    try {
      const res = await storageService.upload(file);
      if (res.result?.downloadUrl) {
        onImageChange(res.result.downloadUrl);
        setLocalPreviewUrl(null);
      } else {
        setUploadError("The image could not be saved. Please try again.");
        setLocalPreviewUrl(null);
      }
    } catch (error) {
      setUploadError(getIllustrationUploadError(error));
      setLocalPreviewUrl(null);
    } finally {
      setIsUploading(false);
    }
  }, [enablePagePaste, isUploading, onImageChange]);

  const uploadFileRef = useRef(uploadFile);
  uploadFileRef.current = uploadFile;

  useEffect(() => {
    if (!enablePagePaste) return;
    return registerClipboardImageTarget(clipboardImageTargetId, (file) => {
      void uploadFileRef.current(file);
    });
  }, [clipboardImageTargetId, enablePagePaste, registerClipboardImageTarget]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const imageInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      onChange={handleFileChange}
      className="hidden"
    />
  );

  if (imageUrl || localPreviewUrl) {
    return (
      <div
        onDrop={enablePagePaste ? handleDrop : undefined}
        onDragOver={enablePagePaste ? handleDragOver : undefined}
        data-clipboard-image-target={enablePagePaste ? clipboardImageTargetId : undefined}
        className={enablePagePaste ? "inline-flex flex-col items-start gap-3" : "relative inline-block"}
      >
        {localPreviewUrl ? (
          <img
            src={localPreviewUrl}
            alt="Question illustration preview"
            className="max-h-64 max-w-full rounded-3xl border border-[var(--border)] object-contain"
          />
        ) : authenticatedImage.status === "loaded" ? (
          <img
            src={authenticatedImage.objectUrl}
            alt="Question"
            className="max-h-64 max-w-full rounded-3xl border border-[var(--border)] object-contain"
          />
        ) : (
          <div className="flex h-32 items-center justify-center rounded-3xl border border-[var(--border)] px-3 text-xs text-slate-500" role="status">
            {authenticatedImage.status === "error" ? "Could not load image" : <FaSpinner className="animate-spin" aria-label="Loading image" />}
          </div>
        )}
        {enablePagePaste ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Replace image
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={onRemoveImage}
              aria-label="Remove illustration"
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaTimes aria-hidden="true" /> Remove
            </button>
            {isUploading && <span role="status" className="text-xs text-[var(--foreground-muted)]"><FaSpinner className="mr-1 inline animate-spin" aria-hidden="true" />Uploading image…</span>}
          </div>
        ) : (
          <button
            type="button"
            disabled={isUploading}
            onClick={onRemoveImage}
            aria-label="Remove question image"
            className="absolute -right-3 -top-3 rounded-full bg-red-500 p-2 text-white shadow disabled:opacity-60"
          >
            <FaTimes size={12} />
          </button>
        )}
        {enablePagePaste && <p className="text-xs text-[var(--foreground-muted)]">Drag and drop or paste another image (Ctrl + V) to replace it.</p>}
        {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
        {imageInput}
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      data-clipboard-image-target={enablePagePaste ? clipboardImageTargetId : undefined}
      onClick={(event) => {
        if (event.target !== fileInputRef.current) fileInputRef.current?.click();
      }}
      className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-4 py-6 text-center text-sm text-[var(--foreground-muted)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fileInputRef.current?.click();
        }
      }}
    >
      {isUploading ? (
        <>
          <FaSpinner className="animate-spin text-lg" />
          <p>Uploading question image...</p>
        </>
      ) : (
        <>
          <FaImage className="text-lg" />
          <div>
            <p className="font-medium text-[var(--foreground)]">Add an illustration</p>
            <p className="mt-1 text-xs">
              {enablePagePaste
                ? "Drag & drop, click to upload, or paste an image (Ctrl + V)"
                : "Drag and drop an image here, or click to choose one from your device."}
            </p>
          </div>
        </>
      )}
      {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
      {imageInput}
    </div>
  );
}
