import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";
import { RoadmapService } from "../service/roadmap.service";

const { profile } = vi.hoisted(() => ({
  profile: { current: null as null | Record<string, unknown> },
}));

vi.mock("../store/hooks", () => ({
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { user: { profile: profile.current } } }),
}));
vi.mock("../service/roadmap.service", () => ({
  RoadmapService: {
    getMyRoadmap: vi.fn(),
    getAccessibleRoadmaps: vi.fn(),
    getPublicRoadmaps: vi.fn(),
    duplicateRoadmap: vi.fn(),
    getRoadmapCategories: vi.fn().mockResolvedValue({
      code: 1000,
      result: [{ id: "cat-be", name: "Backend", description: "" }],
    }),
  },
}));
vi.mock("../service/user.service", () => ({
  userService: { getUsersBulk: vi.fn().mockResolvedValue({ result: [] }) },
}));
vi.mock("./PublicRoadmaps", () => ({ default: () => <div>Public roadmaps content</div> }));
vi.mock("../features/roadmap/components/generate-roadmap/AIGenerateRoadmapModal", () => ({
  default: () => null,
}));
vi.mock("../features/roadmap/components/form/CreateRoadmapForm", () => ({ default: () => null }));
vi.mock("../components/RoadmapLimitModal/RoadmapLimitModal", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/roadmap-item/RoadmapItem", () => ({
  default: ({ roadmap }: { roadmap: { name: string } }) => <div>{roadmap.name}</div>,
}));

const page = (data: unknown[]) => ({
  code: 1000,
  result: { data, currentPage: 1, pageSize: 6, totalPages: 1, totalElements: data.length },
});

const renderAt = (url = "/") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Dashboard />
    </MemoryRouter>,
  );

const teacher = { id: "t1", email: "t@x.io", firstName: "T", lastName: "One", avatar: null, role: "TEACHER" };
const student = { ...teacher, id: "s1", role: "STUDENT" };

beforeEach(() => {
  vi.clearAllMocks();
  profile.current = student;
  vi.mocked(RoadmapService.getMyRoadmap).mockResolvedValue(page([{ id: "m1", name: "Mine" }]) as never);
  vi.mocked(RoadmapService.getAccessibleRoadmaps).mockResolvedValue(
    page([{ id: "s1", name: "Shared one", ownerId: "o" }]) as never,
  );
});
afterEach(cleanup);

describe("Dashboard tabs", () => {
  it("hides My Roadmaps, Create and AI Generate from non-teachers", async () => {
    renderAt();

    expect(await screen.findByText("Shared one")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /My Roadmaps/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create roadmap" })).toBeNull();
    expect(screen.queryByRole("button", { name: "AI Generate" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Shared With Me" })).toBeTruthy();
  });

  it("shows no tab bar for a student because only one list remains", async () => {
    renderAt();
    await screen.findByText("Shared one");

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("region", { name: "Shared With Me" })).toBeTruthy();
  });

  it("ignores ?tab=my for a non-teacher and shows Shared with me", async () => {
    renderAt("/?tab=my");

    expect(await screen.findByText("Shared one")).toBeTruthy();
    expect(screen.queryByText("Mine")).toBeNull();
  });

  it("gives teachers the My Roadmaps tab by default plus Create and AI Generate", async () => {
    profile.current = teacher;
    renderAt();

    expect(await screen.findByText("Mine")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /My Roadmaps/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: "Create roadmap" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "AI Generate" })).toBeTruthy();
  });

  it("keeps the public roadmaps on the same page below the active list, with no Explore tab", async () => {
    profile.current = teacher;
    renderAt();

    expect(await screen.findByText("Mine")).toBeTruthy();
    expect(screen.getByText("Public roadmaps content")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /Explore/ })).toBeNull();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      expect.stringContaining("My Roadmaps"),
      expect.stringContaining("Shared with me"),
    ]);

    fireEvent.click(screen.getByRole("tab", { name: /Shared with me/ }));

    expect(await screen.findByText("Shared one")).toBeTruthy();
    expect(screen.queryByText("Mine")).toBeNull();
    expect(screen.getByText("Public roadmaps content")).toBeTruthy();
  });

  it("shows the public roadmaps for a student too, and treats an old ?tab=explore link as the default list", async () => {
    renderAt("/?tab=explore");

    expect(await screen.findByText("Shared one")).toBeTruthy();
    expect(screen.getByText("Public roadmaps content")).toBeTruthy();
  });

  it("puts the public roadmaps after the list in page order", async () => {
    renderAt();
    const shared = await screen.findByText("Shared one");
    const publicList = screen.getByText("Public roadmaps content");

    expect(shared.compareDocumentPosition(publicList) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Dashboard states", () => {
  it("shows an error with Retry for a failed list instead of an empty list, and recovers", async () => {
    vi.mocked(RoadmapService.getAccessibleRoadmaps)
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(page([{ id: "s9", name: "After retry", ownerId: "o" }]) as never);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    renderAt();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("We could not load roadmaps shared with you.")).toBeTruthy();
    expect(screen.queryByText("No shared roadmaps yet")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("After retry")).toBeTruthy();
  });

  it("renders one card for a roadmap reached through several sources", async () => {
    vi.mocked(RoadmapService.getAccessibleRoadmaps).mockResolvedValue(page([{ id: "r1", name: "Grouped roadmap", ownerId: "o", sources: [
      { kind: "CLASS", classId: "c1", className: "Alpha", allocationId: "a1" },
      { kind: "CLASS", classId: "c2", className: "Beta", allocationId: "a2" },
    ] }]) as never);
    renderAt();

    expect(await screen.findAllByText("Grouped roadmap")).toHaveLength(1);
  });

  it("shows the empty state for an empty list", async () => {
    vi.mocked(RoadmapService.getAccessibleRoadmaps).mockResolvedValue(page([]) as never);
    renderAt();

    expect(await screen.findByText("No shared roadmaps yet")).toBeTruthy();
  });

  it("searches shared roadmaps through the API and returns to page 1", async () => {
    renderAt();
    await screen.findByText("Shared one");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search shared roadmaps" }), {
      target: { value: "Java" },
    });

    await waitFor(() =>
      expect(RoadmapService.getAccessibleRoadmaps).toHaveBeenLastCalledWith({
        size: 6,
        page: 1,
        search: "Java",
        categoryId: undefined,
        sort: undefined,
      }),
    );
  });
});

