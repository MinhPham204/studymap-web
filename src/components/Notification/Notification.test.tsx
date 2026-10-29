import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Notification from "./Notification";
import { notificationService } from "../../service/notification.service";
import type { NotificationPushEvent } from "../../service/notification-sse.service";

const sse = vi.hoisted(() => ({ onNotification: undefined as ((event: NotificationPushEvent) => void) | undefined }));
const auth = vi.hoisted(() => ({ authenticated: true, subject: "s1" }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => ({ initialized: true, keycloak: auth }) }));
vi.mock("../../hooks/useNotificationSSE.hook", () => ({ useNotificationSSE: (options: { onNotification?: (event: NotificationPushEvent) => void }) => {
  sse.onNotification = options.onNotification;
  return { isConnected: true };
} }));
vi.mock("../../service/notification.service", () => ({ notificationService: {
  getNotifications: vi.fn(), markAsRead: vi.fn(), markAsUnread: vi.fn(), markAllAsRead: vi.fn(),
} }));
// Test the actual bell and navigation independently of toast animation/timers.
vi.mock("react-toastify", () => ({ Bounce: {}, ToastContainer: () => null, toast: vi.fn() }));

const event: NotificationPushEvent = { notificationId: "n1", receiverId: "s1", title: "New class announcement", content: "Open your class to read the announcement.", eventType: "CLASS_ANNOUNCEMENT", createdAt: "2026-10-22T00:00:00Z", referenceType: "CLASS", referenceId: "class-1" };
function Destination() { const location = useLocation(); return <h1>{location.pathname}{location.hash}</h1>; }
function TestRouter() {
  return <MemoryRouter><Routes><Route path="/" element={<Notification />} />
    <Route path="/classes/:classId" element={<Destination />} /></Routes></MemoryRouter>;
}
function open() { return render(<TestRouter />); }
beforeEach(() => {
  vi.resetAllMocks();
  sse.onNotification = undefined;
  auth.authenticated = true; auth.subject = "s1";
  vi.mocked(notificationService.getNotifications).mockResolvedValue({ code: 1000, result: {
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 10, first: true, last: true,
  } });
  vi.mocked(notificationService.markAsRead).mockResolvedValue({ code: 1000 });
});
afterEach(cleanup);
describe("class notification navigation", () => {
  it("opens the allocation anchor from a version or schedule notification", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.({ ...event, referenceType: "CLASS_ALLOCATION", referenceId: "class-1:allocation-1" }); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1#allocation-allocation-1" });
  });
  it("opens the authorized class announcements route from a persisted inbox item", async () => {
    vi.mocked(notificationService.getNotifications).mockResolvedValue({ code: 1000, result: {
      content: [{ id: "n1", title: event.title, content: event.content, sender: "roadmap-service", receiver: "s1", channel: "SYSTEM", read: false, readAt: null, createdAt: event.createdAt, referenceId: "class-1", referenceType: "CLASS" }],
      totalElements: 1, totalPages: 1, number: 0, size: 10, first: true, last: true,
    } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1#announcements" });
    expect(notificationService.markAsRead).toHaveBeenCalledWith("n1");
  });
  it("opens a class from a new SSE event and does not duplicate an event", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.(event); sse.onNotification?.(event); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findAllByText(event.title)).toHaveLength(1);
    fireEvent.click(screen.getByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1#announcements" });
  });
  it("opens the exact class learning alert from SSE", async () => {
    open(); await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    const id = "a".repeat(64);
    await act(async () => { sse.onNotification?.({ ...event, referenceType: "CLASS_LEARNING_ALERT", referenceId: `class-1:${id}`, eventType: "CLASS_LEARNING_ALERT" }); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" })); fireEvent.click(await screen.findByText(event.title));
    await screen.findByRole("heading", { name: `/classes/class-1#learning-alert-${id}` });
  });
  it("ignores SSE events for a different authenticated user", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.({ ...event, receiverId: "s2" }); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("No notifications yet")).toBeTruthy();
    expect(screen.queryByText(event.title)).toBeNull();
  });
  it("keeps a live notification when the initial inbox response arrives later", async () => {
    let finish!: (value: Awaited<ReturnType<typeof notificationService.getNotifications>>) => void;
    vi.mocked(notificationService.getNotifications).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    open();
    await act(async () => { sse.onNotification?.(event); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText(event.title)).toBeTruthy();
    await act(async () => { finish({ code: 1000, result: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10, first: true, last: true } }); });
    expect(screen.getByText(event.title)).toBeTruthy();
  });
  it("clears the previous user's inbox and ignores a stale response after switching identity", async () => {
    let finish!: (value: Awaited<ReturnType<typeof notificationService.getNotifications>>) => void;
    vi.mocked(notificationService.getNotifications).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const view = open();
    await act(async () => { sse.onNotification?.(event); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText(event.title)).toBeTruthy();
    auth.subject = "s2";
    view.rerender(<TestRouter />);
    await screen.findByText("No notifications yet");
    await act(async () => { finish({ code: 1000, result: { content: [{ id: "old", title: "Previous user message", content: "Old content", sender: "roadmap-service", receiver: "s1", channel: "SYSTEM", read: false, readAt: null, createdAt: event.createdAt }], totalElements: 1, totalPages: 1, number: 0, size: 10, first: true, last: true } }); });
    expect(screen.queryByText("Previous user message")).toBeNull();
    expect(screen.queryByText(event.title)).toBeNull();
  });
});
