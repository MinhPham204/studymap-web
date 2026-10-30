type Props = {
  completed: boolean;
  busy?: boolean;
  onQuiz: () => void;
  onComplete: () => void;
};

export default function NodeLearningActions({ completed, busy, onQuiz, onComplete }: Props) {
  return <div className="flex flex-wrap gap-2">
    <button type="button" onClick={onQuiz} disabled={busy}
      className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 disabled:opacity-50">
      Làm quiz
    </button>
    <button type="button" onClick={onComplete} disabled={busy} aria-pressed={completed}
      title={completed ? "Bấm để bỏ đánh dấu hoàn thành" : "Tự đánh dấu node đã hoàn thành"}
      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50">
      {busy ? "Đang lưu…" : completed ? "✓ Đã hoàn thành" : "Đánh dấu đã hoàn thành"}
    </button>
  </div>;
}
