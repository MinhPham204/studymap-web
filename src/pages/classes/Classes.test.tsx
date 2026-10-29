import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassesPage from "./ClassesPage";
import ClassDetailPage from "./ClassDetailPage";
import JoinClassPage from "./JoinClassPage";
import { classroomService, type Classroom } from "../../features/classes/class.service";
import { allocationService } from "../../features/classes/allocation.service";

const auth = vi.hoisted(() => ({ keycloak: { tokenParsed: { realm_access: { roles: ["TEACHER"] } } } }));
vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => auth }));
vi.mock("../../features/classes/allocation.service", () => ({ allocationService: { list: vi.fn().mockResolvedValue([]) } }));
vi.mock("../../features/classes/class.service", () => ({
  classroomService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), edit: vi.fn(), preview: vi.fn(), join: vi.fn(), leave: vi.fn(), remove: vi.fn(), groups: vi.fn(), createGroup: vi.fn(), editGroup: vi.fn(), deleteGroup: vi.fn(), announcements: vi.fn(), announce: vi.fn(), retryAnnouncement: vi.fn() },
  classError: (e: Error) => e.message,
}));

const classroom: Classroom = {
  classId: "class-1", name: "Java A", description: "Learn together", ownerId: "teacher-1", owner: true,
  studentCount: 1, joinCode: "invite-code", createdAt: "2026-10-22T00:00:00Z", updatedAt: "2026-10-22T00:00:00Z",
  students: [{ userId: "s1", displayName: "Student One", joinedAt: "2026-10-22T00:00:00Z" }],
};
function open(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/classes" element={<ClassesPage />} />
    <Route path="/classes/join" element={<JoinClassPage />} />
    <Route path="/classes/:classId" element={<ClassDetailPage />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(allocationService.list).mockResolvedValue([]);
  auth.keycloak.tokenParsed.realm_access.roles = ["TEACHER"];
  vi.mocked(classroomService.list).mockResolvedValue([]);
  vi.mocked(classroomService.get).mockResolvedValue(classroom);
  vi.mocked(classroomService.groups).mockResolvedValue([]);
  vi.mocked(classroomService.announcements).mockResolvedValue([]);
});
afterEach(cleanup);

describe("class management", () => {
  it("creates a class and opens the persisted detail", async () => {
    vi.mocked(classroomService.create).mockResolvedValue(classroom);
    open("/classes");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: " Java A " } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Learn together" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java A" });
    expect(classroomService.create).toHaveBeenCalledWith({ name: "Java A", description: "Learn together" });
    expect(await screen.findByText("Student One")).toBeTruthy();
  });

  it("prevents blank class creation", async () => {
    open("/classes");
    await screen.findByText("No classes yet");
    fireEvent.click(screen.getByRole("button", { name: "Create class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Save class" }) as HTMLButtonElement).disabled).toBe(true);
    expect(classroomService.create).not.toHaveBeenCalled();
  });

  it("shows errors and retries loading classes", async () => {
    vi.mocked(classroomService.list).mockRejectedValueOnce(new Error("Service unavailable"));
    open("/classes");
    expect((await screen.findByRole("alert")).textContent).toContain("Service unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("No classes yet");
    expect(classroomService.list).toHaveBeenCalledTimes(2);
  });

  it("shows student actions without create or invite controls", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.list).mockResolvedValue([{ ...classroom, owner: false, joinCode: undefined }]);
    open("/classes");
    await screen.findByRole("heading", { name: "Java A" });
    expect(screen.getByRole("link", { name: "Join a class" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create class" })).toBeNull();
  });

  it("edits a class and replaces the visible detail with the server response", async () => {
    vi.mocked(classroomService.edit).mockResolvedValue({ ...classroom, name: "Java B" });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("button", { name: "Edit class" }));
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Java B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save class" }));
    await screen.findByRole("heading", { name: "Java B" });
    expect(classroomService.edit).toHaveBeenCalledWith("class-1", { name: "Java B", description: "Learn together" });
  });

  it("requires confirmation before removing a student and reloads the roster", async () => {
    vi.mocked(classroomService.remove).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("button", { name: "Remove Student One" }));
    expect(classroomService.remove).not.toHaveBeenCalled();
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, studentCount: 0, students: [] });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("No students have joined yet.");
    expect(classroomService.remove).toHaveBeenCalledWith("class-1", "s1");
  });

  it("lets a student leave after confirmation and returns to the class list", async () => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.get).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
    vi.mocked(classroomService.leave).mockResolvedValue({ code: 1000 });
    open("/classes/class-1");
    fireEvent.click(await screen.findByRole("button", { name: "Leave class" }));
    expect(screen.queryByText("Invite students")).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit class" })).toBeNull();
    expect(classroomService.leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByRole("heading", { name: "My classes" });
    expect(classroomService.leave).toHaveBeenCalledWith("class-1");
  });

  it("does not expose a roster when the API denies access", async () => {
    vi.mocked(classroomService.get).mockRejectedValue(new Error("Forbidden"));
    open("/classes/private");
    expect((await screen.findByRole("alert")).textContent).toContain("Forbidden");
    expect(screen.queryByText("Student One")).toBeNull();
    expect(screen.queryByText("Invite students")).toBeNull();
  });
});

describe("code and link enrollment", () => {
  beforeEach(() => {
    auth.keycloak.tokenParsed.realm_access.roles = ["STUDENT"];
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "Learn together", joined: false });
    vi.mocked(classroomService.join).mockResolvedValue({ ...classroom, owner: false, joinCode: undefined });
  });

  it("previews a link without enrolling until explicit confirmation", async () => {
    open("/classes/join?code=invite-code");
    await screen.findByText("You have not joined this class yet.");
    expect(classroomService.preview).toHaveBeenCalledWith("invite-code");
    expect(classroomService.join).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm and join" }));
    await screen.findByText("Student One");
    expect(classroomService.join).toHaveBeenCalledWith("invite-code");
  });

  it("reviews a typed code and invalidates preview when the code changes", async () => {
    open("/classes/join");
    fireEvent.change(screen.getByLabelText("Class code"), { target: { value: "invite-code" } });
    fireEvent.click(screen.getByRole("button", { name: "Review invitation" }));
    await screen.findByText("You have not joined this class yet.");
    fireEvent.change(screen.getByLabelText("Class code"), { target: { value: "another-code" } });
    expect(screen.queryByRole("button", { name: "Confirm and join" })).toBeNull();
    expect(classroomService.join).not.toHaveBeenCalled();
  });

  it("shows already joined status and opens the existing class", async () => {
    vi.mocked(classroomService.preview).mockResolvedValue({ name: "Java A", description: "", joined: true });
    open("/classes/join?code=invite-code");
    await screen.findByText("You have already joined this class.");
    fireEvent.click(screen.getByRole("button", { name: "Open class" }));
    await screen.findByText("Student One");
    expect(classroomService.join).toHaveBeenCalledTimes(1);
  });

  it("shows an invalid invitation error without enrollment controls", async () => {
    vi.mocked(classroomService.preview).mockRejectedValue(new Error("Class invitation not found"));
    open("/classes/join?code=bad-code");
    expect((await screen.findByRole("alert")).textContent).toContain("Class invitation not found");
    expect(screen.queryByRole("button", { name: "Confirm and join" })).toBeNull();
    await waitFor(() => expect(classroomService.join).not.toHaveBeenCalled());
  });
});
