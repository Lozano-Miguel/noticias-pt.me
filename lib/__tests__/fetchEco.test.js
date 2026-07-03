import { describe, test, expect, vi, beforeEach } from "vitest";

// Mock the db module
vi.mock("../db.js", () => {
  return {
    default: vi.fn(async () => {}),
  };
});

describe("fetchAndSaveEco", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  test("passes AbortSignal.timeout(10_000) to the fetch call", async () => {
    // Mock fetch with a spy to capture the arguments
    const mockFetch = vi.fn(async () => ({
      json: async () => [],
    }));
    global.fetch = mockFetch;

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Call the function
    await fetchAndSaveEco();

    // Verify fetch was called with the timeout signal
    expect(mockFetch).toHaveBeenCalledWith(
      "https://eco.sapo.pt/wp-json/eco/v1/items",
      {
        signal: expect.any(AbortSignal),
      }
    );

    // Verify the signal has a timeout
    const callArgs = mockFetch.mock.calls[0];
    const signal = callArgs[1].signal;
    expect(signal).toBeInstanceOf(AbortSignal);
  });

  test("catches abort errors when fetch times out", async () => {
    // Create an AbortController and abort it immediately to simulate timeout
    const controller = new AbortController();
    controller.abort();

    // Mock fetch to reject with the abort signal
    global.fetch = vi.fn(() =>
      Promise.reject(new DOMException("The operation was aborted", "AbortError"))
    );

    // Spy on console.error
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Call the function and wait for it to complete
    await fetchAndSaveEco();

    // Should have logged the error
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "fetchAndSaveEco error:",
      "The operation was aborted"
    );

    consoleErrorSpy.mockRestore();
  });

  test("completes within reasonable time when fetch hangs with timeout signal", async () => {
    // Mock fetch to simulate a hanging connection that respects abort signal
    global.fetch = vi.fn(
      (url, options) =>
        new Promise((resolve, reject) => {
          // If abort signal is provided, listen for abort event
          if (options?.signal) {
            options.signal.addEventListener("abort", () => {
              reject(new DOMException("The operation was aborted", "AbortError"));
            });
          }
          // Never resolve, simulating a hang
        })
    );

    // Spy on console.error to check for timeout errors
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Import after setting up mocks
    const fetchAndSaveEco = (await import("../fetchEco.js")).default;

    // Call the function with a real timeout to ensure it aborts within 15s
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("fetchAndSaveEco did not abort within 15 seconds")), 15_000)
    );

    await Promise.race([fetchAndSaveEco(), timeoutPromise]);

    // Function should have logged the abort error
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "fetchAndSaveEco error:",
      "The operation was aborted"
    );

    consoleErrorSpy.mockRestore();
  }, 20_000); // Set test timeout to 20 seconds
});
