import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassGroups from "./ClassGroups";
import { classroomService, type ClassGroup, type ClassStudent } from "./class.service";

vi.mock("./class.service", () => ({
  classroomService: { groups: vi.fn(), createGroup: vi.fn(), editGroup: vi.fn(), deleteGroup: vi.fn() },
  classError: (e: Error) => e.message,
}));

const students: ClassStudent[] = [
  { userId: "s1", displayName: "Student One", joinedAt: "2026-10-22T00:00:00Z" },
  { userId: "s2", displayName: "Student Two", joinedAt: "2026-10-22T00:00:00Z" },
];
const team: ClassGroup = {
  groupId: "g1", classId: "c1", name: "Team One", members: [students[0]],
  createdAt: "2026-10-22T00:00:00Z", updatedAt: "2026-10-22T00:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(classroomService.groups).mockResolvedValue([team]);
});
afterEach(cleanup);

describe("class study groups", () => {
  it("loads groups from the class API and creates from the current roster", async () => {
    vi.mocked(classroomService.createGroup).mockResolvedValue({ ...team, groupId: "g2", name: "Second team", members: [students[1]] });
    render(<ClassGroups classId="c1" owner students={students} />);
    await screen.findByRole("heading", { name: "Team One" });
    expect(classroomService.groups).toHaveBeenCalledWith("c1");
    fireEvent.click(screen.getByRole("button", { name: "Create group" }));
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: " Second team " } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Student Two" }));
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    await screen.findByRole("heading", { name: "Second team" });
    expect(classroomService.createGroup).toHaveBeenCalledWith("c1", { name: "Second team", studentIds: ["s2"] });
    expect(screen.queryByLabelText("Group name")).toBeNull();
  });

  it("renames and adds/removes members using the complete submitted selection", async () => {
    vi.mocked(classroomService.editGroup).mockResolvedValue({ ...team, name: "Renamed", members: [students[1]] });
    render(<ClassGroups classId="c1" owner students={students} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit group Team One" }));
    expect((screen.getByRole("checkbox", { name: "Student One" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Student One" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Student Two" }));
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    const heading = await screen.findByRole("heading", { name: "Renamed" });
    expect(classroomService.editGroup).toHaveBeenCalledWith("c1", "g1", { name: "Renamed", studentIds: ["s2"] });
    expect(within(heading.closest("li")!).queryByText("Student One")).toBeNull();
    expect(within(heading.closest("li")!).getByText("Student Two")).toBeTruthy();
  });

  it("confirms deletion and supports cancelling without a request", async () => {
    vi.mocked(classroomService.deleteGroup).mockResolvedValue({ code: 1000 });
    render(<ClassGroups classId="c1" owner students={students} />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete group Team One" }));
    expect(classroomService.deleteGroup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel delete group" }));
    expect(screen.queryByRole("button", { name: "Confirm delete group" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete group Team One" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete group" }));
    await screen.findByText("No study groups yet.");
    expect(classroomService.deleteGroup).toHaveBeenCalledWith("c1", "g1");
  });

  it("shows students their groups without management controls", async () => {
    render(<ClassGroups classId="c1" owner={false} students={students} />);
    await screen.findByRole("heading", { name: "Team One" });
    expect(screen.getByRole("heading", { name: /My study groups/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create group" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit group|Delete group/ })).toBeNull();
    const group = screen.getByRole("heading", { name: "Team One" }).closest("li")!;
    expect(group.querySelector("img")).toBeNull();
    expect(within(group).queryByText("SO")).toBeNull();
    expect(within(group).getByText("Student One")).toBeTruthy();
  });

  it("shows an empty student group list", async () => {
    vi.mocked(classroomService.groups).mockResolvedValue([]);
    render(<ClassGroups classId="c1" owner={false} students={students} />);
    await screen.findByText("You are not in any study groups yet.");
  });

  it("retries failed group reads without displaying them as an empty result", async () => {
    vi.mocked(classroomService.groups).mockRejectedValueOnce(new Error("Forbidden"));
    render(<ClassGroups classId="c1" owner students={students} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Forbidden");
    expect(screen.queryByText("No study groups yet.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry groups" }));
    await screen.findByRole("heading", { name: "Team One" });
    expect(classroomService.groups).toHaveBeenCalledTimes(2);
  });

  it("retains form values and existing groups when a save fails", async () => {
    vi.mocked(classroomService.editGroup).mockRejectedValueOnce(new Error("Student is no longer in the class"))
      .mockResolvedValueOnce({ ...team, name: "Retry name", members: [] });
    render(<ClassGroups classId="c1" owner students={students} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit group Team One" }));
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Retry name" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Student One" }));
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Student is no longer in the class");
    expect((screen.getByLabelText("Group name") as HTMLInputElement).value).toBe("Retry name");
    expect(screen.getByRole("heading", { name: "Team One", hidden: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    await screen.findByRole("heading", { name: "Retry name" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps a group visible when deletion fails", async () => {
    vi.mocked(classroomService.deleteGroup).mockRejectedValue(new Error("Service unavailable"));
    render(<ClassGroups classId="c1" owner students={students} />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete group Team One" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete group" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Service unavailable");
    expect(screen.getByRole("heading", { name: "Team One", hidden: true })).toBeTruthy();
  });

  it("reloads groups after a class roster change and removes departed students from selection", async () => {
    const view = render(<ClassGroups classId="c1" owner students={students} />);
    await screen.findByRole("heading", { name: "Team One" });
    vi.mocked(classroomService.groups).mockResolvedValue([{ ...team, members: [] }]);
    view.rerender(<ClassGroups classId="c1" owner students={[students[1]]} />);
    await screen.findByText("No students in this group.");
    fireEvent.click(screen.getByRole("button", { name: "Edit group Team One" }));
    expect(screen.queryByRole("checkbox", { name: "Student One" })).toBeNull();
    expect((screen.getByRole("checkbox", { name: "Student Two" }) as HTMLInputElement).checked).toBe(false);
    expect(classroomService.groups).toHaveBeenCalledTimes(2);
  });

  it("rejects blank names and allows a group without students", async () => {
    vi.mocked(classroomService.groups).mockResolvedValue([]);
    vi.mocked(classroomService.createGroup).mockResolvedValue({ ...team, members: [] });
    render(<ClassGroups classId="c1" owner students={[]} />);
    await screen.findByText("No study groups yet.");
    fireEvent.click(screen.getByRole("button", { name: "Create group" }));
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Save group" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Team One" } });
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    await screen.findByRole("heading", { name: "Team One" });
    expect(classroomService.createGroup).toHaveBeenCalledWith("c1", { name: "Team One", studentIds: [] });
  });

  it("prevents duplicate saves while a mutation is pending", async () => {
    let finish!: (value: ClassGroup) => void;
    vi.mocked(classroomService.createGroup).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    render(<ClassGroups classId="c1" owner students={students} />);
    await screen.findByRole("heading", { name: "Team One" });
    fireEvent.click(screen.getByRole("button", { name: "Create group" }));
    fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Another" } });
    fireEvent.click(screen.getByRole("button", { name: "Save group" }));
    expect((screen.getByRole("button", { name: "Saving group..." }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancel group changes" }) as HTMLButtonElement).disabled).toBe(true);
    expect(classroomService.createGroup).toHaveBeenCalledTimes(1);
    finish({ ...team, groupId: "g2", name: "Another", members: [] });
    await waitFor(() => expect(screen.queryByLabelText("Group name")).toBeNull());
  });

  it("ignores a stale class response after navigating to another class", async () => {
    let finish!: (value: ClassGroup[]) => void;
    vi.mocked(classroomService.groups).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce([{ ...team, classId: "c2", name: "Second class team" }]);
    const view = render(<ClassGroups classId="c1" owner students={students} />);
    view.rerender(<ClassGroups classId="c2" owner students={students} />);
    await screen.findByRole("heading", { name: "Second class team" });
    finish([team]);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Team One" })).toBeNull());
  });

  it("expands all group members with their full names", async () => {
    const members = Array.from({ length: 7 }, (_, index) => ({ ...students[0], userId: "member-" + index, displayName: "Member " + index }));
    vi.mocked(classroomService.groups).mockResolvedValue([{ ...team, members }]);
    render(<ClassGroups classId="c1" owner={false} students={members}/>);
    fireEvent.click(await screen.findByRole("button", { name: "+2 more" }));
    expect(screen.getByText("Member 6")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.queryByText("Member 6")).toBeNull();
  });

  it("supports Escape and restores focus after closing the editor", async () => {
    render(<ClassGroups classId="c1" owner students={students}/>);
    await screen.findByRole("heading", { name: "Team One" });
    const trigger = screen.getByRole("button", { name: "Create group" });
    trigger.focus(); fireEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Create group" });
    expect(document.activeElement).toBe(screen.getByLabelText("Group name"));
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(trigger);
    expect(classroomService.createGroup).not.toHaveBeenCalled();
  });

  it("keeps the group and confirmation open for a rejected response code", async () => {
    vi.mocked(classroomService.deleteGroup).mockResolvedValue({ code: 4000, message: "Group cannot be deleted" });
    render(<ClassGroups classId="c1" owner students={students}/>);
    fireEvent.click(await screen.findByRole("button", { name: "Delete group Team One" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete group" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Group cannot be deleted");
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel delete group" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("heading", { name: "Team One" })).toBeTruthy();
  });
});
