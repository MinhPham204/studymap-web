import { useState, useRef, useEffect } from "react";
import { IoCloseSharp, IoSend } from "react-icons/io5";
import { AIService } from "../../../../../service/ai.service";
import { useAppSelector } from "../../../../../store/hooks";
import { LoadingDots } from "../../../../../components/Spinner/Spinner";
import {
  EAIScope,
  EAIMode,
  type NodeChatResponse,
} from "../../../../../types/dto/ai.dto";
import { toast } from "react-toastify";
import DOMPurify from "dompurify";
import { aiCreditApi, chatLimitReached, formatResetTime, type ChatQuota } from "../../../../ai-credit/ai-credit";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type AIChatPanelProps = {
  isOpen: boolean;
  onClose: () => void;
  nodeId: string;
  nodeContent?: string;
};

export default function AIChatPanel({
  isOpen,
  onClose,
  nodeId,
}: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  // Questions left today, from the server. null until known or when the daily limit is off.
  const [quota, setQuota] = useState<ChatQuota | null>(null);
  const [session, setSession] = useState<{
    id: string;
    nodeId: string;
    roadmapId: string;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const roadmapId = useAppSelector((state) => state.roadmap.view.roadmapId);
  const sessionRequestRef = useRef<{
    nodeId: string;
    roadmapId: string;
    promise: ReturnType<typeof AIService.getChatSession>;
  } | null>(null);
  const contextRef = useRef({ nodeId, roadmapId, isOpen });
  contextRef.current = { nodeId, roadmapId, isOpen };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // The daily budget belongs to the user, so it is read once per opening, independent of the node.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await aiCreditApi.getChatQuota();
        const next = response?.result;
        if (!cancelled && next && next.limit >= 0) setQuota(next);
      } catch {
        // The counter is a convenience; chatting works without it.
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  // Out of questions until the reset time; after it the server decides again.
  const outOfQuestions = !!quota && quota.limit >= 0 && quota.remaining <= 0
    && (!quota.resetAt || Date.parse(quota.resetAt) > Date.now());

  // Fetch chat session when panel opens
  useEffect(() => {
    let cancelled = false;
    setSession(null);
    setMessages([]);
    const fetchChatSession = async () => {
      if (!isOpen || !roadmapId || !nodeId) return;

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
          toast.error("Failed to load chat session. Please try again.");
          return;
        }

        setSession({ id: dataResponse.id, nodeId, roadmapId });

        // Load chat history if exists
        if (dataResponse.messages && dataResponse.messages.length > 0) {
          const loadedMessages: Message[] = dataResponse.messages.map(
            (msg) => ({
              id: msg.id,
              role: msg.role === "USER" ? "user" : "assistant",
              content: msg.content,
              timestamp: new Date(msg.createdAt),
            }),
          );
          setMessages(loadedMessages);
        } else {
          // Reset to default greeting if no history
          setMessages([
            {
              id: "1",
              role: "assistant",
              content: "Hello! How can I help you?",
              timestamp: new Date(),
            },
          ]);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Error fetching chat session:", error);
        // Reset to default greeting on error
        setMessages([
          {
            id: "1",
            role: "assistant",
            content: "Hello! How can I help you?",
            timestamp: new Date(),
          },
        ]);
      } finally {
        if (!cancelled) sessionRequestRef.current = null;
      }
    };

    fetchChatSession();
    return () => { cancelled = true; };
  }, [isOpen, roadmapId, nodeId]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || outOfQuestions || !roadmapId || !nodeId) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue.trim(),
      timestamp: new Date(),
    };

    setIsLoading(true);
    const isCurrentContext = () => contextRef.current.nodeId === nodeId
      && contextRef.current.roadmapId === roadmapId && contextRef.current.isOpen;

    try {
      let sessionId = session?.nodeId === nodeId && session.roadmapId === roadmapId
        ? session.id
        : null;
      if (!sessionId) {
        const pending = sessionRequestRef.current;
        const response = await (pending?.nodeId === nodeId && pending.roadmapId === roadmapId
          ? pending.promise
          : AIService.getChatSession({
          contextId: nodeId,
          scope: EAIScope.NODE,
        }));
        if (!isCurrentContext()) return;
        sessionId = response.result?.id ?? null;
        if (!sessionId) {
          toast.error("Failed to load chat session. Please try again.");
          return;
        }
        setSession({ id: sessionId, nodeId, roadmapId });
      }
      setMessages((prev) => [...prev, userMessage]);
      setInputValue("");
      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: ``,
        timestamp: new Date(),
      };
      if (roadmapId === null) {
        aiResponse.content = "An error occurred. Please try again.";
      } else {
        // Call the new /ai API endpoint with sessionId
        const request = {
          scope: EAIScope.NODE,
          mode: EAIMode.CHAT,
          userPrompt: userMessage.content,
          options: {
            sessionId,
            roadmapId,
            nodeId,
          },
        };
        const response = await AIService.process(request);
        if (!isCurrentContext()) return;
        const dataResponse = response.result?.data as
          | NodeChatResponse
          | undefined;
        if (dataResponse?.quota && dataResponse.quota.limit >= 0) setQuota(dataResponse.quota);
        if (dataResponse?.messageResponse?.content) {
          aiResponse.content = dataResponse.messageResponse.content;
        } else {
          aiResponse.content = "An error occurred. Please try again.";
        }

        setMessages((prev) => [...prev, aiResponse]);
      }
    } catch (error) {
      if (!isCurrentContext()) return;
      const limit = chatLimitReached(error);
      if (limit) {
        // Not an error of the chat: today's budget is spent. Keep the history, give the question back to the user.
        setQuota({ limit: limit.limit, remaining: 0, resetAt: limit.resetAt });
        setMessages((prev) => prev.filter((message) => message.id !== userMessage.id));
        setInputValue(userMessage.content);
        return;
      }
      console.error("Error:", error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Sorry, an unexpected error occurred.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className={`w-[400px] h-[600px] bg-white shadow-lg flex flex-col transition-all duration-300 
        ease-in-out rounded-2xl overflow-hidden border border-ink-200`}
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
            {outOfQuestions ? (
              <p role="status" className="px-1 pb-2 text-[11px] text-ink-700" data-testid="chat-quota-exhausted">
                You have used all {quota?.limit} questions for today. You can ask again at {formatResetTime(quota?.resetAt)}.
              </p>
            ) : quota && quota.limit >= 0 ? (
              <p className="px-1 pb-1 text-[11px] text-ink-500" data-testid="chat-quota">
                {quota.remaining} of {quota.limit} questions left today
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask a question..."
                className="flex-1 px-3 py-1.5 border border-ink-300 rounded-full focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-xs"
                disabled={isLoading || outOfQuestions}
              />
              <button
                onClick={handleSendMessage}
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
