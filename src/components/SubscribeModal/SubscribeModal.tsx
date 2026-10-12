import { useEffect, useState } from "react";
import {
  BsCheckCircleFill,
  BsShieldLockFill,
  BsXCircle,
  BsXLg,
} from "react-icons/bs";
import { FaCrown, FaRocket, FaStar } from "react-icons/fa6";
import { HiOutlineSparkles } from "react-icons/hi2";
import { MdOutlinePayment } from "react-icons/md";
import { PaymentService } from "../../service/payment.service";
import type { PlanResponse, PlanType } from "../../types/dto/payment.dto";

interface SubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlan: PlanResponse | null;
  currentPlanType: PlanType | null;
}

type Step = "confirm" | "review" | "redirecting";
type BasePlanCode = "FREE" | "PRO" | "ENTERPRISE";

function getBasePlanCode(code: PlanType): BasePlanCode {
  if (code === "PRO_YEARLY") return "PRO";
  if (code === "ENTERPRISE_YEARLY") return "ENTERPRISE";
  return code as BasePlanCode;
}

const PLAN_ICONS: Record<BasePlanCode, React.ReactNode> = {
  FREE: <FaStar className="w-6 h-6" />,
  PRO: <FaRocket className="w-6 h-6" />,
  ENTERPRISE: <FaCrown className="w-6 h-6" />,
};

const PLAN_COLORS: Record<BasePlanCode, { text: string; bg: string; border: string; badge: string }> = {
  FREE: {
    text: "text-ink-600",
    bg: "bg-ink-100",
    border: "border-ink-200",
    badge: "bg-ink-100 text-ink-600",
  },
  PRO: {
    text: "text-primary-600",
    bg: "bg-primary-50",
    border: "border-primary-200",
    badge: "bg-primary-100 text-primary-700",
  },
  ENTERPRISE: {
    text: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-200",
    badge: "bg-amber-100 text-amber-700",
  },
};

const PLAN_FEATURES: Record<BasePlanCode, string[]> = {
  FREE: ["3 Roadmaps", "1 GB Storage / Roadmap", "Basic Templates", "Community Support", "Progress Tracking"],
  PRO: ["25 Roadmaps", "2 GB Storage / Roadmap", "All Templates", "Priority Support", "AI Content Generation", "Collaboration (5 users)", "Export to PDF"],
  ENTERPRISE: ["Unlimited Roadmaps", "3 GB Storage / Roadmap", "Unlimited AI Generation", "24/7 Priority Support", "Advanced Analytics", "Unlimited Collaboration", "Custom Branding"],
};

