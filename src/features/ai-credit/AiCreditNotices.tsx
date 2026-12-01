import { costOf, type AiOperation } from "./ai-credit";
import { useAiCosts } from "./useAiCosts";

/** Price of the task, shown only when metering is on and the table was read. Renders nothing otherwise. */
export function AiCostHint({ operation, items = 0, className = "" }: { operation: AiOperation; items?: number; className?: string }) {
  const cost = costOf(useAiCosts(), operation, items);
  if (cost === null) return null;
  return (
    <span className={`text-xs text-ink-600 ${className}`} data-testid="ai-cost-hint">
      Costs {cost} {cost === 1 ? "credit" : "credits"}
    </span>
  );
}

/** Shown when a task is refused for lack of credit. The user's input stays untouched next to it. */
export function InsufficientCreditsNotice({ message, className = "" }: { message?: string; className?: string }) {
  return (
    <div role="alert" className={`rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 ${className}`}>
      <p>{message ?? "You do not have enough credits for this AI task."}</p>
      {/* New tab: buying credits must not discard what the user was typing or reviewing. */}
      <a href="/billing" target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
        Buy more credits
      </a>
    </div>
  );
}
