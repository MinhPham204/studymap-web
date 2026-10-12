import { useState, useEffect, useRef } from "react";
import { FaCommentDots } from "react-icons/fa";
import ChatPanel from "./ChatPanel";
import type { MessageChatRTC } from "../../hooks/useWebRTC";

interface ChatIconProps {
  message: MessageChatRTC[];
  onSendMessage: (message: string) => void;
}

function ChatIcon({ message, onSendMessage }: ChatIconProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastReadTimeRef = useRef<number>(Date.now());

  // Count unread messages: iterate from newest to oldest, stop when message time <= lastReadTime
  useEffect(() => {
    if (!isOpen) {
      let count = 0;
      // Iterate from the end (newest) to the beginning
      for (let i = message.length - 1; i >= 0; i--) {
        if (message[i].time > lastReadTimeRef.current) {
          count++;
        } else {
          // Stop counting when we hit a message we've already read
          break;
        }
      }
      setUnreadCount(count);
    } else {
      // When chat is opened, update lastReadTime to current time
      lastReadTimeRef.current = Date.now();
      setUnreadCount(0);
    }
  }, [message, isOpen]);

  const toggleChat = () => {
    setIsOpen(!isOpen);
  };

  return (
    <>
      {/* Chat Icon - Fixed position on the left side of the editor */}
      <button
        onClick={toggleChat}
        className="fixed left-4 top-1/2 -translate-y-1/2 z-50 p-3 border border-ink-900 text-ink-900 bg-white rounded-full shadow-lg hover:bg-ink-900 hover:text-white transition-colors duration-200"
        title="Chat"
      >
        <FaCommentDots className="w-5 h-5" />
        {/* Red dot notification for unread messages */}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Chat Panel */}
      {isOpen && (
        <ChatPanel
          messages={message}
          onSendMessage={onSendMessage}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

export default ChatIcon;
