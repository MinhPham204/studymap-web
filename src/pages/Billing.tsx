import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock3,
  Coins,
  CreditCard,
  Database,
  FileText,
  LoaderCircle,
  Sparkles,
  WalletCards,
} from "lucide-react";
import { PaymentService, type SpringPage } from "../service/payment.service";
import type {
  CreditBalance,
  CreditPackage,
  CreditTransaction,
  PaymentHistoryItem,
  PaymentOrder,
  PlanUpgradeQuote,
  PlanResponse,
  SubscriptionResponse,
} from "../types/dto/payment.dto";

type ApiEnvelope<T> = { data?: T; result?: T };
type ActionTarget = string | null;

function payload<T>(response: ApiEnvelope<T> | null | undefined): T | null {
  return response?.data ?? response?.result ?? null;
}

function formatVnd(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function planLabel(planType?: string | null) {
  return planType === "PREMIUM" ? "PREMIUM" : planType === "PRO" ? "PRO" : planType === "ENTERPRISE" ? "ENTERPRISE" : "FREE";
}

function planRank(planType?: string | null) {
  return planType === "ENTERPRISE" ? 3 : planType === "PREMIUM" ? 2 : planType === "PRO" ? 1 : 0;
}

function historyRows<T>(page: SpringPage<T> | null): T[] {
  return Array.isArray(page?.content) ? page.content : [];
}

function StatusPill({ status }: { status: string }) {
  const paid = status === "FULFILLED" || status === "PAID" || status === "SUCCESS";
  const pending = status === "PENDING";
  const style = paid
    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/10"
    : pending
      ? "bg-amber-50 text-amber-700 ring-amber-600/10"
      : "bg-ink-100 text-ink-600 ring-ink-500/10";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style}`}>
      {status === "FULFILLED" ? "Thành công" : status === "PENDING" ? "Đang chờ" : status}
    </span>
  );
}

export default function Billing() {
  const [plans, setPlans] = useState<PlanResponse[]>([]);
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [balance, setBalance] = useState<CreditBalance | null>(null);
  const [planLimits, setPlanLimits] = useState<import("../types/dto/payment.dto").EffectivePlanLimits | null>(null);
  const [upgradeQuote, setUpgradeQuote] = useState<PlanUpgradeQuote | null>(null);
  const upgradeDialogRef = useRef<HTMLElement | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>([]);
  const [creditHistory, setCreditHistory] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionTarget, setActionTarget] = useState<ActionTarget>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [planRes, packageRes, subscriptionRes, balanceRes, limitsRes, paymentRes, creditRes] =
      await Promise.allSettled([
        PaymentService.getPlans(),
        PaymentService.getCreditPackages(),
        PaymentService.getCurrentSubscription(),
        PaymentService.getBalance(),
        PaymentService.getPlanLimits(),
        PaymentService.getPaymentHistory(),
        PaymentService.getCreditHistory(),
      ]);

    if (planRes.status === "fulfilled") {
      setPlans((payload(planRes.value) ?? [])
        .filter((plan) => plan.planType === "FREE" || plan.planType === "PRO" || plan.planType === "PREMIUM"));
    } else {
      setError("Không tải được bảng giá. Vui lòng thử tải lại trang.");
    }
    if (packageRes.status === "fulfilled") {
      setPackages(payload(packageRes.value) ?? []);
    }
    if (subscriptionRes.status === "fulfilled") setSubscription(payload(subscriptionRes.value));
    if (balanceRes.status === "fulfilled") setBalance(payload(balanceRes.value));
    if (limitsRes.status === "fulfilled") setPlanLimits(payload(limitsRes.value));
    if (paymentRes.status === "fulfilled") setPaymentHistory(historyRows(payload(paymentRes.value)));
    if (creditRes.status === "fulfilled") setCreditHistory(historyRows(payload(creditRes.value)));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    if (!upgradeQuote) return;
    upgradeDialogRef.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUpgradeQuote(null);
      if (event.key === "Tab" && upgradeDialogRef.current) {
        const focusables = [...upgradeDialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        )];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [upgradeQuote]);

  const currentPlan = subscription?.planType ?? "FREE";
  const orderedPlans = useMemo(
    () => [...plans].sort((left, right) => ({ FREE: 0, PRO: 1, PREMIUM: 2, ENTERPRISE: 3 }[left.planType]
      - { FREE: 0, PRO: 1, PREMIUM: 2, ENTERPRISE: 3 }[right.planType])),
    [plans],
  );

  const checkout = async (type: "PRO_PERIOD" | "PLAN_UPGRADE" | "CREDIT_TOP_UP", productCode: string) => {
    setActionTarget(productCode);
    setError(null);
    try {
      const response = await PaymentService.createPaymentOrder(type, productCode);
      const order = payload<PaymentOrder>(response);
      if (!order?.checkoutUrl) throw new Error("PayOS chưa trả đường dẫn thanh toán.");
      window.location.assign(order.checkoutUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa thể tạo liên kết thanh toán. Hãy thử lại.");
      setActionTarget(null);
    }
  };

  const showUpgradeQuote = async (planCode: string) => {
    setActionTarget(planCode);
    setError(null);
    try {
      const response = await PaymentService.getUpgradeQuote(planCode);
      const quote = payload<PlanUpgradeQuote>(response);
      if (!quote) throw new Error("Không nhận được báo giá nâng cấp.");
      setUpgradeQuote(quote);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa thể tính giá nâng cấp. Hãy thử lại.");
    } finally {
      setActionTarget(null);
    }
  };

  const confirmUpgrade = async () => {
    if (!upgradeQuote) return;
    setActionTarget(upgradeQuote.targetPlanCode);
    setError(null);
    try {
      const response = await PaymentService.createPaymentOrder("PLAN_UPGRADE", upgradeQuote.targetPlanCode);
      const order = payload<PaymentOrder>(response);
      if (!order?.checkoutUrl) throw new Error("PayOS chưa trả đường dẫn thanh toán.");
      if ((order.discountVnd ?? 0) !== upgradeQuote.discountVnd || order.amountVnd !== upgradeQuote.payableVnd) {
        await PaymentService.cancelPaymentOrder(order.id);
        setUpgradeQuote(null);
        throw new Error("Mức sử dụng đã thay đổi sau khi xem báo giá. Hãy xem báo giá mới trước khi tiếp tục.");
      }
      window.location.assign(order.checkoutUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa thể tạo liên kết thanh toán.");
      setActionTarget(null);
    }
  };

  const totalCredits = balance?.balance ?? 0;
  const periodEnd = subscription?.currentPeriodEnd;
  const creditExhausted = !loading && balance !== null && totalCredits <= 0;
  const roadmapQuotaReached = Boolean(planLimits?.periodSnapshot
    && planLimits.maxRoadmaps >= 0
    && (planLimits.roadmapsCreated ?? 0) >= planLimits.maxRoadmaps);
  const uploadQuotaReached = Boolean(planLimits?.periodSnapshot
    && (planLimits.uploadBytesPerPeriod ?? 0) > 0
    && (planLimits.uploadUsedBytes ?? 0) >= (planLimits.uploadBytesPerPeriod ?? 0));
  const resourceQuotaReached = !loading && (roadmapQuotaReached || uploadQuotaReached);
  const nextPlan = orderedPlans.find((plan) => planRank(plan.planType) > planRank(currentPlan));

  const openNextPlan = () => {
    if (currentPlan === "PRO" && nextPlan?.planType === "PREMIUM") {
      void showUpgradeQuote(nextPlan.code);
      return;
    }
    document.getElementById("plans")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="min-h-screen bg-ink-50 pb-20 text-ink-900">
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-ink-950 via-ink-900 to-primary-950 text-white">
        <div className="absolute -right-24 -top-44 -z-10 h-[34rem] w-[34rem] rounded-full bg-primary-500/20 blur-3xl" />
        <div className="absolute -bottom-48 left-10 -z-10 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-sm font-medium text-primary-100 backdrop-blur">
                <Sparkles className="h-4 w-4" /> Gói dịch vụ MeMap
              </div>
              <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
                Học tập theo cách <span className="text-cyan-300">của bạn.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-7 text-ink-200 sm:text-lg">
                Chọn gói phù hợp, theo dõi Credit và thanh toán bảo mật bằng PayOS.
                Gói PRO được kích hoạt sau khi hệ thống xác nhận thanh toán.
              </p>
              <div className="mt-7 flex flex-wrap gap-3 text-sm text-ink-100">
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"><BadgeCheck className="h-4 w-4 text-emerald-300" /> Xác nhận tự động</span>
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"><WalletCards className="h-4 w-4 text-cyan-300" /> Giá hiển thị bằng VND</span>
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/[0.08] p-6 shadow-2xl shadow-black/10 backdrop-blur-xl sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-ink-200">Số dư Credit khả dụng</p>
                  <p className="mt-2 text-4xl font-bold tracking-tight">{totalCredits.toLocaleString("vi-VN")}</p>
                </div>
                <div className="rounded-2xl bg-cyan-300/15 p-3 text-cyan-200"><Coins className="h-6 w-6" /></div>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {(["FREE", "PRO", "PURCHASE"] as const).map((source) => {
                  const grant = balance?.breakdown.find((item) => item.source === source);
                  return (
                    <div key={source} className="rounded-2xl border border-white/10 bg-black/10 px-3 py-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-300">{source}</p>
                      <p className="mt-1 text-lg font-semibold">{(grant?.balance ?? 0).toLocaleString("vi-VN")}</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-xs leading-5 text-ink-300">
                Credit theo gói sẽ hết hạn theo kỳ; Credit mua thêm được giữ lại và dùng sau cùng.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-5 pt-10 sm:px-8 sm:pt-14">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
            <span>{error}</span>
            <button onClick={() => void loadBilling()} className="rounded-lg px-3 py-2 font-semibold hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">Tải lại</button>
          </div>
        )}

        <section aria-labelledby="current-plan-heading" className="rounded-3xl border border-ink-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`rounded-2xl p-3 ${currentPlan !== "FREE" ? "bg-primary-50 text-primary-700" : "bg-ink-100 text-ink-600"}`}>
                {currentPlan !== "FREE" ? <Sparkles className="h-6 w-6" /> : <BadgeCheck className="h-6 w-6" />}
              </div>
              <div>
                <h2 id="current-plan-heading" className="text-lg font-bold">Gói hiện tại: {planLabel(currentPlan)}</h2>
                <p className="mt-1 text-sm text-ink-500">
                  {currentPlan !== "FREE" && periodEnd
                    ? `Kỳ hiện tại kết thúc ${formatDate(periodEnd)}. Gói không tự động gia hạn.`
                    : "Bạn đang dùng gói miễn phí; dữ liệu hiện có vẫn được giữ nguyên."}
                </p>
              </div>
            </div>
            <a href="#plans" className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              Xem các gói <ArrowDownLeft className="h-4 w-4 rotate-180" />
            </a>
          </div>
          {planLimits?.periodSnapshot && (
            <div className="mt-6 grid gap-3 border-t border-ink-100 pt-5 sm:grid-cols-3">
              <UsageStat label="Credit theo kỳ" used={planLimits.creditUsed ?? 0} total={planLimits.creditsPerPeriod} />
              <UsageStat label="Upload mới trong kỳ" used={planLimits.uploadUsedBytes ?? 0}
                total={planLimits.uploadBytesPerPeriod ?? 0} format={(value) => `${(value / 1_073_741_824).toFixed(1)} GB`} />
              <UsageStat label="Roadmap đã tạo trong kỳ" used={planLimits.roadmapsCreated ?? 0} total={planLimits.maxRoadmaps} />
            </div>
          )}
        </section>

        {(creditExhausted || resourceQuotaReached) && (
          <section aria-label="Gợi ý theo mức sử dụng" className="grid gap-4 md:grid-cols-2">
            {creditExhausted && (
              <article className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-amber-100 p-3 text-amber-800"><Coins className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-[.14em] text-amber-800">Credit khả dụng đã hết</p>
                    <h2 className="mt-1 text-lg font-bold text-ink-950">Chọn cách tiếp tục dùng AI</h2>
                    <p className="mt-2 text-sm leading-6 text-ink-600">
                      Credit mua thêm dùng sau Credit theo gói. Gói cao hơn có thể cấp nhiều Credit hơn mỗi kỳ.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {packages.length > 0 && (
                        <a href="#topup-heading" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-ink-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">
                          Xem gói Credit <ArrowDownLeft className="h-4 w-4 rotate-180" />
                        </a>
                      )}
                      {nextPlan && (
                        <button type="button" onClick={openNextPlan} disabled={actionTarget !== null} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm font-semibold text-ink-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-wait disabled:opacity-60">
                          {currentPlan === "PRO" ? "Xem giá nâng cấp" : `Xem gói ${planLabel(nextPlan.planType)}`} <ArrowUpRight className="h-4 w-4" />
                        </button>
                      )}
                      {packages.length === 0 && !nextPlan && (
                        <a href="#plans" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm font-semibold text-ink-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                          Xem các gói hiện có <ArrowUpRight className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    {packages.length === 0 && !nextPlan && <p className="mt-3 text-xs text-ink-500">Hiện chưa có gói Credit mua thêm hoặc gói cao hơn được mở bán.</p>}
                  </div>
                </div>
              </article>
            )}

            {resourceQuotaReached && (
              <article className="rounded-3xl border border-primary-200 bg-gradient-to-br from-primary-50 via-white to-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-primary-100 p-3 text-primary-800"><Database className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-[.14em] text-primary-800">Đã chạm quota kỳ hiện tại</p>
                    <h2 className="mt-1 text-lg font-bold text-ink-950">{[
                      roadmapQuotaReached && "lượt tạo Roadmap",
                      uploadQuotaReached && "upload mới",
                    ].filter(Boolean).join(" và ")}</h2>
                    <p className="mt-2 text-sm leading-6 text-ink-600">
                      Credit mua thêm không tăng quota Roadmap hoặc upload. Chọn gói có hạn mức tài nguyên cao hơn để tạo hoặc tải thêm trong kỳ mới.
                    </p>
                    <div className="mt-4">
                      {nextPlan ? (
                        <button type="button" onClick={openNextPlan} disabled={actionTarget !== null} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-ink-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60">
                          {currentPlan === "PRO" ? "Xem giá nâng cấp" : `Xem gói ${planLabel(nextPlan.planType)}`} <ArrowUpRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <p className="rounded-xl border border-ink-200 bg-white/80 px-3.5 py-2.5 text-sm text-ink-600">
                          Hiện chưa có gói cao hơn được mở bán. Có thể tiếp tục xem, sửa hoặc xóa dữ liệu hiện có.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )}
          </section>
        )}

        <section id="plans" aria-labelledby="plans-heading" className="scroll-mt-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[.15em] text-primary-700">Bắt đầu từ nhu cầu của bạn</p>
              <h2 id="plans-heading" className="mt-2 text-3xl font-bold tracking-tight">Gói học tập</h2>
              <p className="mt-2 text-ink-500">Gia hạn thủ công khi kỳ PRO kết thúc. Không có khoản thu định kỳ.</p>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map((item) => <div key={item} className="h-80 animate-pulse rounded-3xl border border-ink-200 bg-white" />)}
            </div>
          ) : orderedPlans.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-ink-300 bg-white p-10 text-center text-ink-500">Bảng giá tạm thời chưa khả dụng.</div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {orderedPlans.map((plan) => {
                const isPaid = plan.planType === "PRO" || plan.planType === "PREMIUM";
                const isUpgrade = currentPlan === "PRO" && plan.planType === "PREMIUM";
                const isCurrent = currentPlan === plan.planType;
                const isBelowCurrent = (currentPlan === "PREMIUM" && plan.planType === "PRO")
                  || (currentPlan === "ENTERPRISE" && plan.planType !== "ENTERPRISE");
                const busy = actionTarget === plan.code;
                const canPurchase = isPaid && !isCurrent && !isBelowCurrent;
                return (
                  <article key={plan.code} className={`group relative flex flex-col overflow-hidden rounded-3xl border bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl focus-within:ring-2 focus-within:ring-primary-400 sm:p-8 ${isPaid ? "border-primary-300 ring-1 ring-primary-100" : "border-ink-200"}`}>
                    {isPaid && <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-400 via-cyan-400 to-primary-600" />}
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-2xl font-bold">{plan.displayName}</h3>
                          {isPaid && <span className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-700">{isUpgrade ? "Nâng cấp ngay" : "Nhiều quyền lợi hơn"}</span>}
                        </div>
                        <p className="mt-2 text-sm text-ink-500">{plan.planType === "PREMIUM" ? "Thêm dư địa cho AI, lưu trữ và tạo Roadmap." : isPaid ? "Dành cho hành trình học tập nghiêm túc và liên tục." : "Bắt đầu miễn phí với các công cụ học tập cốt lõi."}</p>
                      </div>
                      <div className={`rounded-2xl p-3 ${isPaid ? "bg-primary-50 text-primary-700" : "bg-ink-100 text-ink-600"}`}>{isPaid ? <Sparkles className="h-5 w-5" /> : <BadgeCheck className="h-5 w-5" />}</div>
                    </div>
                    <div className="mt-7 flex items-end gap-2">
                      <span className="text-4xl font-bold tracking-tight">{plan.amountVnd === 0 ? "Miễn phí" : formatVnd(plan.amountVnd)}</span>
                      {plan.amountVnd > 0 && <span className="pb-1.5 text-sm text-ink-500">/ {plan.periodCount} {plan.periodUnit === "YEAR" ? "năm" : "tháng"}</span>}
                    </div>
                    <div className="my-6 h-px bg-ink-100" />
                    <ul className="mb-7 grid gap-3 text-sm text-ink-700">
                      <li className="flex items-center gap-3"><Check className="h-4 w-4 text-emerald-600" /> {plan.creditsPerPeriod.toLocaleString("vi-VN")} Credit theo kỳ</li>
                      <li className="flex items-center gap-3"><Database className="h-4 w-4 text-primary-600" /> {plan.storageGb} GB upload mới mỗi kỳ</li>
                      <li className="flex items-center gap-3"><FileText className="h-4 w-4 text-primary-600" /> {plan.maxRoadmaps < 0 ? "Không giới hạn" : `${plan.maxRoadmaps} lượt tạo Roadmap mỗi kỳ`}</li>
                      {isPaid && <li className="flex items-center gap-3"><Clock3 className="h-4 w-4 text-primary-600" /> Credit theo gói hết hạn khi kỳ kết thúc</li>}
                    </ul>
                    <button
                      onClick={() => isUpgrade ? void showUpgradeQuote(plan.code) : canPurchase ? void checkout("PRO_PERIOD", plan.code) : undefined}
                      disabled={!canPurchase || actionTarget !== null}
                      className={`mt-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${isPaid ? "bg-ink-900 text-white shadow-sm hover:bg-primary-700 hover:shadow-lg focus-visible:ring-primary-500" : "border border-ink-200 bg-ink-50 text-ink-600"}`}
                    >
                      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : isCurrent ? <Check className="h-4 w-4" /> : isPaid ? <CreditCard className="h-4 w-4" /> : null}
                      {busy ? "Đang xử lý…" : isCurrent ? "Gói hiện tại" : isUpgrade ? "Xem khoản khấu trừ" : isBelowCurrent ? "Gói thấp hơn" : canPurchase ? `Chọn gói ${planLabel(plan.planType)}` : "Đang sử dụng"}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="topup-heading">
          <div className="mb-6 max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[.15em] text-primary-700">Credit mua thêm</p>
            <h2 id="topup-heading" className="mt-2 text-3xl font-bold tracking-tight">Nạp thêm khi bạn cần</h2>
            <p className="mt-2 text-ink-500">Credit mua thêm không hết hạn, được giữ khi đổi gói và chỉ được dùng sau Credit theo quyền lợi hiện tại.</p>
          </div>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-48 animate-pulse rounded-3xl bg-white" />)}</div>
          ) : packages.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-ink-300 bg-white p-8 text-center text-sm text-ink-500">Gói Credit mua thêm hiện chưa được mở bán.</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {packages.map((item) => {
                const busy = actionTarget === item.code;
                return (
                  <article key={item.code} className="group rounded-3xl border border-ink-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lg sm:p-6">
                    <div className="flex items-start justify-between">
                      <div className="rounded-2xl bg-primary-50 p-3 text-primary-700 transition group-hover:bg-primary-100"><Coins className="h-5 w-5" /></div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Không hết hạn</span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold">{item.displayName}</h3>
                    <p className="mt-1 text-3xl font-bold tracking-tight">{item.creditAmount.toLocaleString("vi-VN")} <span className="text-sm font-semibold text-ink-500">Credit</span></p>
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <span className="font-semibold text-ink-700">{formatVnd(item.amountVnd)}</span>
                      <button onClick={() => void checkout("CREDIT_TOP_UP", item.code)} disabled={actionTarget !== null} className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60">
                        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowUpRight className="h-4 w-4" />}
                        {busy ? "Đang tạo…" : "Nạp Credit"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="grid gap-8 lg:grid-cols-2">
          <HistoryCard title="Thanh toán gần đây" description="Trạng thái chỉ được cập nhật sau khi backend xác minh với PayOS.">
            {paymentHistory.length ? (
              <div className="divide-y divide-ink-100">
                {paymentHistory.map((item) => (
                  <div key={item.orderCode} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.productName}</p><p className="mt-1 text-xs text-ink-500">#{item.orderCode} · {formatDate(item.paidAt)}</p></div>
                    <div className="flex items-center gap-3"><span className="text-sm font-semibold">{formatVnd(item.amountVnd)}</span><StatusPill status={item.status} /></div>
                  </div>
                ))}
              </div>
            ) : <EmptyHistory text="Thanh toán của bạn sẽ xuất hiện tại đây." />}
          </HistoryCard>

          <HistoryCard title="Lịch sử Credit" description="Theo dõi nguồn cấp, thời hạn và phần Credit đã sử dụng.">
            {creditHistory.length ? (
              <div className="divide-y divide-ink-100">
                {creditHistory.slice(0, 8).map((item) => {
                  const incoming = item.type !== "USAGE";
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className={`rounded-xl p-2 ${incoming ? "bg-emerald-50 text-emerald-700" : "bg-ink-100 text-ink-600"}`}>{incoming ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}</span>
                        <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.description || (incoming ? "Credit được cấp" : "Sử dụng Credit")}</p><p className="mt-1 text-xs text-ink-500">{item.source ?? item.allocations.map((part) => part.source).join(" + ")} · {formatDate(item.createdAt)}</p></div>
                      </div>
                      <span className={`shrink-0 text-sm font-bold ${incoming ? "text-emerald-700" : "text-ink-700"}`}>{incoming ? "+" : "−"}{item.amount.toLocaleString("vi-VN")}</span>
                    </div>
                  );
                })}
              </div>
            ) : <EmptyHistory text="Lịch sử cấp và sử dụng Credit sẽ xuất hiện tại đây." />}
          </HistoryCard>
        </section>

        <p className="text-center text-xs leading-5 text-ink-400">Liên kết thanh toán được tạo từ đơn hàng nội bộ và PayOS. Việc quay về trang này không tự xác nhận giao dịch.</p>
      </div>
      {upgradeQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink-950/55 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setUpgradeQuote(null); }}>
          <section ref={upgradeDialogRef} role="dialog" aria-modal="true" aria-labelledby="upgrade-quote-title" className="my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-white/50 bg-white shadow-2xl shadow-ink-950/25">
            <div className="bg-gradient-to-br from-ink-950 via-ink-900 to-primary-950 px-6 py-6 text-white sm:px-8">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Báo giá nâng cấp</p>
              <h2 id="upgrade-quote-title" className="mt-2 text-2xl font-bold">Chuyển sang {upgradeQuote.targetPlanName}</h2>
              <p className="mt-2 text-sm text-ink-200">Kỳ mới bắt đầu sau khi PayOS xác nhận thanh toán.</p>
            </div>
            <div className="p-6 sm:p-8">
              <div className="space-y-3 text-sm">
                <QuoteRow label="Giá gói mới" amount={upgradeQuote.listPriceVnd} />
                <QuoteRow label="Giá trị Credit chưa dùng · 50%" amount={upgradeQuote.creditUnusedValueVnd} negative />
                <QuoteRow label="Giá trị upload chưa dùng · 30%" amount={upgradeQuote.uploadUnusedValueVnd} negative />
                <QuoteRow label="Giá trị lượt Roadmap chưa dùng · 20%" amount={upgradeQuote.roadmapUnusedValueVnd} negative />
                <div className="my-4 h-px bg-ink-200" />
                <div className="flex items-end justify-between gap-4"><span className="font-semibold text-ink-700">Thanh toán một lần</span><span className="text-2xl font-bold tracking-tight text-ink-950">{formatVnd(upgradeQuote.payableVnd)}</span></div>
              </div>
              <div className="mt-5 rounded-2xl border border-primary-100 bg-primary-50/70 p-4 text-xs leading-5 text-ink-700">
                Kỳ mới dự kiến: {formatDate(upgradeQuote.newPeriodStart)} – {formatDate(upgradeQuote.newPeriodEnd)}. Quota được cấp đầy đủ cho kỳ mới; quota kỳ cũ kết thúc khi nâng cấp thành công.
              </div>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setUpgradeQuote(null)} className="min-h-11 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-700 transition-colors duration-200 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">Để sau</button>
                <button type="button" onClick={() => void confirmUpgrade()} disabled={actionTarget !== null} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition duration-200 hover:bg-primary-700 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60">
                  {actionTarget ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                  {actionTarget ? "Đang giữ chỗ…" : "Tiếp tục thanh toán"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function UsageStat({ label, used, total, format = (value: number) => value.toLocaleString("vi-VN") }: {
  label: string; used: number; total: number; format?: (value: number) => string;
}) {
  const ratio = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  return (
    <div className="rounded-2xl border border-ink-100 bg-ink-50/70 p-4">
      <div className="flex items-center justify-between gap-3 text-xs text-ink-500"><span>{label}</span><span>{format(used)} / {total < 0 ? "∞" : format(total)}</span></div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-200"><div className="h-full rounded-full bg-gradient-to-r from-primary-500 to-cyan-500 transition-[width] duration-300" style={{ width: `${ratio}%` }} /></div>
    </div>
  );
}

function QuoteRow({ label, amount, negative = false }: { label: string; amount: number; negative?: boolean }) {
  return <div className="flex items-center justify-between gap-4"><span className="text-ink-600">{label}</span><span className={`font-semibold tabular-nums ${negative ? "text-emerald-700" : "text-ink-900"}`}>{negative ? "− " : ""}{formatVnd(amount)}</span></div>;
}

function HistoryCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-ink-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start gap-3"><span className="rounded-xl bg-ink-100 p-2.5 text-ink-700"><FileText className="h-4 w-4" /></span><div><h2 className="font-bold">{title}</h2><p className="mt-1 text-xs leading-5 text-ink-500">{description}</p></div></div>
      {children}
    </section>
  );
}

function EmptyHistory({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/70 px-4 py-8 text-center text-sm text-ink-500">{text}</div>;
}
