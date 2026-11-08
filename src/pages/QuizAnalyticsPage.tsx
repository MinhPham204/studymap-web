import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FaArrowLeft, FaChartBar, FaTrophy, FaUsers } from "react-icons/fa";
import { QuizService } from "../service/quiz.service";
import { getErrorMessage } from "../features/learning/utils/error-handler";
import type { QuizAnalytics, QuizAnalyticsScope } from "../types/dto/quiz";

const SELF_STUDY_VALUE = "";

const scopeLabel = (scope: QuizAnalyticsScope) => {
  const count = `${scope.submittedAttempts} submitted`;
  if (!scope.allocationId) return `Self-study (no class) · ${count}`;
  const cls = scope.classId ? `Class …${scope.classId.slice(-6)}` : "Class";
  return `${cls} · assignment …${scope.allocationId.slice(-6)} · ${count}`;
};

const percent = (rate: number | null) =>
  rate == null ? "No data" : `${Math.round(rate * 100)}%`;

const QuizAnalyticsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const allocationId = searchParams.get("allocationId") || undefined;

  const [analytics, setAnalytics] = useState<QuizAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quizId) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    QuizService.getAnalytics(quizId, allocationId)
      .then((res) => {
        if (!cancelled) setAnalytics(res.result ?? null);
      })
      .catch((err) => {
        if (!cancelled) {
          setAnalytics(null);
          setError(getErrorMessage(err) || "Failed to load quiz analytics.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [quizId, allocationId]);

  const buckets = useMemo(() => {
    const counts = Array(10).fill(0) as number[];
    for (const student of analytics?.students ?? []) {
      if (student.score == null) continue;
      counts[Math.min(Math.max(Math.floor(student.score / 10), 0), 9)]++;
    }
    return counts;
  }, [analytics]);

  const onScopeChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === SELF_STUDY_VALUE) next.delete("allocationId");
    else next.set("allocationId", value);
    setSearchParams(next);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div
          role="status"
          aria-label="Loading analytics"
          className="w-10 h-10 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin"
        />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <p role="alert" className="text-red-600 mb-4">
            {error ?? "Failed to load quiz analytics."}
          </p>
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

  const maxBucket = Math.max(...buckets, 1);
  const currentScopeValue = analytics.scope.allocationId ?? SELF_STUDY_VALUE;
  const scopes = analytics.availableScopes ?? [];
  const showScopePicker =
    scopes.length > 1 ||
    (scopes.length === 1 && (scopes[0].allocationId ?? SELF_STUDY_VALUE) !== currentScopeValue);

  return (
    <div className="min-h-screen bg-ink-50 py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="p-2 rounded-lg hover:bg-ink-200 transition-colors"
          >
            <FaArrowLeft className="text-ink-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-ink-900">
              {analytics.quizTitle || "Quiz Analytics"}
            </h1>
            <p className="text-sm text-ink-500">
              {analytics.scope.allocationId ? "Class assignment" : "Self-study attempts"} ·{" "}
              {analytics.submittedAttemptCount} submitted attempt
              {analytics.submittedAttemptCount !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Scope */}
        {showScopePicker && (
          <div className="bg-white rounded-xl p-4 border border-ink-200 shadow-sm">
            <label htmlFor="analytics-scope" className="block text-xs font-medium text-ink-500 mb-1">
              Scope
            </label>
            <select
              id="analytics-scope"
              value={currentScopeValue}
              onChange={(e) => onScopeChange(e.target.value)}
              className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-800"
            >
              {scopes.map((scope) => (
                <option key={scope.allocationId ?? SELF_STUDY_VALUE} value={scope.allocationId ?? SELF_STUDY_VALUE}>
                  {scopeLabel(scope)}
                </option>
              ))}
            </select>
          </div>
        )}

        {analytics.studentCount === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-ink-200 shadow-sm">
            <FaChartBar className="text-4xl text-ink-300 mx-auto mb-4" />
            <p className="text-ink-700 font-semibold text-lg">No submitted attempts in this scope</p>
            <p className="text-sm text-ink-400 mt-1">
              Results will appear here once students submit the quiz. Unsubmitted work is not counted as 0.
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl p-5 border border-ink-200 shadow-sm">
                <div className="flex items-center gap-2 text-ink-500 text-xs mb-1">
                  <FaUsers />
                  Students who submitted
                </div>
                <div className="text-3xl font-bold text-ink-900">{analytics.studentCount}</div>
              </div>
              <div className="bg-white rounded-xl p-5 border border-ink-200 shadow-sm">
                <div className="flex items-center gap-2 text-ink-500 text-xs mb-1">
                  <FaChartBar />
                  Submitted attempts
                </div>
                <div className="text-3xl font-bold text-ink-900">{analytics.submittedAttemptCount}</div>
              </div>
              <div className="bg-white rounded-xl p-5 border border-primary-200 shadow-sm">
                <div className="flex items-center gap-2 text-primary-600 text-xs mb-1">
                  <FaTrophy />
                  Average score
                </div>
                <div className="text-3xl font-bold text-primary-700">
                  {analytics.averageScore == null ? "–" : `${Math.round(analytics.averageScore)}%`}
                </div>
                <div className="text-xs text-ink-400 mt-1">
                  Across {analytics.studentCount} student{analytics.studentCount !== 1 ? "s" : ""}
                </div>
              </div>
            </div>

            <p className="text-xs text-ink-500">
              Each student&apos;s score is their latest submitted attempt. Question statistics count every
              submitted attempt, and a blank answer counts as wrong. Students who have not submitted are not
              counted as 0.
            </p>

            {/* Score Distribution */}
            <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
              <h2 className="text-base font-semibold text-ink-900 mb-4">Score Distribution</h2>
              <div className="flex items-end gap-1.5 h-36">
                {buckets.map((count, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    {count > 0 && <span className="text-[10px] text-ink-500 font-medium">{count}</span>}
                    <div
                      className="w-full rounded-t bg-primary-400 transition-all"
                      style={{
                        height: `${(count / maxBucket) * 100}%`,
                        minHeight: count > 0 ? "4px" : "0",
                      }}
                    />
                    <span className="text-[10px] text-ink-400">{i * 10}%</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-ink-400 mt-2">Number of students by latest score.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Most missed questions */}
              {analytics.questions.length > 0 && (
                <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
                  <h2 className="text-base font-semibold text-ink-900 mb-4">Most Missed Questions</h2>
                  <ol className="space-y-4">
                    {analytics.questions.slice(0, 10).map((q, i) => (
                      <li key={`${q.questionId}-${q.variant}`}>
                        <div className="flex justify-between text-sm mb-1.5">
                          <span className="text-ink-700 truncate flex-1 pr-2">
                            {i + 1}. {q.questionText ?? `Question ${q.questionId}`}
                            {q.variant > 1 && (
                              <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                                Version {q.variant}
                              </span>
                            )}
                          </span>
                          <span className="text-red-600 font-semibold flex-shrink-0">{percent(q.wrongRate)}</span>
                        </div>
                        <div className="h-1.5 bg-ink-100 rounded-full">
                          <div
                            className="h-full bg-red-400 rounded-full transition-all"
                            style={{ width: `${(q.wrongRate ?? 0) * 100}%` }}
                          />
                        </div>
                        <p className="text-xs text-ink-400 mt-0.5">
                          {q.wrong} of {q.attempts} attempt{q.attempts !== 1 ? "s" : ""} wrong or blank
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Per-student table */}
              <div className="bg-white rounded-xl p-6 border border-ink-200 shadow-sm">
                <h2 className="text-base font-semibold text-ink-900 mb-4">Student Results</h2>
                <div className="overflow-y-auto max-h-72">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-ink-500 border-b border-ink-100">
                        <th className="pb-2 font-medium">Student</th>
                        <th className="pb-2 font-medium text-right">Attempt</th>
                        <th className="pb-2 font-medium text-right">Latest score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-50">
                      {analytics.students.map((s) => (
                        <tr key={s.studentId}>
                          <td className="py-2 text-ink-700">{s.studentName ?? s.studentId}</td>
                          <td className="py-2 text-right text-ink-600">{s.attemptNumber ?? "–"}</td>
                          <td className="py-2 text-right font-medium text-ink-900">
                            {s.score == null ? "–" : `${Math.round(s.score)}%`}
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