function formatStorageModal(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${Math.round(gb)} GB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function StepIndicator({ current }: { current: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "confirm", label: "Plan Details" },
    { key: "review", label: "Review Order" },
    { key: "redirecting", label: "Checkout" },
  ];
  const idx = steps.findIndex((s) => s.key === current);

  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {steps.map((step, i) => (
        <div key={step.key} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
                i < idx
                  ? "bg-green-500 text-white"
                  : i === idx
                  ? "bg-ink-900 text-white ring-4 ring-ink-200"
                  : "bg-ink-100 text-ink-400"
              }`}
            >
              {i < idx ? <BsCheckCircleFill className="w-4 h-4" /> : i + 1}
            </div>
            <span
              className={`text-xs mt-1 font-medium ${
                i === idx ? "text-ink-900" : "text-ink-400"
              }`}
            >
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`w-16 h-0.5 mx-1 mb-5 transition-all duration-500 ${
                i < idx ? "bg-green-400" : "bg-ink-200"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export default function SubscribeModal({
  isOpen,
  onClose,
  selectedPlan,
  currentPlanType,
}: SubscribeModalProps) {
  const [step, setStep] = useState<Step>("confirm");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep("confirm");
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !selectedPlan) return null;

  const planCode = selectedPlan.planCode;
  const base = getBasePlanCode(planCode);
  const colors = PLAN_COLORS[base];
  const features = PLAN_FEATURES[base];
  const isUpgrade = currentPlanType !== null && currentPlanType !== planCode;

  const displayPrice = selectedPlan.amount / 100;
  const periodLabel = selectedPlan.interval;

  const handleProceedToCheckout = async () => {
    setStep("redirecting");
    setError(null);
    try {
      const res = await PaymentService.subscribe(selectedPlan.id);
      const checkoutUrl = res.result?.checkoutUrl ?? res.data?.checkoutUrl;
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        setError("Unable to create checkout session. Please try again.");
        setStep("review");
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setStep("review");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={step !== "redirecting" ? onClose : undefined}
      />

      {/* Modal */}
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
        {/* Header gradient bar */}
        <div className={`h-1.5 w-full ${planCode === "PRO" || planCode === "PRO_YEARLY" ? "bg-gradient-to-r from-primary-400 via-primary-600 to-primary-600" : planCode === "ENTERPRISE" || planCode === "ENTERPRISE_YEARLY" ? "bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" : "bg-gradient-to-r from-ink-300 to-ink-500"}`} />

        <div className="p-7">
          {/* Close button */}
          {step !== "redirecting" && (
            <button
              onClick={onClose}
              className="absolute top-5 right-5 p-2 rounded-xl hover:bg-ink-100 text-ink-400 hover:text-ink-700 transition-all"
            >
              <BsXLg className="w-4 h-4" />
            </button>
          )}

          <StepIndicator current={step} />

          {/* STEP 1: Confirm Plan */}
          {step === "confirm" && (
            <div className="animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-ink-900">
                  {isUpgrade ? "Upgrade Your Plan" : "Activate Your Plan"}
                </h2>
                <p className="text-ink-500 text-sm mt-1">
                  Review what's included before continuing
                </p>
              </div>

              {/* Plan card */}
              <div className={`rounded-2xl border-2 ${colors.border} ${colors.bg} p-5 mb-5`}>
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm ${colors.text}`}>
                    {PLAN_ICONS[base]}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xl font-bold text-ink-900">{selectedPlan.name}</span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold text-ink-900">
                        {displayPrice === 0 ? "Free" : `$${displayPrice.toFixed(2)}`}
                      </span>
                      {displayPrice > 0 && (
                        <span className="text-ink-500 text-sm">/{periodLabel}</span>
                      )}
                    </div>
                    <p className="text-ink-500 text-xs mt-1">{selectedPlan.description}</p>
                  </div>
                </div>
              </div>

              {/* Features list */}
              <div className="mb-6">
                <p className="text-xs font-semibold text-ink-400 uppercase tracking-wider mb-3">
                  What's included
                </p>
                <ul className="grid grid-cols-2 gap-2">
                  {features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-ink-700">
                      <BsCheckCircleFill className="w-4 h-4 text-green-500 flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Plan limits */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="text-center p-3 bg-ink-50 rounded-xl border border-ink-100">
                  <div className="text-lg font-bold text-ink-900">
                    {selectedPlan.maxRoadmaps === -1 ? "∞" : selectedPlan.maxRoadmaps}
                  </div>
                  <div className="text-xs text-ink-500">Max Roadmaps</div>
                </div>
                <div className="text-center p-3 bg-ink-50 rounded-xl border border-ink-100">
                  <div className="text-lg font-bold text-ink-900">
                    {formatStorageModal(selectedPlan.maxStoragePerRoadmap)}
                  </div>
                  <div className="text-xs text-ink-500">Storage / Roadmap</div>
                </div>
              </div>

              <button
                onClick={() => setStep("review")}
                className={`w-full py-3.5 rounded-xl font-semibold text-white transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 ${
                  base === "PRO"
                    ? "bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700"
                    : base === "ENTERPRISE"
                    ? "bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
                    : "bg-ink-800 hover:bg-ink-900"
                }`}
              >
                Continue to Review
              </button>
            </div>
          )}

          {/* STEP 2: Review Order */}
          {step === "review" && (
            <div className="animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-ink-900">Review Your Order</h2>
                <p className="text-ink-500 text-sm mt-1">
                  You'll be redirected to Stripe's secure checkout
                </p>
              </div>

              {/* Order summary box */}
              <div className="bg-ink-50 rounded-2xl border border-ink-100 p-5 mb-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-ink-600">Plan</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${colors.badge}`}>
                    {selectedPlan.name}
                  </span>
                </div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-ink-600">Billing Cycle</span>
                  <span className="text-sm font-semibold text-ink-900 capitalize">{periodLabel}ly</span>
                </div>
                <div className="h-px bg-ink-200 my-3" />
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink-900">Total</span>
                  <div className="text-right">
                    <span className="text-xl font-bold text-ink-900">
                      {displayPrice === 0 ? "Free" : `$${displayPrice.toFixed(2)}`}
                    </span>
                    {displayPrice > 0 && (
                      <span className="text-ink-500 text-sm"> /{periodLabel}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Security badges */}
              <div className="flex items-center justify-center gap-6 mb-5 py-3 bg-ink-50 rounded-xl border border-ink-100">
                <div className="flex items-center gap-1.5 text-xs text-ink-500">
                  <BsShieldLockFill className="w-4 h-4 text-green-500" />
                  <span>SSL Encrypted</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-ink-500">
                  <MdOutlinePayment className="w-4 h-4 text-primary-500" />
                  <span>Powered by Stripe</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-ink-500">
                  <HiOutlineSparkles className="w-4 h-4 text-purple-500" />
                  <span>Cancel Anytime</span>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl mb-4">
                  <BsXCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep("confirm")}
                  className="flex-1 py-3 rounded-xl border border-ink-200 text-ink-700 font-medium hover:bg-ink-50 transition-all"
                >
                  Back
                </button>
                <button
                  onClick={handleProceedToCheckout}
                  className={`flex-[2] py-3 rounded-xl font-semibold text-white transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 ${
                    base === "PRO"
                      ? "bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700"
                      : base === "ENTERPRISE"
                      ? "bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
                      : "bg-ink-800 hover:bg-ink-900"
                  }`}
                >
                  Proceed to Payment
                </button>
              </div>

              <p className="text-center text-xs text-ink-400 mt-3">
                By continuing, you agree to our Terms of Service and Privacy Policy.
                Subscription renews automatically.
              </p>
            </div>
          )}

          {/* STEP 3: Redirecting */}
          {step === "redirecting" && (
            <div className="animate-fade-in text-center py-6">
              <div className="relative w-20 h-20 mx-auto mb-6">
                <div className="absolute inset-0 rounded-full bg-primary-100 animate-ping opacity-40" />
                <div className="relative w-20 h-20 rounded-full bg-primary-50 border-2 border-primary-200 flex items-center justify-center">
                  <MdOutlinePayment className="w-9 h-9 text-primary-600 animate-pulse" />
                </div>
              </div>

              <h2 className="text-2xl font-bold text-ink-900 mb-2">
                Creating Secure Session
              </h2>
              <p className="text-ink-500 text-sm mb-6">
                Setting up your checkout with Stripe. You'll be redirected shortly...
              </p>

              <div className="flex flex-col gap-2 max-w-xs mx-auto">
                {[
                  "Encrypting your data",
                  "Connecting to payment processor",
                  "Preparing checkout session",
                ].map((msg, i) => (
                  <div
                    key={msg}
                    className="flex items-center gap-3 p-3 bg-ink-50 rounded-xl text-sm text-ink-600"
                    style={{ animationDelay: `${i * 400}ms` }}
                  >
                    <div
                      className="w-4 h-4 rounded-full border-2 border-ink-200 border-t-ink-600 animate-spin"
                      style={{ animationDuration: "0.8s" }}
                    />
                    {msg}
                  </div>
                ))}
              </div>

              <p className="text-xs text-ink-400 mt-6 flex items-center justify-center gap-1.5">
                <BsShieldLockFill className="w-3 h-3 text-green-500" />
                256-bit SSL encryption
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
