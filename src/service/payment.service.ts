import type { ApiResponse } from "../types/dto/api-response.dto";
import type {
  BillingPortalResponse,
  CardCheckoutResponse,
  CreditBalance,
  CreditPackage,
  CreditTransaction,
  EffectivePlanLimits,
  PaymentHistoryItem,
  PaymentOrder,
  PaymentOrderType,
  PlanChangeResponse,
  PlanType,
  PlanUpgradeQuote,
  PlanResponse,
  RenewalReminder,
  SubscriptionResponse,
} from "../types/dto/payment.dto";
import axiosInstance from "./axios-instance";

const PAYMENT_PATH = "/payment";

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const PaymentService = {
  getPlans: () =>
    axiosInstance.get<never, ApiResponse<PlanResponse[]>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/plans`,
    ),

  getCreditPackages: () =>
    axiosInstance.get<never, ApiResponse<CreditPackage[]>>(
      `${PAYMENT_PATH}/api/v1/credits/packages`,
    ),

  getCurrentSubscription: () =>
    axiosInstance.get<never, ApiResponse<SubscriptionResponse>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/current`,
    ),

  getPlanLimits: () =>
    axiosInstance.get<never, ApiResponse<EffectivePlanLimits>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/current/plan-limits`,
    ),

  getUpgradeQuote: (planCode: string) =>
    axiosInstance.get<never, ApiResponse<PlanUpgradeQuote>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/upgrade-quote`, { params: { planCode } },
    ),

  createPaymentOrder: (
    orderType: PaymentOrderType,
    productCode: string,
    idempotencyKey = crypto.randomUUID(),
  ) =>
    axiosInstance.post<never, ApiResponse<PaymentOrder>>(
      `${PAYMENT_PATH}/api/v1/payment-orders`,
      { orderType, productCode },
      { headers: { "Idempotency-Key": idempotencyKey } },
    ),

  getPaymentOrder: (orderId: string) =>
    axiosInstance.get<never, ApiResponse<PaymentOrder>>(
      `${PAYMENT_PATH}/api/v1/payment-orders/${encodeURIComponent(orderId)}`,
    ),

  getPaymentOrderByCode: (orderCode: string | number) =>
    axiosInstance.get<never, ApiResponse<PaymentOrder>>(
      `${PAYMENT_PATH}/api/v1/payment-orders/by-order-code/${encodeURIComponent(String(orderCode))}`,
    ),

  cancelPaymentOrder: (orderId: string) =>
    axiosInstance.post<never, ApiResponse<PaymentOrder>>(
      `${PAYMENT_PATH}/api/v1/payment-orders/${encodeURIComponent(orderId)}/cancel`,
    ),

  /** Dang ky goi tra phi bang the (Stripe); tra ve URL trang thanh toan cua nha cung cap. */
  subscribeWithCard: (planType: PlanType, idempotencyKey: string = crypto.randomUUID()) =>
    axiosInstance.post<never, ApiResponse<CardCheckoutResponse>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/subscribe`,
      { planType, paymentChannel: "STRIPE" },
      { headers: { "Idempotency-Key": idempotencyKey } },
    ),

  /** Nang cap goi cho subscription the; quyen loi chi doi sau khi backend xac nhan thanh toan. */
  changePlan: (planType: PlanType, idempotencyKey: string = crypto.randomUUID()) =>
    axiosInstance.put<never, ApiResponse<PlanChangeResponse>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/change`,
      { planType },
      { headers: { "Idempotency-Key": idempotencyKey } },
    ),

  cancelSubscription: () =>
    axiosInstance.post<never, ApiResponse<null>>(`${PAYMENT_PATH}/api/v1/subscriptions/cancel`),

  resumeSubscription: () =>
    axiosInstance.post<never, ApiResponse<null>>(`${PAYMENT_PATH}/api/v1/subscriptions/resume`),

  openBillingPortal: () =>
    axiosInstance.post<never, ApiResponse<BillingPortalResponse>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/billing-portal`,
    ),

  getBalance: () =>
    axiosInstance.get<never, ApiResponse<CreditBalance>>(
      `${PAYMENT_PATH}/api/v1/credits/balance`,
    ),

  getCreditHistory: (page = 0, size = 20) =>
    axiosInstance.get<never, ApiResponse<SpringPage<CreditTransaction>>>(
      `${PAYMENT_PATH}/api/v1/credits/history`,
      { params: { page, size } },
    ),

  getPaymentHistory: (page = 0, size = 20) =>
    axiosInstance.get<never, ApiResponse<SpringPage<PaymentHistoryItem>>>(
      `${PAYMENT_PATH}/api/v1/payments/history`,
      { params: { page, size } },
    ),

  getRenewalReminder: () =>
    axiosInstance.get<never, ApiResponse<RenewalReminder>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/reminder`,
    ),

  snoozeRenewalReminder: () =>
    axiosInstance.post<never, ApiResponse<RenewalReminder>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/reminder/snooze`,
    ),

  declineRenewalReminder: () =>
    axiosInstance.post<never, ApiResponse<RenewalReminder>>(
      `${PAYMENT_PATH}/api/v1/subscriptions/reminder/decline`,
    ),
};
