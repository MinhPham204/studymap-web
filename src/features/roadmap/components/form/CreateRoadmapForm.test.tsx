import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CreateRoadmapForm from "./CreateRoadmapForm";
import { RoadmapService } from "../../../../service/roadmap.service";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../../../../service/roadmap.service", () => ({
  RoadmapService: { getRoadmapCategories: vi.fn(), createRoadmap: vi.fn() },
}));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("CreateRoadmapForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("memap:roadmap:create:draft", JSON.stringify({
      name: "Example roadmap", description: "Example description", roadmapCategoryId: "cat-1",
    }));
    vi.mocked(RoadmapService.getRoadmapCategories).mockResolvedValue({
      result: [{ id: "cat-1", name: "Category" }],
    } as never);
  });

  it("opens the editor after Create succeeds", async () => {
    vi.mocked(RoadmapService.createRoadmap).mockResolvedValue({ result: { id: "roadmap-1" } } as never);
    render(<CreateRoadmapForm setOpen={vi.fn()} />);
    const button = await screen.findByRole("button", { name: /Create Roadmap/i });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(button);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/roadmap/edt/roadmap-1"));
  });

  it("does not navigate when Create fails", async () => {
    vi.mocked(RoadmapService.createRoadmap).mockRejectedValue(new Error("create failed"));
    render(<CreateRoadmapForm setOpen={vi.fn()} />);
    const button = await screen.findByRole("button", { name: /Create Roadmap/i });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(button);
    await waitFor(() => expect(RoadmapService.createRoadmap).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
  });
});
