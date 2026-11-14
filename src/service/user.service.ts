import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type {
  InviteUserRequest,
  RegisterRequest,
  UserEmailResponse,
  UserResponse,
} from "../types/dto/user.dto";
import axiosInstance from "./axios-instance";
const CONTEXT_PATH = "/profile";

export const userService = {
  getProfile: (): Promise<ApiResponse<UserResponse>> => {
    const url = `${CONTEXT_PATH}/users/my-profile`;
    return axiosInstance.get(url);
  },
  register: (request: RegisterRequest): Promise<ApiResponse<UserResponse>> => {
    const url = `${CONTEXT_PATH}/users/register`;
    return axiosInstance.post(url, request);
  },
  updateProfile: (
    profile: Partial<UserResponse> & { avatarUrl?: string },
  ): Promise<ApiResponse<UserResponse>> => {
    const url = `${CONTEXT_PATH}/users`;
    return axiosInstance.put(url, profile);
  },
  updateAvatar: (file: File): Promise<ApiResponse<string>> => {
    const url = `${CONTEXT_PATH}/users/update-avatar`;
    const formData = new FormData();
    formData.append("file", file);

    return axiosInstance.post(url, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },
  changePassword: ({
    currentPassword,
    newPassword,
  }: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiResponse<void>> => {
    const url = `${CONTEXT_PATH}/users/change-password`;
    return axiosInstance.post(url, { currentPassword, newPassword });
  },
  forgotPassword: (email: string): Promise<ApiResponse<void>> => {
    const url = `${CONTEXT_PATH}/users/forgot-password`;
    return axiosInstance.post(url, { email });
  },
  getEmailsOfUser: (
    email?: string,
    userId?: string,
    page: number = 0,
    size: number = 10,
    role?: string,
  ): Promise<ApiResponse<PageResponse<UserEmailResponse[]>>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/users`, {
      params: {
        page,
        size,
        email,
        userId,
        role,
      },
    });
  },
  getUsersBulk: ({
    userIds,
  }: {
    userIds: string[];
  }): Promise<ApiResponse<UserEmailResponse[]>> => {
    return axiosInstance.post(`${CONTEXT_PATH}/users/bulk`, { userIds });
  },
  invite: (request: InviteUserRequest): Promise<ApiResponse<void>> => {
    const url = `${CONTEXT_PATH}/invitations/accept`;
    return axiosInstance.post(url, request);
  },
};
