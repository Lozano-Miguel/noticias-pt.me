import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, test, expect } from "vitest";

import { GROQ_MODEL, GROQ_REASONING_EFFORT } from "../groqModel.js";

const ROOT = join(import.meta.dirname, "..", "..");

// Groq retires models on a rolling basis and gave end-of-life notice for the
// Llama family on 2026-07-31. A retired ID only fails at runtime, and the one
// caller that reliably hits Groq is the 08:00 newsletter cron, so the failure
// surfaces as a silent missed send rather than anything anyone notices.
const RETIRED_OR_ANNOUNCED = [
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
  "llama3-8b-8192",
  "llama3-70b-8192",
  "mixtral-8x7b-32768",
  "gemma-7b-it",
];

describe("Groq model configuration", () => {
  test("does not use a retired or end-of-lifed model", () => {
    expect(RETIRED_OR_ANNOUNCED).not.toContain(GROQ_MODEL);
  });

  test("reasoning effort is set, so reasoning tokens cannot eat the whole completion budget", () => {
    // Both callers throw on empty `content`. gpt-oss models spend completion
    // budget reasoning before emitting content, so this must stay constrained.
    expect(["low", "medium", "high"]).toContain(GROQ_REASONING_EFFORT);
  });
});

describe("no hardcoded model IDs outside lib/groqModel.js", () => {
  const callers = ["lib/summarize.js", "app/api/chat/route.js"];

  test.each(callers)("%s imports the shared constant", (file) => {
    const source = readFileSync(join(ROOT, file), "utf8");
    expect(source).toContain("GROQ_MODEL");
  });

  test.each(callers)("%s hardcodes no model string in its request body", (file) => {
    const source = readFileSync(join(ROOT, file), "utf8");
    expect(source).not.toMatch(/model:\s*["']/);
  });
});
