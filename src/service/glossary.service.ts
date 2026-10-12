import type { ApiResponse } from "../types/dto/api-response.dto";
import type {
  GlossaryEntryApiItem,
  GlossaryEntryFormData,
} from "../types/dto/glossary.dto";
import axiosInstance from "./axios-instance";

const CONTEXT_PATH = "/roadmap";

export const GlossaryService = {
  getGlossaryEntries(
    roadmapId: string,
  ): Promise<ApiResponse<GlossaryEntryApiItem[]>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/glossary`;
    return axiosInstance.get(url);
  },

  createGlossaryEntry(
    roadmapId: string,
    payload: GlossaryEntryFormData,
  ): Promise<ApiResponse<GlossaryEntryApiItem>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/glossary`;
    return axiosInstance.post(url, payload);
  },

  updateGlossaryEntry(
    roadmapId: string,
    entryId: string,
    payload: GlossaryEntryFormData,
  ): Promise<ApiResponse<GlossaryEntryApiItem>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/glossary/${entryId}`;
    return axiosInstance.put(url, payload);
  },

  deleteGlossaryEntry(
    roadmapId: string,
    entryId: string,
  ): Promise<ApiResponse<void>> {
    const url = `${CONTEXT_PATH}/api/roadmap/${roadmapId}/glossary/${entryId}`;
    return axiosInstance.delete(url);
  },
};

export default GlossaryService;
