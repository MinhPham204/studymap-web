import { cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AIGenerateRoadmapModal from "./AIGenerateRoadmapModal";
import { RoadmapService } from "../../../../service/roadmap.service";

vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getRoadmapCategories: vi.fn() } }));
vi.mock("../../../../service/generation.service", () => ({ GenerationJobService: {} }));
vi.mock("../../../../service/ai.service", () => ({ AIService: {} }));
vi.mock("../../../../components/FloatingSelect/FloatingSelect", () => ({ default: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("does not request teacher-only categories while closed and loads them when opened", async () => {
  vi.mocked(RoadmapService.getRoadmapCategories).mockResolvedValue({ code: 1000, result: [] });
  const view = render(<MemoryRouter><AIGenerateRoadmapModal isOpen={false} onClose={vi.fn()} /></MemoryRouter>);
  expect(RoadmapService.getRoadmapCategories).not.toHaveBeenCalled();
  view.rerender(<MemoryRouter><AIGenerateRoadmapModal isOpen onClose={vi.fn()} /></MemoryRouter>);
  await waitFor(() => expect(RoadmapService.getRoadmapCategories).toHaveBeenCalledOnce());
  view.rerender(<MemoryRouter><AIGenerateRoadmapModal isOpen={false} onClose={vi.fn()} /></MemoryRouter>);
  expect(RoadmapService.getRoadmapCategories).toHaveBeenCalledOnce();
});
