import { useEffect, useState, type FormEvent } from "react";
import DOMPurify from "dompurify";
import {
  Award,
  Clock,
  Download,
  Eye,
  FileCode,
  FileText,
  HelpCircle,
  Layers,
  Play,
  RotateCcw,
  Send,
  Upload,
} from "lucide-react";
import { allocationService, type Allocation, type Content, type QuizAttempt, type QuizResult, type Submission } from "./allocation.service";
import { classError } from "./class.service";
import { storageService } from "../../service/storage.service";
import { studyContext, studyService } from "./study.service";
import useStudyHeartbeat from "./useStudyHeartbeat";
import { useAssignedRoadmap } from "../roadmap/assigned-roadmap";

function LearningContent({ allocation: a, content: c, owner }: { allocation: Allocation; content: Content; owner: boolean }) {
  const assigned = useAssignedRoadmap();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quiz, setQuiz] = useState<QuizAttempt | null>(null);
  const [results, setResults] = useState<QuizResult[] | null>(null);


  const [assignment, setAssignment] = useState<{ title: string; description: string; type: string; fileUrl?: string } | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  useStudyHeartbeat(a, `${c.kind}:${c.contentId}`, !owner && (!!quiz || !!assignment));

  useEffect(() => {
    if (!quiz || quiz.attemptStatus !== "IN_PROGRESS" || !quiz.timeRemaining) return;
    const expiresAt = Date.now() + quiz.timeRemaining * 1000;
    setTimeRemaining(quiz.timeRemaining);
    const timer = window.setInterval(() => setTimeRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [quiz]);

  async function run(work: () => Promise<void>) {
    if (busy) return; setBusy(true); setError("");
    try { await work(); await assigned?.refresh(); } catch (e) { setError(classError(e)); } finally { setBusy(false); }
  }

  function submitQuiz(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!quiz) return;
    const data = new FormData(e.currentTarget);
    const answers = quiz.questions.map(q => q.questionType === "SHORT_ANSWER"
      ? { questionId: q.id, textAnswer: String(data.get(q.id) ?? "") }
      : { questionId: q.id, selectedOptionId: String(data.get(q.id) ?? "") });
    void run(async () => {
      await allocationService.submitQuiz(a, c, quiz.attemptId, answers);
      setQuiz(null); setTimeRemaining(null); setResults(await allocationService.quizResults(a, c));
    });
  }

  const deadline = (c.nodeId && a.schedule.nodeDeadlines[c.nodeId]) || a.schedule.deadline;

  // Icon và style theo loại hoạt động
  const kindMeta = {
    QUIZ: {
      label: "Quiz",
      badge: "border-purple-200/80 bg-purple-50 text-purple-700",
      iconBg: "border-purple-200 bg-purple-50 text-purple-600",
      Icon: HelpCircle,
    },
    FLASHCARD: {
      label: "Flashcard",
      badge: "border-amber-200/80 bg-amber-50 text-amber-700",
      iconBg: "border-amber-200 bg-amber-50 text-amber-600",
      Icon: Layers,
    },
    ASSIGNMENT: {
      label: "Assignment",
      badge: "border-blue-200/80 bg-blue-50 text-blue-700",
      iconBg: "border-blue-200 bg-blue-50 text-blue-600",
      Icon: FileCode,
    },
  }[c.kind] || {
    label: c.kind,
    badge: "border-slate-200 bg-slate-50 text-slate-700",
    iconBg: "border-slate-200 bg-slate-50 text-slate-600",
    Icon: FileText,
  };

  const ContentIcon = kindMeta.Icon;

  return <section
    data-study-activity={studyContext(a, `${c.kind}:${c.contentId}`)}
    className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:border-slate-300"
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-xs ${kindMeta.iconBg}`}>
          <ContentIcon className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-base font-bold text-slate-900">{c.title}</h4>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>Hạn hiệu lực: <strong className="font-medium text-slate-700">{deadline ? new Date(deadline).toLocaleString() : "Không có"}</strong></span>
          </div>
        </div>
      </div>
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${kindMeta.badge}`}>
        {c.kind}
      </span>
    </div>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}

    {/* Giáo viên xem quiz */}
    {owner && c.kind === "QUIZ" && (
      <div className="space-y-3 pt-1">
        <button
          disabled={busy}
          onClick={() => void run(async () => setResults(await allocationService.classQuizResults(a, c)))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
        >
          <Eye className="h-3.5 w-3.5 text-slate-400" />
          <span>Xem bài quiz của lớp</span>
        </button>
        {results && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs">
            {results.map(r => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-slate-800">{r.studentName}</span>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-700 border border-slate-200 shadow-2xs">
                  {r.submittedAt ? `Điểm ${r.score ?? "Chờ chấm"}${r.late ? " · Nộp muộn" : ""}` : "Đang làm"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )}

    {/* Học sinh làm Quiz */}
    {!owner && a.started && c.kind === "QUIZ" && (
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            disabled={busy}
            onClick={() => void run(async () => { setQuiz(await allocationService.startQuiz(a, c)); })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Bắt đầu / tiếp tục quiz</span>
          </button>
          <button
            disabled={busy}
            onClick={() => void run(async () => setResults(await allocationService.quizResults(a, c)))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            <Award className="h-3.5 w-3.5 text-slate-400" />
            <span>Xem kết quả quiz</span>
          </button>
        </div>

        {results && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs">
            {results.map(r => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span className="text-slate-600">Lượt {r.id.slice(0, 8)}:</span>
                <span className="font-semibold text-slate-800">
                  {r.submittedAt ? `Điểm ${r.score ?? "Chờ chấm"}${r.late ? " · Nộp muộn" : ""}` : "Đang làm"}
                </span>
              </li>
            ))}
          </ul>
        )}

        {quiz && (
          <form onSubmit={submitQuiz} className="space-y-4 rounded-xl border border-purple-200 bg-purple-50/30 p-5 shadow-xs">
            {timeRemaining !== null && (
              <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 border border-amber-200/80">
                <Clock className="h-4 w-4 text-amber-600" />
                <p role="timer">Còn {timeRemaining} giây</p>
              </div>
            )}
            {quiz.questions.map((q, idx) => (
              <fieldset key={q.id} disabled={busy} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <legend className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Câu {idx + 1}: {q.questionText}{q.requiredBeforeSubmit ? " (Bắt buộc trả lời)" : ""}
                </legend>
                {q.questionType === "SHORT_ANSWER" ? (
                  <textarea
                    required={q.requiredBeforeSubmit}
                    aria-label={q.questionText}
                    name={q.id}
                    rows={2}
                    placeholder="Nhập câu trả lời của bạn..."
                    className="w-full rounded-lg border border-slate-300 p-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                ) : (
                  <div className="space-y-2">
                    {q.options.map(o => (
                      <label key={o.id} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-sm text-slate-800 hover:bg-slate-100/80 cursor-pointer transition-colors">
                        <input required={q.requiredBeforeSubmit} type="radio" name={q.id} value={o.id} className="h-4 w-4 text-blue-600 focus:ring-blue-500" />
                        <span>{o.optionText}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            ))}
            <button
              disabled={busy || timeRemaining === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Nộp quiz</span>
            </button>
          </form>
        )}
      </div>
    )}

    {/* Assignment */}
    {a.started && c.kind === "ASSIGNMENT" && (
      <div className="space-y-3 pt-1">
        <button
          disabled={busy}
          onClick={() => void run(async () => {
            setAssignment(await allocationService.assignment(a, c));
            if (owner) setSubmissions(await allocationService.submissions(a, c));
          })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
        >
          <FileCode className="h-3.5 w-3.5" />
          <span>{owner ? "Xem / chấm bài nộp" : "Mở assignment"}</span>
        </button>

        {assignment && (
          <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/30 p-5 shadow-xs">
            <div className="prose max-w-none text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(assignment.description ?? "") }} />
            {assignment.fileUrl && /^https?:\/\//i.test(assignment.fileUrl) && (
              <div className="pt-1">
                <a
                  href={assignment.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs hover:bg-blue-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tài liệu bài tập</span>
                </a>
              </div>
            )}

            {!owner && (
              <form className="space-y-3 pt-2" onSubmit={e => {
                e.preventDefault(); void run(async () => {
                  const fileIds: string[] = [];
                  for (const file of files) {
                    const uploaded = await storageService.upload(file);
                    if (uploaded.code !== 1000 || !uploaded.result?.fileId) throw new Error(uploaded.message || "Không thể tải tệp bài nộp.");
                    fileIds.push(uploaded.result.fileId);
                  }
                  setSubmission(await allocationService.submitAssignment(a, c, text, fileIds));
                  setFiles([]);
                });
              }}>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Nội dung bài nộp
                  <textarea
                    aria-label="Nội dung bài nộp"
                    disabled={busy}
                    value={text}
                    onChange={e => setText(e.target.value)}
                    rows={3}
                    placeholder="Nhập nội dung trình bày bài tập..."
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Tệp bài nộp
                  <input
                    disabled={busy}
                    type="file"
                    multiple
                    onChange={e => setFiles(Array.from(e.target.files ?? []))}
                    className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    disabled={busy || (!text.trim() && !files.length)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Nộp assignment</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(async () => setSubmission(await allocationService.submission(a, c)))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 active:scale-[0.98] transition-all"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                    <span>Tải bài đã nộp</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {submission && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 shadow-2xs">
            <p>Bài nộp: <strong className="font-semibold">{submission.status}</strong> · {submission.late ? "Nộp muộn" : "Đúng hạn"} · Điểm: <strong className="font-semibold">{submission.grade ?? "Chờ chấm"}</strong> {submission.feedback}</p>
          </div>
        )}

        {submission?.files?.map(file => (
          <button
            key={file.fileId}
            disabled={busy}
            onClick={() => void run(() => storageService.downloadFile(file.fileId, file.originalName || file.name || "Bài nộp"))}
            className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <Download className="h-3 w-3" />
            <span>Tải {file.originalName || file.name || "tệp bài nộp"}</span>
          </button>
        ))}

        {owner && submissions.map(s => (
          <form
            key={s.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            onSubmit={e => {
              e.preventDefault(); const data = new FormData(e.currentTarget);
              void run(async () => {
                const saved = await allocationService.grade(a, c, s.id, Number(data.get("grade")), String(data.get("feedback")));
                setSubmissions(current => current.map(x => x.id === saved.id ? saved : x));
              });
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">{s.studentName}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{s.late ? "Nộp muộn" : "Đúng hạn"}</span>
            </div>
            <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">{s.textContent}</p>
            {s.files?.map(file => (
              <button
                type="button"
                key={file.fileId}
                disabled={busy}
                onClick={() => void run(() => storageService.downloadFile(file.fileId, file.originalName || file.name || "Bài nộp"))}
                className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                <Download className="h-3 w-3" />
                <span>Tải {file.originalName || file.name || "tệp bài nộp"}</span>
              </button>
            ))}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <label className="block text-xs font-medium text-slate-700">
                Điểm
                <input
                  name="grade"
                  type="number"
                  required
                  disabled={busy}
                  defaultValue={s.grade}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Nhận xét
                <textarea
                  name="feedback"
                  disabled={busy}
                  defaultValue={s.feedback}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button disabled={busy} className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
                Lưu điểm
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(async () => {
                  await studyService.reject(a, c.contentId, s.id, "Cần làm lại");
                  setSubmissions(await allocationService.submissions(a, c));
                })}
                className="rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-50"
              >
                Từ chối, yêu cầu làm lại
              </button>
            </div>
          </form>
        ))}
      </div>
    )}
  </section>;
}

export default function AllocationLearning({ allocation, owner }: { allocation: Allocation; owner: boolean }) {
  const contents = allocation.contents.filter(c => c.kind !== "FLASHCARD");
  if (!contents.length) return null;
  return <div className="space-y-3 pt-2">
    <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
      <FileCode className="h-4 w-4 text-blue-600" />
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Hoạt động học tập & Đánh giá ({contents.length})
      </h4>
    </div>
    <div className="space-y-3">
      {contents.map(c => (
        <LearningContent key={`${c.kind}:${c.contentId}`} allocation={allocation} content={c} owner={owner} />
      ))}
    </div>
  </div>;
}

