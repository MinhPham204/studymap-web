import { beforeEach, describe, expect, it, vi } from "vitest";
import axios from "./axios-instance";
import { PaymentService } from "./payment.service";

vi.mock("./axios-instance", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("card subscription calls", () => {
  it("subscribes with the card channel and an idempotency key", () => {
    PaymentService.subscribeWithCard("PRO", "key-1");

    expect(axios.post).toHaveBeenCalledWith(
      "/payment/api/v1/subscriptions/subscribe",
      { planType: "PRO", paymentChannel: "STRIPE" },
      { headers: { "Idempotency-Key": "key-1" } },
    );
  });

  it("generates a fresh idempotency key per attempt when none is given", () => {
    PaymentService.subscribeWithCard("PRO");
    PaymentService.subscribeWithCard("PRO");

    const keys = vi.mocked(axios.post).mock.calls.map((call) => (call[2] as { headers: Record<string, string> }).headers["Idempotency-Key"]);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBeTruthy();
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("changes plan with PUT, the target plan type and an idempotency key", () => {
    PaymentService.changePlan("PREMIUM", "key-2");

    expect(axios.put).toHaveBeenCalledWith(
      "/payment/api/v1/subscriptions/change",
      { planType: "PREMIUM" },
      { headers: { "Idempotency-Key": "key-2" } },
    );
  });

  it("cancels and resumes renewal and opens the card portal without sending any identifier", () => {
    PaymentService.cancelSubscription();
    PaymentService.resumeSubscription();
    PaymentService.openBillingPortal();

    expect(axios.post).toHaveBeenNthCalledWith(1, "/payment/api/v1/subscriptions/cancel");
    expect(axios.post).toHaveBeenNthCalledWith(2, "/payment/api/v1/subscriptions/resume");
    expect(axios.post).toHaveBeenNthCalledWith(3, "/payment/api/v1/subscriptions/billing-portal");
  });

  it("keeps the existing PayOS order call unchanged", () => {
    PaymentService.createPaymentOrder("PRO_PERIOD", "PRO_MONTHLY", "aaaaaaaa-bbbb-cccc-dddd-000000000003");

    expect(axios.post).toHaveBeenCalledWith(
      "/payment/api/v1/payment-orders",
      { orderType: "PRO_PERIOD", productCode: "PRO_MONTHLY" },
      { headers: { "Idempotency-Key": "aaaaaaaa-bbbb-cccc-dddd-000000000003" } },
    );
  });
});
