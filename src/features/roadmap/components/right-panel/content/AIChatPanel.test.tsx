import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiCreditApi } from "../../../../ai-credit/ai-credit";
import { AIService } from "../../../../../service/ai.service";
import AIChatPanel from "./AIChatPanel";

vi.mock("../../../../../service/ai.service", () => ({
  AIService: { getChatSession: vi.fn(), process: vi.fn() },
}));
vi.mock("../../../../../store/hooks", () => ({ useAppSelector: () => "roadmap-test" }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("../../../../ai-credit/ai-credit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../ai-credit/ai-credit")>()),
  aiCreditApi: { getChatQuota: vi.fn(), getCosts: vi.fn() },
}));

const sessionResponse = (id: string) => ({
  code: 1000,
  result: { id, title: "", contextId: "node-test", messages: [], createdAt: "", updatedAt: "" },
});
const pendingSession = () => {
  let resolve!: (value: ReturnType<typeof sessionResponse>) => void;
  const promise = new Promise<ReturnType<typeof sessionResponse>>((res) => { resolve = res; });
  return { promise, resolve };
};
const send = () => {
  const input = screen.getByPlaceholderText("Ask a question...");
  fireEvent.change(input, { target: { value: "Explain this lesson" } });
  fireEvent.keyPress(input, { key: "Enter", charCode: 13 });
};

describe("AIChatPanel session initialization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(AIService.process).mockResolvedValue({
      code: 1000,
      result: { scope: "NODE", mode: "CHAT", createdAt: "", data: { messageResponse: { content: "Answer" } } },
    });
    vi.mocked(aiCreditApi.getChatQuota).mockRejectedValue(new Error("not under test here"));
  });
  afterEach(cleanup);

  it("waits for the pending session before sending and reuses the same session request", async () => {
    const pending = pendingSession();
    vi.mocked(AIService.getChatSession).mockReturnValue(pending.promise);
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    send();
    expect(AIService.process).not.toHaveBeenCalled();
    expect(AIService.getChatSession).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve(sessionResponse("session-test")));
    await waitFor(() => expect(AIService.process).toHaveBeenCalledWith(expect.objectContaining({
      options: { sessionId: "session-test", roadmapId: "roadmap-test", nodeId: "node-test" },
    })));
  });

  it("retries session loading on send after initialization failed", async () => {
    vi.mocked(AIService.getChatSession)
      .mockRejectedValueOnce(new Error("Session unavailable"))
      .mockResolvedValueOnce(sessionResponse("session-retry"));
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await screen.findByText("Hello! How can I help you?");
    send();
    await waitFor(() => expect(AIService.process).toHaveBeenCalledWith(expect.objectContaining({
      options: { sessionId: "session-retry", roadmapId: "roadmap-test", nodeId: "node-test" },
    })));
  });

  it("ignores a previous node session when switching nodes while sending", async () => {
    const oldSession = pendingSession();
    const newSession = pendingSession();
    vi.mocked(AIService.getChatSession)
      .mockReturnValueOnce(oldSession.promise)
      .mockReturnValueOnce(newSession.promise);
    const view = render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    send();
    view.rerender(<AIChatPanel isOpen onClose={() => {}} nodeId="node-new" />);
    await act(async () => oldSession.resolve(sessionResponse("session-old")));
    expect(AIService.process).not.toHaveBeenCalled();
    await act(async () => newSession.resolve(sessionResponse("session-new")));
    send();
    await waitFor(() => expect(AIService.process).toHaveBeenCalledWith(expect.objectContaining({
      options: { sessionId: "session-new", roadmapId: "roadmap-test", nodeId: "node-new" },
    })));
  });
});

const inFuture = () => new Date(Date.now() + 3_600_000).toISOString();
const inPast = () => new Date(Date.now() - 3_600_000).toISOString();
const limitRefusal = () => new AxiosError("limit", "429", undefined, undefined, {
  status: 429, data: { code: 4030, result: { limit: 3, remaining: 0, resetAt: inFuture() } }, statusText: "", headers: {},
  config: {} as InternalAxiosRequestConfig,
} as AxiosResponse);
const answer = (quota?: { limit: number; remaining: number; resetAt: string }) => ({
  code: 1000,
  result: { scope: "NODE", mode: "CHAT", createdAt: "", data: { messageResponse: { content: "Answer" }, quota } },
});

describe("AIChatPanel daily question limit", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(AIService.getChatSession).mockResolvedValue(sessionResponse("session-test"));
  });
  afterEach(cleanup);

  it("shows how many questions are left today when the panel opens", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockResolvedValue({ code: 2000, result: { limit: 3, remaining: 2, resetAt: inFuture() } });
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);

    expect((await screen.findByTestId("chat-quota")).textContent).toBe("2 of 3 questions left today");
  });

  it("updates the count from the answer without asking again", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockResolvedValue({ code: 2000, result: { limit: 3, remaining: 2, resetAt: inFuture() } });
    vi.mocked(AIService.process).mockResolvedValue(answer({ limit: 3, remaining: 1, resetAt: inFuture() }) as never);
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await screen.findByText("2 of 3 questions left today");

    send();

    await screen.findByText("1 of 3 questions left today");
    expect(aiCreditApi.getChatQuota).toHaveBeenCalledTimes(1);
  });

  it("locks the input when the server refuses, keeps the history and gives the question back", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockResolvedValue({ code: 2000, result: { limit: 3, remaining: 1, resetAt: inFuture() } });
    vi.mocked(AIService.process).mockRejectedValue(limitRefusal());
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await screen.findByText("Hello! How can I help you?");
    await screen.findByTestId("chat-quota");

    send();

    expect((await screen.findByTestId("chat-quota-exhausted")).textContent).toMatch(/used all 3 questions for today/);
    const input = screen.getByPlaceholderText("Ask a question...") as HTMLInputElement;
    expect(input.disabled).toBe(true);
    expect(input.value).toBe("Explain this lesson");
    expect(screen.getByText("Hello! How can I help you?")).toBeTruthy();
    expect(screen.queryByText("Sorry, an unexpected error occurred.")).toBeNull();
  });

  it("does not send anything while today's questions are used up", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockResolvedValue({ code: 2000, result: { limit: 3, remaining: 0, resetAt: inFuture() } });
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await screen.findByTestId("chat-quota-exhausted");

    send();

    expect(AIService.process).not.toHaveBeenCalled();
    expect((screen.getByPlaceholderText("Ask a question...") as HTMLInputElement).disabled).toBe(true);
  });

  it("lets the user ask again once the reset time has passed", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockResolvedValue({ code: 2000, result: { limit: 3, remaining: 0, resetAt: inPast() } });
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await waitFor(() => expect(aiCreditApi.getChatQuota).toHaveBeenCalled());

    expect((screen.getByPlaceholderText("Ask a question...") as HTMLInputElement).disabled).toBe(false);
    expect(screen.queryByTestId("chat-quota-exhausted")).toBeNull();
  });

  it("keeps chatting when the counter cannot be read, without showing a made-up number", async () => {
    vi.mocked(aiCreditApi.getChatQuota).mockRejectedValue(new Error("down"));
    vi.mocked(AIService.process).mockResolvedValue(answer() as never);
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" />);
    await waitFor(() => expect(aiCreditApi.getChatQuota).toHaveBeenCalled());

    send();

    await screen.findByText("Answer");
    expect(screen.queryByTestId("chat-quota")).toBeNull();
  });
});
