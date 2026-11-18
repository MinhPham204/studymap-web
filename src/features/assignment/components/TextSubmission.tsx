import { EditorContent, useEditor } from "@tiptap/react";
import { Placeholder } from "@tiptap/extensions";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import MenuBar from "../../roadmap/components/right-panel/content/MenuBar";
import { useSubmission } from "../hooks/useSubmission";
import { sanitizeSubmissionHtml } from "../utils/sanitizeSubmissionHtml";

interface TextSubmissionProps {
  assignmentId: string;
  allocationId?: string;
  logicalActivityId?: string;
  assignmentTitle: string;
  onSubmitSuccess?: () => void;
  onCancel: () => void;
  minLength?: number;
  isEditable?: boolean;
  deadlineLabel?: string;
}

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function TextSubmission({
  assignmentId,
  allocationId,
  logicalActivityId,
  assignmentTitle,
  onSubmitSuccess,
  onCancel,
  minLength = 1,
  isEditable = true,
  deadlineLabel,
}: TextSubmissionProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contentLength, setContentLength] = useState(0);
  const effectiveMinLength = Math.max(minLength, 1);

  const { submitText, isSubmitting, mySubmission, fetchMySubmission } = useSubmission({
    assignmentId,
    allocationId,
    logicalActivityId,
    onSuccess: () => { setIsSubmitted(true); onSubmitSuccess?.(); },
    onError: (err) => setError(err.message),
  });

  useEffect(() => { void fetchMySubmission(); }, [fetchMySubmission]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4, 5, 6] } }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false }),
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder: "Write your assignment submission here…" }),
    ],
    content: "",
    editable: isEditable,
    onCreate: ({ editor: e }) => setContentLength(e.getText().trim().length),
    onUpdate: ({ editor: e }) => {
      setContentLength(e.getText().trim().length);
      setError((curr) => (curr ? null : curr));
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(isEditable);
  }, [editor, isEditable]);

  useEffect(() => {
    if (!editor || !mySubmission?.content) return;
    if (!editor.isEmpty) return;
    editor.commands.setContent(mySubmission.content);
    setContentLength(editor.getText().trim().length);
  }, [editor, mySubmission]);

  const handleSubmit = async () => {
    if (!editor || !isEditable) return;
    const content = editor.getHTML().trim();
    const textLength = editor.getText().trim().length;
    setContentLength(textLength);
    if (textLength === 0) { setError("Please enter some content for your submission"); return; }
    if (textLength < effectiveMinLength) { setError(`Submission must be at least ${effectiveMinLength} characters`); return; }
    try {
      await submitText(content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit");
    }
  };

  const isReady = contentLength >= effectiveMinLength && !error;
  const readinessPercent = effectiveMinLength > 1
    ? Math.min(100, Math.round((contentLength / effectiveMinLength) * 100))
    : contentLength > 0 ? 100 : 0;

  return (
    <div className="bg-[#F8F8F7]">
      {/* Header */}
      <div className="border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F8F8F7] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-500">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
          Text submission
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink-950">Write your response</h2>
        <p className="mt-1 text-sm text-ink-500">{assignmentTitle}</p>
        {deadlineLabel && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Due {deadlineLabel}
          </div>
        )}
      </div>

      <div className="space-y-5 px-6 py-6 sm:px-8">
        {!isEditable && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200/60 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 6v4M7 3.5v.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/><circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.3"/></svg>
            The deadline has passed. You can review your submission but can no longer edit it.
          </div>
        )}

        <AnimatePresence>
          {isSubmitted && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/60 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.3"/><path d="M4.5 7l2 2 3.5-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Assignment submitted successfully.
            </motion.div>
          )}
        </AnimatePresence>

        {/* Existing submission card */}
        {mySubmission?.content && (
          <div className="rounded-3xl border border-emerald-200/60 bg-emerald-50/80 p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Latest submission</span>
                <h3 className="mt-1.5 text-lg font-bold text-emerald-900">Response already saved</h3>
                <p className="mt-0.5 text-sm text-emerald-700">Submitted {formatDate(mySubmission.submittedAt)}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {mySubmission.status}
              </span>
            </div>

            {(mySubmission.grade != null || mySubmission.feedback) && (
              <div className="mt-4 rounded-2xl border border-primary-100/60 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-700">
                      {mySubmission.grade != null ? "Teacher review" : "Teacher feedback"}
                    </p>
                    {mySubmission.grade != null && (
                      <div className="mt-2 flex items-end gap-1.5">
                        <span className="text-3xl font-bold text-primary-700">{mySubmission.grade}</span>
                        <span className="pb-1 text-sm text-ink-400">/ 100</span>
                      </div>
                    )}
                  </div>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700">Reviewed</span>
                </div>
                {mySubmission.feedback && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-700">{mySubmission.feedback}</p>
                )}
              </div>
            )}

            <div
              className="prose prose-sm mt-4 max-w-none rounded-2xl border border-emerald-100 bg-white p-4 text-ink-700"
              dangerouslySetInnerHTML={{ __html: sanitizeSubmissionHtml(mySubmission.content) }}
            />
          </div>
        )}

        {/* Editor + sidebar */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
          {/* Editor panel */}
          <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-[0_2px_16px_rgba(0,0,0,0.05)]">
            <div className="border-b border-black/[0.05] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8F8F7] text-primary-600">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 3.5h10M2 7h10M2 10.5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink-900">Rich text editor</h3>
                  <p className="text-xs text-ink-400">
                    {isEditable ? "Format your answer before sending." : "This submission is read-only."}
                  </p>
                </div>
              </div>
            </div>
            <div className="border-b border-black/[0.05] bg-[#F8F8F7] px-3 py-2">
              <MenuBar editor={editor} />
            </div>
            <div className="min-h-[320px] p-5">
              <EditorContent
                editor={editor}
                className="tiptap-content prose prose-sm max-w-none min-h-[280px] text-ink-700"
              />
            </div>
          </div>

          {/* Status sidebar */}
          <div className="space-y-3">
            {/* Readiness card */}
            <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_16px_rgba(0,0,0,0.04)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Readiness</p>
              <div className="mt-3">
                <div className="flex items-end justify-between">
                  <span
                    className={`text-sm font-bold ${
                      !isEditable ? "text-ink-600" : isReady ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {!isEditable ? "View only" : isReady ? "Ready" : "Keep writing"}
                  </span>
                  {effectiveMinLength > 1 && (
                    <span className="text-xs tabular-nums text-ink-400">{readinessPercent}%</span>
                  )}
                </div>
                {effectiveMinLength > 1 && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                    <motion.div
                      className={`h-1.5 rounded-full transition-colors duration-300 ${isReady ? "bg-emerald-500" : "bg-amber-400"}`}
                      animate={{ width: `${readinessPercent}%` }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Length card */}
            <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_16px_rgba(0,0,0,0.04)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Characters</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink-950">{contentLength}</p>
              <p className="mt-1 text-xs text-ink-400">
                {effectiveMinLength > 1 ? `Minimum ${effectiveMinLength}` : "Any non-empty answer"}
              </p>
            </div>

            {/* Tip card */}
            <div className="rounded-3xl border border-black/[0.06] bg-[#F8F8F7] p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Tip</p>
              <p className="mt-2 text-xs leading-relaxed text-ink-500">
                Use headings or bullet lists for long answers — it makes review much easier for your teacher.
              </p>
            </div>
          </div>
        </div>

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-red-200/60 bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {isEditable && isReady && !error && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.3"/><path d="M4.5 7l2 2 3.5-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Your submission is ready to send.
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-black/[0.1] bg-white px-5 py-2.5 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 disabled:opacity-50 active:scale-[0.98]"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M6.5 2L3.5 5L6.5 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Back
          </button>
          {isEditable && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || contentLength === 0}
              className="group/btn inline-flex items-center justify-between gap-3 rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Submitting…
                </>
              ) : (
                <>
                  {mySubmission?.content ? "Update submission" : "Submit assignment"}
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:scale-110">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M5 2L8 5L5 8M2 5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
