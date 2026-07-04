import { describe, test, expect, vi, beforeEach } from "vitest";

const sqlMock = vi.fn();

vi.mock("../../../lib/db", () => ({
  default: (...args) => sqlMock(...args),
}));

describe("GET /api/health", () => {
  beforeEach(() => {
    sqlMock.mockReset();
  });

  test("returns 200 ok when the database responds", async () => {
    sqlMock.mockResolvedValue([{ "?column?": 1 }]);

    const { GET } = await import("./route.js");
    const res = await GET();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: "ok" });
  });

  test("returns 503 when the database is unreachable", async () => {
    sqlMock.mockRejectedValue(new Error("connection refused"));
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { GET } = await import("./route.js");
    const res = await GET();

    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({ status: "error" });

    consoleErrorSpy.mockRestore();
  });
});
