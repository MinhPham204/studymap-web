import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AIGenerateRoadmapModal from "./AIGenerateRoadmapModal";
import { resetAiCostsCache } from "../../../ai-credit/useAiCosts";

const { process, getCosts } = vi.hoisted(() => ({ process: vi.fn(), getCosts: vi.fn() }));
vi.mock("../../../../service/roadmap.service", () => ({ RoadmapService: { getRoadmapCategories: vi.fn().mockResolvedValue({ result: [] }) } }));
vi.mock("../../../../service/ai.service", () => ({ AIService: { process } }));
vi.mock("../../../../service/generation.service", () => ({ GenerationJobService: {} }));
vi.mock("../../../../components/FloatingSelect/FloatingSelect", () => ({ default: () => null }));
vi.mock("../../../ai-credit/ai-credit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../ai-credit/ai-credit")>()),
  aiCreditApi: { getCosts, getChatQuota: vi.fn() },
}));

const refusal = (status: number, data: unknown) =>
  new AxiosError("failed", String(status), undefined, undefined,
    { status, data, statusText: "", headers: {}, config: {} as InternalAxiosRequestConfig } as AxiosResponse);

beforeEach(() => {
  resetAiCostsCache();
  getCosts.mockResolvedValue({ result: { enabled: true, costs: { "roadmap-generate": 10 }, knowledgeCheckPerItem: 0 } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function submitTopic(topic = "Rust for backend developers") {
  render(<MemoryRouter><AIGenerateRoadmapModal isOpen onClose={vi.fn()} /></MemoryRouter>);
  const input = screen.getByPlaceholderText(/e\.g\. Java Backend Developer/);
  fireEvent.change(input, { target: { value: topic } });
  fireEvent.click(screen.getByRole("button", { name: /Generate Roadmap/ }));
  return input as HTMLInputElement;
}

it("shows what the roadmap will cost before the user submits", async () => {
  render(<MemoryRouter><AIGenerateRoadmapModal isOpen onClose={vi.fn()} /></MemoryRouter>);

  expect(await screen.findByText("Costs 10 credits")).toBeTruthy();
});

it("shows no price when credit metering is off", async () => {
  getCosts.mockResolvedValue({ result: { enabled: false, costs: { "roadmap-generate": 10 }, knowledgeCheckPerItem: 0 } });
  render(<MemoryRouter><AIGenerateRoadmapModal isOpen onClose={vi.fn()} /></MemoryRouter>);

  await waitFor(() => expect(getCosts).toHaveBeenCalled());
  expect(screen.queryByTestId("ai-cost-hint")).toBeNull();
});

it("tells the user they are out of credit, offers billing, and keeps what they typed", async () => {
  process.mockRejectedValue(refusal(402, { code: 4020, message: "Not enough credits for this AI task." }));

  const input = submitTopic();

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toMatch(/enough credits/i);
  const link = screen.getByRole("link", { name: "Buy more credits" });
  expect(link.getAttribute("href")).toBe("/billing");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(input.value).toBe("Rust for backend developers");
  expect(screen.queryByText(/Generating Roadmap/)).toBeNull();
});

it("says the attempt will not be charged when credits cannot be checked", async () => {
  process.mockRejectedValue(refusal(503, { code: 4021 }));

  submitTopic();

  expect((await screen.findByRole("alert")).textContent).toMatch(/will not be charged/);
  expect(screen.queryByRole("link", { name: "Buy more credits" })).toBeNull();
});

it("keeps the generic message for other failures", async () => {
  process.mockRejectedValue(refusal(500, {}));

  submitTopic();

  expect((await screen.findByRole("alert")).textContent).toBe("Request failed. Please try again.");
  expect(screen.queryByRole("link", { name: "Buy more credits" })).toBeNull();
});
