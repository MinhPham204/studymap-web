import { cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AIGenerateRoadmapModal from "./AIGenerateRoadmapModal";

const { getRoadmapCategories } = vi.hoisted(() => ({ getRoadmapCategories: vi.fn() }));
vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getRoadmapCategories } }));
vi.mock("../../../../service/ai.service", () => ({ AIService: {} }));
vi.mock("../../../../service/generation.service", () => ({ GenerationJobService: {} }));
vi.mock("../../../../components/FloatingSelect/FloatingSelect", () => ({ default: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("does not request teacher categories for a closed modal on the student dashboard", async () => {
  getRoadmapCategories.mockResolvedValue({ result: [] });
  const view = render(<MemoryRouter><AIGenerateRoadmapModal isOpen={false} onClose={vi.fn()} /></MemoryRouter>);
  expect(getRoadmapCategories).not.toHaveBeenCalled();
  view.rerender(<MemoryRouter><AIGenerateRoadmapModal isOpen onClose={vi.fn()} /></MemoryRouter>);
  await waitFor(() => expect(getRoadmapCategories).toHaveBeenCalledTimes(1));
});
