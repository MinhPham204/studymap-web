import { useCallback, useEffect, useRef, useState } from "react";
import { IoCloseSharp, IoSend } from "react-icons/io5";
import { FaArrowDown, FaBookOpen, FaCheck, FaCopy, FaRedoAlt, FaRobot, FaLightbulb, FaListUl, FaQuestion, FaRegLightbulb } from "react-icons/fa";
import { AIService } from "../../../../../service/ai.service";
import { useAppSelector } from "../../../../../store/hooks";
import { LoadingDots } from "../../../../../components/Spinner/Spinner";
import {
  EAIScope,
  EAIMode,
  type NodeChatResponse,
} from "../../../../../types/dto/ai.dto";
import DOMPurify from "dompurify";
import { Marked } from "marked";
import LearningAssistantMascot from "./LearningAssistantMascot";
import "./AIChatPanel.css";
import { aiCreditApi, chatLimitReached, formatResetTime, type ChatQuota } from "../../../../ai-credit/ai-credit";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  error?: boolean;
  retryPrompt?: string;
  retryMessageId?: string;
};

const INITIAL_ASSISTANT_GREETINGS = new Set([
  "Hello! I'm StudyMap Assistant, your AI-powered learning companion. What can I help you with today?",
  "Hello! How can I help you?",
]);

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

const aiMarkdown = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    code({ text, lang }) {
      const language = (lang ?? "").split(/[\s,]/)[0].replace(/[^\w.+-]/g, "");
      return `<div class="ai-code-block"><div class="ai-code-block__toolbar"><span>${escapeHtml(language || "Code")}</span><button type="button" data-copy-code="true">Copy code</button></div><pre><code>${escapeHtml(text)}</code></pre></div>\n`;
    },
  },
});

type AIChatPanelProps = {
  isOpen: boolean;
  onClose: () => void;
  nodeId: string;
  roadmapName?: string;
  nodeTitle?: string;
  nodeContent?: string;
  embedded?: boolean;
};

