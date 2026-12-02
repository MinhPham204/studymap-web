import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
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
  const input = screen.getByRole("textbox", { name: "Ask anything about this lesson" });
  fireEvent.change(input, { target: { value: "Explain this lesson" } });
  fireEvent.keyDown(input, { key: "Enter" });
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
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" embedded />);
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
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" embedded />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry loading" }));
    await screen.findByText("How can I help you learn?");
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
    const view = render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" embedded />);
    send();
    view.rerender(<AIChatPanel isOpen onClose={() => {}} nodeId="node-new" embedded />);
    await act(async () => oldSession.resolve(sessionResponse("session-old")));
    expect(AIService.process).not.toHaveBeenCalled();
    await act(async () => newSession.resolve(sessionResponse("session-new")));
    send();
    await waitFor(() => expect(AIService.process).toHaveBeenCalledWith(expect.objectContaining({
      options: { sessionId: "session-new", roadmapId: "roadmap-test", nodeId: "node-new" },
    })));
  });

  it("keeps the conversation when the embedded chat is closed and reopened", async () => {
    vi.mocked(AIService.getChatSession).mockResolvedValue(sessionResponse("session-persistent"));
    function WorkspaceChat() {
      const [isOpen, setIsOpen] = useState(true);
      return <>
        <button type="button" onClick={() => setIsOpen(true)}>Open AI chat</button>
        <AIChatPanel isOpen={isOpen} onClose={() => setIsOpen(false)} nodeId="node-test" embedded />
      </>;
    }
    render(<WorkspaceChat />);
    await screen.findByText("How can I help you learn?");
    fireEvent.click(screen.getByRole("button", { name: "Close AI chat" }));
    expect(screen.queryByRole("textbox", { name: "Ask anything about this lesson" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open AI chat" }));
    expect(await screen.findByText("How can I help you learn?")).toBeTruthy();
    expect(AIService.getChatSession).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region", { name: "StudyMap AI conversation" })).toBeTruthy();
  });

  it("shows the welcome state without spending an AI request and sends a suggested prompt on click", async () => {
    vi.mocked(AIService.getChatSession).mockResolvedValue(sessionResponse("session-welcome"));
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" roadmapName="Java Roadmap" nodeTitle="Java Foundations" embedded />);
    expect(await screen.findByText("How can I help you learn?")).toBeTruthy();
    expect(screen.getByLabelText("Learning context").textContent).toContain("Java Roadmap");
    expect(screen.getByLabelText("Learning context").textContent).toContain("Java Foundations");
    expect(AIService.process).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Explain this lesson/ }));
    await waitFor(() => expect(AIService.process).toHaveBeenCalledWith(expect.objectContaining({
      userPrompt: "Explain this lesson",
      options: { sessionId: "session-welcome", roadmapId: "roadmap-test", nodeId: "node-test" },
    })));
  });

  it("keeps Shift+Enter and IME Enter in the composer and sanitizes answer markdown", async () => {
    vi.mocked(AIService.getChatSession).mockResolvedValue(sessionResponse("session-markdown"));
    vi.mocked(AIService.process).mockResolvedValue({
      code: 1000,
      result: { scope: "NODE", mode: "CHAT", createdAt: "", data: { messageResponse: { content: "## Safe answer\n\n<script>alert(1)</script>Visible text" } } },
    });
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" embedded />);
    const composer = await screen.findByRole("textbox", { name: "Ask anything about this lesson" });
    fireEvent.change(composer, { target: { value: "Question" } });
    fireEvent.keyDown(composer, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(composer, { key: "Enter", isComposing: true });
    expect(AIService.process).not.toHaveBeenCalled();
    expect((composer as HTMLTextAreaElement).value).toBe("Question");

    fireEvent.keyDown(composer, { key: "Enter" });
    expect(await screen.findByRole("heading", { name: "Safe answer" })).toBeTruthy();
    expect(document.querySelector(".ai-markdown script")).toBeNull();
    expect(screen.getByText("Visible text")).toBeTruthy();
  });

  it("keeps a failed question and retries or regenerates only after explicit action", async () => {
    vi.mocked(AIService.getChatSession).mockResolvedValue(sessionResponse("session-retry-answer"));
    vi.mocked(AIService.process)
      .mockRejectedValueOnce(new Error("network unavailable"))
      .mockResolvedValue({
        code: 1000,
        result: { scope: "NODE", mode: "CHAT", createdAt: "", data: { messageResponse: { content: "Recovered answer" } } },
      });
    render(<AIChatPanel isOpen onClose={() => {}} nodeId="node-test" embedded />);
    const composer = await screen.findByRole("textbox", { name: "Ask anything about this lesson" });
    fireEvent.change(composer, { target: { value: "Explain this lesson" } });
    fireEvent.keyDown(composer, { key: "Enter" });
    expect(await screen.findByText(/couldn't get an answer/i)).toBeTruthy();
    expect(AIService.process).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Retry answer" }));
    expect(await screen.findByText("Recovered answer")).toBeTruthy();
    expect(AIService.process).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText("Explain this lesson")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Regenerate response" }));
    await waitFor(() => expect(AIService.process).toHaveBeenCalledTimes(3));
  });
});
