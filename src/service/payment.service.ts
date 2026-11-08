import type { ApiResponse } from "../types/dto/api-response.dto";
import type {
  CreditBalance,
  CreditPackage,
  CreditTransaction,
  EffectivePlanLimits,
  PaymentHistoryItem,
  PaymentOrder,
  PaymentOrderType,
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
