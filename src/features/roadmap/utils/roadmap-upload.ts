import { API_BACKEND_CONFIG } from '../../../constants/api-config';
import {
  storageService,
  type FileUploadResponse,
} from '../../../service/storage.service';

export type RoadmapUploadMetadata = {
  fileId: string;
  url: string;
  originalName: string;
  contentType: string;
  size: number;
  type: string;
};

export const buildRoadmapAssetUrl = (fileId: string): string => {
  return `${API_BACKEND_CONFIG.BASE_URL}${storageService.getAccessUrl(fileId)}`;
};

export const inferRoadmapAssetType = (
  contentType?: string,
  originalName?: string,
): string => {
  if (contentType?.startsWith('image/')) {
    return 'image';
  }

  if (contentType?.startsWith('video/')) {
    return 'video';
  }

  if (contentType?.startsWith('audio/')) {
    return 'audio';
  }

  if (contentType === 'application/pdf') {
    return 'pdf';
  }

  const extension = originalName?.split('.').pop()?.trim().toLowerCase();
  if (extension) {
    return extension;
  }

  if (contentType?.includes('/')) {
    return contentType.split('/')[1];
  }

  return 'file';
};

export const normalizeRoadmapUpload = (
  upload: FileUploadResponse,
): RoadmapUploadMetadata => {
  return {
    fileId: upload.fileId,
    url: buildRoadmapAssetUrl(upload.fileId),
    originalName: upload.originalName,
    contentType: upload.contentType,
    size: upload.size,
    type: inferRoadmapAssetType(upload.contentType, upload.originalName),
  };
};

export const uploadRoadmapAsset = async (
  file: File,
  customName?: string,
  roadmapId?: string,
  roadmapAssetType?: string,
): Promise<RoadmapUploadMetadata> => {
  const response = await storageService.upload(
    file,
    customName,
    roadmapId,
    roadmapAssetType,
  );
  const upload = response.result;

  if (!upload?.fileId) {
    throw new Error('Storage upload did not return a file identifier.');
  }

  return normalizeRoadmapUpload(upload);
};
