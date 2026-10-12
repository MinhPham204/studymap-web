export type PlanType =
  | "FREE"
  | "PRO"
  | "PRO_YEARLY"
  | "ENTERPRISE"
  | "ENTERPRISE_YEARLY";

export type SubscriptionStatus = "ACTIVE" | "CANCELLED" | "PAST_DUE" | "INCOMPLETE";
export type BillingCycle = "monthly" | "yearly";

export interface PlanMetadata {
  stripeRecurring: boolean;
}

export interface PlanResponse {
  id: string;
  planCode: PlanType;
  name: string;
  description: string;
  stripeProductId: string;
  stripePriceId: string | null;
  amount: number;
  currency: string;
  interval: "month" | "year";
  intervalCount: number;
  trialPeriodDays: number;
  maxRoadmaps: number;
  maxStoragePerRoadmap: number;
  priority: number;
  active: boolean;
  visible: boolean;
  metadata: PlanMetadata;
  createdAt: string;
  updatedAt: string;
  deprecatedAt: string | null;
}

export interface SubscriptionResponse {
  id: string;
  userId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CheckoutUrlResponse {
  checkoutUrl: string;
}

export interface PaymentHistoryItem {
  id: string;
  userId: string;
  stripePaymentId: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}
