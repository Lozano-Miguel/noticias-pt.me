import { describe, test, expect } from "vitest";
import { escapeHtml } from "../escapeHtml.js";

describe("escapeHtml", () => {
  test("escapes an XSS payload while leaving safe text readable", () => {
    const input = '<img src=x onerror=alert(1)> hi';
    expect(escapeHtml(input)).toBe("&lt;img src=x onerror=alert(1)&gt; hi");
  });

  test("escapes ampersands and quotes", () => {
    expect(escapeHtml(`Tom & Jerry's "show"`)).toBe(
      "Tom &amp; Jerry&#39;s &quot;show&quot;",
    );
  });

  test("returns an empty string for null/undefined", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });

  test("escaping before the **bold** -> <strong> transform neutralizes injected tags but keeps bold working", () => {
    const line = "<img src=x onerror=alert(1)> **hi**";
    const rendered = escapeHtml(line).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    expect(rendered).toBe("&lt;img src=x onerror=alert(1)&gt; <strong>hi</strong>");
  });
});
