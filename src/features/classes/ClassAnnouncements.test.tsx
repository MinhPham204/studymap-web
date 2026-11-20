import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassAnnouncements from "./ClassAnnouncements";
import { classroomService, type ClassAnnouncement } from "./class.service";

vi.mock("./class.service", () => ({
  classroomService: { announcements: vi.fn(), announcementPage: vi.fn(), groups: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn(), editAnnouncement: vi.fn(), pinAnnouncement: vi.fn(), deleteAnnouncement: vi.fn() },
  classError: (e: Error) => e.message,
}));
const item: ClassAnnouncement = { announcementId: "a1", classId: "c1", groupId: null, title: "Welcome", body: "Read this first", createdAt: "2026-10-22T00:00:00Z", pendingNotifications: 0 };
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(classroomService.announcements).mockResolvedValue([item]);
  vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [item] });
  vi.mocked(classroomService.groups).mockResolvedValue([{ groupId: "g1", classId: "c1", name: "Team One", members: [], createdAt: item.createdAt, updatedAt: item.createdAt }]);
});
afterEach(cleanup);
async function compose() {
  await screen.findByRole("heading", { name: "Welcome" });
  fireEvent.click(screen.getByRole("button", { name: "New announcement" }));
}
describe("class announcements", () => {
  it("posts to a selected group using a retry identity and shows the server response", async () => {
    vi.mocked(classroomService.announce).mockResolvedValue({ ...item, announcementId: "a2", title: "Group message", groupId: "g1" });
    vi.mocked(classroomService.announcementPage).mockResolvedValueOnce({ items: [item] }).mockResolvedValue({ items: [{ ...item, announcementId: "a2", title: "Group message", groupId: "g1" }] });
    render(<ClassAnnouncements classId="c1" owner />);
    await compose();
    fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: " Group message " } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: " Details " } });
    fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "g1" } });
    fireEvent.click(screen.getByRole("button", { name: "Post announcement" }));
    await screen.findByRole("heading", { name: "Group message" });
    expect(classroomService.announce).toHaveBeenCalledWith("c1", { requestId: expect.any(String), title: "Group message", body: "Details", groupId: "g1", bodyFormat: "MARKDOWN" });
  });
  it("students can read but cannot compose or retry delivery", async () => {
    vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [{ ...item, pendingNotifications: 1 }] });
    render(<ClassAnnouncements classId="c1" owner={false} />);
    await screen.findByText("Read this first");
    expect(screen.queryByRole("button", { name: "New announcement" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry notifications" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Actions for Welcome" })).toBeNull();
  });
  it("shows pending delivery and retries without creating another announcement", async () => {
    vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [{ ...item, pendingNotifications: 2 }] });
    vi.mocked(classroomService.retryAnnouncement).mockResolvedValue(item);
    render(<ClassAnnouncements classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry notifications" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry notifications" })).toBeNull());
    expect(classroomService.retryAnnouncement).toHaveBeenCalledWith("c1", "a1");
    expect(classroomService.announce).not.toHaveBeenCalled();
  });
  it("keeps draft and request identity after a network error", async () => {
    vi.mocked(classroomService.announce).mockRejectedValueOnce(new Error("Network unavailable")).mockResolvedValueOnce({ ...item, title: "Draft" });
    vi.mocked(classroomService.announcementPage).mockResolvedValueOnce({ items: [item] }).mockResolvedValue({ items: [{ ...item, title: "Draft" }] });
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
    vi.mocked(classroomService.announcementPage).mockRejectedValueOnce(new Error("Forbidden"));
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
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull()); expect(classroomService.announce).not.toHaveBeenCalled();
  });
  it("keeps announcements visible when groups fail and retries groups independently", async () => {
    vi.mocked(classroomService.groups).mockRejectedValueOnce(new Error("Groups unavailable")).mockResolvedValueOnce([]);
    render(<ClassAnnouncements classId="c1" owner />);
    await screen.findByRole("heading", { name: "Welcome" });
    fireEvent.click(await screen.findByRole("button", { name: "Retry groups" }));
    await waitFor(() => expect(screen.queryByText(/Groups could not be loaded/)).toBeNull());
    expect(classroomService.announcementPage).toHaveBeenCalledTimes(1);
  });
  it("edits with locked audience and explicit notification choice, retaining errors and focus", async () => {
    vi.mocked(classroomService.editAnnouncement).mockRejectedValueOnce(new Error("Revision conflict"));
    render(<ClassAnnouncements classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Actions for Welcome" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Announcement title")));
    expect((screen.getByLabelText("Audience") as HTMLSelectElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Updated text" } });
    fireEvent.click(screen.getByLabelText("Notify students about this update"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await screen.findByText("Revision conflict");
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Updated text");
    expect(classroomService.editAnnouncement).toHaveBeenCalledWith("c1", "a1", expect.objectContaining({ expectedRevision: 0, notifyStudents: true }));
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it("confirms pin and delete, resetting the list after each mutation", async () => {
    vi.mocked(classroomService.pinAnnouncement).mockResolvedValue({ ...item, pinned: true, revision: 1 });
    vi.mocked(classroomService.deleteAnnouncement).mockResolvedValue({ code: 1000 });
    render(<ClassAnnouncements classId="c1" owner />);
    fireEvent.click(await screen.findByRole("button", { name: "Actions for Welcome" }));
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(classroomService.pinAnnouncement).toHaveBeenCalledWith("c1", "a1", expect.objectContaining({ expectedRevision: 0, pinned: true })));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(await screen.findByRole("button", { name: "Actions for Welcome" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [] });
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("No announcements yet.");
    expect(classroomService.deleteAnnouncement).toHaveBeenCalledWith("c1", "a1", expect.objectContaining({ expectedRevision: 0 }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Refresh announcements" })));
  });
  it("loads more without duplicate cards and changes audience with a fresh cursor", async () => {
    vi.mocked(classroomService.announcementPage).mockResolvedValueOnce({ items: [item], nextCursor: "cursor-1" })
      .mockResolvedValueOnce({ items: [item, { ...item, announcementId: "a2", title: "Second" }] })
      .mockResolvedValue({ items: [] });
    render(<ClassAnnouncements classId="c1" owner={false} />);
    fireEvent.click(await screen.findByRole("button", { name: /Load more/ }));
    await screen.findByRole("heading", { name: "Second" });
    expect(screen.getAllByRole("heading", { name: "Welcome" })).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Filter audience"), { target: { value: "WHOLE_CLASS" } });
    await screen.findByText("No announcements yet.");
    expect(classroomService.announcementPage).toHaveBeenLastCalledWith("c1", { audience: "WHOLE_CLASS" });
  });
  it("falls back when teacher avatar fails and renders formatting without executing HTML", async () => {
    vi.mocked(classroomService.announcementPage).mockResolvedValue({ items: [{ ...item, bodyFormat: "MARKDOWN", bodySource: "**Read**\n- `code` [guide](https://example.test)\n[x](javascript:evil) <script>evil</script>", author: { displayName: "", avatarUrl: "https://example.test/missing.png" } }] });
    const { container } = render(<ClassAnnouncements classId="c1" owner={false} />);
    await screen.findByRole("heading", { name: "Welcome" });
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByText("Teacher")).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("Read");
    expect(screen.getByRole("link", { name: "guide" }).getAttribute("rel")).toContain("noopener");
    expect(container.querySelector("script")).toBeNull(); expect(screen.queryByRole("link", { name: "x" })).toBeNull();
  });
  it("closes the composer with Escape and returns keyboard focus to its trigger", async () => {
    render(<ClassAnnouncements classId="c1" owner />);
    await compose();
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Announcement title")));
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "New announcement" })));
  });
  it("does not show a stale page after switching classes", async () => {
    let resolve!: (value: { items: ClassAnnouncement[] }) => void;
    vi.mocked(classroomService.announcementPage).mockImplementationOnce(() => new Promise(r => { resolve = r; }))
      .mockResolvedValue({ items: [{ ...item, classId: "c2", title: "New class" }] });
    const { rerender } = render(<ClassAnnouncements classId="c1" owner />);
    rerender(<ClassAnnouncements classId="c2" owner />);
    await screen.findByRole("heading", { name: "New class" });
    resolve({ items: [item] });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Welcome" })).toBeNull());
  });
});
