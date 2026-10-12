import { useEffect, useState } from "react";
import { BsCheckCircleFill } from "react-icons/bs";
import { FaCrown, FaRocket, FaStar } from "react-icons/fa6";
import { MdOutlineCancel } from "react-icons/md";
import { PaymentService } from "../../../service/payment.service";
import type { PlanResponse, SubscriptionResponse } from "../../../types/dto/payment.dto";

function formatDate(isoStr: string | null) {
  if (!isoStr) return "—";
  return new Date(isoStr).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const PLAN_ICONS: Record<string, React.ReactNode> = {
  FREE: <FaStar className="w-5 h-5" />,
  PRO: <FaRocket className="w-5 h-5" />,
  PRO_YEARLY: <FaRocket className="w-5 h-5" />,
  ENTERPRISE: <FaCrown className="w-5 h-5" />,
  ENTERPRISE_YEARLY: <FaCrown className="w-5 h-5" />,
};

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  ACTIVE: { badge: "bg-green-100 text-green-700", dot: "bg-green-500" },
  PAST_DUE: { badge: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  CANCELLED: { badge: "bg-rose-100 text-rose-700", dot: "bg-rose-500" },
  INCOMPLETE: { badge: "bg-ink-100 text-ink-500", dot: "bg-ink-400" },
};

function CancelModal({
  isOpen,
  loading,
  onConfirm,
  onClose,
}: {
  isOpen: boolean;
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm text-center">
        <div className="w-14 h-14 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-4">
          <MdOutlineCancel className="w-7 h-7 text-rose-500" />
        </div>
        <h3 className="text-lg font-bold text-ink-900 mb-2">Cancel Subscription?</h3>
        <p className="text-sm text-ink-500 mb-6 leading-relaxed">
          You'll keep access until the end of your current billing period. Your data is never deleted.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-ink-200 text-ink-700 font-medium hover:bg-ink-50 transition-all text-sm"
          >
            Keep Plan
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-medium transition-all text-sm disabled:opacity-60"
          >
            {loading ? "Cancelling..." : "Yes, Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Subscription() {
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      PaymentService.getCurrentSubscription().catch(() => null),
      PaymentService.getPlans().catch(() => null),
    ])
      .then(([subRes, plansRes]) => {
        const sub: SubscriptionResponse | null = subRes?.result ?? subRes?.data ?? null;
        const planList: PlanResponse[] = plansRes?.result ?? plansRes?.data ?? [];
        setSubscription(sub);
        if (sub) {
          setPlan(planList.find((p) => p.id === sub.planId) ?? null);
        }
      })
      .catch(() => setError("Failed to load subscription info."))
      .finally(() => setLoading(false));
  }, []);

  const handleCancel = async () => {
    setCancelLoading(true);
    try {
      await PaymentService.cancelSubscription();
      const res = await PaymentService.getCurrentSubscription();
      const updated: SubscriptionResponse | null = res.result ?? res.data ?? null;
      if (updated) setSubscription(updated);
      setCancelModalOpen(false);
    } catch {
      // user can retry
    } finally {
      setCancelLoading(false);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (!subscription) return <NoSubscription />;

  const isFree = !plan || plan.amount === 0;
  const isActive = subscription.status === "ACTIVE";
  const canCancel = isActive && !isFree && !subscription.cancelAtPeriodEnd;

  const statusStyle = STATUS_STYLES[subscription.status] ?? STATUS_STYLES.INCOMPLETE;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink-900">Subscription</h2>
        <p className="text-sm text-ink-500 mt-1">Manage your current plan and billing.</p>
      </div>

      {/* Plan card */}
      <div className="border border-ink-200 rounded-2xl p-6 bg-white space-y-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary-50 flex items-center justify-center text-primary-600">
              {PLAN_ICONS[plan?.planCode ?? "FREE"]}
            </div>
            <div>
              <p className="text-lg font-bold text-ink-900">{plan?.name ?? "Free"} Plan</p>
              {plan?.description && (
                <p className="text-sm text-ink-500">{plan.description}</p>
              )}
            </div>
          </div>

          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${statusStyle.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot} ${isActive ? "animate-pulse" : ""}`} />
            {subscription.status.charAt(0) + subscription.status.slice(1).toLowerCase()}
          </span>
        </div>

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <DetailRow label="Plan ID" value={subscription.planId} mono />
          <DetailRow label="Billing cycle" value={plan ? `${plan.intervalCount} ${plan.interval}` : "—"} />
          <DetailRow label="Price" value={plan && plan.amount > 0 ? `$${(plan.amount / 100).toFixed(2)} / ${plan.interval}` : "Free"} />
          <DetailRow label="Member since" value={formatDate(subscription.createdAt)} />
          <DetailRow label="Current period start" value={formatDate(subscription.currentPeriodStart)} />
          <DetailRow label="Current period end" value={formatDate(subscription.currentPeriodEnd)} />
          {subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd && (
            <div className="col-span-2 flex items-center gap-2 px-3 py-2 bg-rose-50 border border-rose-100 rounded-xl">
              <MdOutlineCancel className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-rose-700 text-sm">
                Subscription cancels on <strong>{formatDate(subscription.currentPeriodEnd)}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Plan limits */}
        {plan && (
          <div className="flex gap-6 pt-1 border-t border-ink-100 text-sm text-ink-500">
            <div className="flex items-center gap-1.5">
              <BsCheckCircleFill className="w-4 h-4 text-green-500" />
              <span>
                <span className="font-semibold text-ink-800">
                  {plan.maxRoadmaps === -1 ? "∞" : plan.maxRoadmaps}
                </span>{" "}
                roadmaps
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        {canCancel && (
          <button
            onClick={() => setCancelModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 text-sm font-medium hover:bg-rose-50 transition-all"
          >
            <MdOutlineCancel className="w-4 h-4" />
            Cancel Subscription
          </button>
        )}
        {isFree && (
          <p className="text-sm text-ink-400 italic self-center">
            Free plans cannot be cancelled.
          </p>
        )}
      </div>

      <CancelModal
        isOpen={cancelModalOpen}
        loading={cancelLoading}
        onConfirm={handleCancel}
        onClose={() => setCancelModalOpen(false)}
      />
    </div>
  );
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs text-ink-400 mb-0.5">{label}</p>
      <p className={`text-sm font-medium text-ink-800 ${mono ? "font-mono text-xs" : ""}`}>{value}</p>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-6 w-40 bg-ink-200 rounded" />
      <div className="border border-ink-100 rounded-2xl p-6 space-y-4">
        <div className="flex gap-4">
          <div className="w-12 h-12 rounded-xl bg-ink-100" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-32 bg-ink-200 rounded" />
            <div className="h-3 w-56 bg-ink-100 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-1">
              <div className="h-3 w-24 bg-ink-100 rounded" />
              <div className="h-4 w-32 bg-ink-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NoSubscription() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-14 h-14 bg-ink-100 rounded-2xl flex items-center justify-center mb-4">
        <FaStar className="w-6 h-6 text-ink-400" />
      </div>
      <h3 className="text-lg font-semibold text-ink-800 mb-1">No active subscription</h3>
      <p className="text-sm text-ink-500 max-w-xs">
        You don't have an active subscription yet. Visit the Billing page to get started.
      </p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <p className="text-sm text-red-500">{message}</p>
    </div>
  );
}

export default Subscription;
