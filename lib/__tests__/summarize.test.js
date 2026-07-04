import { describe, test, expect } from "vitest";
import { parsePoints } from "../summarize.js";

describe("parsePoints", () => {
  test("parses a JSON string into an array", () => {
    const input = JSON.stringify([{ text: "a", url: null }]);
    expect(parsePoints(input)).toEqual([{ text: "a", url: null }]);
  });

  test("returns an array input unchanged", () => {
    const input = [{ text: "b", url: "https://example.com" }];
    expect(parsePoints(input)).toEqual(input);
  });

  test("returns an empty array for invalid JSON", () => {
    expect(parsePoints("not json")).toEqual([]);
  });

  test("returns an empty array for falsy input", () => {
    expect(parsePoints(null)).toEqual([]);
    expect(parsePoints(undefined)).toEqual([]);
    expect(parsePoints("")).toEqual([]);
  });

  test("handles points that are already parsed arrays", () => {
    const input = [
      { text: "First point", url: "https://example.com/1" },
      { text: "Second point", url: null },
    ];
    expect(parsePoints(input)).toEqual(input);
  });
});
