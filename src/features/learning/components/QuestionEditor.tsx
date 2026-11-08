import { useRef, useState } from "react";
import { FaCheck, FaCode, FaImage, FaSpinner, FaTimes, FaTrash } from "react-icons/fa";
import type { Question, QuestionOption } from "../../../types/dto/quiz";
import { storageService } from "../../../service/storage.service";
import { useAuthenticatedImage } from "../hooks/useAuthenticatedImage";

export interface QuestionEditorProps {
  question: Question;
  onUpdate: (question: Question) => void;
  /** Private knowledge-check drafts currently store text/choices only. Full editor stays unchanged. */
  mode?: "full" | "text";
}

export default function QuestionEditor({
  question,
  onUpdate,
  mode = "full",
}: QuestionEditorProps) {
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
        id: `o${Date.now()}`,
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
      <div className="rounded-[32px] border border-stone-200 bg-white shadow-sm">
        <div className="border-b border-stone-200 px-6 py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                Content editing
              </p>
              <h2 className="mt-1 text-xl font-semibold text-stone-900">
                Current question settings
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
                Question type
                <select
                  value={question.questionType}
                  onChange={(e) =>
                    handleTypeChange(
                      e.target.value as "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER",
                    )
                  }
                  className="rounded-2xl border border-stone-300 px-4 py-2.5 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="MULTIPLE_CHOICE">Multiple choice</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="SHORT_ANSWER">Short answer</option>
                </select>
              </label>
              <label className="flex w-[120px] flex-col gap-1 text-sm font-medium text-stone-700">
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
                  className="rounded-2xl border border-stone-300 px-4 py-2.5 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowCodeSnippet((prev) => !prev)}
                className={`mt-auto inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  showCodeSnippet
                    ? "border-sky-200 bg-sky-50 text-sky-700"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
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
            <section className="rounded-3xl border border-stone-200 bg-stone-50 p-5">
              <label className="mb-2 block text-sm font-medium text-stone-700">
                Supporting code snippet
              </label>
              <textarea
                value={question.codeSnippet || ""}
                onChange={(e) =>
                  onUpdate({ ...question, codeSnippet: e.target.value })
                }
                rows={5}
                placeholder="Paste the code snippet, command, or example to analyze here."
                className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 font-mono text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
              />
            </section>
          )}

          <section className="rounded-3xl border border-stone-200 bg-white">
            <div className="border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-semibold text-stone-900">
                Question content
              </h3>
              <p className="mt-1 text-sm text-stone-500">
                Write the prompt clearly and keep ambiguity to a minimum.
              </p>
            </div>
            <div className="space-y-5 px-5 py-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Question
                </label>
                <textarea
                  value={question.questionText}
                  onChange={(e) =>
                    onUpdate({ ...question, questionText: e.target.value })
                  }
                  rows={4}
                  placeholder="Example: What is the most important characteristic of a priority queue?"
                  className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Illustration
                </label>
                <QuestionImageUpload
                  imageUrl={question.imageUrl}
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

          <section className="rounded-3xl border border-stone-200 bg-white">
            <div className="border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-semibold text-stone-900">
                Options and correct answer
              </h3>
              <p className="mt-1 text-sm text-stone-500">
                Choose one correct answer, then add an explanation if needed.
              </p>
            </div>
            <div className="space-y-4 px-5 py-5">
              {question.questionType === "SHORT_ANSWER" ? <label className="block text-sm font-medium text-stone-700">Suggested answer
                <textarea value={question.correctAnswer} onChange={(event) => onUpdate({ ...question, correctAnswer: event.target.value })}
                  rows={3} className="mt-2 w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
              </label> : <>
              {question.options.map((option, index) => (
                <div
                  key={option.id}
                  className="rounded-3xl border border-stone-200 bg-stone-50 p-4"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleCorrectAnswerChange(index)}
                      className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                        option.isCorrect
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-stone-300 bg-white text-stone-400 hover:border-emerald-500"
                      }`}
                    >
                      {option.isCorrect && <FaCheck />}
                    </button>
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-sm font-medium text-stone-700">
                          Option {index + 1}
                        </label>
                        {option.isCorrect && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            Correct answer
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={option.optionText}
                        onChange={(e) =>
                          handleOptionTextChange(index, e.target.value)
                        }
                        disabled={question.questionType === "TRUE_FALSE"}
                        placeholder={`Enter option ${index + 1} content`}
                        className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:bg-stone-100"
                      />
                      {question.questionType === "MULTIPLE_CHOICE" && (
                        <OptionImageUpload
                          imageUrl={option.imageUrl}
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
                  className="rounded-2xl border border-dashed border-sky-600 px-4 py-3 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-50"
                >
                  Add option
                </button>
              )}
              </>}
            </div>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-5">
            <label className="mb-2 block text-sm font-medium text-stone-700">
              Answer explanation
            </label>
            <textarea
              value={question.explanation || ""}
              onChange={(e) =>
                onUpdate({ ...question, explanation: e.target.value })
              }
              rows={4}
              placeholder="Briefly explain why this answer is correct so students can review it after submitting."
              className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm text-stone-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
            />
          </section>
        </div>
      </div>
    </div>
  );
}

