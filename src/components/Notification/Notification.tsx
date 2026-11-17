import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { FaBell } from "react-icons/fa";
import { IoCheckmarkDone } from "react-icons/io5";
import { FiInfo, FiCheckCircle, FiAlertTriangle, FiCheck, FiCircle, FiChevronDown, FiChevronRight } from "react-icons/fi";
import { useKeycloak } from "../../lib/keycloak-provider";
import { useNavigate } from "react-router-dom";
import { Bounce, ToastContainer, toast } from "react-toastify";
import {
  notificationService,
  type NotificationResponse,
} from "../../service/notification.service";
import { useNotificationSSE } from "../../hooks/useNotificationSSE.hook";
import type { NotificationPushEvent } from "../../service/notification-sse.service";

export interface NotificationItem {
  id: string;
  type: "info" | "success" | "warning";
  title: string;
  message: string;
  time: string;
  read: boolean;
  referenceId?: string;
  referenceType?: string;
  eventType?: string;
}

const REALTIME_NOTIFICATION_TOAST_CONTAINER_ID = "realtime-notification-toast";

function getRelativeTime(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHour < 24) return `${diffHour} hour${diffHour > 1 ? "s" : ""} ago`;
  if (diffDay < 30) return `${diffDay} day${diffDay > 1 ? "s" : ""} ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function mapChannelToType(channel: string): "info" | "success" | "warning" {
  switch (channel) {
    case "SUCCESS":
      return "success";
    case "WARNING":
      return "warning";
    default:
      return "info";
  }
}

// Persisted inbox rows do not carry the event type, so Community kinds fall back to their fixed titles.
function mapCommunityType(eventType: string | undefined, title: string): "info" | "success" | "warning" {
  if (eventType) return mapEventTypeToToastType(eventType);
  if (/was rejected$/i.test(title)) return "warning";
  if (/was (approved|accepted)$/i.test(title)) return "success";
  return "info";
}

function mapEventTypeToToastType(
  eventType?: string,
): "info" | "success" | "warning" {
  switch (eventType) {
    case "ROADMAP_COMPLETED":
    case "COMMUNITY_POST_APPROVED":
    case "COMMUNITY_REPLY_ACCEPTED":
      return "success";
    case "AI_ROADMAP_GENERATION_FAILED":
    case "COMMUNITY_POST_REJECTED":
      return "warning";
    default:
      return "info";
  }
}

function mapToNotificationItem(n: NotificationResponse): NotificationItem {
  return {
    id: n.id,
    type: n.referenceType === "COMMUNITY_POST" || n.eventType?.startsWith("COMMUNITY_")
      ? mapCommunityType(n.eventType, n.title)
      : mapChannelToType(n.channel),
    title: n.title,
    message: n.content,
    time: getRelativeTime(n.createdAt),
    read: n.read,
    referenceId: n.referenceId,
    referenceType: n.referenceType,
    eventType: n.eventType,
  };
}

function getNavigationRoute(
  referenceType?: string,
  referenceId?: string,
): string | null {
  if (!referenceId || !referenceType) return null;

  if (referenceType === "ROADMAP") {
    return `/roadmap/${referenceId}`;
  }
  if (referenceType === "CLASS") {
    return `/classes/${encodeURIComponent(referenceId)}#announcements`;
  }
  if (referenceType === "COMMUNITY_POST") {
    return `/community/posts/${encodeURIComponent(referenceId)}`;
  }

  return null;
}

const typeIcon = {
  info: <FiInfo className="w-4 h-4 text-primary-500" />,
  success: <FiCheckCircle className="w-4 h-4 text-emerald-500" />,
  warning: <FiAlertTriangle className="w-4 h-4 text-amber-500" />,
};

const typeDot = {
  info: "bg-primary-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
};

