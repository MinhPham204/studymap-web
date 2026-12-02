import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "../../service/axios-instance";
import {
  aiCreditApi,
  chatLimitReached,
  costOf,
  creditErrorMessage,
  formatResetTime,
  isInsufficientCredits,
  type AiCostTable,
} from "./ai-credit";

vi.mock("../../service/axios-instance", () => ({ default: { get: vi.fn() } }));
beforeEach(() => { vi.resetAllMocks(); });

const failure = (status: number, data: unknown) =>
  new AxiosError("failed", String(status), undefined, undefined,
    { status, data, statusText: "", headers: {}, config: {} as InternalAxiosRequestConfig } as AxiosResponse);

const table: AiCostTable = {
  enabled: true,
  costs: { "roadmap-generate": 10, "node-generate": 2, "knowledge-check": 3, "node-summary": 0 },
  knowledgeCheckPerItem: 1,
};

describe("costOf", () => {
  it("returns the base price and adds the per-item price only for knowledge checks", () => {
    expect(costOf(table, "roadmap-generate")).toBe(10);
    expect(costOf(table, "node-generate", 5)).toBe(2);
    expect(costOf(table, "knowledge-check", 4)).toBe(7);
  });

  it("shows no price when metering is off, the table is unknown, or the task is free or missing", () => {
    expect(costOf({ ...table, enabled: false }, "roadmap-generate")).toBeNull();
    expect(costOf(null, "roadmap-generate")).toBeNull();
    expect(costOf(table, "node-summary")).toBeNull();
    expect(costOf(table, "roadmap-quiz")).toBeNull();
  });
});

describe("isInsufficientCredits", () => {
  it("recognises the AI service refusal and the knowledge-check reason", () => {
    expect(isInsufficientCredits(failure(402, { code: 4020 }))).toBe(true);
    expect(isInsufficientCredits(failure(402, { message: "INSUFFICIENT_CREDITS" }))).toBe(true);
  });

  it("leaves other 402 answers, such as the plan quota, to their own handling", () => {
    expect(isInsufficientCredits(failure(402, { code: 1025 }))).toBe(false);
    expect(isInsufficientCredits(failure(503, { code: 4021 }))).toBe(false);
    expect(isInsufficientCredits(new Error("boom"))).toBe(false);
  });
});

describe("chatLimitReached", () => {
  it("reads the limit and reset time from the 429 body", () => {
    expect(chatLimitReached(failure(429, { code: 4030, result: { limit: 20, remaining: 0, resetAt: "2026-11-25T17:00:00Z" } })))
      .toEqual({ limit: 20, resetAt: "2026-11-25T17:00:00Z" });
  });

  it("ignores other 429 answers and other statuses", () => {
    expect(chatLimitReached(failure(429, { code: 9999 }))).toBeNull();
    expect(chatLimitReached(failure(500, { code: 4030 }))).toBeNull();
    expect(chatLimitReached("nope")).toBeNull();
  });
});

describe("creditErrorMessage", () => {
  it("explains missing credit and a credit outage, and nothing else", () => {
    expect(creditErrorMessage(failure(402, { code: 4020 }))).toMatch(/enough credits/i);
    expect(creditErrorMessage(failure(503, { code: 4021 }))).toMatch(/will not be charged/);
    expect(creditErrorMessage(failure(503, { code: 1 }))).toBeNull();
    expect(creditErrorMessage(failure(500, {}))).toBeNull();
  });
});

describe("formatResetTime", () => {
  it("falls back to tomorrow when the instant is missing or invalid", () => {
    expect(formatResetTime(null)).toBe("tomorrow");
    expect(formatResetTime("garbage")).toBe("tomorrow");
  });

  it("formats a valid instant as a time", () => {
    expect(formatResetTime("2030-01-01T17:00:00Z")).toMatch(/\d/);
  });
});

describe("aiCreditApi", () => {
  it("reads the cost table and the chat quota from the AI service", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ result: {} });

    await aiCreditApi.getCosts();
    await aiCreditApi.getChatQuota();

    expect(axiosInstance.get).toHaveBeenNthCalledWith(1, "/ai/credits/costs");
    expect(axiosInstance.get).toHaveBeenNthCalledWith(2, "/ai/chat/quota");
  });
});
