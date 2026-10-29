import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { Progress } from "./study.service";
export type StudentReport = { studentId: string; displayName: string; joinedAt: string; totalNodes: number; completedNodes: number; progressPercent: number; averageQuizScore: number | null; activeMillis: number; lastActiveAt: string | null; inactive: boolean; allocations: (Progress & { allocationId: string; versionId: string })[] };
export type AssessmentStatistic = { allocationId: string; versionId: string; activityKey: string; title: string; kind: string; submittedStudents: number; scoredStudents: number; pendingStudents: number; averageScore: number | null };
export type ClassReport = { classId: string; className: string; scope: "CLASS" | "SELF"; window: string; generatedAt: string; rosterSize: number; progressDenominator: number; quizContributors: number; averageProgress: number; averageQuizScore: number | null; sources: { allocationId: string; roadmapId: string; versionId: string; groupId: string | null }[]; students: StudentReport[]; assessments: AssessmentStatistic[]; questions: { allocationId: string; versionId: string; questionId: string; questionText: string; answeredCount: number; incorrectCount: number }[] };
const path = (id: string) => `/roadmap/api/classes/${encodeURIComponent(id)}/dashboard`;
async function result<T>(promise: Promise<ApiResponse<T>>) { const r = await promise; if (r.code !== 1000 || r.result === undefined) throw new Error(r.message || "Không thể tải báo cáo."); return r.result; }
export const dashboardService = {
  report: (id: string) => result<ClassReport>(axiosInstance.get(path(id))),
  compare: (id: string, other: string) => result<{ left: ClassReport; right: ClassReport }>(axiosInstance.get(`${path(id)}/compare`, { params: { otherClassId: other } })),
  export: async (id: string) => {
    const blob = await axiosInstance.get(`${path(id)}/export`, { responseType: "blob" }) as unknown as Blob;
    if (!(blob instanceof Blob)) throw new Error("Không nhận được file CSV.");
    const url = URL.createObjectURL(blob), anchor = document.createElement("a"); anchor.href = url; anchor.download = `class-report-${id}.csv`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  },
};
