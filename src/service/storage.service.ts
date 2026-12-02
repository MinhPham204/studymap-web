import type { ApiResponse } from '../types/dto/api-response.dto';
import axiosInstance from './axios-instance';
import { API_BACKEND_CONFIG } from '../constants/api-config';

const CONTEXT_PATH = '/storage';

const triggerBrowserDownload = (blob: Blob, fileName: string) => {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = objectUrl;
  link.download = fileName;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(objectUrl);
};

export interface FileUploadResponse {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  md5Checksum: string;
  downloadUrl: string;
  createdAt: string | null;
}

export interface FileInfoResponse {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  videoDurationMillis?: number | null;
  size: number;
  md5Checksum: string;
  downloadUrl: string;
  createdAt: string | null;
}

export interface RoadmapStorageUsageSummary {
  totalBytes: number;
  totalFiles: number;
  roadmapCount: number;
}

export interface RoadmapStorageUsageItem {
  roadmapId: string;
  totalBytes: number;
  fileCount: number;
  lastUploadedAt: string | null;
  maxStorage?: number;
  usedStorageFormatted?: string;
  maxStorageFormatted?: string;
  usedPercent?: number;
}

export const storageService = {
  upload: (
    file: File,
    customName?: string,
    roadmapId?: string,
    roadmapAssetType?: string,
    purpose?: string,
    onProgress?: (percent: number) => void,
  ): Promise<ApiResponse<FileUploadResponse>> => {
    const formData = new FormData();
    formData.append('file', file);
    if (customName) {
      formData.append('customName', customName);
    }
    if (roadmapId) {
      formData.append('roadmapId', roadmapId);
    }
    if (roadmapAssetType) {
      formData.append('roadmapAssetType', roadmapAssetType);
    }
    if (purpose) {
      formData.append('purpose', purpose);
    }

    return axiosInstance.post(`${CONTEXT_PATH}/file/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 0,
      ...(onProgress
        ? {
            onUploadProgress: (event: { loaded: number; total?: number }) => {
              if (event.total) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
            },
          }
        : {}),
    });
  },

  getFileInfo: (fileId: string): Promise<ApiResponse<FileInfoResponse>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/file/${fileId}`);
  },

  getMyFiles: (): Promise<ApiResponse<FileInfoResponse[]>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/file/my-files`);
  },

  deleteFile: (fileId: string): Promise<ApiResponse<string>> => {
    return axiosInstance.delete(`${CONTEXT_PATH}/file/${fileId}`);
  },

  getDownloadUrl: (fileId: string): string => {
    return `${CONTEXT_PATH}/file/${fileId}/download`;
  },

  getBlobFromUrl: async (url: string, attemptId?: string): Promise<Blob> => {
    let requestUrl = url;
    if (attemptId && typeof window !== "undefined") {
      try {
        const parsed = new URL(url, window.location.origin);
        const match = parsed.pathname.match(/\/file\/([^/]+)\/(download|access)\/?$/);
        if (match) {
          const fileId = decodeURIComponent(match[1]);
          requestUrl = `${CONTEXT_PATH}/file/${encodeURIComponent(fileId)}/${match[2]}?attemptId=${encodeURIComponent(attemptId)}`;
        }
      } catch { /* Keep the stored URL unchanged when it is not a valid URL. */ }
    }
    return (await axiosInstance.get(requestUrl, {
      responseType: 'blob',
      headers: {
        Accept: '*/*',
      },
      timeout: 0,
    })) as Blob;
  },

  downloadFromUrl: async (
    downloadUrl: string,
    fileName = 'download',
  ): Promise<void> => {
    const blob = await storageService.getBlobFromUrl(downloadUrl);
    triggerBrowserDownload(blob, fileName);
  },

  downloadFile: async (
    fileId: string,
    fileName = 'download',
  ): Promise<void> => {
    await storageService.downloadFromUrl(
      storageService.getDownloadUrl(fileId),
      fileName,
    );
  },

  getAccessUrl: (fileId: string): string => {
    return `${CONTEXT_PATH}/file/${fileId}/access`;
  },

  getDirectAccessUrl: (fileId: string): string => {
    const baseUrl = (API_BACKEND_CONFIG.BASE_URL ?? '').replace(/\/$/, '');
    return `${baseUrl}${storageService.getAccessUrl(encodeURIComponent(fileId))}`;
  },

  issueMediaCookie: (fileId: string): Promise<void> =>
    axiosInstance.post(`${CONTEXT_PATH}/file/${encodeURIComponent(fileId)}/media-cookie`, undefined, {
      withCredentials: true,
    }),

  getMyRoadmapStorageSummary: (): Promise<
    ApiResponse<RoadmapStorageUsageSummary>
  > => {
    return axiosInstance.get(`${CONTEXT_PATH}/file/my-roadmap-storage/summary`);
  },

  getMyRoadmapStorageItems: (): Promise<
    ApiResponse<RoadmapStorageUsageItem[]>
  > => {
    return axiosInstance.get(`${CONTEXT_PATH}/file/my-roadmap-storage/items`);
  },

  getFilesByRoadmap: (roadmapId: string): Promise<ApiResponse<FileInfoResponse[]>> => {
    return axiosInstance.get(`${CONTEXT_PATH}/file/my-roadmap-storage/${roadmapId}/files`);
  },
};
