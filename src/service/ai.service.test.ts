import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "./axios-instance";
import { AIService } from "./ai.service";
import { EAIScope, EAIMode, type AIRequest } from "../types/dto/ai.dto";
vi.mock("./axios-instance", () => ({ default: { post: vi.fn() } }));
beforeEach(() => { vi.resetAllMocks(); });
describe("node conversational chat HTTP budget", () => {
  it("allows the rewrite + answer round trips without changing the authenticated request body", async () => {
    const request: AIRequest = { scope: EAIScope.NODE, mode: EAIMode.CHAT, userPrompt: "Cho ví dụ về cái đó",
      options: { roadmapId: "r", nodeId: "n", sessionId: "fake-session" } };
    await AIService.process(request);
    expect(axiosInstance.post).toHaveBeenCalledWith("/ai/ai", request, { timeout: 120_000 });
  });
  it("waits long enough for a node draft, which is billed even if the browser gives up", async () => {
    const request: AIRequest = { scope: EAIScope.NODE, mode: EAIMode.GENERATE, userPrompt: "Generate" };
    await AIService.process(request);
    expect(axiosInstance.post).toHaveBeenCalledWith("/ai/ai", request, { timeout: 120_000 });
  });
  it("retains existing HTTP options for the other requests", async () => {
    for (const request of [
      { scope: EAIScope.ROADMAP, mode: EAIMode.GENERATE, userPrompt: "Roadmap job, answered at once" },
      { scope: EAIScope.ROADMAP, mode: EAIMode.CHAT, userPrompt: "Roadmap question" },
    ]) {
      await AIService.process(request);
      expect(axiosInstance.post).toHaveBeenLastCalledWith("/ai/ai", request);
    }
  });
});
