import { lazy, Suspense } from "react";
import type { KnowledgeCheckItem } from "./knowledge-check-draft";
import { fromQuizQuestion, toQuizQuestion } from "./knowledge-check-question-mapper";

// Keep the legacy storage/image module out of the standalone draft panel until an editor is needed.
const QuestionEditor = lazy(() => import("../components/QuestionEditor"));

export default function KnowledgeCheckChoiceEditor({ item, draftId, onChange }: {
  item: KnowledgeCheckItem; draftId: string; onChange: (item: KnowledgeCheckItem) => void;
}) {
  return <Suspense fallback={<p role="status">Loading question editor…</p>}>
    <QuestionEditor mode="text" question={toQuizQuestion(item, draftId)} onUpdate={(question) => onChange(fromQuizQuestion(item, question))} />
  </Suspense>;
}
