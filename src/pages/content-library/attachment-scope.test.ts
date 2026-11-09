import { describe, expect, it } from "vitest";
import { isValidActivityScope, resolveActivityScope } from "./attachment-scope";

describe("Content Library attachment scope", () => {
  it("keeps Assignment and Flashcard at roadmap scope even if a node was selected", () => {
    for (const kind of ["ASSIGNMENT", "FLASHCARD"] as const) {
      expect(resolveActivityScope(kind, "NODE")).toBe("ROADMAP");
      expect(isValidActivityScope(kind, "ROADMAP", null)).toBe(true);
      expect(isValidActivityScope(kind, "NODE", "node-1")).toBe(false);
    }
  });

  it("allows Quiz at roadmap scope or a selected node", () => {
    expect(resolveActivityScope("QUIZ", "ROADMAP")).toBe("ROADMAP");
    expect(isValidActivityScope("QUIZ", "ROADMAP", null)).toBe(true);
    expect(resolveActivityScope("QUIZ", "NODE")).toBe("NODE");
    expect(isValidActivityScope("QUIZ", "NODE", "node-1")).toBe(true);
    expect(isValidActivityScope("QUIZ", "NODE", null)).toBe(false);
  });
});
