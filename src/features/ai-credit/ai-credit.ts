import { isAxiosError } from "axios";
import axiosInstance from "../../service/axios-instance";
import type { ApiResponse } from "../../types/dto/api-response.dto";

/** Keys match the AI service cost table; the price shown is the price that is debited. */
export type AiOperation =
  | "roadmap-generate"
  | "node-generate"
  | "node-summary"
  | "knowledge-check"
  | "roadmap-quiz";

export type AiCostTable = {
  /** False when credit metering is switched off: show no price at all. */
  enabled: boolean;
  costs: Record<string, number>;
  /** Added to the knowledge-check price for every requested item. */
  knowledgeCheckPerItem: number;
};

/** limit/remaining are -1 when the daily limit is off. */
export type ChatQuota = { limit: number; remaining: number; resetAt?: string | null };

export const AI_ERROR_INSUFFICIENT_CREDITS = 4020;
export const AI_ERROR_CHAT_DAILY_LIMIT = 4030;

export const aiCreditApi = {
  getCosts: (): Promise<ApiResponse<AiCostTable>> => axiosInstance.get("/ai/credits/costs"),
  getChatQuota: (): Promise<ApiResponse<ChatQuota>> => axiosInstance.get("/ai/chat/quota"),
};

/** Price of one run, or null when it should not be shown (metering off, unknown task, or free). */
export function costOf(table: AiCostTable | null | undefined, operation: AiOperation, items = 0): number | null {
  if (!table?.enabled) return null;
  const base = table.costs[operation];
  if (typeof base !== "number") return null;
  const total = base + (operation === "knowledge-check" ? table.knowledgeCheckPerItem * Math.max(0, items) : 0);
  return total > 0 ? total : null;
}

/**
 * True when a task was refused for lack of credit. Other 402 answers (plan quota, for example) are different
 * problems and must keep their own handling, so the AI error code or the knowledge-check reason is required.
 */
export function isInsufficientCredits(error: unknown): boolean {
  if (!isAxiosError(error) || error.response?.status !== 402) return false;
  const data = error.response.data as { code?: number; message?: string } | undefined;
  return data?.code === AI_ERROR_INSUFFICIENT_CREDITS || data?.message === "INSUFFICIENT_CREDITS";
}

/** Details of a daily chatbot limit refusal, or null when the error is something else. */
export function chatLimitReached(error: unknown): { limit: number; resetAt: string | null } | null {
  if (!isAxiosError(error) || error.response?.status !== 429) return null;
  const data = error.response.data as { code?: number; result?: { limit?: number; resetAt?: string } } | undefined;
  if (data?.code !== AI_ERROR_CHAT_DAILY_LIMIT) return null;
  return { limit: data.result?.limit ?? -1, resetAt: data.result?.resetAt ?? null };
}

/** Wording for a refusal caused by credit or a temporary credit outage; null for any other error. */
export function creditErrorMessage(error: unknown): string | null {
  if (isInsufficientCredits(error)) return "You do not have enough credits for this AI task.";
  if (isAxiosError(error) && error.response?.status === 503
    && (error.response.data as { code?: number } | undefined)?.code === 4021) {
    return "Credits cannot be checked right now. You will not be charged for this attempt. Please try again in a moment.";
  }
  return null;
}

/** Human time for a reset instant, falling back to a generic phrase when it is missing or invalid. */
export function formatResetTime(resetAt: string | null | undefined): string {
  if (!resetAt) return "tomorrow";
  const date = new Date(resetAt);
  if (Number.isNaN(date.getTime())) return "tomorrow";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + (isSameDay(date, new Date()) ? "" : " tomorrow");
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
