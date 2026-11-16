export type PlanType = "FREE" | "PRO" | "PREMIUM" | "ENTERPRISE";
export type SubscriptionStatus = "ACTIVE" | "EXPIRED" | "CANCELLED" | "PAST_DUE" | "INCOMPLETE";
/** Kenh quan ly goi tra phi: PAYOS (tra mot lan, gia han thu cong) hoac STRIPE (the, tu gia han). */
export type BillingChannel = "PAYOS" | "STRIPE";
export type PaymentOrderType = "PRO_PERIOD" | "PLAN_UPGRADE" | "CREDIT_TOP_UP";
export type PaymentOrderStatus =
  | "PENDING"
  | "PAID"
  | "FULFILLED"
  | "CANCELLED"
  | "EXPIRED"
  | "REVIEW_REQUIRED";
export type CreditSource = "FREE" | "PRO" | "PURCHASE";

export interface PlanResponse {
  code: string;
  displayName: string;
  planType: PlanType;
  amountVnd: number;
  periodUnit: "MONTH" | "YEAR";
  periodCount: number;
  creditsPerPeriod: number;
  storageGb: number;
  maxRoadmaps: number;
  /** Cac kenh thanh toan backend cho phep; thieu truong nay nghia la chi PAYOS. */
  paymentChannels?: BillingChannel[];
}

export interface CreditPackage {
  code: string;
  displayName: string;
  amountVnd: number;
  creditAmount: number;
}

export interface SubscriptionResponse {
  id: string;
  userId: string;
  planType: PlanType;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  billingChannel?: BillingChannel | null;
}

export interface CardCheckoutResponse {
  checkoutUrl: string;
  orderId: string;
}

export interface PlanChangeResponse {
  orderId: string;
  /** PENDING_CONFIRMATION: da gui thanh toan, cho backend xac nhan; FULFILLED: da xong. */
  status: "PENDING_CONFIRMATION" | "FULFILLED";
}

export interface BillingPortalResponse {
  url: string;
}

export interface EffectivePlanLimits {
  planType: PlanType;
  planCode: string;
  creditsPerPeriod: number;
  storageGb: number;
  maxRoadmaps: number;
  periodId?: string | null;
  creditUsed?: number;
  uploadBytesPerPeriod?: number;
  uploadUsedBytes?: number;
  roadmapsCreated?: number;
  periodSnapshot?: boolean;
  periodStart?: string | null;
  periodEnd?: string | null;
}

export interface RenewalReminder {
  visible: boolean;
  status: "ACTIVE" | "SNOOZED" | "DECLINED" | "PAID";
  expiredPeriodEnd: string | null;
  snoozedUntil: string | null;
}

export interface PaymentOrder {
  id: string;
  orderCode: number;
  orderType: PaymentOrderType;
  productCode: string;
  displayName: string;
  amountVnd: number;
  currency: "VND";
  status: PaymentOrderStatus;
  checkoutUrl: string | null;
  linkExpiresAt: string | null;
  createdAt: string;
  listPriceVnd?: number;
  discountVnd?: number;
  carryInVnd?: number;
  sourcePeriodId?: string | null;
}

export interface PlanUpgradeQuote {
  currentPlanCode: string;
  targetPlanCode: string;
  targetPlanName: string;
  sourcePeriodId: string;
  listPriceVnd: number;
  creditUnusedValueVnd: number;
  uploadUnusedValueVnd: number;
  roadmapUnusedValueVnd: number;
  discountVnd: number;
  payableVnd: number;
  newPeriodStart: string;
  newPeriodEnd: string;
}

export interface PaymentHistoryItem {
  orderCode: number;
  orderType: PaymentOrderType;
  productCode: string;
  productName: string;
  amountVnd: number;
  currency: "VND";
  status: string;
  paidAt: string | null;
}

export interface CreditBalance {
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  breakdown: Array<{
    source: CreditSource;
    balance: number;
    nextExpiryAt: string | null;
  }>;
}

export interface CreditTransaction {
  id: string;
  accountId: string;
  type: "PURCHASE" | "USAGE" | "REFUND" | "BONUS" | "EXPIRATION";
  amount: number;
  featureType: string | null;
  description: string;
  referenceId: string | null;
  createdAt: string;
  source: CreditSource | null;
  expiresAt: string | null;
  allocations: Array<{
    source: CreditSource;
    amount: number;
    expiresAt: string | null;
  }>;
}
