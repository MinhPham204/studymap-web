import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CreateQuizModal } from "../../features/roadmap/components/quizz/CreateQuizModal";
import { ContentLibraryService, type LibraryPreview } from "../../service/content-library.service";
import type { QuizFormData } from "../../types/dto/quiz";

export default function QuizCopyStartPage() {
  const { assetId = "" } = useParams();
  const navigate = useNavigate();
  const [source, setSource] = useState<LibraryPreview | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    void ContentLibraryService.preview("QUIZ", assetId).then((response) => {
      if (active && response.result) setSource(response.result);
      else if (active) setError("Quiz không tồn tại hoặc bạn không có quyền copy.");
    }).catch(() => { if (active) setError("Không tải được Quiz để copy."); });
    return () => { active = false; };
  }, [assetId]);

  const continueToEditor = async (data: QuizFormData) => {
    if (!source) return;
    setCreating(true);
    const pendingQuizCreation = {
      context: "LIBRARY" as const,
      requestId: crypto.randomUUID(),
      quiz: data,
    };
    navigate(`/quizzes/new?returnTo=${encodeURIComponent("/content-library")}`, {
      state: { pendingQuizCreation, copyQuizQuestions: source.questions ?? [], copySourceId: source.id },
    });
    setCreating(false);
  };

  if (error) return <main className="mx-auto max-w-xl p-8"><section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900"><p>{error}</p><button className="mt-4 underline" onClick={() => navigate("/content-library")}>Quay lại thư viện</button></section></main>;
  if (!source) return <main className="p-8" role="status">Đang tải Quiz…</main>;

  return <CreateQuizModal isOpen onClose={() => navigate("/content-library")} onCreate={continueToEditor} isCreating={creating} contextLabel="Content Library" initialData={{ title: `${source.title} (Copy)`, description: source.description ?? "", durationMinutes: source.durationMinutes ?? undefined, maxAttempts: source.maxAttempts ?? undefined }} />;
}
