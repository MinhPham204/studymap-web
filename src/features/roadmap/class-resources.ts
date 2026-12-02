import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { Resource } from "../../types/Node";

export type ClassResourcePlacement = {
  id: string; allocationId: string; roadmapId: string; scope: "ROADMAP" | "NODE";
  nodeId?: string | null; resource: Resource; active: boolean;
};
export type ItemConfig = { type: string; nodeId?: string | null; itemId?: string | null; deadlineAt?: string | null; required?: boolean | null };

export async function loadItemConfigs(classId: string, allocationId: string): Promise<ItemConfig[]> {
  const response = await axiosInstance.get<unknown, ApiResponse<ItemConfig[]>>(`/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}/item-configs`);
  if (response.code !== 1000 || !response.result) throw new Error(response.message || "Unable to load learning configuration.");
  return response.result;
}

export function configuredResource(resource: Resource, type: string, nodeId: string | null, itemId: string, configs: ItemConfig[], deadline?: string | null): Resource {
  const config = configs.find(item => item.type === type && (item.nodeId ?? null) === nodeId && item.itemId === itemId);
  return { ...resource, required: config?.required ?? resource.required ?? false, effectiveDeadlineAt: config?.deadlineAt ?? deadline ?? null };
}

export async function loadClassResources(classId: string, allocationId: string): Promise<ClassResourcePlacement[]> {
  const response = await axiosInstance.get<unknown, ApiResponse<ClassResourcePlacement[]>>(
    `/roadmap/api/classes/${encodeURIComponent(classId)}/allocations/${encodeURIComponent(allocationId)}/resources`,
  );
  if (response.code !== 1000 || !response.result) throw new Error(response.message || "Unable to load class resources.");
  return response.result.filter(item => item.active);
}
