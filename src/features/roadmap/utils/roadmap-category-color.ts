import type { RoadmapCategory } from "../../../types/dto/roadmap.dto";

/**
 * Colour set used to give each roadmap category its own calm hue on the list cards.
 * Flat colours only; every category always maps to the same set.
 */
export type CategoryColor = {
  key: string;
  /** Preview background. */
  tint: string;
  /** Placeholder lines inside nodes. */
  bar: string;
  /** Connections between nodes. */
  line: string;
  /** Topic node border, separator, progress ring. */
  node: string;
  /** Start/end node fill. */
  strong: string;
  /** Text on light surfaces (category label, node labels). */
  text: string;
  /** Marker for nodes that have learning resources; contrasts with the hue. */
  dot: string;
};

export const CATEGORY_COLORS: CategoryColor[] = [
  { key: "sky", tint: "#F0F9FF", bar: "#BAE6FD", line: "#7DD3FC", node: "#0EA5E9", strong: "#0369A1", text: "#075985", dot: "#F97316" },
  { key: "teal", tint: "#F0FDFA", bar: "#99F6E4", line: "#5EEAD4", node: "#14B8A6", strong: "#0F766E", text: "#115E59", dot: "#F97316" },
  { key: "emerald", tint: "#ECFDF5", bar: "#A7F3D0", line: "#6EE7B7", node: "#10B981", strong: "#047857", text: "#065F46", dot: "#F97316" },
  { key: "amber", tint: "#FFFBEB", bar: "#FDE68A", line: "#FCD34D", node: "#F59E0B", strong: "#B45309", text: "#92400E", dot: "#0369A1" },
  { key: "orange", tint: "#FFF7ED", bar: "#FED7AA", line: "#FDBA74", node: "#F97316", strong: "#C2410C", text: "#9A3412", dot: "#0369A1" },
  { key: "rose", tint: "#FFF1F2", bar: "#FECDD3", line: "#FDA4AF", node: "#F43F5E", strong: "#BE123C", text: "#9F1239", dot: "#0369A1" },
];

/** Brand sky blue for roadmaps without a category. */
export const DEFAULT_CATEGORY_COLOR = CATEGORY_COLORS[0];

/** Stable colour for a category: the same category id always gets the same hue. */
export function getCategoryColor(
  category: Pick<RoadmapCategory, "id" | "name"> | null | undefined,
): CategoryColor {
  const key = category?.id || category?.name;
  if (!key) return DEFAULT_CATEGORY_COLOR;
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
}