interface OptionImageUploadProps {
  imageUrl?: string;
  onImageChange: (url: string) => void;
  onRemoveImage: () => void;
}

function OptionImageUpload({
  imageUrl,
  onImageChange,
  onRemoveImage,
}: OptionImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const authenticatedImage = useAuthenticatedImage(imageUrl);

  const uploadFile = async (file: File) => {
    setIsUploading(true);
    try {
      const res = await storageService.upload(file);
      if (res.result?.downloadUrl) onImageChange(res.result.downloadUrl);
    } catch {
      console.error("Failed to upload option image");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) {
      uploadFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  if (imageUrl) {
    return (
      <div className="relative inline-block">
        {authenticatedImage.status === "loaded" ? (
          <img
            src={authenticatedImage.objectUrl}
            alt="Option"
            className="h-20 rounded-2xl border border-stone-200 object-cover"
          />
        ) : (
          <div className="flex h-20 items-center justify-center rounded-2xl border border-stone-200 px-3 text-xs text-slate-500" role="status">
            {authenticatedImage.status === "error" ? "Could not load image" : <FaSpinner className="animate-spin" aria-label="Loading image" />}
          </div>
        )}
        <button
          type="button"
          onClick={onRemoveImage}
          className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow"
        >
          <FaTimes size={10} />
        </button>
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={() => fileInputRef.current?.click()}
      className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-3 text-xs text-stone-500 transition-colors hover:border-sky-500 hover:bg-sky-50"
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
  onImageChange: (url: string) => void;
  onRemoveImage: () => void;
}

function QuestionImageUpload({
  imageUrl,
  onImageChange,
  onRemoveImage,
}: QuestionImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const authenticatedImage = useAuthenticatedImage(imageUrl);

  const uploadFile = async (file: File) => {
    setIsUploading(true);
    try {
      const res = await storageService.upload(file);
      if (res.result?.downloadUrl) onImageChange(res.result.downloadUrl);
    } catch {
      console.error("Failed to upload question image");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) {
      uploadFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  if (imageUrl) {
    return (
      <div className="relative inline-block">
        {authenticatedImage.status === "loaded" ? (
          <img
            src={authenticatedImage.objectUrl}
            alt="Question"
            className="max-h-64 rounded-3xl border border-stone-200 object-cover"
          />
        ) : (
          <div className="flex h-32 items-center justify-center rounded-3xl border border-stone-200 px-3 text-xs text-slate-500" role="status">
            {authenticatedImage.status === "error" ? "Could not load image" : <FaSpinner className="animate-spin" aria-label="Loading image" />}
          </div>
        )}
        <button
          type="button"
          onClick={onRemoveImage}
          className="absolute -right-3 -top-3 rounded-full bg-red-500 p-2 text-white shadow"
        >
          <FaTimes size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={() => fileInputRef.current?.click()}
      className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500 transition-colors hover:border-sky-500 hover:bg-sky-50"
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
            <p className="font-medium text-stone-700">Add an illustration</p>
            <p className="mt-1 text-xs">
              Drag and drop an image here, or click to choose one from your device.
            </p>
          </div>
        </>
      )}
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
