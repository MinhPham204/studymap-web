import { describe, expect, it } from "vitest";
import { isNavigationItemActive } from "./navigation";

describe("isNavigationItemActive", () => {
  it("keeps Roadmap active across editor, preview, and learner routes", () => {
    expect(isNavigationItemActive("/dashboard", "/roadmap/edt/roadmap-1")).toBe(true);
    expect(isNavigationItemActive("/dashboard", "/roadmap/roadmap-1/published-preview")).toBe(true);
    expect(isNavigationItemActive("/dashboard", "/roadmap/roadmap-1")).toBe(true);
  });

  it("keeps Classes and Community active on their nested pages", () => {
    expect(isNavigationItemActive("/classes", "/classes/class-1")).toBe(true);
    expect(isNavigationItemActive("/community", "/community/roadmap-1")).toBe(true);
  });

  it("does not mark Home active on unrelated routes", () => {
    expect(isNavigationItemActive("/", "/dashboard")).toBe(false);
  });
});
