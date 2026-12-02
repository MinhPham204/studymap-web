import { useKeycloak } from "../../../lib/keycloak-provider";

/**
 * True only when the signed-in account owns the roadmap. Roadmap `ownerId` is the
 * Keycloak subject, not the profile record id. Unknown owner or session is false.
 * This only shapes the UI; the API enforces the rule.
 */
export function useIsRoadmapOwner(ownerId: string | null | undefined): boolean {
  const { keycloak } = useKeycloak();
  const subject = keycloak.tokenParsed?.sub;
  return Boolean(ownerId && subject && ownerId === subject);
}
