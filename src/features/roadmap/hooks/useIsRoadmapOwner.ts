import { useKeycloak } from "../../../lib/keycloak-provider";

/** True only when the signed-in Keycloak subject owns this roadmap. */
export function useIsRoadmapOwner(ownerId?: string | null): boolean {
  const { keycloak } = useKeycloak();
  const subject = keycloak.tokenParsed?.sub;
  return Boolean(ownerId && subject && ownerId === subject);
}
