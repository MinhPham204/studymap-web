import axios from "axios";
import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";

export type ClassStudent = { userId: string; displayName: string; joinedAt: string };
export type Classroom = {
  classId: string; name: string; description: string; ownerId: string;
  owner: boolean; studentCount: number; joinCode?: string;
  createdAt: string; updatedAt: string; students?: ClassStudent[];
};
export type ClassInput = { name: string; description: string };
export type Invitation = { name: string; description: string; joined: boolean };
export type ClassGroup = {
  groupId: string; classId: string; name: string; members: ClassStudent[];
  createdAt: string; updatedAt: string;
};
export type GroupInput = { name: string; studentIds: string[] };
export type ClassAnnouncement = {
  allocationId?: string;
  announcementId: string; classId: string; groupId?: string | null; title: string; body: string;
  createdAt: string; pendingNotifications?: number;
};
export type AnnouncementInput = { requestId: string; title: string; body: string; groupId: string | null };

const path = "/roadmap/api/classes";
const id = encodeURIComponent;
async function result<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  const response = await request;
  if (response.code !== 1000 || response.result === undefined) {
    throw new Error(response.message || "The class request could not be completed.");
  }
  return response.result;
}
export function classError(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data.message || "Unable to reach the class service. Please try again.";
  }
  return error instanceof Error ? error.message : "The class request failed. Please try again.";
}

export const classroomService = {
  list: () => result<Classroom[]>(axiosInstance.get(path)),
  get: (classId: string) => result<Classroom>(axiosInstance.get(`${path}/${id(classId)}`)),
  create: (input: ClassInput) => result<Classroom>(axiosInstance.post(path, input)),
  edit: (classId: string, input: ClassInput) => result<Classroom>(axiosInstance.put(`${path}/${id(classId)}`, input)),
  preview: (code: string) => result<Invitation>(axiosInstance.post(`${path}/invitations/preview`, { code })),
  join: (code: string) => result<Classroom>(axiosInstance.post(`${path}/join`, { code })),
  leave: (classId: string): Promise<ApiResponse<void>> => axiosInstance.delete(`${path}/${id(classId)}/membership`),
  remove: (classId: string, userId: string): Promise<ApiResponse<void>> =>
    axiosInstance.delete(`${path}/${id(classId)}/students/${id(userId)}`),
  groups: (classId: string) => result<ClassGroup[]>(axiosInstance.get(`${path}/${id(classId)}/groups`)),
  createGroup: (classId: string, input: GroupInput) =>
    result<ClassGroup>(axiosInstance.post(`${path}/${id(classId)}/groups`, input)),
  editGroup: (classId: string, groupId: string, input: GroupInput) =>
    result<ClassGroup>(axiosInstance.put(`${path}/${id(classId)}/groups/${id(groupId)}`, input)),
  deleteGroup: (classId: string, groupId: string): Promise<ApiResponse<void>> =>
    axiosInstance.delete(`${path}/${id(classId)}/groups/${id(groupId)}`),
  announcements: (classId: string) => result<ClassAnnouncement[]>(axiosInstance.get(`${path}/${id(classId)}/announcements`)),
  announce: (classId: string, input: AnnouncementInput) =>
    result<ClassAnnouncement>(axiosInstance.post(`${path}/${id(classId)}/announcements`, input)),
  retryAnnouncement: (classId: string, announcementId: string) =>
    result<ClassAnnouncement>(axiosInstance.post(`${path}/${id(classId)}/announcements/${id(announcementId)}/retry`)),
};
