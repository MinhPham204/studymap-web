import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassSettings from "./ClassSettings";
import { classroomService, type Classroom } from "./class.service";
vi.mock("./class.service", () => ({ classroomService: { edit: vi.fn(), leave: vi.fn(), rotateInvitation: vi.fn(), setEnrollment: vi.fn(), setStudentLeaderboard: vi.fn(), exportLog: vi.fn() }, classError: (e: Error) => e.message }));
const owner: Classroom = { classId: "c1", ownerId: "t1", owner: true, name: "Java Lab", description: "Learn together", joinCode: "old-code", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", studentCount: 2, settingsRevision: 0, enrollmentOpen: true, teacherProfile: { displayName: "Teacher Lan" } };
const saved = vi.fn(); const left = vi.fn();
beforeEach(() => { vi.resetAllMocks(); }); afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function open(classroom = owner, workspace = false) { return render(<ClassSettings classroom={classroom} onSaved={saved} onLeft={left} workspace={workspace} />); }
describe("Class settings", () => {
  it("opens directly with details, invitations and owner controls", () => {
    open(); expect(screen.getByRole("heading", { name: "Class details" })).toBeTruthy();
    expect(screen.getByText("Not specified")).toBeTruthy(); expect(screen.getByText("Teacher Lan")).toBeTruthy();
    expect((screen.getByLabelText("Class code") as HTMLInputElement).value).toBe("old-code");
    expect(screen.queryByRole("button", { name: "Leave class" })).toBeNull();
    expect(screen.queryByText("Archive classroom")).toBeNull(); expect(screen.queryByText("View Coursework")).toBeNull();
  });
  it("keeps draft, validates limits and reuses identity when retrying save", async () => {
    vi.mocked(classroomService.edit).mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce({ ...owner, name: "Java Pro" });
    open(); fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
    expect(screen.getByLabelText("Class name").getAttribute("maxLength")).toBe("200");
    expect(screen.getByLabelText("Description").getAttribute("maxLength")).toBe("2000");
    expect(screen.getByLabelText("Academic term").getAttribute("maxLength")).toBe("100");
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Java Pro" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" })); await screen.findByText("Network error");
    expect((screen.getByLabelText("Class name") as HTMLInputElement).value).toBe("Java Pro");
    fireEvent.click(screen.getByRole("button", { name: "Save class" })); await screen.findByText("Class details saved.");
    expect(vi.mocked(classroomService.edit).mock.calls[0]).toEqual(vi.mocked(classroomService.edit).mock.calls[1]);
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ name: "Java Pro" }));
  });
  it("keeps class information drafts through failed saves and enrollment updates", async () => {
    vi.mocked(classroomService.edit).mockRejectedValueOnce(new Error("Save failed"));
    vi.mocked(classroomService.setEnrollment).mockResolvedValue({ ...owner, enrollmentOpen: false, settingsRevision: 1 });
    open({ ...owner, classColor: "blue" }, true);
    expect(screen.getByRole("heading", { name: "Class Information" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Enrollment & invitation" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Export Log" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Draft name" } });
    fireEvent.click(screen.getByRole("radio", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByText("Save failed");
    expect((screen.getByLabelText("Class name") as HTMLInputElement).value).toBe("Draft name");
    expect((screen.getByRole("radio", { name: "Rose" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: "Allow student enrollment" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("Enrollment settings saved.");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((screen.getByLabelText("Class name") as HTMLInputElement).value).toBe("Draft name");
    expect((screen.getByRole("radio", { name: "Rose" }) as HTMLInputElement).checked).toBe(true);
    expect(classroomService.edit).toHaveBeenCalledWith("c1", expect.objectContaining({ name: "Draft name", classColor: "rose" }));
  });
  it("provides manual selection if the clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    open(); fireEvent.click(screen.getByRole("button", { name: "Copy invitation link" }));
    await screen.findByText(/Unable to copy/); const input = screen.getByLabelText("Invitation link") as HTMLInputElement;
    expect(document.activeElement).toBe(input); expect(input.selectionStart).toBe(0); expect(input.selectionEnd).toBe(input.value.length);
  });
  it("requires confirmation for rotation and retains identity on failure", async () => {
    vi.mocked(classroomService.rotateInvitation).mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({ ...owner, joinCode: "new-code", settingsRevision: 1 });
    open(); fireEvent.click(screen.getByRole("button", { name: "Generate new code" }));
    expect(classroomService.rotateInvitation).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("Offline"); fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText(/Invitation updated/);
    expect(vi.mocked(classroomService.rotateInvitation).mock.calls[0]).toEqual(vi.mocked(classroomService.rotateInvitation).mock.calls[1]);
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ joinCode: "new-code" }));
  });
  it("sends an explicit enrollment state after confirmation", async () => {
    vi.mocked(classroomService.setEnrollment).mockResolvedValue({ ...owner, enrollmentOpen: false, settingsRevision: 1 });
    open(); fireEvent.click(screen.getByRole("switch", { name: "Allow student enrollment" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("Enrollment settings saved.");
    expect(classroomService.setEnrollment).toHaveBeenCalledWith("c1", { requestId: expect.any(String), expectedRevision: 0, enrollmentOpen: false });
  });
  it("keeps the student leaderboard off by default and enables it with a revisioned owner mutation", async () => {
    vi.mocked(classroomService.setStudentLeaderboard).mockResolvedValue({ ...owner, studentLeaderboardEnabled: true, settingsRevision: 1 });
    open({ ...owner, studentLeaderboardEnabled: false }, true);
    const toggle = screen.getByRole("switch", { name: "Enable student leaderboard" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("Student leaderboard settings saved.");
    expect(classroomService.setStudentLeaderboard).toHaveBeenCalledWith("c1", { requestId: expect.any(String), expectedRevision: 0, enabled: true });
  });
  it("shows only student membership and keeps the page when leave fails", async () => {
    vi.mocked(classroomService.leave).mockRejectedValue(new Error("Unable to leave"));
    open({ ...owner, owner: false, joinedAt: "2026-11-02T00:00:00Z" });
    expect(screen.queryByLabelText("Class code")).toBeNull(); expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Export Log" })).toBeNull(); expect(screen.queryByRole("button", { name: "Edit details" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Leave class" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirm" }));
    await screen.findByText("Unable to leave"); expect(left).not.toHaveBeenCalled(); expect(screen.getByRole("dialog")).toBeTruthy();
  });
  it("downloads CSV, revokes object URLs and reports download failure", async () => {
    const create = vi.fn().mockReturnValue("blob:test"); const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create }); Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.mocked(classroomService.exportLog).mockResolvedValueOnce(new Blob(["eventId\n"], { type: "text/csv" })).mockRejectedValueOnce(new Error("Download error"));
    open(); fireEvent.click(screen.getByRole("button", { name: "Export Log" })); await screen.findByText("Log download started.");
    expect(click).toHaveBeenCalled(); await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:test"));
    fireEvent.click(screen.getByRole("button", { name: "Export Log" })); await screen.findByText("Download error"); expect(create).toHaveBeenCalledTimes(1);
  });
  it("rejects an oversized export date range before calling the API", async () => {
    open(); fireEvent.change(screen.getByLabelText("From (UTC)"), { target: { value: "2025-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Export Log" })); await screen.findByText("Choose a range of 1–90 days.");
    expect(classroomService.exportLog).not.toHaveBeenCalled();
  });
});
