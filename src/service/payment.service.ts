import type { ApiResponse, PageResponse } from "../types/dto/api-response.dto";
import type {
  CheckoutUrlResponse,
  PaymentHistoryItem,
  PlanResponse,
  SubscriptionResponse,
} from "../types/dto/payment.dto";
import axiosInstance from "./axios-instance";

const PAYMENT_PATH = "/payment";
const SUBSCRIPTION_PATH = "/payment";

export const PaymentService = {
  getPlans: () =>
    axiosInstance.get<never, ApiResponse<PlanResponse[]>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/plans`
    ),

  getCurrentSubscription: () =>
    axiosInstance.get<never, ApiResponse<SubscriptionResponse>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/current`
    ),

  subscribe: (planId: string) =>
    axiosInstance.post<never, ApiResponse<CheckoutUrlResponse>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/subscribe`,
      { planId }
    ),

  changePlan: (planId: string) =>
    axiosInstance.put<never, ApiResponse<void>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/change`,
      { planId }
    ),

  cancelSubscription: () =>
    axiosInstance.post<never, ApiResponse<void>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/cancel`
    ),

  getPlanLimits: () =>
    axiosInstance.get<never, ApiResponse<{ maxRoadmaps: number; maxStoragePerRoadmap: number }>>(
      `${SUBSCRIPTION_PATH}/api/v1/subscriptions/current/plan-limits`
    ),

  getPaymentHistory: (page = 0, size = 20) =>
    axiosInstance.get<never, ApiResponse<PageResponse<PaymentHistoryItem[]>>>(
      `${PAYMENT_PATH}/api/v1/payments/history`,
      { params: { page, size } }
    ),
};
