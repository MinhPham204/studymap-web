import { useEffect, useState } from "react";
import { aiCreditApi, type AiCostTable } from "./ai-credit";

let cached: AiCostTable | null = null;
let pending: Promise<AiCostTable | null> | null = null;

function load(): Promise<AiCostTable | null> {
  if (cached) return Promise.resolve(cached);
  pending ??= aiCreditApi.getCosts()
    .then((response) => {
      cached = response.result ?? null;
      return cached;
    })
    .catch(() => null)
    .finally(() => { pending = null; });
  return pending;
}

/** Test hook: forget the shared table so the next render asks again. */
export function resetAiCostsCache() {
  cached = null;
  pending = null;
}

/** The current price table, or null while loading or when it cannot be read (then no price is shown). */
export function useAiCosts(): AiCostTable | null {
  const [table, setTable] = useState<AiCostTable | null>(cached);
  useEffect(() => {
    let active = true;
    void load().then((loaded) => { if (active) setTable(loaded); });
    return () => { active = false; };
  }, []);
  return table;
}