function Notification() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [panelPos, setPanelPos] = useState({ top: 0, right: 0 });
  const { keycloak, initialized } = useKeycloak();
  const currentUserId = keycloak.subject ?? keycloak.tokenParsed?.sub;
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = useCallback(async () => {
    const prev = notifications;
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    try {
      await notificationService.markAllAsRead();
    } catch {
      setNotifications(prev);
    }
  }, [notifications]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    try {
      await notificationService.markAsRead(id);
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: false } : n)),
      );
    }
  }, []);

  const markAsUnread = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: false } : n)),
    );
    try {
      await notificationService.markAsUnread(id);
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      );
    }
  }, []);

  const handleNotificationClick = useCallback(
    (item: NotificationItem) => {
      if (!item.read) {
        void markAsRead(item.id);
      }

      const route = getNavigationRoute(item.referenceType, item.referenceId);
      if (route) {
        navigate(route);
        setOpen(false);
      }
    },
    [markAsRead, navigate],
  );

  const handleViewAllNotifications = useCallback(() => {
    setOpen(false);
    navigate("/account/activity");
  }, [navigate]);

  const handleSSENotification = useCallback((event: NotificationPushEvent) => {
    const currentUserId = keycloak.subject ?? keycloak.tokenParsed?.sub;
    if (!currentUserId || event.receiverId !== currentUserId) {
      return;
    }

    const toastType = mapEventTypeToToastType(event.eventType);
    let shouldShowToast = false;

    setNotifications((prev) => {
      const isDuplicate = prev.some((n) => n.id === event.notificationId);
      if (isDuplicate) {
        return prev;
      }

      shouldShowToast = true;
      const newItem: NotificationItem = {
        id: event.notificationId,
        type: toastType,
        title: event.title,
        message: event.content,
        time: getRelativeTime(event.createdAt),
        read: false,
        referenceId: event.referenceId,
        referenceType: event.referenceType,
        eventType: event.eventType,
      };

      return [newItem, ...prev];
    });

    if (!shouldShowToast) {
      return;
    }

    const route = getNavigationRoute(event.referenceType, event.referenceId);
    toast(event.title, {
      toastId: event.notificationId,
      type: toastType,
      containerId: REALTIME_NOTIFICATION_TOAST_CONTAINER_ID,
      transition: Bounce,
      autoClose: 4500,
      pauseOnHover: true,
      closeOnClick: false,
      draggable: true,
      render: (
        <div className="flex flex-col gap-1">
          <span className="font-semibold text-sm">{event.title}</span>
          {event.content ? (
            <span className="text-xs leading-5 text-ink-600">{event.content}</span>
          ) : null}
        </div>
      ),
      onClick: () => {
        void markAsRead(event.notificationId);
        if (route) {
          navigate(route);
        }
      },
    });
  }, [keycloak.subject, keycloak.tokenParsed?.sub, markAsRead, navigate]);

  useNotificationSSE({ onNotification: handleSSENotification });

  useEffect(() => {
    let active = true;
    setNotifications([]);
    setExpandedIds(new Set());
    if (!initialized || !keycloak.authenticated || !currentUserId) return;

    notificationService
      .getNotifications({ page: 0, size: 10 })
      .then((res) => {
        if (!active) return;
        const items = (res.result?.content ?? []).filter(n => n.receiver === currentUserId).map(mapToNotificationItem);
        setNotifications(current => {
          const liveIds = new Set(current.map(n => n.id));
          return [...current, ...items.filter(n => !liveIds.has(n.id))];
        });
      })
      .catch(() => {
        // silently fail – keep empty list
      });
    return () => { active = false; };
  }, [initialized, keycloak.authenticated, currentUserId]);

  const updatePosition = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setPanelPos({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("resize", updatePosition);
      window.addEventListener("scroll", updatePosition, true);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  const handleToggle = () => {
    if (!open) updatePosition();
    setOpen(!open);
  };

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  return (
    <>
      <ToastContainer
        containerId={REALTIME_NOTIFICATION_TOAST_CONTAINER_ID}
        position="top-right"
        autoClose={4500}
        newestOnTop
        closeOnClick={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />

      {/* Bell trigger */}
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="relative p-2 rounded-full hover:bg-black/5 transition-colors"
        aria-label="Notifications"
      >
        <FaBell className="h-[18px] w-[18px] text-black" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
        )}
      </button>

      {/* Dropdown panel - portalled to body */}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{ top: panelPos.top, right: panelPos.right }}
            className="fixed w-[360px] bg-white rounded-xl shadow-lg shadow-black/8 border border-ink-100 z-[9999] animate-fade-in-down overflow-hidden"
          >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-ink-900">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="text-[11px] font-medium bg-primary-50 text-primary-600 px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1 text-xs text-ink-400 hover:text-primary-500 transition-colors"
              >
                <IoCheckmarkDone className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* Notification list */}
          <div className="max-h-[380px] overflow-y-auto scrollbar-hide">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-ink-400">
                <FaBell className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-sm">No notifications yet</p>
              </div>
            ) : (
              notifications.map((item) => {
                const isExpanded = expandedIds.has(item.id);
                return (
                <div
                  key={item.id}
                  className={`group w-full text-left flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-ink-50 ${
                    !item.read ? "bg-primary-50/40" : ""
                  }`}
                >
                  {/* Icon */}
                  <div className="mt-0.5 shrink-0 cursor-pointer" onClick={() => handleNotificationClick(item)}>{typeIcon[item.type]}</div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-sm leading-tight ${!item.read ? "font-semibold text-ink-900" : "font-medium text-ink-700"}`}
                        onClick={() => handleNotificationClick(item)}
                      >
                        {item.title}
                      </p>
                      {!item.read && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${typeDot[item.type]}`}
                        />
                      )}
                    </div>
                    <p
                      className={`text-xs text-ink-500 mt-0.5 ${isExpanded ? "" : "line-clamp-1"}`}
                      onClick={() => handleNotificationClick(item)}
                    >
                      {item.message}
                    </p>
                    <p className="text-[11px] text-ink-400 mt-1">
                      {item.time}
                    </p>
                  </div>

                  {/* Expand/collapse button */}
                  <button
                    title={isExpanded ? "Collapse" : "Expand"}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(item.id);
                    }}
                    className="mt-0.5 shrink-0 rounded p-0.5 hover:bg-ink-200 transition-colors"
                  >
                    {isExpanded ? (
                      <FiChevronDown className="w-3.5 h-3.5 text-ink-400" />
                    ) : (
                      <FiChevronRight className="w-3.5 h-3.5 text-ink-400" />
                    )}
                  </button>

                  {/* Per-item read/unread toggle */}
                  <button
                    title={item.read ? "Mark as unread" : "Mark as read"}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.read) {
                        markAsUnread(item.id);
                      } else {
                        markAsRead(item.id);
                      }
                    }}
                    className="mt-0.5 shrink-0 rounded p-0.5 hover:bg-ink-200 transition-colors"
                  >
                    {item.read ? (
                      <FiCircle className="w-3.5 h-3.5 text-ink-300 hover:text-primary-500" />
                    ) : (
                      <FiCheck className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                  </button>
                </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-ink-100 px-5 py-3">
              <button
                onClick={handleViewAllNotifications}
                className="w-full text-center text-xs font-medium text-primary-500 hover:text-primary-600 transition-colors"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>,
          document.body,
        )}
    </>
  );
}

export default Notification;
