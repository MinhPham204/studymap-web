import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { NodeResponse, EdgeResponse } from "../../types/dto/roadmap.dto";

export type Content = { kind: "QUIZ" | "FLASHCARD" | "ASSIGNMENT"; contentId: string; nodeId: string | null; title: string };
export type Version = { versionId: string; roadmapId: string; name: string; publishedAt: string; contents: Content[] };
export type Source = { roadmapId: string; name: string; contents: Content[] };
export type Schedule = { startsAt: string; deadline: string | null; nodeDeadlines: Record<string, string> };
export type Allocation = {
  allocationId: string; classId: string; roadmapId: string; versionId: string; groupId: string | null;
  name: string; contents: Content[]; completionRequirements: string; schedule: Schedule; revision: number;
  started: boolean; overdue: boolean;
  nodes: { nodeId: string; label: string; content: string; nodeType?: string; style?: NodeResponse["style"]; resources?: { title?: string; url?: string }[] }[];
  edges?: EdgeResponse[];
};
export type AssignedRoadmap = Pick<Allocation, "classId" | "allocationId" | "roadmapId" | "versionId" | "name" | "schedule" | "started"> & { className: string };
export type AllocationInput = {
  roadmapId: string; versionId: string; groupId: string | null; contentKeys: string[];
  completionRequirements: string; schedule: Schedule;
};
export type QuizQuestion = { id: string; questionText: string; questionType: string; requiredBeforeSubmit?: boolean; options: { id: string; optionText: string }[] };
export type QuizAttempt = { attemptId: string; attemptStatus: string; questions: QuizQuestion[]; timeRemaining?: number };
export type QuizResult = { id: string; studentName?: string; score?: number; submittedAt?: string; late?: boolean; effectiveDeadline?: string };
export type Submission = { id: string; studentName: string; textContent: string; status: string; grade?: number; feedback?: string; late?: boolean; submittedAt: string; files?: { fileId: string; name?: string; originalName?: string }[] };
const base = "/roadmap/api";
const id = encodeURIComponent;
async function result<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (r.code !== 1000 || r.result === undefined) throw new Error(r.message || "Không thể hoàn tất yêu cầu.");
  return r.result;
}
const path = (c: string) => `${base}/classes/${id(c)}/legacy-allocations`;
const learning = (a: Allocation) => `${path(a.classId)}/${id(a.allocationId)}/learning/${id(a.versionId)}`;
export const contentKey = (c: Content) => `${c.kind}:${c.contentId}`;
export const allocationService = {
  assigned: () => result<AssignedRoadmap[]>(axiosInstance.get(`${base}/assigned-roadmaps`)),
  detail: (classId: string, allocationId: string) => result<Allocation>(axiosInstance.get(`${path(classId)}/${id(allocationId)}`)),
  sources: () => result<Source[]>(axiosInstance.get(`${base}/publications/sources`)),
  versions: (r: string) => result<Version[]>(axiosInstance.get(`${base}/publications/${id(r)}/versions`)),
  publish: (r: string, contents: Content[]) => result<Version>(axiosInstance.post(`${base}/publications/${id(r)}/versions`, {
    approveContent: true, quizIds: contents.filter(c => c.kind === "QUIZ").map(c => c.contentId),
    flashcardIds: contents.filter(c => c.kind === "FLASHCARD").map(c => c.contentId),
    assignmentIds: contents.filter(c => c.kind === "ASSIGNMENT").map(c => c.contentId),
  })),
  list: (c: string) => result<Allocation[]>(axiosInstance.get(path(c))),
  create: (c: string, input: AllocationInput) => result<Allocation>(axiosInstance.post(path(c), input)),
  schedule: (a: Allocation, schedule: Schedule) => result<Allocation>(axiosInstance.put(`${path(a.classId)}/${id(a.allocationId)}/schedule`, { schedule, revision: a.revision })),
  switchVersion: (a: Allocation, v: Version, keys: string[]) => result<Allocation>(axiosInstance.put(`${path(a.classId)}/${id(a.allocationId)}/version`, { versionId: v.versionId, contentKeys: keys, revision: a.revision })),
  retry: (a: Allocation) => axiosInstance.post(`${path(a.classId)}/${id(a.allocationId)}/notifications/retry`),
  startQuiz: (a: Allocation, c: Content) => result<QuizAttempt>(axiosInstance.post(`${learning(a)}/quizzes/${id(c.contentId)}/start`)),
  quizResults: (a: Allocation, c: Content) => result<QuizResult[]>(axiosInstance.get(`${learning(a)}/quizzes/${id(c.contentId)}/attempts`)),
  classQuizResults: (a: Allocation, c: Content) => result<QuizResult[]>(axiosInstance.get(`${learning(a)}/quizzes/${id(c.contentId)}/class-attempts`)),
  submitQuiz: (a: Allocation, c: Content, attempt: string, answers: { questionId: string; selectedOptionId?: string; textAnswer?: string }[]) =>
    result<QuizResult>(axiosInstance.post(`${learning(a)}/quizzes/${id(c.contentId)}/attempts/${id(attempt)}/submit`, { answers })),
  assignment: (a: Allocation, c: Content) => result<{ title: string; description: string; type: string; fileUrl?: string }>(axiosInstance.get(`${learning(a)}/assignments/${id(c.contentId)}`)),
  submitAssignment: (a: Allocation, c: Content, textContent: string, fileIds: string[]) => result<Submission>(axiosInstance.post(`${learning(a)}/assignments/${id(c.contentId)}/submit`, { textContent, fileIds })),
  submission: (a: Allocation, c: Content) => result<Submission>(axiosInstance.get(`${learning(a)}/assignments/${id(c.contentId)}/submission`)),
  submissions: (a: Allocation, c: Content) => result<Submission[]>(axiosInstance.get(`${learning(a)}/assignments/${id(c.contentId)}/submissions`)),
  grade: (a: Allocation, c: Content, submissionId: string, grade: number, feedback: string) => result<Submission>(axiosInstance.put(`${learning(a)}/assignments/${id(c.contentId)}/submissions/${id(submissionId)}/grade`, { grade, feedback })),
};
