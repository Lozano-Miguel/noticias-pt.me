import { describe, test, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/fetchFeed.js", () => ({
  default: vi.fn(async () => ({ saved: 1, failed: 0 })),
}));

vi.mock("../../../lib/fetchEco.js", () => ({
  default: vi.fn(async () => {
    throw new Error("fetch failed: getaddrinfo ENOTFOUND invalid.invalid");
  }),
}));

vi.mock("../../../lib/db", () => ({
  default: vi.fn(async () => []),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

function makeRequest() {
  return new Request("https://example.com/api/fetch-feeds", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
}

describe("GET /api/fetch-feeds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("lists ECO Sapo under failed (with a reason) when fetchAndSaveEco throws", async () => {
    const { GET } = await import("./route.js");

    const response = await GET(makeRequest());
    const json = await response.json();

    expect(json.succeeded).not.toContain("ECO Sapo");
    const ecoFailure = json.failed.find((entry) => entry.startsWith("ECO Sapo - "));
    expect(ecoFailure).toBeDefined();
    expect(ecoFailure).toContain("fetch failed");
  });
});
