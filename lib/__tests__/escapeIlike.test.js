import { describe, test, expect } from "vitest";
import { escapeIlike } from "../escapeIlike.js";

describe("escapeIlike", () => {
  test("escapes percent signs", () => {
    expect(escapeIlike("100%")).toBe("100\\%");
  });

  test("escapes underscores", () => {
    expect(escapeIlike("a_b")).toBe("a\\_b");
  });

  test("escapes backslashes", () => {
    expect(escapeIlike("a\\b")).toBe("a\\\\b");
  });

  test("escapes backslashes before escaping the wildcards they'd otherwise form", () => {
    expect(escapeIlike("%%%")).toBe("\\%\\%\\%");
  });

  test("leaves ordinary text untouched", () => {
    expect(escapeIlike("economia")).toBe("economia");
  });
});