export default function AIChatPanel({
  isOpen,
  onClose,
  nodeId,
  roadmapName,
  nodeTitle,
  embedded = false,
}: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionLoading, setIsSessionLoading] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [sessionLoadAttempt, setSessionLoadAttempt] = useState(0);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showScrollLatest, setShowScrollLatest] = useState(false);
  const [copyError, setCopyError] = useState("");
  // The daily budget belongs to the user, independent of the selected lesson.
  const [quota, setQuota] = useState<ChatQuota | null>(null);
  const [session, setSession] = useState<{
    id: string;
    nodeId: string;
    roadmapId: string;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendLockRef = useRef(false);
  const nearLatestRef = useRef(true);
  const copiedTimeoutRef = useRef<number | null>(null);
  const roadmapId = useAppSelector((state) => state.roadmap.view.roadmapId);
  const sessionRequestRef = useRef<{
    nodeId: string;
    roadmapId: string;
    promise: ReturnType<typeof AIService.getChatSession>;
  } | null>(null);
  const contextKeyRef = useRef<string | null>(null);
  const loadedSessionKeyRef = useRef<string | null>(null);
  const contextRef = useRef({ nodeId, roadmapId, isOpen });
  contextRef.current = { nodeId, roadmapId, isOpen };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void aiCreditApi.getChatQuota()
      .then((response) => {
        const next = response?.result;
        if (!cancelled && next && next.limit >= 0) setQuota(next);
      })
      .catch(() => {
        // The quota counter is informational; chatting remains available when it cannot load.
      });
    return () => { cancelled = true; };
  }, [isOpen]);

  const outOfQuestions = !!quota && quota.limit >= 0 && quota.remaining <= 0
    && (!quota.resetAt || Date.parse(quota.resetAt) > Date.now());
  const quotaStatus = outOfQuestions
    ? <p role="status" className="px-1 pb-2 text-[11px] text-ink-700" data-testid="chat-quota-exhausted">
        You have used all {quota?.limit} questions for today. You can ask again at {formatResetTime(quota?.resetAt)}.
      </p>
    : quota && quota.limit >= 0
      ? <p className="px-1 pb-1 text-[11px] text-ink-500" data-testid="chat-quota">{quota.remaining} of {quota.limit} questions left today</p>
      : null;

  const contextLabel = nodeTitle?.trim() || "Current lesson";
  const roadmapLabel = roadmapName?.trim() || "Learning context";
  const isWelcomeState = messages.length === 0;

  const scrollToLatest = useCallback((behavior: ScrollBehavior = "smooth") => {
    const conversation = conversationRef.current;
    if (conversation) {
      if (typeof conversation.scrollTo === "function") conversation.scrollTo({ top: conversation.scrollHeight, behavior });
      else conversation.scrollTop = conversation.scrollHeight;
    }
    nearLatestRef.current = true;
    setShowScrollLatest(false);
  }, []);

  useEffect(() => {
    if (nearLatestRef.current) scrollToLatest(messages.length > 1 ? "smooth" : "auto");
    else if (messages.length > 0) setShowScrollLatest(true);
  }, [messages, isLoading, scrollToLatest]);

  useEffect(() => {
    if (!isOpen) return;
    if (!embedded) inputRef.current?.focus();
    else if (window.matchMedia?.("(pointer: fine)").matches) textareaRef.current?.focus();
  }, [embedded, isOpen]);

  // Fetch chat session when panel opens
  useEffect(() => {
    let cancelled = false;
    const contextKey = `${roadmapId ?? ""}:${nodeId}`;
    if (contextKeyRef.current !== contextKey) {
      contextKeyRef.current = contextKey;
      loadedSessionKeyRef.current = null;
      sessionRequestRef.current = null;
      setSession(null);
      setMessages([]);
      setInputValue("");
      setSessionError("");
      nearLatestRef.current = true;
      setIsLoading(false);
    }
    if (!isOpen || !roadmapId || !nodeId || loadedSessionKeyRef.current === contextKey) {
      return () => { cancelled = true; };
    }
    setSessionError("");
    setIsSessionLoading(true);
    const fetchChatSession = async () => {
      try {
        const promise = AIService.getChatSession({
          contextId: nodeId,
          scope: EAIScope.NODE,
        });
        sessionRequestRef.current = { nodeId, roadmapId, promise };
        const response = await promise;

        if (cancelled) return;

        const dataResponse = response.result;

        if (!dataResponse?.id) {
          setSessionError("Couldn't load this conversation. Try again.");
          return;
        }

        setSession({ id: dataResponse.id, nodeId, roadmapId });
        loadedSessionKeyRef.current = contextKey;

        // Load chat history if exists
        if (dataResponse.messages && dataResponse.messages.length > 0) {
          const loadedMessages: Message[] = dataResponse.messages.filter((message) =>
            !(message.role === "ASSISTANT" && INITIAL_ASSISTANT_GREETINGS.has(message.content.trim())),
          ).map(
            (msg) => ({
              id: msg.id,
              role: msg.role === "USER" ? "user" : "assistant",
              content: msg.content,
              timestamp: new Date(msg.createdAt),
            }),
          );
          setMessages(loadedMessages);
        } else {
          setMessages([]);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Error fetching chat session:", error);
        setSessionError("Couldn't load this conversation. Check your connection and try again.");
      } finally {
        if (!cancelled) {
          sessionRequestRef.current = null;
          setIsSessionLoading(false);
        }
      }
    };

    fetchChatSession();
    return () => { cancelled = true; };
  }, [isOpen, roadmapId, nodeId, sessionLoadAttempt]);

  const handleSendMessage = async (
    promptValue = inputValue,
    retry?: { userMessageId: string; errorMessageId?: string },
  ) => {
    const prompt = promptValue.trim();
    if (!prompt || isLoading || outOfQuestions || sendLockRef.current || !roadmapId || !nodeId) return;
    nearLatestRef.current = true;
    setShowScrollLatest(false);
    sendLockRef.current = true;
    setIsLoading(true);
    setSessionError("");
    setCopyError("");

    const userMessage = retry
      ? messages.find((message) => message.id === retry.userMessageId)
      : undefined;
    const currentUserMessage: Message = userMessage ?? {
      id: crypto.randomUUID(), role: "user", content: prompt, timestamp: new Date(),
    };
    if (!retry) setMessages((previous) => [...previous, currentUserMessage]);
    if (retry?.errorMessageId) setMessages((previous) => previous.filter((message) => message.id !== retry.errorMessageId));
    setInputValue("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const isCurrentContext = () => contextRef.current.nodeId === nodeId
      && contextRef.current.roadmapId === roadmapId;

    try {
      let sessionId = session?.nodeId === nodeId && session.roadmapId === roadmapId
        ? session.id
        : null;
      if (!sessionId) {
        const pending = sessionRequestRef.current;
        const response = await (pending?.nodeId === nodeId && pending.roadmapId === roadmapId
          ? pending.promise
          : AIService.getChatSession({ contextId: nodeId, scope: EAIScope.NODE }));
        if (!isCurrentContext()) return;
        sessionId = response.result?.id ?? null;
        if (!sessionId) throw new Error("Chat session unavailable");
        setSession({ id: sessionId, nodeId, roadmapId });
        loadedSessionKeyRef.current = `${roadmapId}:${nodeId}`;
      }

      const response = await AIService.process({
        scope: EAIScope.NODE,
        mode: EAIMode.CHAT,
        userPrompt: prompt,
        options: { sessionId, roadmapId, nodeId },
      });
      if (!isCurrentContext()) return;
      const dataResponse = response.result?.data as NodeChatResponse | undefined;
      if (dataResponse?.quota && dataResponse.quota.limit >= 0) setQuota(dataResponse.quota);
      const answer = dataResponse?.messageResponse?.content;
      if (!answer) throw new Error("AI response was empty");
      setMessages((previous) => [...previous, {
        id: dataResponse.messageResponse.id || crypto.randomUUID(),
        role: "assistant", content: answer,
        timestamp: new Date(dataResponse.messageResponse.createdAt || Date.now()),
      }]);
    } catch (error) {
      if (!isCurrentContext()) return;
      const limit = chatLimitReached(error);
      if (limit) {
        setQuota({ limit: limit.limit, remaining: 0, resetAt: limit.resetAt });
        setMessages((previous) => previous.filter((message) => message.id !== currentUserMessage.id));
        setInputValue(prompt);
        return;
      }
      console.error("AI chat request failed", error);
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), role: "assistant",
        content: "I couldn't get an answer just now. Check your connection or AI Credit, then try again.",
        timestamp: new Date(), error: true, retryPrompt: prompt, retryMessageId: currentUserMessage.id,
      }]);
    } finally {
      sendLockRef.current = false;
      setIsLoading(false);
    }
  };

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const composing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
    if (event.key === "Enter" && !event.shiftKey && !composing) {
      event.preventDefault();
      void handleSendMessage();
    }
  };

  const handleLegacyKeyPress = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSendMessage();
    }
  };

  const handleConversationScroll = () => {
    const conversation = conversationRef.current;
    if (!conversation) return;
    const nearLatest = conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight < 96;
    nearLatestRef.current = nearLatest;
    setShowScrollLatest(!nearLatest);
  };

  const copyText = async (value: string, messageId?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyError("");
      setCopiedMessageId(messageId ?? null);
      setCopiedCode(!messageId);
      if (copiedTimeoutRef.current) window.clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = window.setTimeout(() => {
        setCopiedMessageId(null);
        setCopiedCode(false);
      }, 1800);
    } catch {
      setCopyError("Clipboard access is unavailable in this browser.");
    }
  };

  const handleConversationClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const copyCodeButton = target.closest<HTMLButtonElement>("button[data-copy-code]");
    if (!copyCodeButton) return;
    const code = copyCodeButton.closest(".ai-code-block")?.querySelector("code")?.textContent ?? "";
    void copyText(code);
  };

  const renderAssistantContent = (content: string) => DOMPurify.sanitize(
    aiMarkdown.parse(content, { async: false }),
    { FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "svg", "math"], FORBID_ATTR: ["style"] },
  );

  const regenerateMessage = (assistantMessageId: string) => {
    const assistantIndex = messages.findIndex((message) => message.id === assistantMessageId);
    const previousUserMessage = messages.slice(0, assistantIndex).reverse().find((message) => message.role === "user");
    if (!previousUserMessage) return;
    nearLatestRef.current = true;
    setMessages((previous) => previous.filter((message) => message.id !== assistantMessageId));
    void handleSendMessage(previousUserMessage.content, {
      userMessageId: previousUserMessage.id,
      errorMessageId: assistantMessageId,
    });
  };

  return (
    <>
      {isOpen && embedded && <section className="ai-chat-workspace" role="region" aria-label="StudyMap AI conversation">
        <header className="ai-chat-header">
          <div className="ai-chat-brand">
            <span className="ai-chat-avatar" aria-hidden="true"><FaRobot /></span>
            <span><strong>StudyMap AI</strong><small>Learning Assistant</small></span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close AI chat" title="Close panel" className="ai-chat-icon-button"><IoCloseSharp /></button>
        </header>

        <div className="ai-learning-context" aria-label="Learning context">
          <FaBookOpen aria-hidden="true" />
          <span><small>Learning context</small><strong>{roadmapLabel} <span aria-hidden="true">·</span> {contextLabel}</strong></span>
        </div>

        <div ref={conversationRef} className="ai-conversation" onScroll={handleConversationScroll} onClick={handleConversationClick} aria-live="polite">
          {isSessionLoading && <div className="ai-session-status" role="status">Loading your conversation…</div>}
          {sessionError && <div className="ai-session-error" role="alert"><p>{sessionError}</p><button type="button" onClick={() => setSessionLoadAttempt((attempt) => attempt + 1)}>Retry loading</button></div>}

          {isWelcomeState && !isSessionLoading && !sessionError && <div className="ai-welcome-state">
            <LearningAssistantMascot variant="welcome" />
            <h2>How can I help you learn?</h2>
            <p>Your personal AI learning companion. Let&apos;s explore {contextLabel} together.</p>
            <div className="ai-suggested-prompts" aria-label="Suggested prompts">
              {[
                { title: "Explain this lesson", description: "Understand the main ideas", prompt: "Explain this lesson", icon: FaLightbulb },
                { title: "Summarize key points", description: "Review the essentials", prompt: "Summarize the key points in this lesson", icon: FaListUl },
                { title: "Give me an example", description: "Connect the idea to practice", prompt: "Give me a practical example from this lesson", icon: FaRegLightbulb },
                { title: "Test my understanding", description: "Check what you remember", prompt: "Test my understanding of this lesson with a question", icon: FaQuestion },
              ].map(({ title, description, prompt, icon: Icon }) => <button key={title} type="button" disabled={outOfQuestions} onClick={() => { nearLatestRef.current = true; void handleSendMessage(prompt); }} className="ai-suggested-prompt">
                <Icon aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span>
              </button>)}
            </div>
          </div>}

          {messages.map((message, index) => {
            const latestAssistantId = [...messages].reverse().find((item) => item.role === "assistant" && !item.error)?.id;
            return <article key={message.id} className={`ai-message ai-message--${message.role}${message.error ? " ai-message--error" : ""}`}>
              {message.role === "assistant" && <span className="ai-message-avatar" aria-hidden="true"><FaRobot /></span>}
              <div className="ai-message-content">
                {message.role === "user" ? <p className="ai-user-text">{message.content}</p> : message.error ? <p>{message.content}</p> : <div className="ai-markdown" dangerouslySetInnerHTML={{ __html: renderAssistantContent(message.content) }} />}
                {message.error && message.retryPrompt && <button type="button" className="ai-message-action" disabled={outOfQuestions} onClick={() => { nearLatestRef.current = true; void handleSendMessage(message.retryPrompt, { userMessageId: message.retryMessageId ?? "", errorMessageId: message.id }); }}>Retry answer</button>}
                {message.role === "assistant" && !message.error && <div className="ai-message-actions">
                  <button type="button" className="ai-message-action" onClick={() => void copyText(message.content, message.id)} aria-label="Copy response">{copiedMessageId === message.id ? <FaCheck /> : <FaCopy />}{copiedMessageId === message.id ? "Copied" : "Copy"}</button>
                  {message.id === latestAssistantId && <button type="button" className="ai-message-action" disabled={isLoading || outOfQuestions} onClick={() => regenerateMessage(message.id)} aria-label="Regenerate response"><FaRedoAlt />Regenerate</button>}
                </div>}
                {message.role === "assistant" && !message.error && index === messages.length - 1 && <span className="ai-sr-status" role="status">{copiedMessageId === message.id ? "Response copied" : ""}</span>}
              </div>
            </article>;
          })}

          {isLoading && <div className="ai-thinking" role="status"><span className="ai-thinking-avatar" aria-hidden="true"><FaRobot /></span><div><LoadingDots /><small>Thinking…</small></div></div>}
          {copyError && <p className="ai-inline-status" role="status">{copyError}</p>}
          {copiedCode && <p className="ai-sr-status" role="status">Code copied</p>}
          {showScrollLatest && <button type="button" className="ai-scroll-latest" onClick={() => scrollToLatest()}><FaArrowDown aria-hidden="true" /> Scroll to latest</button>}
          <div ref={messagesEndRef} />
        </div>

        <footer className="ai-composer-footer">
          {quotaStatus}
          <div className="ai-composer">
            <textarea ref={textareaRef} rows={1} value={inputValue}
              onChange={(event) => { setInputValue(event.target.value); event.target.style.height = "auto"; event.target.style.height = `${Math.min(event.target.scrollHeight, 144)}px`; }}
              onKeyDown={handleComposerKeyDown} placeholder="Ask anything about this lesson..."
              aria-label="Ask anything about this lesson" disabled={isLoading || Boolean(sessionError) || outOfQuestions} />
            <button type="button" onClick={() => { nearLatestRef.current = true; void handleSendMessage(); }} disabled={!inputValue.trim() || isLoading || Boolean(sessionError) || outOfQuestions} aria-label="Send message" title="Send message"><IoSend /></button>
          </div>
          <p className="ai-disclaimer">AI can make mistakes. Always verify important information.</p>
          <span className="ai-sr-status" role="status">{copiedCode ? "Code copied" : copiedMessageId ? "Response copied" : ""}</span>
        </footer>
      </section>}

      {isOpen && !embedded && (
        <div
          className={`${embedded ? "h-full w-full rounded-none border-0" : "h-[min(600px,80vh)] w-[min(400px,calc(100vw-2rem))] rounded-2xl border"} bg-[var(--surface)] text-[var(--foreground)] shadow-lg flex flex-col transition-all duration-300 ease-in-out overflow-hidden border-ink-200`}
          role="region"
          aria-label="AI chat conversation"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-ink-900">
            <div className="flex items-center gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-4 h-4 text-white"
              >
                <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
              </svg>
              <span className="text-white font-medium text-sm">
                AI Assistant
              </span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close AI chat"
              className="p-1 rounded-full hover:bg-white/20 transition-colors"
            >
              <IoCloseSharp className="w-4 h-4 text-white" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-ink-50">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                    message.role === "user"
                      ? "bg-ink-900 text-white rounded-br-sm"
                      : "bg-white text-ink-800 shadow-sm border border-ink-100 rounded-bl-sm"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div
                      className="text-xs whitespace-pre-wrap break-words [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-purple-600 [&_a]:underline"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(message.content),
                      }}
                    />
                  ) : (
                    <p className="text-xs whitespace-pre-wrap break-words">
                      {message.content}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white rounded-2xl rounded-bl-sm px-3 py-2 shadow-sm border border-ink-100">
                  <LoadingDots />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-2 border-t border-ink-200 bg-white">
            {quotaStatus}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleLegacyKeyPress}
                placeholder="Ask a question..."
                className="flex-1 px-3 py-1.5 border border-ink-300 rounded-full focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-xs"
                disabled={isLoading || outOfQuestions}
              />
              <button
                onClick={() => void handleSendMessage()}
                disabled={!inputValue.trim() || isLoading || outOfQuestions}
                className="p-1.5 border border-ink-900 text-ink-900 rounded-full hover:bg-ink-900 hover:text-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <IoSend className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
