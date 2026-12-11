import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaChartBar,
  FaCheckCircle,
  FaExternalLinkAlt,
  FaSpinner,
} from "react-icons/fa";
import { QuizService } from "../../../service/quiz.service";
import type { Quiz, QuizResult } from "../../../types/dto/quiz";

interface QuizSummary {
  quiz: Quiz;
  results: QuizResult[];
  isLoading: boolean;
  error: boolean;
}

interface GradeBookProps {
  quizzes: Quiz[];
}

export default function GradeBook({ quizzes }: GradeBookProps) {
  const navigate = useNavigate();
  const [summaries, setSummaries] = useState<Map<string, QuizSummary>>(
    new Map(),
  );

  useEffect(() => {
    if (!quizzes.length) return;

    let cancelled = false;

    const initial = new Map<string, QuizSummary>();
    for (const q of quizzes) {
      initial.set(q.id, { quiz: q, results: [], isLoading: true, error: false });
    }
    setSummaries(new Map(initial));

    const BATCH_SIZE = 5;

    const fetchOne = (q: Quiz) =>
      QuizService.getTeacherResults(q.id)
        .then((res) => {
          if (cancelled) return;
          setSummaries((prev) => {
            const next = new Map(prev);
            next.set(q.id, {
              quiz: q,
              results: res.result ?? [],
              isLoading: false,
              error: false,
            });
            return next;
          });
        })
        .catch(() => {
          if (cancelled) return;
          setSummaries((prev) => {
            const next = new Map(prev);
            next.set(q.id, {
              quiz: q,
              results: [],
              isLoading: false,
              error: true,
            });
            return next;
          });
        });

    const runBatches = async () => {
      for (let i = 0; i < quizzes.length; i += BATCH_SIZE) {
        if (cancelled) break;
        await Promise.all(quizzes.slice(i, i + BATCH_SIZE).map(fetchOne));
      }
    };

    void runBatches();

    return () => {
      cancelled = true;
    };
  }, [quizzes]);

  const groupedByRoadmap = useMemo(() => {
    const map = new Map<string, { roadmapName: string; summaries: QuizSummary[] }>();
    for (const s of summaries.values()) {
      const roadmapId = s.quiz.roadmapId ?? "unassigned";
      if (!map.has(roadmapId)) {
        map.set(roadmapId, {
          roadmapName: s.quiz.roadmapName ?? roadmapId,
          summaries: [],
        });
      }
      map.get(roadmapId)!.summaries.push(s);
    }
    return map;
  }, [summaries]);

  if (!quizzes.length) {
    return (
      <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-6 py-14 text-center mt-8">
        <FaChartBar className="text-4xl text-ink-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-ink-900">No quizzes yet</h3>
        <p className="mt-2 text-sm text-ink-500">
          Create your first quiz to start tracking student progress.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-8">
      {[...groupedByRoadmap.entries()].map(([roadmapId, group]) => (
        <div key={roadmapId}>
          <h2 className="text-2xl font-bold text-ink-900 mb-1">
            {group.roadmapName}
          </h2>
          <div className="h-[1px] bg-ink-300 w-full mb-4" />
          <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ink-50 text-left text-ink-500 border-b border-ink-200">
                  <th className="px-5 py-3 font-medium">Quiz</th>
                  <th className="px-5 py-3 font-medium text-right">Attempts</th>
                  <th className="px-5 py-3 font-medium text-right">Pass Rate</th>
                  <th className="px-5 py-3 font-medium text-right">Avg Score</th>
                  <th className="px-5 py-3 font-medium text-right">
                    Pass Threshold
                  </th>
                  <th className="px-5 py-3 font-medium text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {group.summaries.map((s) => {
                  const total = s.results.length;
                  const passed = s.results.filter((r) => r.isPassed).length;
                  const passRate =
                    total > 0 ? Math.round((passed / total) * 100) : null;
                  const avgScore =
                    total > 0
                      ? Math.round(
                          s.results.reduce((sum, r) => sum + r.score, 0) / total,
                        )
                      : null;

                  return (
                    <tr key={s.quiz.id} className="hover:bg-ink-50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-medium text-ink-900">
                          {s.quiz.title}
                        </div>
                        <div className="text-xs text-ink-400 mt-0.5">
                          {s.quiz.questionCount} questions
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {s.isLoading ? (
                          <FaSpinner className="animate-spin text-ink-400 ml-auto" />
                        ) : s.error ? (
                          <span className="text-red-400">—</span>
                        ) : (
                          <span className="font-semibold text-ink-900">
                            {total}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {s.isLoading ? (
                          <FaSpinner className="animate-spin text-ink-400 ml-auto" />
                        ) : passRate === null ? (
                          <span className="text-ink-400">—</span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              passRate >= 70
                                ? "text-green-600"
                                : passRate >= 50
                                  ? "text-amber-600"
                                  : "text-red-600"
                            }`}
                          >
                            {passRate >= 70 && (
                              <FaCheckCircle className="text-xs" />
                            )}
                            {passRate}%
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {s.isLoading ? (
                          <FaSpinner className="animate-spin text-ink-400 ml-auto" />
                        ) : avgScore === null ? (
                          <span className="text-ink-400">—</span>
                        ) : (
                          <span className="font-semibold text-ink-900">
                            {avgScore}%
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className="text-ink-500">
                          {s.quiz.passingScore}%
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() =>
                            navigate(`/quizzes/${s.quiz.id}/analytics`)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-100 transition-colors"
                        >
                          <FaExternalLinkAlt className="text-[10px]" />
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
