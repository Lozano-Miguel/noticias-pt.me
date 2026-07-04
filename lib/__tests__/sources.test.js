import { describe, expect, it } from "vitest";
import SOURCES, { CATEGORIES, SOURCE_NAMES } from "../sources.js";

describe("lib/sources derived lists", () => {
  it("CATEGORIES has no duplicates and covers every source's category", () => {
    expect(new Set(CATEGORIES).size).toBe(CATEGORIES.length);
    for (const { category } of SOURCES) {
      expect(CATEGORIES).toContain(category);
    }
  });

  it("SOURCE_NAMES has no duplicates and covers every source's name", () => {
    expect(new Set(SOURCE_NAMES).size).toBe(SOURCE_NAMES.length);
    for (const { name } of SOURCES) {
      expect(SOURCE_NAMES).toContain(name);
    }
  });
});
