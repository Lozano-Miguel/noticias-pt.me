import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

// The database is down: every query rejects.
vi.mock("../db", () => ({
  default: vi.fn(() => Promise.reject(new Error("connect ECONNREFUSED"))),
}));

const { loadArquivoIndex, loadEdition } = await import("../arquivoData.js");

describe("arquivo loaders when the database is down", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("the index reports a failure with empty data instead of throwing", async () => {
    expect(await loadArquivoIndex()).toEqual({ editions: [], week: null, failed: true });
  });

  test("an edition reports a failure instead of throwing or looking like a 404", async () => {
    expect(await loadEdition("2026-03-09")).toEqual({ edition: null, failed: true });
  });
});
