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
  nodeContent,
}: AIChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const roadmapId = useAppSelector((state) => state.roadmap.view.roadmapId);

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

  // Fetch chat session when panel opens
  useEffect(() => {
    const fetchChatSession = async () => {
      if (!isOpen || !roadmapId || !nodeId) return;

      try {
        console.log(
          "Attempting to fetch chat session for nodeId:",
          nodeId + " and scope: " + EAIScope.NODE,
        );
        const response = await AIService.getChatSession({
          contextId: nodeId,
          scope: EAIScope.NODE,
        });

        console.log("Chat session response:", response);

        const dataResponse = response.result;

        if (!dataResponse) {
          toast.error("Failed to load chat session. Please try again.");
          return;
        }

        setSessionId(dataResponse.id);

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
      }
    };

    fetchChatSession();
  }, [isOpen, roadmapId, nodeId]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue.trim(),
      timestamp: new Date(),
    };

    // avoid error
    console.log("Node ID:", nodeId);
    console.log("Node Content:", nodeContent);

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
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
        const dataResponse = response.result?.data as
          | NodeChatResponse
          | undefined;
        if (dataResponse?.messageResponse?.content) {
          aiResponse.content = dataResponse.messageResponse.content;
        } else {
          aiResponse.content = "An error occurred. Please try again.";
        }

        setMessages((prev) => [...prev, aiResponse]);
      }
    } catch (error) {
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
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask a question..."
                className="flex-1 px-3 py-1.5 border border-ink-300 rounded-full focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-xs"
                disabled={isLoading}
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading}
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
