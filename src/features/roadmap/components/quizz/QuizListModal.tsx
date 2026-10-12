import { IoCloseSharp } from "react-icons/io5";
import type { Quiz } from "../../../../types/dto/quiz";
import QuizzItemStudent from "../../../learning/components/quizz-item/QuizzItemStudent";
import { useNavigate } from "react-router-dom";
import { LoadingState } from "../../../../components/Spinner/Spinner";
import type { Node } from "@xyflow/react";

interface QuizListModalProps {
  isOpen: boolean;
  onClose: () => void;
  quizzes: Quiz[];
  nodes?: Node[];
  isLoading: boolean;
}

export default function QuizListModal({
  isOpen,
  onClose,
  quizzes,
  nodes = [],
  isLoading,
}: QuizListModalProps) {
  const navigate = useNavigate();
  const nodeLabelMap = new Map(
    nodes.map((node) => [node.id, String(node.data?.label ?? "Untitled node")]),
  );

  const roadmapQuizzes = quizzes.filter((quiz) => !quiz.nodeId);
  const nodeQuizGroups = Array.from(
    quizzes
      .filter((quiz) => quiz.nodeId)
      .reduce((groups, quiz) => {
        const key = quiz.nodeId as string;
        const current = groups.get(key) ?? [];
        current.push(quiz);
        groups.set(key, current);
        return groups;
      }, new Map<string, Quiz[]>()),
  ).map(([nodeId, items]) => ({
    nodeId,
    label: nodeLabelMap.get(nodeId) ?? "Untitled node",
    quizzes: items,
  }));

  const handleStartQuiz = (quiz: Quiz) => {
    navigate(`/quizzes/${quiz.id}/attempt`);
  };

  const handleViewResults = (_quizId: string) => {
    // not yet implemented
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 text-sm">Quizzes</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
              {quizzes.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <IoCloseSharp className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <LoadingState
              size="md"
              label="Loading quizzes..."
              description="Fetching available quizzes for this roadmap."
            />
          ) : quizzes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <h3 className="text-sm font-semibold text-slate-700 mt-2">No quizzes yet</h3>
              <p className="mt-1 text-xs text-slate-400">Check back later for new quizzes.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {roadmapQuizzes.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Roadmap quizzes
                    </h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {roadmapQuizzes.length}
                    </span>
                  </div>
                  {roadmapQuizzes.map((quiz) => (
                    <QuizzItemStudent
                      key={quiz.id}
                      quiz={quiz}
                      onStartQuiz={handleStartQuiz}
                      onViewResults={handleViewResults}
                    />
                  ))}
                </section>
              )}

              {nodeQuizGroups.map((group) => (
                <section key={group.nodeId} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {group.label}
                    </h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {group.quizzes.length}
                    </span>
                  </div>
                  {group.quizzes.map((quiz) => (
                    <QuizzItemStudent
                      key={quiz.id}
                      quiz={quiz}
                      onStartQuiz={handleStartQuiz}
                      onViewResults={handleViewResults}
                    />
                  ))}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
