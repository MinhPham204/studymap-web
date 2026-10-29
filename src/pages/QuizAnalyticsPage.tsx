import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaChartBar,
  FaCheckCircle,
  FaTimesCircle,
  FaTrophy,
  FaUsers,
} from "react-icons/fa";
import { QuizService } from "../service/quiz.service";
import type { Quiz, QuizResult } from "../types/dto/quiz";

const QuizAnalyticsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quizId) return;
    setIsLoading(true);
    Promise.all([
      QuizService.getQuizById(quizId),
      QuizService.getTeacherResults(quizId),
    ])
      .then(([quizRes, resultsRes]) => {
        setQuiz(quizRes.result);
        setResults(resultsRes.result ?? []);
      })
      .catch(() => setError("Failed to load quiz analytics."))
      .finally(() => setIsLoading(false));
  }, [quizId]);

  const stats = useMemo(() => {
    if (!results.length) return null;

    const passCount = results.filter((r) => r.isPassed).length;
    const avgScore =
      results.reduce((sum, r) => sum + r.score, 0) / results.length;

    const buckets = Array(10).fill(0) as number[];
    for (const r of results) {
      const idx = Math.min(Math.floor(r.score / 10), 9);
      buckets[idx]++;
    }

    const questionMap = new Map<
      string,
      { text: string; wrong: number; total: number }
    >();
    for (const r of results) {
      for (const a of r.answers) {
        if (!questionMap.has(a.questionId)) {
          questionMap.set(a.questionId, {
            text: a.questionText ?? `Question ${a.questionId}`,
            wrong: 0,
            total: 0,
          });
        }
        const q = questionMap.get(a.questionId)!;
        q.total++;
        if (!a.isCorrect) q.wrong++;
      }
    }

    const worstQuestions = [...questionMap.entries()]
      .map(([id, q]) => ({
        id,
        ...q,
        errorRate: q.total > 0 ? q.wrong / q.total : 0,
      }))
      .sort((a, b) => b.errorRate - a.errorRate)
      .slice(0, 5);

    return {
      passCount,
      failCount: results.length - passCount,
      avgScore,
      buckets,
      worstQuestions,
    };
  }, [results]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const maxBucket = stats ? Math.max(...stats.buckets, 1) : 1;
  const passRate =
    results.length > 0
      ? Math.round(((stats?.passCount ?? 0) / results.length) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-ink-50 py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg hover:bg-ink-200 transition-colors"
          >
            <FaArrowLeft className="text-ink-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-ink-900">
              {quiz?.title ?? "Quiz Analytics"}
            </h1>
            <p className="text-sm text-ink-500">
              {quiz?.roadmapName && (
                <span className="mr-2 text-primary-600">{quiz.roadmapName}</span>
              )}
              {results.length} attempt{results.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-ink-200 shadow-sm">
            <FaChartBar className="text-4xl text-ink-300 mx-auto mb-4" />
            <p className="text-ink-700 font-semibold text-lg">No attempts yet</p>
            <p className="text-sm text-ink-400 mt-1">
              Results will appear here once students complete the quiz.
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl p-5 border border-ink-200 shadow-sm">
                <div className="flex items-center gap-2 text-ink-500 text-xs mb-1">
                  <FaUsers />
                  Total Attempts
                </div>
                <div className="text-3xl font-bold text-ink-900">
                  {results.length}
                </div>
              </div>
              <div className="bg-white rounded-xl p-5 border border-green-200 shadow-sm">
                <div className="flex items-center gap-2 text-green-600 text-xs mb-1">
                  <FaCheckCircle />
                  Passed
                </div>
                <div className="text-3xl font-bold text-green-700">
                  {stats?.passCount ?? 0}
                </div>
                <div className="text-xs text-ink-400 mt-1">
                  {passRate}% pass rate
                </div>
              </div>
              <div className="bg-white rounded-xl p-5 border border-red-200 shadow-sm">
                <div className="flex items-center gap-2 text-red-600 text-xs mb-1">
                  <FaTimesCircle />
                  Failed
                </div>
                <div className="text-3xl font-bold text-red-700">
                  {stats?.failCount ?? 0}
                </div>
              </div>
              <div className="bg-white rounded-xl p-5 border border-primary-200 shadow-sm">
                <div className="flex items-center gap-2 text-primary-600 text-xs mb-1">
                  <FaTrophy />
                  Avg Score
                </div>
                <div className="text-3xl font-bold text-primary-700">
                  {Math.round(stats?.avgScore ?? 0)}%
                </div>
                <div className="text-xs text-ink-400 mt-1">
                  Pass threshold: {quiz?.passingScore ?? 0}%
                </div>
              </div>
            </div>

            {/* Score Distribution */}
            <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
              <h2 className="text-base font-semibold text-ink-900 mb-4">
                Score Distribution
              </h2>
              <div className="flex items-end gap-1.5 h-36">
                {stats?.buckets.map((count, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    {count > 0 && (
                      <span className="text-[10px] text-ink-500 font-medium">
                        {count}
                      </span>
                    )}
                    <div
                      className={`w-full rounded-t transition-all ${
                        i >= 7
                          ? "bg-green-400"
                          : i >= 4
                            ? "bg-amber-400"
                            : "bg-red-400"
                      }`}
                      style={{
                        height: `${(count / maxBucket) * 100}%`,
                        minHeight: count > 0 ? "4px" : "0",
                      }}
                    />
                    <span className="text-[10px] text-ink-400">
                      {i * 10}%
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-ink-400 mt-2">
                Green = 70–100% · Yellow = 40–70% · Red = 0–40%
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Worst Questions */}
              {(stats?.worstQuestions.length ?? 0) > 0 && (
                <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
                  <h2 className="text-base font-semibold text-ink-900 mb-4">
                    Most Missed Questions
                  </h2>
                  <div className="space-y-4">
                    {stats?.worstQuestions.map((q, i) => (
                      <div key={q.id}>
                        <div className="flex justify-between text-sm mb-1.5">
                          <span className="text-ink-700 truncate flex-1 pr-2">
                            {i + 1}. {q.text}
                          </span>
                          <span className="text-red-600 font-semibold flex-shrink-0">
                            {Math.round(q.errorRate * 100)}%
                          </span>
                        </div>
                        <div className="h-1.5 bg-ink-100 rounded-full">
                          <div
                            className="h-full bg-red-400 rounded-full transition-all"
                            style={{ width: `${q.errorRate * 100}%` }}
                          />
                        </div>
                        <p className="text-xs text-ink-400 mt-0.5">
                          {q.wrong} of {q.total} students answered incorrectly
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Per-student table */}
              <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
                <h2 className="text-base font-semibold text-ink-900 mb-4">
                  Student Results
                </h2>
                <div className="overflow-y-auto max-h-72">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-ink-500 border-b border-ink-100">
                        <th className="pb-2 font-medium">Student</th>
                        <th className="pb-2 font-medium">Roadmap version</th>
                        <th className="pb-2 font-medium text-right">Score</th>
                        <th className="pb-2 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-50">
                      {results
                        .slice()
                        .sort((a, b) => b.score - a.score)
                        .map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 text-ink-700">
                              {r.studentName ?? r.studentId}
                            </td>
                            <td className="py-2 text-ink-600">
                              {r.roadmapVersionId
                                ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">Published · {r.roadmapVersionId.slice(-6)}</span>
                                : <span className="text-xs text-amber-700">Version unknown</span>}
                            </td>
                            <td className="py-2 text-right font-medium text-ink-900">
                              {Math.round(r.score)}%
                            </td>
                            <td className="py-2 text-right">
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  r.isPassed
                                    ? "bg-green-100 text-green-700"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {r.isPassed ? "Passed" : "Failed"}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default QuizAnalyticsPage;
