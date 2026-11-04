import { QuizService } from "../../../service/quiz.service";
import type { Quiz } from "../../../types/dto/quiz";
/** Teacher and student lists have different authorization contracts. Never disguise failures as an empty list. */
export async function loadNodeQuizzes(roadmapId: string, nodeId: string, teacher: boolean): Promise<Quiz[]> {
  if (!teacher) {
    const response = await QuizService.getQuizzesByNodeId(nodeId);
    if (response.code !== 1000 || !Array.isArray(response.result)) throw new Error("Quiz list unavailable");
    return response.result;
  }
  const records = new Map<string, Quiz>();
  let page = 0; let totalPages = 1;
  do {
    const response = await QuizService.getQuizzes({roadmapId, nodeId, page, size: 50});
    if (response.code !== 1000 || !response.result || !Array.isArray(response.result.data)) throw new Error("Quiz list unavailable");
    response.result.data.forEach(quiz => records.set(quiz.id, quiz));
    totalPages = response.result.totalPages;
    page++;
  } while (page < totalPages);
  return [...records.values()];
}
