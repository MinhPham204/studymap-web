import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resetAiCostsCache } from "../../features/ai-credit/useAiCosts";
import GenerationProgressPage from "./GenerationProgressPage";

const { retryGeneration, retryStep, getCosts, reconnect } = vi.hoisted(() => ({
  retryGeneration: vi.fn(), retryStep: vi.fn(), getCosts: vi.fn(), reconnect: vi.fn(),
}));
vi.mock("../../service/generation.service", () => ({
  GenerationJobService: { retryGeneration, retryStep, getJobStatus: vi.fn().mockResolvedValue({}), acknowledgeStep: vi.fn() },
}));
vi.mock("../../hooks/useGenerationSSE", () => ({
  useGenerationSSE: () => ({ pct: 40, status: "FAILED", data: null, error: "boom", loading: false, reconnect }),
}));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn(), useSelector: () => [] }));
vi.mock("../../components/generation/StepTimeline", () => ({
  default: ({ onRetryStep }: { onRetryStep: (id: string) => void }) => <button onClick={() => onRetryStep("s1")}>retry step</button>,
}));
vi.mock("../../features/ai-credit/ai-credit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../features/ai-credit/ai-credit")>()),
  aiCreditApi: { getCosts, getChatQuota: vi.fn() },
}));

const refusal = (status: number, data: unknown) =>
  new AxiosError("refused", String(status), undefined, undefined,
    { status, data, statusText: "", headers: {}, config: {} as InternalAxiosRequestConfig } as AxiosResponse);

beforeEach(() => {
  resetAiCostsCache();
  getCosts.mockResolvedValue({ result: { enabled: true, costs: { "roadmap-generate": 10 }, knowledgeCheckPerItem: 0 } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const mount = () => render(
  <MemoryRouter initialEntries={["/generation/job_1"]}>
    <Routes><Route path="/generation/:jobId" element={<GenerationProgressPage />} /></Routes>
  </MemoryRouter>,
);

it("shows what a retry costs", async () => {
  mount();

  expect(await screen.findByText("Costs 10 credits")).toBeTruthy();
});

it("explains missing credit on a full retry and keeps the button for another try", async () => {
  retryGeneration.mockRejectedValue(refusal(402, { code: 4020 }));
  mount();

  fireEvent.click(screen.getByRole("button", { name: "Retry Generation" }));

  expect((await screen.findByRole("alert")).textContent).toMatch(/enough credits/i);
  expect(screen.getByRole("link", { name: "Buy more credits" }).getAttribute("href")).toBe("/billing");
  expect(screen.getByRole("button", { name: "Retry Generation" })).toBeTruthy();
  expect(reconnect).not.toHaveBeenCalled();
});

it("explains missing credit on a step retry instead of doing nothing", async () => {
  retryStep.mockRejectedValue(refusal(402, { code: 4020 }));
  mount();

  fireEvent.click(screen.getByRole("button", { name: "retry step" }));

  expect((await screen.findByRole("alert")).textContent).toMatch(/enough credits/i);
});

it("explains a credit outage on a step retry", async () => {
  retryStep.mockRejectedValue(refusal(503, { code: 4021 }));
  mount();

  fireEvent.click(screen.getByRole("button", { name: "retry step" }));

  expect((await screen.findByRole("alert")).textContent).toMatch(/will not be charged/);
});

it("reports any other step retry failure", async () => {
  retryStep.mockRejectedValue(refusal(500, {}));
  mount();

  fireEvent.click(screen.getByRole("button", { name: "retry step" }));

  expect(await screen.findByText("Retry failed. Please try again.")).toBeTruthy();
});
