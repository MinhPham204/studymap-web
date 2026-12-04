import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "../../../service/axios-instance";
import { knowledgeCheckApi } from "./knowledge-check-api";
import type { KnowledgeCheckSource } from "./knowledge-check-draft";

vi.mock("../../../service/axios-instance", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
beforeEach(() => { vi.resetAllMocks(); });
const source: KnowledgeCheckSource = { roadmapId: "r", nodeId: "n", kind: "DRAFT", revision: "rev" };
describe("Knowledge check HTTP adapter with mocked axios", () => {
  it("lists drafts for the selected node and pinned version using the shared client", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ code: 1000, result: [] });
    await expect(knowledgeCheckApi.list("r", "n", "v1")).resolves.toEqual([]);
    expect(axiosInstance.get).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/drafts", {
      params: { roadmapId: "r", nodeId: "n", versionId: "v1" },
    });
  });
  it("uses the authenticated shared client and sends refs rather than browser source text", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValue({ code: 1000, result: { id: "d2", source, items: [] } });
    await knowledgeCheckApi.client.regenerate("d/1", { source, types: ["FLASHCARD"], difficulty: "EASY" });
    expect(axiosInstance.post).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/drafts/d%2F1/regenerate",
      { source, types: ["FLASHCARD"], difficulty: "EASY" }, { timeout: 75_000 });
  });
  it("generates an unsaved Quiz preview through the transient endpoint", async () => {
    const result = { id: "preview-1", source, items: [] };
    vi.mocked(axiosInstance.post).mockResolvedValue({ code: 1000, result });
    const request = { source, types: ["MULTIPLE_CHOICE" as const], difficulty: "MEDIUM" as const };
    await expect(knowledgeCheckApi.quizPreview(request)).resolves.toEqual(result);
    expect(axiosInstance.post).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/quiz-preview", request, { timeout: 75_000 });
  });
  it("maps safe backend reasons without leaking response text", async () => {
    vi.mocked(axiosInstance.get).mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { message: "SOURCE_CHANGED" } } });
    await expect(knowledgeCheckApi.source("r", "n")).rejects.toMatchObject({ code: "SOURCE_CHANGED", message: "SOURCE_CHANGED" });
    vi.mocked(axiosInstance.get).mockRejectedValue({ isAxiosError: true, response: { status: 500, data: { message: "private detail" } } });
    await expect(knowledgeCheckApi.source("r", "n")).rejects.toMatchObject({ code: "UNKNOWN", message: "UNKNOWN" });
  });
  it("rejects a load response with the wrong source or ID", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ code: 1000, result: { id: "wrong", source, items: [] } });
    await expect(knowledgeCheckApi.client.load("d1", source)).rejects.toMatchObject({ code: "INVALID_CONTENT" });
  });
  it("pins source/latest queries to the chosen version and publishes refs without browser content", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValue({ code: 1000, result: source });
    await knowledgeCheckApi.source("r", "n", "v1");
    expect(axiosInstance.get).toHaveBeenLastCalledWith("/roadmap/api/v1/knowledge-check/source", { params: { roadmapId: "r", nodeId: "n", versionId: "v1" } });
    await knowledgeCheckApi.latest("r", "n", "v1");
    expect(axiosInstance.get).toHaveBeenLastCalledWith("/roadmap/api/v1/knowledge-check/drafts/latest", { params: { roadmapId: "r", nodeId: "n", versionId: "v1" } });
    vi.mocked(axiosInstance.post).mockResolvedValue({ code: 1000, result: { versionId: "v1" } });
    await knowledgeCheckApi.publish(source);
    expect(axiosInstance.post).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/versions", { source });
  });

});