describe("Dashboard filters", () => {
  it("sends the topic and sort to the API and starts again from page 1", async () => {
    renderAt();
    await screen.findByText("Shared one");

    fireEvent.change(await screen.findByRole("combobox", { name: "Filter by topic" }), {
      target: { value: "cat-be" },
    });
    await waitFor(() =>
      expect(RoadmapService.getAccessibleRoadmaps).toHaveBeenLastCalledWith({
        size: 6,
        page: 1,
        search: "",
        categoryId: "cat-be",
        sort: undefined,
      }),
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Sort roadmaps" }), { target: { value: "name" } });
    await waitFor(() =>
      expect(RoadmapService.getAccessibleRoadmaps).toHaveBeenLastCalledWith({
        size: 6,
        page: 1,
        search: "",
        categoryId: "cat-be",
        sort: "name",
      }),
    );
  });

  it("offers Clear filters when a filter leaves nothing and then restores the list", async () => {
    vi.mocked(RoadmapService.getAccessibleRoadmaps).mockImplementation(((params: { categoryId?: string }) =>
      Promise.resolve(params.categoryId ? page([]) : page([{ id: "s1", name: "Shared one", ownerId: "o" }]))) as never);
    renderAt();
    await screen.findByText("Shared one");

    fireEvent.change(await screen.findByRole("combobox", { name: "Filter by topic" }), {
      target: { value: "cat-be" },
    });
    expect(await screen.findByText("No roadmaps match your filters")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Shared one")).toBeTruthy();
  });

  it("filters My Roadmaps for a teacher through the same parameters", async () => {
    profile.current = teacher;
    renderAt();
    await screen.findByText("Mine");

    fireEvent.change(screen.getByRole("combobox", { name: "Sort roadmaps" }), { target: { value: "updated" } });

    await waitFor(() =>
      expect(RoadmapService.getMyRoadmap).toHaveBeenLastCalledWith({
        size: 6,
        page: 1,
        search: "",
        categoryId: undefined,
        sort: "updated",
      }),
    );
  });
});

describe("Dashboard look", () => {
  it("uses the app font for every heading and no serif face", async () => {
    profile.current = teacher;
    const { container } = renderAt();
    await screen.findByText("Mine");

    const headings = screen.getAllByRole("heading");
    expect(headings.length).toBeGreaterThan(1);
    for (const heading of headings) {
      expect(heading.className).not.toMatch(/font-serif|font-display/);
    }
    expect(container.querySelector(".font-serif")).toBeNull();
    expect(container.firstElementChild?.className).toContain("font-sans");
  });

  it("draws a decorative edge accent that assistive technology and clicks ignore", async () => {
    renderAt();
    await screen.findByText("Shared one");

    const accent = screen.getByTestId("page-edge-accent");
    expect(accent.getAttribute("aria-hidden")).toBe("true");
    expect(accent.className).toContain("pointer-events-none");
    expect(accent.textContent).toBe("");
  });
});
