import type { ApiResponse } from '../types/dto/api-response.dto';
import axiosInstance from './axios-instance';

const CONTEXT_PATH = '/notification';

export interface NotificationResponse {
  id: string;
  title: string;
  content: string;
  sender: string;
  receiver: string;
  channel: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  referenceId?: string;
  referenceType?: string;
  eventType?: string;
}

export interface NotificationPageResult {
  content: NotificationResponse[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export const notificationService = {
  getNotifications: ({
    page = 0,
    size = 10,
    sortBy = 'createdAt',
    sortDir = 'desc',
  }: {
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
  } = {}): Promise<ApiResponse<NotificationPageResult>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/api/v1/notifications`, {
      params: { page, size, sortBy, sortDir },
    });
  },

  markAsRead: (id: string): Promise<ApiResponse<void>> => {
    return axiosInstance.patch(
      `${CONTEXT_PATH}/api/v1/notifications/${id}/read`,
    );
  },

  markAsUnread: (id: string): Promise<ApiResponse<void>> => {
    return axiosInstance.patch(
      `${CONTEXT_PATH}/api/v1/notifications/${id}/unread`,
    );
  },

  markAllAsRead: (): Promise<ApiResponse<void>> => {
    return axiosInstance.patch(`${CONTEXT_PATH}/api/v1/notifications/read-all`);
  },

  getNotificationById: (
    id: string,
  ): Promise<ApiResponse<NotificationResponse>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/api/v1/notifications/${id}`);
  },
};
