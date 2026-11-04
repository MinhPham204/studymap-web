import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AIService } from "../../../../../service/ai.service";
import AIChatPanel from "./AIChatPanel";

vi.mock("../../../../../service/ai.service", () => ({
  AIService: { getChatSession: vi.fn(), process: vi.fn() },
}));
vi.mock("../../../../../store/hooks", () => ({ useAppSelector: () => "roadmap-test" }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));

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
