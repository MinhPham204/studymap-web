import { useState, type FormEvent } from "react";
import type { RoadmapResponse } from "../../../types/dto/roadmap.dto";
import CreationDialog from "../knowledge-check/CreationDialog";

export type RoadmapActivityDraftStart = {
  title: string;
  description: string;
  roadmapId: string;
  assignmentType: "TEXT_SUBMISSION" | "FILE_UPLOAD";
};

export default function LearningActivityStartDialog({
  type, roadmaps = [], initialRoadmapId = "", roadmapLabel, roadmapOptional = false, hideRoadmap = false, dialogClassName, onClose, onContinue,
}: {
  type: "ASSIGNMENT" | "FLASHCARD";
  roadmaps?: RoadmapResponse[];
  initialRoadmapId?: string;
  roadmapLabel?: string;
  roadmapOptional?: boolean;
  hideRoadmap?: boolean;
  dialogClassName?: string;
  onClose: () => void;
  onContinue: (data: RoadmapActivityDraftStart) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [roadmapId, setRoadmapId] = useState(initialRoadmapId);
  const [assignmentType, setAssignmentType] = useState<"TEXT_SUBMISSION" | "FILE_UPLOAD">("TEXT_SUBMISSION");
  const isAssignment = type === "ASSIGNMENT";
  const hasDraft = Boolean(title.trim() || description.trim());
  const closeSafely = () => {
    if (hasDraft && !window.confirm("Discard the details you entered? Nothing has been saved yet.")) return;
    onClose();
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || (!hideRoadmap && !roadmapOptional && !roadmapLabel && !roadmapId)) return;
    onContinue({ title: title.trim(), description: description.trim(), roadmapId, assignmentType });
  };

  return <CreationDialog title={`Create ${isAssignment ? "Assignment" : "Flashcard set"}`} onClose={closeSafely} className={dialogClassName}>
    <form onSubmit={handleSubmit} className="space-y-4 p-5">
      <header><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-700">Roadmap activity</p><h2 className="mt-1 text-xl font-bold text-[var(--foreground)]">Create {isAssignment ? "Assignment" : "Flashcard set"}</h2><p className="mt-1 text-sm leading-6 text-[var(--foreground-muted)]">Continue to the editor. Nothing is saved until you save the completed activity.</p></header>
      <label className="block text-sm font-semibold text-[var(--foreground)]">Title<input autoFocus required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-[var(--foreground)] outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100" /></label>
      <label className="block text-sm font-semibold text-[var(--foreground)]">Description<textarea rows={3} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-[var(--foreground)] outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100" /></label>
      {!hideRoadmap && (roadmapLabel ? <p className="rounded-xl border border-primary-200 bg-primary-50 px-3 py-2.5 text-sm text-primary-900"><span className="font-semibold">Roadmap:</span> {roadmapLabel}</p> : <label className="block text-sm font-semibold text-[var(--foreground)]">Roadmap{roadmapOptional && <span className="ml-1 font-normal text-[var(--foreground-muted)]">(optional)</span>}<select required={!roadmapOptional} value={roadmapId} onChange={(event) => setRoadmapId(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-[var(--foreground)] outline-none transition hover:border-primary-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"><option value="">{roadmapOptional ? "Save to library only" : "Choose a roadmap"}</option>{roadmaps.map((roadmap) => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}</select></label>)}
      {isAssignment && <label className="block text-sm font-semibold text-[var(--foreground)]">Submission format<select value={assignmentType} onChange={(event) => setAssignmentType(event.target.value as typeof assignmentType)} className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-[var(--foreground)]"><option value="TEXT_SUBMISSION">Text response</option><option value="FILE_UPLOAD">File upload</option></select></label>}
      <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4"><button type="button" onClick={closeSafely} className="rounded-xl border border-[var(--border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">Cancel</button><button type="submit" disabled={!title.trim() || (!hideRoadmap && !roadmapOptional && !roadmapLabel && !roadmapId)} className="rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50">Continue to editor</button></footer>
    </form>
  </CreationDialog>;
}
