import { describe, test, expect, vi, beforeEach } from "vitest";

// Test helper to verify fetch rejection is handled gracefully
describe("Trending error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("handles fetch rejection without throwing", async () => {
    const setWords = vi.fn();

    // Mock fetch to reject
    global.fetch = vi.fn().mockRejectedValueOnce(new Error("Network error"));

    // Simulate the load function behavior
    const load = async () => {
      try {
        const res = await fetch("/api/trending");
        const data = await res.json();
        setWords(Array.isArray(data.trending) ? data.trending : []);
      } catch (err) {
        // Error is caught - no unhandled rejection
        // words stays as [] (initial state)
      }
    };

    // Should not throw
    await expect(load()).resolves.toBeUndefined();

    // setWords should not be called when fetch fails
    expect(setWords).not.toHaveBeenCalled();
  });

  test("handles json() rejection without throwing", async () => {
    const setWords = vi.fn();

    // Mock fetch to return response but json() fails
    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockRejectedValueOnce(new SyntaxError("Invalid JSON")),
    });

    const load = async () => {
      try {
        const res = await fetch("/api/trending");
        const data = await res.json();
        setWords(Array.isArray(data.trending) ? data.trending : []);
      } catch (err) {
        // Error is caught
      }
    };

    // Should not throw
    await expect(load()).resolves.toBeUndefined();

    // setWords should not be called when json() fails
    expect(setWords).not.toHaveBeenCalled();
  });

  test("sets words to empty array when data is invalid", async () => {
    const setWords = vi.fn();

    // Mock fetch to return response with invalid data structure
    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockResolvedValueOnce({ trending: null }),
    });

    const load = async () => {
      try {
        const res = await fetch("/api/trending");
        const data = await res.json();
        setWords(Array.isArray(data.trending) ? data.trending : []);
      } catch (err) {
        // Error is caught
      }
    };

    await load();

    // Should set words to empty array when trending is not an array
    expect(setWords).toHaveBeenCalledWith([]);
  });

  test("sets words when data is valid", async () => {
    const setWords = vi.fn();
    const mockTrending = ["covid", "eleições", "futebol"];

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockResolvedValueOnce({ trending: mockTrending }),
    });

    const load = async () => {
      try {
        const res = await fetch("/api/trending");
        const data = await res.json();
        setWords(Array.isArray(data.trending) ? data.trending : []);
      } catch (err) {
        // Error is caught
      }
    };

    await load();

    expect(setWords).toHaveBeenCalledWith(mockTrending);
  });
});
