import { describe, expect, it } from "vitest";
import {
  CATEGORY_COLORS,
  DEFAULT_CATEGORY_COLOR,
  getCategoryColor,
} from "./roadmap-category-color";

const HEX = /^#[0-9A-Fa-f]{6}$/;

describe("category colours", () => {
  it("has a small palette of distinct hues with valid flat colours", () => {
    expect(CATEGORY_COLORS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(CATEGORY_COLORS.map((c) => c.key)).size).toBe(CATEGORY_COLORS.length);
    for (const color of CATEGORY_COLORS) {
      for (const value of [color.tint, color.bar, color.line, color.node, color.strong, color.text, color.dot]) {
        expect(value).toMatch(HEX);
      }
    }
  });

  it("never uses purple, violet or indigo hues", () => {
    const forbidden = ["violet", "purple", "indigo", "fuchsia"];
    expect(CATEGORY_COLORS.some((c) => forbidden.includes(c.key))).toBe(false);
  });

  it("gives the same category the same colour every time", () => {
    const category = { id: "64b7f0f2a1b2c3d4e5f60718", name: "Backend" };

    expect(getCategoryColor(category)).toBe(getCategoryColor({ ...category }));
    expect(getCategoryColor(category)).toBe(getCategoryColor({ id: category.id, name: "Renamed" }));
  });

  it("spreads different categories over the palette", () => {
    const ids = Array.from({ length: 30 }, (_, i) => `category-${i}-id`);
    const used = new Set(ids.map((id) => getCategoryColor({ id, name: id }).key));

    expect(used.size).toBeGreaterThanOrEqual(4);
  });

  it("falls back to the brand colour without a category", () => {
    expect(getCategoryColor(null)).toBe(DEFAULT_CATEGORY_COLOR);
    expect(getCategoryColor(undefined)).toBe(DEFAULT_CATEGORY_COLOR);
    expect(getCategoryColor({ id: "", name: "" })).toBe(DEFAULT_CATEGORY_COLOR);
  });

  it("uses the name when the id is missing", () => {
    expect(getCategoryColor({ id: "", name: "DevOps" })).toBe(getCategoryColor({ id: "", name: "DevOps" }));
    expect(CATEGORY_COLORS).toContain(getCategoryColor({ id: "", name: "DevOps" }));
  });
});
