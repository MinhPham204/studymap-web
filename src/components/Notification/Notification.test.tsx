import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Notification from "./Notification";
import { getNavigationRoute } from "./notification-navigation";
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
function Destination() { const location = useLocation(); return <h1>{location.pathname}{location.search}{location.hash}</h1>; }
function TestRouter() {
  return <MemoryRouter><Routes><Route path="/" element={<Notification />} />
    <Route path="/classes/:classId" element={<Destination />} />
    <Route path="/community/posts/:postId" element={<Destination />} /></Routes></MemoryRouter>;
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

it("keeps all allocation identifiers in an encoded notification link", () => {
  expect(getNavigationRoute("CLASS_ALLOCATION", JSON.stringify({ classId: "class /A", allocationId: "allocation:1", roadmapId: "roadmap/B" })))
    .toBe("/roadmap/roadmap%2FB?classId=class%20%2FA&allocationId=allocation%3A1");
  expect(getNavigationRoute("CLASS_ALLOCATION", "not-json")).toBeNull();
  expect(getNavigationRoute("CLASS_ALLOCATION", JSON.stringify({ roadmapId: "roadmap" }))).toBeNull();
});
it("opens an assignment review in its original allocation and activity", () => {
  expect(getNavigationRoute("ASSIGNMENT_REVIEW", JSON.stringify({
    roadmapId: "roadmap/1", assignmentId: "assignment-1", allocationId: "class-allocation", logicalActivityId: "original-position",
  }))).toBe("/roadmap/roadmap%2F1/assignments/assignment-1/submit?allocationId=class-allocation&logicalActivityId=original-position");
});

afterEach(cleanup);
describe("class notification navigation", () => {
  it("opens the authorized class announcements route from a persisted inbox item", async () => {
    vi.mocked(notificationService.getNotifications).mockResolvedValue({ code: 1000, result: {
      content: [{ id: "n1", title: event.title, content: event.content, sender: "roadmap-service", receiver: "s1", channel: "SYSTEM", read: false, readAt: null, createdAt: event.createdAt, referenceId: "class-1", referenceType: "CLASS" }],
      totalElements: 1, totalPages: 1, number: 0, size: 10, first: true, last: true,
    } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1?section=announcements" });
    expect(notificationService.markAsRead).toHaveBeenCalledWith("n1");
  });
  it("opens a class from a new SSE event and does not duplicate an event", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.(event); sse.onNotification?.(event); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findAllByText(event.title)).toHaveLength(1);
    fireEvent.click(screen.getByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1?section=announcements" });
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
describe("community notifications", () => {
  const community = (over: Partial<NotificationPushEvent> = {}): NotificationPushEvent => ({
    notificationId: "c1", receiverId: "s1", title: "New reply on your post", content: "Binh replied to your post.",
    eventType: "COMMUNITY_REPLY_ON_POST", createdAt: new Date().toISOString(), referenceId: "post 1", referenceType: "COMMUNITY_POST", ...over,
  });
  const persisted = (title: string) => ({ code: 1000, result: {
    content: [{ id: "p1", title, content: "x", sender: "roadmap-service", receiver: "s1", channel: "SYSTEM", read: false, readAt: null,
      createdAt: new Date().toISOString(), referenceId: "post-9", referenceType: "COMMUNITY_POST" }],
    totalElements: 1, totalPages: 1, number: 0, size: 10, first: true, last: true,
  } });
  it("opens the post from a persisted inbox item and marks it read", async () => {
    vi.mocked(notificationService.getNotifications).mockResolvedValue(persisted("New reply on your post") as never);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText("New reply on your post"));
    await screen.findByRole("heading", { name: "/community/posts/post-9" });
    expect(notificationService.markAsRead).toHaveBeenCalledWith("p1");
  });
  it("opens an encoded post route from a live event", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.(community()); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText("New reply on your post"));
    await screen.findByRole("heading", { name: "/community/posts/post%201" });
  });
  it("shows rejection as a warning and approval as success, live and after reload", async () => {
    vi.mocked(notificationService.getNotifications).mockResolvedValue(persisted("Your post was rejected") as never);
    const view = open();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    await screen.findByText("Your post was rejected");
    expect(document.querySelector(".bg-amber-500")).not.toBeNull();
    cleanup();
    vi.mocked(notificationService.getNotifications).mockResolvedValue(persisted("Your post was approved") as never);
    render(<TestRouter />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    await screen.findByText("Your post was approved");
    expect(document.querySelector(".bg-emerald-500")).not.toBeNull();
    cleanup();
    void view;
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.(community({ notificationId: "c2", title: "Your edit was rejected", eventType: "COMMUNITY_POST_REJECTED" })); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    await screen.findByText("Your edit was rejected");
    expect(document.querySelector(".bg-amber-500")).not.toBeNull();
  });
  it("keeps roadmap and class notifications unchanged", async () => {
    open();
    await waitFor(() => expect(notificationService.getNotifications).toHaveBeenCalled());
    await act(async () => { sse.onNotification?.(event); });
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(await screen.findByText(event.title));
    await screen.findByRole("heading", { name: "/classes/class-1?section=announcements" });
  });
});
