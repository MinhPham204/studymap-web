import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";
import { RoadmapService } from "../service/roadmap.service";

const { state, aiModal } = vi.hoisted(() => ({ state: { role: "STUDENT" }, aiModal: vi.fn(() => null) }));
vi.mock("../store/hooks", () => ({ useAppSelector: (selector: (state: unknown) => unknown) => selector({
  auth: { user: { profile: { id: "user", role: state.role, firstName: "Dev", lastName: "User" } } },
}) }));
vi.mock("../service/roadmap.service", () => ({ RoadmapService: {
  getMyRoadmap: vi.fn(async () => ({ result: { data: [], totalPages: 1, totalElements: 0 } })),
  getAccessibleRoadmaps: vi.fn(async () => ({ result: { data: [], totalPages: 1, totalElements: 0 } })),
} }));
vi.mock("../service/user.service", () => ({ userService: {} }));
vi.mock("../features/roadmap/components/generate-roadmap/AIGenerateRoadmapModal", () => ({ default: aiModal }));
vi.mock("../features/roadmap/components/form/CreateRoadmapForm", () => ({ default: () => <p>Create form</p> }));
vi.mock("../features/roadmap/components/roadmap-item/RoadmapItem", () => ({ default: () => null }));
vi.mock("../features/roadmap/components/roadmap-item/RoadmapItemSkeleton", () => ({ default: () => null }));
vi.mock("../components/RoadmapLimitModal/RoadmapLimitModal", () => ({ default: () => null }));
vi.mock("../features/roadmap/AssignedRoadmaps", () => ({ default: () => <p>Assigned roadmaps</p> }));
afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks(); });

it("does not mount creation forms for a student even with a saved teacher modal flag", async () => {
  state.role = "STUDENT";
  sessionStorage.setItem("memap:roadmap:create:modal-open", "true");
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await waitFor(() => expect(RoadmapService.getAccessibleRoadmaps).toHaveBeenCalled());
  expect(aiModal).not.toHaveBeenCalled();
  expect(screen.queryByText("Create form")).toBeNull();
  expect(screen.getByText("Assigned roadmaps")).toBeTruthy();
});

it("preserves the teacher creation form", async () => {
  state.role = "TEACHER";
  sessionStorage.setItem("memap:roadmap:create:modal-open", "true");
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await screen.findByText("Create form");
  expect(aiModal).toHaveBeenCalled();
});
