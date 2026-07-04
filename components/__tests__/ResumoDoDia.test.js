import { describe, test, expect, vi, beforeEach } from "vitest";
import { loadResumo } from "../ResumoDoDia";

describe("ResumoDoDia loadResumo error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("handles fetch rejection without throwing", async () => {
    const setSummary = vi.fn();
    const setPoints = vi.fn();
    const setLoading = vi.fn();

    global.fetch = vi.fn().mockRejectedValueOnce(new Error("Network error"));

    await expect(
      loadResumo({ setSummary, setPoints, setLoading })
    ).resolves.toBeUndefined();

    // On error, summary/points setters must not be called -> state stays at
    // its initial empty value (null/[]), rendering gracefully.
    expect(setSummary).not.toHaveBeenCalled();
    expect(setPoints).not.toHaveBeenCalled();
    // finally block still runs
    expect(setLoading).toHaveBeenCalledWith(false);
  });

  test("handles json() rejection without throwing", async () => {
    const setSummary = vi.fn();
    const setPoints = vi.fn();
    const setLoading = vi.fn();

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockRejectedValueOnce(new SyntaxError("Invalid JSON")),
    });

    await expect(
      loadResumo({ setSummary, setPoints, setLoading })
    ).resolves.toBeUndefined();

    expect(setSummary).not.toHaveBeenCalled();
    expect(setPoints).not.toHaveBeenCalled();
    expect(setLoading).toHaveBeenCalledWith(false);
  });

  test("respects isCancelled and doesn't set state after unmount", async () => {
    const setSummary = vi.fn();
    const setPoints = vi.fn();
    const setLoading = vi.fn();

    global.fetch = vi.fn().mockRejectedValueOnce(new Error("Network error"));

    await loadResumo({
      setSummary,
      setPoints,
      setLoading,
      isCancelled: () => true,
    });

    expect(setSummary).not.toHaveBeenCalled();
    expect(setPoints).not.toHaveBeenCalled();
    expect(setLoading).not.toHaveBeenCalled();
  });

  test("sets summary and points on success", async () => {
    const setSummary = vi.fn();
    const setPoints = vi.fn();
    const setLoading = vi.fn();
    const mockSummary = { content: "hello", points: [{ text: "a" }] };

    global.fetch = vi.fn().mockResolvedValueOnce({
      json: vi.fn().mockResolvedValueOnce({ summary: mockSummary }),
    });

    await loadResumo({ setSummary, setPoints, setLoading });

    expect(setSummary).toHaveBeenCalledWith(mockSummary);
    expect(setPoints).toHaveBeenCalledWith(mockSummary.points);
    expect(setLoading).toHaveBeenCalledWith(false);
  });
});
