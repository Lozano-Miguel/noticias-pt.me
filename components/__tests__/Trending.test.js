import { describe, test, expect, vi, beforeEach } from "vitest";
import { loadTrending } from "../Trending";

describe("Trending loadTrending error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("handles fetch rejection without throwing", async () => {
    const setWords = vi.fn();

    global.fetch = vi.fn().mockRejectedValueOnce(new Error("Network error"));

    await expect(loadTrending({ setWords })).resolves.toBeUndefined();

    // setWords should not be called when fetch fails -> words stays as []
    expect(setWords).not.toHaveBeenCalled();
  });

  test("handles json() rejection without throwing", async () => {
    const setWords = vi.fn();

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockRejectedValueOnce(new SyntaxError("Invalid JSON")),
    });

    await expect(loadTrending({ setWords })).resolves.toBeUndefined();

    expect(setWords).not.toHaveBeenCalled();
  });

  test("sets words to empty array when data is invalid", async () => {
    const setWords = vi.fn();

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockResolvedValueOnce({ trending: null }),
    });

    await loadTrending({ setWords });

    expect(setWords).toHaveBeenCalledWith([]);
  });

  test("sets words when data is valid", async () => {
    const setWords = vi.fn();
    const mockTrending = ["covid", "eleições", "futebol"];

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockResolvedValueOnce({ trending: mockTrending }),
    });

    await loadTrending({ setWords });

    expect(setWords).toHaveBeenCalledWith(mockTrending);
  });
});
