import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassAnnouncements from "./ClassAnnouncements";
import { classroomService, type ClassAnnouncement } from "./class.service";

vi.mock("./class.service", () => ({
  classroomService: { announcements: vi.fn(), groups: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn() },
  classError: (e: Error) => e.message,
}));
const item: ClassAnnouncement = { announcementId: "a1", classId: "c1", groupId: null, title: "Welcome", body: "Read this first", createdAt: "2026-10-22T00:00:00Z", pendingNotifications: 0 };
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(classroomService.announcements).mockResolvedValue([item]);
  vi.mocked(classroomService.groups).mockResolvedValue([{ groupId: "g1", classId: "c1", name: "Team One", members: [], createdAt: item.createdAt, updatedAt: item.createdAt }]);
});
afterEach(cleanup);
async function compose() {
  await screen.findByRole("heading", { name: "Welcome" });
  fireEvent.click(screen.getByRole("button", { name: "New announcement" }));
}
describe("class announcements", () => {
  it("links schedule/version announcements to the allocation in this class", async () => {
    vi.mocked(classroomService.announcements).mockResolvedValue([{ ...item, allocationId: "allocation-1" }]);
    render(<ClassAnnouncements classId="c1" owner={false} />);
    expect((await screen.findByRole("link", { name: "Mở nội dung được giao" })).getAttribute("href")).toBe("#allocation-allocation-1");
  });
  it("posts to a selected group using a retry identity and shows the server response", async () => {
    vi.mocked(classroomService.announce).mockResolvedValue({ ...item, announcementId: "a2", title: "Group message", groupId: "g1" });
    render(<ClassAnnouncements classId="c1" owner />);
    await compose();
    fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: " Group message " } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: " Details " } });
    fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "g1" } });
    fireEvent.click(screen.getByRole("button", { name: "Post announcement" }));
    await screen.findByRole("heading", { name: "Group message" });
    expect(classroomService.announce).toHaveBeenCalledWith("c1", { requestId: expect.any(String), title: "Group message", body: "Details", groupId: "g1" });
  });
  it("students can read but cannot compose or retry delivery", async () => {
    vi.mocked(classroomService.announcements).mockResolvedValue([{ ...item, pendingNotifications: 1 }]);
    render(<ClassAnnouncements classId="c1" owner={false} />);
    await screen.findByText("Read this first");
    expect(screen.queryByRole("button", { name: "New announcement" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry notifications" })).toBeNull();
    expect(classroomService.groups).not.toHaveBeenCalled();
  });
  it("shows pending delivery and retries without creating another announcement", async () => {
    vi.mocked(classroomService.announcements).mockResolvedValue([{ ...item, pendingNotifications: 2 }]);
    vi.mocked(classroomService.retryAnnouncement).mockResolvedValue(item);
    render(<ClassAnnouncements classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry notifications" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry notifications" })).toBeNull());
    expect(classroomService.retryAnnouncement).toHaveBeenCalledWith("c1", "a1");
    expect(classroomService.announce).not.toHaveBeenCalled();
  });
  it("keeps draft and request identity after a network error", async () => {
    vi.mocked(classroomService.announce).mockRejectedValueOnce(new Error("Network unavailable")).mockResolvedValueOnce({ ...item, title: "Draft" });
    render(<ClassAnnouncements classId="c1" owner />);
    await compose();
    fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Draft" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Text" } });
    fireEvent.click(screen.getByRole("button", { name: "Post announcement" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Network unavailable");
    expect((screen.getByLabelText("Announcement title") as HTMLInputElement).value).toBe("Draft");
    fireEvent.click(screen.getByRole("button", { name: "Post announcement" }));
    await screen.findByRole("heading", { name: "Draft" });
    expect(vi.mocked(classroomService.announce).mock.calls[0]).toEqual(vi.mocked(classroomService.announce).mock.calls[1]);
  });
  it("handles denied reads and refresh without showing a false empty state", async () => {
    vi.mocked(classroomService.announcements).mockRejectedValueOnce(new Error("Forbidden"));
    render(<ClassAnnouncements classId="c1" owner={false} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Forbidden");
    expect(screen.queryByText("No announcements yet.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Refresh announcements" }));
    await screen.findByRole("heading", { name: "Welcome" });
  });
  it("prevents blank posts and cancelling sends no request", async () => {
    render(<ClassAnnouncements classId="c1" owner />);
    await compose();
    fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: " " } });
    expect((screen.getByRole("button", { name: "Post announcement" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel announcement" }));
    expect(screen.queryByLabelText("Message")).toBeNull(); expect(classroomService.announce).not.toHaveBeenCalled();
  });
});
