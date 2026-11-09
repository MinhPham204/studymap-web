import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { LoadingState } from "../../components/Spinner/Spinner";

export default function TeacherFlashcardsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setId = searchParams.get("setId");

  useEffect(() => {
    navigate(setId
      ? `/content-library/open/FLASHCARD/${encodeURIComponent(setId)}`
      : "/content-library?kind=FLASHCARD", { replace: true });
  }, [navigate, setId]);

  return <LoadingState fullScreen label="Opening flashcards…" description="Loading the selected set or the Flashcard library." />;
}
